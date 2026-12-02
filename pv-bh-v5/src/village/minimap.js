// 마을 미니맵 (오른쪽 아래). 북쪽이 위인 고정 지도: 광장·큰길·주기장·건물 아이콘 + 내 위치(노란 점+방향) + 느낌표.
// 건물 아이콘을 누르면 그 문 앞까지 걸어간다. 그림은 2D 캔버스 한 장이라 가볍다(8fps 로 갱신).
import { BUILDINGS, FOUNTAIN, PLAZA_R, WORLD_HALF } from './layout.js?v=29'

const X0 = -19, X1 = 19, Z0 = -19, Z1 = 42 // 지도에 보이는 월드 범위(m)
const ICON = { arcade: '🎮', collection: '📚', atelier: '🧱', home: '🏠', shop: '🛍️', plane: '✈️' }
const COLOR = { arcade: '#ff8fc4', collection: '#8fcbff', atelier: '#ffc65c', home: '#a8f0c0', shop: '#ffb38a', plane: '#ffffff' }

export function createMinimap({ onPick = () => {}, label = 'map' } = {}) {
  const W = 96, Hh = Math.round((W * (Z1 - Z0)) / (X1 - X0)) // 96 x 154
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const cv = document.createElement('canvas')
  cv.width = W * dpr; cv.height = Hh * dpr
  cv.className = 'vl-minimap'
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label)
  cv.style.aspectRatio = `${W} / ${Hh}`
  const g = cv.getContext('2d')
  const k = W / (X1 - X0)
  const sx = (x) => (x - X0) * k, sz = (z) => (z - Z0) * k
  let state = { x: 0, z: 0, yaw: 0 }
  let bangs = {}
  let glow = false

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, Hh)
    // 바탕(둥근 카드) + 잔디
    g.save()
    g.beginPath(); g.roundRect(1, 1, W - 2, Hh - 2, 12); g.clip()
    g.fillStyle = '#9fd98f'; g.fillRect(0, 0, W, Hh)
    // 마을 땅(세로 -18..18) 살짝 밝게
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(sx(-WORLD_HALF), sz(-WORLD_HALF), (WORLD_HALF * 2) * k, (WORLD_HALF * 2) * k)
    // 큰길 + 주기장(회색) + 활주로 방향 점선
    g.fillStyle = '#efe0c2'; g.fillRect(sx(-1.3), sz(PLAZA_R - 0.5), 2.6 * k, (16.5 - PLAZA_R + 0.5) * k)
    const plane = BUILDINGS.find((b) => b.id === 'plane')
    if (plane) {
      g.fillStyle = '#7d8398'; g.fillRect(sx(-8.5), sz(plane.cz - 12.5), 17 * k, 25 * k)
      g.fillStyle = '#5a6078'; g.fillRect(sx(-3.8), sz(plane.cz - 12), 7.6 * k, (Z1 - (plane.cz - 12)) * k)
      g.strokeStyle = '#ffe27a'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(sx(0), sz(plane.cz - 11)); g.lineTo(sx(0), sz(Z1)); g.stroke(); g.setLineDash([])
    }
    // 광장 + 분수
    g.fillStyle = '#f2e6d0'; g.beginPath(); g.arc(sx(0), sz(0), PLAZA_R * k, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#6cc7ff'; g.beginPath(); g.arc(sx(FOUNTAIN.x), sz(FOUNTAIN.z), FOUNTAIN.r * k * 0.8, 0, Math.PI * 2); g.fill()
    if (bangs.fountain) bang(sx(FOUNTAIN.x) + 6, sz(FOUNTAIN.z) - 7)
    // 건물
    g.textAlign = 'center'; g.textBaseline = 'middle'
    for (const b of BUILDINGS) {
      const w = (b.id === 'plane' ? 4 : b.w) * k, d = (b.id === 'plane' ? 12 : b.d) * k
      g.fillStyle = COLOR[b.id] || '#fff'; g.strokeStyle = 'rgba(43,30,74,.75)'; g.lineWidth = 1.2
      g.beginPath(); g.roundRect(sx(b.cx) - w / 2, sz(b.cz) - d / 2, w, d, 3); g.fill(); g.stroke()
      g.font = `${b.id === 'plane' ? 13 : 12}px system-ui, sans-serif`
      g.fillStyle = '#2b2140'; g.fillText(ICON[b.id] || '', sx(b.cx), sz(b.cz) + 0.5)
      if (bangs[b.id]) bang(sx(b.cx) + w / 2 - 1, sz(b.cz) - d / 2 + 1)
    }
    // 나: 노란 점 + 방향 삼각형
    const px = sx(state.x), pz = sz(state.z)
    g.save(); g.translate(px, pz); g.rotate(-state.yaw + Math.PI) // 월드 yaw(+z 가 아래쪽) → 지도 방향
    g.fillStyle = '#2b2140'; g.beginPath(); g.moveTo(0, -9); g.lineTo(4.6, -3); g.lineTo(-4.6, -3); g.closePath(); g.fill()
    g.restore()
    g.fillStyle = '#ffd23c'; g.strokeStyle = '#fff'; g.lineWidth = 2
    g.beginPath(); g.arc(px, pz, 4.6, 0, Math.PI * 2); g.fill(); g.stroke()
    g.restore()
    g.strokeStyle = glow ? '#ffd23c' : '#ffffff'; g.lineWidth = glow ? 3 : 2.5
    g.beginPath(); g.roundRect(1, 1, W - 2, Hh - 2, 12); g.stroke()
  }
  function bang(x, y) {
    g.fillStyle = '#ff3d5a'; g.strokeStyle = '#fff'; g.lineWidth = 1.4
    g.beginPath(); g.arc(x, y, 5.2, 0, Math.PI * 2); g.fill(); g.stroke()
    g.fillStyle = '#fff'; g.font = '800 8px system-ui, sans-serif'; g.fillText('!', x, y + 0.6)
  }

  // 눌렀을 때: 가장 가까운 건물/분수 아이콘(5m 안)으로 걸어간다
  cv.addEventListener('pointerup', (e) => {
    const r = cv.getBoundingClientRect()
    const wx = X0 + ((e.clientX - r.left) / r.width) * (X1 - X0)
    const wz = Z0 + ((e.clientY - r.top) / r.height) * (Z1 - Z0)
    let best = null, bd = 6
    for (const b of BUILDINGS) { const d = Math.hypot(wx - b.cx, wz - (b.id === 'plane' ? b.cz + 5 : b.cz)); if (d < bd) { bd = d; best = b.id } }
    const df = Math.hypot(wx - FOUNTAIN.x, wz - FOUNTAIN.z)
    if (df < Math.min(bd, 4)) best = 'fountain'
    if (best) onPick(best)
    e.stopPropagation()
  })
  cv.addEventListener('pointerdown', (e) => e.stopPropagation())
  draw()
  return {
    el: cv,
    update(s) { state = s; draw() },
    setBangs(b) { bangs = b || {}; draw() },
    setGlow(on) { glow = !!on; draw() },
  }
}
