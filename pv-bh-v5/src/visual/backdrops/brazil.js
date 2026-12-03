// 브라질: 열대 노을의 코파카바나 — 흑백 물결 모자이크 보도 + 모래·열대 잎·색종이, 야자수·파라솔·서프보드, 멀리 예수상·팡지아수카르·해변 건물, 날아다니는 새
import * as THREE from 'three'
import { TAU, rng, ell, poly, disc, leaf, wrapDraw, hazeOver, glow, Batch, bush, box, polar, FLOOR_Y, canvasTex, makeCanvas, flowerPatch } from './draw.js?v=35'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xffe6c4, hemiGround: 0x84704e, hemiI: 0.5, key: 0xffc890, keyI: 1.9, fill: 0xbfe2ff, fillI: 0.65, rim: 0xff9a60, rimI: 0.6, clear: '#ffd6a2' }

const sky = {
  stops: [[0, '#4e7ed8'], [0.2, '#8f90e2'], [0.33, '#f0a2b8'], [0.43, '#ffb270'], [0.5, '#ffd994'], [0.515, '#86d4d8'], [0.58, '#5cc2cc'], [0.7, '#e9d3a2'], [1, '#c8a876']],
  clouds: { n: 8, color: '#ffd2b8', alpha: 0.85, seed: 61 },
  horizon(g, W, H) {
    // 노을 빛 번짐 + 먼 섬 두 개
    const gr = g.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.16)
    gr.addColorStop(0, 'rgba(255,240,170,0.9)')
    gr.addColorStop(1, 'rgba(255,200,120,0)')
    g.fillStyle = gr
    g.fillRect(0, H * 0.3, W, H * 0.2)
    g.fillStyle = '#6a9a96'
    g.globalAlpha = 0.8
    for (const [x, rw] of [[W * 0.2, 40], [W * 0.8, 56]]) {
      g.beginPath()
      g.ellipse(x, H * 0.5 + 1, rw, 8, 0, Math.PI, 0)
      g.fill()
    }
    g.globalAlpha = 1
  },
}

function floor(g, S) {
  const r = rng(505)
  const white = '#d9d1bd'
  const dark = '#45444c'
  g.fillStyle = dark
  g.fillRect(0, 0, S, S)
  // 물결 모자이크: 평행한 사인 경계 12줄, 홀수 줄만 흰색 (정수 주기라 이음새 없음)
  const rows = 12
  const rh = S / rows
  const wy = (i, x) => i * rh + 15 * Math.sin((x / S) * TAU * 3)
  g.fillStyle = white
  for (let i = 0; i < rows; i += 2) {
    g.beginPath()
    for (let x = 0; x <= S; x += 8) (x ? g.lineTo(x, wy(i, x)) : g.moveTo(x, wy(i, x)))
    for (let x = S; x >= 0; x -= 8) g.lineTo(x, wy(i + 1, x))
    g.closePath()
    g.fill()
    // 한 칸 위아래로 복제해 경계를 잇는다
    g.save()
    g.translate(0, S)
    g.fill()
    g.restore()
  }
  // 돌 조각 느낌의 잔 점
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)'
    g.fillRect(r() * S, r() * S, 2, 2)
  }
  // 가운데 원형 메달리온: 동심 물결 링
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.38
  disc(g, cx, cy, R + 14, 'rgba(30,24,20,0.4)')
  const ring = (rr, wob, ph) => {
    g.beginPath()
    for (let a = 0; a <= TAU + 0.01; a += 0.05) {
      const rad = rr + wob * Math.sin(a * 18 + ph)
      const x = cx + Math.cos(a) * rad
      const y = cy + Math.sin(a) * rad
      a ? g.lineTo(x, y) : g.moveTo(x, y)
    }
    g.closePath()
  }
  let k = 0
  for (let rr = R; rr > S * 0.1; rr -= 22) {
    ring(rr, 5, 0)
    g.fillStyle = k++ % 2 ? dark : white
    g.fill()
  }
  disc(g, cx, cy, S * 0.1, '#ffcf3a')
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    poly(g, [[cx + Math.cos(a - 0.1) * S * 0.1, cy + Math.sin(a - 0.1) * S * 0.1], [cx + Math.cos(a) * S * 0.145, cy + Math.sin(a) * S * 0.145], [cx + Math.cos(a + 0.1) * S * 0.1, cy + Math.sin(a + 0.1) * S * 0.1]], '#ff8a2a')
  }
  // 열대 잎 (반투명 초록, 가장자리 이음 처리) + 카니발 색종이
  const greens = ['rgba(46,150,70,0.82)', 'rgba(70,176,84,0.8)', 'rgba(34,124,64,0.85)']
  for (let i = 0; i < 12; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 30) continue
    const rot = r() * TAU
    wrapDraw(S, x, y, 60, (ox, oy) => {
      g.save()
      g.translate(x + ox, y + oy)
      g.rotate(rot)
      for (let f = -3; f <= 3; f++) leaf(g, f * 9, -28 + Math.abs(f) * 5, 30 - Math.abs(f) * 3, f * 0.18, greens[(i + f + 3) % 3])
      g.restore()
    })
  }
  const conf = ['#ffdf00', '#ff4fa3', '#35c0ff', '#2ee06a', '#ff7a2a']
  for (let i = 0; i < 160; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R) continue
    wrapDraw(S, x, y, 8, (ox, oy) => {
      g.fillStyle = conf[i % 5]
      g.save()
      g.translate(x + ox, y + oy)
      g.rotate(r() * TAU)
      g.fillRect(-4, -2, 8, 4)
      g.restore()
    })
  }
}

function cristo(g, w, h) {
  const cx = w / 2
  // 코르코바도 산 (초록)
  const hill = g.createLinearGradient(0, h * 0.5, 0, h)
  hill.addColorStop(0, '#3f9a5a')
  hill.addColorStop(1, '#2b7a48')
  g.fillStyle = hill
  g.beginPath()
  g.moveTo(0, h)
  g.quadraticCurveTo(w * 0.12, h * 0.62, cx - w * 0.1, h * 0.52)
  g.quadraticCurveTo(cx, h * 0.46, cx + w * 0.12, h * 0.54)
  g.quadraticCurveTo(w * 0.88, h * 0.68, w, h)
  g.closePath()
  g.fill()
  // 예수상
  g.fillStyle = '#f2f0e8'
  g.fillRect(cx - w * 0.05, h * 0.42, w * 0.1, h * 0.1) // 받침
  poly(g, [[cx - w * 0.035, h * 0.42], [cx - w * 0.03, h * 0.22], [cx + w * 0.03, h * 0.22], [cx + w * 0.035, h * 0.42]], '#f6f4ee')
  g.fillRect(cx - w * 0.3, h * 0.235, w * 0.6, h * 0.035) // 벌린 팔
  disc(g, cx, h * 0.19, w * 0.03, '#f6f4ee')
  poly(g, [[cx - w * 0.3, h * 0.235], [cx - w * 0.3, h * 0.28], [cx - w * 0.04, h * 0.3]], 'rgba(220,218,208,0.9)')
  poly(g, [[cx + w * 0.3, h * 0.235], [cx + w * 0.3, h * 0.28], [cx + w * 0.04, h * 0.3]], 'rgba(220,218,208,0.9)')
  glow(g, cx, h * 0.3, w * 0.34, '255,226,170', 0.16)
  hazeOver(g, w, h, '#ffe2c0', 0.14)
}
function sugarloaf(g, w, h) {
  const grad = g.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, '#9aa49c')
  grad.addColorStop(1, '#7a8a78')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(0, h)
  g.quadraticCurveTo(w * 0.06, h * 0.4, w * 0.28, h * 0.3)
  g.quadraticCurveTo(w * 0.46, h * 0.28, w * 0.54, h * 0.6)
  g.quadraticCurveTo(w * 0.66, h * 0.5, w * 0.8, h * 0.54)
  g.quadraticCurveTo(w * 0.96, h * 0.7, w, h)
  g.closePath()
  g.fill()
  g.fillStyle = '#4a9a5e'
  g.beginPath()
  g.moveTo(0, h)
  g.quadraticCurveTo(w * 0.1, h * 0.7, w * 0.3, h * 0.66)
  g.quadraticCurveTo(w * 0.5, h * 0.7, w * 0.6, h * 0.8)
  g.lineTo(w, h)
  g.closePath()
  g.fill()
  // 케이블카 줄
  g.strokeStyle = '#4a4a50'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(w * 0.28, h * 0.3)
  g.lineTo(w * 0.7, h * 0.52)
  g.stroke()
  g.fillStyle = '#e8402f'
  g.fillRect(w * 0.45, h * 0.395, 14, 10)
  hazeOver(g, w, h, '#ffdcc0', 0.22)
}
function beachTowers(g, w, h) {
  const r = rng(14)
  const cols = ['#f4ede0', '#f7dfc8', '#e8f1f0', '#f2e0e4', '#fbf4d8']
  let x = 0
  let k = 0
  while (x < w - 20) {
    const bw = 50 + r() * 34
    const bh = h * (0.4 + r() * 0.5)
    g.fillStyle = cols[k++ % 5]
    g.fillRect(x, h - bh, bw, bh)
    g.fillStyle = 'rgba(80,110,150,0.55)'
    for (let fy = h - bh + 8; fy < h - 10; fy += 14) for (let wx = x + 5; wx < x + bw - 8; wx += 12) g.fillRect(wx, fy, 6, 8)
    g.fillStyle = 'rgba(60,40,30,0.18)'
    g.fillRect(x + bw - 8, h - bh, 8, bh)
    x += bw + 2
  }
  hazeOver(g, w, h, '#ffe4c8', 0.16)
}
function palmSprite(g, w, h) {
  g.strokeStyle = '#7a5a3c'
  g.lineCap = 'round'
  g.lineWidth = w * 0.06
  g.beginPath()
  g.moveTo(w * 0.42, h)
  g.quadraticCurveTo(w * 0.62, h * 0.55, w * 0.5, h * 0.22)
  g.stroke()
  const tx = w * 0.5
  const ty = h * 0.22
  const cols = ['#2f9a4a', '#3fb058', '#268a40']
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI
    const len = w * 0.46
    g.strokeStyle = cols[i % 3]
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(tx, ty)
    g.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + Math.sin(a) * len * 0.5 - 14, tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.1 + 26)
    g.stroke()
  }
  disc(g, tx, ty + 4, 6, '#8a5a30')
}
function bunting(g, w, h) {
  const cols = ['#ffdf00', '#2ee06a', '#35a0ff', '#ff4fa3']
  g.strokeStyle = '#4a3a30'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(0, 8)
  g.quadraticCurveTo(w / 2, h * 0.5, w, 8)
  g.stroke()
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10
    const x = w * t
    const y = 8 + (h * 0.5 - 8) * 2 * t * (1 - t) * 1
    poly(g, [[x - 12, y], [x + 12, y], [x, y + 28]], cols[i % 4])
  }
}
function birdCanvas() {
  const [c, g] = makeCanvas(48, 32)
  g.strokeStyle = '#3a2a40'
  g.lineWidth = 4
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(4, 8)
  g.quadraticCurveTo(14, 8, 24, 20)
  g.quadraticCurveTo(34, 8, 44, 8)
  g.stroke()
  return c
}

function palm3d(B, x, z, h, lean, yaw) {
  const segs = 5
  let px = x
  let pz = z
  for (let i = 0; i < segs; i++) {
    const t = i / segs
    const sx = Math.cos(yaw) * lean * t * t
    const sz = Math.sin(yaw) * lean * t * t
    px = x + sx
    pz = z + sz
    B.add(new THREE.CylinderGeometry(0.1 - t * 0.03, 0.12 - t * 0.03, h / segs + 0.04, 6), '#8a6a46', { x: px, y: Y0 + (i + 0.5) * (h / segs), z: pz })
  }
  const cols = ['#2f9a4a', '#3fb058', '#268a40']
  for (let i = 0; i < 8; i++) {
    const g = new THREE.ConeGeometry(0.2, 2.3, 4)
    g.translate(0, 1.15, 0)
    g.rotateZ(1.25 + (i % 2) * 0.2)
    g.rotateY((i / 8) * TAU)
    B.add(g, cols[i % 3], { x: px, y: Y0 + h, z: pz, sy: 0.7 })
  }
  B.add(new THREE.SphereGeometry(0.16, 6, 5), '#7a4a28', { x: px, y: Y0 + h - 0.1, z: pz })
}
function umbrella(B, x, z, c1, c2) {
  B.add(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), '#f0e8d8', { x, y: Y0 + 1.1, z })
  B.add(new THREE.ConeGeometry(1.15, 0.5, 8), c1, { x, y: Y0 + 2.35, z })
  B.add(new THREE.ConeGeometry(1.16, 0.46, 4), c2, { x, y: Y0 + 2.36, z, ry: Math.PI / 4 })
  box(B, x + 1.2, 0, z + 0.2, 0.55, 0.08, 1.3, '#f4efe6', 0.3)
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(55)
  const cr = A.sprite(260, 400, cristo)
  const sg = A.sprite(380, 220, sugarloaf)
  const bt = low ? null : A.sprite(360, 180, beachTowers)
  A.put(cr, -3, 48, 30)
  A.put(sg, -42, 48, 15)
  A.put(sg, 36, 50, 14, { flip: true })
  A.put(cr, 140, 50, 24, { flip: true })
  A.put(sg, 100, 48, 15)
  A.put(cr, 238, 50, 26)
  if (!low) {
    const pm = A.sprite(190, 230, palmSprite)
    const bu = A.sprite(280, 90, bunting)
    for (const d of [-62, -26, 14, 52, 94, 136, 180, 222, 264, 302, 336]) A.put(bt, d, 33 + (Math.abs(d) % 3) * 2, 7.6)
    for (const d of [-44, -14, 22, 66, 110, 152, 198, 240, 284, 318]) A.put(pm, d + 4, 22 + (Math.abs(d) % 4), 11)
    for (const d of [-8, 100, 200, 300]) A.put(bu, d, 16, 3.4, { y0: 6.2 })
  }
  // 야자수 (가까이)
  for (let i = 0; i < 9; i++) {
    const [x, z] = polar(-150 + i * 38 + r() * 10, 12 + (i % 3) * 1.2)
    palm3d(B, x, z, 6 + r() * 1.8, 1.6 + r(), r() * TAU)
  }
  // 파라솔 + 서프보드 + 열대 꽃
  umbrella(B, -8.4, -3, '#ff4fa3', '#ffdf00')
  umbrella(B, 8.6, -1.4, '#35a0ff', '#ffffff')
  umbrella(B, 8.2, 6, '#2ee06a', '#ffdf00')
  umbrella(B, -8.2, 5.6, '#ff8a2a', '#ffffff')
  const boards = ['#ff4fa3', '#ffdf00', '#35c0ff', '#2ee06a']
  for (let i = 0; i < 4; i++) {
    const x = 6.6 + i * 0.55
    const z = -7.6
    B.add(new THREE.CylinderGeometry(0.26, 0.26, 2.6, 8), boards[i], { x, y: Y0 + 1.2, z, rz: 0.16 * (i % 2 ? 1 : -1), sx: 1, sz: 0.25 })
    B.add(new THREE.BoxGeometry(0.06, 2.0, 0.04), '#ffffff', { x, y: Y0 + 1.2, z: z + 0.08, rz: 0.16 * (i % 2 ? 1 : -1) })
  }
  for (const [x, z] of [[-7.4, -7], [-9.2, -6.2], [9.2, -5], [-9.6, 1]]) {
    bush(B, x, z, 0.55, '#2f9a4a')
    flowerPatch(B, x, z, 14, ['#ff4f6a', '#ffdf00', '#ff9ad0', '#ff8a2a'], r, 0.7)
  }
  // 카니발 깃대 (색 삼각 깃발)
  for (const [x, z, c] of [[-6.4, -8, '#ffdf00'], [6.4, -8.4, '#ff4fa3'], [-10, -1.5, '#35a0ff']]) {
    B.add(new THREE.CylinderGeometry(0.05, 0.05, 4, 6), '#e8dcc0', { x, y: Y0 + 2, z })
    B.add(new THREE.ConeGeometry(0.4, 1.4, 3).rotateZ(-Math.PI / 2), c, { x: x + 0.7, y: Y0 + 3.5, z })
  }
  // 새 (점 입자 6마리가 원을 그리며 난다)
  if (!low) {
    const N = 6
    const pos = new Float32Array(N * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const map = canvasTex(birdCanvas())
    const mat = new THREE.PointsMaterial({ map, size: 1.1, sizeAttenuation: true, transparent: true, depthWrite: false, alphaTest: 0.2, fog: false })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    K.root.add(pts)
    K.own(geo, map, mat)
    K.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const a = t * (0.07 + (i % 3) * 0.02) + i * 1.9
        const rad = 14 + (i % 3) * 3
        pos[i * 3] = Math.cos(a) * rad
        pos[i * 3 + 1] = 8 + (i % 3) * 1.3 + Math.sin(t * 1.6 + i) * 0.3
        pos[i * 3 + 2] = Math.sin(a) * rad
      }
      geo.attributes.position.needsUpdate = true
    })
  }
  void Batch
  void ell
}

export default { id: 'brazil', mood, sky, floor, scene }
