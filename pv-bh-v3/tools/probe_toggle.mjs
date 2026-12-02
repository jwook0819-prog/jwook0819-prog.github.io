// 판 도중 발 개수 전환(4→3→4) 뒤에도 정상 내리기·올리기가 되는지 (헤드리스). 실행: node tools/probe_toggle.mjs
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine } from '../src/machine.js'
import { createClaw, CLAW_HOME } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'
await RAPIER.init()
const st = getStage('korea', 3)
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
world.timestep = C.STEP
world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
buildMachine(world, null)
const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop, 4)
const L = loadStage(world, st, { claw })
const step = () => { claw.step(); stepWorld(world) }
const run = (s) => { for (let i = 0; i < s / C.STEP; i++) step() }
run(1)
for (const n of [3, 4, 3]) {
  const before = { x: claw.hub.x, z: claw.hub.z }
  claw.setFingerCount(n)
  claw.setGripScale(1 * (n === 3 ? 1.6 : 0.4))
  claw.reset(before.x, before.z)
  run(1)
  const seq = createGrabSequence(claw)
  seq.start()
  let minY = 99, maxAfter = 0, phases = []
  for (let i = 0; i < 20 / C.STEP; i++) {
    const p = seq.update(C.STEP)
    if (!phases.length || phases[phases.length - 1] !== p) phases.push(p)
    minY = Math.min(minY, claw.hub.y)
    if (p === 'done') break
    step()
  }
  console.log(`발 ${n} (실제 ${claw.getFingerCount()}, 발 몸체 ${claw.fingers.length}) 위치 유지 (${before.x.toFixed(2)},${before.z.toFixed(2)}) → (${claw.hub.x.toFixed(2)},${claw.hub.z.toFixed(2)}) / 단계 ${phases.join('>')} / 최저 ${minY.toFixed(2)} / 끝 높이 ${claw.hub.y.toFixed(2)} (대기 ${claw.getHubTop()})`)
}
