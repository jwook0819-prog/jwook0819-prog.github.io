// 집게 끼임·관통 퍼즈 시험 (결정적 의사난수). test_claw.mjs 는 '대표 위치에서 한 번 내려 잡기'만 하므로 못 잡는 상황을 찾는다.
//
// 사용법 (game 폴더에서)
//   node tools/fuzz_claw.mjs                 QUICK(기본, 수 분): 나라마다 대표 스테이지 5개(보스·구조물·경사·얼음·기믹) x 6회
//   FULL=1 node tools/fuzz_claw.mjs          전체: 모든 나라 x 모든 스테이지 x 8회 (수십 분, 메모리 때문에 병렬 실행 금지)
//   COUNTRY=japan STAGE_NO=20 DROPS=30 node tools/fuzz_claw.mjs    특정 나라·스테이지만, 횟수 지정
//   SEED=7 (다른 난수열) · OUT=파일.json (회마다 결과 저장) · VERBOSE=1 (나쁜 회 상세 출력)
//
// 한 스테이지를 한 번 올리고 연속으로 DROPS 번 내린다 (실제 플레이처럼 인형 더미가 흐트러진 채로 이어짐). 한 회 =
//   허브를 무작위 위치(인형 위·인형 사이·벽 근처·구조물/쌓인 위·완전 무작위)로 이동(+몸통 회전 yaw 무작위, 일부는 흔들기) → createGrabSequence 전체(내리기→닫기→올리기→운반→열기)
// 계측 (매 물리 단계, 'x깊이'는 음의 접촉 거리 = 서로 파고든 깊이):
//   pen.prod  집게(허브·플런저·발 마디·링크)가 인형 충돌체 안으로 파고든 최대 깊이 (눈에 보이는 관통). 발 끝 마디는 'tip'으로 따로 센다
//   pen.fix   집게가 고정물(바닥·구조물·벽)로 파고든 깊이
//   pp        집게 근처 인형끼리, 인형과 고정물이 서로 파고든 깊이 (더미를 세게 눌렀을 때. 정착 직후 기본값 pp0 와 같이 본다)
//   drift     발 경첩이 허브에서 벌어진 거리 (관절이 늘어남 = 발이 막혀 억지로 끌려감)
//   wall      발 끝이 유리벽·천장 밖으로 나간 정도 / outside·below: 인형이 상자 밖·바닥 아래로 나감
// 끼임 판정: 시간 초과(timeout, 20초) / 내리기 6초 초과 / 내릴 때 발이 안 벌어짐(openFail) / 다 놓은 뒤 발이 안 벌어짐(noOpen) / 놓은 뒤 1초 뒤에도 인형이 집게에 닿아 있음(dollInClaw) / 출구 부근에 걸림(exitHang)
// 나쁨 기준(BAD): pen.prod>0.03, pen.fix>0.03, drift>0.05, wall>0.01, 상자 밖/바닥 아래>0, 끼임 판정 하나라도
import RAPIER from '@dimforge/rapier3d-compat'
import fs from 'node:fs'
import * as C from '../src/config.js'
import { buildMachine, isOutside, inExit, EXIT_POS } from '../src/machine.js'
import { createClaw, CLAW_HOME, MOVE_LIMIT, clampToMoveLimit } from '../src/claw.js'
import { removeProduct, stepWorld, PRODUCT_TYPES } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage, stageCount, STAGE_COUNTRY_IDS } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'
import { beatSteps, isBeatStep, applyBeat } from '../src/rhythm.js'
import { hasFx, isFxStep, applyFx } from '../src/fx.js'

await RAPIER.init()
const FULL = !!process.env.FULL
const SEED = Number(process.env.SEED) || 1
const BAD = { prod: 0.03, fix: 0.03, drift: 0.05, wall: 0.01 }

// 결정적 난수 (mulberry32)
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (s) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

function setup(hubTop) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  if (process.env.PHYS) Object.assign(world.integrationParameters, JSON.parse(process.env.PHYS)) // 실험용: PHYS='{"numInternalPgsIterations":4}'
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, hubTop)
  return { world, claw }
}

// 집게 충돌체 목록: 허브(0)·플런저(1)·발 i 의 마디 k (마지막 = 링크). 이름을 붙여 둔다
function clawParts(claw) {
  const parts = []
  const hb = claw.hubBody
  for (let i = 0; i < hb.numColliders(); i++) {
    const c = hb.collider(i)
    if (c.isSensor()) continue
    parts.push({ c, name: parts.length === 0 ? 'hub' : 'plunger', tip: false })
  }
  claw.fingers.forEach((f, fi) => f.colliders.forEach((c, k) => parts.push({ c, name: `f${fi}s${k}`, tip: k === f.colliders.length - 2 || k === f.colliders.length - 3, link: k === f.colliders.length - 1 })))
  return parts
}

function run1(stageKey, st, rand, L, world, claw, parts, ctx, spec) {
  const m = { prod: 0, prodWhere: '', fix: 0, fixWhere: '', tip: 0, pp: 0, ppWhere: '', drift: 0, wall: -1, outside: 0, below: 0, flags: [] }
  const productOf = new Map(L.products.map((p) => [p.body.handle, p]))
  const typeIndex = (other) => {
    const b = other.parent()
    for (let i = 0; i < b.numColliders(); i++) if (b.collider(i).handle === other.handle) return i
    return -1
  }
  let seq0 = null
  let phase = 'move'
  let stepN = ctx.n
  const hubQuat = () => claw.hubBody.rotation()
  const measure = () => {
    // 집게 ↔ 인형/고정물 최대 침투
    for (const part of parts) {
      world.contactPairsWith(part.c, (other) => {
        const body = other.parent()
        const prod = productOf.get(body.handle)
        world.contactPair(part.c, other, (mf) => {
          for (let i = 0; i < mf.numContacts(); i++) {
            const d = -mf.contactDist(i)
            if (prod) {
              if (process.env.TRACEPEN && d > Number(process.env.TRACEPEN) && !m.traced) { m.traced = 1; const v = body.linvel(), hy = claw.hubBody.translation().y; console.log(`   TRACE ${stageKey} ${phase} step${stepN} hubY ${hy.toFixed(2)} ${part.name} vs ${prod.typeId} pen ${d.toFixed(3)} dollY ${body.translation().y.toFixed(2)} dollV ${Math.hypot(v.x, v.y, v.z).toFixed(2)} sleep ${body.isSleeping()} force ${claw.sensed.force.toFixed(0)} push ${claw.sensed.push.toFixed(0)} near ${claw.sensed.near} ang ${claw.angles().map((a) => a.toFixed(2))}`) }
              if (d > m.prod) { m.prod = d; m.prodWhere = `${part.name}@${phase} vs ${prod.typeId}#${typeIndex(other)}` }
              if (part.tip && d > m.tip) m.tip = d
            } else if (d > m.fix) {
              if (process.env.TRACEPEN && d > Number(process.env.TRACEPEN) && !m.tracedF) { m.tracedF = 1; const p = part.c.translation(); console.log(`   TRACEFIX ${stageKey} ${phase} step${stepN} hubY ${claw.hubBody.translation().y.toFixed(2)} ${part.name} pos ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)} pen ${d.toFixed(3)} floor ${claw.sensed.floor} force ${claw.sensed.force.toFixed(0)} stop ${seq0?.stopReason} ang ${claw.angles().map((a) => a.toFixed(2))} sw ${JSON.stringify(claw.sway())}`) }
              m.fix = d; m.fixWhere = `${part.name}@${phase} vs ${body.isFixed() ? 'fixed' : '?'}` }
          }
        })
      })
    }
    // 관절 늘어남: 발 몸체 원점(= 경첩 앵커) 과 허브 쪽 경첩 위치
    const ht = claw.hubBody.translation()
    const hq = hubQuat()
    for (const f of claw.fingers) {
      const q = hq
      const h = f.hinge
      // hub 회전을 경첩 벡터에 적용
      const ix = q.w * h.x + q.y * h.z - q.z * h.y, iy = q.w * h.y + q.z * h.x - q.x * h.z, iz = q.w * h.z + q.x * h.y - q.y * h.x, iw = -q.x * h.x - q.y * h.y - q.z * h.z
      const rx = ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y
      const ry = iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z
      const rz = iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x
      const p = f.body.translation()
      m.drift = Math.max(m.drift, Math.hypot(p.x - (ht.x + rx), p.y - (ht.y + ry), p.z - (ht.z + rz)))
    }
    // 벽 관통 (test_claw 와 같은 식)
    let worst = -Infinity
    for (const v of claw.fingerPoints()) worst = Math.max(worst, Math.max(Math.abs(v.x), Math.abs(v.z)) + C.FINGER_RADIUS - C.BIN, v.y + C.FINGER_RADIUS - C.CEILING_Y)
    m.wall = Math.max(m.wall, worst)
  }
  // 집게 근처 인형끼리/인형-고정물 침투 (6단계마다, 집게에서 1.6 안의 깨어 있는 인형만)
  const measurePP = () => {
    const h = claw.hubBody.translation()
    for (const p of L.products) {
      if (p.acquired || p.body.isSleeping()) continue
      const t = p.body.translation()
      if (Math.hypot(t.x - h.x, t.z - h.z) > 1.6) continue
      const b = p.body
      for (let ci = 0; ci < b.numColliders(); ci++) {
        const c = b.collider(ci)
        world.contactPairsWith(c, (other) => {
          const ob = other.parent()
          if (ob.handle === b.handle) return
          const op = productOf.get(ob.handle)
          if (!op && !ob.isFixed()) return
          world.contactPair(c, other, (mf) => {
            for (let i = 0; i < mf.numContacts(); i++) {
              const d = -mf.contactDist(i)
              if (d > m.pp) { m.pp = d; m.ppWhere = `${p.typeId}#${ci} vs ${op ? op.typeId : 'fixed'}@${phase}` }
            }
          })
        })
      }
    }
  }
  const dollsTouchingClaw = () => {
    let n = 0
    for (const part of parts) world.contactPairsWith(part.c, (other) => { const pr = productOf.get(other.parent().handle); if (pr && !pr.acquired) world.contactPair(part.c, other, (mf) => { if (mf.numSolverContacts() > 0) n++ }) })
    return n
  }
  const step = () => {
    stepN++
    if (hasFx(st.fx) && isFxStep(st.fx, stepN)) applyFx(L.products, st.fx, null)
    if (st.rhythm && isBeatStep(st.rhythm, stepN)) applyBeat(L.products, st.rhythm)
    claw.step()
    stepWorld(world)
    measure()
    if (stepN % 6 === 0) measurePP()
    for (const p of L.products) {
      if (p.acquired) continue
      const t = p.body.translation()
      if (t.y < C.ACQUIRE_Y && inExit(t)) p.acquired = true
      else if (isOutside(t)) { m.outside++; p.acquired = true }
      else if (t.y < -0.2) { m.below++; p.acquired = true }
    }
  }
  const runFor = (sec, fn) => { for (let i = 0; i < Math.round(sec / C.STEP); i++) { if (fn && fn() === true) return; step() } }

  // 1) 이동
  const tgt = clampToMoveLimit(spec.x, spec.z)
  claw.setYaw(spec.yaw)
  runFor(12, () => {
    const dx = tgt.x - claw.hub.x, dz = tgt.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d > s) { claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s } else { claw.hub.x = tgt.x; claw.hub.z = tgt.z }
    return d <= s && Math.abs(claw.getYaw() - spec.yaw) < 1e-3
  })
  // 2) 흔들기
  for (let h = 0; h < spec.shake * 2; h++) {
    const dir = h % 2 === 0 ? 1 : -1
    runFor(C.SWAY_PERIOD / 2, () => { claw.hub.x = clampToMoveLimit(claw.hub.x + dir * C.MOVE_SPEED * C.STEP, claw.hub.z).x })
  }
  runFor(spec.wait, null)
  // 3) 한 판
  claw.holdYaw()
  const seq = createGrabSequence(claw); seq0 = seq
  seq.start()
  let openBad = 0, descT = 0, done = false
  const openAng = (f, a) => a < Math.min(f.max, C.CLAW_OPEN_ANGLE) - 0.2
  for (let i = 0; i < Math.round(20 / C.STEP); i++) {
    const ph = seq.update(C.STEP)
    phase = ph
    if (ph === 'descend') {
      descT += C.STEP
      if (descT > 0.6 && claw.angles().some((a, k) => openAng(claw.fingers[k], a))) openBad += C.STEP
    }
    if (ph === 'done') { done = true; break }
    step()
  }
  if (!done) m.flags.push(`timeout(${seq.phase})`)
  if (descT > 6) m.flags.push('descend>6s')
  if (openBad > 1.0) m.flags.push('openFail')
  phase = 'after'
  runFor(1.0, null)
  if (claw.angles().some((a, k) => openAng(claw.fingers[k], a))) m.flags.push('noOpen')
  if (dollsTouchingClaw() > 0) m.flags.push('dollInClaw')
  runFor(0.6, null)
  for (const p of L.products) {
    if (p.acquired) continue
    const t = p.body.translation()
    if (inExit(t) && t.y > 0.05 && t.y < 3) m.flags.push(`exitHang(${p.typeId})`)
  }
  ctx.n = stepN
  m.stopReason = seq.stopReason
  m.got = L.products.filter((p) => p.acquired && !p.removed).length
  return m
}

// 목표 위치 뽑기
function pickSpot(rand, L, st) {
  const live = L.products.filter((p) => !p.acquired)
  const kinds = ['doll', 'doll', 'gap', 'wall', 'high', 'rand']
  const kind = kinds[Math.floor(rand() * kinds.length)]
  const M = MOVE_LIMIT
  const rr = (a, b) => a + (b - a) * rand()
  if (kind === 'doll' && live.length) { const t = live[Math.floor(rand() * live.length)].body.translation(); return { kind, x: t.x + rr(-0.15, 0.15), z: t.z + rr(-0.15, 0.15) } }
  if (kind === 'gap' && live.length > 1) {
    const a = live[Math.floor(rand() * live.length)].body.translation()
    let best = null, bd = 9
    for (const q of live) { const t = q.body.translation(); const d = Math.hypot(t.x - a.x, t.z - a.z); if (d > 0.05 && d < bd) { bd = d; best = t } }
    if (best) return { kind, x: (a.x + best.x) / 2, z: (a.z + best.z) / 2 }
  }
  if (kind === 'wall') {
    const side = Math.floor(rand() * 4)
    if (side === 0) return { kind, x: M.minX + rr(0, 0.15), z: rr(M.minZ, M.maxZ) }
    if (side === 1) return { kind, x: M.maxX - rr(0, 0.15), z: rr(M.minZ, M.maxZ) }
    if (side === 2) return { kind, x: rr(M.minX, M.maxX), z: M.minZ + rr(0, 0.15) }
    return { kind, x: rr(M.minX, M.maxX), z: M.maxZ - rr(0, 0.15) }
  }
  if (kind === 'high') { // 구조물·쌓인 위: 높이 0.6 넘는 인형, 없으면 구조물 중심
    const hi = live.filter((p) => p.body.translation().y > 0.6)
    if (hi.length) { const t = hi[Math.floor(rand() * hi.length)].body.translation(); return { kind, x: t.x + rr(-0.2, 0.2), z: t.z + rr(-0.2, 0.2) } }
    const pr = (st.props || []).filter((p) => p.pos)
    if (pr.length) { const p = pr[Math.floor(rand() * pr.length)]; return { kind, x: p.pos[0] + rr(-0.3, 0.3), z: p.pos[2] + rr(-0.3, 0.3) } }
  }
  return { kind: 'rand', x: rr(M.minX, M.maxX), z: rr(M.minZ, M.maxZ) }
}

// QUICK 에서 고를 스테이지: 보스(마지막) · 구조물 있는 곳 · 경사(rotZ) · 얼음 · 기믹/리듬 · 가장 인형 많은 곳
function quickStages(cid) {
  const n = stageCount(cid), all = []
  for (let no = 1; no <= n; no++) all.push([no, getStage(cid, no)])
  const pick = new Set()
  const add = (f, back = false) => { const l = back ? [...all].reverse() : all; const e = l.find(([no, s]) => f(s) && !pick.has(no)); if (e) pick.add(e[0]) }
  pick.add(n)
  add((s) => (s.props || []).some((p) => p.rotZ))
  add((s) => s.fx?.type === 'ice')
  add((s) => (s.props || []).some((p) => p.kind !== 'post' && !p.look))
  add((s) => hasFx(s.fx) || !!s.rhythm, true)
  const big = [...all].sort((a, b) => b[1].layout.length - a[1].layout.length).find(([no]) => !pick.has(no))
  if (big) pick.add(big[0])
  return [...pick].sort((a, b) => a - b)
}

const countries = (process.env.COUNTRY ? process.env.COUNTRY.split(',') : STAGE_COUNTRY_IDS)
const drops = Number(process.env.DROPS) || (FULL ? 8 : 6)
const rows = []
const t0 = Date.now()
for (const cid of countries) {
  const nos = process.env.STAGE_NO ? [Number(process.env.STAGE_NO)] : FULL ? Array.from({ length: stageCount(cid) }, (_, i) => i + 1) : quickStages(cid)
  for (const no of nos) {
    const st = getStage(cid, no)
    const key = `${cid}-${no}`
    const rand = rng(hash(key) + SEED * 7919)
    const { world, claw } = setup(st.hubTop)
    claw.setGripScale((st.gripScale ?? 1) * (Number(process.env.GRIPMUL) || 1)) // GRIPMUL=1.6: 집게 업그레이드 배율 시험
    const L = loadStage(world, st, { claw })
    const parts = clawParts(claw)
    const ctx = { n: 0 }
    // 정착 직후 기본 침투 (pp0)
    let pp0 = 0
    for (const p of L.products) for (let ci = 0; ci < p.body.numColliders(); ci++) { const c = p.body.collider(ci); world.contactPairsWith(c, (o) => { if (o.parent().handle === p.body.handle) return; world.contactPair(c, o, (mf) => { for (let i = 0; i < mf.numContacts(); i++) pp0 = Math.max(pp0, -mf.contactDist(i)) }) }) }
    for (let d = 0; d < drops; d++) {
      const live = L.products.filter((p) => !p.acquired)
      if (live.length < 3) break
      const sp = pickSpot(rand, L, st)
      sp.yaw = rand() < 0.5 ? (rand() * 2 - 1) * Math.PI : 0
      sp.shake = rand() < 0.3 ? 2 + Math.floor(rand() * 3) : 0
      sp.wait = sp.shake ? rand() * 0.8 : 0
      let r
      try { r = run1(key, st, rand, L, world, claw, parts, ctx, sp) } catch (e) { r = { prod: 0, fix: 0, tip: 0, pp: 0, drift: 0, wall: -1, outside: 0, below: 0, flags: [`예외:${e.message}`] } }
      // 얻은 인형은 치운다 (게임과 같이)
      for (const p of [...L.products]) if (p.acquired) { const t = p.body.translation(); if (t.y < C.ACQUIRE_Y || isOutside(t)) { removeProduct(world, null, p); L.products.splice(L.products.indexOf(p), 1) } }
      const bad = [r.prod > BAD.prod && 'prod', r.fix > BAD.fix && 'fix', r.drift > BAD.drift && 'drift', r.wall > BAD.wall && 'wall', r.outside + r.below > 0 && 'out', ...r.flags].filter(Boolean)
      rows.push({ cid, no, key, spot: sp.kind, x: +sp.x.toFixed(2), z: +sp.z.toFixed(2), yaw: +sp.yaw.toFixed(2), shake: sp.shake, pp0: +pp0.toFixed(3), ...r, bad })
      if (process.env.VERBOSE && bad.length) console.log(`  BAD ${key} ${sp.kind} (${sp.x.toFixed(2)},${sp.z.toFixed(2)}) yaw${sp.yaw.toFixed(2)} sh${sp.shake}: ${bad.join(',')} | prod ${r.prod.toFixed(3)} ${r.prodWhere} | fix ${r.fix.toFixed(3)} ${r.fixWhere} | drift ${r.drift.toFixed(3)} | pp ${r.pp.toFixed(3)} ${r.ppWhere}`)
    }
    const mine = rows.filter((r) => r.key === key)
    const mx = (k) => Math.max(...mine.map((r) => r[k]))
    console.log(`${key.padEnd(14)} ${mine.length}회 나쁨 ${mine.filter((r) => r.bad.length).length} | 최대 침투 인형 ${mx('prod').toFixed(3)} (발끝 ${mx('tip').toFixed(3)}) 고정물 ${mx('fix').toFixed(3)} 인형끼리 ${mx('pp').toFixed(3)} (정착 ${pp0.toFixed(3)}) 관절 ${mx('drift').toFixed(3)} 벽 ${mx('wall').toFixed(3)}`)
  }
}

// ---- 집계 ----
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0 }
const bad = rows.filter((r) => r.bad.length)
console.log(`\n===== 요약 (${rows.length}회, ${((Date.now() - t0) / 60000).toFixed(1)}분, SEED ${SEED}, ${FULL ? 'FULL' : 'QUICK'}) =====`)
console.log(`나쁜 회 ${bad.length}/${rows.length}`)
const cnt = {}
for (const r of rows) for (const b of r.bad) cnt[b.replace(/\(.*\)/, '')] = (cnt[b.replace(/\(.*\)/, '')] || 0) + 1
console.log('원인별 횟수:', JSON.stringify(cnt))
const col = (k) => rows.map((r) => r[k])
for (const k of ['prod', 'tip', 'fix', 'pp', 'drift', 'wall']) console.log(`  ${k.padEnd(5)} 최대 ${Math.max(...col(k)).toFixed(3)}  p99 ${pct(col(k), 0.99).toFixed(3)}  p90 ${pct(col(k), 0.9).toFixed(3)}  중앙 ${pct(col(k), 0.5).toFixed(3)}`)
const by = (f) => { const o = {}; for (const r of rows) { const k = f(r); (o[k] ??= { n: 0, bad: 0 }); o[k].n++; if (r.bad.length) o[k].bad++ } return Object.entries(o).map(([k, v]) => `${k} ${v.bad}/${v.n}`).join(' · ') }
console.log('나라별(나쁨/횟수):', by((r) => r.cid))
console.log('위치종류별:', by((r) => r.spot))
console.log('yaw 유무별:', by((r) => (r.yaw ? 'yaw' : '정면')), '| 흔들기:', by((r) => (r.shake ? '흔들기' : '안 흔듦')))
const where = {}
for (const r of rows) if (r.prod > BAD.prod && r.prodWhere) { const k = r.prodWhere.replace(/^[^ ]*@\w+ vs /, ''); where[k] = Math.max(where[k] || 0, r.prod) }
console.log('인형 쪽 충돌체별 최대 파고듦(>0.03):', Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · ') || '없음')
const part = {}
for (const r of rows) if (r.prod > BAD.prod && r.prodWhere) { const k = r.prodWhere.replace(/ vs .*/, ''); part[k] = (part[k] || 0) + 1 }
console.log('집게 부위@단계별 횟수(>0.03):', Object.entries(part).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음')
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1))
