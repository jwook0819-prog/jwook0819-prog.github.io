// 정착 후 "그림이 이웃 인형 몸(충돌체)·출구 칸막이 안으로 얼마나 파고드는가" 측정. 실행: COUNTRY=france [STAGE_NO=20] [NOSCALE=1] node tools/measure_visual_pen.mjs
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
const parts = []
globalThis.__PARTS_HOOK = (p) => parts.push(p)
const { loadBuilders } = await import('./lib/builders.mjs')
const C = await import('../src/config.js')
const { buildMachine, EXIT_INNER, EXIT_POS } = await import('../src/machine.js')
const { createClaw, CLAW_HOME } = await import('../src/claw.js')
const { getStage, stageCount } = await import('../src/stage.js')
const { loadStage, DEFAULT_REL_SCALE } = await import('../src/stageLoad.js')
const { PRODUCT_TYPES } = await import('../src/products.js')

const BUILDERS = (await loadBuilders()).all
const verts = {}
function vertsOf(id) {
  if (verts[id]) return verts[id]
  parts.length = 0
  BUILDERS[id]()
  const out = []
  for (const p of parts.filter((q) => q.kind !== 'face')) {
    const pos = p.geo.attributes.position
    for (let i = 0; i < pos.count; i += 2) out.push(new THREE.Vector3().fromBufferAttribute(pos, i))
  }
  return (verts[id] = out)
}
function sd(c, p0, k) { // 충돌체(모델 단위, k 배)의 부호 거리
  const p = { x: p0.x - (c.x || 0) * k, y: p0.y - (c.y || 0) * k, z: p0.z - (c.z || 0) * k }
  if (c.shape === 'ball') return Math.hypot(p.x, p.y, p.z) - c.r * k
  if (c.shape === 'capsule') { const h = c.halfH * k, y = Math.max(-h, Math.min(h, p.y)); return Math.hypot(p.x, p.y - y, p.z) - c.r * k }
  if (c.shape === 'cylinder') { const dx = Math.hypot(p.x, p.z) - c.r * k, dy = Math.abs(p.y) - c.halfH * k; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) }
  const br = (c.br || 0) * k
  const q = [Math.abs(p.x) - c.hx * k, Math.abs(p.y) - c.hy * k, Math.abs(p.z) - c.hz * k]
  return Math.hypot(...q.map((x) => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - br
}

await RAPIER.init()
if (process.env.NOSCALE) for (const k of Object.keys(DEFAULT_REL_SCALE)) DEFAULT_REL_SCALE[k] = 1
const cid = process.env.COUNTRY || 'korea'
const only = process.env.STAGE_NO ? Number(process.env.STAGE_NO) : 0
const K = C.PRODUCT_COLLIDER_K
for (let no = 1; no <= stageCount(cid); no++) {
  if (only && only !== no) continue
  const st = getStage(cid, no)
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop)
  const L = loadStage(world, st, { claw })
  const P = L.products.map((p) => {
    const t = p.body.translation(), q = p.body.rotation()
    const qq = new THREE.Quaternion(q.x, q.y, q.z, q.w)
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), qq, new THREE.Vector3(1, 1, 1))
    return { p, t, m, inv: m.clone().invert() }
  })
  let worst = 0, wp = '', sum = 0, cnt = 0, part = 0, pp = ''
  const slabs = [
    { lo: [EXIT_INNER - 0.05, 0, EXIT_POS.z - 0.05 - (C.EXIT_SIZE / 2 + 0.05)], hi: [EXIT_INNER + 0.05, C.PARTITION_HEIGHT, EXIT_POS.z - 0.05 + (C.EXIT_SIZE / 2 + 0.05)] },
    { lo: [EXIT_POS.x - 0.05 - (C.EXIT_SIZE / 2 + 0.05), 0, EXIT_INNER - 0.05], hi: [EXIT_POS.x - 0.05 + (C.EXIT_SIZE / 2 + 0.05), C.PARTITION_HEIGHT, EXIT_INNER + 0.05] },
  ]
  for (let i = 0; i < P.length; i++) {
    const A = P[i]
    const vs = vertsOf(A.p.typeId)
    const worldV = vs.map((v) => new THREE.Vector3(v.x * A.p.scale, v.y * A.p.scale, v.z * A.p.scale).applyMatrix4(A.m))
    // 칸막이
    for (const w of worldV) for (const s of slabs) {
      if (w.x > s.lo[0] && w.x < s.hi[0] && w.y > s.lo[1] && w.y < s.hi[1] && w.z > s.lo[2] && w.z < s.hi[2]) {
        const d = Math.min(w.x - s.lo[0], s.hi[0] - w.x, w.z - s.lo[2], s.hi[2] - w.z)
        if (d > part) { part = d; pp = A.p.typeId }
      }
    }
    for (let j = 0; j < P.length; j++) {
      if (i === j) continue
      const B = P[j]
      if (Math.hypot(A.t.x - B.t.x, A.t.z - B.t.z) > 2.4) continue
      const cols = PRODUCT_TYPES[B.p.typeId].colliders
      let dmax = 0
      for (const w of worldV) {
        const lv = w.clone().applyMatrix4(B.inv).multiplyScalar(1 / B.p.scale)
        let d = Infinity
        for (const c of cols) d = Math.min(d, sd(c, lv, K))
        if (d < 0) dmax = Math.max(dmax, -d * B.p.scale)
      }
      if (dmax > worst) { worst = dmax; wp = `${A.p.typeId}->${B.p.typeId}` }
      if (dmax > 0.05) { sum += dmax; cnt++ }
    }
  }
  console.log(`${st.id}${st.boss ? '(boss)' : ''} 그림이 이웃 몸 안으로 최대 ${worst.toFixed(3)} ${wp} | 0.05 넘는 쌍 ${cnt} | 칸막이 파고듦 ${part.toFixed(3)} ${pp}`)
}
