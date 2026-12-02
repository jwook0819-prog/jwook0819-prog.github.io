// 미국: 맑은 낮의 도시 교차로 — 아스팔트·횡단보도·야구장 대각선 잔디, 가로등·소화전·옐로 캡·야구장 조명, 멀리 자유의 여신상·맨해튼·금문교풍 다리, 깜빡이는 네온
import * as THREE from 'three'
import { TAU, rng, ell, poly, disc, hazeOver, mixc, Batch, roundTree, bush, box, polar, FLOOR_Y, canvasTex, makeCanvas, glow } from './draw.js?v=15'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xeaf4ff, hemiGround: 0x8a909c, hemiI: 0.5, key: 0xfff6e6, keyI: 1.9, fill: 0xcfe0ff, fillI: 0.7, rim: 0xa8e8ff, rimI: 0.55, clear: '#b2d8f4' }

const sky = {
  stops: [[0, '#3f8ee8'], [0.25, '#6db2f2'], [0.42, '#bfe0fa'], [0.5, '#ecf6ff'], [0.52, '#bcc6d0'], [0.75, '#9ca6b0'], [1, '#808a94']],
  clouds: { n: 10, color: '#ffffff', alpha: 0.92, seed: 51 },
  horizon(g, W, H) {
    // 먼 도시 윤곽 (푸른 안개 속)
    const r = rng(15)
    g.fillStyle = '#a9bfd6'
    g.globalAlpha = 0.85
    let x = 0
    while (x < W) {
      const bw = 6 + r() * 10
      g.fillRect(x, H * 0.5 - 4 - r() * 9, bw, 14)
      x += bw
    }
    g.globalAlpha = 1
  },
}

function floor(g, S) {
  const r = rng(404)
  g.fillStyle = '#767c86'
  g.fillRect(0, 0, S, S)
  // 아스팔트 잔 알갱이
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'
    g.fillRect(r() * S, r() * S, 2, 2)
  }
  const cx = S / 2
  const C = 154 // 네 모서리 블록 한 변
  // 모서리 블록: 위 왼쪽·아래 오른쪽 = 야구장 대각선 잔디, 나머지 = 보도 콘크리트
  const block = (x0, y0, grass) => {
    if (grass) {
      for (let i = -C; i < C * 2; i += 22) {
        g.save()
        g.beginPath()
        g.rect(x0, y0, C, C)
        g.clip()
        g.fillStyle = (i / 22) % 2 ? '#5e9a48' : '#6faa55'
        g.beginPath()
        g.moveTo(x0 + i, y0)
        g.lineTo(x0 + i + 22, y0)
        g.lineTo(x0 + i + 22 + C, y0 + C)
        g.lineTo(x0 + i + C, y0 + C)
        g.closePath()
        g.fill()
        g.restore()
      }
    } else {
      g.fillStyle = '#b6bac0'
      g.fillRect(x0, y0, C, C)
      g.strokeStyle = 'rgba(80,84,92,0.5)'
      g.lineWidth = 2
      for (let k = 0; k <= C; k += 38) {
        g.beginPath()
        g.moveTo(x0 + k, y0)
        g.lineTo(x0 + k, y0 + C)
        g.moveTo(x0, y0 + k)
        g.lineTo(x0 + C, y0 + k)
        g.stroke()
      }
    }
    g.strokeStyle = '#e8d04a' // 연석
    g.lineWidth = 5
    g.strokeRect(x0 + 2, y0 + 2, C - 4, C - 4)
  }
  block(0, 0, true)
  block(S - C, 0, false)
  block(0, S - C, false)
  block(S - C, S - C, true)
  // 노란 이중 중앙선 (두 도로 축, 교차로 가운데는 비움)
  g.fillStyle = '#f0c93a'
  for (const o of [-5, 5]) {
    g.fillRect(cx + o - 2, C + 10, 4, S / 2 - C - 10 - 150)
    g.fillRect(cx + o - 2, S / 2 + 150, 4, S / 2 - C - 10 - 150)
    g.fillRect(C + 10, cx + o - 2, S / 2 - C - 10 - 150, 4)
    g.fillRect(S / 2 + 150, cx + o - 2, S / 2 - C - 10 - 150, 4)
  }
  // 횡단보도: 도로 네 팔에 얼룩말 줄무늬 + 정지선
  g.fillStyle = '#f2f2ee'
  for (let k = 0; k < 8; k++) {
    const t = C + 22 + k * 40
    if (Math.abs(t - cx) < 14) continue
    g.fillRect(t, 166, 20, 52) // 위
    g.fillRect(t, S - 218, 20, 52) // 아래
    g.fillRect(166, t, 52, 20) // 왼쪽
    g.fillRect(S - 218, t, 52, 20) // 오른쪽
  }
  g.fillRect(C + 14, 150, S - C * 2 - 28, 6)
  g.fillRect(C + 14, S - 156, S - C * 2 - 28, 6)
  g.fillRect(150, C + 14, 6, S - C * 2 - 28)
  g.fillRect(S - 156, C + 14, 6, S - C * 2 - 28)
  // 바닥 글씨 느낌의 노란 화살표
  g.fillStyle = 'rgba(240,201,58,0.9)'
  for (const [x, y, rot] of [[cx - 70, 310, 0], [cx + 70, S - 310, Math.PI]]) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    poly(g, [[0, -26], [14, -6], [5, -6], [5, 24], [-5, 24], [-5, -6], [-14, -6]], '#f2f2ee')
    g.restore()
  }
  void mixc
}

function liberty(g, w, h) {
  const cx = w / 2
  const green = '#7cc4b0'
  const dark = '#5ea896'
  // 받침대(별 모양 기단) + 받침
  g.fillStyle = '#bdb9ae'
  g.fillRect(cx - w * 0.3, h * 0.78, w * 0.6, h * 0.22)
  g.fillStyle = '#a9a598'
  g.fillRect(cx - w * 0.22, h * 0.62, w * 0.44, h * 0.18)
  g.fillStyle = '#9a9689'
  g.fillRect(cx - w * 0.3, h * 0.78, w * 0.6, h * 0.025)
  // 몸(로브)
  poly(g, [[cx - w * 0.18, h * 0.62], [cx - w * 0.13, h * 0.32], [cx - w * 0.06, h * 0.26], [cx + w * 0.08, h * 0.26], [cx + w * 0.14, h * 0.34], [cx + w * 0.18, h * 0.62]], green)
  poly(g, [[cx - w * 0.04, h * 0.62], [cx, h * 0.3], [cx + w * 0.05, h * 0.62]], dark)
  // 치켜든 팔 + 횃불
  poly(g, [[cx + w * 0.05, h * 0.3], [cx + w * 0.13, h * 0.3], [cx + w * 0.17, h * 0.1], [cx + w * 0.11, h * 0.1]], green)
  poly(g, [[cx + w * 0.1, h * 0.1], [cx + w * 0.18, h * 0.1], [cx + w * 0.16, h * 0.03], [cx + w * 0.12, h * 0.03]], '#e8c55a')
  glow(g, cx + w * 0.14, h * 0.03, w * 0.12, '255,230,140', 0.8)
  // 머리 + 왕관
  disc(g, cx - w * 0.01, h * 0.2, w * 0.07, green)
  for (let i = -3; i <= 3; i++) poly(g, [[cx - w * 0.01 + i * w * 0.025 - 3, h * 0.16], [cx - w * 0.01 + i * w * 0.05, h * 0.08], [cx - w * 0.01 + i * w * 0.025 + 3, h * 0.16]], dark)
  // 책을 든 왼팔
  poly(g, [[cx - w * 0.14, h * 0.36], [cx - w * 0.2, h * 0.5], [cx - w * 0.12, h * 0.5]], dark)
  g.fillStyle = '#6aa898'
  g.fillRect(cx - w * 0.23, h * 0.46, w * 0.07, h * 0.08)
  hazeOver(g, w, h, '#eaf4fb', 0.1)
}
function skyline(g, w, h) {
  const r = rng(22)
  const row = (base, minH, maxH, col, win, step) => {
    let x = -6
    while (x < w) {
      const bw = 24 + r() * 34
      const bh = minH + r() * (maxH - minH)
      g.fillStyle = col
      g.fillRect(x, base - bh, bw, bh + h)
      if (r() > 0.6) g.fillRect(x + bw * 0.45, base - bh - 20, 3, 20)
      g.fillStyle = win
      for (let wy = base - bh + 8; wy < base - 4; wy += step) for (let wx = x + 4; wx < x + bw - 5; wx += 8) if (r() > 0.55) g.fillRect(wx, wy, 3, 5)
      x += bw + 1
    }
  }
  row(h, h * 0.2, h * 0.5, '#b4c4d8', 'rgba(255,255,255,0.5)', 12)
  // 엠파이어 스테이트풍 첨탑
  const cx = w * 0.62
  g.fillStyle = '#9fb2cb'
  g.fillRect(cx - 22, h * 0.34, 44, h)
  g.fillRect(cx - 16, h * 0.24, 32, h * 0.1)
  g.fillRect(cx - 10, h * 0.16, 20, h * 0.08)
  g.fillRect(cx - 4, h * 0.08, 8, h * 0.08)
  g.fillRect(cx - 1.5, 0, 3, h * 0.08)
  // 크라이슬러풍 뾰족탑
  const cx2 = w * 0.3
  g.fillStyle = '#c7d3e2'
  g.fillRect(cx2 - 18, h * 0.42, 36, h)
  g.beginPath()
  g.moveTo(cx2 - 16, h * 0.42)
  g.quadraticCurveTo(cx2, h * 0.22, cx2, h * 0.05)
  g.quadraticCurveTo(cx2, h * 0.22, cx2 + 16, h * 0.42)
  g.fill()
  row(h, h * 0.1, h * 0.28, '#8ea3be', 'rgba(255,238,190,0.65)', 11)
  hazeOver(g, w, h, '#e6f1fb', 0.1)
}
function bridge(g, w, h) {
  const red = '#e0563a'
  const base = h * 0.9
  for (const x of [w * 0.28, w * 0.72]) {
    g.fillStyle = red
    g.fillRect(x - 10, h * 0.1, 7, base - h * 0.1)
    g.fillRect(x + 3, h * 0.1, 7, base - h * 0.1)
    g.fillRect(x - 10, h * 0.28, 20, 6)
    g.fillRect(x - 10, h * 0.5, 20, 6)
    g.fillRect(x - 12, h * 0.1, 24, 6)
  }
  g.strokeStyle = red
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(0, h * 0.62)
  g.quadraticCurveTo(w * 0.14, h * 0.7, w * 0.28, h * 0.1)
  g.quadraticCurveTo(w * 0.5, h * 0.74, w * 0.72, h * 0.1)
  g.quadraticCurveTo(w * 0.86, h * 0.7, w, h * 0.62)
  g.stroke()
  g.lineWidth = 1.5
  for (let x = 10; x < w; x += 12) {
    const t = x / w
    let top
    if (t < 0.28) top = h * 0.62 + (h * 0.1 - h * 0.62) * (t / 0.28) * (t / 0.28) * 0.9 + (h * 0.1 - h * 0.62) * 0.1 * (t / 0.28)
    else if (t < 0.72) top = h * 0.1 + (h * 0.66 - h * 0.1) * Math.sin(((t - 0.28) / 0.44) * Math.PI) * 0.78
    else top = h * 0.1 + (h * 0.62 - h * 0.1) * Math.pow((t - 0.72) / 0.28, 2)
    g.beginPath()
    g.moveTo(x, top)
    g.lineTo(x, base - 6)
    g.stroke()
  }
  g.fillStyle = '#c24a32'
  g.fillRect(0, base - 6, w, 10)
  hazeOver(g, w, h, '#e8f1fa', 0.2)
}
function stadiumLight(g, w, h) {
  g.fillStyle = '#8a929e'
  g.fillRect(w * 0.47, h * 0.18, w * 0.06, h * 0.82)
  g.fillStyle = '#505866'
  g.fillRect(w * 0.14, h * 0.02, w * 0.72, h * 0.2)
  for (let i = 0; i < 18; i++) disc(g, w * (0.2 + (i % 6) * 0.12), h * (0.06 + Math.floor(i / 6) * 0.06), 5, '#fffbe4')
  glow(g, w / 2, h * 0.1, w * 0.5, '255,250,220', 0.35)
}
function brick(g, w, h) {
  // 벽돌 건물 줄 + 비상계단 + 물탱크
  const r = rng(32)
  let x = 0
  let k = 0
  while (x < w - 20) {
    const bw = 80 + r() * 40
    const bh = h * (0.55 + r() * 0.3)
    g.fillStyle = ['#b86a52', '#a85d48', '#c47a5c', '#9e6a58'][k++ % 4]
    g.fillRect(x, h - bh, bw, bh)
    g.fillStyle = '#6b4638'
    g.fillRect(x - 2, h - bh - 5, bw + 4, 6)
    for (let fy = h - bh + 10; fy < h - 16; fy += 26) for (let wx = x + 9; wx < x + bw - 14; wx += 22) {
      g.fillStyle = '#3f4a62'
      g.fillRect(wx, fy, 11, 16)
      g.fillStyle = 'rgba(255,232,160,0.5)'
      g.fillRect(wx + 1, fy + 1, 9, 5)
    }
    g.strokeStyle = '#2f343c'
    g.lineWidth = 2
    g.strokeRect(x + bw - 22, h - bh + 8, 16, bh * 0.6)
    if (r() > 0.6) {
      g.fillStyle = '#8a6a4a'
      g.fillRect(x + bw * 0.3, h - bh - 30, 22, 24)
      poly(g, [[x + bw * 0.3 - 3, h - bh - 30], [x + bw * 0.3 + 11, h - bh - 42], [x + bw * 0.3 + 25, h - bh - 30]], '#5a4634')
    }
    x += bw
  }
  hazeOver(g, w, h, '#e4eef8', 0.1)
}
function neonCanvas(text, rgb, bg) {
  const [c, g] = makeCanvas(256, 96)
  g.fillStyle = bg
  g.fillRect(4, 4, 248, 88)
  g.strokeStyle = `rgb(${rgb})`
  g.lineWidth = 5
  g.shadowColor = `rgb(${rgb})`
  g.shadowBlur = 16
  g.strokeRect(12, 12, 232, 72)
  g.font = 'bold 44px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = `rgb(${rgb})`
  g.fillText(text, 128, 50)
  return c
}

function cab(B, x, z, ry) {
  const o = { x, z, ry }
  B.add(new THREE.BoxGeometry(2.3, 0.55, 1.0), '#f4c20d', { ...o, y: Y0 + 0.55 })
  B.add(new THREE.BoxGeometry(1.15, 0.42, 0.9), '#f4c20d', { x: x + Math.cos(ry) * -0.1, z: z - Math.sin(ry) * -0.1, ry, y: Y0 + 1.0 })
  B.add(new THREE.BoxGeometry(1.0, 0.3, 0.92), '#9fd0ee', { x: x + Math.cos(ry) * -0.1, z: z - Math.sin(ry) * -0.1, ry, y: Y0 + 1.02 })
  B.add(new THREE.BoxGeometry(0.3, 0.12, 0.2), '#fff6c8', { x: x + Math.cos(ry) * -0.1, z: z - Math.sin(ry) * -0.1, ry, y: Y0 + 1.28 })
  for (const sx of [-0.75, 0.75]) for (const sz of [-0.5, 0.5]) B.add(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 8).rotateX(Math.PI / 2), '#2a2a30', { x: x + Math.cos(ry) * sx - Math.sin(ry) * sz, z: z - Math.sin(ry) * sx + Math.cos(ry) * sz, ry, y: Y0 + 0.25 })
  B.add(new THREE.BoxGeometry(2.32, 0.1, 1.02), '#2a2a30', { ...o, y: Y0 + 0.38 })
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(99)
  const lib = A.sprite(230, 400, liberty)
  const sk = A.sprite(520, 250, skyline)
  const sl = low ? null : A.sprite(170, 240, stadiumLight)
  const br = A.sprite(520, 190, bridge)
  A.put(lib, -5, 46, 24)
  A.put(sk, -44, 48, 16)
  A.put(sk, 34, 48, 16, { flip: true })
  A.put(br, 150, 50, 14)
  A.put(sk, 100, 48, 18)
  A.put(sk, 190, 48, 16)
  A.put(lib, 246, 48, 22, { flip: true })
  if (!low) {
    const bk = A.sprite(420, 190, brick)
    for (const d of [-64, -28, 12, 48, 90, 132, 176, 218, 262, 300, 334]) A.put(bk, d, 30 + (Math.abs(d) % 3) * 2, 8.4)
    for (const d of [-20, 60, 140, 230, 300]) A.put(sl, d, 27, 12)
  }
  // 가로등 + 소화전 + 우체통 + 신호등
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-157 + i * 45, 9.2)
    B.add(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 6), '#3a4048', { x, y: Y0 + 1.7, z })
    B.add(new THREE.BoxGeometry(0.9, 0.08, 0.14), '#3a4048', { x: x + 0.4, y: Y0 + 3.45, z })
    B.add(new THREE.SphereGeometry(0.16, 8, 6), '#fff2b8', { x: x + 0.82, y: Y0 + 3.36, z })
  }
  for (const [x, z] of [[-7.6, -7], [7.6, -7], [8.4, 6.8], [-8.4, 6.8]]) {
    B.add(new THREE.CylinderGeometry(0.2, 0.24, 0.6, 8), '#d6392f', { x, y: Y0 + 0.3, z })
    B.add(new THREE.SphereGeometry(0.2, 8, 6), '#d6392f', { x, y: Y0 + 0.65, z })
    box(B, x - 0.45, 0, z, 0.5, 0.9, 0.5, '#2a58b8') // 우체통
  }
  // 가로수 / 관목
  for (let i = 0; i < 8; i++) {
    const [x, z] = polar(-150 + i * 42 + r() * 10, 12.6 + (i % 3))
    roundTree(B, x, z, 5 + r() * 1.2, ['#6fb05a', '#7cc064', '#5fa24f'][i % 3], '#6a5040')
  }
  for (let i = 0; i < 6; i++) {
    const [x, z] = polar(-140 + i * 56, 8.6)
    bush(B, x, z, 0.5, '#5f9f4f')
  }
  // 옐로 캡 두 대 + 야구장 조명탑
  cab(B, -8.2, -2.2, 0)
  cab(B, 8.4, 2.8, Math.PI)
  const [lx, lz] = polar(48, 15)
  B.add(new THREE.CylinderGeometry(0.14, 0.2, 11, 6), '#7a828e', { x: lx, y: Y0 + 5.5, z: lz })
  B.add(new THREE.BoxGeometry(2.8, 1.4, 0.3), '#4a5260', { x: lx, y: Y0 + 11.2, z: lz, ry: (-48 * Math.PI) / 180 })
  B.add(new THREE.BoxGeometry(2.5, 1.1, 0.34), '#fff8dc', { x: lx, y: Y0 + 11.2, z: lz, ry: (-48 * Math.PI) / 180 })

  // 네온 간판 (깜빡임, 낮음에서는 생략)
  if (!low) {
    const items = [['DINER', '255,70,150', -30, 3.6], ['OPEN', '60,220,255', 40, 3.2], ['PIZZA', '255,200,70', 150, 3.4]]
    const neons = items.map(([text, rgb, deg, y0], i) => {
      const map = canvasTex(neonCanvas(text, rgb, '#1c2030'))
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false })
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), mat)
      const [x, z] = polar(deg, 23)
      mesh.position.set(x, Y0 + y0 + 3.4, z)
      mesh.rotation.y = (-deg * Math.PI) / 180
      K.root.add(mesh)
      K.own(map, mat, mesh.geometry)
      return { mat, i }
    })
    K.onUpdate((t) => {
      for (const { mat, i } of neons) {
        const flick = Math.sin(t * 2.2 + i * 2) > 0.92 || Math.sin(t * 17 + i) > 0.985
        mat.opacity = flick ? 0.55 : 1
        mat.color.setScalar(flick ? 0.6 : 1.15 + 0.1 * Math.sin(t * 3 + i))
      }
    })
  }
  void Batch
  void ell
}

export default { id: 'usa', mood, sky, floor, scene }
