// 그림이 충돌체 밖으로 튀어나온 부분을 찾아 작은 공 충돌체(질량 0)를 제안·생성한다.
// 실행: node tools/gen_collider_patches.mjs [--write] [id ...]   (--write 면 src/colliderPatches.js 를 만든다)
// 키링(tag 가 붙은 부품)·얼굴 무늬(face)는 제외. 호랑이는 products.js 에 직접 넣어 둔 것이라 건너뛴다.
import fs from 'node:fs'
import * as THREE from 'three'
globalThis.__NO_COLLIDER_PATCH = true
const parts = []
globalThis.__PARTS_HOOK = (p) => parts.push(p)
const { BUILDERS_KOREA } = await import('../src/visual/buildersKorea.js')
const { BUILDERS_JAPAN } = await import('../src/visual/buildersJapan.js')
const { BUILDERS_FRANCE } = await import('../src/visual/products_france_visual.js')
const { BUILDERS_BRAZIL } = await import('../src/visual/products_brazil_visual.js')
const { BUILDERS_USA } = await import('../src/visual/products_usa_visual.js')
const { BUILDERS_AUSTRALIA } = await import('../src/visual/products_australia_visual.js')
const { BUILDERS_NEWZEALAND } = await import('../src/visual/products_newzealand_visual.js')
const { BUILDERS_CANADA } = await import('../src/visual/products_canada_visual.js')
const C = await import('../src/config.js')
const { PRODUCT_TYPES } = await import('../src/products.js')
const BUILDERS = { ...BUILDERS_KOREA, ...BUILDERS_JAPAN, ...BUILDERS_FRANCE, ...BUILDERS_BRAZIL, ...BUILDERS_USA, ...BUILDERS_AUSTRALIA, ...BUILDERS_NEWZEALAND, ...BUILDERS_CANADA }
const K = C.PRODUCT_COLLIDER_K, VK = C.PRODUCT_VISUAL_K ?? 1
const REACH_EXTRA = 0.06, TH = 0.04, MAX_BALLS = 12, CLUSTER = 0.16, R_MAX = 0.2, R_MIN = 0.035, FLOOR = 0.012

function sd(c, p0, k) {
  const p = { x: p0.x - (c.x || 0) * k, y: p0.y - (c.y || 0) * k, z: p0.z - (c.z || 0) * k }
  if (c.shape === 'ball') return Math.hypot(p.x, p.y, p.z) - c.r * k
  if (c.shape === 'capsule') { const h = c.halfH * k, y = Math.max(-h, Math.min(h, p.y)); return Math.hypot(p.x, p.y - y, p.z) - c.r * k }
  if (c.shape === 'cylinder') { const dx = Math.hypot(p.x, p.z) - c.r * k, dy = Math.abs(p.y) - c.halfH * k; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) }
  const br = (c.br || 0) * k
  const q = [Math.abs(p.x) - c.hx * k, Math.abs(p.y) - c.hy * k, Math.abs(p.z) - c.hz * k]
  return Math.hypot(...q.map((x) => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - br
}
const dist = (c, v) => sd(c, v, K)

// tiger: products.js 에 직접 넣음 / toucan: 꼬리 보조 공 때문에 브라질 13번 벽 관통이 생겨 제외 (튀어나옴 0.04 로 작음)
const SKIP = ['tiger', 'toucan']
// 가로 폭 한도를 더 좁게 둘 인형 (일본 10번 벽 관통 때문)
const REACH_OVERRIDE = { fox: 0, koi: 0 }
const args = process.argv.slice(2)
const write = args.includes('--write')
const wanted = args.filter((a) => !a.startsWith('--'))
const ids = (wanted.length ? wanted : Object.keys(BUILDERS)).filter((id) => !SKIP.includes(id))
const out = {}
const round = (x) => Math.round(x * 1000) / 1000
for (const id of ids) {
  parts.length = 0
  BUILDERS[id]()
  const V = []
  for (const p of parts) {
    if (p.kind === 'face' || p.tag) continue
    const pos = p.geo.attributes.position
    for (let i = 0; i < pos.count; i++) V.push(new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(VK))
  }
  const base = PRODUCT_TYPES[id].colliders
  const cols = [...base]
  const d = V.map((v) => Math.min(...cols.map((c) => dist(c, v))))
  const before = Math.max(...d)
  const added = []
  const reach0 = Math.max(...base.map((c) => Math.hypot(c.x || 0, c.z || 0) + (c.shape === 'ball' || c.shape === 'cylinder' || c.shape === 'capsule' ? c.r : Math.hypot(c.hx, c.hz) + (c.br || 0))))
  const banned = new Set()
  while (added.length < MAX_BALLS) {
    let wi = -1, wd = TH
    d.forEach((x, i) => { if (x > wd && !banned.has(i)) { wd = x; wi = i } })
    if (wi < 0) break
    const seed = V[wi]
    const idx = []
    d.forEach((x, i) => { if (x > TH * 0.5 && V[i].distanceTo(seed) < CLUSTER) idx.push(i) })
    const ctr = new THREE.Vector3()
    idx.forEach((i) => ctr.add(V[i]))
    ctr.divideScalar(idx.length)
    let rad = 0
    idx.forEach((i) => { rad = Math.max(rad, V[i].distanceTo(ctr)) })
    let r = Math.min(R_MAX, Math.max(R_MIN, rad / K))
    const cx = ctr.x / K, cy = ctr.y / K, cz = ctr.z / K
    const ball = { shape: 'ball', r, x: cx, y: cy, z: cz, massShare: 0, extra: true }
    // 바닥 아래로 파고들면 인형이 들려서, 반지름을 줄이고 그래도 안 되면 중심을 올린다
    if ((ball.y - ball.r) * K < FLOOR) {
      ball.r = Math.max(R_MIN, (ball.y * K - FLOOR) / K)
      if ((ball.y - ball.r) * K < FLOOR) ball.y = ball.r + FLOOR / K
    }
    // 가로 폭이 원래 충돌체보다 많이 넓어지면(날개·팔) 벽 옆에서 끼므로 한도를 둔다
    const lim = reach0 + (REACH_OVERRIDE[id] ?? REACH_EXTRA) - Math.hypot(ball.x, ball.z)
    if (ball.r > lim) ball.r = lim
    if (ball.r < R_MIN) { idx.forEach((i) => banned.add(i)); continue }
    cols.push(ball)
    added.push(ball)
    for (let i = 0; i < V.length; i++) d[i] = Math.min(d[i], dist(ball, V[i]))
  }
  const after = Math.max(...d)
  out[id] = added.map((b) => ({ shape: 'ball', r: round(b.r), x: round(b.x), y: round(b.y), z: round(b.z), massShare: 0, extra: true }))
  console.log(id.padEnd(11), '튀어나옴', before.toFixed(3), '→', after.toFixed(3), '| 추가 공', added.length)
}
if (write) {
  const lines = ['// 자동 생성 (tools/gen_collider_patches.mjs): 그림이 충돌체 밖으로 튀어나온 부분을 덮는 작은 공 충돌체 (질량 0, extra: 출구 크기 계산에서 제외)', 'export const EXTRA_COLLIDERS = {']
  for (const [id, arr] of Object.entries(out)) {
    if (!arr.length) continue
    lines.push(`  ${id}: [`)
    for (const b of arr) lines.push(`    { shape: 'ball', r: ${b.r}, x: ${b.x}, y: ${b.y}, z: ${b.z}, massShare: 0, extra: true },`)
    lines.push('  ],')
  }
  lines.push('}', '')
  fs.writeFileSync(new URL('../src/colliderPatches.js', import.meta.url), lines.join('\n'), 'utf8')
  console.log('src/colliderPatches.js 작성')
}
