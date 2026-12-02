// 우주맵 항로 계산 (순수 함수 — 우주맵 화면(spacemap.js)과 항로 편집 도구(spaceroute.html)가 같이 쓴다)
// 좌표는 지구 기준 {dx, dy} (px, 지구 = 0,0). 한 구간 = 앞 지점 a → 이 행성 b 의 3차 베지어 곡선 (제어점 c1, c2).
// 항로는 두 개: line(맵에 그려지는 점선·금색 선)과 flight(우주선이 실제로 날아가는 길). 편집값(spaceRoutes.js)이 없으면 기본 곡선(캣멀롬).
export const CATMULL_K = 0.12 // 장력: 세게 주면 방향이 크게 꺾이는 구간에서 고리처럼 휘돈다(2026-11-22 시행착오)

// 지구→달→화성→… 점 목록 (편집 도구와 게임이 같은 목록을 쓴다). planets = { id: { orbitPx, angleDeg } }
export function routePoints(planets, ids) {
  const pos = (m) => { const a = ((m.angleDeg ?? -90) * Math.PI) / 180; return { dx: Math.cos(a) * m.orbitPx, dy: Math.sin(a) * m.orbitPx } }
  return [{ dx: 0, dy: 0, id: null }, ...ids.map((id) => ({ ...pos(planets[id]), id }))]
}

// pts[s] -> pts[s+1] 구간의 기본 3차 제어점. 곡선은 항상 pts[s]·pts[s+1] 을 "그대로" 지난다(끝점 보장).
export function segCtrl(pts, s, k = CATMULL_K) {
  const p0 = pts[Math.max(0, s - 1)], p1 = pts[s], p2 = pts[s + 1], p3 = pts[Math.min(pts.length - 1, s + 2)]
  return {
    c1: { dx: p1.dx + (p2.dx - p0.dx) * k, dy: p1.dy + (p2.dy - p0.dy) * k },
    c2: { dx: p2.dx - (p3.dx - p1.dx) * k, dy: p2.dy - (p3.dy - p1.dy) * k },
  }
}

const pt = (p) => ({ dx: Number(p?.[0] ?? p?.dx), dy: Number(p?.[1] ?? p?.dy) })
const okPt = (p) => !!p && Number.isFinite(pt(p).dx) && Number.isFinite(pt(p).dy)

// overrides = { [planetId]: { line: { c1: [dx,dy], c2: [dx,dy] }, flight: {...} } }, kind = 'line' | 'flight', def = 기본 제어점 {c1,c2}
// flight 값이 없으면 line 을 따라가고, 둘 다 없으면 기본 곡선.
export function routeCtrls(overrides, planetId, kind, def) {
  const o = overrides && overrides[planetId]
  const pick = (k) => (o && o[k] && okPt(o[k].c1) && okPt(o[k].c2) ? { c1: pt(o[k].c1), c2: pt(o[k].c2) } : null)
  return pick(kind) || (kind === 'flight' ? pick('line') : null) || def
}

export function bez3(a, c1, c2, b, t) {
  const u = 1 - t
  return {
    x: u * u * u * a.dx + 3 * u * u * t * c1.dx + 3 * u * t * t * c2.dx + t * t * t * b.dx,
    y: u * u * u * a.dy + 3 * u * u * t * c1.dy + 3 * u * t * t * c2.dy + t * t * t * b.dy,
  }
}
export function bez3Tan(a, c1, c2, b, t) {
  const u = 1 - t
  return {
    x: 3 * u * u * (c1.dx - a.dx) + 6 * u * t * (c2.dx - c1.dx) + 3 * t * t * (b.dx - c2.dx),
    y: 3 * u * u * (c1.dy - a.dy) + 6 * u * t * (c2.dy - c1.dy) + 3 * t * t * (b.dy - c2.dy),
  }
}

// SVG path 문자열. off = 그릴 때 더할 좌표 (맵 SVG 는 중심이 450,450)
export const pathD = (a, c1, c2, b, off = 450) => `M${off + a.dx} ${off + a.dy} C${off + c1.dx} ${off + c1.dy} ${off + c2.dx} ${off + c2.dy} ${off + b.dx} ${off + b.dy}`

// 곡선 길이(근사) — 비행 시간 계산용
export function curveLen(a, c1, c2, b, n = 24) {
  let L = 0, p = bez3(a, c1, c2, b, 0)
  for (let i = 1; i <= n; i++) { const q = bez3(a, c1, c2, b, i / n); L += Math.hypot(q.x - p.x, q.y - p.y); p = q }
  return L
}

// 로켓 속도 곡선: 천천히 떠올라 가속 → 감속하며 도착
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// 편집 도구가 내보내는 코드 문자열 (spaceRoutes.js 에 그대로 붙여넣는다)
const r1 = (v) => Math.round(v * 10) / 10
export function routesToCode(routes) {
  const lines = ['export const SPACE_ROUTES = {']
  for (const id of Object.keys(routes)) {
    const o = routes[id]
    const part = (k) => (o[k] ? `${k}: { c1: [${r1(pt(o[k].c1).dx)}, ${r1(pt(o[k].c1).dy)}], c2: [${r1(pt(o[k].c2).dx)}, ${r1(pt(o[k].c2).dy)}] }` : null)
    const parts = [part('line'), part('flight')].filter(Boolean)
    if (parts.length) lines.push(`  ${id}: { ${parts.join(', ')} },`)
  }
  lines.push('}')
  return lines.join('\n')
}
