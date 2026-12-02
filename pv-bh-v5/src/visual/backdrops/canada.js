// 캐나다: 눈 덮인 숲속 얼음 호수 — 반짝이는 얼음 호수 바닥(갈라진 금·눈 쌓인 가장자리), 멀리 지어낸 뾰족 산맥과 하늘의 오로라(천천히 색이 바뀜),
// 눈 덮인 침엽수 숲, 단풍 든 나무 몇 그루(가을빛 포인트, 둥근 잎 덩어리), 통나무 오두막, 썰매, 스케이트장 울타리, 천천히 내리는 눈송이
// (그리지 않는 것: CN 타워 단독·국기형 단풍잎·이눅슈크·토템 기둥·깃털 머리장식·기마경찰·허드슨 베이 줄무늬 배색·퀘벡 카니발 캐릭터. 단풍은 나무의 둥근 잎 덩어리로만)
import * as THREE from 'three'
import { TAU, rng, poly, disc, ell, hazeOver, wrapDraw, bush, pineTree, roundTree, rock, polar, FLOOR_Y, canvasTex, makeCanvas, glow } from './draw.js?v=20'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xdceeff, hemiGround: 0xcfe3f2, hemiI: 0.6, key: 0xf2f6ff, keyI: 1.85, fill: 0xbfdcf5, fillI: 0.75, rim: 0xd8ecff, rimI: 0.55, clear: '#cfe6f8' }

// 지어낸 뾰족 산맥 (봉우리마다 높이가 다름, 눈 모자)
const PEAKS = [[0.02, 0.14], [0.08, 0.26], [0.14, 0.18], [0.21, 0.34], [0.28, 0.2], [0.35, 0.3], [0.42, 0.16], [0.5, 0.28], [0.57, 0.38], [0.64, 0.22], [0.71, 0.3], [0.78, 0.16], [0.85, 0.28], [0.92, 0.2], [0.99, 0.14]]

const sky = {
  // 위 어두운 청록 하늘(오로라 자리) → 수평선 연한 하늘색
  stops: [[0, '#5b8fd0'], [0.2, '#8fbde8'], [0.4, '#c9e4f7'], [0.5, '#eaf6fd'], [0.515, '#dbeaf4'], [0.62, '#f4fafd'], [1, '#e8f2f9']],
  clouds: { n: 7, color: '#ffffff', alpha: 0.8, seed: 53 },
  horizon(g, W, H) {
    const y0 = H * 0.5
    // 오로라: 초록→청록→보라로 번지는 부드러운 띠 (정지 그림. 색 변화는 scene 의 오로라 판이 맡는다)
    for (const [fx, fy, w, c] of [[0.25, 0.16, 0.34, '120,235,190'], [0.55, 0.12, 0.4, '110,215,235'], [0.82, 0.18, 0.3, '170,150,240']]) {
      const gr = g.createRadialGradient(W * fx, H * fy, 0, W * fx, H * fy, W * w * 0.5)
      gr.addColorStop(0, `rgba(${c},0.5)`)
      gr.addColorStop(1, `rgba(${c},0)`)
      g.fillStyle = gr
      g.fillRect(0, 0, W, H * 0.45)
    }
    for (const layer of [0, 1]) {
      const pts = [[0, y0 - 2]]
      PEAKS.forEach(([fx, fh], i) => {
        const h = H * fh * (layer ? 0.7 : 1)
        const x = W * (fx + (layer ? 0.03 : 0))
        pts.push([x - W * 0.02, y0 - h * 0.6], [x, y0 - h], [x + W * 0.02, y0 - h * 0.62 - (i % 2) * 3])
      })
      pts.push([W, y0 - 2])
      poly(g, pts, layer ? '#b9cfe4' : '#8fa9c8')
      PEAKS.forEach(([fx, fh]) => {
        const h = H * fh * (layer ? 0.7 : 1)
        const x = W * (fx + (layer ? 0.03 : 0))
        poly(g, [[x, y0 - h], [x - W * 0.013, y0 - h * 0.7], [x - W * 0.004, y0 - h * 0.76], [x + W * 0.002, y0 - h * 0.68], [x + W * 0.014, y0 - h * 0.73]], '#ffffff')
      })
    }
    // 침엽수림 띠 (수평선 위 낮고 짙은 초록 톱니)
    g.fillStyle = '#3f6f66'
    g.beginPath()
    g.moveTo(0, y0)
    for (let i = 0; i <= 60; i++) { g.lineTo((i / 60) * W, y0 - 6 - ((i * 7) % 5) * 2); g.lineTo(((i + 0.5) / 60) * W, y0 - 1) }
    g.lineTo(W, y0)
    g.fill()
    glow(g, W * 0.3, H * 0.22, W * 0.1, '255,252,235', 0.35)
  },
}

function floor(g, S) {
  const r = rng(808)
  // 얼음 호수 바탕: 연한 하늘색 → 흰 푸른 빛
  const bg = g.createLinearGradient(0, 0, S, S)
  bg.addColorStop(0, '#d8f0fb')
  bg.addColorStop(0.5, '#c4e6f6')
  bg.addColorStop(1, '#dff3fc')
  g.fillStyle = bg
  g.fillRect(0, 0, S, S)
  // 얼음 결: 가는 대각선 줄 (반짝이는 결 무늬) — 색만이 아니라 무늬로 얼음임을 알린다
  for (let i = 0; i < 90; i++) {
    const x = r() * S
    const y = r() * S
    const len = 40 + r() * 90
    wrapDraw(S, x, y, len, (ox, oy) => {
      g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(120,180,220,0.22)'
      g.lineWidth = 1.5 + r() * 2
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + len * 0.8, y + oy - len * 0.5); g.stroke()
    })
  }
  // 갈라진 금 (꺾인 선)
  for (let k = 0; k < 9; k++) {
    let x = r() * S
    let y = r() * S
    g.strokeStyle = 'rgba(90,150,200,0.4)'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(x, y)
    for (let j = 0; j < 5; j++) { x += (r() - 0.4) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y) }
    g.stroke()
  }
  // 눈 쌓인 덩어리 (둥근 흰 얼룩)
  for (let i = 0; i < 22; i++) {
    const x = r() * S
    const y = r() * S
    wrapDraw(S, x, y, 60, (ox, oy) => {
      ell(g, x + ox, y + oy, 36 + r() * 30, 20 + r() * 16, 'rgba(255,255,255,0.8)', r() * TAU)
      ell(g, x + ox + 8, y + oy - 4, 20, 10, 'rgba(255,255,255,0.9)', r() * TAU)
    })
  }
  // 반짝이 점
  for (let i = 0; i < 160; i++) disc(g, r() * S, r() * S, 1.6 + r() * 1.4, 'rgba(255,255,255,0.95)')
}

// ---- 원경·중경 그림 ----
// 눈 덮인 침엽수 숲 (겹친 뾰족 나무 + 흰 눈 얹기 + 단풍 든 나무 몇 그루의 둥근 주황·빨강 덩어리)
function snowForest(g, w, h) {
  const r = rng(31)
  const draw = (x, base, ht, col, snow) => {
    poly(g, [[x, base - ht], [x - ht * 0.28, base - ht * 0.3], [x - ht * 0.14, base - ht * 0.3], [x - ht * 0.34, base], [x + ht * 0.34, base], [x + ht * 0.14, base - ht * 0.3], [x + ht * 0.28, base - ht * 0.3]], col)
    poly(g, [[x, base - ht], [x - ht * 0.16, base - ht * 0.62], [x + ht * 0.16, base - ht * 0.62]], snow)
    poly(g, [[x - ht * 0.14, base - ht * 0.3], [x - ht * 0.3, base - ht * 0.02], [x - ht * 0.06, base - ht * 0.12]], snow)
  }
  for (let i = 0; i < 22; i++) draw(w * (0.02 + i * 0.045 + r() * 0.02), h, h * (0.5 + r() * 0.4), i % 3 ? '#2f6a5a' : '#3a7a66', '#f4fbff')
  for (const fx of [0.2, 0.52, 0.8]) { // 단풍 든 나무 (둥근 잎 덩어리)
    const x = w * fx
    g.fillStyle = '#7a5238'
    g.fillRect(x - 3, h * 0.6, 6, h * 0.4)
    disc(g, x, h * 0.5, h * 0.17, '#e0762c')
    disc(g, x - h * 0.1, h * 0.58, h * 0.11, '#e5484d')
    disc(g, x + h * 0.1, h * 0.56, h * 0.12, '#f2a33a')
  }
  hazeOver(g, w, h, 'rgba(230,243,252,1)', 0.18)
}
function cabin(g, w, h) {
  // 통나무 오두막: 가로 통나무 줄 + 눈 덮인 지붕 + 굴뚝 연기
  g.fillStyle = '#8a5a34'
  g.fillRect(w * 0.12, h * 0.4, w * 0.76, h * 0.6)
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#a06c40' : '#7c4f2c'; g.fillRect(w * 0.12, h * (0.42 + i * 0.095), w * 0.76, h * 0.07) }
  poly(g, [[w * 0.04, h * 0.42], [w * 0.5, h * 0.06], [w * 0.96, h * 0.42]], '#5e4a40')
  poly(g, [[w * 0.04, h * 0.42], [w * 0.5, h * 0.06], [w * 0.96, h * 0.42], [w * 0.9, h * 0.42], [w * 0.5, h * 0.14], [w * 0.1, h * 0.42]], '#ffffff')
  g.fillStyle = '#ffd77a'
  g.fillRect(w * 0.6, h * 0.55, w * 0.16, h * 0.18)
  g.fillStyle = '#5e3a22'
  g.fillRect(w * 0.26, h * 0.6, w * 0.16, h * 0.4)
  g.fillStyle = '#7c4f2c'
  g.fillRect(w * 0.68, h * 0.12, w * 0.08, h * 0.2)
  ell(g, w * 0.74, h * 0.06, w * 0.06, h * 0.05, 'rgba(255,255,255,0.8)')
}

// ---- 가까운 3D 소품 ----
function snowPine(B, x, z, h) {
  B.add(new THREE.CylinderGeometry(h * 0.035, h * 0.05, h * 0.3, 6), '#6b4a34', { x, y: Y0 + h * 0.15, z })
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.22
    B.add(new THREE.ConeGeometry(h * 0.3 * k, h * 0.3, 8), i % 2 ? '#2f6a5a' : '#3a7a66', { x, y: Y0 + h * (0.38 + i * 0.17), z })
    B.add(new THREE.ConeGeometry(h * 0.22 * k, h * 0.14, 8), '#f4fbff', { x, y: Y0 + h * (0.46 + i * 0.17), z }) // 눈 모자
  }
}
function snowman(B, x, z, s) {
  B.add(new THREE.SphereGeometry(0.5 * s, 10, 8), '#ffffff', { x, y: Y0 + 0.5 * s, z })
  B.add(new THREE.SphereGeometry(0.36 * s, 10, 8), '#ffffff', { x, y: Y0 + 1.15 * s, z })
  B.add(new THREE.SphereGeometry(0.25 * s, 10, 8), '#ffffff', { x, y: Y0 + 1.68 * s, z })
  B.add(new THREE.ConeGeometry(0.05 * s, 0.22 * s, 6), '#f08a24', { x, y: Y0 + 1.68 * s, z: z + 0.28 * s, rx: Math.PI / 2 }) // 당근 코
  B.add(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.22 * s, 8), '#3a3a48', { x, y: Y0 + 1.98 * s, z }) // 모자
}
function sled(B, x, z, yaw) {
  B.add(new THREE.BoxGeometry(1.5, 0.12, 0.7), '#a06c40', { x, y: Y0 + 0.32, z, ry: yaw })
  for (const s of [-1, 1]) B.add(new THREE.BoxGeometry(1.7, 0.08, 0.08), '#b8bcc8', { x: x + Math.sin(yaw) * s * 0.3, y: Y0 + 0.1, z: z + Math.cos(yaw) * s * 0.3, ry: yaw }) // 날
}
function rinkFence(B, deg, radius, len) {
  const [x, z] = polar(deg, radius)
  const a = (deg * Math.PI) / 180
  for (const k of [-0.5, 0.5]) B.add(new THREE.BoxGeometry(0.12, 0.9, 0.12), '#c8ccd8', { x: x + Math.cos(a) * len * k, y: Y0 + 0.45, z: z + Math.sin(a) * len * k })
  B.add(new THREE.BoxGeometry(len, 0.12, 0.1), '#ffffff', { x, y: Y0 + 0.85, z, ry: -a })
  B.add(new THREE.BoxGeometry(len, 0.4, 0.06), '#e8f2fa', { x, y: Y0 + 0.5, z, ry: -a })
}
function flakeCanvas() {
  const [c, g] = makeCanvas(32, 32)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 3
  g.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI
    g.beginPath(); g.moveTo(16 - Math.cos(a) * 12, 16 - Math.sin(a) * 12); g.lineTo(16 + Math.cos(a) * 12, 16 + Math.sin(a) * 12); g.stroke()
  }
  return c
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(63)
  const fo = A.sprite(380, 200, snowForest)
  A.put(fo, -6, 48, 20)
  A.put(fo, 62, 50, 18, { flip: true })
  A.put(fo, 130, 48, 20)
  A.put(fo, 196, 50, 18, { flip: true })
  A.put(fo, 262, 48, 20)
  if (!low) {
    const cb = A.sprite(200, 190, cabin)
    A.put(cb, 60, 32, 7)
    A.put(cb, 250, 34, 6.5, { flip: true })
  }
  // 눈 덮인 소나무 (가까이)
  for (let i = 0; i < 9; i++) {
    const [x, z] = polar(-160 + i * 40 + r() * 10, 12 + (i % 3) * 1.3)
    snowPine(B, x, z, 3.4 + r() * 1.6)
  }
  // 단풍 든 나무 몇 그루 (둥근 잎 덩어리, 가을빛 포인트)
  roundTree(B, -9.6, -6.2, 3.4, '#e0762c', '#7a5238', '#e5484d')
  roundTree(B, 10, -5.4, 3.0, '#f2a33a', '#7a5238', '#e0762c')
  roundTree(B, 4.2, -11, 3.6, '#e5484d', '#7a5238', '#f2a33a')
  // 스케이트장 울타리 (뒤쪽 호) + 썰매 + 눈사람
  for (let i = 0; i < 9; i++) rinkFence(B, -65 + i * 16, 13.5, 3.6)
  sled(B, -7.2, 7.6, 0.5)
  snowman(B, 8.4, 7.2, 1)
  snowman(B, -9.4, 3.2, 0.8)
  // 눈 쌓인 덤불·바위
  for (const [x, z] of [[-7.4, -7.2], [9.2, -6.6], [-9.8, 1], [9.9, 3], [7.4, 9]]) {
    bush(B, x, z, 0.55, '#eaf4fb')
    pineTree(B, x + 0.8, z + 0.6, 1.4, '#3a7a66')
  }
  for (const [x, z, s] of [[-10, -3, 0.7], [10.3, 1.4, 0.6], [-8.6, 8.8, 0.5]]) rock(B, x, z, s, '#a9b4c2')
  // 오로라 판: 하늘 높이 걸린 큰 반투명 판 (천천히 색이 바뀜. 움직임 줄이기에서는 정지)
  const [ac, ag] = makeCanvas(256, 64)
  const gr = ag.createLinearGradient(0, 0, 256, 0)
  gr.addColorStop(0, 'rgba(255,255,255,0)')
  gr.addColorStop(0.3, 'rgba(255,255,255,0.8)')
  gr.addColorStop(0.7, 'rgba(255,255,255,0.8)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  ag.fillStyle = gr
  ag.fillRect(0, 0, 256, 64)
  const vg = ag.createLinearGradient(0, 0, 0, 64)
  vg.addColorStop(0, 'rgba(0,0,0,1)')
  vg.addColorStop(1, 'rgba(0,0,0,0)')
  ag.globalCompositeOperation = 'destination-in'
  ag.fillStyle = vg
  ag.fillRect(0, 0, 256, 64)
  const auroraTex = canvasTex(ac)
  const auroraMat = new THREE.MeshBasicMaterial({ map: auroraTex, color: 0x78ebbe, transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide })
  const auroraGeo = new THREE.PlaneGeometry(70, 14)
  const aurora = new THREE.Mesh(auroraGeo, auroraMat)
  aurora.position.set(0, 24, -46)
  K.root.add(aurora)
  K.own(auroraGeo, auroraTex, auroraMat)
  const col = new THREE.Color()
  K.onUpdate((t) => {
    col.setHSL(0.42 + 0.12 * Math.sin(t * 0.08), 0.8, 0.62) // 초록 → 청록 → 보라빛으로 천천히
    auroraMat.color.copy(col)
    auroraMat.opacity = 0.45 + 0.12 * Math.sin(t * 0.21)
  })
  // 내리는 눈송이 (점 입자가 천천히 떨어짐)
  if (!low) {
    const N = 40
    const pos = new Float32Array(N * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const map = canvasTex(flakeCanvas())
    const mat = new THREE.PointsMaterial({ map, size: 0.5, sizeAttenuation: true, transparent: true, depthWrite: false, alphaTest: 0.2, fog: false })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    K.root.add(pts)
    K.own(geo, map, mat)
    K.onUpdate((t) => {
      for (let i = 0; i < N; i++) {
        const u = (t * (0.025 + (i % 5) * 0.006) + i / N) % 1
        pos[i * 3] = -16 + ((i * 37) % 32) + Math.sin(t * 0.7 + i) * 0.6
        pos[i * 3 + 1] = 12 - u * 14
        pos[i * 3 + 2] = -12 + ((i * 53) % 22) + Math.cos(t * 0.5 + i * 1.3) * 0.5
      }
      geo.attributes.position.needsUpdate = true
    })
  }
}

export default { id: 'canada', mood, sky, floor, scene }
