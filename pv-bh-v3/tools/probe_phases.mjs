// 한 판 구간별 시간 (헤드리스). 실행: [FINGERS=4] [N=12] COUNTRY=korea STAGE_NO=3 node tools/probe_phases.mjs
// 구간: 하강(시작→첫 접촉) · 눌러 내려감(접촉→오므림 시작) · 오므림 · 대기(hold) · 올리기 · 출구 이동 · 놓기(release+dropWait). 끝까지 가는 판(done)만 평균
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { applyTierToClaw } from '../src/clawUpgrade.js'
import { getStage } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'
await RAPIER.init()
const st = getStage(process.env.COUNTRY || 'korea', Number(process.env.STAGE_NO) || 3)
const N = Number(process.env.N) || 12
const acc = {}; let cnt = 0
for (let idx = 0; idx < N; idx++) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop, Number(process.env.FINGERS) || 3)
  if (process.env.TIER) applyTierToClaw(claw, st.gripScale ?? 1, Number(process.env.TIER), Number(process.env.FINGERS) || 3) // TIER=0~4 단계 특전 적용
  else claw.setGripScale(st.gripScale ?? 1)
  const L = loadStage(world, st, { claw })
  const step = () => { claw.step(); stepWorld(world) }
  const p = L.products[Math.floor((idx * L.products.length) / N)].body.translation()
  const m = clampToMoveLimit(p.x, p.z)
  for (let i = 0; i < 12 / C.STEP; i++) {
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; break }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
    step()
  }
  if (process.env.WIGGLE) {
    // 조이스틱을 좌우로 계속 흔들고(0.35초마다 방향 반대, 8번=제자리 복귀) 회전 버튼을 누른 채, 흔드는 중에 바로 내린다
    const x0 = claw.hub.x
    for (let sg = 0; sg < 8; sg++) for (let i = 0; i < 0.35 / C.STEP; i++) {
      const q = clampToMoveLimit(claw.hub.x + (sg % 2 ? -1 : 1) * C.MOVE_SPEED * C.STEP, claw.hub.z)
      if (process.env.YAWONLY !== "1") { claw.hub.x = q.x; claw.hub.z = q.z }
      if (process.env.NOYAW !== "1") claw.setYaw(claw.getYawTarget() + C.CLAW_YAW_BTN_SPEED * C.STEP)
      step()
    }
  } else for (let i = 0; i < 0.5 / C.STEP; i++) step()
  claw.holdYaw()
  const pos0 = L.products.map((p) => { const t = p.body.translation(); return [t.x, t.y, t.z] })
  const seq = createGrabSequence(claw)
  seq.start()
  const t = {}; let touchY0 = null, startY = claw.hub.y, closeY = null, touchT = null, tnow = 0, fin = false
  for (let i = 0; i < 40 / C.STEP; i++) {
    const before = seq.phase
    const r = seq.update(C.STEP)
    tnow = (i + 1) * C.STEP
    if (process.env.TRACE && idx==Number(process.env.TRACE) && seq.phase==='descend' && i%20===0) console.log(tnow.toFixed(2),'y',claw.hub.y.toFixed(2),'ex',(Math.max(...claw.angles())-C.CLAW_OPEN_ANGLE).toFixed(3),'angles',claw.angles().map(a=>a.toFixed(2)).join(','),'near',claw.sensed.near,'press',claw.sensed.pressed.size,'sway',JSON.stringify(claw.sway()))
    if (seq.phase === 'descend' && touchT === null) { if (claw.sensed.near) acc.근접초 = (acc.근접초 || 0) + C.STEP; if (Math.max(...claw.angles()) - C.CLAW_OPEN_ANGLE > C.SPLAY_START) acc.벌어짐초 = (acc.벌어짐초 || 0) + C.STEP }
    if (seq.phase === 'descend' && touchT === null && claw.sensed.pressed && claw.sensed.pressed.size > 0) { touchT = tnow; touchY0 = claw.hub.y }
    if (seq.phase !== before && seq.phase === 'close') { closeY = claw.hub.y; let sum = 0, mx = 0; L.products.forEach((p, k) => { const t = p.body.translation(); const d = Math.hypot(t.x - pos0[k][0], t.y - pos0[k][1], t.z - pos0[k][2]); sum += d; mx = Math.max(mx, d) }); acc.인형이동합 = (acc.인형이동합 || 0) + sum; acc.인형최대이동 = (acc.인형최대이동 || 0) + mx }
    if (seq.phase !== before) t[seq.phase] = tnow
    if (r === 'done') { fin = true; break }
    step()
  }
  if (!fin) continue
  const ph = { 하강: touchT ?? t.close, 눌러내림: t.close - (touchT ?? t.close), 오므림: t.hold - t.close, 대기: t.ascend - t.hold, 올리기: t.carry - t.ascend, 출구이동: t.release - t.carry, 놓기: t.done - t.release }
  ph.합계 = t.done
  ph['하강속도'] = (startY - (touchY0 ?? closeY)) / ph.하강
  ph['누름속도'] = ph.눌러내림 > 0 ? ((touchY0 ?? closeY) - closeY) / ph.눌러내림 : 0
  for (const k in ph) acc[k] = (acc[k] || 0) + ph[k]
  cnt++
}
console.log(`[구간별 시간(초) ${process.env.COUNTRY || 'korea'} ${st.no ?? ''} 발${Number(process.env.FINGERS) || 3}, 끝까지 간 ${cnt}/${N}판 평균] ` + Object.entries(acc).map(([k, v]) => `${k} ${(v / cnt).toFixed(2)}`).join(' · '))
