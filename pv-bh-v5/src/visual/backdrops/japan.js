// 일본: 벚꽃이 한창인 낮의 정원 — 가레산스이 자갈 물결 + 디딤돌 + 꽃잎, 벚나무·도리이·석등롱, 멀리 후지산·오중탑
import * as THREE from 'three'
import { TAU, rng, vgrad, ell, poly, disc, leaf, wrapDraw, hazeOver, tint, mixc, Batch, roundTree, bush, rock, box, polar, FLOOR_Y, canvasTex, makeCanvas } from './draw.js?v=23'

const Y0 = FLOOR_Y
const PINK = ['#ffb7cf', '#ffcfdf', '#ff9fc0', '#ffd9e6']

const mood = { hemiSky: 0xfff0f6, hemiGround: 0xb08fa0, hemiI: 0.5, key: 0xfff0e6, keyI: 1.9, fill: 0xd8e6ff, fillI: 0.65, rim: 0xffc0d8, rimI: 0.6, clear: '#d4e8f6' }

const sky = {
  stops: [[0, '#68aeea'], [0.24, '#98cbf3'], [0.42, '#e4effb'], [0.5, '#ffe9f0'], [0.52, '#e6dcc8'], [0.75, '#c9d6a9'], [1, '#a8be88']],
  clouds: { n: 8, color: '#fff6f8', alpha: 0.9, seed: 31 },
  horizon(g, W, H) {
    g.fillStyle = '#b7b4dc'
    g.globalAlpha = 0.8
    g.beginPath()
    g.moveTo(0, H * 0.5 + 2)
    for (let x = 0; x <= W; x += 16) g.lineTo(x, H * (0.5 - 0.03 * Math.abs(Math.sin(x * 0.03 + 1) * Math.cos(x * 0.017))))
    g.lineTo(W, H * 0.5 + 2)
    g.fill()
    g.globalAlpha = 1
  },
}

function floor(g, S) {
  const r = rng(202)
  g.fillStyle = '#d3cbb2'
  g.fillRect(0, 0, S, S)
  // 직선 갈퀴 물결 (한 줄마다 정수 주기 사인파라 이음새 없음)
  for (let y = 6; y < S; y += 14) {
    for (const [dy, col, lw] of [[0, '#b5ac92', 3], [4, '#e4ddc7', 2]]) {
      g.strokeStyle = col
      g.lineWidth = lw
      g.beginPath()
      for (let x = 0; x <= S; x += 8) {
        const yy = y + dy + 3.5 * Math.sin((x / S) * TAU * 4 + y * 0.4)
        if (x === 0) g.moveTo(x, yy)
        else g.lineTo(x, yy)
      }
      g.stroke()
    }
  }
  // 한가운데: 동심원 갈퀴 + 이끼 섬
  const cx = S / 2
  const cy = S / 2
  const R2 = S * 0.4
  disc(g, cx, cy, R2, '#d3cbb2')
  for (let rr = S * 0.2; rr < R2; rr += 14) {
    for (const [d, col, lw] of [[0, '#b5ac92', 3], [4, '#e4ddc7', 2]]) {
      g.strokeStyle = col
      g.lineWidth = lw
      g.beginPath()
      g.arc(cx, cy, rr + d, 0, TAU)
      g.stroke()
    }
  }
  disc(g, cx, cy, S * 0.19, '#6f9a58')
  for (let i = 0; i < 160; i++) {
    const a = r() * TAU
    const d = Math.sqrt(r()) * S * 0.18
    disc(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + r() * 6, `rgba(${100 + r() * 50},${150 + r() * 40},${70 + r() * 30},0.5)`)
  }
  // 디딤돌
  const stone = (x, y, rx, ry, rot) =>
    wrapDraw(S, x, y, rx + 8, (ox, oy) => {
      ell(g, x + ox + 4, y + oy + 5, rx, ry, 'rgba(60,50,40,0.35)', rot)
      ell(g, x + ox, y + oy, rx, ry, '#8e8d8a', rot)
      ell(g, x + ox - rx * 0.1, y + oy - ry * 0.15, rx * 0.8, ry * 0.7, '#a7a6a2', rot)
    })
  ;[[60, 120, 34, 24, 0.4], [150, 70, 28, 20, 1.1], [90, 600, 32, 22, 0.2], [650, 560, 36, 26, 0.8], [690, 180, 30, 22, 0.1], [560, 60, 26, 18, 0.5], [40, 380, 28, 20, 1.2], [720, 380, 30, 22, 0.3]].forEach((s) => stone(...s))
  // 이끼 덩이 + 꽃잎
  for (let i = 0; i < 8; i++) {
    const x = r() * S
    const y = r() * S
    wrapDraw(S, x, y, 40, (ox, oy) => {
      for (let k = 0; k < 6; k++) disc(g, x + ox + (r() - 0.5) * 40, y + oy + (r() - 0.5) * 26, 8 + r() * 10, 'rgba(110,150,80,0.55)')
    })
  }
  for (let i = 0; i < 90; i++) {
    const x = r() * S
    const y = r() * S
    wrapDraw(S, x, y, 10, (ox, oy) => leaf(g, x + ox, y + oy, 5 + r() * 3, r() * TAU, PINK[i % 4]))
  }
}

function fuji(g, w, h) {
  const cx = w / 2
  const body = g.createLinearGradient(0, h * 0.2, 0, h)
  body.addColorStop(0, '#7e8fc6')
  body.addColorStop(1, '#a8b6dc')
  g.fillStyle = body
  g.beginPath()
  g.moveTo(0, h)
  g.quadraticCurveTo(w * 0.28, h * 0.92, cx - w * 0.07, h * 0.2)
  g.lineTo(cx + w * 0.07, h * 0.2)
  g.quadraticCurveTo(w * 0.72, h * 0.92, w, h)
  g.closePath()
  g.fill()
  // 눈 덮인 윗부분 (들쭉날쭉한 경계)
  g.fillStyle = '#f6f8ff'
  g.beginPath()
  g.moveTo(cx - w * 0.07, h * 0.2)
  g.lineTo(cx + w * 0.07, h * 0.2)
  g.quadraticCurveTo(cx + w * 0.13, h * 0.42, cx + w * 0.17, h * 0.5)
  const pts = [[0.13, 0.4], [0.1, 0.5], [0.06, 0.4], [0.02, 0.54], [-0.03, 0.42], [-0.07, 0.52], [-0.11, 0.4], [-0.15, 0.48]]
  pts.forEach(([x, y]) => g.lineTo(cx + w * x, h * y))
  g.quadraticCurveTo(cx - w * 0.13, h * 0.4, cx - w * 0.07, h * 0.2)
  g.fill()
  hazeOver(g, w, h, '#e6eefb', 0.2)
}
function pagoda(g, w, h) {
  const cx = w / 2
  g.fillStyle = '#7a5a4a'
  g.fillRect(cx - w * 0.01, 0, w * 0.02, h * 0.1) // 상륜
  for (let i = 0; i < 5; i++) {
    const k = 1 - i * 0.14
    const y = h * (0.1 + i * 0.17)
    const th = h * 0.17
    g.fillStyle = i % 2 ? '#c9402f' : '#d9553a'
    g.fillRect(cx - w * 0.2 * k, y + th * 0.35, w * 0.4 * k, th * 0.65)
    g.fillStyle = '#f2e5c8'
    g.fillRect(cx - w * 0.12 * k, y + th * 0.5, w * 0.24 * k, th * 0.35)
    poly(g, [[cx - w * 0.46 * k, y + th * 0.42], [cx - w * 0.22 * k, y + th * 0.18], [cx, y], [cx + w * 0.22 * k, y + th * 0.18], [cx + w * 0.46 * k, y + th * 0.42], [cx + w * 0.3 * k, y + th * 0.36], [cx - w * 0.3 * k, y + th * 0.36]], '#4c5668')
  }
  g.fillStyle = '#a3977f'
  g.fillRect(cx - w * 0.3, h * 0.96, w * 0.6, h * 0.04)
  hazeOver(g, w, h, '#e9eefa', 0.14)
}
function torii(g, w, h) {
  g.fillStyle = '#d93a2b'
  g.fillRect(w * 0.18, h * 0.3, w * 0.07, h * 0.7)
  g.fillRect(w * 0.75, h * 0.3, w * 0.07, h * 0.7)
  g.fillRect(w * 0.26, h * 0.42, w * 0.48, h * 0.06)
  poly(g, [[w * 0.04, h * 0.2], [w * 0.5, h * 0.27], [w * 0.96, h * 0.2], [w * 0.92, h * 0.32], [w * 0.5, h * 0.34], [w * 0.08, h * 0.32]], '#2a2428')
  g.fillStyle = '#d93a2b'
  g.fillRect(w * 0.1, h * 0.3, w * 0.8, h * 0.05)
  g.fillStyle = '#2a2428'
  g.fillRect(w * 0.17, h * 0.92, w * 0.09, h * 0.08)
  g.fillRect(w * 0.74, h * 0.92, w * 0.09, h * 0.08)
}
function sakura(g, w, h) {
  const r = rng(3)
  g.strokeStyle = '#5e4437'
  g.lineCap = 'round'
  g.lineWidth = w * 0.06
  g.beginPath()
  g.moveTo(w * 0.5, h)
  g.quadraticCurveTo(w * 0.46, h * 0.7, w * 0.5, h * 0.5)
  g.stroke()
  g.lineWidth = w * 0.025
  g.beginPath()
  g.moveTo(w * 0.5, h * 0.62)
  g.lineTo(w * 0.28, h * 0.42)
  g.moveTo(w * 0.5, h * 0.58)
  g.lineTo(w * 0.74, h * 0.36)
  g.stroke()
  for (let i = 0; i < 26; i++) disc(g, w * (0.12 + r() * 0.76), h * (0.1 + r() * 0.5), w * (0.07 + r() * 0.08), PINK[i % 4])
  for (let i = 0; i < 40; i++) disc(g, w * (0.1 + r() * 0.8), h * (0.08 + r() * 0.52), 2 + r() * 2, '#fff3f7')
}
function machiya(g, w, h) {
  // 일본 전통 가옥 지붕선
  const r = rng(8)
  let x = 0
  while (x < w - 40) {
    const bw = 70 + r() * 40
    const bh = h * (0.5 + r() * 0.3)
    g.fillStyle = '#e8d8bc'
    g.fillRect(x + 4, h - bh, bw - 8, bh)
    g.fillStyle = '#6a5a4c'
    for (let k = 0; k < 4; k++) g.fillRect(x + 10 + k * (bw - 20) / 4, h - bh + 8, 2, bh - 14)
    poly(g, [[x - 6, h - bh + 8], [x + bw * 0.5, h - bh - 24], [x + bw + 6, h - bh + 8]], '#4d5668')
    g.fillStyle = '#ffe9b0'
    g.fillRect(x + bw * 0.4, h - bh * 0.5, bw * 0.2, bh * 0.35)
    x += bw
  }
  hazeOver(g, w, h, '#f1e6ea', 0.1)
}
function lanternRow(g, w, h) {
  // 매달린 붉은 등롱 줄
  g.strokeStyle = '#4a3a30'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(0, h * 0.1)
  g.quadraticCurveTo(w / 2, h * 0.35, w, h * 0.1)
  g.stroke()
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7
    const x = w * t
    const y = h * (0.1 + 0.25 * 4 * t * (1 - t) * 0.5) + 6
    ell(g, x, y + 18, 11, 16, '#e8402f')
    g.fillStyle = '#3a2a24'
    g.fillRect(x - 6, y + 1, 12, 4)
    g.fillRect(x - 6, y + 31, 12, 4)
    g.fillStyle = 'rgba(255,230,160,0.7)'
    g.fillRect(x - 1.5, y + 7, 3, 22)
  }
}

function toro(B, x, z, s = 1) {
  const c = '#a8a7a2'
  box(B, x, 0, z, 0.7 * s, 0.14 * s, 0.7 * s, c)
  B.add(new THREE.CylinderGeometry(0.1 * s, 0.13 * s, 1.0 * s, 6), c, { x, y: Y0 + 0.64 * s, z })
  box(B, x, 1.12 * s, z, 0.5 * s, 0.38 * s, 0.5 * s, '#b9b8b2')
  box(B, x, 1.18 * s, z, 0.54 * s, 0.2 * s, 0.2 * s, '#ffd98a')
  B.add(new THREE.ConeGeometry(0.55 * s, 0.4 * s, 4), '#8e8d88', { x, y: Y0 + 1.5 * s + 0.2, z, ry: Math.PI / 4 })
}
function torii3d(B, deg, radius, s = 1) {
  const [x, z] = polar(deg, radius)
  const ry = (-deg * Math.PI) / 180
  const place = (lx, ly, w, h, d, c) => {
    const cx = x + Math.cos(ry) * lx
    const cz = z - Math.sin(ry) * lx
    B.add(new THREE.BoxGeometry(w, h, d), c, { x: cx, y: Y0 + ly, z: cz, ry })
  }
  place(-1.5 * s, 1.6 * s, 0.32 * s, 3.2 * s, 0.32 * s, '#d93a2b')
  place(1.5 * s, 1.6 * s, 0.32 * s, 3.2 * s, 0.32 * s, '#d93a2b')
  place(0, 2.55 * s, 3.6 * s, 0.24 * s, 0.3 * s, '#d93a2b')
  place(0, 3.35 * s, 4.6 * s, 0.3 * s, 0.4 * s, '#2a2428')
  place(0, 3.15 * s, 4.1 * s, 0.2 * s, 0.34 * s, '#d93a2b')
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(88)
  const fj = A.sprite(520, 250, fuji)
  const pg = A.sprite(190, 330, pagoda)
  A.put(fj, 2, 50, 22)
  A.put(pg, -18, 42, 24)
  A.put(fj, 140, 50, 18, { flip: true })
  A.put(pg, 120, 40, 20, { flip: true })
  A.put(fj, 230, 50, 20)
  if (!low) {
    const tor = A.sprite(200, 190, torii)
    const sak = A.sprite(230, 240, sakura)
    const mac = A.sprite(430, 170, machiya)
    const lan = A.sprite(300, 100, lanternRow)
    for (const d of [-55, -22, 18, 58, 100, 150, 195, 245, 290, 322]) A.put(mac, d, 33 + (Math.abs(d) % 3) * 2, 7.2)
    for (const d of [-40, -8, 26, 74, 118, 166, 212, 260, 305]) A.put(sak, d + 5, 23 + (Math.abs(d) % 4), 10)
    A.put(tor, -34, 24, 8)
    A.put(tor, 62, 26, 8)
    A.put(lan, 8, 26, 3.4, { y0: 3.6 })
    A.put(lan, 168, 26, 3.4, { y0: 3.6 })
  }
  // 벚나무 (가까이)
  for (let i = 0; i < 9; i++) {
    const [x, z] = polar(-150 + i * 38 + r() * 12, 12 + (i % 3) * 1.3)
    roundTree(B, x, z, 5.4 + r() * 1.4, PINK[i % 4], '#5e4437', PINK[(i + 1) % 4])
  }
  torii3d(B, -42, 11.5, 0.95)
  torii3d(B, 70, 12.5, 0.9)
  for (const [x, z] of [[-6.2, -7.2], [6.2, -7.2], [-8, 6.4], [8.4, 5.8]]) toro(B, x, z)
  // 이끼 낀 바위와 낮은 관목
  rock(B, 9.4, -3.5, 0.6, '#85857f')
  rock(B, -9.6, -4.4, 0.5, '#8f8f89')
  rock(B, -9.4, 4, 0.45, '#8b8b85')
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-170 + i * 46, 8.4 + r())
    bush(B, x, z, 0.45 + r() * 0.2, i % 2 ? '#5f9a58' : '#e48aa8')
  }
  // 대나무 울타리 (뒤)
  for (let i = 0; i < 14; i++) B.add(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6), '#a9b86a', { x: -6.5 + i * 0.5, y: Y0 + 0.85, z: -9 })
  box(B, 0, 1.0, -9, 7.2, 0.08, 0.1, '#7a8a46')

  // 꽃잎 (점 입자 28개, 낮음에서는 생략)
  if (!low) {
    const N = 28
    const pos = new Float32Array(N * 3)
    const seed = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      seed[i * 3] = r() * TAU
      seed[i * 3 + 1] = 7 + r() * 8
      seed[i * 3 + 2] = r() * 12
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const [pc, pg2] = makeCanvas(32, 32)
    const rg = pg2.createRadialGradient(16, 16, 0, 16, 16, 15)
    rg.addColorStop(0, 'rgba(255,205,225,1)')
    rg.addColorStop(0.6, 'rgba(255,175,208,0.75)')
    rg.addColorStop(1, 'rgba(255,175,208,0)')
    pg2.fillStyle = rg
    pg2.beginPath()
    pg2.ellipse(16, 16, 11, 15, 0.6, 0, TAU)
    pg2.fill()
    const mat = new THREE.PointsMaterial({ map: canvasTex(pc), size: 0.34, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, fog: false })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    K.root.add(pts)
    K.own(geo, mat.map, mat)
    const top = 9
    const span = top - FLOOR_Y
    K.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const a = seed[i * 3] + Math.sin(t * 0.3 + i) * 0.04
        const fall = (seed[i * 3 + 2] + t * (0.35 + (i % 5) * 0.06)) % span
        pos[i * 3] = Math.cos(a) * seed[i * 3 + 1] + Math.sin(t * 0.8 + i * 1.7) * 0.5
        pos[i * 3 + 1] = top - fall
        pos[i * 3 + 2] = Math.sin(a) * seed[i * 3 + 1]
      }
      geo.attributes.position.needsUpdate = true
    })
  }
}

export default { id: 'japan', mood, sky, floor, scene }
