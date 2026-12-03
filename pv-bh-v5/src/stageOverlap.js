// 초기 배치 인형 간 겹침 검사·해소 (순수 함수, 물리 없음).
// 배경: 쌓기 배치(층 간격 0.72)에서 위층 인형이 아래 인형 몸속에 생성되면, 물리가 깊은 겹침을 다 못 풀어 파묻힌 채 앉는다 (일본 2-15 여우/너구리).
// 인형 충돌체를 구(공)들로 근사해 두 인형이 얼마나 파고들었는지(침투 깊이)를 잰다. 시각 크기(K=1) 기준이라 "눈에 보이는 관통" 을 잡는다.
import { PRODUCT_TYPES, PRODUCT_SIZE } from './products.js?v=33'

// 이 이상 파고들면 "깊은 겹침". 쌓기 배치는 층 간격이 좁아 0.1~0.3 정도 겹쳐 생성돼도 물리가 풀어 주므로(기존 난이도 유지) 그 아래는 건드리지 않는다.
// 0.3 을 넘는 겹침은 한쪽이 다른 쪽 몸통 안에 생성된 경우라 낙하·정착 중에도 풀리지 않는다 (일본 2-15 여우/너구리 0.52)
export const OVERLAP_TOL = 0.3

// 로컬 충돌체 하나 → 구 목록 [{x, y, z, r}] (상품 원점 기준, 배수 k 적용, yaw 회전 전)
export function localSpheres(c, k) {
  const out = []
  const cx = (c.x || 0) * k, cy = c.y * k, cz = (c.z || 0) * k
  if (c.shape === 'ball') out.push({ x: cx, y: cy, z: cz, r: c.r * k })
  else if (c.shape === 'capsule' || c.shape === 'cylinder') {
    const r = c.r * k, h = c.halfH * k
    const n = Math.max(1, Math.ceil(h / Math.max(r, 1e-3)))
    for (let i = 0; i <= n; i++) out.push({ x: cx, y: cy - h + (2 * h * i) / n, z: cz, r })
  } else {
    // 상자류: 가장 긴 축을 따라 가장 짧은 반변 크기의 구를 늘어놓는다 (안쪽 근사)
    const br = c.br || 0
    const ex = [(c.hx || 0) + br, (c.hy || 0) + br, (c.hz || 0) + br].map((v) => v * k)
    const r = Math.min(...ex)
    const ax = ex.indexOf(Math.max(...ex))
    const n = Math.max(1, Math.ceil(ex[ax] / Math.max(r, 1e-3)))
    for (let i = 0; i <= n; i++) {
      const t = n ? -ex[ax] + r + ((2 * (ex[ax] - r)) * i) / n : 0
      out.push({ x: cx + (ax === 0 ? t : 0), y: cy + (ax === 1 ? t : 0), z: cz + (ax === 2 ? t : 0), r })
    }
  }
  return out
}

// 인형 하나의 월드 구 목록. rel = 상대 배수(relScaleOf), yaw = 세로축 회전
export function productSpheres(typeId, rel, pos, yaw = 0) {
  const k = rel * PRODUCT_SIZE
  const cs = Math.cos(yaw), sn = Math.sin(yaw)
  const out = []
  for (const c of PRODUCT_TYPES[typeId].colliders) {
    for (const s of localSpheres(c, k)) out.push({ x: pos.x + s.x * cs + s.z * sn, y: pos.y + s.y, z: pos.z - s.x * sn + s.z * cs, r: s.r })
  }
  return out
}

// 두 구 목록의 최대 침투 깊이 (겹치지 않으면 0 이하)
export function maxPenetration(a, b) {
  let pen = -Infinity
  for (const p of a) for (const q of b) pen = Math.max(pen, p.r + q.r - Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))
  return pen
}

// 배치 전체의 겹침 쌍 목록 [{i, j, pen}] (i < j, pen > tol). rels[k] = k 번 인형의 상대 배수
export function findOverlaps(layout, rels, tol = OVERLAP_TOL) {
  const sp = layout.map((L, k) => productSpheres(L.id, rels[k], L, L.yaw || 0))
  const out = []
  for (let i = 0; i < layout.length; i++) {
    for (let j = i + 1; j < layout.length; j++) {
      if (Math.hypot(layout[i].x - layout[j].x, layout[i].z - layout[j].z) > 2.4) continue
      const pen = maxPenetration(sp[i], sp[j])
      if (pen > tol) out.push({ i, j, pen })
    }
  }
  return out
}

// 생성 위치 보정: 낮은 인형부터 차례로 놓으며, 이미 놓인 인형과 tol 넘게 겹치면 겹침이 풀릴 때까지 위로 올린다.
// 돌려주는 값: layout 과 같은 순서의 y 배열 (원래 y 이상). 보정된 인형은 위에서 떨어져 정착한다 (결정적).
export function resolveSpawnY(layout, rels, tol = OVERLAP_TOL) {
  const ys = layout.map((L) => L.y)
  const order = layout.map((_, k) => k).sort((a, b) => layout[a].y - layout[b].y || a - b)
  const placed = []
  for (const k of order) {
    const L = layout[k]
    let y = L.y
    for (let it = 0; it < 80; it++) {
      const s = productSpheres(L.id, rels[k], { x: L.x, y, z: L.z }, L.yaw || 0)
      let pen = 0
      for (const o of placed) {
        if (Math.hypot(o.x - L.x, o.z - L.z) > 2.4) continue
        pen = Math.max(pen, maxPenetration(s, o.s))
      }
      if (pen <= tol) break
      y += Math.max(0.03, pen * 0.6)
    }
    ys[k] = y
    placed.push({ x: L.x, z: L.z, s: productSpheres(L.id, rels[k], { x: L.x, y, z: L.z }, L.yaw || 0) })
  }
  return ys
}
