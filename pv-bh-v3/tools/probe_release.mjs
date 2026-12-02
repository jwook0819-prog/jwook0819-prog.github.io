// 놓기 시험 (헤드리스): 출구에서 놓기 시작할 때 집게에 물려 있던 인형이 얼마나 빨리·확실히 떨어지는지.
// 실행: [FINGERS=4] [N=20] COUNTRY=korea STAGE_NO=3 node tools/probe_release.mjs
// 출력: 놓기 시작 때 들려 있던 인형 수 / 그중 획득(출구로 떨어짐) / 끝까지 안 떨어진 수(끼임) / 평균 떨어진 시간(놓기 시작부터)
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, inExit } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'
await RAPIER.init()
const st = getStage(process.env.COUNTRY || 'korea', Number(process.env.STAGE_NO) || 3)
const N = Number(process.env.N) || 20
const MULT = Number(process.env.MULT) || 1
let held = 0, got = 0, stuck = 0, tsum = 0, grabs = 0, total = 0
for (let idx = 0; idx < N; idx++) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop, Number(process.env.FINGERS) || 3)
  claw.setGripScale((st.gripScale ?? 1) * MULT)
  const L = loadStage(world, st, { claw })
  const step = () => { claw.step(); stepWorld(world) }
  const prods = L.products
  const pi = Math.floor((idx * prods.length) / N)
  const t0 = prods[pi].body.translation()
  const m = clampToMoveLimit(t0.x, t0.z)
  for (let i = 0; i < 12 / C.STEP; i++) {
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; break }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
    step()
  }
  for (let i = 0; i < 0.5 / C.STEP; i++) step()
  const seq = createGrabSequence(claw)
  seq.start()
  let relT = null, heldSet = null
  const doneAt = new Map()
  for (let i = 0; i < 40 / C.STEP; i++) {
    const before = seq.phase
    const r = seq.update(C.STEP)
    if (before !== 'release' && seq.phase === 'release') {
      relT = i * C.STEP
      heldSet = new Set(prods.filter((p) => !p.acquired && p.body.translation().y > 1.0).map((p) => p))
    }
    if (relT !== null) for (const p of heldSet) if (!doneAt.has(p) && p.body.translation().y < C.ACQUIRE_Y && inExit(p.body.translation())) doneAt.set(p, i * C.STEP - relT)
    if (r === 'done') { for (let k = 0; k < 1.5 / C.STEP; k++) { step(); if (relT !== null) for (const p of heldSet) if (!doneAt.has(p) && p.body.translation().y < C.ACQUIRE_Y && inExit(p.body.translation())) doneAt.set(p, (i + k) * C.STEP - relT) } ; break }
    step()
  }
  total++
  if (heldSet && heldSet.size) {
    grabs++
    if (process.env.DBG) for (const p of heldSet) if (!doneAt.has(p)) { const t = p.body.translation(); console.log("끼임", idx, p.typeId, t.x.toFixed(2), t.y.toFixed(2), t.z.toFixed(2), "허브", claw.hubBody.translation().y.toFixed(2), "닿음", claw.sensed.pressed.size, "풀림", claw.freedCount()) }
    held += heldSet.size; got += doneAt.size; stuck += heldSet.size - doneAt.size
    for (const t of doneAt.values()) tsum += t
  }
}
console.log(`[놓기 ${process.env.COUNTRY || 'korea'} 스테이지${st.no ?? ''} 발${Number(process.env.FINGERS) || 3}] 시도 ${total} / 들고 출구 도착 ${grabs} / 들린 인형 ${held} → 떨어짐 ${got} · 끼임(안 떨어짐) ${stuck} / 평균 떨어진 시간 ${got ? (tsum / got).toFixed(2) : '-'}초`)
