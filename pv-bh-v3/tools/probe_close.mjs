// 닫기 시작 조건·벌어짐 밀침 측정 (헤드리스). 실행: COUNTRY=korea STAGE_NO=3 [FINGERS=4] node tools/probe_close.mjs
// 인형 몇 개를 겨냥해 내려가며: 첫 접촉 높이(touchY) · 닫기 시작 높이(closeY) · 더 내려간 깊이 · 멈춤 이유 · 내려가는 동안 이웃 인형 최대 이동/속도 · 벌어진 각도 최대
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, inExit } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'

await RAPIER.init()
const country = process.env.COUNTRY || 'korea'
const st = getStage(country, Number(process.env.STAGE_NO) || 3)
const N = Number(process.env.N) || 8
const fmt = (v) => v.toFixed(2)
let sum = { n: 0, extra: 0, push: 0, spd: 0, spread: 0, reasonCount: {}, got: 0, tipOnly: 0 }
for (let idx = 0; idx < N; idx++) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop, Number(process.env.FINGERS) || 3)
  claw.setGripScale(st.gripScale ?? 1)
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
  const start = prods.map((p) => { const t = p.body.translation(); return { x: t.x, y: t.y, z: t.z } })
  const seq = createGrabSequence(claw)
  seq.start()
  let touchY = null, closeY = null, maxSpd = 0, maxSpread = 0, tipOnly = false, spreadAtTouch = 0
  let maxMove = 0, ang0 = null, closeT = 0
  const got = []
  for (let i = 0; i < 25 / C.STEP; i++) {
    const before = seq.phase
    const r = seq.update(C.STEP)
    if (seq.phase === 'descend') {
      const sn = claw.sensed
      if (process.env.DBG && idx === Number(process.env.DBG) && sn.pressed.size > 0) console.log("dbg", seq.t.toFixed(3), claw.hub.y.toFixed(3), sn.hubTouch, sn.push.toFixed(0), sn.force.toFixed(0), sn.wallSpread.toFixed(2), sn.spread.toFixed(2), claw.angles().map((a) => a.toFixed(2)).join(","))
      if (touchY === null && sn.pressed.size > 0) { sum.tt = (sum.tt || 0) + i * C.STEP; touchY = claw.hub.y; tipOnly = !sn.hubTouch }
      for (let k = 0; k < prods.length; k++) {
        if (k === pi) continue
        const v = prods[k].body.linvel()
        { const sp = Math.hypot(v.x, v.y, v.z); if (process.env.DBG2 && idx === Number(process.env.DBG2) && sp > 1.5) console.log("fast", k, seq.t.toFixed(3), "hubY", claw.hub.y.toFixed(3), "touchY", touchY, "sp", sp.toFixed(2), "ang", claw.angles().map((a) => a.toFixed(2)).join(","), "push", claw.sensed.push.toFixed(0), "f", claw.sensed.force.toFixed(0)); maxSpd = Math.max(maxSpd, sp) }
        const t = prods[k].body.translation()
        maxMove = Math.max(maxMove, Math.hypot(t.x - start[k].x, t.z - start[k].z))
      }
      maxSpread = Math.max(maxSpread, ...claw.angles().map((a) => a - C.CLAW_OPEN_ANGLE))
    }
    if (before === 'descend' && seq.phase === 'close') { closeY = claw.hub.y; closeT = i * C.STEP }
    for (const p of prods) {
      if (p.acquired) continue
      const t = p.body.translation()
      if (t.y < C.ACQUIRE_Y && inExit(t)) { p.acquired = true; got.push(p.typeId) }
    }
    if (r === 'done') break
    step()
  }
  const extra = touchY === null ? 0 : touchY - closeY
  console.log(`#${idx} 접촉 ${touchY === null ? '-' : fmt(touchY)}${tipOnly ? '(발끝)' : ''} 닫기 ${fmt(closeY)} 더 내려감 ${fmt(extra)} 이유 ${seq.stopReason} 이웃 최대이동 ${fmt(maxMove)} 최대속도 ${fmt(maxSpd)} 벌어짐 ${fmt(maxSpread)} 획득 ${got.length}`)
  sum.n++; sum.t = (sum.t || 0) + closeT; sum.extra += extra; sum.push += maxMove; sum.spd += maxSpd; sum.spread += maxSpread; sum.got += got.length
  sum.reasonCount[seq.stopReason] = (sum.reasonCount[seq.stopReason] || 0) + 1
}
console.log(`[요약 ${country} 스테이지${st.no ?? ''} 발${Number(process.env.FINGERS) || 3}] 하강 시간 ${fmt(sum.t / sum.n)}초(첫 접촉까지 ${fmt((sum.tt || 0) / sum.n)}) / 평균 더 내려감 ${fmt(sum.extra / sum.n)} / 이웃 평균 최대이동 ${fmt(sum.push / sum.n)} / 평균 최대속도 ${fmt(sum.spd / sum.n)} / 평균 벌어짐 ${fmt(sum.spread / sum.n)} / 획득 ${sum.got} / 이유 ${JSON.stringify(sum.reasonCount)}`)
