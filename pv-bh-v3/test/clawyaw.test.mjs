// 집게 몸통을 돌려도(yaw) 발 벌어짐 각도가 정상 범위인지, 하강 속도가 일정한지 확인 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine } from '../src/machine.js'
import { createClaw, CLAW_HOME } from '../src/claw.js'
import { stepWorld } from '../src/products.js'

await RAPIER.init()

function run(yaw, fingers) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, 4.8, fingers)
  claw.setYaw(yaw)
  for (let i = 0; i < 2 / C.STEP; i++) { claw.step(); stepWorld(world) }
  return claw.angles()
}

test('몸통을 몇 바퀴 돌려도 발 각도가 열린 각도 근처 (옛 버그: ±2π 근처로 나와 하강이 느려짐)', () => {
  for (const n of [3, 4]) {
    const base = run(0, n)
    for (const yaw of [1, 2.5, 3.4, 6, 10]) {
      const a = run(yaw, n)
      a.forEach((v, i) => assert.ok(Math.abs(v - base[i]) < 0.1, `발${n} yaw ${yaw} #${i}: ${v.toFixed(2)} vs ${base[i].toFixed(2)}`))
    }
  }
})

test('하강 속도 상수: 입력과 상관없이 한 값 (DESCEND_SPEED)', () => {
  assert.ok(C.DESCEND_SPEED > 1 && C.DESCEND_SPEED < 3)
})
