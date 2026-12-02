// 보스 잡기 시험 (헤드리스 물리). 보스 크기를 줄인 뒤 "집게로 보스를 잡아 출구까지 옮기는 것"이 가능한지·얼마나 쉬운지 본다 (QA-001).
// 사용: COUNTRY=brazil node tools/test_boss_grab.mjs   (COUNTRY 없으면 8개국 전부)
//  보스 스테이지(마지막)에서 보스 인형 하나만 겨냥해, 조준 오프셋 9곳 × (그냥 / 흔들기 3종) = 36번 집는다.
//  출력: 보스가 출구로 빠진 횟수(성공) · 번쩍 들린 횟수(보스가 처음보다 0.3 넘게 올라간 판) · 최대 들린 높이
//  성공률이 0 이면 '잡기 불가'(한국 10번 때의 문제), 이전 크기보다 크게 오르면 보스가 쉬워진 것이다.
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, inExit } from '../src/machine.js'
import { createClaw, CLAW_HOME, clampToMoveLimit } from '../src/claw.js'
import { stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'
import { getStage, stageCount, STAGE_COUNTRY_IDS } from '../src/stage.js'
import { loadStage } from '../src/stageLoad.js'

await RAPIER.init()

function one(st, bossIdx, ox, oz, shake, wait) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop, Number(process.env.FINGERS) || 3)
  claw.setGripScale((st.gripScale ?? 1) * (Number(process.env.MULT) || 1))
  const L = loadStage(world, st, { claw })
  const boss = L.products[bossIdx]
  const t0 = boss.body.translation()
  const y0 = t0.y
  let maxUp = 0, got = false
  const watch = () => {
    const t = boss.body.translation()
    maxUp = Math.max(maxUp, t.y - y0)
    if (t.y < C.ACQUIRE_Y && inExit(t)) got = true
  }
  const run = (sec, fn) => {
    for (let i = 0; i < Math.round(sec / C.STEP); i++) {
      if (fn && fn() === true) return
      claw.step()
      stepWorld(world)
      watch()
    }
  }
  const m = clampToMoveLimit(t0.x + ox, t0.z + oz)
  run(12, () => {
    const dx = m.x - claw.hub.x, dz = m.z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = m.x; claw.hub.z = m.z; return true }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
  })
  run(0.3)
  for (let h = 0; h < shake * 2; h++) {
    const dir = h % 2 === 0 ? 1 : -1
    run(C.SWAY_PERIOD / 2, () => { claw.hub.x = clampToMoveLimit(claw.hub.x + dir * C.MOVE_SPEED * C.STEP, claw.hub.z).x })
  }
  run(wait)
  const seq = createGrabSequence(claw)
  seq.start()
  run(25, () => seq.update(C.STEP) === 'done')
  run(1.5)
  return { got, maxUp }
}

const OFFS = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25]]
const MODES = [{ shake: 0, wait: 0 }, { shake: 3, wait: 0 }, { shake: 3, wait: 0.4 }, { shake: 4, wait: 0.8 }]
const countries = process.env.COUNTRY ? [process.env.COUNTRY] : STAGE_COUNTRY_IDS
for (const cid of countries) {
  const st = getStage(cid, stageCount(cid))
  const bossId = st.goals?.[0]?.product
  const bossIdx = st.layout.findIndex((l) => l.id === bossId)
  let ok = 0, lift = 0, top = 0, n = 0
  for (const mo of MODES) for (const [ox, oz] of OFFS) {
    const r = one(st, bossIdx, ox, oz, mo.shake, mo.wait)
    n++
    if (r.got) ok++
    if (r.maxUp > 0.3) lift++
    top = Math.max(top, r.maxUp)
  }
  console.log(`${cid.padEnd(11)} ${bossId.padEnd(10)} 배율 ${st.layout[bossIdx].scale} · ${n}번 중 출구 도착 ${ok} · 들림 ${lift} · 최대 들린 높이 ${top.toFixed(2)}`)
}
