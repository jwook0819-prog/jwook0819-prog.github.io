// 그림 정점이 충돌체(K 배) 밖으로 얼마나 튀어나왔는지 측정 (집게가 그림 안으로 들어가 보이는 정도). 실행: node tools/measure_overhang.mjs [id ...]
import * as THREE from 'three'
const parts = []
globalThis.__PARTS_HOOK = (p) => parts.push(p)
const { loadBuilders } = await import('./lib/builders.mjs')
const { BUILDERS_AUSTRALIA } = await import('../src/visual/products_australia_visual.js')
const { BUILDERS_NEWZEALAND } = await import('../src/visual/products_newzealand_visual.js')
const { BUILDERS_CANADA } = await import('../src/visual/products_canada_visual.js')
const C = await import('../src/config.js')
const { PRODUCT_TYPES } = await import('../src/products.js')
const BUILDERS = (await loadBuilders()).all
const K = C.PRODUCT_COLLIDER_K, VK = C.PRODUCT_VISUAL_K ?? 1
function sd(c, p0, k) {
  const p = { x: p0.x - (c.x || 0) * k, y: p0.y - (c.y || 0) * k, z: p0.z - (c.z || 0) * k }
  if (c.shape === 'ball') return Math.hypot(p.x, p.y, p.z) - c.r * k
  if (c.shape === 'capsule') { const h = c.halfH * k, y = Math.max(-h, Math.min(h, p.y)); return Math.hypot(p.x, p.y - y, p.z) - c.r * k }
  if (c.shape === 'cylinder') { const dx = Math.hypot(p.x, p.z) - c.r * k, dy = Math.abs(p.y) - c.halfH * k; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) }
  const br = (c.br || 0) * k
  const q = [Math.abs(p.x) - c.hx * k, Math.abs(p.y) - c.hy * k, Math.abs(p.z) - c.hz * k]
  return Math.hypot(...q.map((x) => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - br
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BUILDERS)
for (const id of ids) {
  parts.length = 0
  BUILDERS[id]()
  let worst = -9, n = 0, over = 0
  const pp = process.env.PARTS
  for (const p of parts.filter((q) => q.kind !== 'face')) {
    const pos = p.geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(VK)
      let d = 1e9
      for (const c of PRODUCT_TYPES[id].colliders) d = Math.min(d, sd(c, v, K))
      n++; if (d > 0.03) over++
      if (d > worst) worst = d
      if (pp && d > 0.05) (globalThis.__o ??= new Map()).set(p.name || parts.indexOf(p), Math.max(d, (globalThis.__o.get(p.name || parts.indexOf(p)) || 0)))
    }
  }
  console.log(id.padEnd(12), '최대 튀어나옴', worst.toFixed(3), '| 0.03 초과 정점', over, '/', n)
}
if (process.env.PARTS) console.log([...globalThis.__o].map(([k,v])=>k+':'+v.toFixed(2)).join(' '))
