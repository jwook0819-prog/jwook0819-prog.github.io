// 인형 시각 모델 검사: 떨어진 부품(본체와 이어지지 않은 부품) + 충돌체 밖으로 튀어나온 정도.
// 실행(gt 사본에서): node tools/check_visual_parts.mjs [나라 id|all]
// 판정: ell/cyl 은 표면 샘플이 다른 부품 안에 들어가면 '접촉', arc/cone 은 정점이 다른 부품 안에 있거나 정점 간 거리 < 0.02 이면 접촉.
// face(눈·무늬 등 표면 장식)는 접촉 검사에서 제외. 접촉 그래프에서 가장 큰 본체와 이어지지 않는 부품 = 떨어진 부품.
import * as THREE from 'three'

const which = process.argv[2] || 'all'
const parts = []
globalThis.__PARTS_HOOK = (p) => parts.push(p)

const { loadBuilders } = await import('./lib/builders.mjs')
const { PRODUCT_TYPES } = await import('../src/products.js') // 모든 나라 상품이 합쳐진 표
const { byCountry } = await loadBuilders() // 나라 목록은 src/visual 에서 자동으로 찾는다
const SETS = Object.fromEntries(Object.entries(byCountry).map(([k, b]) => [k, [b, PRODUCT_TYPES]]))

// 단위 구 표면 샘플
const UNIT = []
for (let i = 0; i <= 20; i++) {
  const th = (i / 20) * Math.PI
  const n = Math.max(1, Math.round(28 * Math.sin(th)))
  for (let j = 0; j < n; j++) {
    const ph = (j / n) * Math.PI * 2
    UNIT.push(new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)))
  }
}

function prep(p) {
  const pos = p.geo.attributes.position
  const verts = []
  for (let i = 0; i < pos.count; i++) verts.push(new THREE.Vector3().fromBufferAttribute(pos, i))
  p.verts = verts
  if (p.kind === 'ell') {
    p.inv = p.m.clone().invert()
    p.samples = UNIT.map((u) => u.clone().applyMatrix4(p.m))
    const s = new THREE.Vector3(); p.m.decompose(new THREE.Vector3(), new THREE.Quaternion(), s)
    p.minR = Math.min(s.x, s.y, s.z)
    p.center = new THREE.Vector3().setFromMatrixPosition(p.m)
  } else if (p.kind === 'cyl') {
    const box = new THREE.Box3().setFromBufferAttribute(pos)
    p.box = box
    p.samples = verts
  } else p.samples = verts
}
function inside(p, v, tol = 0.004) {
  if (p.kind === 'ell') return v.clone().applyMatrix4(p.inv).length() <= 1 + tol / p.minR
  if (p.kind === 'cyl') {
    const c = p.box.getCenter(new THREE.Vector3()); const sz = p.box.getSize(new THREE.Vector3())
    return Math.hypot(v.x - c.x, v.z - c.z) <= sz.x / 2 + tol && Math.abs(v.y - c.y) <= sz.y / 2 + tol
  }
  return false
}
function minDist(a, b) {
  let d = Infinity
  for (const u of a.samples) for (const v of b.samples) { const x = u.distanceToSquared(v); if (x < d) d = x }
  return Math.sqrt(d)
}
function touch(a, b) {
  for (const u of a.samples) if (inside(b, u)) return true
  for (const u of b.samples) if (inside(a, u)) return true
  const solid = (p) => p.kind === 'ell' || p.kind === 'cyl'
  if (!solid(a) && !solid(b)) return minDist(a, b) < 0.02
  if (!solid(a) || !solid(b)) { // 얇은 부품(arc/cone)이 솔리드 표면에 거의 닿은 경우
    const t = solid(a) ? a : b, o = solid(a) ? b : a
    return minDist(t, o) < 0.006
  }
  return minDist(a, b) < 0.006
}

// 충돌체 부호 거리(바깥이 +)
function sdCollider(c, v) {
  const p = new THREE.Vector3(v.x - (c.x || 0), v.y - (c.y || 0), v.z - (c.z || 0))
  if (c.shape === 'ball') return p.length() - c.r
  if (c.shape === 'capsule') { const y = Math.max(-c.halfH, Math.min(c.halfH, p.y)); return Math.hypot(p.x, p.y - y, p.z) - c.r }
  if (c.shape === 'cuboid') {
    const q = [Math.abs(p.x) - c.hx, Math.abs(p.y) - c.hy, Math.abs(p.z) - c.hz]
    return Math.hypot(...q.map((x) => Math.max(x, 0))) + Math.min(Math.max(...q), 0)
  }
  if (c.shape === 'roundCuboid') {
    const q = [Math.abs(p.x) - c.hx, Math.abs(p.y) - c.hy, Math.abs(p.z) - c.hz]
    return Math.hypot(...q.map((x) => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - (c.br || 0)
  }
  if (c.shape === 'cylinder') {
    const dx = Math.hypot(p.x, p.z) - c.r, dy = Math.abs(p.y) - c.halfH
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0)
  }
  return 0
}

let totalFloat = 0, totalOver = 0, totalPen = 0
for (const key of which === 'all' ? Object.keys(SETS) : [which]) {
  const [builders, types] = SETS[key]
  console.log(`\n=== ${key} ===`)
  for (const id of Object.keys(builders)) {
    parts.length = 0
    builders[id]()
    const ps = parts.filter((p) => p.kind !== 'face')
    ps.forEach(prep)
    // 접촉 그래프 (가장 큰 ell 에서 시작)
    ps.forEach((p, i) => (p.idx = i))
    const root = ps.reduce((b, p) => (p.kind === 'ell' && (!b || p.minR > b.minR) ? p : b), null) || ps[0]
    const seen = new Set([root]); const q = [root]
    while (q.length) {
      const a = q.pop()
      for (const b of ps) if (!seen.has(b) && touch(a, b)) { seen.add(b); q.push(b) }
    }
    const floating = ps.filter((p) => !seen.has(p))
    const lines = floating.map((p) => {
      let g = Infinity; for (const o of seen) g = Math.min(g, minDist(p, o))
      const c = new THREE.Box3().setFromBufferAttribute(p.geo.attributes.position).getCenter(new THREE.Vector3())
      return `   떨어짐: ${p.kind}#${p.idx} 중심(${c.x.toFixed(2)}, ${c.y.toFixed(2)}, ${c.z.toFixed(2)}) 틈 약 ${g.toFixed(3)}`
    })
    // 충돌체 밖 튀어나옴 (face 제외)
    const cols = types[id].colliders
    let worst = 0, worstPart = '', over = 0
    for (const p of ps) for (const v of p.verts) {
      let d = Infinity; for (const c of cols) d = Math.min(d, sdCollider(c, v))
      if (d > 0.03) over++
      if (d > worst) { worst = d; worstPart = `${p.kind}#${p.idx}` }
    }
    console.log(`${id}: 부품 ${ps.length}, 떨어진 부품 ${floating.length}, 충돌체 밖 +0.03 초과 정점 ${over} (최대 +${worst.toFixed(3)} ${worstPart})`)
    lines.forEach((l) => console.log(l))
    if (process.env.OVER) { // OVER=0.06 : 충돌체 밖으로 그만큼 넘는 부품 목록
      const th = Number(process.env.OVER) || 0.06
      for (const p of ps) { let m = 0; for (const v of p.verts) { let d = Infinity; for (const c of cols) d = Math.min(d, sdCollider(c, v)); m = Math.max(m, d) } if (m > th) { const cc = new THREE.Box3().setFromBufferAttribute(p.geo.attributes.position).getCenter(new THREE.Vector3()); console.log(`   넘침 +${m.toFixed(3)} ${p.kind}#${p.idx} 중심(${cc.x.toFixed(2)}, ${cc.y.toFixed(2)}, ${cc.z.toFixed(2)})`) } }
    }
    // 키링 관통: 체인(구슬·줄·스플릿 링) 정점이 같은 인형의 몸 부품(ell/cyl, 키링 자신 제외) 안에 들어간 개수
    const chain = ps.filter((p) => p.tag === 'chain')
    if (chain.length) {
      const body = ps.filter((p) => !p.tag && (p.kind === 'ell' || p.kind === 'cyl'))
      let pen = 0, deep = 0
      for (const c of chain) for (const v of c.verts) for (const b of body) {
        if (inside(b, v, -0.002)) { pen++; if (inside(b, v, -0.02)) deep++; break }
      }
      console.log(`   키링 관통 정점 ${pen} (깊이 0.02 이상 ${deep}), 체인 부품 ${chain.length}`)
      totalPen += pen
    }
    totalFloat += floating.length; totalOver += over > 0 ? 1 : 0
  }
}
console.log(`\n합계: 떨어진 부품 ${totalFloat}개, 충돌체 초과 인형 ${totalOver}종, 키링 관통 정점 ${totalPen}개`)
process.exitCode = totalFloat || totalPen ? 1 : 0
