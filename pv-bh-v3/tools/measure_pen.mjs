// 정착 후 인형끼리·인형과 구조물/기계 사이 최대 침투 깊이 측정 (Rapier contactPair). 실행: COUNTRY=france [NOSCALE=1] node tools/measure_pen.mjs
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine } from '../src/machine.js'
import { createClaw, CLAW_HOME } from '../src/claw.js'
import { getStage, stageCount } from '../src/stage.js'
import { loadStage, DEFAULT_REL_SCALE } from '../src/stageLoad.js'
import { findOverlaps, localSpheres, maxPenetration } from '../src/stageOverlap.js'
import { relScaleOf } from '../src/stageLoad.js'

await RAPIER.init()
if (process.env.NOSCALE) for (const k of Object.keys(DEFAULT_REL_SCALE)) DEFAULT_REL_SCALE[k] = 1
const cid = process.env.COUNTRY || 'korea'
const only = process.env.STAGE_NO ? Number(process.env.STAGE_NO) : 0
for (let no = 1; no <= stageCount(cid); no++) {
  if (only && only !== no) continue
  const st = getStage(cid, no)
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop)
  const rels = st.layout.map((L) => relScaleOf(st, L))
  const spawn = findOverlaps(st.layout, rels, 0.15)
  const L = loadStage(world, st, { claw })
  // 인형 충돌체 → 인형 인덱스
  const owner = new Map()
  L.products.forEach((p, i) => { for (let k = 0; k < p.body.numColliders(); k++) owner.set(p.body.collider(k).handle, i) })
  let dd = 0, dp = 0, ddPair = '', n = 0
  const cols = []
  L.products.forEach((p, i) => { for (let k = 0; k < p.body.numColliders(); k++) cols.push([p.body.collider(k), i]) })
  for (let a = 0; a < cols.length; a++) {
    const [ca, ia] = cols[a]
    const ta = ca.translation()
    for (let b = a + 1; b < cols.length; b++) {
      const [cb, ib] = cols[b]
      if (ia === ib) continue
      const tb = cb.translation()
      if (Math.hypot(ta.x - tb.x, ta.y - tb.y, ta.z - tb.z) > 3) continue
      world.contactPair(ca, cb, (m) => {
        for (let i = 0; i < m.numContacts(); i++) {
          const d = -m.contactDist(i)
          if (d > dd) { dd = d; ddPair = `${L.products[ia].typeId}/${L.products[ib].typeId}` }
        }
      })
    }
  }
  // 인형과 기계/구조물
  for (const [ca, ia] of cols) {
    const ta = ca.translation()
    world.contactPairsWith?.(ca, (other) => {
      if (owner.has(other.handle)) return
      world.contactPair(ca, other, (m) => { for (let i = 0; i < m.numContacts(); i++) dp = Math.max(dp, -m.contactDist(i)) })
    })
    void ta
  }
  // 시각 크기(K=1) 구 근사로 본 정착 후 인형 간 침투 (전체 회전 반영)
  const PS = (await import('../src/products.js'))
  const sph = L.products.map((p) => {
    const q = p.body.rotation(), t = p.body.translation(), out = []
    for (const c of PS.PRODUCT_TYPES[p.typeId].colliders) for (const s of localSpheres(c, p.scale)) {
      // quaternion rotate
      const ux = q.y * s.z - q.z * s.y, uy = q.z * s.x - q.x * s.z, uz = q.x * s.y - q.y * s.x
      const vx = s.x + 2 * (q.w * ux + q.y * uz - q.z * uy), vy = s.y + 2 * (q.w * uy + q.z * ux - q.x * uz), vz = s.z + 2 * (q.w * uz + q.x * uy - q.y * ux)
      out.push({ x: t.x + vx, y: t.y + vy, z: t.z + vz, r: s.r })
    }
    return out
  })
  let vp = 0, vpPair = ''
  for (let i = 0; i < sph.length; i++) for (let j = i + 1; j < sph.length; j++) {
    const a = L.products[i].body.translation(), b = L.products[j].body.translation()
    if (Math.hypot(a.x - b.x, a.z - b.z) > 2.4) continue
    const pen = maxPenetration(sph[i], sph[j])
    if (pen > vp) { vp = pen; vpPair = `${L.products[i].typeId}/${L.products[j].typeId}` }
  }
  console.log(`${st.id} 시각겹침 ${vp.toFixed(3)} ${vpPair}`)
  console.log(`${st.id}${st.boss ? '(boss)' : ''} 인형 ${L.products.length} 생성겹침(>0.15) ${spawn.length}쌍 최대${spawn.reduce((m, o) => Math.max(m, o.pen), 0).toFixed(2)} | 정착후 인형간 최대침투 ${dd.toFixed(3)} ${ddPair} | 인형-구조물 ${dp.toFixed(3)}`)
}
