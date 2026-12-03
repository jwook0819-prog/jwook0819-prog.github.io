// 프랑스: 파스텔 석양의 파리 광장 — 보도블록 + 카페 체크 타일 + 별 문양 분수 광장, 가로등·튤립 화단·카페 테라스, 멀리 에펠탑·개선문·오스만 건물
import * as THREE from 'three'
import { TAU, rng, ell, poly, disc, wrapDraw, hazeOver, tint, mixc, roundTree, bush, box, polar, FLOOR_Y, flowerPatch, lampPost } from './draw.js?v=36'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xffe2dc, hemiGround: 0x907a86, hemiI: 0.5, key: 0xffd4aa, keyI: 1.9, fill: 0xc8d4ff, fillI: 0.65, rim: 0xffa8c4, rimI: 0.6, clear: '#f2cdc4' }

const sky = {
  stops: [[0, '#7f9be2'], [0.2, '#a9afe9'], [0.36, '#e9b6d9'], [0.46, '#ffc9a8'], [0.5, '#ffe4ba'], [0.52, '#dcc3ba'], [0.75, '#bba9b2'], [1, '#938899']],
  clouds: { n: 8, color: '#ffd9cc', alpha: 0.85, seed: 41 },
  horizon(g, W, H) {
    // 먼 파리 지붕선
    g.fillStyle = '#c4a8bc'
    g.globalAlpha = 0.8
    g.beginPath()
    g.moveTo(0, H * 0.5 + 2)
    for (let x = 0; x <= W; x += 10) g.lineTo(x, H * (0.5 - 0.012 - 0.01 * (Math.floor(x / 10) % 3)))
    g.lineTo(W, H * 0.5 + 2)
    g.fill()
    g.globalAlpha = 1
  },
}

function floor(g, S) {
  const r = rng(303)
  g.fillStyle = '#b1a79a'
  g.fillRect(0, 0, S, S)
  // 보도블록: 줄마다 폭이 다른 직사각 돌, 어긋나게 (이음새를 위해 줄 폭 합 = S)
  const rowH = 48
  for (let row = 0; row < S / rowH; row++) {
    let x = -r() * 120
    while (x < S) {
      const w = 90 + r() * 90
      const col = mixc('#c6bcae', '#a49a8c', r())
      for (const ox of [0, S]) {
        g.fillStyle = col
        g.fillRect(x + ox + 2, row * rowH + 2, w - 4, rowH - 4)
        g.fillStyle = 'rgba(255,255,255,0.12)'
        g.fillRect(x + ox + 2, row * rowH + 2, w - 4, 4)
      }
      x += w
    }
  }
  // 카페 체크 타일 (왼쪽 위·오른쪽 아래 구석 192 x 192)
  for (const [bx, by] of [[0, 0], [S - 192, S - 192]]) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? '#2f2d33' : '#e6dfd2'
      g.fillRect(bx + i * 48, by + j * 48, 48, 48)
    }
    g.strokeStyle = '#c9a24a'
    g.lineWidth = 5
    g.strokeRect(bx + 2, by + 2, 188, 188)
  }
  // 분수 광장 문양
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.37
  disc(g, cx, cy, R + 14, 'rgba(50,40,44,0.4)')
  disc(g, cx, cy, R + 8, '#6c6a72')
  disc(g, cx, cy, R, '#d8d0c0')
  // 체크 링
  const n = 40
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#2f2d33' : '#ece6d8'
    g.beginPath()
    g.arc(cx, cy, R - 4, (i / n) * TAU, ((i + 1) / n) * TAU)
    g.arc(cx, cy, R - 30, ((i + 1) / n) * TAU, (i / n) * TAU, true)
    g.closePath()
    g.fill()
  }
  disc(g, cx, cy, R - 34, '#8c94ac')
  disc(g, cx, cy, R - 48, '#9aa2ba')
  // 금빛 12각 별
  g.fillStyle = '#e0bd6a'
  g.beginPath()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU
    const rr = i % 2 ? R * 0.34 : R * 0.7
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
  g.strokeStyle = '#a98336'
  g.lineWidth = 3
  g.stroke()
  disc(g, cx, cy, R * 0.18, '#6d7490')
  // 낙엽·꽃잎 몇 점
  for (let i = 0; i < 40; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 20) continue
    wrapDraw(S, x, y, 8, (ox, oy) => ell(g, x + ox, y + oy, 5, 3, ['#d9a35a', '#e8b8c0', '#c98a50'][i % 3], r() * 3))
  }
}

function eiffel(g, w, h) {
  const cx = w / 2
  const iron = '#8a6e66'
  const dark = '#6d5650'
  const leg = (sx) => {
    poly(g, [[cx + sx * w * 0.5, h], [cx + sx * w * 0.38, h * 0.8], [cx + sx * w * 0.2, h * 0.62], [cx + sx * w * 0.09, h * 0.4], [cx + sx * w * 0.045, h * 0.2], [cx + sx * w * 0.012, h * 0.04], [cx + sx * w * 0.0, 0],
      [cx - sx * w * 0.0, 0], [cx + sx * w * 0.075, h * 0.2], [cx + sx * w * 0.14, h * 0.42], [cx + sx * w * 0.28, h * 0.64], [cx + sx * w * 0.38, h * 0.84], [cx + sx * w * 0.36, h]], iron)
  }
  leg(1)
  leg(-1)
  // 아래 아치
  g.fillStyle = 'rgba(0,0,0,0)'
  g.strokeStyle = dark
  g.lineWidth = 6
  g.beginPath()
  g.arc(cx, h * 1.02, w * 0.3, Math.PI * 1.1, Math.PI * 1.9)
  g.stroke()
  // 층 바닥
  for (const [y, k] of [[0.62, 0.26], [0.38, 0.14], [0.16, 0.06]]) {
    g.fillStyle = dark
    g.fillRect(cx - w * k, h * y, w * k * 2, h * 0.026)
  }
  // 격자
  g.strokeStyle = 'rgba(255,230,215,0.5)'
  g.lineWidth = 1.5
  for (let i = 0; i < 16; i++) {
    const y = h * (0.04 + i * 0.056)
    const half = w * (0.012 + Math.pow(i / 16, 1.8) * 0.4)
    g.beginPath()
    g.moveTo(cx - half, y)
    g.lineTo(cx + half, y + h * 0.056)
    g.moveTo(cx + half, y)
    g.lineTo(cx - half, y + h * 0.056)
    g.stroke()
  }
  disc(g, cx, 2, 3, '#fff3b0')
  hazeOver(g, w, h, '#f6d4d0', 0.18)
}
function arc(g, w, h) {
  const stone = '#e4d6bc'
  g.fillStyle = stone
  g.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.88)
  g.fillStyle = '#cdbf9f'
  g.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.08)
  g.fillRect(w * 0.1, h * 0.26, w * 0.8, h * 0.03)
  g.fillStyle = '#b6a888'
  g.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.02)
  g.fillStyle = '#8a7e66'
  g.beginPath()
  g.moveTo(w * 0.32, h)
  g.lineTo(w * 0.32, h * 0.55)
  g.arc(w * 0.5, h * 0.55, w * 0.18, Math.PI, 0)
  g.lineTo(w * 0.68, h)
  g.closePath()
  g.fill()
  g.fillStyle = '#d6c8aa'
  for (let i = 0; i < 6; i++) g.fillRect(w * 0.14 + i * w * 0.025, h * 0.34, w * 0.015, h * 0.14)
  for (let i = 0; i < 6; i++) g.fillRect(w * 0.74 + i * w * 0.025, h * 0.34, w * 0.015, h * 0.14)
  hazeOver(g, w, h, '#f6d9cf', 0.2)
}
function haussmann(g, w, h) {
  const r = rng(12)
  const walls = ['#eadbc0', '#e3d3b8', '#f0e2c8', '#dfcdb0']
  let x = 0
  let k = 0
  while (x < w - 30) {
    const bw = 90 + r() * 50
    const bh = h * (0.62 + r() * 0.18)
    g.fillStyle = walls[k++ % 4]
    g.fillRect(x, h - bh, bw, bh)
    // 맨사르드 지붕 (청회색 아연) + 굴뚝
    poly(g, [[x - 3, h - bh], [x + bw * 0.12, h - bh - 30], [x + bw * 0.88, h - bh - 30], [x + bw + 3, h - bh]], '#6f7d96')
    g.fillStyle = '#5b6880'
    g.fillRect(x + bw * 0.12, h - bh - 32, bw * 0.76, 4)
    g.fillStyle = '#b2603f'
    g.fillRect(x + bw * 0.2, h - bh - 46, 9, 20)
    g.fillRect(x + bw * 0.7, h - bh - 44, 9, 18)
    // 창문 + 발코니
    for (let fy = h - bh + 12; fy < h - 22; fy += 34) {
      for (let wx = x + 12; wx < x + bw - 16; wx += 26) {
        g.fillStyle = '#7d88a8'
        g.fillRect(wx, fy, 13, 22)
        g.fillStyle = 'rgba(255,230,180,0.5)'
        g.fillRect(wx + 1, fy + 1, 11, 7)
      }
      g.fillStyle = '#4a4a56'
      g.fillRect(x + 6, fy + 22, bw - 12, 3)
    }
    x += bw
  }
  // 아래 카페 어닝
  for (let i = 0; i < w / 18; i++) {
    g.fillStyle = i % 2 ? '#f4efe6' : '#d6403a'
    g.fillRect(i * 18, h - 18, 18, 18)
  }
  hazeOver(g, w, h, '#f4d8d0', 0.12)
}
function plane(g, w, h) {
  // 다듬은 가로수 (네모난 수관)
  g.fillStyle = '#7b6552'
  g.fillRect(w * 0.47, h * 0.45, w * 0.06, h * 0.55)
  const r = rng(6)
  for (let i = 0; i < 20; i++) disc(g, w * (0.2 + r() * 0.6), h * (0.1 + r() * 0.36), w * (0.09 + r() * 0.07), ['#8cb06a', '#9cc078', '#7ea35e'][i % 3])
}
function cafe(g, w, h) {
  // 카페 테라스: 줄무늬 파라솔 + 작은 원탁
  for (const [cx, col] of [[w * 0.25, '#d6403a'], [w * 0.7, '#3a5ec0']]) {
    g.fillStyle = '#5a4a40'
    g.fillRect(cx - 2, h * 0.3, 4, h * 0.7)
    poly(g, [[cx - w * 0.2, h * 0.38], [cx, h * 0.08], [cx + w * 0.2, h * 0.38]], col)
    for (let i = -2; i <= 2; i += 2) poly(g, [[cx + i * w * 0.045 - 5, h * 0.38], [cx, h * 0.08], [cx + i * w * 0.045 + 5, h * 0.38]], '#f6efe4')
    ell(g, cx, h * 0.92, w * 0.12, h * 0.05, '#3a3238')
  }
}
function tulips(g, w, h) {
  const r = rng(2)
  g.fillStyle = '#5e8a46'
  g.fillRect(0, h * 0.7, w, h * 0.3)
  for (let i = 0; i < 40; i++) {
    const x = r() * w
    const y = h * (0.35 + r() * 0.4)
    g.strokeStyle = '#4b7a3a'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(x, h * 0.9)
    g.lineTo(x, y)
    g.stroke()
    ell(g, x, y, 5, 8, ['#e8405a', '#ffd04a', '#f08cc0', '#ffffff'][i % 4])
  }
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(66)
  const ei = A.sprite(280, 400, eiffel)
  const ar = A.sprite(280, 220, arc)
  A.put(ei, -4, 48, 34)
  A.put(ar, -40, 44, 15)
  A.put(ei, 128, 50, 26)
  A.put(ar, 168, 44, 15, { flip: true })
  A.put(ei, 232, 50, 28, { flip: true })
  if (!low) {
    const hau = A.sprite(430, 230, haussmann)
    const pl = A.sprite(160, 200, plane)
    const cf = A.sprite(220, 140, cafe)
    for (const d of [-62, -26, 14, 50, 90, 135, 180, 220, 262, 300, 335]) A.put(hau, d, 32 + (Math.abs(d) % 3) * 2, 8.8)
    for (const d of [-44, -10, 30, 70, 112, 158, 205, 250, 292]) A.put(pl, d + 6, 23 + (Math.abs(d) % 4), 7.4)
    A.put(cf, 28, 20, 4)
    A.put(cf, -34, 20, 4)
    const tu = A.sprite(200, 90, tulips)
    for (const d of [-20, 40, 100, 200, 260]) A.put(tu, d, 17, 2.6)
  }
  // 가로등 (오스만풍 짙은 녹색)
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-157 + i * 45, 9.4)
    lampPost(B, x, z, 3.3, '#2d4a40', '#ffe7a8')
  }
  // 가로수 (둥글게 다듬은 나무)
  for (let i = 0; i < 9; i++) {
    const [x, z] = polar(-150 + i * 38 + r() * 10, 13 + (i % 3))
    roundTree(B, x, z, 5.2 + r(), ['#9bc276', '#88b068', '#a9cc84'][i % 3], '#6e5a4a')
  }
  // 튤립 화단 (네 모서리 바깥)
  for (const [x, z] of [[-7.4, -6.4], [7.4, -6.4], [-8.6, 5.2], [8.6, 5.2]]) {
    box(B, x, 0, z, 2.4, 0.3, 1.1, '#bdb2a2')
    bush(B, x, z, 0.5, '#6fa04e')
    flowerPatch(B, x, z, 16, ['#e8405a', '#ffd04a', '#f08cc0', '#fff4f0'], r, 0.9)
  }
  // 분수 (뒤쪽 멀리)
  B.add(new THREE.CylinderGeometry(2.0, 2.2, 0.5, 14), '#cfc7b8', { x: 0, y: Y0 + 0.25, z: -11.5 })
  B.add(new THREE.CylinderGeometry(1.6, 1.6, 0.18, 14), '#8fc4e0', { x: 0, y: Y0 + 0.46, z: -11.5 })
  B.add(new THREE.CylinderGeometry(0.16, 0.24, 1.4, 8), '#cfc7b8', { x: 0, y: Y0 + 1.1, z: -11.5 })
  B.add(new THREE.CylinderGeometry(0.7, 0.3, 0.2, 10), '#cfc7b8', { x: 0, y: Y0 + 1.7, z: -11.5 })
  B.add(new THREE.SphereGeometry(0.12, 6, 5), '#bfe4f6', { x: 0, y: Y0 + 2.1, z: -11.5 })
  // 카페 테이블 + 의자
  for (const [x, z, c] of [[9.6, 0.8, '#d6403a'], [9.8, -2.2, '#3a5ec0'], [-9.6, 1.4, '#3a5ec0'], [-9.8, -1.8, '#d6403a']]) {
    B.add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 10), '#f1ebe0', { x, y: Y0 + 0.75, z })
    B.add(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), '#3a3238', { x, y: Y0 + 0.37, z })
    B.add(new THREE.ConeGeometry(1.0, 0.5, 8), c, { x, y: Y0 + 2.15, z })
    B.add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), '#5a4a40', { x, y: Y0 + 1.3, z })
    box(B, x + 0.65, 0.2, z, 0.35, 0.05, 0.35, '#3a3238')
    box(B, x - 0.65, 0.2, z, 0.35, 0.05, 0.35, '#3a3238')
  }
}

export default { id: 'france', mood, sky, floor, scene }
