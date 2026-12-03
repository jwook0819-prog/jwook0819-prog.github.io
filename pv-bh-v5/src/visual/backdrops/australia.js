// 호주: 한여름 크리스마스 해변 — 금빛 모래 + 파도 거품 줄무늬 바닥, 멀리 낮은 붉은 흙 언덕(특정 바위산 아님)과 푸른 바다,
// 유칼립투스 숲·노란 와틀 덤불, 알록달록 해변 오두막, 파라솔·서핑보드·모래 양동이, 날아다니는 갈매기
// (그리지 않는 것: 오페라하우스·울루루·하버 브리지·원주민 점묘 무늬·부메랑)
import * as THREE from 'three'
import { TAU, rng, poly, disc, ell, hazeOver, glow, wrapDraw, bush, box, polar, FLOOR_Y, canvasTex, makeCanvas, flowerPatch } from './draw.js?v=33'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xdff3ff, hemiGround: 0xa89468, hemiI: 0.55, key: 0xfff0d0, keyI: 2.0, fill: 0xbfe6ff, fillI: 0.7, rim: 0xffd890, rimI: 0.5, clear: '#bfe9ff' }

const sky = {
  // 하늘색 → 수평선 바다(청록) → 먼 모래
  stops: [[0, '#4aa8ee'], [0.22, '#7fc6f4'], [0.4, '#c8ecfb'], [0.5, '#e6f7fb'], [0.515, '#3ec9cc'], [0.58, '#27b3bd'], [0.7, '#f2dfa4'], [1, '#e2c27c']],
  clouds: { n: 7, color: '#ffffff', alpha: 0.85, seed: 77 },
  horizon(g, W, H) {
    // 햇빛 번짐 + 수평선의 흰 돛단배 두 척(특정 건물 아님)
    const gr = g.createRadialGradient(W * 0.72, H * 0.2, 0, W * 0.72, H * 0.2, W * 0.16)
    gr.addColorStop(0, 'rgba(255,250,200,0.95)')
    gr.addColorStop(1, 'rgba(255,240,180,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H * 0.5)
    for (const [x, s] of [[W * 0.25, 1], [W * 0.62, 0.8]]) {
      poly(g, [[x, H * 0.5 - 22 * s], [x + 14 * s, H * 0.5 - 2 * s], [x, H * 0.5 - 2 * s]], '#ffffff')
      poly(g, [[x - 2 * s, H * 0.5 - 16 * s], [x - 12 * s, H * 0.5 - 2 * s], [x - 2 * s, H * 0.5 - 2 * s]], '#ffe6c8')
      g.fillStyle = '#8a6a4a'
      g.fillRect(x - 12 * s, H * 0.5 - 2 * s, 28 * s, 2.5 * s)
    }
  },
}

function floor(g, S) {
  const r = rng(808)
  // 금빛 모래 바탕
  const bg = g.createLinearGradient(0, 0, S, S)
  bg.addColorStop(0, '#f4dc9c')
  bg.addColorStop(1, '#ecd08a')
  g.fillStyle = bg
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,248,210,0.22)' : 'rgba(160,120,50,0.14)'
    g.fillRect(r() * S, r() * S, 2, 2)
  }
  // 파도 거품 줄무늬: 사인 곡선 띠(정수 주기라 이음새 없음), 청록 물 + 흰 거품 가장자리
  const rows = 6
  const rh = S / rows
  const wy = (i, x) => i * rh + 18 * Math.sin((x / S) * TAU * 2 + i * 0.9)
  for (let i = 0; i < rows; i += 2) {
    for (const dy of [0, S]) {
      g.save()
      g.translate(0, dy - S)
      g.beginPath()
      for (let x = 0; x <= S; x += 8) (x ? g.lineTo(x, wy(i, x)) : g.moveTo(x, wy(i, x)))
      for (let x = S; x >= 0; x -= 8) g.lineTo(x, wy(i, x) + 22)
      g.closePath()
      g.fillStyle = 'rgba(80,200,206,0.34)'
      g.fill()
      g.lineWidth = 5
      g.strokeStyle = 'rgba(255,255,255,0.7)'
      g.stroke()
      g.restore()
    }
  }
  // 가운데 큰 조개(가리비) 무늬
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.3
  disc(g, cx, cy, R + 12, 'rgba(150,100,40,0.22)')
  g.save()
  g.translate(cx, cy + R * 0.2)
  const ribs = 11
  for (let i = 0; i < ribs; i++) {
    const a0 = Math.PI + (i / ribs) * Math.PI
    const a1 = Math.PI + ((i + 1) / ribs) * Math.PI
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, R, a0, a1)
    g.closePath()
    g.fillStyle = i % 2 ? '#ff9a6a' : '#ffc9a0'
    g.fill()
    g.lineWidth = 3
    g.strokeStyle = '#d4683a'
    g.stroke()
  }
  g.fillStyle = '#e2784a'
  g.fillRect(-R * 0.34, 0, R * 0.68, R * 0.16)
  g.restore()
  // 작은 조개·불가사리·노란 와틀 꽃잎
  const shell = (x, y, s, col) => wrapDraw(S, x, y, s * 1.3, (ox, oy) => {
    g.save()
    g.translate(x + ox, y + oy)
    g.rotate(r() * TAU)
    ell(g, 0, 0, s, s * 0.78, col)
    g.strokeStyle = 'rgba(160,80,40,0.55)'
    g.lineWidth = 1.5
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, s * 0.7); g.lineTo(k * s * 0.4, -s * 0.7); g.stroke() }
    g.restore()
  })
  const cols = ['#ffd6c2', '#fff0e0', '#ffb8a0', '#f5e6ff']
  for (let i = 0; i < 26; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 30) continue
    shell(x, y, 9 + r() * 7, cols[i % 4])
  }
  for (let i = 0; i < 5; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 40) continue
    wrapDraw(S, x, y, 26, (ox, oy) => {
      g.save()
      g.translate(x + ox, y + oy)
      g.rotate(r() * TAU)
      for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); poly(g, [[-4, 0], [0, -22], [4, 0]], '#f7864a') } // 불가사리
      g.restore()
    })
  }
  for (let i = 0; i < 90; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 10) continue
    wrapDraw(S, x, y, 6, (ox, oy) => disc(g, x + ox, y + oy, 3.2, '#ffd21f'))
  }
}

// ---- 원경·중경 그림 ----
// 낮은 붉은 흙 언덕(평평한 둔덕 여러 개, 특정 바위산이 아닌 일반적인 내륙 풍경)
function redHills(g, w, h) {
  const grad = g.createLinearGradient(0, h * 0.3, 0, h)
  grad.addColorStop(0, '#d9774a')
  grad.addColorStop(1, '#b4553a')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(0, h)
  g.lineTo(0, h * 0.7)
  g.quadraticCurveTo(w * 0.08, h * 0.5, w * 0.2, h * 0.52)
  g.lineTo(w * 0.28, h * 0.52)
  g.quadraticCurveTo(w * 0.38, h * 0.56, w * 0.44, h * 0.66)
  g.quadraticCurveTo(w * 0.52, h * 0.44, w * 0.66, h * 0.46)
  g.lineTo(w * 0.74, h * 0.46)
  g.quadraticCurveTo(w * 0.88, h * 0.5, w * 0.94, h * 0.68)
  g.lineTo(w, h * 0.72)
  g.lineTo(w, h)
  g.closePath()
  g.fill()
  // 지층 줄
  g.strokeStyle = 'rgba(120,50,30,0.35)'
  g.lineWidth = 2
  for (const y of [0.62, 0.74, 0.86]) { g.beginPath(); g.moveTo(0, h * y); g.quadraticCurveTo(w / 2, h * (y - 0.04), w, h * y); g.stroke() }
  // 아래쪽 덤불 띠
  g.fillStyle = '#6f9a62'
  g.beginPath()
  g.moveTo(0, h)
  g.lineTo(0, h * 0.88)
  for (let x = 0; x <= w; x += 18) g.lineTo(x, h * (0.84 + 0.04 * Math.abs(Math.sin(x * 0.07))))
  g.lineTo(w, h)
  g.fill()
  hazeOver(g, w, h, '#fff0d8', 0.2)
}
// 유칼립투스(껍질 벗겨진 흰 줄기 + 늘어진 청록 잎 뭉치)
function gumTree(g, w, h) {
  const r = rng(31)
  g.strokeStyle = '#e8e0cc'
  g.lineCap = 'round'
  g.lineWidth = w * 0.07
  g.beginPath()
  g.moveTo(w * 0.46, h)
  g.quadraticCurveTo(w * 0.5, h * 0.55, w * 0.44, h * 0.3)
  g.stroke()
  g.lineWidth = w * 0.04
  g.beginPath()
  g.moveTo(w * 0.47, h * 0.5)
  g.quadraticCurveTo(w * 0.62, h * 0.4, w * 0.7, h * 0.26)
  g.stroke()
  g.strokeStyle = 'rgba(150,130,100,0.5)'
  g.lineWidth = 2
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w * 0.455, h * (0.9 - i * 0.1)); g.lineTo(w * 0.49, h * (0.86 - i * 0.1)); g.stroke() }
  const cols = ['#6ea88a', '#7fbb99', '#5b9a7e']
  for (const [x, y, s] of [[0.44, 0.24, 0.2], [0.7, 0.2, 0.17], [0.3, 0.34, 0.15], [0.58, 0.36, 0.15]]) {
    for (let k = 0; k < 7; k++) {
      const a = r() * TAU
      const rr = r() * s * w
      ell(g, x * w + Math.cos(a) * rr * 0.6, y * h + Math.sin(a) * rr * 0.3, s * w * 0.5, s * w * 0.26, cols[k % 3], (r() - 0.5) * 0.6)
    }
  }
  hazeOver(g, w, h, '#f4fbff', 0.12)
}
// 와틀(노란 꽃이 핀 초록 덤불)
function wattle(g, w, h) {
  const r = rng(9)
  ell(g, w * 0.5, h * 0.7, w * 0.46, h * 0.3, '#5e9a58')
  ell(g, w * 0.34, h * 0.62, w * 0.28, h * 0.24, '#6faa62')
  ell(g, w * 0.66, h * 0.6, w * 0.3, h * 0.26, '#4f8c50')
  for (let i = 0; i < 46; i++) disc(g, w * (0.12 + r() * 0.76), h * (0.34 + r() * 0.5), 3 + r() * 3, i % 4 ? '#ffd21f' : '#ffe86a')
}
// 해변 오두막 줄(알록달록 작은 칸막이 집, 특정 건물 아님)
function beachHuts(g, w, h) {
  const cols = ['#ff7a6a', '#ffd23f', '#35c0c8', '#ffffff', '#ff9ad0', '#7ad46a']
  const n = 9
  const bw = w / n
  for (let i = 0; i < n; i++) {
    const x = i * bw + bw * 0.12
    const ww = bw * 0.76
    g.fillStyle = cols[i % cols.length]
    g.fillRect(x, h * 0.3, ww, h * 0.7)
    poly(g, [[x - 3, h * 0.3], [x + ww / 2, h * 0.05], [x + ww + 3, h * 0.3]], '#b4553a')
    g.fillStyle = 'rgba(255,255,255,0.7)'
    g.fillRect(x + ww * 0.3, h * 0.5, ww * 0.4, h * 0.5)
    g.fillStyle = 'rgba(40,40,60,0.14)'
    g.fillRect(x + ww * 0.85, h * 0.3, ww * 0.15, h * 0.7)
  }
  hazeOver(g, w, h, '#fff4e0', 0.12)
}
function gullCanvas() {
  const [c, g] = makeCanvas(48, 32)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 4
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(4, 12)
  g.quadraticCurveTo(14, 4, 24, 18)
  g.quadraticCurveTo(34, 4, 44, 12)
  g.stroke()
  return c
}

// ---- 가까운 3D 소품 ----
function gum3d(B, x, z, h, lean, yaw) {
  const segs = 4
  let px = x
  let pz = z
  for (let i = 0; i < segs; i++) {
    const t = i / segs
    px = x + Math.cos(yaw) * lean * t * t
    pz = z + Math.sin(yaw) * lean * t * t
    B.add(new THREE.CylinderGeometry(0.09 - t * 0.03, 0.12 - t * 0.03, h / segs + 0.04, 6), '#e6dfcc', { x: px, y: Y0 + (i + 0.5) * (h / segs), z: pz })
  }
  const cols = ['#6ea88a', '#7fbb99', '#5b9a7e']
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(0.55, 0)
    B.add(g, cols[i % 3], { x: px + Math.cos((i / 6) * TAU) * 0.55, y: Y0 + h - 0.1 + (i % 2) * 0.35, z: pz + Math.sin((i / 6) * TAU) * 0.55, sy: 0.55 })
  }
}
function umbrella(B, x, z, c1, c2) {
  B.add(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), '#f0e8d8', { x, y: Y0 + 1.1, z })
  B.add(new THREE.ConeGeometry(1.15, 0.5, 8), c1, { x, y: Y0 + 2.35, z })
  B.add(new THREE.ConeGeometry(1.16, 0.46, 4), c2, { x, y: Y0 + 2.36, z, ry: Math.PI / 4 })
  box(B, x + 1.2, 0, z + 0.2, 0.55, 0.08, 1.3, '#fff4e6', 0.3) // 비치 타월
}
function surfboard(B, x, z, c, tilt) {
  B.add(new THREE.CylinderGeometry(0.26, 0.26, 2.6, 8), c, { x, y: Y0 + 1.2, z, rz: tilt, sx: 1, sz: 0.25 })
  B.add(new THREE.BoxGeometry(0.06, 2.0, 0.04), '#ffffff', { x, y: Y0 + 1.2, z: z + 0.08, rz: tilt })
}
function bucket(B, x, z, c) {
  B.add(new THREE.CylinderGeometry(0.28, 0.2, 0.34, 8), c, { x, y: Y0 + 0.17, z })
  B.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8), '#d9b878', { x, y: Y0 + 0.36, z }) // 모래 윗면
  B.add(new THREE.TorusGeometry(0.2, 0.025, 4, 8, Math.PI), '#ffffff', { x, y: Y0 + 0.34, z })
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(66)
  const hl = A.sprite(380, 200, redHills)
  A.put(hl, -6, 48, 20)
  A.put(hl, 62, 50, 18, { flip: true })
  A.put(hl, 130, 48, 20)
  A.put(hl, 196, 50, 18, { flip: true })
  A.put(hl, 262, 48, 20)
  if (!low) {
    const hut = A.sprite(360, 110, beachHuts)
    const gum = A.sprite(190, 250, gumTree)
    const wt = A.sprite(150, 100, wattle)
    for (const d of [-60, 0, 70, 140, 210, 280, 340]) A.put(hut, d, 33 + (Math.abs(d) % 3) * 2, 6)
    for (const d of [-46, -12, 24, 66, 108, 150, 194, 236, 280, 318]) A.put(gum, d + 4, 22 + (Math.abs(d) % 4), 11)
    for (const d of [-30, 36, 90, 170, 250, 300]) A.put(wt, d, 18 + (Math.abs(d) % 3), 2.6)
  }
  // 유칼립투스 (가까이)
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-150 + i * 42 + r() * 10, 12 + (i % 3) * 1.2)
    gum3d(B, x, z, 5.5 + r() * 1.6, 1.2 + r(), r() * TAU)
  }
  // 파라솔·서핑보드·모래 양동이·와틀
  umbrella(B, -8.4, -3, '#ff7a6a', '#ffffff')
  umbrella(B, 8.6, -1.4, '#35c0c8', '#ffd23f')
  umbrella(B, 8.2, 6, '#ffd23f', '#ffffff')
  umbrella(B, -8.2, 5.6, '#ff9ad0', '#35c0c8')
  const boards = ['#35c0c8', '#ffd23f', '#ff7a6a', '#ffffff']
  for (let i = 0; i < 4; i++) surfboard(B, 6.6 + i * 0.55, -7.6, boards[i], 0.16 * (i % 2 ? 1 : -1))
  bucket(B, -6.4, 7.4, '#ff7a6a')
  bucket(B, -5.9, 7.9, '#35c0c8')
  for (const [x, z] of [[-7.4, -7], [-9.2, -6.2], [9.2, -5], [-9.6, 1]]) {
    bush(B, x, z, 0.55, '#5e9a58')
    flowerPatch(B, x, z, 14, ['#ffd21f', '#ffe86a', '#ffd21f', '#ffffff'], r, 0.7)
  }
  // 붉은 흙 돌덩이
  for (const [x, z, s] of [[-10, -4, 0.7], [10, 2, 0.6], [-9.4, 8, 0.5]]) B.add(new THREE.DodecahedronGeometry(s, 0), '#c0643e', { x, y: Y0 + s * 0.4, z, sy: 0.6, sx: 1.2 })
  // 갈매기 (점 입자 6마리가 원을 그리며 난다)
  if (!low) {
    const N = 6
    const pos = new Float32Array(N * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const map = canvasTex(gullCanvas())
    const mat = new THREE.PointsMaterial({ map, size: 1.1, sizeAttenuation: true, transparent: true, depthWrite: false, alphaTest: 0.2, fog: false })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    K.root.add(pts)
    K.own(geo, map, mat)
    K.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const a = t * (0.06 + (i % 3) * 0.02) + i * 1.9
        const rad = 14 + (i % 3) * 3
        pos[i * 3] = Math.cos(a) * rad
        pos[i * 3 + 1] = 8.5 + (i % 3) * 1.3 + Math.sin(t * 1.5 + i) * 0.3
        pos[i * 3 + 2] = Math.sin(a) * rad
      }
      geo.attributes.position.needsUpdate = true
    })
  }
  void glow
}

export default { id: 'australia', mood, sky, floor, scene }
