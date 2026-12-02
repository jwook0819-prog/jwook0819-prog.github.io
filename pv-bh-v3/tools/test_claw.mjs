globalThis.FLOORDBG = !!process.env.FLOORDBG
// 헤드리스 물리 테스트 (Rapier만, 화면 없음). 실행: node tools/test_claw.mjs
// 게임과 같은 sequence.js 동작 순서를 그대로 돌린다.
// 모든 물리 단계마다 집게발 끝이 유리벽 안쪽면·천장 아래에 있는지도 검사한다 (벽 관통 검사).
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, isOutside, inExit, EXIT_INNER, EXIT_POS } from '../src/machine.js'
import { createClaw, CLAW_HOME, MOVE_LIMIT, clampToMoveLimit } from '../src/claw.js'
import { createProduct, PRODUCT_TYPES, stepWorld, productMass } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { STAGE, getKoreaStage, getStage, KOREA_COUNT, stageCount } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'
import { beatSteps, isBeatStep, applyBeat } from '../src/rhythm.js'
import { hasFx, fxSteps, isFxStep, applyFx, hopHeight, windStepDelta, iceProps, onIce, ICE_THICK } from '../src/fx.js'

await RAPIER.init()

function setup(hubTop) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, hubTop, Number(process.env.FINGERS) || 3)
  return { world, claw }
}

// 벽 관통 검사: 모든 발 꼭짓점(+발 두께)이 유리벽 안쪽면(|x|,|z| ≤ BIN)과 천장 아래에 있는지.
// max = 가장 많이 벗어난 거리(음수면 벽까지 남은 여유), bad = 0.02 넘게 벗어난 단계 수 (허용 2cm: 보스 hubTop 6.1 에서 벽 끝으로 흔들며 밀 때 소프트 접촉 오차 1~1.5cm, 화면에서는 유리 두께 안쪽)
const wall = { max: -Infinity, bad: 0 }
function checkWall(claw) {
  let worst = -Infinity
  for (const v of claw.fingerPoints()) {
    const side = Math.max(Math.abs(v.x), Math.abs(v.z)) + C.FINGER_RADIUS - C.BIN
    const top = v.y + C.FINGER_RADIUS - C.CEILING_Y
    worst = Math.max(worst, side, top)
  }
  wall.max = Math.max(wall.max, worst)
  if (worst > 0.02) { wall.bad++; if (process.env.WALLDBG) { const h = claw.hubBody.translation(); console.log("WALL", worst.toFixed(3), "hub", h.x.toFixed(2), h.y.toFixed(2), h.z.toFixed(2), "carriage", claw.hub.x.toFixed(2), claw.hub.y.toFixed(2), claw.hub.z.toFixed(2), claw.angles().map((a) => a.toFixed(2)).join(","), claw.sway().mode) } }
}
function wallText() {
  const t = `발 끝~벽 최소 여유 ${(-wall.max).toFixed(3)} (관통 단계 ${wall.bad})`
  wall.max = -Infinity
  wall.bad = 0
  return t
}

const run = (world, claw, sec, fn) => {
  for (let i = 0; i < Math.round(sec / C.STEP); i++) {
    if (fn && fn() === true) return
    claw.step()
    stepWorld(world)
    checkWall(claw)
  }
}
// 출구 위(시작 위치)에서 (x,z)로 이동 → 뽑기 1회 → 결과
function playOnce(world, claw, target, x, z) {
  run(world, claw, 10, () => {
    const dx = x - claw.hub.x, dz = z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = x; claw.hub.z = z; return true }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
  })
  run(world, claw, 0.3)
  const seq = createGrabSequence(claw)
  const y0 = target ? target.body.translation().y : 0
  let liftedBy = 0
  seq.onAscended = () => { if (target) liftedBy = target.body.translation().y - y0 }
  seq.start()
  let got = false
  const fell = () => {
    if (!target) return false
    const t = target.body.translation()
    if (t.y < C.GONE_Y) { got = inExit(t); return true }
  }
  run(world, claw, 20, () => fell() || seq.update(C.STEP) === 'done')
  run(world, claw, 1, fell)
  const tf = target ? target.body.translation() : { x: 0, y: 0, z: 0 }
  const fin = `(${tf.x.toFixed(2)},${tf.y.toFixed(2)},${tf.z.toFixed(2)})`
  return { fin, liftedBy, got, stop: seq.stopReason, stopY: seq.stopY, push: claw.lastPush(), end: claw.hub }
}
const f2 = (v) => v.toFixed(2)
const out = []

// ===================== 한국 10스테이지 스모크 테스트 (2단계 C, docs/STAGES_KOREA.md) =====================
// 스테이지마다: 로드·정착 후 상자 밖 0 / 정착 후 sleep 비율·움직임 정지 / 집게 이동 중 더미에 닿지 않음 / 같은 스테이지 두 번 로드 시 같은 정착 결과 /
// 대표 위치에서 내려 잡아 퀘스트 상품 획득 가능(흔들기·대기 입력 허용, 보스 포함) / 물리 1스텝 시간 / 벽 관통 0
// 실행: node tools/test_claw.mjs (전체 중 마지막) 또는 STAGES_ONLY=1 [STAGE_NO=5] node tools/test_claw.mjs
const sigOf = (L) => L.products.map((p) => { const t = p.body.translation(), r = p.body.rotation(); return [t.x, t.y, t.z, r.x, r.y, r.z, r.w].join(',') }).join('|')
const questHit = (q, id) => (q.type === 'collect' ? id === q.product : q.type === 'goals' ? q.goals.some((g) => g.product === id) : q.type === 'grade' ? PRODUCT_TYPES[id].grade >= q.minGrade : true)
const KO = new Proxy({ mongle: '몽글곰', songpyeon: '송편', rabbit: '달토끼', bokju: '복주머니', magpie: '까봉이', tiger: '대왕호랑이' }, { get: (o, id) => o[id] ?? PRODUCT_TYPES[id]?.name?.ko ?? id }) // 다른 나라 상품은 이름을 products 에서

function stageTry(st, spec) {
  const { world, claw } = setup(st.hubTop)
  claw.setGripScale((st.gripScale ?? 1) * (Number(process.env.MULT) || 1))
  const L = loadStage(world, st, { claw })
  const target = L.products[spec.idx]
  const t0 = target.body.translation()
  const m = clampToMoveLimit(t0.x + (spec.ox || 0), t0.z + (spec.oz || 0))
  const got = []
  let outside = 0
  const watch = () => {
    for (const p of L.products) {
      if (p.acquired) continue
      const t = p.body.translation()
      if (t.y < C.ACQUIRE_Y && inExit(t)) { p.acquired = true; got.push(p.typeId) }
      else if (isOutside(t)) { outside++; p.acquired = true }
    }
  }
  run(world, claw, 12, () => {
    watch()
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; return true }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
  })
  run(world, claw, 0.3, watch)
  if (spec.shake) {
    // 조이스틱을 흔들림 주기(1.75초)의 반마다 좌우로 번갈아 민다 (공진). 게이지 같은 장치는 없다 — 물리 입력만
    for (let h = 0; h < spec.shake * 2; h++) {
      const dir = h % 2 === 0 ? 1 : -1
      run(world, claw, C.SWAY_PERIOD / 2, () => {
        watch()
        const p = clampToMoveLimit(claw.hub.x + dir * C.MOVE_SPEED * C.STEP, claw.hub.z)
        claw.hub.x = p.x
      })
    }
    run(world, claw, spec.wait || 0, watch)
  }
  const seq = createGrabSequence(claw)
  seq.start()
  let dbgN = 0
  run(world, claw, 25, () => { watch(); const r = seq.update(C.STEP) === "done"; if (process.env.TRYDBG && spec.idx === Number(process.env.TRYDBG) && seq.phase !== "carry" && seq.phase !== "release" && seq.phase !== "dropWait" && dbgN++ % 3 === 0) console.log(seq.phase, seq.t.toFixed(2), "y", claw.hub.y.toFixed(2), "push", claw.sensed.push.toFixed(0), "pressed", [...claw.sensed.pressed.values()].map((e) => e.f.toFixed(0)).join("/"), "ang", claw.angles().map((a) => a.toFixed(2)).join(",")); return r })
  run(world, claw, 1.5, watch)
  const tf = target.body.translation()
  return { got, outside, stop: seq.stopReason, fin: `${f2(tf.x)},${f2(tf.y)},${f2(tf.z)}`, lost: L.lost }
}

// ===================== fx(깡충 패드 등 스테이지 기믹, src/fx.js) "조작 없이 60초" =====================
// 코인을 넣은 대기 상태(집게는 출구 위, 조작 없음)로 60초(3600스텝)를 돌리며 박자마다 fx 를 적용한다. 통과 조건: 출구 유입 0 · 상자 밖 0 · 바닥 아래(관통) 0 · 집게 벽 관통 0 · 숫자 이상 없음 · 두 번 돌려 같은 결과.
// 더미 최대 이동량(정착 위치 → 60초 뒤 가장 멀리 간 인형, 평균)은 기록만 한다. fx 가 있는 스테이지에서만 stageTests 가 자동으로 부른다 (fx 없는 스테이지는 이 경로를 타지 않아 결과·시간 그대로)
const FX_IDLE_SEC = 60
function fxIdleSim(st) {
  const one = () => {
    const { world, claw } = setup(st.hubTop)
    claw.setGripScale((st.gripScale ?? 1) * (Number(process.env.MULT) || 1))
    const L = loadStage(world, st, { claw })
    const start = L.products.map((p) => p.body.translation()).map((t) => ({ x: t.x, z: t.z }))
    let inflow = 0, outside = 0, below = 0, bad = 0, beats = 0, hopped = 0, maxY = 0
    wall.max = -Infinity; wall.bad = 0
    for (let n = 1; n <= Math.round(FX_IDLE_SEC / C.STEP); n++) {
      if (isFxStep(st.fx, n)) { beats++; hopped += applyFx(L.products, st.fx, null) }
      if (st.fx.type === 'wind') { // 산들바람: 대기(move) 단계처럼 집게에만 풍속을 더한다 (게임 pushHubByWind 와 같은 식, 클램프 포함)
        const d = windStepDelta(st.fx, n, 'move')
        const m = clampToMoveLimit(claw.hub.x + d.dx, claw.hub.z + d.dz)
        claw.hub.x = m.x; claw.hub.z = m.z
      }
      claw.step(); stepWorld(world); checkWall(claw)
      for (const p of L.products) {
        if (p.acquired) continue
        const t = p.body.translation()
        if (!Number.isFinite(t.x + t.y + t.z)) bad++
        else if (t.y < C.ACQUIRE_Y && inExit(t)) { inflow++; p.acquired = true }
        else if (isOutside(t)) { outside++; p.acquired = true }
        else if (t.y < -0.2) below++
        else maxY = Math.max(maxY, t.y)
      }
    }
    let maxMove = 0, sum = 0
    L.products.forEach((p, i) => { const t = p.body.translation(); const d = Math.hypot(t.x - start[i].x, t.z - start[i].z); maxMove = Math.max(maxMove, d); sum += d })
    return { sig: sigOf(L), inflow, outside, below, bad, beats, hopped, maxMove, avgMove: sum / L.products.length, wallBad: wall.bad, n: L.products.length }
  }
  const a = one(), b = one()
  wall.max = -Infinity; wall.bad = 0
  const fails = []
  if (a.inflow) fails.push(`출구 유입 ${a.inflow}`)
  if (a.outside) fails.push(`상자 밖 ${a.outside}`)
  if (a.below || a.bad) fails.push(`바닥 아래·이상값 ${a.below + a.bad}`)
  if (a.wallBad) fails.push(`벽 관통 ${a.wallBad}`)
  if (a.sig !== b.sig) fails.push('결정성')
  const text = ` / fx 조작 없이 ${FX_IDLE_SEC}초(${a.beats}박자, 튄 횟수 ${a.hopped}): 출구 유입 ${a.inflow}, 상자 밖 ${a.outside}, 관통(바닥 아래) ${a.below}, 더미 최대 이동 ${a.maxMove.toFixed(2)} (평균 ${a.avgMove.toFixed(2)}), 결정성 ${a.sig === b.sig ? '같음' : '다름!'}`
  return { fails, text }
}

function stageTests() {
  const res = []
  const only = Number(process.env.STAGE_NO) || 0
  let fails = 0
  const sum = []
  for (let no = 1; no <= stageCount(process.env.COUNTRY || 'korea'); no++) {
    if (only && no !== only) continue
    const st = getStage(process.env.COUNTRY || 'korea', no)
    const q = st.quest
    const bad = []
    const mk = () => {
      const { world, claw } = setup(st.hubTop)
      const t0 = performance.now()
      const L = loadStage(world, st, { claw })
      return { world, claw, L, ms: performance.now() - t0 }
    }
    // ① 로드·정착: 상자 밖 0, 소실 0, 구조물 뚫림(바닥 아래) 0, 인형 수
    const A = mk()
    const counts = {}
    let outCnt = 0, below = 0, maxTop = 0
    for (const p of A.L.products) {
      const t = p.body.translation()
      counts[p.typeId] = (counts[p.typeId] || 0) + 1
      if (isOutside(t)) outCnt++
      if (t.y < -0.2) below++
      maxTop = Math.max(maxTop, t.y + PRODUCT_TYPES[p.typeId].top * p.scale)
    }
    const total = A.L.products.length
    if (outCnt || below || A.L.lost) bad.push('상자 밖/소실')
    // 배치 규칙: 인형 중심은 벽에서 0.75 이상 (|x|,|z| ≤ 2.15, 인형 1.3배), 동시 인형 80 이하
    if (st.layout.some((L) => Math.max(Math.abs(L.x), Math.abs(L.z)) > C.BIN - 0.75 + 1e-6)) bad.push('벽 근접 배치')
    if (total > 80) bad.push('인형 80 초과')
    // ② sleep 비율 + 정착 후 움직임 정지 (집게는 출구 위 대기)
    if (process.env.STAGE_DEBUG) console.log('   [로드 직후 벽]', wallText())
    const sleepNow = A.L.products.filter((p) => p.body.isSleeping()).length
    const before = A.L.products.map((p) => p.body.translation())
    run(A.world, A.claw, 1.5)
    const sleepLater = A.L.products.filter((p) => p.body.isSleeping()).length
    let maxMove = 0
    A.L.products.forEach((p, i) => { const t = p.body.translation(); maxMove = Math.max(maxMove, Math.hypot(t.x - before[i].x, t.y - before[i].y, t.z - before[i].z)) })
    if (sleepLater / total < 0.95 || maxMove > 0.02) bad.push('정착 후 움직임')
    // ③ 결정성: 같은 스테이지를 두 번 더 로드해도 같은 정착 결과
    const sigs = [mk(), mk()].map((x) => sigOf(x.L))
    const same = sigs[0] === sigs[1] && sigs[0] === sigOf(mk().L)
    if (!same) bad.push('결정성')
    // ④ 집게 이동 중 더미에 걸리지 않음: 대기 높이에서 이동 범위를 지그재그로 훑고(흔들림 포함) 인형이 움직였는지
    const S = mk()
    const base = S.L.products.map((p) => p.body.translation())
    const M = MOVE_LIMIT
    const pts = []
    for (let k = 0; k < 5; k++) {
      const z = M.minZ + ((M.maxZ - M.minZ) * k) / 4
      pts.push(k % 2 === 0 ? [M.minX, z] : [M.maxX, z], k % 2 === 0 ? [M.maxX, z] : [M.minX, z])
    }
    for (const [x, z] of pts) {
      run(S.world, S.claw, 10, () => {
        const dx = x - S.claw.hub.x, dz = z - S.claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
        if (d <= s) { S.claw.hub.x = x; S.claw.hub.z = z; return true }
        S.claw.hub.x += (dx / d) * s; S.claw.hub.z += (dz / d) * s
      })
    }
    run(S.world, S.claw, 1)
    let touched = 0
    S.L.products.forEach((p, i) => { const t = p.body.translation(); if (Math.hypot(t.x - base[i].x, t.y - base[i].y, t.z - base[i].z) > 0.03) touched++ })
    const tip = st.hubTop - 1.9
    if (process.env.STAGE_DEBUG) console.log('   [스윕 직후 벽]', wallText())
    if (touched) bad.push(`이동 중 닿음 ${touched}`)
    // ⑤ 획득 시도: 퀘스트 상품 후보를 출구에 가까운 순으로 정중앙 조준 → 안 되면 흔들기·기다리기 변형
    const cand = A.L.products
      .map((p, i) => i)
      .filter((i) => questHit(q, A.L.products[i].typeId))
      .sort((a, b) => {
        const ta = A.L.products[a].body.translation(), tb = A.L.products[b].body.translation()
        return Math.hypot(ta.x - EXIT_POS.x, ta.z - EXIT_POS.z) - Math.hypot(tb.x - EXIT_POS.x, tb.z - EXIT_POS.z)
      })
    const specs = []
    if (st.boss) {
      const modes = [{ shake: 0 }, { shake: 3, wait: 0 }, { shake: 3, wait: 0.4 }, { shake: 4, wait: 0.8 }]
      for (const mo of modes) for (const [ox, oz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25]]) specs.push({ idx: cand[0], ox, oz, ...mo })
    } else if (q.type === 'multi') {
      // 한 번에 N개: 이웃한 두 인형 사이(중점)를 조준 — 두 개를 한 번에 감싸 잡거나 한 개가 다른 것을 끌고 나오는지
      const P = A.L.products
      const pairs = []
      for (const i of cand) {
        const ti = P[i].body.translation()
        let best = -1, bd = 1.0
        for (const j of cand) {
          if (j === i) continue
          const tj = P[j].body.translation()
          const d = Math.hypot(tj.x - ti.x, tj.z - ti.z)
          if (d < bd) { bd = d; best = j }
        }
        if (best >= 0) { const tj = P[best].body.translation(); pairs.push({ idx: i, ox: (tj.x - ti.x) / 2, oz: (tj.z - ti.z) / 2 }) }
      }
      for (const sp of pairs.slice(0, Number(process.env.STAGE_ATT) || 12)) specs.push(sp)
      for (const sp of pairs.slice(0, 8)) for (const mo of [{ shake: 3, wait: 0 }, { shake: 3, wait: 0.5 }]) specs.push({ ...sp, ...mo })
    } else {
      for (const idx of cand.slice(0, Number(process.env.STAGE_ATT) || 12)) specs.push({ idx })
      for (const idx of cand.slice(0, 8)) for (const mo of [{ shake: 3, wait: 0 }, { shake: 3, wait: 0.5 }]) specs.push({ idx, ...mo })
    }
    // 기본 시도로 못 얻으면 시도를 늘린다 (후보 인형 x 조준 오프셋 x 흔들기·대기 변형, 최대 +220회). 첫 성공에서 멈춘다
    {
      const OFFS = [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.25, 0.25], [-0.25, -0.25]]
      const MODES = [{}, { shake: 3, wait: 0 }, { shake: 3, wait: 0.5 }, { shake: 4, wait: 0.9 }]
      let added = 0
      for (const idx of cand.slice(0, 24)) for (const [ox, oz] of OFFS) for (const mo of MODES) if (added++ < 220) specs.push({ idx, ox, oz, ...mo })
    }
    let tries = 0, hits = 0, firstHit = '', anyGot = 0, bestGrab = 0, outsideSum = 0, plainTries = 0, plainHits = 0
    const okOf = (r) => (q.type === 'multi' ? r.got.length >= q.count : q.type === 'count' ? r.got.length >= 1 : r.got.some((id) => questHit(q, id)))
    let firstRes = null
    for (const sp of specs) {
      const r = stageTry(st, sp)
      if (process.env.STAGE_DEBUG) console.log(`   [시도 ${tries + 1}] ${KO[A.L.products[sp.idx].typeId]}#${sp.idx} ${JSON.stringify(sp)} → 멈춤 ${r.stop} 획득 ${r.got.join(',') || '-'} 목표 끝 ${r.fin} ${wallText()}`)
      if (!firstRes) firstRes = r
      tries++
      anyGot += r.got.length
      bestGrab = Math.max(bestGrab, r.got.length)
      outsideSum += r.outside
      if (!sp.shake && (!sp.ox || q.type === 'multi')) { plainTries++; if (okOf(r)) plainHits++ }
      if (okOf(r)) {
        hits++
        if (!firstHit) firstHit = `#${tries} ${sp.shake ? `흔들기${sp.shake}회+${sp.wait || 0}초 ` : ''}${KO[A.L.products[sp.idx].typeId]}${sp.ox ? ` 오프셋(${sp.ox},${sp.oz})` : ''} → ${r.got.map((id) => KO[id]).join('·')}`
      }
      // 퀘스트 성공을 찾았고 8회 이상 했으면 끝 (보스는 첫 성공에서 끝)
      if (hits && !process.env.NOBREAK && (st.boss || tries >= 8)) break
    }
    if (!hits) bad.push('획득 불가')
    if (outsideSum) bad.push('상자 밖 이탈')
    const again = stageTry(st, specs[0])
    if (JSON.stringify(again.got) !== JSON.stringify(firstRes.got) || again.fin !== firstRes.fin) bad.push('시도 결정성')
    // ⑥ 물리 1스텝 시간 (모두 깨운 상태 + 집게)
    const P = mk()
    for (const p of P.L.products) p.body.wakeUp()
    const tm = performance.now()
    for (let i = 0; i < 60; i++) { P.claw.step(); stepWorld(P.world) }
    const stepMs = (performance.now() - tm) / 60
    const wt = wallText()
    if (/관통 단계 [1-9]/.test(wt)) bad.push('벽 관통')
    // ⑦ 리듬 진동 바닥(rhythm 이 있는 스테이지만): 10박자(+마지막 박자 뒤 한 주기)를 시뮬레이션해 상자 밖·바닥 아래 0, 박자당 이동량, 결정성(두 번 돌려 같은 결과)
    let rhythmText = ''
    if (st.rhythm) {
      const simRhythm = () => {
        const { world, claw } = setup(st.hubTop)
        const Lr = loadStage(world, st, { claw })
        const P = beatSteps(st.rhythm), BEATS = 10
        const snap = () => Lr.products.map((p) => p.body.translation()).map((t) => [t.x, t.z])
        let prev = snap(), badPos = 0
        const mean = [], maxd = []
        for (let n = 1; n <= (BEATS + 1) * P; n++) {
          if (n % P === 0 && n > P) {
            const cur = snap()
            let sum = 0, mx = 0
            cur.forEach(([x, z], i) => { const d = Math.hypot(x - prev[i][0], z - prev[i][1]); sum += d; mx = Math.max(mx, d) })
            mean.push(sum / cur.length); maxd.push(mx); prev = cur
          } else if (n === P) prev = snap()
          if (n <= BEATS * P && isBeatStep(st.rhythm, n)) applyBeat(Lr.products, st.rhythm)
          claw.step(); stepWorld(world)
          for (const p of Lr.products) { const t = p.body.translation(); if (isOutside(t) || t.y < -0.2 || !Number.isFinite(t.x + t.y + t.z)) badPos++ }
        }
        const dEx = Lr.products.reduce((a, p) => { const t = p.body.translation(); return a + Math.hypot(t.x - EXIT_POS.x, t.z - EXIT_POS.z) }, 0) / Lr.products.length
        return { sig: sigOf(Lr), badPos, mean, maxd, dEx, n: Lr.products.length }
      }
      const R1 = simRhythm(), R2 = simRhythm()
      const avg = R1.mean.reduce((a, b) => a + b, 0) / R1.mean.length
      if (R1.badPos) bad.push(`박자 중 상자 밖/바닥 아래 ${R1.badPos}`)
      if (R1.sig !== R2.sig) bad.push('박자 결정성')
      rhythmText = ` / 리듬 ${st.rhythm.period}초·${st.rhythm.strength}: 10박자 후 상자 밖/관통 ${R1.badPos}, 박자당 평균 이동 ${avg.toFixed(3)} (최대 ${Math.max(...R1.maxd).toFixed(3)}), 출구까지 평균 거리 ${R1.dEx.toFixed(2)}, 결정성 ${R1.sig === R2.sig ? '같음' : '다름!'}`
    }
    // ⑧ fx(깡충 패드 등): 조작 없이 60초 (fx 가 있는 스테이지만)
    if (hasFx(st.fx)) {
      const fi = fxIdleSim(st)
      bad.push(...fi.fails)
      rhythmText += fi.text
    }
    if (bad.length) fails++
    const cnt = Object.entries(counts).map(([id, n]) => `${KO[id]}${n}`).join(' ')
    res.push(`[스테이지 ${no} ${st.name.ko}] 인형 ${total}개 (${cnt}) / 로드·정착 ${f2(A.ms)}ms (${A.L.steps}스텝) / 상자 밖 ${outCnt} 소실 ${A.L.lost} / sleep ${sleepNow}/${total} → 1.5초 뒤 ${sleepLater}/${total}, 최대 움직임 ${maxMove.toFixed(4)} / 이동 중 닿음 ${touched} (더미 최고 ${f2(maxTop)} vs 집게 발끝 ${f2(tip)}, 대기 ${st.hubTop}) / 결정성 ${same ? '같음' : '다름!'}`)
    res.push(`   획득: 퀘스트(${q.type}) ${hits ? 'O' : 'X'} ${hits}/${tries}회 (기본 조준 ${plainHits}/${plainTries}), 첫 성공 ${firstHit || '없음'} / 시도 중 총 획득 ${anyGot}개, 한 번에 최대 ${bestGrab}개, 이탈 ${outsideSum} / 물리 ${stepMs.toFixed(2)}ms/스텝(전부 깨움) / ${wt}${rhythmText}${bad.length ? ' / 실패: ' + bad.join(', ') : ' / 통과'}`)
    sum.push({ no, ok: !bad.length })
  }
  res.push(`[스테이지 테스트 종합] ${sum.filter((s) => s.ok).length}/${sum.length} 통과${fails ? ' (실패 있음)' : ''}`)
  if (fails) process.exitCode = 1
  return res
}

// 스테이지별 평균 판 수 측정: 기본 조준(흔들기 없음)으로 N판을 서로 다른 목표 인형·조준 오차(R2 수열, 무작위 아님)로 각각 새 스테이지에서 내려 본다.
// p = 목표 상품이 1개 이상 나온 판의 비율 → 평균 판 수 ≈ 필요 개수 / p. 실행: STAGES_AVG=24 [STAGE_NO=3] node tools/test_claw.mjs
function avgPlays(no, n) {
  const st = getStage(process.env.COUNTRY || 'korea', no), q = st.quest
  const { world, claw } = setup(st.hubTop)
  const A = loadStage(world, st, { claw })
  const cand = A.products.map((p, i) => i).filter((i) => questHit(q, A.products[i].typeId))
  cand.sort((a, b) => { const ta = A.products[a].body.translation(), tb = A.products[b].body.translation(); return Math.hypot(ta.x - EXIT_POS.x, ta.z - EXIT_POS.z) - Math.hypot(tb.x - EXIT_POS.x, tb.z - EXIT_POS.z) })
  let hit = 0, items = 0
  const frac = (v) => v - Math.floor(v)
  for (let k = 0; k < n; k++) {
    const idx = cand[Math.floor(frac(k * 0.618034) * cand.length)]
    const r = stageTry(st, { idx, ox: (frac(k * 0.754878) - 0.5) * 0.4, oz: (frac(k * 0.569840) - 0.5) * 0.4 })
    const gn = r.got.filter((id) => questHit(q, id)).length
    if (gn) hit++
    items += gn
  }
  const p = Math.max(hit, 0.5) / n
  return `[평균 판 수 ${no} ${st.name.ko}] 목표 후보 ${cand.length}개, ${n}판 중 목표 획득 ${hit}판 (p=${p.toFixed(2)}) → 필요 ${q.count}개 ≈ ${(q.count / p).toFixed(1)}판 / 판당 목표 ${(items / n).toFixed(2)}개 → ≈ ${(q.count / Math.max(items, 0.5) * n).toFixed(1)}판 (목표 ${st.avgTries})`
}
if (process.env.STAGES_PROBE) {
  // 개발용: 스테이지의 목표 후보 인형마다 조준 오차 4가지로 내려 인형별 성공률을 본다
  let st = getKoreaStage(Number(process.env.STAGES_PROBE))
  const PT = process.env.PROBE_TYPE // 지정하면 배치의 모든 인형을 그 종류로 바꿔(위치 그대로) 칸마다 난이도를 본다
  if (PT) st = { ...st, quest: { type: 'collect', product: PT, count: 1 }, layout: st.layout.map((c) => (c.id === 'tiger' ? c : { ...c, id: PT })) }
  const q = st.quest
  const { world, claw } = setup(st.hubTop)
  const A = loadStage(world, st, { claw })
  const lines = []
  A.products.forEach((p, i) => {
    if (!questHit(q, p.typeId)) return
    const t = p.body.translation()
    let h = 0
    const why = []
    for (const [ox, oz] of [[0, 0], [0.15, 0.1], [-0.15, -0.1], [0.1, -0.15], [-0.1, 0.18], [0.2, -0.05]]) { const r = stageTry(st, { idx: i, ox, oz }); why.push(`${r.stop}:${r.fin}`); if (r.got.some((id) => questHit(q, id))) h++ }
    if (process.env.PROBE_WHY) console.log(`#${i} ${why.join(' | ')}`)
    lines.push(`#${i} ${KO[p.typeId]} (${f2(t.x)},${f2(t.y)},${f2(t.z)}) 출구거리 ${f2(Math.hypot(t.x - EXIT_POS.x, t.z - EXIT_POS.z))} → ${h}/6`)
  })
  console.log(lines.join(String.fromCharCode(10)))
  process.exit(0)
}
if (process.env.STAGES_AVG) {
  const only = Number(process.env.STAGE_NO) || 0
  for (let no = 1; no <= stageCount(process.env.COUNTRY || 'korea'); no++) if (!only || only === no) console.log(avgPlays(no, Number(process.env.STAGES_AVG)))
  process.exit(0)
}

// ===================== 폭신함·집게 힘 측정 (v5) =====================
// ① 튕김(반발): 같은 충돌을 "이전 설정"(반발 0.1·평균 규칙·감쇠 0.2/0.8·속도 상한 없음·벽 반발 기본)과 "지금 설정"으로 비교
// ② 하강 압박 깊이 ③ 거리별 집게 힘(가까움·중간·멂) 획득률 ④ 운반 중 놓침 비율
function oldBox(world) {
  const fixed = (hx, hy, hz, x, y, z) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(1).setTranslation(x, y, z))
  fixed(C.BIN + 1, 0.5, C.BIN + 1, 0, -0.5, 0)
  fixed(0.5, 3, C.BIN + 1, -C.BIN - 0.5, 3, 0)
  fixed(0.5, 3, C.BIN + 1, C.BIN + 0.5, 3, 0)
}
function dollBody(world, mode, typeId, pos, vel, yaw = 0) {
  if (mode === 'new') {
    const p = createProduct(world, null, typeId, pos, yaw)
    p.body.setLinvel(vel, true)
    return p.body
  }
  // 이전 설정 (v4): 질량 0.6, 마찰 1.2, 반발 0.1(기본 평균 규칙), 감쇠 0.2 / 0.8
  const type = PRODUCT_TYPES[typeId]
  const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(0.2).setAngularDamping(0.8).setCcdEnabled(true).setLinvel(vel.x, vel.y, vel.z))
  for (const c of type.colliders) world.createCollider(RAPIER.ColliderDesc.ball(c.r).setTranslation(c.x || 0, c.y, c.z || 0).setMass(0.6 * c.massShare).setFriction(1.2).setRestitution(0.1), b)
  return b
}
const stepAny = (world, mode) => (mode === 'new' ? stepWorld(world) : world.step())
function bounceTests() {
  const res = {}
  for (const mode of ['old', 'new']) {
    const mk = () => {
      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
      world.timestep = C.STEP
      world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
      if (mode === 'new') buildMachine(world, null)
      else oldBox(world)
      return world
    }
    // (a) 바닥: 높이 2.5 에서 떨어뜨림 → 처음 닿은 뒤 다시 올라간 최대 높이
    let w = mk()
    let b = dollBody(w, mode, 'mongle', { x: 0, y: 2.5, z: 0 }, { x: 0, y: 0, z: 0 })
    let minY = 9, apex = 0, landed = false
    for (let i = 0; i < 240; i++) {
      stepAny(w, mode)
      const y = b.translation().y, vy = b.linvel().y
      if (!landed && y < 0.4 && vy >= -0.01) landed = true
      if (landed) { apex = Math.max(apex, y); minY = Math.min(minY, y) }
    }
    const floorBounce = Math.max(0, apex - minY)
    // (b) 벽: 속도 6 으로 왼쪽 벽에 던짐 → 닿은 뒤 벽에서 멀어진 최대 거리·속도
    w = mk()
    b = dollBody(w, mode, 'mongle', { x: -C.BIN + 1.2, y: 0.02, z: 0 }, { x: -6, y: 0, z: 0 })
    let minX = 9, back = 0, vback = 0, hit = false
    for (let i = 0; i < 180; i++) {
      stepAny(w, mode)
      const t = b.translation(), v = b.linvel()
      if (t.x < minX) minX = t.x
      else hit = true
      if (hit) { back = Math.max(back, t.x - minX); vback = Math.max(vback, v.x) }
    }
    // (c) 인형끼리: 던진 인형(속도 5)이 정지한 인형에 부딪힘 → 맞은 인형의 최대 속도, 던진 인형이 되튕긴 최대 속도
    w = mk()
    const target = dollBody(w, mode, 'mongle', { x: 0, y: 0.02, z: 0 }, { x: 0, y: 0, z: 0 })
    const shot = dollBody(w, mode, 'mongle', { x: 1.5, y: 0.02, z: 0 }, { x: -5, y: 0, z: 0 })
    let vt = 0, vr = 0
    for (let i = 0; i < 180; i++) {
      stepAny(w, mode)
      vt = Math.max(vt, Math.hypot(target.linvel().x, target.linvel().z))
      vr = Math.max(vr, shot.linvel().x)
    }
    res[mode] = { floorBounce, back, vback, vt, vr }
  }
  const O = res.old, N = res.new
  const r = (a, b) => `${f2(a)}→${f2(b)}`
  return [
    `[튕김 ①] 바닥 낙하(2.5) 되튐 높이 ${r(O.floorBounce, N.floorBounce)} / 벽 충돌(6/s) 되튐 거리 ${r(O.back, N.back)}, 되튐 속도 ${r(O.vback, N.vback)} / 인형끼리(5/s): 던진 인형 되튐 속도 ${r(O.vr, N.vr)}, 맞은 인형 최대 속도 ${r(O.vt, N.vt)} (이전→지금)`,
    `   질량(부피 비례): ${['mongle', 'rabbit', 'magpie', 'songpyeon', 'bokju', 'tiger'].map((id) => `${KO[id]} ${f2(productMass(id))}`).join(' ')} / 대왕호랑이(1.9배) ${f2(productMass('tiger', 1.9))}`,
  ]
}

// 스테이지 1 배치에서 몽글곰을 4가지 조준(정중앙·오른쪽 0.12·뒤 0.12·대각)으로 내려 본다. 출구까지 거리별(가까움 <3.0 / 중간 / 멂 ≥4.2) 집계
// 들림 = 올라가 끝났을 때 목표가 1.5 이상 올라가 있음, 운반 중 놓침 = 들렸는데 출구에 못 넣음
function gripTests() {
  const STAGES = (process.env.GRIP_STAGES || '1,2').split(',').map((n) => getKoreaStage(Number(n)))
  const AIM = [[0, 0], [0.12, 0], [0, -0.12], [0.085, 0.085]]
  const bucket = (d) => (d < 3.0 ? 'near' : d < 4.2 ? 'mid' : 'far')
  const agg = { near: { n: 0, lift: 0, got: 0 }, mid: { n: 0, lift: 0, got: 0 }, far: { n: 0, lift: 0, got: 0 } }
  const depthAll = []
  let nDolls = 0
  const jobs = []
  for (const st of STAGES) {
    const L0 = (() => { const { world, claw } = setup(st.hubTop); return loadStage(world, st, { claw }) })()
    L0.products.forEach((p, i) => jobs.push([st, i]))
    nDolls += L0.products.length
  }
  for (const [st, idx] of jobs) for (const [ox, oz] of AIM) {
    const { world, claw } = setup(st.hubTop)
    claw.setGripScale((st.gripScale ?? 1) * (Number(process.env.MULT) || 1))
    const L = loadStage(world, st, { claw })
    const target = L.products[idx]
    const t = target.body.translation()
    const d = Math.hypot(t.x - EXIT_POS.x, t.z - EXIT_POS.z)
    const m = clampToMoveLimit(t.x + ox, t.z + oz)
    run(world, claw, 10, () => {
      const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, dd = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
      if (dd <= s) { claw.hub.x = m.x; claw.hub.z = m.z; return true }
      claw.hub.x += (dx / dd) * s; claw.hub.z += (dz / dd) * s
    })
    run(world, claw, 0.3)
    const seq = createGrabSequence(claw)
    const y0 = target.body.translation().y
    let lifted = false, firstY = null
    seq.onAscended = () => { lifted = target.body.translation().y - y0 > 1.5 }
    seq.start()
    let got = false
    const fell = () => { const tt = target.body.translation(); if (tt.y < C.GONE_Y) { got = inExit(tt); return true } }
    run(world, claw, 25, () => {
      if (firstY === null && seq.phase === 'descend' && claw.sensed.pressed.size) firstY = claw.hub.y
      return fell() || seq.update(C.STEP) === 'done'
    })
    run(world, claw, 1, fell)
    const a = agg[bucket(d)]
    a.n++
    if (lifted) a.lift++
    if (got) a.got++
    if (firstY !== null) depthAll.push(firstY - seq.stopY)
  }
  const pc = (a, b) => Math.round((100 * a) / Math.max(1, b))
  const lostOf = (a) => Math.max(0, a.lift - a.got)
  const row = (k, name) => { const a = agg[k]; return `${name} ${a.got}/${a.n} (${pc(a.got, a.n)}%, 들림 ${a.lift}, 운반 중 놓침 ${lostOf(a)}/${a.lift} = ${pc(lostOf(a), a.lift)}%)` }
  const tot = { n: 0, lift: 0, got: 0 }
  for (const k of ['near', 'mid', 'far']) { tot.n += agg[k].n; tot.lift += agg[k].lift; tot.got += agg[k].got }
  const avgDepth = depthAll.length ? depthAll.reduce((a, b) => a + b, 0) / depthAll.length : 0
  return [
    `[거리별 집게 힘 ③] 스테이지 ${STAGES.map((s) => s.no).join('·')} 인형 ${nDolls}개 x 4조준 — ${row('near', '가까움(출구<3.0)')} / ${row('mid', '중간')} / ${row('far', '멂(≥4.2)')}`,
    `[운반 중 놓침 ④] 전체 획득 ${tot.got}/${tot.n} = ${pc(tot.got, tot.n)}% (3~6판에 1개 목표 = 17~33%), 들렸다가 출구 전에 놓침 ${lostOf(tot)}/${tot.lift} = ${pc(lostOf(tot), tot.lift)}%`,
    `[하강 압박 ②] 인형에 처음 닿은 허브 높이 → 멈춘 높이 평균 ${f2(avgDepth)} 만큼 더 눌러 내려감 (측정 ${depthAll.length}회; 이전 방식은 닿으면 바로 멈춰 0)`,
  ]
}

if (process.env.SOFT_ONLY) {
  console.log([...bounceTests(), ...gripTests()].join(String.fromCharCode(10)))
  process.exit(0)
}

// 집게 회전(yaw) 프로브: ① 30° 로 돌려 잡기 2회 → 결정성(끝 위치 같음)·벽 관통 0·각도 도달 ② 네 모서리 + yaw ±60° 에서 발 끝이 벽을 넘지 않음
function yawProbes() {
  const res = []
  const one = () => {
    const { world, claw } = setup()
    const p = createProduct(world, null, 'mongle', { x: -0.3, y: 0.02, z: -0.3 }, 0)
    run(world, claw, 1)
    claw.setYaw(Math.PI / 6)
    const r = playOnce(world, claw, p, -0.3, -0.3)
    return { r, yaw: claw.getYaw(), bad: wall.bad, min: -wall.max }
  }
  const a = one(), b = one()
  wall.max = -Infinity; wall.bad = 0
  const same = a.r.fin === b.r.fin && a.r.stop === b.r.stop && a.yaw === b.yaw
  const okYaw = Math.abs(a.yaw - Math.PI / 6) < 1e-6
  res.push(`[yaw 30° 잡기] 각도 ${(a.yaw * 180 / Math.PI).toFixed(1)}° 멈춤 ${a.r.stop} 획득 ${a.r.got ? 'O' : 'X'} 올린 높이 ${f2(a.r.liftedBy)} / 벽 관통 ${a.bad} (최소 여유 ${a.min.toFixed(3)}) / 결정성 ${same ? 'OK' : 'FAIL'} / 각도 도달 ${okYaw ? 'OK' : 'FAIL'}`)
  if (!same || !okYaw || a.bad) process.exitCode = 1
  let bad = 0, worst = Infinity
  for (const yw of [-Math.PI / 3, -Math.PI / 6, Math.PI / 6, Math.PI / 3]) for (const [cx, cz] of [[MOVE_LIMIT.minX, MOVE_LIMIT.minZ], [MOVE_LIMIT.maxX, MOVE_LIMIT.minZ], [MOVE_LIMIT.minX, MOVE_LIMIT.maxZ], [MOVE_LIMIT.maxX, MOVE_LIMIT.maxZ]]) {
    const { world, claw } = setup()
    claw.setYaw(yw)
    claw.hub.x = cx; claw.hub.z = cz
    run(world, claw, 2) // 순간이동·회전 과도 구간은 제외하고 정착 뒤 1초만 본다
    wall.max = -Infinity; wall.bad = 0
    run(world, claw, 1)
    if (process.env.YAWDBG) console.log('  yaw', (yw * 180 / Math.PI).toFixed(0), 'corner', cx.toFixed(2), cz.toFixed(2), 'bad', wall.bad, 'min', (-wall.max).toFixed(3))
    bad += wall.bad; worst = Math.min(worst, -wall.max)
    wall.max = -Infinity; wall.bad = 0
  }
  // 360° 이상 연속 회전: 0·90·180·270·359·400° 와 음수 방향에서 잡기 + 네 모서리 벽 관통, 각도 정규화(|yaw| ≤ 2π), 자세 도달(2π 나머지)
  {
    const wrap = (v) => ((v % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI
    const list = process.env.YAWLIST ? process.env.YAWLIST.split(',').map(Number) : [0, 90, 180, 270, 359, 400, -90, -400, 720 + 30]
    const lines = []
    let badAll = 0, badPose = 0, badNorm = 0, notGot = 0, dropped = 0
    for (const deg of list) {
      const v = (deg * Math.PI) / 180
      const { world, claw } = setup()
      const p = createProduct(world, null, 'mongle', { x: -0.3, y: 0.02, z: -0.3 }, 0)
      run(world, claw, 1)
      claw.setYaw(v)
      const r = playOnce(world, claw, p, -0.3, -0.3)
      const yw = claw.getYaw()
      if (Math.abs(yw) > 2 * Math.PI + 1e-6) badNorm++
      if (Math.abs(wrap(yw - v)) > 1e-6) badPose++
      badAll += wall.bad
      if (!r.got) notGot++
      lines.push(`${deg}°:${r.got ? 'O' : 'X'}/${wall.bad}`)
      wall.max = -Infinity; wall.bad = 0
      // 모서리 + 벽 관통
      let cb = 0
      for (const [cx, cz] of [[MOVE_LIMIT.minX, MOVE_LIMIT.minZ], [MOVE_LIMIT.maxX, MOVE_LIMIT.minZ], [MOVE_LIMIT.minX, MOVE_LIMIT.maxZ], [MOVE_LIMIT.maxX, MOVE_LIMIT.maxZ]]) {
        const s2 = setup()
        s2.claw.setYaw(v)
        s2.claw.hub.x = cx; s2.claw.hub.z = cz
        run(s2.world, s2.claw, 6)
        wall.max = -Infinity; wall.bad = 0
        run(s2.world, s2.claw, 1)
        cb += wall.bad
        wall.max = -Infinity; wall.bad = 0
      }
      badAll += cb
    }
    res.push(`[yaw 360° 연속] ${lines.join(' ')} (획득/단독 잡기 관통) / 모서리 포함 벽 관통 합계 ${badAll}, 정규화 위반 ${badNorm}, 자세 불일치 ${badPose}, 획득 못 한 각도 ${notGot} ${badAll || badNorm || badPose ? 'FAIL' : 'OK'}`)
    if (badAll || badNorm || badPose) process.exitCode = 1
  }
  res.push(`[yaw 모서리] 4각도 x 4모서리 벽 관통 ${bad} (최소 여유 ${worst.toFixed(3)}) ${bad ? 'FAIL' : 'OK'}`)
  if (bad) process.exitCode = 1
  return res
}

if (process.env.YAWONLY) {
  console.log(yawProbes().join(String.fromCharCode(10)))
  process.exit(process.exitCode || 0)
}
// fx 자체 시험 (임시 스테이지를 코드 안에서 만든다 — 저장소에는 아무 데이터도 남기지 않음): FX_SELFTEST=1 node tools/test_claw.mjs
// ① 튀는 높이 실측 (정착한 인형 한 개를 패드 위에서 한 번 튀게 해 최고점 − 정지 높이) ② 임시 스테이지(한국 3번 배치 + 패드 2개) 조작 없이 60초
function fxSelfTest() {
  const res = []
  for (const [lift, fwd] of [[1.0, 0.3], [1.3, 0.3], [1.5, 0.3], [1.5, 0]]) {
    const { world, claw } = setup()
    const p = createProduct(world, null, 'mongle', { x: -1.2, y: 0.02, z: 0.8 }, 0)
    run(world, claw, 2)
    const t0 = p.body.translation()
    const fx = { type: 'pad', period: 2.4, lift, fwd, pads: [{ x: -1.2, z: 0.8, r: 0.7, dir: 'exit' }] }
    const n = applyFx([p], fx, null)
    let maxY = t0.y
    run(world, claw, 1.2, () => { maxY = Math.max(maxY, p.body.translation().y) })
    const t1 = p.body.translation()
    res.push(`[fx 튀는 높이] lift ${lift} fwd ${fwd}: 임펄스 ${n}개 → 최고 ${(maxY - t0.y).toFixed(3)} (계산 ${hopHeight(lift).toFixed(3)}), 1.2초 뒤 수평 이동 ${Math.hypot(t1.x - t0.x, t1.z - t0.z).toFixed(2)}`)
  }
  const base = getStage('korea', 3)
  const tmp = { ...base, fx: { type: 'pad', period: 2.4, lift: 1.3, fwd: 0.3, pads: [{ x: base.layout[0].x, z: base.layout[0].z, r: 0.9, dir: 'exit' }, { x: base.layout[5].x, z: base.layout[5].z, r: 0.7, dir: 180, fwd: 0 }] } } // 패드를 실제 인형 위치에 둔다
  const r = fxIdleSim(tmp)
  res.push(`[fx 임시 스테이지 ${base.name.ko}]${r.text}${r.fails.length ? ' / 실패: ' + r.fails.join(', ') : ' / 통과'}`)
  if (r.fails.length) process.exitCode = 1
  // wind(산들바람) 임시 스테이지: 바람은 집게만 밀므로 인형 이동·출구 유입은 0 이어야 한다 (집게가 클램프 안쪽에 머무는지는 wall 검사가 본다)
  const w = fxIdleSim({ ...base, fx: { type: 'wind', period: 5, gust: 1.2, dir: 45, strength: 0.4 } })
  res.push(`[fx wind 임시 스테이지 ${base.name.ko}]${w.text}${w.fails.length ? ' / 실패: ' + w.fails.join(', ') : ' / 통과'}`)
  if (w.fails.length) process.exitCode = 1
  // ice(얼음 바닥) 임시 스테이지: 마찰 0.08 얼음판을 출구와 먼 쪽(왼쪽·뒤쪽) 넓게 깔고 인형을 판 두께만큼 올려 둔다. 조작이 없으면 아무것도 움직이지 않아야 한다 (출구 유입 0 · 상자 밖 0 · 관통 0)
  const zones = [{ x: -1.6, z: -0.25, w: 2.6, d: 5.3, friction: 0.08 }, { x: 1.6, z: -2.25, w: 2.6, d: 1.3, friction: 0.08 }]
  const ice = fxIdleSim({ ...base, fx: { type: 'ice', zones }, props: [...(base.props || []), ...iceProps(zones)], layout: base.layout.map((c) => (onIce(zones, c.x, c.z, c.y) ? { ...c, y: c.y + ICE_THICK } : c)) })
  res.push(`[fx ice 임시 스테이지 ${base.name.ko}]${ice.text}${ice.fails.length ? ' / 실패: ' + ice.fails.join(', ') : ' / 통과'}`)
  if (ice.fails.length) process.exitCode = 1
  return res
}
if (process.env.FX_SELFTEST) {
  console.log(fxSelfTest().join(String.fromCharCode(10)))
  process.exit(process.exitCode || 0)
}
if (process.env.STAGES_ONLY) {
  console.log([...stageTests(), ...yawProbes()].join(String.fromCharCode(10)))
  process.exit(process.exitCode || 0)
}

// ①② 단독 상품
for (const [label, id, yaw] of [['몽글곰', 'mongle', 0], ['몽글곰 45°', 'mongle', Math.PI / 4], ['달토끼', 'rabbit', 0], ['달토끼 90°', 'rabbit', Math.PI / 2], ['까봉이', 'magpie', 0], ['까봉이 90°', 'magpie', Math.PI / 2]]) {
  const { world, claw } = setup()
  const p = createProduct(world, null, id, { x: -0.3, y: 0.02, z: -0.3 }, yaw)
  run(world, claw, 1)
  const r = playOnce(world, claw, p, -0.3, -0.3)
  out.push(`[단독 ${label}] 멈춤 ${r.stop}@hubY ${f2(r.stopY)} / 올린 높이 ${f2(r.liftedBy)} / 출구 획득 ${r.got ? "O" : "X"} (끝 위치 ${r.fin}) / 끝난 집게 위치 (${f2(r.end.x)},${f2(r.end.z)}) / ${wallText()}`)
}

// ③ 상품이 몰린 곳: 몽글곰 주위 0.62 간격으로 8개 + 위에 2개 더 얹음
for (const yaw of [0, 0.7]) {
  const { world, claw } = setup()
  const bear = createProduct(world, null, 'mongle', { x: -0.4, y: 0.02, z: -0.4 }, yaw)
  const kinds = ['mongle', 'rabbit', 'magpie', 'rabbit', 'magpie', 'mongle', 'rabbit', 'magpie']
  let i = 0
  for (const dx of [-0.62, 0, 0.62]) for (const dz of [-0.62, 0, 0.62]) {
    if (!dx && !dz) continue
    createProduct(world, null, kinds[i], { x: -0.4 + dx, y: 0.02, z: -0.4 + dz }, i++ + yaw)
  }
  createProduct(world, null, 'magpie', { x: -0.4 + 0.45, y: 1.0, z: -0.4 }, 0.3)
  createProduct(world, null, 'rabbit', { x: -0.4, y: 1.0, z: -0.4 - 0.5 }, 1.1)
  run(world, claw, 1.5)
  const r = playOnce(world, claw, bear, -0.4, -0.4)
  out.push(`[몰림 yaw ${yaw}] 멈춤 ${r.stop}@hubY ${f2(r.stopY)} (누르는 힘 ${f2(r.push)}) / 몽글곰 올린 높이 ${f2(r.liftedBy)} / 출구 획득 ${r.got ? 'O' : 'X'} / ${wallText()}`)
}

// 게임과 같은 고정 배치(stage.js 의 STAGE.layout)에서 몽글곰 5개마다 조준 4가지(정중앙·오른쪽 0.12·뒤 0.12·대각선)로 내려 본 성공률 = 20회
// + 달토끼·까봉이는 정중앙 조준 1회씩 (참고)
const layoutSetup = () => {
  const { world, claw } = setup()
  const ps = STAGE.layout.map((L) => createProduct(world, null, L.id, { x: L.x, y: 0.05, z: L.z }, L.yaw))
  run(world, claw, 1.5)
  return { world, claw, ps }
}
{
  const AIM = [[0, 0], [0.12, 0], [0, -0.12], [0.085, 0.085]]
  const byType = {}
  STAGE.layout.forEach((L, i) => (byType[L.id] ||= []).push(i))
  let tried = 0, lifted = 0, got = 0, early = 0
  for (const idx of byType.mongle) for (const [ox, oz] of AIM) {
    const { world, claw, ps } = layoutSetup()
    const target = ps[idx]
    const t = target.body.translation()
    const m = clampToMoveLimit(t.x + ox, t.z + oz)
    const r = playOnce(world, claw, target, m.x, m.z)
    tried++
    if (r.liftedBy > 1.5) lifted++
    if (r.got) got++
    if (r.stopY > 2.2) early++
    if (!r.got) out.push(`   실패: 몽글곰 (${f2(t.x)},${f2(t.z)}) 집게 (${f2(m.x)},${f2(m.z)}) ${r.stop}@${f2(r.stopY)} lift ${f2(r.liftedBy)} push ${f2(r.push)} fin ${r.fin}`)
  }
  out.push(`[게임 배치 몽글곰 ${tried}회] 들림 ${lifted} / 출구 획득 ${got} / 너무 일찍 멈춤(hubY>2.2) ${early} / ${wallText()}`)
  for (const id of ['rabbit', 'magpie']) {
    let n = 0, g = 0
    for (const idx of byType[id]) {
      const { world, claw, ps } = layoutSetup()
      const t = ps[idx].body.translation()
      const m = clampToMoveLimit(t.x, t.z)
      const r = playOnce(world, claw, ps[idx], m.x, m.z)
      n++
      if (r.got) g++
    }
    out.push(`[게임 배치 ${id === 'rabbit' ? '달토끼' : '까봉이'} ${n}회] 출구 획득 ${g} / ${wallText()}`)
  }
}

// QUICK=1 이면 여기까지(단독·몰림·게임 배치)만 돌리고 끝낸다 (집게 힘 조정용)
if (process.env.QUICK) {
  console.log(out.join('\n'))
  process.exit(0)
}

// ⑤ 네 모서리·벽 근처 하강: 곰을 벽에 붙여 두고, 집게를 이동 한계까지 밀어 내린다
// 벽에 붙인 곰의 중심 위치: 곰 몸통 반지름 0.34 + 발 두께 0.1 + 여유 → 벽에서 0.6 (완전히 맞닿은 곰은 발이 벽 쪽으로 못 들어가 어떤 집게도 못 잡는다. 0.45 일 때 0/8)
const WC = C.BIN - 0.6
{
  const cases = [
    ['왼뒤 모서리', -WC, -WC], ['오른뒤 모서리', WC, -WC], ['왼앞 모서리', -WC, WC], ['출구 옆 앞', 0.2, WC],
    ['왼쪽 벽', -WC - 0.05, 0], ['오른쪽 벽', WC + 0.05, -0.5], ['뒤 벽', 0, -WC - 0.05], ['앞 벽', -0.5, WC + 0.05],
  ]
  let got = 0
  for (const [label, bx, bz] of cases) {
    const { world, claw } = setup()
    const bear = createProduct(world, null, 'mongle', { x: bx, y: 0.02, z: bz }, 0.4)
    createProduct(world, null, 'rabbit', { x: bx * 0.5, y: 0.02, z: bz * 0.5 }, 0.2)
    run(world, claw, 1)
    const t = bear.body.translation()
    const m = clampToMoveLimit(t.x, t.z)
    const r = playOnce(world, claw, bear, m.x, m.z)
    if (r.got) got++
    out.push(`   [${label}] 몽글곰 (${f2(t.x)},${f2(t.z)}) 집게 (${f2(m.x)},${f2(m.z)}) 멈춤 ${r.stop}@${f2(r.stopY)} 올린 ${f2(r.liftedBy)} 획득 ${r.got ? 'O' : 'X'} / ${wallText()}`)
  }
  out.push(`[모서리·벽 ${cases.length}회] 출구 획득 ${got}`)
}

// ⑥ 빈 집게를 이동 범위 네 모서리까지 옮겨 바닥까지 내렸다 올리고 출구에서 크게 벌림
{
  const L = MOVE_LIMIT
  const { world, claw } = setup()
  for (const [x, z] of [[L.minX, L.minZ], [L.maxX, L.minZ], [L.minX, L.maxZ], [L.maxX, L.maxZ]]) playOnce(world, claw, null, x, z)
  out.push(`[빈 집게 네 모서리 하강] ${wallText()}`)
}

// ④ 강한 충격: 게임 배치 전체에 0.5초마다 속도 ~25/s 충격 12회
{
  const { world, claw } = setup()
  let s = 12345
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  const ps = STAGE.layout.map((L) => createProduct(world, null, L.id, { x: L.x, y: 0.05, z: L.z }, L.yaw))
  run(world, claw, 1)
  let maxH = 0, maxY = 0, k = 0, mx = ''
  const outs = new Set()
  run(world, claw, 6, () => {
    if (k++ % 30 === 0) for (const p of ps) {
      const imp = 25 * p.body.mass(), a = rnd() * Math.PI * 2, up = 0.3 + rnd() * 0.7
      p.body.applyImpulse({ x: Math.cos(a) * imp, y: up * imp, z: Math.sin(a) * imp }, true)
    }
    for (const p of ps) {
      const t = p.body.translation()
      if (t.y > 0 && Math.max(Math.abs(t.x), Math.abs(t.z)) > maxH) { maxH = Math.max(Math.abs(t.x), Math.abs(t.z)); mx = `${p.typeId} ${f2(t.x)},${f2(t.y)},${f2(t.z)}` }
      maxY = Math.max(maxY, t.y)
      if (isOutside(t)) outs.add(p)
    }
  })
  out.push(`[충격] 상자 밖 ${outs.size}개 / 최대 |x|,|z| ${f2(maxH)} (벽 ${C.BIN}, ${mx}) / 최고 y ${f2(maxY)} (천장 ${C.CEILING_Y}) / ${wallText()}`)
}

// ===================== 진자 흔들림·기울기 (docs/CLAW_MECHANICS.md 3-7) =====================
// 조이스틱 입력 흉내: 매 단계 dir(-1~1)·MOVE_SPEED 로 캐리지를 옮긴다 (게임의 moveHub 와 같은 방식, 이동 범위 안)
const joyStep = (claw, dx, dz) => {
  const m = clampToMoveLimit(claw.hub.x + dx * C.MOVE_SPEED * C.STEP, claw.hub.z + dz * C.MOVE_SPEED * C.STEP)
  claw.hub.x = m.x
  claw.hub.z = m.z
}
// 흔들림 상한 검사: 허브가 캐리지에서 벗어난 거리 ≤ 상한, 허브가 이동 범위(벽 여유) 안
const lim = { off: 0, outRange: 0, overCap: 0 }
function checkSway(claw) {
  const t = claw.hubBody.translation()
  const off = Math.hypot(t.x - claw.hub.x, t.z - claw.hub.z)
  lim.off = Math.max(lim.off, off)
  const cap = claw.sway().mode === 'drop' ? C.SWAY_MAX_DROP : C.SWAY_MAX
  if (off > cap + 1e-6) lim.overCap++
  const L = MOVE_LIMIT
  if (t.x < L.minX - 1e-6 || t.x > L.maxX + 1e-6 || t.z < L.minZ - 1e-6 || t.z > L.maxZ + 1e-6) lim.outRange++
}
const runS = (world, claw, sec, fn) => run(world, claw, sec, () => { checkSway(claw); return fn && fn() })
// 고유 주기에 맞춘 좌우 입력 (사각파): 반 주기마다 방향을 바꾼다. cycles 번 왕복
// jitter: 반 주기마다 곱할 비율 목록 (사람 손 리듬 흉내, 고정 값이라 결정적). first: 처음 미는 방향
function pump(world, claw, period, cycles, axis = 'x', jitter = [1], first = 1) {
  let peak = 0
  for (let h = 0; h < cycles * 2; h++) {
    const dir = h % 2 === 0 ? first : -first
    runS(world, claw, (period / 2) * jitter[h % jitter.length], () => {
      if (axis === 'x') joyStep(claw, dir, 0)
      else joyStep(claw, 0, dir)
      peak = Math.max(peak, amount(claw))
    })
  }
  return peak
}
const pct = (v) => `${Math.round(v * 100)}%`
// 흔들림 크기 0~1 (진폭 = 각도와 각속도로 계산한 최대 각도 / SWAY_MAX_ANGLE). 게임에는 쓰이지 않는 측정용
const SWAY_G = ((2 * Math.PI) / C.SWAY_PERIOD) ** 2 * C.SWAY_LENGTH
const amount = (claw) => {
  const q = claw.sway()
  return Math.min(1, Math.sqrt(q.x ** 2 + q.z ** 2 + (q.wx ** 2 + q.wz ** 2) / (SWAY_G / q.L)) / C.SWAY_MAX_ANGLE)
}
{
  // ① 이동 후 정지: 출발 → 1.5초 이동 → 정지, 흔들림 크기와 가라앉는 시간
  const { world, claw } = setup()
  claw.reset(-0.8, 0)
  run(world, claw, 0.5)
  runS(world, claw, 1.0, () => joyStep(claw, 1, 0))
  let peak = 0, tQuiet = -1, t = 0
  runS(world, claw, 6, () => {
    t += C.STEP
    const a = amount(claw)
    peak = Math.max(peak, a)
    if (tQuiet < 0 && a < 0.05) tQuiet = t
  })
  out.push(`[흔들림 정지] 최고 속도에서 멈춤 → 최대 ${pct(peak)} (허브 ${f2(peak * C.SWAY_MAX)}쯤) / 5% 아래까지 ${tQuiet < 0 ? '6초 넘음' : f2(tQuiet) + '초'}`)
}
{
  // ② 공진: 주기 1.3초(±10%) 사각파 4회 왕복 → 최대의 90% 이상 / 0.5초 주기 → 40% 미만
  const res = []
  for (const per of [C.SWAY_PERIOD * 0.9, C.SWAY_PERIOD, C.SWAY_PERIOD * 1.1, 0.5]) {
    const { world, claw } = setup()
    claw.reset(0, 0)
    run(world, claw, 0.5)
    const steps = []
    for (const n of [1, 2, 3, 4]) {
      // 같은 입력을 n 회 왕복까지 (결정적이므로 처음부터 다시)
      const s2 = setup()
      s2.claw.reset(0, 0)
      run(s2.world, s2.claw, 0.5)
      steps.push(pump(s2.world, s2.claw, per, n))
    }
    res.push(`주기 ${per.toFixed(2)}초: ${steps.map(pct).join('→')}`)
  }
  {
    // 사람 손처럼 반 주기 간격이 ±10% 흔들리는 리듬 (1.1, 0.9, 1.0 반복)
    const s2 = setup()
    s2.claw.reset(0, 0)
    run(s2.world, s2.claw, 0.5)
    res.push(`1.3초 ±10% 불규칙 리듬 4회: ${pct(pump(s2.world, s2.claw, C.SWAY_PERIOD, 4, 'x', [1.1, 0.9, 1.0, 0.92, 1.08]))}`)
  }
  out.push(`[공진] 1~4회 왕복 후 최대 진폭 / ${res.join(' / ')}`)
}
{
  // ③ 감쇠: 최대 진폭 → 입력 멈춤. 5초 뒤 남은 크기, 10% 이하까지 걸린 시간 / ④ 하강 1.8초 동안 손실
  const { world, claw } = setup()
  claw.reset(0, 0)
  run(world, claw, 0.5)
  pump(world, claw, C.SWAY_PERIOD, 5)
  const a0 = amount(claw)
  let t = 0, at5 = 0, t10 = -1
  runS(world, claw, 9, () => {
    t += C.STEP
    const a = amount(claw)
    if (Math.abs(t - 5) < C.STEP / 2) at5 = a
    if (t10 < 0 && a <= 0.1) t10 = t
  })
  const d = setup()
  d.claw.reset(0, 0)
  run(d.world, d.claw, 0.5)
  pump(d.world, d.claw, C.SWAY_PERIOD, 5)
  const b0 = amount(d.claw)
  const seq = createGrabSequence(d.claw)
  seq.start()
  let maxOff = 0, tt = 0
  runS(d.world, d.claw, 1.8, () => {
    tt += C.STEP
    seq.update(C.STEP)
    const h = d.claw.hubBody.translation()
    maxOff = Math.max(maxOff, Math.abs(h.x - d.claw.hub.x))
  })
  const b1 = amount(d.claw)
  out.push(`[감쇠] 시작 ${pct(a0)} → 5초 뒤 ${pct(at5)} (기준 ≥20%) / 10% 이하까지 ${t10 < 0 ? '9초 넘음' : f2(t10) + '초'} (기준 ≤8초)`)
  out.push(`[하강 중 흔들림] 내리기 시작 ${pct(b0)} → 1.8초 뒤(${d.seq ? '' : seq.phase}, hubY ${f2(d.claw.hub.y)}) ${pct(b1)} (손실 ${pct(1 - b1 / b0)}, 기준 ≤30%) / 하강 중 허브 최대 흔들림 ${f2(maxOff)}`)
}
{
  // ⑤ 최대 진폭으로 벽·모서리 쪽에서 흔들며 내리기: 발 관통 0, 상한 지킴 (빈 집게)
  const M = MOVE_LIMIT
  for (const [x, z, axis] of [[M.minX, 0, 'x'], [M.maxX, -0.5, 'x'], [0, M.minZ, 'z'], [-0.5, M.maxZ, 'z'], [M.minX, M.minZ, 'x'], [M.minX + 0.3, M.minZ, 'z']]) {
    const { world, claw } = setup()
    claw.reset(x, z)
    run(world, claw, 0.3)
    pump(world, claw, C.SWAY_PERIOD, 5, axis)
    const seq = createGrabSequence(claw)
    seq.start()
    runS(world, claw, 12, () => seq.update(C.STEP) === 'done')
  }
  out.push(`[최대 진폭 벽 하강 6회] ${wallText()}`)
  out.push(`[흔들림 상한] 허브-캐리지 최대 ${f2(lim.off)} (이동 ${C.SWAY_MAX} / 하강 ${C.SWAY_MAX_DROP}) / 상한 초과 ${lim.overCap} / 이동 범위 밖 ${lim.outRange}`)
}
{
  // ⑥ 기울기: 최대 진폭으로 흔들 때 허브가 진자 각도만큼 기울어야 한다 (물리 회전, 발·충돌체도 같이 기움)
  const { world, claw } = setup()
  claw.reset(0, 0)
  run(world, claw, 0.5)
  pump(world, claw, C.SWAY_PERIOD, 5)
  let maxTilt = 0, maxDiff = 0, maxTip = 0
  const tilt0 = claw.fingerPoints().map((v) => v.clone()) // 비교용: 지금 자세
  run(world, claw, 3, () => {
    const q = claw.hubBody.rotation()
    const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)))
    const sw = claw.sway()
    const h = claw.hubBody.translation()
    const off = Math.hypot(h.x - claw.hub.x, h.z - claw.hub.z)
    const want = Math.asin(Math.min(1, off / sw.L))
    maxTilt = Math.max(maxTilt, ang)
    maxDiff = Math.max(maxDiff, Math.abs(ang - want))
    for (const v of claw.fingerPoints()) maxTip = Math.max(maxTip, Math.hypot(v.x - h.x, v.z - h.z))
  })
  void tilt0
  out.push(`[기울기] 최대 진폭에서 허브 최대 기울기 ${f2((maxTilt * 180) / Math.PI)}° (상한 ${f2((C.SWAY_MAX_ANGLE * 180) / Math.PI)}°) / 진자 각도와 차이 최대 ${f2((maxDiff * 180) / Math.PI)}° / 허브 중심에서 발 끝 최대 수평 거리 ${f2(maxTip)} / ${wallText()}`)
}
{
  // ⑦ 흔들어서 출구 옆 인형 쳐 넣기: 출구 칸막이 바로 옆 몽글곰. 캐리지는 곰에서 0.45 떨어진 곳 (출구 반대쪽)
  // 공진으로 크게 흔든 뒤 잠깐 기다렸다가(0~1.2초, 0.1초 간격: 흔들림 위상을 고르는 것) 내리기 (게이지 같은 장치는 없다 — 물리만 본다)
  // 비교: 같은 캐리지 위치에서 흔들림 없이 내리기 → 곰이 거의 안 움직여야 흔들림이 의미 있음
  const B = { x: EXIT_INNER - 0.5, z: C.BIN - 0.6 }
  const X0 = B.x - 0.45
  const swingDrop = (wait, swing) => {
    const { world, claw } = setup()
    const bear = createProduct(world, null, 'mongle', { x: B.x, y: 0.02, z: B.z }, 0.2)
    claw.reset(X0, B.z)
    run(world, claw, 1)
    const b0 = bear.body.translation()
    if (swing) pump(world, claw, C.SWAY_PERIOD, 5, 'x', [1], -1)
    run(world, claw, wait)
    const amt = amount(claw)
    const seq = createGrabSequence(claw)
    seq.start()
    let got = false
    let moved = 0
    const watch = () => {
      const t = bear.body.translation()
      if (seq.phase === 'descend' || seq.phase === 'close') moved = Math.max(moved, Math.hypot(t.x - b0.x, t.z - b0.z))
      if (t.y < C.ACQUIRE_Y && inExit(t)) { got = true; return true }
    }
    runS(world, claw, 20, () => watch() || seq.update(C.STEP) === 'done')
    run(world, claw, 1.5, watch)
    const t = bear.body.translation()
    return { got, amt, moved, fin: `(${f2(t.x)},${f2(t.y)},${f2(t.z)})` }
  }
  const still = swingDrop(0.3, false)
  const rows = []
  let ok = 0, firstOk = -1
  for (let i = 0; i <= 12; i++) {
    const w = i * 0.1
    const r = swingDrop(w, true)
    rows.push(`${w.toFixed(1)}s:${r.got ? "O" : "x"}${pct(r.amt)}/이동${r.moved.toFixed(2)}`)
    if (r.got) { ok++; if (firstOk < 0) firstOk = w }
  }
  out.push(`[흔들어 쳐 넣기] 출구 옆 몽글곰 (${f2(B.x)},${f2(B.z)}), 캐리지 (${f2(X0)},${f2(B.z)}) / 흔들림 없이 내리면: 획득 ${still.got ? 'O' : 'X'}, 곰 이동 ${f2(still.moved)} (기준 <0.2)`)
  out.push(`   흔들고 기다린 시간별 (획득·내릴 때 흔들림 크기): ${rows.join(' ')}`)
  out.push(`[흔들어 쳐 넣기 성공] ${ok}/13 타이밍`)
  if (firstOk >= 0) {
    // 결정성: 같은 입력 20번 → 결과가 모두 같아야 한다 (무작위 없음)
    const ref = swingDrop(firstOk, true)
    let same = 0
    for (let i = 0; i < 20; i++) {
      const r = swingDrop(firstOk, true)
      if (r.got === ref.got && r.fin === ref.fin) same++
    }
    out.push(`[결정성] 흔들기 ${firstOk.toFixed(1)}초 입력 20회 반복 → 같은 결과 ${same}/20 (끝 위치 ${ref.fin})`)
  }
  out.push(`[쳐 넣기 테스트] ${wallText()}`)
}
out.push(...stageTests())
const L = MOVE_LIMIT
out.push(`(이동 범위 x ${f2(L.minX)}~${f2(L.maxX)}, z ${f2(L.minZ)}~${f2(L.maxZ)} / 출구 위 대기 (${f2(CLAW_HOME.x)},${f2(CLAW_HOME.z)}))`)
console.log(out.join('\n'))
