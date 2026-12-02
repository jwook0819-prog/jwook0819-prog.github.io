// 뉴질랜드: 바람 부는 초록 언덕 — 에메랄드 풀밭에 바람결 줄무늬 바닥, 멀리 들쭉날쭉한 지어낸 설산과 호수, 양 떼가 있는 초록 구릉과 나무 울타리,
// 키 큰 나무고사리(잎은 펼친 모양만), 풍향 자루·바람개비·나무 울타리·풀밭 위 양, 바람에 날리는 나뭇잎
// (그리지 않는 것: 원뿔 모양 단독 화산·지열 증기·간헐천·호비튼풍 둥근 문·스카이타워·마오리 조각/문양·말린 고사리 새순 소용돌이·은고사리 로고·지진/갈라진 땅)
import * as THREE from 'three'
import { TAU, rng, poly, disc, ell, hazeOver, wrapDraw, bush, box, polar, FLOOR_Y, canvasTex, makeCanvas, flowerPatch } from './draw.js?v=20'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xd8f1f4, hemiGround: 0x7fae72, hemiI: 0.55, key: 0xfff4de, keyI: 1.95, fill: 0xc4e8f0, fillI: 0.7, rim: 0xcff5e6, rimI: 0.5, clear: '#b8e6f0' }

// 지어낸 설산 능선: 봉우리마다 높이가 다른 들쭉날쭉한 산(원뿔 하나가 아니라 여러 봉우리), 흰 눈 모자
const PEAKS = [[0.02, 0.1], [0.09, 0.22], [0.15, 0.14], [0.22, 0.3], [0.29, 0.18], [0.36, 0.26], [0.43, 0.12], [0.5, 0.2], [0.57, 0.34], [0.64, 0.19], [0.71, 0.27], [0.78, 0.13], [0.85, 0.24], [0.92, 0.16], [0.99, 0.1]]

const sky = {
  // 하늘색 → 수평선(연한 박하) → 먼 초록 들판
  stops: [[0, '#4fb0e8'], [0.22, '#86cff0'], [0.4, '#c6ecf6'], [0.5, '#e4f7f4'], [0.515, '#7cc9b0'], [0.6, '#5fb673'], [0.8, '#79c47c'], [1, '#5aa862']],
  clouds: { n: 8, color: '#ffffff', alpha: 0.88, seed: 91 },
  horizon(g, W, H) {
    const y0 = H * 0.5
    // 호수(수평선 바로 위 얇은 띠)와 설산 능선
    g.fillStyle = '#7fd2d6'
    g.fillRect(0, y0 - 5, W, 5)
    for (const layer of [0, 1]) {
      const pts = [[0, y0 - 4]]
      PEAKS.forEach(([fx, fh], i) => {
        const h = H * fh * (layer ? 0.72 : 1)
        const x = W * (fx + (layer ? 0.03 : 0))
        pts.push([x - W * 0.02, y0 - h * 0.62], [x, y0 - h], [x + W * 0.02, y0 - h * 0.6 - (i % 2) * 3])
      })
      pts.push([W, y0 - 4])
      poly(g, pts, layer ? '#a9c4d8' : '#7e9bb8')
      // 눈 모자: 봉우리 끝에서 아래로 내려오는 삐죽한 흰 조각
      PEAKS.forEach(([fx, fh], i) => {
        const h = H * fh * (layer ? 0.72 : 1)
        const x = W * (fx + (layer ? 0.03 : 0))
        poly(g, [[x, y0 - h], [x - W * 0.012, y0 - h * 0.72], [x - W * 0.004, y0 - h * 0.78], [x + W * 0.002, y0 - h * 0.7], [x + W * 0.013, y0 - h * 0.74]], layer ? '#eef6fa' : '#ffffff')
        void i
      })
    }
    // 호수 반사 띠
    g.fillStyle = 'rgba(255,255,255,0.35)'
    for (let i = 0; i < 9; i++) g.fillRect(W * (0.05 + i * 0.11), y0 - 3, W * 0.05, 1.5)
    // 햇빛 번짐
    const gr = g.createRadialGradient(W * 0.28, H * 0.18, 0, W * 0.28, H * 0.18, W * 0.14)
    gr.addColorStop(0, 'rgba(255,252,214,0.9)')
    gr.addColorStop(1, 'rgba(255,248,200,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H * 0.45)
  },
}

function floor(g, S) {
  const r = rng(717)
  // 풀밭 바탕
  const bg = g.createLinearGradient(0, 0, S, S)
  bg.addColorStop(0, '#8fd68a')
  bg.addColorStop(1, '#7cc87e')
  g.fillStyle = bg
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(220,255,200,0.2)' : 'rgba(40,110,60,0.14)'
    g.fillRect(r() * S, r() * S, 2, 4)
  }
  // 바람결: 완만한 사인 곡선 띠(정수 주기라 이음새 없음), 밝은 풀색과 흰 바람 선
  const rows = 8
  const rh = S / rows
  const wy = (i, x) => i * rh + 16 * Math.sin((x / S) * TAU * 2 + i * 0.7)
  for (let i = 0; i < rows; i += 2) {
    for (const dy of [0, S]) {
      g.save()
      g.translate(0, dy - S)
      g.beginPath()
      for (let x = 0; x <= S; x += 8) (x ? g.lineTo(x, wy(i, x)) : g.moveTo(x, wy(i, x)))
      for (let x = S; x >= 0; x -= 8) g.lineTo(x, wy(i, x) + rh * 0.9)
      g.closePath()
      g.fillStyle = 'rgba(190,240,170,0.3)'
      g.fill()
      g.lineWidth = 3
      g.strokeStyle = 'rgba(255,255,255,0.45)'
      g.stroke()
      g.restore()
    }
  }
  // 가운데 큰 바람개비 무늬 (날개 6장, 소용돌이 아님)
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.3
  disc(g, cx, cy, R + 12, 'rgba(30,100,70,0.2)')
  const cols = ['#ffffff', '#ffe6a8', '#7fe0d0', '#ffd0dc', '#bfe8ff', '#fff0c0']
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    const p = (k, rad) => [cx + Math.cos(a + k) * rad, cy + Math.sin(a + k) * rad]
    g.save()
    poly(g, [[cx, cy], p(-0.02, R), p(0.55, R * 0.85)], cols[i])
    g.strokeStyle = '#0f8f80'
    g.lineWidth = 3
    g.lineJoin = 'round'
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(...p(-0.02, R)); g.lineTo(...p(0.55, R * 0.85)); g.closePath(); g.stroke()
    g.restore()
  }
  disc(g, cx, cy, R * 0.12, '#14b8a6')
  disc(g, cx, cy, R * 0.05, '#ffffff')
  // 클로버 꽃·민들레·작은 양털 조각
  for (let i = 0; i < 70; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 14) continue
    wrapDraw(S, x, y, 8, (ox, oy) => {
      disc(g, x + ox, y + oy, 3.4, i % 3 ? '#ffffff' : '#ffe27a')
      disc(g, x + ox, y + oy, 1.4, '#f4b43a')
    })
  }
  for (let i = 0; i < 16; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 30) continue
    wrapDraw(S, x, y, 20, (ox, oy) => {
      ell(g, x + ox, y + oy, 14, 8, 'rgba(255,255,255,0.55)', r() * TAU)
      ell(g, x + ox + 3, y + oy - 2, 8, 5, 'rgba(255,255,255,0.5)', r() * TAU)
    })
  }
}

// ---- 원경·중경 그림 ----
// 초록 구릉 + 나무 울타리 줄 + 언덕 위 양 떼 점들
function greenHills(g, w, h) {
  const grad = g.createLinearGradient(0, h * 0.3, 0, h)
  grad.addColorStop(0, '#6fc47a')
  grad.addColorStop(1, '#3f9a5c')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(0, h)
  g.lineTo(0, h * 0.62)
  g.quadraticCurveTo(w * 0.1, h * 0.36, w * 0.24, h * 0.44)
  g.quadraticCurveTo(w * 0.36, h * 0.52, w * 0.46, h * 0.6)
  g.quadraticCurveTo(w * 0.56, h * 0.32, w * 0.72, h * 0.4)
  g.quadraticCurveTo(w * 0.88, h * 0.48, w, h * 0.58)
  g.lineTo(w, h)
  g.closePath()
  g.fill()
  // 겹친 앞 언덕
  g.fillStyle = '#58b36c'
  g.beginPath()
  g.moveTo(0, h)
  g.lineTo(0, h * 0.84)
  g.quadraticCurveTo(w * 0.3, h * 0.6, w * 0.6, h * 0.82)
  g.quadraticCurveTo(w * 0.8, h * 0.7, w, h * 0.8)
  g.lineTo(w, h)
  g.fill()
  // 나무 울타리 (언덕 곡선을 따라 가는 선 + 기둥)
  g.strokeStyle = '#8a6a48'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(w * 0.04, h * 0.7)
  g.quadraticCurveTo(w * 0.3, h * 0.5, w * 0.62, h * 0.72)
  g.stroke()
  for (let i = 0; i <= 9; i++) {
    const t = i / 9
    const x = (1 - t) * (1 - t) * w * 0.04 + 2 * (1 - t) * t * w * 0.3 + t * t * w * 0.62
    const y = (1 - t) * (1 - t) * h * 0.7 + 2 * (1 - t) * t * h * 0.5 + t * t * h * 0.72
    g.fillStyle = '#8a6a48'
    g.fillRect(x - 1.5, y - 2, 3, 14)
  }
  // 양 떼: 흰 점 뭉치(몸 타원 + 작은 베이지 머리)
  const r = rng(5)
  for (let i = 0; i < 16; i++) {
    const x = w * (0.08 + r() * 0.84)
    const y = h * (0.62 + r() * 0.3)
    ell(g, x, y, 6, 4.4, '#fbf7ec')
    ell(g, x + 5, y - 0.5, 2.2, 2.4, '#d8b896')
  }
  hazeOver(g, w, h, '#e8fbf4', 0.18)
}
// 나무고사리: 거칠한 줄기 + 사방으로 펼쳐진 긴 잎(펼친 모양만, 말린 새순 없음)
function fernTree(g, w, h) {
  const r = rng(23)
  g.strokeStyle = '#6a5240'
  g.lineCap = 'round'
  g.lineWidth = w * 0.09
  g.beginPath()
  g.moveTo(w * 0.5, h)
  g.quadraticCurveTo(w * 0.52, h * 0.6, w * 0.5, h * 0.36)
  g.stroke()
  g.strokeStyle = 'rgba(40,28,20,0.4)'
  g.lineWidth = 2
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w * 0.47, h * (0.92 - i * 0.06)); g.lineTo(w * 0.53, h * (0.9 - i * 0.06)); g.stroke() }
  const cx = w * 0.5
  const cy = h * 0.36
  const n = 11
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.95 + (i / (n - 1)) * Math.PI * 0.9 + (r() - 0.5) * 0.1
    const len = w * (0.34 + r() * 0.1)
    const ex = cx + Math.cos(a) * len
    const ey = cy + Math.sin(a) * len * 0.55 + len * 0.28 // 끝이 처진 잎
    const mx = cx + Math.cos(a) * len * 0.55
    const my = cy + Math.sin(a) * len * 0.62 - len * 0.05
    g.strokeStyle = i % 2 ? '#3f9a58' : '#52ad66'
    g.lineWidth = 4
    g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(mx, my, ex, ey); g.stroke()
    // 작은 잎살: 줄기 양옆으로 짧은 선
    g.lineWidth = 2
    for (let k = 1; k <= 7; k++) {
      const u = k / 8
      const px = (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * mx + u * u * ex
      const py = (1 - u) * (1 - u) * cy + 2 * (1 - u) * u * my + u * u * ey
      const s = 9 * (1 - u * 0.6)
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - s * 0.5, py + s); g.moveTo(px, py); g.lineTo(px + s * 0.5, py + s); g.stroke()
    }
  }
  hazeOver(g, w, h, '#eefcf6', 0.12)
}
// 양 떼 한 줄 (초원의 작은 양 실루엣, 얼굴은 베이지)
function sheepRow(g, w, h) {
  const r = rng(61)
  const n = 9
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n) + (r() - 0.5) * 8
    const s = 0.8 + r() * 0.4
    g.fillStyle = '#6fb86f'
    g.fillRect(x - 16 * s, h * 0.82, 32 * s, h * 0.18)
    ell(g, x, h * 0.58, 17 * s, 13 * s, '#fbf7ec')
    ell(g, x - 8 * s, h * 0.5, 8 * s, 7 * s, '#f1ead8')
    ell(g, x + 8 * s, h * 0.52, 8 * s, 7 * s, '#f1ead8')
    ell(g, x + 15 * s, h * 0.56, 5.5 * s, 6.5 * s, '#dcbc9c')
    g.fillStyle = '#8a7260'
    g.fillRect(x - 9 * s, h * 0.7, 3 * s, h * 0.22)
    g.fillRect(x + 6 * s, h * 0.7, 3 * s, h * 0.22)
  }
  hazeOver(g, w, h, '#eefcf6', 0.1)
}
// 양치기 풀 덤불 (노란 꽃이 섞인 풀 뭉치)
function tussock(g, w, h) {
  const r = rng(13)
  ell(g, w * 0.5, h * 0.72, w * 0.44, h * 0.28, '#5aa65c')
  ell(g, w * 0.34, h * 0.64, w * 0.26, h * 0.24, '#6cb86a')
  ell(g, w * 0.66, h * 0.62, w * 0.28, h * 0.26, '#4a9650')
  g.strokeStyle = '#7fcf78'
  g.lineWidth = 2
  for (let i = 0; i < 26; i++) {
    const x = w * (0.1 + r() * 0.8)
    g.beginPath(); g.moveTo(x, h * 0.7); g.quadraticCurveTo(x + (r() - 0.3) * 10, h * 0.4, x + (r() - 0.2) * 22, h * (0.16 + r() * 0.2)); g.stroke()
  }
  for (let i = 0; i < 12; i++) disc(g, w * (0.15 + r() * 0.7), h * (0.5 + r() * 0.3), 2.6, '#ffffff')
}
function leafCanvas() {
  const [c, g] = makeCanvas(32, 32)
  g.fillStyle = '#7fd86a'
  g.strokeStyle = '#2f8a4a'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(4, 26)
  g.quadraticCurveTo(8, 6, 28, 5)
  g.quadraticCurveTo(26, 24, 4, 26)
  g.fill()
  g.stroke()
  g.beginPath()
  g.moveTo(5, 25)
  g.lineTo(22, 10)
  g.stroke()
  return c
}

// ---- 가까운 3D 소품 ----
function fern3d(B, x, z, h, yaw) {
  const segs = 4
  for (let i = 0; i < segs; i++) {
    B.add(new THREE.CylinderGeometry(0.1 - i * 0.008, 0.14 - i * 0.008, h / segs + 0.04, 6), '#6f5842', { x, y: Y0 + (i + 0.5) * (h / segs), z })
  }
  const cols = ['#4aa862', '#3b9654', '#5cb96e']
  const n = 9
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * TAU
    // 사방으로 펼쳐지고 끝이 처진 납작한 잎 (타원체를 눕혀 바깥쪽으로 기울임)
    B.add(new THREE.IcosahedronGeometry(0.55, 0), cols[i % 3], { x: x + Math.cos(a) * 0.75, y: Y0 + h - 0.05 - (i % 2) * 0.12, z: z + Math.sin(a) * 0.75, sx: 1.5, sy: 0.1, sz: 0.34, ry: -a, rz: -0.28 })
  }
}
function windsock(B, x, z, h, yaw) {
  B.add(new THREE.CylinderGeometry(0.04, 0.05, h, 6), '#e8e4dc', { x, y: Y0 + h / 2, z })
  // 풍향 자루: 주황·흰 줄무늬 원뿔 세 마디 (정지 그림, 바람 방향 쪽으로 부푼 모양)
  const cols = ['#ff7a3d', '#ffffff', '#ff7a3d']
  for (let i = 0; i < 3; i++) {
    const d = 0.3 + i * 0.28
    B.add(new THREE.CylinderGeometry(0.2 - i * 0.045, 0.24 - i * 0.045, 0.3, 10, 1, true), cols[i], { x: x + Math.cos(yaw) * d, y: Y0 + h - 0.1 - i * 0.05, z: z + Math.sin(yaw) * d, rz: Math.PI / 2, ry: -yaw })
  }
}
function pinwheel(B, x, z, h, c1, c2) {
  B.add(new THREE.CylinderGeometry(0.035, 0.04, h, 6), '#e8e4dc', { x, y: Y0 + h / 2, z })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU
    B.add(new THREE.BoxGeometry(0.62, 0.34, 0.03), i % 2 ? c2 : c1, { x: x + Math.cos(a) * 0.28, y: Y0 + h + Math.sin(a) * 0.28, z: z + 0.05, rz: a + 0.5 })
  }
  B.add(new THREE.SphereGeometry(0.07, 8, 6), '#ffffff', { x, y: Y0 + h, z: z + 0.08 })
}
function sheep3d(B, x, z, yaw, s = 1) {
  B.add(new THREE.IcosahedronGeometry(0.5 * s, 1), '#fbf7ec', { x, y: Y0 + 0.62 * s, z, sy: 0.86, sx: 1.15 })
  B.add(new THREE.IcosahedronGeometry(0.26 * s, 1), '#dcbc9c', { x: x + Math.cos(yaw) * 0.58 * s, y: Y0 + 0.7 * s, z: z + Math.sin(yaw) * 0.58 * s })
  for (const [dx, dz] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) {
    B.add(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.34 * s, 5), '#7a6858', { x: x + dx * s, y: Y0 + 0.17 * s, z: z + dz * s })
  }
}
function fence(B, deg, radius, len) {
  const [x, z] = polar(deg, radius)
  const a = (deg * Math.PI) / 180
  for (const k of [-0.5, 0.5]) {
    const px = x + Math.cos(a) * len * k
    const pz = z + Math.sin(a) * len * k
    B.add(new THREE.BoxGeometry(0.14, 1.1, 0.14), '#8a6a48', { x: px, y: Y0 + 0.55, z: pz })
  }
  for (const yy of [0.4, 0.8]) B.add(new THREE.BoxGeometry(len, 0.1, 0.08), '#a07e58', { x, y: Y0 + yy, z, ry: -a })
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(77)
  const hl = A.sprite(380, 200, greenHills)
  A.put(hl, -6, 48, 20)
  A.put(hl, 62, 50, 18, { flip: true })
  A.put(hl, 130, 48, 20)
  A.put(hl, 196, 50, 18, { flip: true })
  A.put(hl, 262, 48, 20)
  if (!low) {
    const sh = A.sprite(360, 110, sheepRow)
    const fn = A.sprite(190, 250, fernTree)
    const tu = A.sprite(150, 100, tussock)
    for (const d of [-60, 0, 70, 140, 210, 280, 340]) A.put(sh, d, 33 + (Math.abs(d) % 3) * 2, 5)
    for (const d of [-46, -12, 24, 66, 108, 150, 194, 236, 280, 318]) A.put(fn, d + 4, 22 + (Math.abs(d) % 4), 11)
    for (const d of [-30, 36, 90, 170, 250, 300]) A.put(tu, d, 18 + (Math.abs(d) % 3), 2.6)
  }
  // 나무고사리 (가까이)
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-150 + i * 42 + r() * 10, 12 + (i % 3) * 1.2)
    fern3d(B, x, z, 3.2 + r() * 1.4, r() * TAU)
  }
  // 나무 울타리 (뒤쪽 호 한 줄)
  for (let i = 0; i < 12; i++) fence(B, -80 + i * 14, 14.5, 3.4)
  // 풍향 자루·바람개비·양
  windsock(B, -8.4, -3, 3.2, 0.5)
  windsock(B, 8.6, -1.4, 2.8, 2.6)
  pinwheel(B, 8.2, 6, 2.0, '#35c0c8', '#ffd23f')
  pinwheel(B, -8.2, 5.6, 1.8, '#ff9ad0', '#ffffff')
  pinwheel(B, 6.6, -7.6, 1.6, '#ff7a6a', '#ffffff')
  sheep3d(B, -6.4, 7.4, 0.4, 1)
  sheep3d(B, -5.4, 8.1, 2.2, 0.85)
  sheep3d(B, 7.2, 8.6, 3.4, 0.95)
  // 풀 덤불 + 하얀 꽃
  for (const [x, z] of [[-7.4, -7], [-9.2, -6.2], [9.2, -5], [-9.6, 1], [9.8, 3]]) {
    bush(B, x, z, 0.55, '#4f9e58')
    flowerPatch(B, x, z, 12, ['#ffffff', '#ffe27a', '#ffffff', '#ffd0dc'], r, 0.7)
  }
  // 이끼 낀 둥근 바위
  for (const [x, z, s] of [[-10, -4, 0.7], [10, 2, 0.6], [-9.4, 8, 0.5]]) B.add(new THREE.DodecahedronGeometry(s, 0), '#8a9a88', { x, y: Y0 + s * 0.4, z, sy: 0.6, sx: 1.2 })
  void box
  // 바람에 날리는 나뭇잎 (점 입자 12장이 풍향(+x)으로 흘러가며 위아래로 살랑)
  if (!low) {
    const N = 12
    const pos = new Float32Array(N * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const map = canvasTex(leafCanvas())
    const mat = new THREE.PointsMaterial({ map, size: 0.9, sizeAttenuation: true, transparent: true, depthWrite: false, alphaTest: 0.2, fog: false })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    K.root.add(pts)
    K.own(geo, map, mat)
    K.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const sp = 0.7 + (i % 4) * 0.18
        const u = (t * sp * 0.05 + i / N) % 1
        pos[i * 3] = -18 + u * 36
        pos[i * 3 + 1] = 2.2 + (i % 4) * 1.4 + Math.sin(t * 1.3 + i * 1.7) * 0.5
        pos[i * 3 + 2] = -12 + (i % 5) * 3.2 + Math.cos(t * 0.9 + i) * 0.6
      }
      geo.attributes.position.needsUpdate = true
    })
  }
}

export default { id: 'newzealand', mood, sky, floor, scene }
