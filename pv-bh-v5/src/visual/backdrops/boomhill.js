// 붐힐마을 3D 배경 (2026-12 전면 재구성)
//  · 크레이지아케이드 붐힐마을 광장: 중앙 분수대, 곤돌라가 달린 크레이지파크 관람차, 아기자기한 지붕 집·상점,
//    크아 컬러 블록 담장, 야자수·가로등, 떠다니는 반투명 물풍선, 하늘 구름·열기구.
//  · 원경/중경은 빌보드 아틀라스(그림 1장), 가까운 소품은 정점 색 Batch(그리기 1번), 움직이는 것만 따로 메시.
import * as THREE from 'three'
import { TAU, rng, vgrad, ell, poly, disc, leaf, wrapDraw, hazeOver, tint, mixc, Batch, roundTree, bush, box, polar, FLOOR_Y, lampPost } from './draw.js?v=26'

const Y0 = FLOOR_Y

// 크레이지아케이드 특유의 화사하고 산뜻한 비비드 낮 분위기
const mood = {
  hemiSky: 0xc8e6ff,
  hemiGround: 0x76b852,
  hemiI: 0.72,
  key: 0xfffbe8,
  keyI: 2.15,
  fill: 0x8bd3ff,
  fillI: 0.85,
  rim: 0x5cdbb5,
  rimI: 0.7,
  clear: '#68b8f8',
}

const sky = {
  stops: [
    [0, '#1f74e0'],
    [0.22, '#3f95f2'],
    [0.42, '#8ccbfb'],
    [0.53, '#d6eefd'],
    [0.57, '#c3e9a4'],
    [0.74, '#86cf61'],
    [1, '#58a437'],
  ],
  clouds: { n: 16, color: '#ffffff', alpha: 0.96, seed: 77 },
  horizon(g, W, H) {
    // 붐힐마을의 둥글둥글한 언덕 능선 + 멀리 박람회장 천막
    const r = rng(42)
    for (const [col, base, amp, a] of [
      ['#78bfeb', 0.52, 0.045, 0.9],
      ['#65b967', 0.55, 0.035, 0.95],
      ['#84d854', 0.58, 0.025, 1.0],
    ]) {
      g.fillStyle = col
      g.globalAlpha = a
      g.beginPath()
      g.moveTo(0, H * base + 2)
      for (let x = 0; x <= W; x += 16) g.lineTo(x, H * (base - amp * (0.5 + 0.5 * Math.sin(x * 0.018 + r() * 5))))
      g.lineTo(W, H * base + 2)
      g.closePath()
      g.fill()
    }
    g.globalAlpha = 1
  },
}

// 붐힐 광장 바닥: 크아 컬러 블록 타일 + 가운데 물풍선 문양 + 잔디·꽃
function floor(g, S) {
  const r = rng(2026)
  g.fillStyle = '#6ebd44'
  g.fillRect(0, 0, S, S)
  const tile = S / 10
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const k = (row * 3 + col * 5) % 7
      g.fillStyle = k === 0 ? '#7ac94c' : k === 3 ? '#74c247' : '#6ebd44'
      g.fillRect(col * tile, row * tile, tile, tile)
      g.strokeStyle = 'rgba(255,255,255,0.12)'
      g.lineWidth = 2
      g.strokeRect(col * tile + 1, row * tile + 1, tile - 2, tile - 2)
    }
  }
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.4
  // 광장 둘레: 남색 → 노랑 → 물빛 링
  disc(g, cx, cy, R + 22, '#1d63c8')
  disc(g, cx, cy, R + 12, '#ffd13b')
  disc(g, cx, cy, R, '#e8f6ff')
  // 바닥 타일 격자 (광장 안)
  g.save()
  g.beginPath()
  g.arc(cx, cy, R - 2, 0, TAU)
  g.clip()
  const t2 = S / 14
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 14; col++) {
      if ((row + col) % 2 === 0) {
        g.fillStyle = '#d2ecff'
        g.fillRect(col * t2, row * t2, t2, t2)
      }
    }
  }
  g.restore()
  // 가운데 물풍선 문양 (파랑·빨강 교대) + 물방울 별
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2
    const bx = cx + Math.cos(a) * (R * 0.66)
    const by = cy + Math.sin(a) * (R * 0.66)
    disc(g, bx, by, 26, i % 2 ? '#ff4a5a' : '#2f8bff')
    disc(g, bx - 8, by - 8, 7, 'rgba(255,255,255,0.75)')
    disc(g, bx, by, 9, '#ffffff')
    disc(g, bx, by, 5, i % 2 ? '#ff4a5a' : '#2f8bff')
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    leaf(g, cx + Math.cos(a) * (R * 0.86), cy + Math.sin(a) * (R * 0.86), 12, a, i % 2 ? '#ffd13b' : '#39e0c0')
  }
  // 잔디·꽃 (광장 바깥)
  for (let i = 0; i < 260; i++) {
    const x = r() * S
    const y = r() * S
    if (Math.hypot(x - cx, y - cy) < R + 26) continue
    if (r() > 0.86) disc(g, x, y, 2 + r() * 2.6, ['#ffffff', '#ffe066', '#ff9fb6'][i % 3])
    else {
      g.fillStyle = r() > 0.5 ? '#88dc50' : '#5ba836'
      g.fillRect(x, y, 3, 5)
    }
  }
  // 블록 담장 그림자 느낌의 바깥 테두리
  g.strokeStyle = 'rgba(20,60,120,0.18)'
  g.lineWidth = 10
  g.beginPath()
  g.arc(cx, cy, R + 27, 0, TAU)
  g.stroke()
}

// ---------- 원경/중경 그림 ----------
function ferrisSprite(g, W, H) {
  // 크레이지파크 관람차: 바퀴 세 겹 + 살 + 곤돌라 + 지지대
  const cx = W / 2
  const cy = H * 0.44
  const R = W * 0.4
  g.strokeStyle = '#1f5ca8'
  g.lineWidth = 7
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke()
  g.strokeStyle = '#3f8fe0'
  g.lineWidth = 4
  g.beginPath(); g.arc(cx, cy, R * 0.84, 0, TAU); g.stroke()
  g.beginPath(); g.arc(cx, cy, R * 0.6, 0, TAU); g.stroke()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    g.strokeStyle = i % 2 ? '#8cc4f0' : '#3f8fe0'
    g.lineWidth = 2.5
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke()
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    const gx = cx + Math.cos(a) * R
    const gy = cy + Math.sin(a) * R
    const col = ['#ff4b5c', '#ffd23f', '#2bd980', '#3b9eff'][i % 4]
    g.fillStyle = col
    g.strokeStyle = '#1b2a5a'
    g.lineWidth = 2.5
    g.beginPath()
    g.roundRect ? g.roundRect(gx - 13, gy - 6, 26, 22, 6) : g.rect(gx - 13, gy - 6, 26, 22)
    g.fill(); g.stroke()
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.fillRect(gx - 9, gy - 2, 18, 6)
    g.strokeStyle = '#1b2a5a'
    g.lineWidth = 2
    g.beginPath(); g.moveTo(gx, gy - 6); g.lineTo(gx, gy - 16); g.stroke()
  }
  disc(g, cx, cy, 16, '#ffd23f')
  disc(g, cx, cy, 9, '#ff8f3a')
  g.fillStyle = '#2a5fa8'
  g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx - R * 0.55, H); g.lineTo(cx - R * 0.32, H); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(cx + 8, cy); g.lineTo(cx + R * 0.55, H); g.lineTo(cx + R * 0.32, H); g.closePath(); g.fill()
  // 발치 잔디 둔덕
  g.fillStyle = '#5aa83c'
  g.beginPath(); g.ellipse(cx, H, R * 0.95, H * 0.09, 0, 0, TAU); g.fill()
  hazeOver(g, W, H, '#dff2ff', 0.1)
}

function shopRowSprite(g, W, H) {
  // 붐힐마을 상점 거리: 지붕·차양·간판·창문·굴뚝이 있는 아기자기한 집 세 채
  const shop = (x, w, h, wall, roof, awn, sign) => {
    const y = H * 0.96
    g.fillStyle = wall
    g.fillRect(x - w / 2, y - h, w, h)
    // 지붕 (둥근 박공)
    g.fillStyle = roof
    g.beginPath()
    g.moveTo(x - w * 0.6, y - h + 2)
    g.quadraticCurveTo(x, y - h - h * 0.52, x + w * 0.6, y - h + 2)
    g.closePath(); g.fill()
    g.fillStyle = tint(roof, -0.25)
    g.fillRect(x - w * 0.6, y - h, w * 1.2, 4)
    // 차양 (줄무늬)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : awn
      g.fillRect(x - w * 0.52 + (i * w * 1.04) / 6, y - h * 0.62, w * 1.04 / 6 + 0.5, h * 0.12)
    }
    // 창문 + 문
    g.fillStyle = '#bfe6ff'
    g.fillRect(x - w * 0.36, y - h * 0.44, w * 0.28, h * 0.24)
    g.strokeStyle = '#2b3f6a'; g.lineWidth = 2; g.strokeRect(x - w * 0.36, y - h * 0.44, w * 0.28, h * 0.24)
    g.fillStyle = '#f6e2b8'
    g.fillRect(x + w * 0.08, y - h * 0.44, w * 0.3, h * 0.44)
    g.strokeRect(x + w * 0.08, y - h * 0.44, w * 0.3, h * 0.44)
    // 간판
    g.fillStyle = sign
    g.strokeStyle = '#1b2a5a'
    g.lineWidth = 2.5
    g.fillRect(x - w * 0.2, y - h * 0.78, w * 0.4, h * 0.1)
    g.strokeRect(x - w * 0.2, y - h * 0.78, w * 0.4, h * 0.1)
    // 굴뚝
    g.fillStyle = tint(wall, -0.3)
    g.fillRect(x + w * 0.28, y - h - h * 0.42, w * 0.09, h * 0.26)
  }
  shop(W * 0.2, W * 0.26, H * 0.6, '#fff1d8', '#e8605a', '#ff8f8a', '#ffe066')
  shop(W * 0.5, W * 0.3, H * 0.72, '#e8f4ff', '#4f9ae0', '#79c0ff', '#ffe066')
  shop(W * 0.79, W * 0.24, H * 0.54, '#f6ffe8', '#59b45a', '#9be08a', '#ffe066')
  // 바닥 화단
  g.fillStyle = '#4f9a3a'
  g.fillRect(0, H * 0.94, W, H * 0.06)
  const r = rng(5)
  for (let i = 0; i < 40; i++) disc(g, r() * W, H * (0.95 + r() * 0.045), 3 + r() * 3, ['#ff8fa8', '#ffe066', '#ffffff'][i % 3])
  hazeOver(g, W, H, '#e6f6ff', 0.1)
}

function archSprite(g, W, H) {
  // 아케이드 입구 아치: 무지개 기둥 + 별 간판 + 전구
  const cx = W / 2
  const base = H * 0.97
  const cols = ['#ff4b5c', '#ffd23f', '#2bd980', '#3b9eff', '#b96bff']
  for (let i = 0; i < 5; i++) {
    g.fillStyle = cols[i]
    g.beginPath()
    g.arc(cx, base - H * 0.1, W * (0.44 - i * 0.055), Math.PI * 1.02, Math.PI * 1.98)
    g.lineWidth = H * 0.055
    g.strokeStyle = cols[i]
    g.stroke()
  }
  g.fillStyle = '#1b3fa8'
  g.fillRect(cx - W * 0.5, base - H * 0.12, W, H * 0.12)
  g.fillStyle = '#ffe066'
  for (let i = 0; i < 9; i++) disc(g, cx - W * 0.4 + i * W * 0.1, base - H * 0.06, 5, '#ffe066')
  // 위쪽 별
  g.fillStyle = '#ffd23f'
  g.strokeStyle = '#1b2a5a'
  g.lineWidth = 3
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? W * 0.045 : W * 0.095
    g.lineTo(cx + Math.cos(a) * rr, base - H * 0.64 + Math.sin(a) * rr)
  }
  g.closePath(); g.fill(); g.stroke()
  hazeOver(g, W, H, '#e6f6ff', 0.1)
}

// ---------- 3D 소품 ----------
// 물풍선 하나 (반투명·광택). y=0 이 중심
function balloonMesh(geo, color, { r = 0.3, opacity = 0.82 } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xdff2ff),
    emissive: new THREE.Color(color).multiplyScalar(0.16),
  })
  const body = new THREE.Mesh(geo, mat)
  body.scale.set(r * 1.0, r * 1.08, r * 1.0)
  const knot = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.3, 8), mat)
  knot.position.y = r * 1.2
  knot.rotation.x = Math.PI
  const g = new THREE.Group()
  g.add(body, knot)
  return g
}

// 중앙 분수대 (물빛 2단 + 물줄기). x,z 는 월드 좌표
function fountain(K) {
  const { root, low } = K
  const g = new THREE.Group()
  const stone = new THREE.MeshStandardMaterial({ color: 0xe7eef8, roughness: 0.75 })
  const deep = new THREE.MeshStandardMaterial({ color: 0x9fc4e8, roughness: 0.8 })
  const water = new THREE.MeshPhysicalMaterial({ color: 0x6cc7ff, roughness: 0.12, metalness: 0, transmission: 0.35, transparent: true, opacity: 0.9, emissive: 0x2a7fb8, emissiveIntensity: 0.35 })
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.35, 0.55, 28), stone)
  basin.position.y = 0.27
  const waterTop = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.02, 0.08, 28), water)
  waterTop.position.y = 0.58
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.1, 8, 28), deep)
  rim.position.y = 0.56
  rim.rotation.x = Math.PI / 2
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1.5, 14), stone)
  column.position.y = 1.2
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.3, 18), stone)
  bowl.position.y = 1.98
  const bowlWater = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.06, 18), water)
  bowlWater.position.y = 2.14
  const spike = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), water)
  spike.position.y = 2.5
  g.add(basin, waterTop, rim, column, bowl, bowlWater, spike)
  for (const m of [basin, waterTop, rim, column, bowl, bowlWater, spike]) { m.castShadow = true; m.receiveShadow = true }
  g.position.set(-8.4, Y0, -7.2)
  root.add(g)
  // 물줄기: 위로 솟았다가 퍼지는 작은 물방울 (낮음 품질에서는 생략)
  const drops = []
  if (!low) {
    const dg = new THREE.SphereGeometry(0.085, 6, 5)
    const dm = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.75, roughness: 0.05, emissive: 0x7fd0ff, emissiveIntensity: 0.4 })
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dg, dm)
      g.add(m)
      drops.push({ m, a: (i / 18) * TAU, ph: (i / 18) * 1.6 })
    }
  }
  K.onUpdate((t) => {
    for (const d of drops) {
      const k = ((t * 0.55 + d.ph) % 1)
      const spread = 1.9 * k
      d.m.position.set(Math.cos(d.a) * spread, 2.55 + Math.sin(k * Math.PI) * 1.15, Math.sin(d.a) * spread)
      d.m.scale.setScalar(0.6 + 0.7 * Math.sin(k * Math.PI))
    }
  })
  return g
}

// 곤돌라가 달린 3D 관람차 (천천히 돈다)
function ferrisWheel(K) {
  const { root, low } = K
  const g = new THREE.Group()
  const steel = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.35, metalness: 0.45 })
  const wheel = new THREE.Group()
  const R = 3.2
  wheel.position.y = 4.6
  const rimMatA = new THREE.MeshStandardMaterial({ color: 0xff4b5c, roughness: 0.4 })
  const rimMatB = new THREE.MeshStandardMaterial({ color: 0x3b9eff, roughness: 0.4 })
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(R, 0.11, 8, 40), rimMatA)
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(R, 0.11, 8, 40), rimMatB)
  r1.position.z = -0.34
  r2.position.z = 0.34
  wheel.add(r1, r2)
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 14), steel)
  hub.rotation.x = Math.PI / 2
  wheel.add(hub)
  const nSpoke = low ? 8 : 16
  const spokeGeo = new THREE.BoxGeometry(0.07, R * 2, 0.07)
  for (let i = 0; i < nSpoke; i++) {
    const s = new THREE.Mesh(spokeGeo, steel)
    s.rotation.z = (i / nSpoke) * Math.PI
    wheel.add(s)
  }
  const cabCols = [0xff4b5c, 0xffd23f, 0x2bd980, 0x3b9eff]
  const cabMats = cabCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }))
  const cabGeo = new THREE.BoxGeometry(0.62, 0.46, 0.5)
  const roofGeo = new THREE.ConeGeometry(0.44, 0.24, 4)
  const cabins = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    const cab = new THREE.Group()
    cab.position.set(Math.cos(a) * R, Math.sin(a) * R, 0)
    const body = new THREE.Mesh(cabGeo, cabMats[i % 4])
    const roof = new THREE.Mesh(roofGeo, cabMats[(i + 2) % 4])
    roof.position.y = 0.34
    roof.rotation.y = Math.PI / 4
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.03), new THREE.MeshStandardMaterial({ color: 0xfff6cf, emissive: 0xffe9a0, emissiveIntensity: 0.5, roughness: 0.3 }))
    win.position.set(0, 0.04, 0.26)
    const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), steel)
    hang.position.y = -0.32
    cab.add(body, roof, win, hang)
    wheel.add(cab)
    cabins.push(cab)
  }
  g.add(wheel)
  // 지지대
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.2, 10), steel)
    leg.position.set(sx * 2.0, 2.6, 0)
    leg.rotation.z = -sx * 0.42
    g.add(leg)
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.32, 20), new THREE.MeshStandardMaterial({ color: 0x2a5fa8, roughness: 0.7 }))
  base.position.y = 0.16
  g.add(base)
  g.position.set(9.6, Y0, -9.4)
  g.rotation.y = -0.5
  root.add(g)
  K.onUpdate((t) => {
    wheel.rotation.z = t * 0.16
    for (const cab of cabins) cab.rotation.z = -wheel.rotation.z // 곤돌라는 늘 수직
  })
  return g
}

// 붐힐 지붕 집(상점) 3D: 벽 + 둥근 박공 지붕 + 차양 + 창문 + 굴뚝
function boomhillShop(K, { x, z, ry = 0, w = 3.4, h = 2.2, wall = '#fff1d8', roof = '#e8605a', awn = '#ff8f8a' }) {
  const { near: B } = K
  box(B, x, 0, z, w, h, w * 0.8, wall, ry)
  // 지붕: 사각뿔 + 넓은 처마
  B.add(new THREE.ConeGeometry(w * 0.78, h * 0.62, 4), roof, { x, y: Y0 + h + h * 0.31, z, ry: ry + Math.PI / 4, sy: 0.9 })
  box(B, x, h - 0.12, z, w + 0.36, 0.16, w * 0.8 + 0.36, tint(roof, -0.2), ry)
  // 차양 (앞면)
  const ax = x + Math.sin(ry) * (w * 0.4 + 0.12)
  const az = z + Math.cos(ry) * (w * 0.4 + 0.12)
  for (let i = 0; i < 6; i++) {
    const off = -w * 0.45 + (i + 0.5) * (w * 0.9 / 6)
    B.add(new THREE.BoxGeometry(w * 0.9 / 6 + 0.01, 0.1, 0.42), i % 2 ? '#ffffff' : awn, { x: ax + Math.cos(ry) * off, y: Y0 + h * 0.62, z: az - Math.sin(ry) * off, ry, rx: 0.22 })
  }
  // 창문 (노란 빛) + 문
  B.add(new THREE.BoxGeometry(w * 0.26, h * 0.3, 0.06), '#ffe9a8', { x: ax + Math.cos(ry) * -w * 0.24, y: Y0 + h * 0.38, z: az - Math.sin(ry) * -w * 0.24, ry })
  B.add(new THREE.BoxGeometry(w * 0.3, h * 0.5, 0.06), '#f6d9a8', { x: ax + Math.cos(ry) * w * 0.22, y: Y0 + h * 0.25, z: az - Math.sin(ry) * w * 0.22, ry })
  // 굴뚝
  box(B, x + w * 0.26, h + h * 0.3, z - w * 0.16, 0.28, 0.9, 0.28, tint(wall, -0.35), ry)
}

// 크아 컬러 블록 담장: 파랑·빨강 블록이 번갈아 놓인 낮은 담
function blockFence(K, degs, radius, { colors = ['#2f8bff', '#ff4a5a', '#ffd23f'], bw = 0.82, bh = 0.62 } = {}) {
  const { near: B } = K
  degs.forEach((deg, i) => {
    const [x, z] = polar(deg, radius)
    box(B, x, 0, z, bw, bh, bw * 0.8, colors[i % colors.length], (deg * Math.PI) / 180)
    // 블록 위 흰 테두리 (레고 블록 느낌)
    box(B, x, bh, z, bw * 0.86, 0.1, bw * 0.66, '#ffffff', (deg * Math.PI) / 180)
    // 위에 박힌 동그란 돌기
    for (const sx of [-0.22, 0.22]) {
      const ox = Math.cos((deg * Math.PI) / 180) * sx
      const oz = -Math.sin((deg * Math.PI) / 180) * sx
      B.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), colors[i % colors.length], { x: x + ox, y: Y0 + bh + 0.14, z: z + oz })
    }
  })
}

function buntingLine(K, { x, z, ry, len, h }) {
  const { near: B } = K
  for (const s of [-1, 1]) B.add(new THREE.CylinderGeometry(0.06, 0.08, h, 6), '#f7fbff', { x: x + Math.cos(ry) * (s * len) / 2, y: Y0 + h / 2, z: z - Math.sin(ry) * (s * len) / 2 })
  B.add(new THREE.BoxGeometry(len, 0.04, 0.04), '#1b2a5a', { x, y: Y0 + h - 0.06, z, ry })
  const cols = ['#2f8bff', '#ff4a5a', '#ffd23f', '#39e0c0', '#ffffff']
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10
    const sag = Math.sin(t * Math.PI) * 0.22
    const px = x + Math.cos(ry) * (t - 0.5) * len
    const pz = z - Math.sin(ry) * (t - 0.5) * len
    B.add(new THREE.ConeGeometry(0.14, 0.3, 4), cols[i % 5], { x: px, y: Y0 + h - 0.2 - sag, z: pz, rx: Math.PI, ry })
  }
}

function scene(K) {
  const { atlas: A, near: B, low, root, own } = K
  const r = rng(888)

  // ---------- 원경: 관람차 · 상점 거리 · 아케이드 아치 ----------
  const wheel = A.sprite(460, 380, ferrisSprite)
  A.put(wheel, 52, 34, 17)
  A.put(wheel, 236, 40, 14, { flip: true })
  const shops = A.sprite(520, 230, shopRowSprite)
  for (const [deg, d, h] of [[-118, 30, 8.4], [-84, 29, 8.0], [-152, 31, 8.2], [104, 30, 8.0], [140, 31, 8.4]]) A.put(shops, deg, d, h)
  const arch = A.sprite(300, 260, archSprite)
  A.put(arch, -32, 30, 9.4)
  A.put(arch, 176, 32, 8.4, { flip: true })

  // ---------- 3D 랜드마크 ----------
  fountain(K)
  ferrisWheel(K)
  boomhillShop(K, { x: -10.4, z: -3.2, ry: 0.5, w: 3.6, h: 2.4, wall: '#fff1d8', roof: '#e8605a', awn: '#ff8f8a' })
  boomhillShop(K, { x: -11.6, z: 3.0, ry: 0.9, w: 3.0, h: 2.2, wall: '#e8f4ff', roof: '#4f9ae0', awn: '#79c0ff' })
  boomhillShop(K, { x: 11.2, z: 3.4, ry: -0.9, w: 3.2, h: 2.3, wall: '#f6ffe8', roof: '#59b45a', awn: '#9be08a' })

  // ---------- 광장 둘레: 블록 담장 · 야자수 · 나무 · 가로등 ----------
  blockFence(K, [-128, -114, -100, -86, -72, -58], 8.2)
  blockFence(K, [52, 66, 80, 94, 108, 122], 8.2, { colors: ['#ff4a5a', '#ffd23f', '#2f8bff'] })
  blockFence(K, [-24, -10, 4, 18, 32], 13.6, { colors: ['#39e0c0', '#2f8bff', '#ffd23f'], bw: 0.92, bh: 0.5 })

  // 야자수: 긴 줄기 + 부채꼴 잎 (열대 아케이드 분위기)
  const palm = (x, z, h, ry = 0) => {
    B.add(new THREE.CylinderGeometry(0.16, 0.26, h, 7), '#a9743f', { x, y: Y0 + h / 2, z, rz: 0.06 })
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + ry
      B.add(new THREE.ConeGeometry(0.34, 1.9, 4), i % 2 ? '#3fae54' : '#2f9448', { x: x + Math.cos(a) * 0.55, y: Y0 + h + 0.1, z: z + Math.sin(a) * 0.55, rz: -Math.sin(a) * 1.25, rx: Math.cos(a) * 1.25, sy: 0.55 })
    }
    for (let i = 0; i < 3; i++) B.add(new THREE.SphereGeometry(0.16, 8, 6), '#8a5a32', { x: x + Math.cos(i * 2.1) * 0.22, y: Y0 + h - 0.16, z: z + Math.sin(i * 2.1) * 0.22 })
  }
  for (const [deg, d, h] of [[-142, 12.4, 5.4], [-96, 10.8, 4.6], [-62, 12.8, 5.0], [64, 12.2, 4.8], [96, 11.4, 5.6], [138, 13.2, 5.0]]) {
    const [x, z] = polar(deg, d)
    palm(x, z, h, deg)
  }
  for (let i = 0; i < 9; i++) {
    const deg = -170 + i * 38
    const [x, z] = polar(deg, 15.5 + (i % 3) * 1.4)
    if (Math.abs(deg) < 40) continue
    roundTree(B, x, z, 3.6 + r() * 1.4, i % 2 ? '#72c838' : '#4fae2c', '#8d5b32')
  }
  for (const [deg, d] of [[-108, 9.6], [-52, 9.4], [58, 9.6], [112, 9.8]]) {
    const [x, z] = polar(deg, d)
    lampPost(B, x, z, 3.2, '#1b2a5a', '#bfeaff')
  }
  // 화단
  for (const [deg, d, n] of [[-120, 17, 12], [120, 16, 10], [20, 18, 10]]) {
    const [x, z] = polar(deg, d)
    for (let i = 0; i < n; i++) {
      const a = r() * TAU
      const dd = Math.sqrt(r()) * 1.6
      B.add(new THREE.IcosahedronGeometry(0.14, 0), ['#ff8fa8', '#ffe066', '#ffffff', '#ff6f8a'][i % 4], { x: x + Math.cos(a) * dd, y: Y0 + 0.14, z: z + Math.sin(a) * dd })
    }
    bush(B, x, z, 0.5, '#4f9a3a')
  }
  // 벤치 (광장 가장자리)
  for (const [deg, d] of [[-66, 8.6], [70, 8.8]]) {
    const [x, z] = polar(deg, d)
    box(B, x, 0.5, z, 1.6, 0.12, 0.5, '#b07a46', (deg * Math.PI) / 180)
    box(B, x, 0.22, z, 1.6, 0.1, 0.5, '#8a5a32', (deg * Math.PI) / 180)
    box(B, x, 0.72, z, 1.6, 0.4, 0.1, '#b07a46', (deg * Math.PI) / 180)
  }
  // 아케이드 부스 (깃발 줄 아래)
  buntingLine(K, { x: -4.2, z: -9.4, ry: 0.25, len: 11, h: 3.6 })
  buntingLine(K, { x: 5.6, z: 6.4, ry: 1.35, len: 9, h: 3.3 })

  // ---------- 떠다니는 반투명 물풍선 ----------
  const balloonGeo = new THREE.SphereGeometry(0.34, 14, 10)
  const balloons = []
  const palette = [0x2f8bff, 0xff4a5a, 0x39e0c0, 0xffd23f]
  for (let i = 0; i < (low ? 6 : 13); i++) {
    const b = balloonMesh(balloonGeo, palette[i % 4], { r: 0.55 + r() * 0.5 })
    const ang = r() * TAU
    const dist = 5.6 + r() * 5.4
    const initY = Y0 + 1.4 + r() * 4.2
    b.position.set(Math.cos(ang) * dist, initY, Math.sin(ang) * dist)
    b.userData = { initY, speed: 0.5 + r() * 0.8, phase: r() * TAU, spin: 0.2 + r() * 0.4 }
    root.add(b)
    balloons.push(b)
  }

  // ---------- 하늘 열기구 ----------
  const hot = new THREE.Group()
  {
    const env = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 14), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45, emissive: 0x6a4a00, emissiveIntensity: 0.2 }))
    env.scale.set(1, 1.15, 1)
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.52, 18, 14), new THREE.MeshStandardMaterial({ color: 0xff4b5c, roughness: 0.45 }))
    stripe.scale.set(0.42, 1.16, 1.02)
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.8 }))
    basket.position.y = -2.0
    for (const sx of [-0.32, 0.32]) for (const sz of [-0.32, 0.32]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0x6b4a2a }))
      rope.position.set(sx, -1.65, sz)
      hot.add(rope)
    }
    hot.add(env, stripe, basket)
    hot.position.set(-13, Y0 + 13.5, -14)
    root.add(hot)
  }
  K.onUpdate((t) => {
    for (const b of balloons) {
      b.position.y = b.userData.initY + Math.sin(t * b.userData.speed + b.userData.phase) * 0.5
      b.rotation.y = t * b.userData.spin + b.userData.phase
    }
    hot.position.x = -13 + Math.sin(t * 0.12) * 2.6
    hot.position.y = Y0 + 13.5 + Math.sin(t * 0.4) * 0.5
    hot.rotation.y = Math.sin(t * 0.16) * 0.3
  })
}

export default { id: 'boomhill', mood, sky, floor, scene }
