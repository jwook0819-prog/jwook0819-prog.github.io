// 요구 6·7 프로브 (헤드리스). 실행: node tools/probe_tip.mjs
// A) 발 끝이 이웃 인형에 닿는 하강: 첫 접촉 높이·닫기 시작(stopY)·하강 깊이, 목표 획득 여부
// B) 잡고 올라간 뒤 운반 중 인형~발 최소 간격(접촉 거리)·접촉 수·인형 중심이 허브 아래 어디에 매달리는지
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, inExit } from '../src/machine.js'
import { createClaw, CLAW_HOME } from '../src/claw.js'
import { createProduct, stepWorld } from '../src/products.js'
import { createGrabSequence } from '../src/sequence.js'

await RAPIER.init()
const f2 = (v) => v.toFixed(2)
function setup() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, C.HUB_TOP)
  return { world, claw }
}
const run = (world, claw, sec, fn) => {
  for (let i = 0; i < Math.round(sec / C.STEP); i++) {
    if (fn && fn() === true) return
    claw.step()
    stepWorld(world)
  }
}
const goto = (world, claw, x, z) =>
  run(world, claw, 10, () => {
    const dx = x - claw.hub.x, dz = z - claw.hub.z, d = Math.hypot(dx, dz), s = C.MOVE_SPEED * C.STEP
    if (d <= s) { claw.hub.x = x; claw.hub.z = z; return true }
    claw.hub.x += (dx / d) * s; claw.hub.z += (dz / d) * s
  })

// 발 끝 접촉 시나리오
function tipCase(ang, dist, withTarget, id2 = 'mongle') {
  const { world, claw } = setup()
  const tx = -0.3, tz = -0.3
  const target = withTarget ? createProduct(world, null, 'mongle', { x: tx, y: 0.02, z: tz }, 0) : null
  const nb = createProduct(world, null, id2, { x: tx + Math.cos(ang) * dist, y: 0.02, z: tz + Math.sin(ang) * dist }, 0.3)
  run(world, claw, 1.5)
  goto(world, claw, tx, tz)
  run(world, claw, 0.3)
  const seq = createGrabSequence(claw)
  seq.start()
  let firstY = null, hubY = null, maxVel = 0, got = false, maxTop = 0
  const nb0 = nb.body.translation().y
  const others = []
  run(world, claw, 25, () => {
    if (seq.phase === 'descend') {
      const sn = claw.sensed
      if (firstY === null && sn.pressed.size) firstY = claw.hub.y
      if (hubY === null && sn.hubTouch) hubY = claw.hub.y
    }
    if (seq.phase === 'descend') { const v = nb.body.linvel(); maxVel = Math.max(maxVel, Math.hypot(v.x, v.y, v.z)); maxTop = Math.max(maxTop, nb.body.translation().y - nb0) }
    if (target) { const t = target.body.translation(); if (t.y < C.GONE_Y) { got = inExit(t); return true } }
    return seq.update(C.STEP) === 'done'
  })
  if (target) { const t = target.body.translation(); got = got || (t.y < C.GONE_Y && inExit(t)) }
  return { stop: seq.stopReason, stopY: seq.stopY, firstY, hubY, got, maxVel, rise: maxTop }
}

const out = []
const rows = []
for (const ang of [Math.PI / 4, (Math.PI * 165) / 180, (Math.PI * 285) / 180, Math.PI / 4 + Math.PI / 3]) {
  for (const dist of [0.75, 0.9, 1.05, 1.2]) {
    const r = tipCase(ang, dist, true)
    rows.push(r)
    out.push(`[끝 접촉 ang ${(ang * 180 / Math.PI).toFixed(0)} dist ${dist}] 첫접촉 y ${r.firstY === null ? '-' : f2(r.firstY)} 허브접촉 y ${r.hubY === null ? '-' : f2(r.hubY)} 멈춤 ${r.stop}@${f2(r.stopY)} 깊이 ${r.firstY === null ? '-' : f2(r.firstY - r.stopY)} 목표 획득 ${r.got ? 'O' : 'X'} 이웃 최대속도 ${f2(r.maxVel)} 최대 상승 ${f2(r.rise)}`)
  }
}
const withTouch = rows.filter((r) => r.firstY !== null && r.hubY === null)
out.push(`[요약 A] 끝(발)만 닿고 허브 접촉 없이 멈춘 경우 ${withTouch.length}/${rows.length}, 평균 깊이 ${withTouch.length ? f2(withTouch.reduce((a, r) => a + r.firstY - r.stopY, 0) / withTouch.length) : '-'}, 획득 ${rows.filter((r) => r.got).length}/${rows.length}`)

// B) 운반 중 간격
function carryGap(id, x, z) {
  const { world, claw } = setup()
  const p = createProduct(world, null, id, { x, y: 0.02, z }, 0)
  run(world, claw, 1)
  goto(world, claw, x, z)
  run(world, claw, 0.3)
  const seq = createGrabSequence(claw)
  seq.start()
  let minD = Infinity, maxD = -Infinity, sumD = 0, n = 0, contacts = 0, lifted = false, relMax = 0
  run(world, claw, 25, () => {
    const ph = seq.update(C.STEP)
    if ((seq.phase === 'carry' || seq.phase === 'ascend') && hubLift(p)) {
      lifted = true
      let cnt = 0
      for (const f of claw.fingers) for (const c of f.colliders) {
        world.contactPairsWith(c, (other) => {
          if (other.parent() !== p.body) return
          world.contactPair(c, other, (m) => {
            for (let i = 0; i < m.numContacts(); i++) {
              cnt++
              const d = m.contactDist(i)
              minD = Math.min(minD, d); maxD = Math.max(maxD, d); sumD += d; n++
            }
          })
        })
      }
      contacts += cnt
      const th = claw.hubBody.translation(), tp = p.body.translation()
      relMax = Math.max(relMax, Math.hypot(tp.x - th.x, tp.z - th.z))
    }
    return ph === 'done'
  })
  return { lifted, minD, maxD, avg: n ? sumD / n : NaN, contacts, relMax, got: false }
  function hubLift(pp) { return pp.body.translation().y > 0.3 }
}
for (const id of ['mongle', 'rabbit', 'magpie']) {
  const r = carryGap(id, -0.3, -0.3)
  out.push(`[운반 ${id}] 들림 ${r.lifted} 접촉점 거리(음수=파고듦) 최소 ${f2(r.minD)} 최대 ${f2(r.maxD)} 평균 ${f2(r.avg)} / 허브 중심~인형 수평 최대 ${f2(r.relMax)}`)
}
console.log(out.join('\n'))

