// 집게 업그레이드 배율 시뮬레이션: 같은 조준(목표 인형·오차 수열)을 배율만 바꿔 내려 보고 평균 판 수(= 필요 개수 / p)가 얼마나 줄어드는지 잰다.
// 실행 (game 폴더에서): node tools/sim_grip_upgrade.mjs
//   MULTS=1,1.1,1.2,1.3  배율 목록 / N=24 스테이지당 판 수 / COUNTRIES=korea,japan / NOS=3,8,13,17,20 스테이지 번호
//   OUT=파일.json  결과 저장
// 방식은 test_claw.mjs 의 STAGES_AVG 와 같다(기본 조준·흔들기 없음·결정적 수열). 스테이지 gripScale 에 배율을 곱해 setGripScale 로 넣는다.
import RAPIER from '@dimforge/rapier3d-compat'
import fs from 'node:fs'
import * as C from '../src/config.js'
import { buildMachine, isOutside, inExit, EXIT_POS } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit } from '../src/claw.js'
import { PRODUCT_TYPES, stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage, stageCount, STAGE_COUNTRY_IDS } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'

await RAPIER.init()
const MULTS = (process.env.MULTS || "1,1.1,1.2,1.3").split(",").map((t) => { const [m, f, ce, as, fr, dp] = t.split(":"); return { m: Number(m), f: Number(f) || 3, ce: ce === undefined ? undefined : Number(ce), as: Number(as) || 0, fr: Number(fr) || 1, dp: Number(dp) || 0 } }) // "배율" 또는 "배율:발수" (예 1.6:4)
const N = Number(process.env.N) || 24
const COUNTRIES = (process.env.COUNTRIES || STAGE_COUNTRY_IDS.join(',')).split(',')
const NOS = (process.env.NOS || '3,8,13,17,20').split(',').map(Number)

function setup(hubTop, fingers = 3) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, hubTop, fingers)
  return { world, claw }
}
const run = (world, claw, sec, fn) => {
  for (let i = 0; i < Math.round(sec / C.STEP); i++) {
    if (fn && fn() === true) return
    claw.step()
    stepWorld(world)
  }
}
const questHit = (q, id) => (q.type === 'collect' ? id === q.product : q.type === 'goals' ? q.goals.some((g) => g.product === id) : q.type === 'grade' ? PRODUCT_TYPES[id].grade >= q.minGrade : true)

function tryOnce(st, { m: mult, f, ce, as, fr, dp }, spec) {
  const { world, claw } = setup(st.hubTop, f)
  claw.setGripScale((st.gripScale ?? 1) * mult)
  claw.setPerk({ carryEnd: ce, assist: as, fric: fr, depth: dp })
  const L = loadStage(world, st, { claw })
  const target = L.products[spec.idx]
  const t0 = target.body.translation()
  const m = clampToMoveLimit(t0.x + spec.ox, t0.z + spec.oz)
  const got = []
  const watch = () => {
    for (const p of L.products) {
      if (p.acquired) continue
      const t = p.body.translation()
      if (t.y < C.ACQUIRE_Y && inExit(t)) { p.acquired = true; got.push(p.typeId) }
      else if (isOutside(t)) p.acquired = true
    }
  }
  run(world, claw, 12, () => {
    watch()
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; return true }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
  })
  run(world, claw, 0.3, watch)
  const seq = createGrabSequence(claw)
  seq.start()
  let lifted = false // 올리기를 마치고 운반을 시작할 때 겨냥한 인형이 바닥에서 1.0 이상 들려 있는가
  run(world, claw, 25, () => { watch(); const r = seq.update(C.STEP) === 'done'; if (seq.phase === 'carry' && !lifted && target.body.translation().y > 1.0) lifted = true; return r })
  run(world, claw, 1.5, watch)
  got.lifted = lifted
  return got
}

const frac = (v) => v - Math.floor(v)
const rows = []
const tot = MULTS.map(() => 0)
for (const cid of COUNTRIES) {
  for (const no of NOS) {
    if (no > stageCount(cid)) continue
    const st = getStage(cid, no), q = st.quest
    const { world, claw } = setup(st.hubTop)
    const A = loadStage(world, st, { claw })
    const cand = A.products.map((p, i) => i).filter((i) => questHit(q, A.products[i].typeId))
    cand.sort((a, b) => { const ta = A.products[a].body.translation(), tb = A.products[b].body.translation(); return Math.hypot(ta.x - EXIT_POS.x, ta.z - EXIT_POS.z) - Math.hypot(tb.x - EXIT_POS.x, tb.z - EXIT_POS.z) })
    const need = q.type === 'goals' ? q.goals.reduce((a, g) => a + g.count, 0) : q.count || 1
    const hits = MULTS.map(() => 0)
    const lifts = MULTS.map(() => 0)
    for (let k = 0; k < N; k++) {
      const spec = { idx: cand[Math.floor(frac(k * 0.618034) * cand.length)], ox: (frac(k * 0.754878) - 0.5) * 0.4, oz: (frac(k * 0.569840) - 0.5) * 0.4 }
      MULTS.forEach((mu, mi) => { const g = tryOnce(st, mu, spec); if (g.some((id) => questHit(q, id))) hits[mi]++; if (g.lifted) lifts[mi]++ })
    }
    const tries = hits.map((h) => need / (Math.max(h, 0.5) / N))
    tries.forEach((v, i) => (tot[i] += v))
    rows.push({ cid, no, boss: !!st.boss, need, hits, lifts, tries })
    console.log(`${cid} #${no}${st.boss ? '(보스)' : ''} 판수 ${N} 들림 ${lifts.join('/')} 성공 ${hits.join('/')} → 평균 판 수 ${tries.map((v) => v.toFixed(1)).join(' / ')}`)
  }
}
console.log('\n배율 ' + MULTS.map((x) => x.m + (x.f === 4 ? ":4발" : "")).join(' / '))
console.log('판 수 합계 ' + tot.map((v) => v.toFixed(1)).join(' / '))
console.log('기본 대비 절감 ' + tot.map((v) => ((1 - v / tot[0]) * 100).toFixed(1) + '%').join(' / '))
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ MULTS, N, rows, tot }, null, 1))
process.exit(0)
