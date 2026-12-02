// 붐힐마을 테마 소품 (마을·집 안) — 크리스마스·겨울 테마와 함께 어우러지는 붐힐마을 데코.
//  · 반짝이는 반투명 물풍선(크아 블루/레드) · 붐힐마을 아케이드 간판·배너 · 관람차 · 깃발 줄 · 물방울 파티클
// 전부 기본 도형으로 만든다(이미지 파일 없음). 마을 쪽 소품은 걸어 다니는 길을 막지 않도록 가장자리에만 둔다.
import * as THREE from 'three'

const BLUE = 0x2f8bff
const DEEP = 0x1552c8
const RED = 0xff4d61
const MINT = 0x39e0c0
const GOLD = 0xffd23f
const WHITE = 0xffffff
const NAVY = 0x1b2a5a

// 물풍선 재질: 유리처럼 반짝이는 반투명 (같은 색은 한 번만 만든다)
function balloonMat(track, color, cache) {
  if (!cache.has(color)) {
    cache.set(color, track(new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.82,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xdff2ff),
      emissive: new THREE.Color(color).multiplyScalar(0.18),
    })))
  }
  return cache.get(color)
}

// 물풍선 한 개: 둥근 몸 + 꼭지 + 매듭. y=0 이 바닥(놓을 때는 중심 높이를 직접 준다)
export function makeBalloon(track, { r = 0.3, color = BLUE, cache = new Map() } = {}) {
  const mat = balloonMat(track, color, cache)
  const g = new THREE.Group()
  const body = new THREE.Mesh(track(new THREE.SphereGeometry(r, 18, 14)), mat)
  body.scale.set(1, 1.08, 1)
  body.castShadow = true
  g.add(body)
  const knot = new THREE.Mesh(track(new THREE.ConeGeometry(r * 0.24, r * 0.34, 10)), mat)
  knot.position.y = r * 1.12
  knot.rotation.x = Math.PI
  knot.castShadow = false
  g.add(knot)
  // 물빛 하이라이트 (작은 흰 점)
  const hl = new THREE.Mesh(track(new THREE.SphereGeometry(r * 0.16, 8, 6)), track(new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.85 })))
  hl.position.set(-r * 0.34, r * 0.42, r * 0.72)
  hl.castShadow = false
  g.add(hl)
  return g
}

// 물풍선 다발 조형물 (받침 + 풍선 여러 개)
function balloonCluster(k, track, { x, z, scale = 1, spin = true }) {
  const cache = new Map()
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  // 받침: 파란 물빛 원판 + 물방울 무늬 링
  g.add(k.cyl(1.05 * scale, 0.12 * scale, k.mat(DEEP, { roughness: 0.6 }), 0, 0.06 * scale, 0, { seg: 22 }))
  g.add(k.cyl(0.86 * scale, 0.14 * scale, k.mat(BLUE, { roughness: 0.5 }), 0, 0.16 * scale, 0, { seg: 22 }))
  g.add(k.torus(0.95 * scale, 0.05 * scale, k.glow(MINT, 0.8), 0, 0.2 * scale, 0, Math.PI / 2))
  // 기둥 (물줄기)
  g.add(k.cyl(0.08 * scale, 1.5 * scale, k.glow(0x9fdcff, 0.5, { transparent: true, opacity: 0.75 }), 0, 0.85 * scale, 0, { seg: 10 }))
  const arr = [
    [0, 2.15, 0, 0.42, BLUE],
    [0.45, 1.95, 0.1, 0.32, RED],
    [-0.42, 1.9, -0.12, 0.31, BLUE],
    [0.16, 1.72, -0.4, 0.28, MINT],
    [-0.2, 1.66, 0.38, 0.27, RED],
  ]
  const bobs = []
  for (const [bx, by, bz, br, bc] of arr) {
    const b = makeBalloon(track, { r: br * scale, color: bc, cache })
    b.position.set(bx * scale, by * scale, bz * scale)
    g.add(b)
    bobs.push({ o: b, base: by * scale, ph: Math.random() * 6.28 })
  }
  return {
    group: g,
    update(t) {
      for (const b of bobs) b.o.position.y = b.base + Math.sin(t * 1.6 + b.ph) * 0.06
      if (spin) g.rotation.y = Math.sin(t * 0.25) * 0.35
    },
  }
}

// 크레이지파크 관람차 (작은 장식용): 바퀴 + 곤돌라 + 지지대, 천천히 돈다
function ferrisWheel(k, track, { x, z, r = 2.2 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  const steel = k.mat(0xdfe9f7, { roughness: 0.35, metalness: 0.4 })
  const wheel = new THREE.Group()
  wheel.position.y = r + 1.1
  wheel.rotation.y = Math.PI / 2.4
  // 바퀴 두 겹
  wheel.add(k.torus(r, 0.08, k.mat(BLUE, { roughness: 0.4 }), 0, 0, -0.22, 0))
  wheel.add(k.torus(r, 0.08, k.mat(RED, { roughness: 0.4 }), 0, 0, 0.22, 0))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const spoke = k.box(0.06, r * 2, 0.06, steel, 0, 0, 0)
    spoke.rotation.z = a
    wheel.add(spoke)
    // 곤돌라
    const cab = k.box(0.34, 0.28, 0.34, k.glow([RED, GOLD, MINT, BLUE][i % 4], 0.5), Math.cos(a) * r, Math.sin(a) * r, 0)
    wheel.add(cab)
  }
  wheel.add(k.ball(0.18, k.glow(GOLD, 0.9), 0, 0, 0))
  g.add(wheel)
  // 지지대
  for (const s of [-1, 1]) {
    const leg = k.cyl(0.07, r + 1.2, steel, s * r * 0.62, (r + 1.1) / 2, 0, { seg: 8 })
    leg.rotation.z = s * 0.5
    g.add(leg)
  }
  g.add(k.box(1.8, 0.16, 1.2, k.mat(DEEP, { roughness: 0.7 }), 0, 0.08, 0))
  return { group: g, update(t) { wheel.rotation.z = t * 0.12 } }
}

// 깃발 줄 (두 기둥 사이 삼각 깃발)
function bunting(k, track, { x, z, len = 5, h = 2.6, ry = 0 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = ry
  for (const s of [-1, 1]) g.add(k.cyl(0.05, h, k.mat(WHITE, { roughness: 0.6 }), (s * len) / 2, h / 2, 0, { seg: 6 }))
  // 줄 (얇은 상자)
  g.add(k.box(len, 0.03, 0.03, k.mat(NAVY), 0, h - 0.05, 0, { shadow: false }))
  const cols = [BLUE, RED, GOLD, MINT, WHITE]
  const n = 9
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const px = (t - 0.5) * len
    const sag = Math.sin(Math.PI * t) * 0.18
    const fl = k.cone(0.12, 0.26, k.mat(cols[i % cols.length], { roughness: 0.7 }), px, h - 0.18 - sag, 0, 4)
    fl.rotation.x = Math.PI
    fl.castShadow = false
    g.add(fl)
  }
  return g
}

// 아케이드 부스: 줄무늬 천막 + 간판 + 전구
function arcadeBooth(k, track, { x, z, ry = 0 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = ry
  // 기둥 네 개
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(k.cyl(0.07, 2.1, k.mat(WHITE, { roughness: 0.6 }), sx * 0.95, 1.05, sz * 0.75, { seg: 6 }))
  // 천막 (빨강·흰 줄무늬)
  for (let i = 0; i < 8; i++) {
    const w = 2.15 / 8
    g.add(k.box(w, 0.12, 1.8, k.mat(i % 2 ? WHITE : RED, { roughness: 0.8 }), -1.075 + w * (i + 0.5), 2.16, 0, { shadow: false }))
  }
  g.add(k.box(2.2, 0.5, 0.14, k.mat(DEEP), 0, 2.55, 0.7)) // 간판 판
  // 간판 글자는 작은 네모 블록으로 'BOOMHILL' 느낌만 낸다
  const letters = [BLUE, GOLD, MINT, GOLD, RED, BLUE, GOLD, MINT]
  for (let i = 0; i < 8; i++) g.add(k.box(0.14, 0.2, 0.06, k.glow(letters[i], 0.7), -0.77 + i * 0.22, 2.55, 0.78, { shadow: false }))
  // 전구 줄
  for (let i = 0; i < 7; i++) g.add(k.ball(0.07, k.glow([GOLD, MINT, BLUE][i % 3], 1.0), -0.9 + i * 0.3, 2.05, 0.78))
  // 카운터 (물풍선 상자)
  g.add(k.box(1.8, 0.75, 0.6, k.mat(BLUE, { roughness: 0.55 }), 0, 0.37, 0.45))
  g.add(k.box(1.86, 0.1, 0.66, k.mat(WHITE), 0, 0.78, 0.45, { shadow: false }))
  return g
}


// 물풍선 바구니: 나무 통에 물풍선을 수북이 담아 둔 소품 (마당·집 안 공용)
function balloonBasket(k, track, { x, z, scale = 1, ry = 0 }) {
  const cache = new Map()
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = ry
  g.add(k.cyl(0.52 * scale, 0.42 * scale, k.mat(0x9a6b3f, { roughness: 0.85 }), 0, 0.21 * scale, 0, { seg: 18, rb: 0.42 * scale }))
  g.add(k.torus(0.5 * scale, 0.035 * scale, k.mat(0x6f4a2a), 0, 0.4 * scale, 0, Math.PI / 2))
  const cols = [BLUE, RED, MINT, GOLD, BLUE]
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const b = makeBalloon(track, { r: 0.19 * scale, color: cols[i], cache })
    b.position.set(Math.cos(a) * 0.22 * scale, 0.36 * scale + (i % 2) * 0.1 * scale, Math.sin(a) * 0.22 * scale)
    g.add(b)
  }
  return g
}

// 물방울 파티클: 위로 둥실둥실 떠오르는 물방울 (군데군데)
export function makeDroplets(track, { box, n = 40, size = 0.16, color = 0x9fdcff, seed = 71 }) {
  let a = seed
  const rnd = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)
  const pos = new Float32Array(n * 3)
  const speeds = new Float32Array(n)
  const phases = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    pos[i * 3] = box[0] + rnd() * (box[1] - box[0])
    pos[i * 3 + 1] = box[2] + rnd() * (box[3] - box[2])
    pos[i * 3 + 2] = box[4] + rnd() * (box[5] - box[4])
    speeds[i] = 0.25 + rnd() * 0.45
    phases[i] = rnd() * 6.28
  }
  const geo = track(new THREE.BufferGeometry())
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const tex = track((() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const x = c.getContext('2d')
    const gr = x.createRadialGradient(16, 16, 1, 16, 16, 15)
    gr.addColorStop(0, 'rgba(255,255,255,0.95)')
    gr.addColorStop(0.45, 'rgba(190,236,255,0.55)')
    gr.addColorStop(1, 'rgba(150,220,255,0)')
    x.fillStyle = gr
    x.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(c)
  })())
  const mat = track(new THREE.PointsMaterial({ map: tex, color, size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.renderOrder = 6
  return {
    points,
    update(t) {
      for (let i = 0; i < n; i++) {
        let y = pos[i * 3 + 1] + speeds[i] * 0.25 * Math.sin(t * speeds[i] + phases[i])
        // 위아래로 둥실거리며 아주 천천히 떠오른다
        pos[i * 3 + 1] = Math.min(box[3], y + 0.06 * Math.sin(t * 0.7 + phases[i]))
      }
      geo.attributes.position.needsUpdate = true
      mat.opacity = 0.55 + 0.3 * Math.sin(t * 1.7)
    },
  }
}

// ---------- 마을 ----------
// 겨울·크리스마스 마을 한가운데에 붐힐마을 포인트를 더한다: 분수 광장 옆 물풍선 조형물, 아케이드 부스, 관람차, 깃발, 물빛 조명
export function buildBoomhillVillage(k, { track = (o) => o } = {}) {
  const g = new THREE.Group()
  const upd = []

  // 1) 광장 동쪽: 물풍선 조형물
  const cl1 = balloonCluster(k, track, { x: 4.9, z: 3.4, scale: 1 })
  g.add(cl1.group); upd.push(cl1.update)
  const cl2 = balloonCluster(k, track, { x: -4.9, z: 3.6, scale: 0.78 })
  g.add(cl2.group); upd.push(cl2.update)

  // 2) 광장 북동쪽에서 천천히 도는 관람차 (크레이지파크)
  const fw = ferrisWheel(k, track, { x: 10.5, z: -2.5, r: 2.0 })
  g.add(fw.group); upd.push(fw.update)

  // 2-1) 마당 물풍선 바구니 두 개 (분수 옆·길가)
  g.add(balloonBasket(k, track, { x: 2.6, z: 4.9, scale: 1 }))
  g.add(balloonBasket(k, track, { x: -2.9, z: 5.4, scale: 0.82, ry: 0.6 }))

  // 2-2) 거대 루찌 코인 조형물 (광장 서쪽)
  const lu = lucciStatue(k, track, { x: -5.4, z: -7.0 })
  g.add(lu.group); upd.push(lu.update)

  // 2-3) 크아 컬러 블록 담장 (광장 둘레 세 구간 — 길이 지나가는 자리는 비운다)
  g.add(blockWall(k, track, { r: 7.1, a0: -135, a1: -108, n: 6 }))
  g.add(blockWall(k, track, { r: 7.1, a0: -66, a1: -40, n: 6 }))
  g.add(blockWall(k, track, { r: 8.4, a0: 100, a1: 126, n: 6, scale: 0.9 }))

  // 2-4) 크아 아이템 박스 (물음표·바늘·물풍선)
  g.add(itemBox(k, track, { x: -8.6, z: 2.4, ry: 0.6 }))
  g.add(itemBox(k, track, { x: 7.0, z: -6.2, ry: -0.5, scale: 0.9 }))

  // 2-5) 다오·배찌 컬러 눈사람 + 스노우볼 (겨울 + 붐힐 캐릭터 색)
  g.add(hoodSnowman(k, track, { x: 2.4, z: -7.6, ry: -0.4, hood: '#2F7BFF', suit: '#2F7BFF' }))
  g.add(hoodSnowman(k, track, { x: 3.5, z: -7.1, ry: 0.3, hood: '#FF4D5E', suit: '#FF4D5E', scale: 0.92 }))
  g.add(snowGlobe(k, track, { x: 5.2, z: 5.0, scale: 1.1 }))

  // 3) 아케이드 부스 (서쪽, 상점 쪽)
  g.add(arcadeBooth(k, track, { x: -10.6, z: 5.2, ry: 0.5 }))

  // 4) 깃발 줄: 광장 남쪽과 동쪽 길에 두 줄
  g.add(bunting(k, track, { x: 0, z: 6.6, len: 7.2, h: 2.9 }))
  g.add(bunting(k, track, { x: 7.2, z: 2.0, len: 5.6, h: 2.7, ry: Math.PI / 2 }))

  // 5) 크아 블루·민트 포인트 조명: 광장 둘레에 물빛 등
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2
    const x = Math.cos(a) * 6.9
    const z = Math.sin(a) * 6.9
    const col = i % 2 ? MINT : BLUE
    g.add(k.cyl(0.05, 1.5, k.mat(NAVY, { roughness: 0.6 }), x, 0.75, z, { seg: 6 }))
    g.add(k.ball(0.16, k.glow(col, 1.1), x, 1.55, z))
    const halo = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.34, 12, 10)),
      track(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
    )
    halo.position.set(x, 1.55, z)
    g.add(halo)
  }

  // 6) 물방울이 떠다니는 파티클 (광장 위)
  const dr = makeDroplets(track, { box: [-9, 9, 0.4, 5.2, -6, 9], n: 70, size: 0.22, seed: 33 })
  g.add(dr.points); upd.push(dr.update)

  return { group: g, update(t) { for (const f of upd) f(t) } }
}

// ---------- 집 안 ----------
// 내 집 실내: 창가·러그 위에 반투명 물풍선, 벽에 붐힐 아케이드 배너와 간판, 물방울 파티클
export function buildBoomhillHouse(k, { hx, hz, track = (o) => o } = {}) {
  const g = new THREE.Group()
  const upd = []
  const cache = new Map()

  // 러그 가장자리에 물풍선 세 개 (자를 붙인 것처럼 바닥에 놓는다)
  const spots = [[-2.4, 0.34, 2.2, RED], [2.6, 0.34, 3.4, BLUE], [3.1, 0.28, 1.2, MINT]]
  for (const [x, y, z, c] of spots) {
    const b = makeBalloon(track, { r: y, color: c, cache })
    b.position.set(x, y, z)
    b.rotation.z = 0.18
    g.add(b)
  }
  // 옷장 옆에 매달린 물풍선 다발 (천장에서 실처럼)
  const bunch = new THREE.Group()
  bunch.position.set(hx - 1.4, 2.5, -3.4)
  for (let i = 0; i < 4; i++) {
    const b = makeBalloon(track, { r: 0.16, color: [BLUE, RED, MINT, GOLD][i], cache })
    b.position.set((i - 1.5) * 0.22, -i * 0.1, 0)
    bunch.add(b)
  }
  g.add(bunch)

  // 뒤 벽 배너: 붐힐마을 아케이드 (파란 판 + 노란 테두리 + 전구)
  const banner = new THREE.Group()
  banner.position.set(0, 2.95, -hz + 0.12)
  banner.add(k.box(3.4, 0.72, 0.08, k.mat(DEEP, { roughness: 0.6 }), 0, 0, 0))
  banner.add(k.box(3.5, 0.08, 0.1, k.glow(GOLD, 0.8), 0, 0.38, 0, { shadow: false }))
  banner.add(k.box(3.5, 0.08, 0.1, k.glow(GOLD, 0.8), 0, -0.38, 0, { shadow: false }))
  const word = [BLUE, GOLD, MINT, GOLD, RED, BLUE, GOLD, MINT, GOLD, BLUE]
  for (let i = 0; i < word.length; i++) banner.add(k.box(0.16, 0.24, 0.05, k.glow(word[i], 0.85), -0.98 + i * 0.22, 0.02, 0.06, { shadow: false }))
  for (let i = 0; i < 6; i++) banner.add(k.ball(0.06, k.glow([GOLD, MINT][i % 2], 1.0), -1.5 + i * 0.6, 0.45, 0.06))
  g.add(banner)

  // 왼쪽 벽 포스터: 물풍선 그림 (파란 바탕 + 풍선 모양 + 리본)
  const poster = new THREE.Group()
  poster.position.set(-hx + 0.14, 1.9, 2.9)
  poster.rotation.y = Math.PI / 2
  poster.add(k.box(1.5, 1.9, 0.06, k.mat(0xf4f9ff, { roughness: 0.9 }), 0, 0, 0))
  poster.add(k.box(1.34, 1.6, 0.04, k.mat(0x1f6fe0, { roughness: 0.7 }), 0, 0.06, 0.04, { shadow: false }))
  const pb = makeBalloon(track, { r: 0.28, color: BLUE, cache })
  pb.position.set(0, 0.34, 0.12)
  poster.add(pb)
  poster.add(k.box(0.9, 0.12, 0.03, k.glow(GOLD, 0.9), 0, -0.55, 0.1, { shadow: false }))
  g.add(poster)

  // 붐힐 러그 (문 앞) + 책상 위 미니 인형뽑기 기계 + 벽 포스터 (관람차)
  g.add(boomhillRug(k, { x: 0, z: 3.6, r: 1.3 }))
  g.add(miniClaw(k, { x: 2.5, y: 1.13, z: -6.25, ry: -0.25, scale: 1 }))
  g.add(boomhillPoster(k, { x: -hx + 0.14, y: 2.55, z: 0.9, ry: Math.PI / 2 }))

  // 물방울 파티클: 방 안을 둥실둥실
  const dr = makeDroplets(track, { box: [-hx + 0.8, hx - 0.8, 0.6, 3.2, -hz + 0.8, hz - 1.2], n: 34, size: 0.1, seed: 57 })
  g.add(dr.points); upd.push(dr.update)

  // 물풍선이 살짝 흔들리게
  upd.push((t) => {
    bunch.rotation.z = Math.sin(t * 1.1) * 0.12
    bunch.position.y = 2.5 + Math.sin(t * 1.5) * 0.03
  })

  return { group: g, update(t) { for (const f of upd) f(t) } }
}

// ---------- 2026-12: 넥슨 IP 요소 확대 ----------
// 크아 컬러 블록 담장: 파랑·빨강 블록에 흰 테두리와 위쪽 돌기. a0~a1(도) 원호를 따라 놓는다
function blockWall(k, track, { r = 7.2, a0 = 0, a1 = 60, n = 7, scale = 1 }) {
  const g = new THREE.Group()
  const cols = [BLUE, RED, GOLD, MINT]
  for (let i = 0; i < n; i++) {
    const a = ((a0 + ((a1 - a0) * (i + 0.5)) / n) * Math.PI) / 180
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    const w = 0.86 * scale
    const h = 0.6 * scale
    const b = k.box(w, h, w * 0.82, k.mat(cols[i % 4], { roughness: 0.55 }), x, h / 2, z)
    b.rotation.y = -a
    g.add(b)
    const cap = k.box(w * 0.9, 0.1 * scale, w * 0.72, k.mat(WHITE), x, h + 0.03, z)
    cap.rotation.y = -a
    g.add(cap)
    for (const off of [-0.24, 0.24]) {
      const sx = Math.cos(-a) * off
      const sz = Math.sin(-a) * off
      g.add(k.cyl(0.1 * scale, 0.1 * scale, k.mat(cols[i % 4]), x + sx, h + 0.12 * scale, z + sz, { seg: 10 }))
    }
  }
  return g
}

// 크아 아이템 박스: 노란 상자 + 물음표 + 위로 솟은 바늘 + 옆에 놓인 물풍선
function itemBox(k, track, { x, z, ry = 0, scale = 1 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = ry
  const s = scale
  g.add(k.box(1.1 * s, 1.0 * s, 1.1 * s, k.mat('#FFC93C', { roughness: 0.5 }), 0, 0.5 * s, 0))
  g.add(k.box(1.16 * s, 0.14 * s, 1.16 * s, k.mat('#F2A71B'), 0, 1.02 * s, 0, { shadow: false }))
  g.add(k.box(1.16 * s, 0.1 * s, 1.16 * s, k.mat('#F2A71B'), 0, 0.16 * s, 0, { shadow: false }))
  // 물음표 (작은 상자 세 개로)
  g.add(k.box(0.18 * s, 0.42 * s, 0.06, k.glow(NAVY, 0.35), 0, 0.66 * s, 0.56 * s * 0.98, { shadow: false }))
  g.add(k.box(0.4 * s, 0.16 * s, 0.06, k.glow(NAVY, 0.35), 0.1 * s, 0.86 * s, 0.56 * s * 0.98, { shadow: false }))
  g.add(k.box(0.16 * s, 0.16 * s, 0.06, k.glow(NAVY, 0.35), 0, 0.32 * s, 0.56 * s * 0.98, { shadow: false }))
  // 바늘 (크아 필수 아이템): 은색 막대 + 파란 손잡이 + 실
  const needle = k.cyl(0.03 * s, 1.15 * s, k.mat('#DCE6F5', { roughness: 0.25, metalness: 0.5 }), 0.42 * s, 1.55 * s, -0.2 * s, { seg: 8 })
  needle.rotation.z = 0.32
  g.add(needle)
  g.add(k.ball(0.11 * s, k.glow(RED, 0.25), 0.25 * s, 2.08 * s, -0.2 * s))
  g.add(k.torus(0.16 * s, 0.02 * s, k.mat('#E6F2FF'), 0.25 * s, 2.22 * s, -0.2 * s, 0))
  // 옆에 놓인 물풍선
  const cache = new Map()
  const b = makeBalloon(track, { r: 0.26 * s, color: BLUE, cache })
  b.position.set(-0.78 * s, 0.26 * s, 0.3 * s)
  g.add(b)
  return g
}

// 거대 루찌 코인 조형물: 받침 + 금화(별 문양)가 천천히 돈다
function lucciStatue(k, track, { x, z }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.add(k.cyl(1.0, 0.22, k.mat(DEEP, { roughness: 0.6 }), 0, 0.11, 0, { seg: 22 }))
  g.add(k.cyl(0.72, 0.26, k.mat('#E6F2FF', { roughness: 0.4 }), 0, 0.3, 0, { seg: 20 }))
  g.add(k.cyl(0.3, 1.5, k.mat('#DCE6F5', { roughness: 0.3, metalness: 0.4 }), 0, 1.1, 0, { seg: 12 }))
  const coin = new THREE.Group()
  coin.position.y = 2.3
  coin.add(k.cyl(0.78, 0.16, k.mat(GOLD, { roughness: 0.28, metalness: 0.45, emissive: 0x6a4a00, emissiveIntensity: 0.25 }), 0, 0, 0, { seg: 26, rx: Math.PI / 2 }))
  coin.add(k.cyl(0.6, 0.2, k.mat('#FFE885', { roughness: 0.3, metalness: 0.35 }), 0, 0, 0, { seg: 24, rx: Math.PI / 2 }))
  // 별 문양 (작은 조각 여섯 개)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    coin.add(k.box(0.16, 0.16, 0.06, k.glow('#C99A1F', 0.4), Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.11, { shadow: false }))
  }
  coin.add(k.ball(0.12, k.glow('#C99A1F', 0.3), 0, 0, 0.13))
  g.add(coin)
  return { group: g, update(t) { coin.rotation.y = t * 0.9 } }
}

// 다오·배찌 컬러 눈사람: 후드를 쓴 눈사람 (파랑 = 다오, 빨강 = 배찌)
function hoodSnowman(k, track, { x, z, ry = 0, hood = BLUE, suit = BLUE, scale = 1 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = ry
  const s = scale
  const snow = k.mat(WHITE, { roughness: 1 })
  g.add(k.ball(0.52 * s, snow, 0, 0.48 * s, 0))
  g.add(k.ball(0.38 * s, snow, 0, 1.16 * s, 0))
  g.add(k.ball(0.3 * s, snow, 0, 1.7 * s, 0))
  // 후드 (머리를 감싸는 둥근 덮개) + 귀
  g.add(k.ball(0.33 * s, k.mat(hood, { roughness: 0.7 }), 0, 1.74 * s, -0.03 * s))
  for (const sx of [-1, 1]) g.add(k.ball(0.1 * s, k.mat(hood, { roughness: 0.7 }), sx * 0.3 * s, 1.7 * s, 0))
  // 얼굴 패치
  g.add(k.ball(0.235 * s, k.mat('#FBE5D6', { roughness: 0.9 }), 0, 1.68 * s, 0.13 * s))
  const dark = k.mat(NAVY)
  for (const sx of [-1, 1]) g.add(k.ball(0.035 * s, dark, sx * 0.08 * s, 1.72 * s, 0.33 * s))
  const nose = k.cone(0.04 * s, 0.2 * s, k.mat('#FF8A1F'), 0, 1.63 * s, 0.36 * s, 8)
  nose.rotation.x = Math.PI / 2
  g.add(nose)
  // 목도리 + 단추 + 팔
  g.add(k.torus(0.3 * s, 0.07 * s, k.mat(suit), 0, 1.4 * s, 0, Math.PI / 2))
  for (let i = 0; i < 3; i++) g.add(k.ball(0.035 * s, dark, 0, 1.2 * s - i * 0.18 * s, 0.36 * s))
  for (const sx of [-1, 1]) {
    const arm = k.cyl(0.025 * s, 0.5 * s, k.mat('#8A5A32'), sx * 0.52 * s, 1.16 * s, 0, { seg: 5 })
    arm.rotation.z = sx * 1.0
    g.add(arm)
  }
  return g
}

// 스노우볼: 유리 돔 속에 작은 트리·물풍선·눈
function snowGlobe(k, track, { x, z, scale = 1 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  const s = scale
  g.add(k.cyl(0.52 * s, 0.2 * s, k.mat('#B07A46', { roughness: 0.7 }), 0, 0.32 * s, 0, { seg: 18 }))
  g.add(k.cyl(0.46 * s, 0.22 * s, k.mat(GOLD, { roughness: 0.4, metalness: 0.3 }), 0, 0.2 * s, 0, { seg: 18 }))
  const dome = new THREE.Mesh(
    k.geo(`globe${s}`, () => new THREE.SphereGeometry(0.5 * s, 18, 12)),
    k.mat('#BFE9FF', { transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0.1 }),
  )
  dome.position.y = 0.78 * s
  g.add(dome)
  g.add(k.cyl(0.06 * s, 0.24 * s, k.mat('#7A4A2A'), 0, 0.62 * s, 0, { seg: 6 }))
  g.add(k.cone(0.24 * s, 0.42 * s, k.mat('#1F7A46'), 0, 0.9 * s, 0, 10))
  g.add(k.cone(0.17 * s, 0.3 * s, k.mat('#27904F'), 0, 1.06 * s, 0, 10))
  g.add(k.ball(0.05 * s, k.glow(GOLD, 0.8), 0, 1.24 * s, 0))
  for (const [bx, bz, c] of [[0.24, 0.14, RED], [-0.22, -0.12, BLUE], [0.1, -0.24, MINT]]) g.add(k.ball(0.07 * s, k.mat(c, { transparent: true, opacity: 0.85 }), bx * s, 0.66 * s, bz * s))
  return g
}

// 집 안: 붐힐 러그 (물풍선 문양 둥근 카펫)
function boomhillRug(k, { x = 0, z = 2.6, r = 1.5 }) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.add(k.cyl(r, 0.04, k.mat('#1B4BB0', { roughness: 0.95 }), 0, 0.02, 0, { shadow: false }))
  g.add(k.cyl(r * 0.82, 0.05, k.mat('#2F7BFF', { roughness: 0.95 }), 0, 0.035, 0, { shadow: false }))
  g.add(k.cyl(r * 0.5, 0.06, k.mat('#E8F6FF', { roughness: 0.95 }), 0, 0.05, 0, { shadow: false }))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    g.add(k.ball(0.11, k.mat(i % 2 ? RED : MINT, { roughness: 0.9 }), Math.cos(a) * r * 0.66, 0.07, Math.sin(a) * r * 0.66))
  }
  return g
}

// 집 안: 미니 인형뽑기 기계 (책상·선반 위). 유리 상자 + 집게 + 인형 세 마리
function miniClaw(k, { x, y, z, ry = 0, scale = 1 }) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = ry
  const s = scale
  g.add(k.box(0.62 * s, 0.1 * s, 0.5 * s, k.mat(DEEP), 0, 0.05 * s, 0))
  g.add(k.box(0.62 * s, 0.12 * s, 0.5 * s, k.mat(BLUE), 0, 0.66 * s, 0))
  const glass = new THREE.Mesh(k.geo(`miniGlass${s}`, () => new THREE.BoxGeometry(0.58 * s, 0.5 * s, 0.46 * s)), k.mat('#DFF2FF', { transparent: true, opacity: 0.3, roughness: 0.1 }))
  glass.position.y = 0.36 * s
  g.add(glass)
  // 집게
  g.add(k.cyl(0.012 * s, 0.2 * s, k.mat('#C9CED6'), 0, 0.5 * s, 0, { seg: 6 }))
  for (const a of [-0.5, 0.5]) {
    const arm = k.box(0.02 * s, 0.14 * s, 0.02 * s, k.mat('#C9CED6'), Math.sin(a) * 0.06 * s, 0.36 * s, Math.cos(a) * 0.06 * s)
    arm.rotation.z = a
    g.add(arm)
  }
  // 인형 세 마리 (물풍선 색)
  for (const [dx, dz, c] of [[-0.14, 0.06, BLUE], [0.12, 0.02, RED], [0.0, -0.14, GOLD]]) {
    g.add(k.ball(0.075 * s, k.mat(c), dx * s, 0.15 * s, dz * s))
    g.add(k.ball(0.05 * s, k.mat('#FBE5D6'), dx * s, 0.24 * s, dz * s))
  }
  return g
}

// 집 안: 붐힐 아케이드 포스터 2호 (관람차 그림 + 글자 블록)
function boomhillPoster(k, { x, y, z, ry = 0 }) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = ry
  g.add(k.box(1.5, 1.9, 0.06, k.mat('#FFF6DE', { roughness: 0.9 }), 0, 0, 0))
  g.add(k.box(1.34, 1.72, 0.04, k.mat('#1B3FA8', { roughness: 0.8 }), 0, 0.02, 0.04, { shadow: false }))
  // 관람차
  g.add(k.torus(0.36, 0.03, k.mat('#BFE8FF'), 0, 0.28, 0.08, 0))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const spoke = k.box(0.02, 0.72, 0.02, k.mat('#BFE8FF'), 0, 0.28, 0.08, { shadow: false })
    spoke.rotation.z = a
    g.add(spoke)
    g.add(k.ball(0.05, k.mat([RED, GOLD, MINT, BLUE][i % 4]), Math.cos(a) * 0.36, 0.28 + Math.sin(a) * 0.36, 0.1))
  }
  g.add(k.ball(0.07, k.glow('#FFE066', 0.6), 0, 0.28, 0.1))
  g.add(k.box(1.0, 0.1, 0.03, k.glow(GOLD, 0.7), 0, -0.62, 0.08, { shadow: false }))
  g.add(k.box(0.72, 0.08, 0.03, k.glow(MINT, 0.6), 0, -0.76, 0.08, { shadow: false }))
  return g
}
