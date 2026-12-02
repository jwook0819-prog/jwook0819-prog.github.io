// 출구 위에서 집게가 벌어질 때 발 각도·벌림 한계·고정물(칸막이/유리) 접촉 확인. 실행: [FINGERS=4] [YAW=도] node tools/probe_exit_open.mjs
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, EXIT_INNER, EXIT_POS } from '../src/machine.js'
import { createClaw, CLAW_HOME } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
await RAPIER.init()
const F = Number(process.env.FINGERS) || 3
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
world.timestep = C.STEP
world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
buildMachine(world, null)
const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, C.HUB_TOP, F)
const yaws = (process.env.YAWS || '0,45,90').split(',').map(Number)
const f2 = (v) => v.toFixed(2)
for (const yd of yaws) {
  claw.reset(CLAW_HOME.x, CLAW_HOME.z)
  claw.setYaw((yd * Math.PI) / 180)
  for (let i = 0; i < 3 / C.STEP; i++) { claw.step(); stepWorld(world) }
  // 쥔 상태에서 놓기: 닫았다가 벌림
  claw.setTarget(C.CLAW_CLOSE_TARGET)
  for (let i = 0; i < 0.8 / C.STEP; i++) { claw.step(); stepWorld(world) }
  claw.setTarget(C.CLAW_RELEASE_ANGLE, true)
  const hits = new Set()
  for (let i = 0; i < 1.2 / C.STEP; i++) {
    claw.step(); stepWorld(world)
    claw.fingers.forEach((f, k) => { for (const c of f.colliders) world.contactPairsWith(c, (o) => { if (o.parent().isFixed()) hits.add(k) }) })
  }
  console.log(`발${F} yaw${yd}° home(${f2(CLAW_HOME.x)},${f2(CLAW_HOME.z)}) 각도 ${claw.angles().map(f2).join(',')} / 한계 ${claw.fingers.map((f) => f2(f.max)).join(',')} / 목표 ${f2(C.CLAW_RELEASE_ANGLE)} / 고정물 접촉 발 ${[...hits].join(',') || '없음'}`)
}
