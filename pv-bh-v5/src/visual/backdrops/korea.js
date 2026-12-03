// 한국: 따뜻한 오후의 한옥 마당 — 돌판 마당 + 단청 연꽃 문양, 소나무·단풍·석등·장독대, 멀리 경복궁·남산타워·한옥 마을
import * as THREE from 'three'
import { TAU, rng, vgrad, ell, poly, disc, leaf, wrapDraw, hazeOver, tint, mixc, Batch, pineTree, roundTree, bush, rock, box, polar, FLOOR_Y } from './draw.js?v=35'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xfff1d6, hemiGround: 0x9a7a58, hemiI: 0.5, key: 0xffe0b0, keyI: 1.9, fill: 0xd2e2ff, fillI: 0.65, rim: 0xffc78a, rimI: 0.55, clear: '#bfe0f2' }

const sky = {
  stops: [[0, '#4f9be6'], [0.22, '#7fc0f0'], [0.4, '#c9e6f6'], [0.5, '#fbeccc'], [0.52, '#cfd9a6'], [0.7, '#a9bf84'], [1, '#86a56a']],
  clouds: { n: 9, color: '#ffffff', alpha: 0.85, seed: 11 },
  horizon(g, W, H) {
    // 북한산 같은 연한 능선 두 겹
    const r = rng(5)
    for (const [col, base, amp, a] of [['#a8c7da', 0.5, 0.05, 0.85], ['#8fb59c', 0.5, 0.032, 0.9]]) {
      g.fillStyle = col
      g.globalAlpha = a
      g.beginPath()
      g.moveTo(0, H * base + 2)
      for (let x = 0; x <= W; x += 16) g.lineTo(x, H * (base - amp * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.021 + base * 9) * Math.cos(x * 0.013 + r())))))
      g.lineTo(W, H * base + 2)
      g.closePath()
      g.fill()
    }
    g.globalAlpha = 1
  },
}

// 돌판 마당 타일 (S x S, 이음새 없음)
function floor(g, S) {
  const r = rng(101)
  g.fillStyle = '#b9aa8e'
  g.fillRect(0, 0, S, S)
  const rowH = S / 6
  for (let row = 0; row < 6; row++) {
    const off = (row % 2) * (S / 6)
    for (let k = 0; k < 3; k++) {
      const x = off + k * (S / 3)
      const t = 0.5 + r() * 0.5
      const col = mixc('#c9bb9f', '#a89a80', 1 - t)
      for (const ox of [0, -S]) {
        g.fillStyle = col
        g.fillRect(x + ox + 2, row * rowH + 2, S / 3 - 4, rowH - 4)
        g.fillStyle = 'rgba(255,255,255,0.12)' // 윗면 하이라이트
        g.fillRect(x + ox + 2, row * rowH + 2, S / 3 - 4, 5)
      }
    }
  }
  // 이끼·잔 돌 얼룩
  for (let i = 0; i < 420; i++) {
    const x = r() * S
    const y = r() * S
    g.fillStyle = r() > 0.8 ? 'rgba(110,140,80,0.2)' : `rgba(90,76,56,${0.05 + r() * 0.1})`
    g.fillRect(x, y, 2 + r() * 4, 2 + r() * 3)
  }
  // 한가운데 단청 연꽃 문양 (기계 둘레에 고리로 보인다)
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.365
  g.fillStyle = 'rgba(70,52,40,0.35)'
  g.beginPath()
  g.arc(cx, cy, R + 14, 0, TAU)
  g.fill()
  for (const [rad, col] of [[R + 10, '#7a2a22'], [R, '#c73c31'], [R - 12, '#f1c64a'], [R - 20, '#2b5aa8'], [R - 30, '#d8c9aa']]) disc(g, cx, cy, rad, col)
  // 안쪽 마당(연한 돌)
  g.fillStyle = '#cdbfa3'
  g.beginPath()
  g.arc(cx, cy, R - 30, 0, TAU)
  g.fill()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    leaf(g, cx + Math.cos(a) * (R + 30), cy + Math.sin(a) * (R + 30), 16, a + Math.PI / 2, i % 2 ? '#2f9e8f' : '#e8a93a') // 바깥 연잎
    leaf(g, cx + Math.cos(a) * (R - 54), cy + Math.sin(a) * (R - 54), 12, a - Math.PI / 2, i % 2 ? '#e2463c' : '#2b4fa8') // 안쪽 연잎
  }
  // 흩날린 단풍잎
  const cols = ['#d9482c', '#e8802a', '#f0b232', '#b6371f']
  for (let i = 0; i < 46; i++) {
    const x = r() * S
    const y = r() * S
    const d = Math.hypot(x - cx, y - cy)
    if (d < R + 40 && d > R - 60) continue
    wrapDraw(S, x, y, 14, (ox, oy) => leaf(g, x + ox, y + oy, 7 + r() * 5, r() * TAU, cols[i % 4]))
  }
}

// ---------- 스프라이트 ----------
function hanokRow(g, w, h, haze) {
  // 한옥 지붕 세 채가 이어진 마을
  const house = (x, base, hw, hh, roofC, wallC) => {
    g.fillStyle = '#7c6a58'
    g.fillRect(x - hw * 0.5, base - hh * 0.1, hw, hh * 0.1)
    g.fillStyle = wallC
    g.fillRect(x - hw * 0.42, base - hh * 0.62, hw * 0.84, hh * 0.52)
    g.fillStyle = '#f5ecd2'
    for (let i = 0; i < 3; i++) g.fillRect(x - hw * 0.34 + i * hw * 0.24, base - hh * 0.55, hw * 0.18, hh * 0.38)
    g.fillStyle = '#a2422f'
    for (let i = 0; i < 4; i++) g.fillRect(x - hw * 0.42 + i * hw * 0.28, base - hh * 0.62, hw * 0.04, hh * 0.52)
    poly(g, [[x - hw * 0.66, base - hh * 0.5], [x - hw * 0.4, base - hh * 0.7], [x - hw * 0.3, base - hh * 1.0], [x + hw * 0.3, base - hh * 1.0], [x + hw * 0.4, base - hh * 0.7], [x + hw * 0.66, base - hh * 0.5], [x + hw * 0.5, base - hh * 0.6], [x - hw * 0.5, base - hh * 0.6]], roofC)
    g.fillStyle = tint(roofC, -0.35)
    g.fillRect(x - hw * 0.3, base - hh * 1.04, hw * 0.6, hh * 0.05)
  }
  house(w * 0.2, h, w * 0.3, h * 0.7, '#4d5666', '#e9d3a8')
  house(w * 0.55, h, w * 0.34, h * 0.85, '#434c5c', '#ecd9b0')
  house(w * 0.86, h, w * 0.26, h * 0.62, '#505a6a', '#e5cd9e')
  hazeOver(g, w, h, haze, 0.12)
}
function palace(g, w, h) {
  // 경복궁 근정전풍: 월대 + 붉은 기둥 + 2층 기와지붕
  const cx = w / 2
  g.fillStyle = '#b9b2a2'
  g.fillRect(cx - w * 0.46, h * 0.86, w * 0.92, h * 0.14)
  g.fillStyle = '#a49d8d'
  g.fillRect(cx - w * 0.4, h * 0.8, w * 0.8, h * 0.07)
  g.fillStyle = '#c0b9a8'
  g.fillRect(cx - w * 0.36, h * 0.74, w * 0.72, h * 0.07)
  // 아래층
  g.fillStyle = '#9b2f27'
  g.fillRect(cx - w * 0.3, h * 0.55, w * 0.6, h * 0.19)
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#d9b25a' : '#2b5aa8'
    g.fillRect(cx - w * 0.3 + i * w * 0.0745, h * 0.55, w * 0.012, h * 0.19)
  }
  g.fillStyle = '#d5b873'
  g.fillRect(cx - w * 0.28, h * 0.6, w * 0.56, h * 0.1)
  g.fillStyle = '#8a2a22'
  for (let i = 0; i < 6; i++) g.fillRect(cx - w * 0.26 + i * w * 0.1, h * 0.6, w * 0.02, h * 0.1)
  // 아래 지붕
  poly(g, [[cx - w * 0.47, h * 0.58], [cx - w * 0.3, h * 0.5], [cx - w * 0.22, h * 0.4], [cx + w * 0.22, h * 0.4], [cx + w * 0.3, h * 0.5], [cx + w * 0.47, h * 0.58], [cx + w * 0.36, h * 0.55], [cx - w * 0.36, h * 0.55]], '#3f4756')
  // 위층
  g.fillStyle = '#a63229'
  g.fillRect(cx - w * 0.2, h * 0.27, w * 0.4, h * 0.14)
  g.fillStyle = '#d5b873'
  g.fillRect(cx - w * 0.18, h * 0.3, w * 0.36, h * 0.08)
  poly(g, [[cx - w * 0.34, h * 0.31], [cx - w * 0.2, h * 0.24], [cx - w * 0.14, h * 0.1], [cx + w * 0.14, h * 0.1], [cx + w * 0.2, h * 0.24], [cx + w * 0.34, h * 0.31], [cx + w * 0.24, h * 0.29], [cx - w * 0.24, h * 0.29]], '#363d4b')
  g.fillStyle = '#d9d3c3'
  g.fillRect(cx - w * 0.12, h * 0.085, w * 0.24, h * 0.025) // 용마루
  disc(g, cx - w * 0.14, h * 0.095, w * 0.012, '#e8d9a8')
  disc(g, cx + w * 0.14, h * 0.095, w * 0.012, '#e8d9a8')
}
function namsan(g, w, h) {
  const cx = w / 2
  poly(g, [[cx - w * 0.07, h], [cx - w * 0.03, h * 0.38], [cx + w * 0.03, h * 0.38], [cx + w * 0.07, h]], '#dfe6ee')
  poly(g, [[cx - w * 0.03, h * 0.38], [cx - w * 0.015, h * 0.12], [cx + w * 0.015, h * 0.12], [cx + w * 0.03, h * 0.38]], '#c6d0dc')
  ell(g, cx, h * 0.33, w * 0.22, h * 0.032, '#f4f6f9')
  ell(g, cx, h * 0.36, w * 0.17, h * 0.03, '#aab6c6')
  g.fillStyle = '#b5c0cf'
  g.fillRect(cx - w * 0.008, 0, w * 0.016, h * 0.14)
  for (let i = 0; i < 6; i++) disc(g, cx - w * 0.15 + i * w * 0.06, h * 0.335, 3, '#ffe9a6')
  hazeOver(g, w, h, '#d6e6f2', 0.28)
}
function pineSprite(g, w, h) {
  g.fillStyle = '#6b4a34'
  g.beginPath()
  g.moveTo(w * 0.46, h)
  g.quadraticCurveTo(w * 0.4, h * 0.6, w * 0.5, h * 0.3)
  g.lineTo(w * 0.56, h * 0.3)
  g.quadraticCurveTo(w * 0.52, h * 0.6, w * 0.58, h)
  g.fill()
  const clump = (x, y, rx, ry) => {
    ell(g, x, y, rx, ry, '#2f6f3f')
    ell(g, x - rx * 0.1, y - ry * 0.25, rx * 0.8, ry * 0.6, '#3f8a4c')
  }
  clump(w * 0.5, h * 0.2, w * 0.3, h * 0.1)
  clump(w * 0.28, h * 0.42, w * 0.24, h * 0.08)
  clump(w * 0.74, h * 0.5, w * 0.22, h * 0.075)
  clump(w * 0.42, h * 0.62, w * 0.2, h * 0.065)
}
function mapleSprite(g, w, h) {
  g.fillStyle = '#6a4a38'
  g.fillRect(w * 0.47, h * 0.5, w * 0.06, h * 0.5)
  const r = rng(9)
  for (let i = 0; i < 18; i++) disc(g, w * (0.2 + r() * 0.6), h * (0.12 + r() * 0.42), w * (0.11 + r() * 0.08), ['#d9482c', '#ea7a2a', '#f2b234', '#c13a22'][i % 4])
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(77)
  // ----- 원경 (반지름 44~50) -----
  const pal = A.sprite(480, 300, (g, w, h) => palace(g, w, h))
  const nam = A.sprite(150, 300, (g, w, h) => namsan(g, w, h))
  A.put(pal, -4, 46, 22)
  A.put(nam, -30, 50, 24)
  A.put(nam, 104, 50, 20, { flip: true })
  A.put(pal, 150, 48, 18, { flip: true })
  A.put(pal, 218, 48, 18)
  // ----- 중경 -----
  if (!low) {
    const row = A.sprite(420, 190, (g, w, h) => hanokRow(g, w, h, '#e8d8b8'))
    const pine = A.sprite(170, 240, pineSprite)
    const maple = A.sprite(170, 220, mapleSprite)
    for (const d of [-60, -24, 14, 52, 92, 130, 170, 205, 245, 290, 325]) A.put(row, d, 31 + (d % 3) * 2, 8.2)
    for (const d of [-40, -12, 20, 70, 115, 160, 235, 270, 310]) A.put(d % 2 ? pine : maple, d + 7, 24 + (Math.abs(d) % 4), 9.5)
  }
  // ----- 가까운 3D 소품 (반지름 8~15) -----
  const wallC = '#c8b99a'
  const capC = '#3f4756'
  for (const [x, z, w, d, ry] of [[0, -9.5, 20, 0.5, 0], [-10, 0, 20, 0.5, Math.PI / 2], [10, 0, 20, 0.5, Math.PI / 2]]) {
    box(B, x, 0, z, w, 1.1, d, wallC, ry)
    box(B, x, 1.1, z, w + 0.5, 0.18, d + 0.5, capC, ry)
  }
  for (let i = 0; i < 8; i++) {
    const a = -150 + i * 43
    const [x, z] = polar(a, 12.5 + (i % 3))
    pineTree(B, x, z, 5.6 + r() * 1.6, '#2f7a45')
  }
  for (let i = 0; i < 5; i++) {
    const [x, z] = polar(-120 + i * 62, 10.6 + r() * 1.5)
    roundTree(B, x, z, 3.3 + r(), ['#d9482c', '#e8802a', '#f0b232'][i % 3], '#6a4a38', '#c13a22')
  }
  // 석등 (뒤쪽 두 곳 + 앞쪽 낮게)
  for (const [x, z] of [[-6.2, -7.4], [6.2, -7.4], [-8.2, 6.2], [8.2, 6.2]]) {
    box(B, x, 0, z, 0.6, 0.18, 0.6, '#9a9a96')
    B.add(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 6), '#a9a9a4', { x, y: Y0 + 0.58, z })
    box(B, x, 0.95, z, 0.5, 0.4, 0.5, '#bdbdb6')
    box(B, x, 1.0, z, 0.52, 0.2, 0.2, '#ffdc8a')
    B.add(new THREE.ConeGeometry(0.5, 0.34, 4), '#8d8d88', { x, y: Y0 + 1.5, z, ry: Math.PI / 4 })
  }
  // 장독대
  for (let i = 0; i < 7; i++) {
    const x = 7.4 + (i % 4) * 0.7
    const z = -6.6 + Math.floor(i / 4) * 0.7
    B.add(new THREE.SphereGeometry(0.34 + (i % 2) * 0.08, 8, 6), i % 3 ? '#8a5a3c' : '#6f4630', { x, y: Y0 + 0.36, z, sy: 1.1 })
    B.add(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 8), '#4a3022', { x, y: Y0 + 0.76, z })
  }
  bush(B, -7.4, -6.4, 0.5, '#4b8a4f')
  bush(B, -8.2, -5.8, 0.4, '#5a9a5a')
  rock(B, 9.8, 4.5, 0.5)
  rock(B, -10, 3.5, 0.45)
}

export default { id: 'korea', mood, sky, floor, scene }
