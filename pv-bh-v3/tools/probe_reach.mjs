// 물리 접근 프로브 (check_stages.mjs 의 정적 계산을 실제 물리로 확인할 때만 쓴다. 스테이지 1개당 수 초~수십 초)
// 스테이지의 인형마다 집게를 정중앙 위에 두고 내려 "멈춘 이유(floor=구조물에 닿음 / product=인형을 누름 / bottom)"와 발 끝 높이를 보여 준다.
//   실행: $env:COUNTRY='usa'; $env:STAGE_NO='3'; node tools/probe_reach.mjs
//   임의 위치 시험: $env:PXZ='0.95,0;2.14,0.5'; $env:PID='bison'; $env:PY='1.7'  (인형 1개씩 단독 배치, y 는 떨어뜨리는 높이)
// 읽는 법: tipY(발 끝 높이)가 인형 바닥(pos y)보다 인형 높이의 절반 넘게 위에서 멈추고(floor) touchedTarget=false 이면 그 인형은 집게가 닿지 못한다.
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit, MOVE_LIMIT } from '../src/claw.js'
import { PRODUCT_TYPES, stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'

await RAPIER.init()
const cid = process.env.COUNTRY || 'korea'
const no = Number(process.env.STAGE_NO || 1)
let st = getStage(cid, no)
if (process.env.PXZ) {
  st = { ...st, layout: process.env.PXZ.split(';').map((q) => { const [x, z] = q.split(',').map(Number); return { id: process.env.PID || 'popcorn', x, z, y: Number(process.env.PY || 2.3), yaw: 0 } }) }
}
console.log('집게 이동 범위', JSON.stringify(MOVE_LIMIT), '출구 위 대기', CLAW_HOME)

function make() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop)
  claw.setGripScale(st.gripScale ?? 1)
  const L = loadStage(world, st, { claw })
  return { world, claw, L }
}

const n = make().L.products.length
const rows = []
for (let idx = 0; idx < n; idx++) {
  const { world, claw, L } = make()
  const p = L.products[idx]
  const t0 = p.body.translation()
  const m = clampToMoveLimit(t0.x, t0.z)
  for (let i = 0; i < 12 * 60; i++) {
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; break }
    claw.hub.x += (dx / d) * s
    claw.hub.z += (dz / d) * s
    claw.step()
    stepWorld(world)
  }
  for (let i = 0; i < 20; i++) { claw.step(); stepWorld(world) }
  const seq = createGrabSequence(claw)
  seq.start()
  let hit = false
  for (let i = 0; i < 30 * 60 && seq.phase === 'descend'; i++) {
    seq.update(C.STEP)
    claw.step()
    stepWorld(world)
    if (claw.sensed.pressed.has(p.body.handle)) hit = true
  }
  const top = t0.y + PRODUCT_TYPES[p.typeId].top * p.scale
  rows.push(`${String(idx).padStart(2)} ${p.typeId.padEnd(10)} pos(${t0.x.toFixed(2)},${t0.y.toFixed(2)},${t0.z.toFixed(2)}) top ${top.toFixed(2)} 집게(${m.x.toFixed(2)},${m.z.toFixed(2)}) 어긋남 ${Math.hypot(m.x - t0.x, m.z - t0.z).toFixed(2)} 멈춤 ${seq.stopReason} 발끝 ${(seq.stopY - 1.87).toFixed(2)} touchedTarget ${hit}`)
}
console.log(rows.join('\n'))
