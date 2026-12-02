// 마을 건물 5채 + 집 안 모습. 건물마다 모양이 다르다. 모두 기본 도형(상자·원통·원뿔·구)으로 만들고 재질은 공용으로 쓴다.
// 로컬 좌표: 건물 중심이 (0,0,0), 폭 w 는 x, 깊이 d 는 z, 앞면(문)은 +z. 호출하는 쪽이 facing 에 맞춰 돌린다.
import * as THREE from 'three'
import { HOUSE } from './layout.js?v=16'
import { makeSignTexture, makeLabelSprite } from './labels.js?v=16'

export function createKit({ track, labels = [] }) {
  const mats = new Map()
  const mat = (color, o = {}) => {
    const k = `${color}|${JSON.stringify(o)}`
    if (!mats.has(k)) mats.set(k, track(new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o })))
    return mats.get(k)
  }
  const glow = (color, i = 0.6, o = {}) => mat(color, { emissive: color, emissiveIntensity: i, roughness: 0.4, ...o })
  const geoms = new Map()
  const geo = (key, make) => { if (!geoms.has(key)) geoms.set(key, track(make())); return geoms.get(key) }
  const box = (w, h, d, material, x = 0, y = 0, z = 0, o = {}) => {
    const m = new THREE.Mesh(geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material)
    m.position.set(x, y, z)
    m.castShadow = o.shadow !== false
    m.receiveShadow = true
    return m
  }
  const cyl = (r, h, material, x = 0, y = 0, z = 0, o = {}) => {
    const m = new THREE.Mesh(geo(`c${r}|${o.rb ?? r}|${h}|${o.seg ?? 20}`, () => new THREE.CylinderGeometry(r, o.rb ?? r, h, o.seg ?? 20)), material)
    m.position.set(x, y, z)
    if (o.rx) m.rotation.x = o.rx
    if (o.rz) m.rotation.z = o.rz
    m.castShadow = o.shadow !== false
    m.receiveShadow = true
    return m
  }
  const cone = (r, h, material, x = 0, y = 0, z = 0, seg = 20) => {
    const m = new THREE.Mesh(geo(`k${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), material)
    m.position.set(x, y, z)
    m.castShadow = true
    return m
  }
  const ball = (r, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 14, 10)), material)
    m.position.set(x, y, z)
    m.castShadow = true
    return m
  }
  const torus = (r, tube, material, x = 0, y = 0, z = 0, rx = 0) => {
    const m = new THREE.Mesh(geo(`t${r}|${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 28)), material)
    m.position.set(x, y, z)
    m.rotation.x = rx
    return m
  }
  // 삼각 기둥(박공): 단면은 x-y 평면의 삼각형(폭 w, 높이 h), z 방향으로 depth 만큼 길다. 가운데가 z=0
  const gable = (w, h, depth, material, x = 0, y = 0, z = 0) => {
    const g = geo(`g${w}|${h}|${depth}`, () => {
      const sh = new THREE.Shape()
      sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.closePath()
      const e = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false })
      e.translate(0, 0, -depth / 2)
      return e
    })
    const m = new THREE.Mesh(g, material)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
  const plane = (w, h, material, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo(`p${w}|${h}`, () => new THREE.PlaneGeometry(w, h)), material)
    m.position.set(x, y, z)
    m.rotation.y = ry
    return m
  }
  // 간판: 판 비율(aspect)대로 캔버스를 만든다 (예전엔 비율이 달라 글자가 늘어났다). 글꼴이 늦게 올라오면 labels.js 가 다시 그린다
  const signMat = (text, sub, bg = '#fff6ea', fg = '#2b2140', aspect = 2.67, icon = '') => track(new THREE.MeshBasicMaterial({ map: track(makeSignTexture(text, sub, bg, fg, aspect, icon)), transparent: true, toneMapped: false }))
  const sign = (w, h, text, sub, bg, fg, x, y, z, icon = '') => plane(w, h, signMat(text, sub, bg, fg, w / h, icon), x, y, z)
  // 어느 각도에서도 보이는 이름표(화면에서 늘 같은 크기). village3d 가 매 프레임 크기를 맞춘다
  const label = (text, sub, o, x, y, z) => { const sp = makeLabelSprite(text, sub, { ...o, track }); sp.position.set(x, y, z); labels.push(sp); return sp }
  return { mat, glow, box, cyl, cone, ball, torus, gable, plane, signMat, sign, label, geo, labels }
}

// 문 + 문틀 + 문 앞 매트 (모든 건물 공통 요소, 색만 다르게)
function door(k, g, z, { color = 0x5a3a2a, frame = 0xfff4e0, w = 1.7, h = 2.5, arch = false } = {}) {
  g.add(k.box(w + 0.5, h + 0.35, 0.16, k.mat(frame), 0, (h + 0.35) / 2, z))
  g.add(k.box(w, h, 0.2, k.mat(color), 0, h / 2, z + 0.03))
  if (arch) g.add(k.cyl(w / 2, 0.2, k.mat(color), 0, h, z + 0.03, { rx: Math.PI / 2, seg: 16 }))
  g.add(k.ball(0.09, k.glow(0xffd23c, 0.5), w * 0.32, h * 0.46, z + 0.16))
}

// ---------------- 인형뽑기방 ----------------
function buildArcade(b, k) {
  const g = new THREE.Group()
  const { w, d, h } = b
  g.add(k.box(w + 0.4, 0.5, d + 0.4, k.mat(0x5a2a6a), 0, 0.25, 0)) // 받침
  g.add(k.box(w, h, d, k.mat(b.wall), 0, h / 2 + 0.25, 0))
  g.add(k.box(w + 0.5, 0.6, d + 0.5, k.mat(b.roof), 0, h + 0.55, 0)) // 난간 지붕
  g.add(k.box(w - 0.6, 0.4, d - 0.6, k.mat(0x6d2380), 0, h + 0.95, 0))
  // 입구 위 큰 간판 + 전구 테두리
  const sz = d / 2 + 0.3
  g.add(k.box(7.4, 1.7, 0.5, k.mat(0x2b1f3d), 0, 4.0, sz))
  g.add(k.sign(7.1, 1.45, b.name.ko, b.sub.ko, '#ff9ccf', '#ffffff', 0, 4.0, sz + 0.27, '🎮'))
  const bulbM = k.glow(0xfff1a0, 0.9)
  for (let i = 0; i < 16; i++) {
    const x = -3.6 + (7.2 * i) / 15
    g.add(k.ball(0.11, bulbM, x, 4.95, sz + 0.2), k.ball(0.11, bulbM, x, 3.05, sz + 0.2))
  }
  // 줄무늬 차양
  for (let i = 0; i < 7; i++) {
    const a = k.box(1.15, 0.12, 1.6, k.mat(i % 2 ? 0xffffff : 0xff4d88), -3.45 + i * 1.15, 3.0, d / 2 + 0.8)
    a.rotation.x = 0.32
    g.add(a)
  }
  door(k, g, d / 2 + 0.03, { color: 0x3b1f4d, w: 1.9, h: 2.5 })
  g.add(k.box(2.4, 0.04, 1.2, k.glow(0xffd166, 0.5), 0, 0.28, d / 2 + 1.0, { shadow: false }))
  // 둥근 창
  for (const s of [-1, 1]) for (const x of [3.7, 2.6]) {
    g.add(k.cyl(0.62, 0.18, k.glow(0xfff3b8, 0.7), s * x, 2.4, d / 2 + 0.06, { rx: Math.PI / 2 }))
    g.add(k.torus(0.66, 0.08, k.mat(0xffffff), s * x, 2.4, d / 2 + 0.12))
  }
  // 모서리 탑
  for (const s of [-1, 1]) {
    g.add(k.cyl(0.85, h + 1.4, k.mat(0xb04fd1), s * (w / 2 - 0.05), (h + 1.4) / 2 + 0.25, d / 2 - 0.05))
    g.add(k.cone(1.1, 1.2, k.mat(0xffd166), s * (w / 2 - 0.05), h + 2.45, d / 2 - 0.05))
  }
  // 지붕 위 거대 뽑기기계 조형물
  const top = new THREE.Group()
  top.position.set(0, h + 1.15, -0.4)
  top.add(k.box(2.6, 0.5, 2.4, k.mat(0xff4d88), 0, 0.25, 0))
  top.add(k.box(2.4, 2.2, 2.2, k.mat(0x9fe8ff, { transparent: true, opacity: 0.34, roughness: 0.15 }), 0, 1.6, 0, { shadow: false }))
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) top.add(k.box(0.14, 2.3, 0.14, k.mat(0xffffff), sx * 1.15, 1.6, sz2 * 1.05))
  top.add(k.box(2.6, 0.3, 2.4, k.mat(0xff4d88), 0, 2.85, 0))
  const dolls = [0xffa0c8, 0xffe27a, 0x8fd4ff, 0xffffff, 0xff9d5c]
  dolls.forEach((c, i) => top.add(k.ball(0.38, k.mat(c), -0.85 + (i % 3) * 0.85, 0.85, -0.5 + Math.floor(i / 3) * 1.0)))
  const claw = new THREE.Group()
  claw.add(k.cyl(0.06, 1.1, k.mat(0xdddddd), 0, 0.55, 0), k.ball(0.18, k.mat(0xdddddd), 0, 0, 0))
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const p = k.box(0.1, 0.5, 0.1, k.mat(0xcccccc), Math.cos(a) * 0.28, -0.25, Math.sin(a) * 0.28); p.rotation.z = -Math.cos(a) * 0.5; p.rotation.x = Math.sin(a) * 0.5; claw.add(p) }
  claw.position.set(0, 2.1, 0)
  top.add(claw)
  top.add(k.ball(0.22, k.glow(0xff4d88, 1.2), 0, 3.15, 0))
  g.add(top)
  g.userData.update = (t) => { claw.position.y = 1.7 + Math.sin(t * 1.4) * 0.35; claw.position.x = Math.sin(t * 0.7) * 0.5; top.rotation.y = Math.sin(t * 0.3) * 0.15 }
  return g
}

// ---------------- 컬렉션 룸 (박물관) ----------------
function buildCollection(b, k) {
  const g = new THREE.Group()
  const { w, d, h } = b
  // 계단
  for (let i = 0; i < 3; i++) g.add(k.box(5.8 - i * 0.5, 0.22, 1.5 - i * 0.35, k.mat(0xe9edf5), 0, 0.11 + i * 0.22, d / 2 + 0.75 + (2 - i) * 0.0 - i * 0.18))
  g.add(k.box(w, h, d, k.mat(b.wall), 0, h / 2 + 0.66, 0))
  g.add(k.box(w + 0.3, 0.3, d + 0.3, k.mat(0xdfe6f2), 0, h + 0.8, 0)) // 처마 띠
  // 기둥 4개 + 위 보
  const zc = d / 2 + 0.6
  for (const x of [-2.4, -0.8, 0.8, 2.4]) {
    g.add(k.cyl(0.34, 3.3, k.mat(0xffffff), x, 2.31, zc), k.box(0.9, 0.22, 0.9, k.mat(0xdfe6f2), x, 4.07, zc), k.box(0.8, 0.2, 0.8, k.mat(0xdfe6f2), x, 0.76, zc))
  }
  g.add(k.box(6.6, 0.5, 1.5, k.mat(0xf2f5fb), 0, 4.45, zc))
  g.add(k.gable(6.9, 1.4, 1.5, k.mat(0x2f6fb0), 0, 4.7, zc)) // 삼각 박공
  g.add(k.gable(5.2, 0.9, 1.3, k.mat(0xf2f5fb), 0, 4.75, zc + 0.06))
  // 황금 돔
  g.add(k.cyl(1.5, 0.5, k.mat(0xdfe6f2), 0, h + 1.25, -0.4), k.ball(1.45, k.mat(0xffd166, { metalness: 0.35, roughness: 0.35 }), 0, h + 1.5, -0.4))
  g.add(k.cyl(0.07, 0.7, k.mat(0xffd166), 0, h + 3.1, -0.4), k.ball(0.18, k.glow(0xffe27a, 0.8), 0, h + 3.5, -0.4))
  // 큰 문 + 양옆 유리 진열창
  door(k, g, d / 2 + 0.05, { color: 0x3a4b7a, w: 1.8, h: 2.7 })
  for (const s of [-1, 1]) {
    g.add(k.box(1.05, 2.0, 0.12, k.glow(0xbfe8ff, 0.55), s * 1.6, 1.9, d / 2 + 0.04))
    g.add(k.box(0.9, 0.06, 0.2, k.mat(0xffffff), s * 1.6, 1.4, d / 2 + 0.1))
    g.add(k.ball(0.16, k.mat(0xff8fb1), s * 1.6, 1.5, d / 2 + 0.12)) // 진열된 작은 인형
  }
  // 옆면 아치 창
  for (const s of [-1, 1]) for (const z of [-1.6, 1.4]) { const wd = k.box(0.12, 1.9, 0.9, k.glow(0xbfe8ff, 0.5), s * (w / 2 + 0.02), 2.4, z); g.add(wd, k.cyl(0.45, 0.12, k.glow(0xbfe8ff, 0.5), s * (w / 2 + 0.02), 3.35, z, { rz: Math.PI / 2 })) }
  // 깃발
  for (const s of [-1, 1]) { g.add(k.cyl(0.05, 3.2, k.mat(0xaaaaaa), s * 3.6, 2.4, d / 2 + 0.2), k.plane(0.7, 1.4, k.mat(s < 0 ? 0xff7eb3 : 0xffd166, { side: THREE.DoubleSide }), s * 3.6 + s * 0.35, 3.3, d / 2 + 0.2)) }
  g.add(k.sign(3.6, 1.2, b.name.ko, b.sub.ko, '#7fc2ff', '#ffffff', 0, 4.45, zc + 0.8, '📚'))
  return g
}

// ---------------- 전시 공방 (작업장) ----------------
function buildAtelier(b, k) {
  const g = new THREE.Group()
  const { w, d, h } = b
  g.add(k.box(w, h, d, k.mat(b.wall), 0, h / 2, 0))
  g.add(k.box(w + 0.06, 1.3, d + 0.06, k.mat(0xd9703a), 0, 0.65, 0)) // 벽돌 띠
  for (let i = 0; i < 4; i++) g.add(k.box(w + 0.1, 0.05, d + 0.1, k.mat(0xb85a2a), 0, 0.3 + i * 0.3, 0, { shadow: false }))
  // 톱니 지붕 3칸
  for (let i = 0; i < 3; i++) {
    const z = -2.5 + i * 2.5
    const slab = k.box(w + 0.4, 0.22, 2.7, k.mat(b.roof), 0, h + 0.55, z)
    slab.rotation.x = -0.32
    g.add(slab, k.box(w + 0.2, 0.95, 0.14, k.glow(0xbfe8ff, 0.5), 0, h + 0.95, z + 1.18))
  }
  g.add(k.box(w, 0.3, d, k.mat(0x8a5a2a), 0, h + 0.1, 0))
  // 굴뚝 + 연기
  g.add(k.box(1.0, 3.2, 1.0, k.mat(0xb04a2a), 2.4, h + 1.3, -1.8))
  g.add(k.box(1.2, 0.25, 1.2, k.mat(0x6b2f1a), 2.4, h + 2.95, -1.8))
  const puffs = []
  for (let i = 0; i < 3; i++) { const p = k.ball(0.45, k.mat(0xffffff, { transparent: true, opacity: 0.7, roughness: 1 }), 2.4, h + 3.6 + i * 0.9, -1.8); p.castShadow = false; g.add(p); puffs.push(p) }
  // 톱니바퀴
  const gear = new THREE.Group()
  gear.add(k.cyl(0.85, 0.3, k.mat(0x6b5b95), 0, 0, 0, { rx: Math.PI / 2 }))
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const t = k.box(0.34, 0.34, 0.3, k.mat(0x6b5b95), Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0); t.rotation.z = a; gear.add(t) }
  gear.add(k.cyl(0.25, 0.34, k.mat(0xffd166), 0, 0, 0, { rx: Math.PI / 2 }))
  gear.position.set(-2.4, 3.1, d / 2 + 0.22)
  g.add(gear)
  door(k, g, d / 2 + 0.03, { color: 0x6b3a1a, w: 1.7, h: 2.4 })
  // 큰 유리창(작업대가 보이는)
  g.add(k.box(2.2, 1.6, 0.14, k.glow(0xfff0b8, 0.55), 2.3, 1.9, d / 2 + 0.04))
  g.add(k.box(2.3, 0.1, 0.2, k.mat(0x6b3a1a), 2.3, 1.1, d / 2 + 0.1), k.box(0.1, 1.7, 0.2, k.mat(0x6b3a1a), 2.3, 1.9, d / 2 + 0.1))
  // 블록 더미 (인형 전시 재료)
  const cols = [0xff6b6b, 0x5aa0ff, 0x7ac77a, 0xffe27a, 0xb28bff, 0xff9ec7]
  const pile = [[-3.35, 0, 0.55], [-3.35, 0, 1.3], [-2.6, 0, 0.55], [-3.35, 1, 0.55], [-2.6, 1, 0.55], [-3.0, 2, 0.55]]
  pile.forEach(([x, y, z], i) => g.add(k.box(0.72, 0.72, 0.72, k.mat(cols[i % cols.length]), x, 0.36 + y * 0.72, d / 2 + z)))
  // 망치 간판
  g.add(k.cyl(0.05, 1.4, k.mat(0x555555), 3.5, 3.4, d / 2 + 0.7, { rx: Math.PI / 2 }), k.box(1.4, 0.7, 0.08, k.mat(0xfff2d0), 3.5, 3.0, d / 2 + 1.4))
  g.add(k.sign(1.5, 0.7, b.name.ko, '', '#ffe08a', '#2b2140', 3.5, 3.0, d / 2 + 1.45))
  g.add(k.sign(3.6, 1.2, b.name.ko, b.sub.ko, '#ffc65c', '#2b2140', 0, 3.85, d / 2 + 0.09, '🧱'))
  g.userData.update = (t) => { gear.rotation.z = t * 0.5; puffs.forEach((p, i) => { const q = (t * 0.35 + i / 3) % 1; p.position.y = h + 3.3 + q * 2.4; p.scale.setScalar(0.6 + q * 0.9); p.material.opacity = 0.75 * (1 - q) }) }
  return g
}

// ---------------- 내 집 (오두막) ----------------
function buildHome(b, k) {
  const g = new THREE.Group()
  const { w, d, h } = b
  g.add(k.box(w + 0.15, 0.6, d + 0.15, k.mat(0x9aa3b2), 0, 0.3, 0))
  g.add(k.box(w, h, d, k.mat(b.wall), 0, h / 2 + 0.3, 0))
  // 박공 지붕: 벽색 삼각형 + 지붕 판 두 장 + 용마루
  const rh = 2.5
  g.add(k.gable(w, rh, d, k.mat(b.wall), 0, h + 0.3, 0))
  const run = Math.hypot(w / 2 + 0.5, rh) + 0.1
  const ang = Math.atan2(rh, w / 2 + 0.5)
  for (const s of [-1, 1]) {
    const slab = k.box(run, 0.22, d + 0.9, k.mat(b.roof), s * (w / 4 + 0.15), h + 0.3 + rh / 2 + 0.15, 0)
    slab.rotation.z = -s * ang
    g.add(slab)
  }
  g.add(k.cyl(0.14, d + 0.95, k.mat(0x8a3f22), 0, h + 0.3 + rh + 0.08, 0, { rx: Math.PI / 2, seg: 8 }))
  // 굴뚝 + 연기
  g.add(k.box(0.85, 2.4, 0.85, k.mat(0x9a8f86), -1.6, h + 1.9, -0.9))
  const puffs = []
  for (let i = 0; i < 3; i++) { const p = k.ball(0.32, k.mat(0xffffff, { transparent: true, opacity: 0.7, roughness: 1 }), -1.6, h + 3.4 + i * 0.7, -0.9); p.castShadow = false; g.add(p); puffs.push(p) }
  // 현관 + 차양 지붕
  g.add(k.box(3.2, 0.25, 1.5, k.mat(0xb98a5a), 0, 0.4, d / 2 + 0.75))
  for (const s of [-1, 1]) g.add(k.cyl(0.1, 2.4, k.mat(0xffffff), s * 1.15, 1.65, d / 2 + 0.7))
  const por = k.box(2.8, 0.15, 1.0, k.mat(b.roof), 0, 2.95, d / 2 + 0.5); por.rotation.x = 0.16; g.add(por) // 문 앞에 선 캐릭터가 위에서 안 가려지게 얕게
  door(k, g, d / 2 + 0.03, { color: 0xd9a066, w: 1.3, h: 2.1, arch: true })
  // 창문 두 개 + 화단
  for (const s of [-1, 1]) {
    g.add(k.box(1.3, 1.2, 0.14, k.mat(0xffffff), s * 2.2, 2.0, d / 2 + 0.04), k.box(1.1, 1.0, 0.16, k.glow(0xffe9a8, 0.5), s * 2.2, 2.0, d / 2 + 0.06))
    g.add(k.box(1.1, 0.06, 0.18, k.mat(0xffffff), s * 2.2, 2.0, d / 2 + 0.1), k.box(0.06, 1.0, 0.18, k.mat(0xffffff), s * 2.2, 2.0, d / 2 + 0.1))
    g.add(k.box(1.4, 0.3, 0.4, k.mat(0x8a5a3a), s * 2.2, 1.2, d / 2 + 0.3))
    ;[0xff7eb3, 0xfff07a, 0xb28bff, 0xff9d5c, 0xffffff].forEach((c, i) => g.add(k.ball(0.13, k.mat(c), s * 2.2 - 0.5 + i * 0.25, 1.45, d / 2 + 0.32)))
  }
  // 다락 둥근 창
  g.add(k.cyl(0.5, 0.12, k.glow(0xfff0b0, 0.6), 0, h + 1.2, d / 2 + 0.07, { rx: Math.PI / 2 }), k.torus(0.54, 0.07, k.mat(0xffffff), 0, h + 1.2, d / 2 + 0.12))
  // 울타리 + 우편함
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(k.box(0.12, 0.8, 0.12, k.mat(0xffffff), s * (2.3 + i * 0.5), 0.4, d / 2 + 2.0), k.box(0.5, 0.08, 0.06, k.mat(0xffffff), s * (2.55 + i * 0.5), 0.55, d / 2 + 2.0))
  g.add(k.cyl(0.05, 1.0, k.mat(0x6b4a2a), 2.0, 0.5, d / 2 + 2.6), k.box(0.4, 0.3, 0.3, k.mat(0xff6b6b), 2.0, 1.1, d / 2 + 2.6))
  g.add(k.sign(2.6, 0.9, b.name.ko, '', '#bff0cd', '#2b2140', 0, h + 0.2, d / 2 + 0.55, '🏠'))
  g.userData.update = (t) => puffs.forEach((p, i) => { const q = (t * 0.3 + i / 3) % 1; p.position.y = h + 3.1 + q * 2.2; p.scale.setScalar(0.6 + q * 0.9); p.material.opacity = 0.75 * (1 - q) })
  return g
}

// ---------------- 상점 (사탕 가게) ----------------
function buildShop(b, k) {
  const g = new THREE.Group()
  const { w, d, h } = b
  g.add(k.box(w, h, d, k.mat(b.wall), 0, h / 2, 0))
  g.add(k.box(w + 0.2, 0.25, d + 0.2, k.mat(0xfff0e0), 0, h + 0.12, 0))
  // 보라 뾰족 지붕 + 금 꼭대기
  g.add(k.cone(Math.hypot(w, d) * 0.55, 2.8, k.mat(b.roof), 0, h + 1.55, 0, 6))
  g.add(k.ball(0.26, k.mat(0xffd166, { metalness: 0.4, roughness: 0.3 }), 0, h + 3.1, 0))
  // 지붕 위 금화
  const coin = new THREE.Group()
  coin.add(k.cyl(1.05, 0.28, k.mat(0xffd23c, { metalness: 0.45, roughness: 0.3 }), 0, 0, 0, { rx: Math.PI / 2 }))
  coin.add(k.cyl(0.78, 0.32, k.mat(0xffe680, { metalness: 0.4, roughness: 0.35 }), 0, 0, 0, { rx: Math.PI / 2 }))
  coin.add(k.box(0.22, 0.9, 0.36, k.mat(0xffd23c), 0, 0, 0))
  coin.position.set(0, h + 2.6, d / 2 - 0.2)
  g.add(coin)
  // 줄무늬 차양(전체 폭) + 물결 가장자리
  const n = 8, aw = w / n
  for (let i = 0; i < n; i++) {
    const s = k.box(aw, 0.12, 1.7, k.mat(i % 2 ? 0xffffff : 0xff4d6d), -w / 2 + aw / 2 + i * aw, 2.95, d / 2 + 0.85); s.rotation.x = 0.28; g.add(s)
    g.add(k.cyl(aw / 2, 0.12, k.mat(i % 2 ? 0xffffff : 0xff4d6d), -w / 2 + aw / 2 + i * aw, 2.55, d / 2 + 1.55, { rx: Math.PI / 2 }))
  }
  door(k, g, d / 2 + 0.03, { color: 0x3aa87a, w: 1.5, h: 2.3 })
  g.add(k.box(2.1, 1.7, 0.14, k.glow(0xffd9ec, 0.5), -2.0, 1.75, d / 2 + 0.05)) // 진열 유리창
  g.add(k.box(2.2, 0.08, 0.5, k.mat(0xffffff), -2.0, 1.2, d / 2 + 0.22), k.box(2.2, 0.08, 0.5, k.mat(0xffffff), -2.0, 1.75, d / 2 + 0.22))
  ;[0xff7eb3, 0xffe27a, 0x8fd4ff, 0x9bf0b0].forEach((c, i) => g.add(k.ball(0.14, k.mat(c), -2.7 + i * 0.45, 1.36, d / 2 + 0.24), k.ball(0.14, k.mat(c), -2.5 + i * 0.45, 1.91, d / 2 + 0.24)))
  // 랜턴
  for (const s of [-1, 1]) g.add(k.ball(0.22, k.glow(0xffe9a0, 0.9), s * 1.2, 2.5, d / 2 + 0.28))
  // 통 + 사탕, 막대사탕 간판
  for (const [x, cs] of [[2.3, [0xff7eb3, 0xffe27a, 0x8fd4ff]], [3.0, [0x9bf0b0, 0xb28bff, 0xff9d5c]]]) {
    g.add(k.cyl(0.4, 0.8, k.mat(0x8a5a3a), x, 0.4, d / 2 + 0.7))
    cs.forEach((c, i) => g.add(k.ball(0.2, k.mat(c), x - 0.16 + i * 0.16, 0.88, d / 2 + 0.7 + (i % 2) * 0.12)))
  }
  g.add(k.cyl(0.05, 2.6, k.mat(0xffffff), -3.1, 1.3, d / 2 + 0.55))
  g.add(k.cyl(0.55, 0.12, k.mat(0xff7eb3), -3.1, 2.9, d / 2 + 0.55, { rx: Math.PI / 2 }), k.torus(0.32, 0.07, k.mat(0xffffff), -3.1, 2.9, d / 2 + 0.64))
  g.add(k.sign(3.0, 1.1, b.name.ko, b.sub.ko, '#ffb38a', '#2b2140', 0.9, 3.5, d / 2 + 0.3, '🛍️'))
  g.userData.update = (t) => { coin.rotation.y = Math.sin(t * 0.8) * 0.5 }
  return g
}

// 비밀의 섬 행 전용기(럭셔리 제트): 길이 약 22m · 날개 폭 약 16m · 꼬리 높이 7m — 건물(아케이드 11x5)보다 훨씬 크다.
// 이 모델은 몸통이 x 방향(코 +x), 출입문·붉은 카펫 계단은 +z 쪽에 있다. 마을에서는 facing 'W' 로 돌려 코와 활주로가 남쪽(+z, 화면 가까운 쪽)을 향하고 문은 서쪽을 본다.
function buildPlane(b, k) {
  const g = new THREE.Group()
  const white = k.mat(0xffffff, { roughness: 0.5 }), gold = k.mat(0xffc93c, { metalness: 0.55, roughness: 0.3 }), navy = k.mat(0x2b2140)
  const silver = k.mat(0xd7dbe8, { metalness: 0.5, roughness: 0.3 }), red = k.mat(0xd7263d), glass = k.glow(0x9fdcff, 0.55), dark = k.mat(0x1d2440, { roughness: 0.2 })
  // 활주로 판(주기장) + 가운데 노란 점선
  // 코(+x, 마을에서는 북쪽 = 화면 먼 쪽)가 향하는 앞쪽으로 활주로가 길게 뻗는다: 주기장 + 활주로(48m) + 가운데 점선 + 양옆 흰 선·등
  g.add(k.box(25, 0.06, 17, k.mat(0x6d7388), 0, 0.03, 0, { shadow: false }))
  g.add(k.box(48, 0.07, 7.6, k.mat(0x4a5068), 12, 0.04, 0, { shadow: false }))
  for (let i = 0; i < 11; i++) g.add(k.box(2.2, 0.08, 0.28, k.mat(0xffe27a), 0 + i * 4, 0.085, 0, { shadow: false }))
  for (const s of [-1, 1]) {
    g.add(k.box(48, 0.08, 0.16, k.mat(0xffffff), 12, 0.09, s * 3.5, { shadow: false }))
    for (let i = 0; i < 12; i++) g.add(k.ball(0.14, k.glow(0xfff2a0, 0.9), -10 + i * 4, 0.16, s * 3.9))
  }
  const Y = 2.45
  const P = new THREE.Group(); P.position.x = 1.4; g.add(P) // 기체 전체(−12.5 ~ 9.7)가 그룹 가운데(−11 ~ 11)에 오도록 이동
  P.add(k.cyl(1.7, 12, white, 0, Y, 0, { rz: Math.PI / 2, seg: 32 }))                                   // 몸통
  P.add(k.cyl(0.28, 3.8, white, 7.9, Y, 0, { rz: -Math.PI / 2, rb: 1.7, seg: 32 }))                     // 앞 코(원뿔)
  P.add(k.cyl(0.4, 6.2, white, -9.1, Y + 0.15, 0, { rz: Math.PI / 2, rb: 1.7, seg: 32 }))                // 뒤 꼬리(가늘어짐)
  P.add(k.box(12.4, 0.16, 3.46, gold, 0, Y - 0.15, 0, { shadow: false }))                                // 금빛 띠
  P.add(k.ball(0.34, gold, 9.7, Y, 0))                                                                    // 코 끝 금장
  P.add(k.box(1.1, 0.5, 2.0, dark, 7.6, Y + 0.95, 0), k.box(0.12, 0.45, 1.1, dark, 8.25, Y + 0.85, 0))    // 조종석 유리
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) P.add(k.box(0.62, 0.52, 0.06, glass, -5.2 + i * 1.12, Y + 0.65, s * 1.64)) // 객실 창 줄
  P.add(k.box(3.4, 3.9, 0.3, white, -9.8, Y + 2.9, 0)); P.children[P.children.length - 1].rotation.z = -0.32 // 꼬리 수직날개
  P.add(k.box(1.3, 0.9, 0.34, gold, -11.4, Y + 4.55, 0)); P.children[P.children.length - 1].rotation.z = -0.32
  P.add(k.box(2.4, 0.16, 7.4, white, -10.6, Y + 0.45, 0))                                                 // 수평 꼬리날개
  for (const s of [-1, 1]) {
    const wing = k.box(4.6, 0.26, 7.0, white, 0.6, Y + 0.85, s * 4.8); wing.rotation.y = s * -0.3; P.add(wing)   // 뒤로 젖힌 높은 날개
    const stripe = k.box(4.7, 0.28, 0.5, gold, 0.9, Y + 0.85, s * 8.0); stripe.rotation.y = s * -0.3; P.add(stripe)
    P.add(k.box(0.9, 1.1, 0.14, gold, -0.3, Y + 1.35, s * 8.2))                                            // 윙렛
    P.add(k.cyl(0.62, 2.6, silver, 1.4, Y - 0.15, s * 4.3, { rz: Math.PI / 2 }), k.cyl(0.64, 0.2, gold, 2.75, Y - 0.15, s * 4.3, { rz: Math.PI / 2 }), k.ball(0.5, dark, 2.85, Y - 0.15, s * 4.3)) // 엔진 + 금테 + 흡입구
  }
  P.add(k.cyl(0.07, 1.3, silver, 7.0, 0.95, 0), k.cyl(0.36, 0.3, navy, 7.0, 0.38, 0, { rx: Math.PI / 2 })) // 앞바퀴
  for (const s of [-1, 1]) P.add(k.cyl(0.08, 1.3, silver, -1.2, 0.95, s * 1.15), k.cyl(0.42, 0.32, navy, -1.2, 0.42, s * 1.15, { rx: Math.PI / 2 }))
  const beacon = k.ball(0.2, k.glow(0xff3b3b, 1), -12.2, Y + 5.1, 0); P.add(beacon)
  // 출입문(+z, 날개 앞쪽 = 코 가까이): 금 문틀 + 붉은 카펫 계단 + 금 난간. 문 위치 = 그룹 x 6.4 (layout.js 의 doorDx 와 맞춘다)
  const D = new THREE.Group(); D.position.x = 6.4; g.add(D)
  D.add(k.box(1.5, 2.3, 0.1, gold, 0, 1.75, 1.67), k.box(1.2, 2.05, 0.12, dark, 0, 1.75, 1.7))
  const ramp = k.box(1.7, 0.12, 3.1, red, 0, 0.88, 3.05); ramp.rotation.x = 0.52; D.add(ramp)
  for (const s of [-1, 1]) {
    const rail = k.box(0.08, 0.08, 3.1, gold, s * 0.95, 1.5, 3.05); rail.rotation.x = 0.52; D.add(rail)
    D.add(k.cyl(0.05, 1.0, gold, s * 0.95, 0.5, 4.2), k.cyl(0.05, 1.0, gold, s * 0.95, 1.2, 2.1), k.ball(0.09, gold, s * 0.95, 1.05, 4.2))
  }
  D.add(k.box(2.6, 0.06, 3.4, red, 0, 0.075, 5.3, { shadow: false })) // 계단 앞 붉은 카펫
  g.userData.aircraft = P // 이륙할 때 기체만 움직이고 활주로·주기장·카펫은 고정한다
  g.userData.update = (t) => { beacon.material.emissiveIntensity = 0.3 + 0.7 * (Math.sin(t * 4) > 0 ? 1 : 0.1) }
  return g
}

const BUILDERS = { plane: buildPlane, arcade: buildArcade, collection: buildCollection, atelier: buildAtelier, home: buildHome, shop: buildShop }

export function buildBuilding(b, kit) {
  const g = (BUILDERS[b.id] || buildHome)(b, kit)
  g.userData.buildingId = b.id
  return g
}

// ---------------- 집 안 ----------------
// 방은 반폭 HOUSE.half. 뒤(-z)·왼(-x) 벽만 높게 세우고 앞·오른쪽 벽은 낮게(카메라가 안을 보도록)
export function buildHouseInterior(kit) {
  const k = kit
  const room = new THREE.Group()
  const hx = HOUSE.half.x, hz = HOUSE.half.z, H = 3.8
  const at = (g, x, z, ry = 0) => { g.position.set(x, 0, z); g.rotation.y = ry; room.add(g); return g }
  // 바닥 마루
  const planks = 14
  for (let i = 0; i < planks; i++) room.add(k.box((hx * 2) / planks, 0.2, hz * 2 + 0.4, k.mat(i % 2 ? 0xdfa86a : 0xd49a5c), -hx + ((hx * 2) / planks) * (i + 0.5), -0.1, 0))
  // 벽: 위는 크림, 아래 띠는 분홍. 뒤·왼쪽만 높고 앞·오른쪽은 낮아 안이 다 보인다
  const wallM = k.mat(0xfff0dc), bandM = k.mat(0xf3c6d4)
  room.add(k.box(hx * 2 + 0.6, H, 0.3, wallM, 0, H / 2, -hz - 0.15), k.box(hx * 2 + 0.6, 1.1, 0.34, bandM, 0, 0.55, -hz - 0.14))
  room.add(k.box(0.3, H, hz * 2 + 0.3, wallM, -hx - 0.15, H / 2, 0), k.box(0.34, 1.1, hz * 2 + 0.3, bandM, -hx - 0.14, 0.55, 0))
  const gapL = -1.0, gapR = 1.0 // 앞 벽 가운데는 문 자리(바닥까지 뚫림)
  room.add(k.box(gapL + hx + 0.3, 0.6, 0.3, wallM, (-hx - 0.3 + gapL) / 2, 0.3, hz + 0.15), k.box(hx + 0.3 - gapR, 0.6, 0.3, wallM, (gapR + hx + 0.3) / 2, 0.3, hz + 0.15), k.box(0.3, 0.6, hz * 2 + 0.3, wallM, hx + 0.15, 0.3, 0))
  // 창문(뒤 벽 가운데) + 커튼
  room.add(k.box(2.6, 1.9, 0.16, k.mat(0xffffff), -1.0, 2.3, -hz + 0.02), k.box(2.3, 1.6, 0.18, k.glow(0xaee3ff, 0.8), -1.0, 2.3, -hz + 0.04))
  room.add(k.box(0.06, 1.6, 0.2, k.mat(0xffffff), -1.0, 2.3, -hz + 0.08), k.box(2.3, 0.06, 0.2, k.mat(0xffffff), -1.0, 2.3, -hz + 0.08))
  for (const s of [-1, 1]) room.add(k.box(0.55, 2.1, 0.14, k.mat(0xff9ec7), -1.0 + s * 1.55, 2.3, -hz + 0.16))
  // 침대 (뒤·왼쪽 모서리). 머리판이 벽쪽(-z)
  const bed = new THREE.Group()
  bed.add(k.box(2.4, 0.45, 3.0, k.mat(0xb98a5a), 0, 0.22, 0), k.box(2.2, 0.35, 2.8, k.mat(0xffffff), 0, 0.62, 0), k.box(2.25, 0.2, 1.8, k.mat(0x7ec8ff), 0, 0.85, 0.5), k.box(1.4, 0.2, 0.7, k.mat(0xfff0a0), 0, 0.85, -1.05), k.box(2.4, 1.1, 0.16, k.mat(0xb98a5a), 0, 0.95, -1.5))
  at(bed, -7.1, -5.42) // 벽에 딱 붙임: 왼쪽 벽 · 뒤 벽(머리판)
  // 책상 + 램프 + 노트북 + 의자 (뒤·오른쪽)
  const desk = new THREE.Group()
  desk.add(k.box(2.4, 0.12, 1.1, k.mat(0xc89a5e), 0, 1.05, 0), k.box(0.12, 1.0, 1.0, k.mat(0xa97c44), -1.1, 0.5, 0), k.box(0.12, 1.0, 1.0, k.mat(0xa97c44), 1.1, 0.5, 0))
  desk.add(k.box(0.8, 0.05, 0.55, k.mat(0x9aa3b2), -0.2, 1.14, 0.05), k.box(0.8, 0.55, 0.05, k.glow(0x9fe8ff, 0.5), -0.2, 1.45, -0.2))
  desk.add(k.cyl(0.04, 0.55, k.mat(0x555555), 0.8, 1.35, -0.15), k.ball(0.2, k.glow(0xffe9a0, 0.9), 0.8, 1.7, -0.15))
  desk.add(k.cyl(0.32, 0.12, k.mat(0xff7eb3), -0.1, 0.6, 1.1), k.cyl(0.05, 0.6, k.mat(0x555555), -0.1, 0.3, 1.1))
  at(desk, 3.0, -6.4) // 뒤 벽에 딱 붙임
  // 옷장 (오른쪽 벽, 문이 방 안쪽(-x)을 본다)
  const wd = new THREE.Group()
  wd.add(k.box(0.9, 2.5, 2.3, k.mat(0xa97c44), 0, 1.25, 0), k.box(0.06, 2.3, 1.05, k.mat(0xc89a5e), -0.46, 1.25, -0.55), k.box(0.06, 2.3, 1.05, k.mat(0xc89a5e), -0.46, 1.25, 0.55))
  wd.add(k.ball(0.06, k.mat(0xffd23c), -0.5, 1.2, -0.12), k.ball(0.06, k.mat(0xffd23c), -0.5, 1.2, 0.12))
  wd.add(k.box(0.5, 0.6, 0.05, k.mat(0xff7eb3), -0.46, 2.45, 0), k.box(0.6, 0.04, 0.8, k.glow(0xffd166, 0.3), -0.2, 2.56, 0)) // 옷 한 벌이 삐져나옴 + 빛
  at(wd, 7.85, -1.2) // 오른쪽 벽에 딱 붙임
  wd.userData.spotId = 'wardrobe'
  // 책장 (왼쪽 벽)
  const shelf = new THREE.Group()
  shelf.add(k.box(0.6, 2.4, 1.8, k.mat(0xc89a5e), 0, 1.2, 0))
  ;[0xff6b6b, 0x5aa0ff, 0x7ac77a, 0xffe27a, 0xb28bff, 0xff9ec7].forEach((c, i) => shelf.add(k.box(0.34, 0.5, 0.22, k.mat(c), 0.22, 1.9 - (i % 2) * 0.9 + 0.1, -0.55 + Math.floor(i / 2) * 0.55)))
  at(shelf, -8.0, -0.75) // 왼쪽 벽에 딱 붙임
  // 러그(방 가운데) + 화분 두 개
  room.add(k.cyl(2.3, 0.05, k.mat(0xff9ec7), 0, 0.03, 0.3, { shadow: false }), k.cyl(1.7, 0.06, k.mat(0xfff0f6), 0, 0.04, 0.3, { shadow: false }), k.cyl(1.1, 0.07, k.mat(0xffd1e3), 0, 0.05, 0.3, { shadow: false }))
  for (const [x, z, sc] of [[5.5, 4.0, 1], [-5.5, 4.5, 0.85]]) room.add(k.cyl(0.4 * sc, 0.55 * sc, k.mat(0xd6603a), x, 0.28 * sc, z), k.ball(0.55 * sc, k.mat(0x4fb36a), x, 1.0 * sc, z), k.ball(0.38 * sc, k.mat(0x6ad483), x + 0.25, 1.4 * sc, z))
  // 집게 보관함 (왼쪽 벽, 방 안쪽을 본다): 유리 진열장 안에 집게 3개(동·은·금)
  const claws = new THREE.Group()
  const cab = new THREE.Group()
  const WOODC = k.mat(0xb98a5a), GLASS = k.mat(0xbfe8ff, { transparent: true, opacity: 0.3, roughness: 0.15 })
  cab.add(k.box(1.7, 0.75, 1.0, WOODC, 0, 0.375, 0), k.box(1.7, 0.12, 1.0, k.mat(0xff8fc2), 0, 0.81, 0))
  cab.add(k.box(1.56, 1.25, 0.86, GLASS, 0, 1.5, 0, { shadow: false }), k.box(1.7, 0.14, 1.0, k.mat(0xff8fc2), 0, 2.2, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cab.add(k.box(0.07, 1.3, 0.07, k.mat(0xffffff), sx * 0.78, 1.5, sz * 0.43))
  cab.add(k.box(1.5, 0.05, 0.8, k.mat(0xfff0f6), 0, 0.89, 0, { shadow: false }))
  for (const [x, c] of [[-0.5, 0xc0803a], [0, 0xdfe6f2], [0.5, 0xffd23c]]) {
    const cl = new THREE.Group()
    cl.add(k.cyl(0.05, 0.5, k.mat(0xdddddd), 0, 0.5, 0), k.ball(0.15, k.mat(c, { metalness: 0.4, roughness: 0.35 }), 0, 0.2, 0))
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const f = k.box(0.07, 0.34, 0.07, k.mat(c, { metalness: 0.4, roughness: 0.35 }), Math.cos(a) * 0.17, -0.04, Math.sin(a) * 0.17); f.rotation.z = -Math.cos(a) * 0.5; f.rotation.x = Math.sin(a) * 0.5; cl.add(f) }
    cl.position.set(x, 1.28, 0)
    claws.add(cl)
    cab.add(k.cyl(0.2, 0.06, k.mat(0x8a5a3a), x, 0.95, 0, { shadow: false }))
  }
  cab.add(claws, k.ball(0.12, k.glow(0xffd166, 1), 0, 2.4, 0))
  at(cab, -7.8, 2.6, Math.PI / 2) // 앞면(+z)이 방 안쪽(+x)을 보게
  cab.userData.spotId = 'clawbox'
  cab.userData.update = (t) => { claws.children.forEach((c, i) => { c.rotation.y = t * 0.8 + i * 1.2 }) }
  room.userData.updaters = [cab.userData.update]
  // 이름표(빌보드): 어느 각도에서 봐도 읽힌다. 가구 위에 하나씩만
  room.add(k.label('옷장', '옷 꾸미기', { bg: '#ffb3d9', fg: '#2b2140', icon: '👕', px: 44, aspect: 3.1 }, 3.9, 3.5, -1.2))
  room.add(k.label('집게 보관함', '집게 고르기', { bg: '#a9d8ff', fg: '#2b2140', icon: '🧰', px: 44, aspect: 3.4 }, -3.7, 3.5, 2.6))
  const { exit, outdoor } = buildDoorway(k, hz)
  room.add(exit, outdoor)
  // 벽 장식: 포스터 + 별 전구줄
  room.add(k.box(0.9, 1.2, 0.05, k.mat(0xffffff), 3.0, 2.6, -hz + 0.02), k.box(0.78, 1.08, 0.06, k.mat(0x8fd4ff), 3.0, 2.6, -hz + 0.04), k.ball(0.28, k.mat(0xffe27a), 3.0, 2.7, -hz + 0.08))
  const bulb = k.glow(0xffe9a0, 0.9)
  for (let i = 0; i < 16; i++) room.add(k.ball(0.07, bulb, -hx + 0.5 + i * 0.75, 3.45 - (i % 2) * 0.12, -hz + 0.1))
  // 방 조명
  const lamp = new THREE.PointLight(0xffe2b8, 10, 18, 1.6) // 2026-11-21: 집 안이 너무 밝다는 피드백으로 낮춤(기존 34)
  lamp.position.set(0, 3.4, 0.5)
  room.add(lamp)
  // 얼굴 보조광: 천장 조명만으로는 턱 밑이 까맣게 그늘져 무섭게 보인다 → 카메라 쪽(앞) 낮은 곳에서 약하고 따뜻한 빛을 더해 그림자를 풀어 준다
  const fill = new THREE.PointLight(0xfff0e0, 7, 14, 1.4)
  fill.position.set(0, 1.6, 4.2)
  room.add(fill)
  room.add(wd, cab)
  return room
}

// 문(밖으로 나가기): 나무 문틀 + 활짝 열린 문짝 + 바깥 잔디길 + 초록 EXIT 간판 + 바닥 화살표 (집·컬렉션 룸 공용)
// (예전엔 빈 문틀 + 노란 빛 판뿐이라 창문처럼 보였다 — 문짝·손잡이·바깥 풍경·EXIT 표지로 '출구'가 한눈에 읽히게)
// hz: 방 앞쪽 벽의 z. 문은 그 벽 가운데에 서고, 문 앞 바닥 화살표는 방 안쪽(-z)에서 문 쪽(+z)으로 향한다.
export function buildDoorway(k, hz) {
  const WOOD = k.mat(0x8b5a34), WOOD_L = k.mat(0xc98a4b), WOOD_LL = k.mat(0xdba463)
  const exit = new THREE.Group()
  exit.add(k.box(0.24, 2.9, 0.34, WOOD, -1.0, 1.45, 0), k.box(0.24, 2.9, 0.34, WOOD, 1.0, 1.45, 0), k.box(2.24, 0.26, 0.34, WOOD, 0, 2.9, 0))
  exit.add(k.box(1.78, 0.1, 0.36, k.mat(0xe9dcc4), 0, 0.03, 0, { shadow: false })) // 문턱
  const leaf = new THREE.Group() // 안쪽으로 활짝 열린 문짝 (왼쪽 기둥에 경첩)
  leaf.add(k.box(1.66, 2.7, 0.1, WOOD_L, 0.83, 1.35, 0), k.box(1.2, 0.9, 0.04, WOOD_LL, 0.83, 0.85, 0.06), k.box(1.2, 0.9, 0.04, WOOD_LL, 0.83, 1.95, 0.06), k.box(1.2, 0.9, 0.04, WOOD_LL, 0.83, 0.85, -0.06), k.box(1.2, 0.9, 0.04, WOOD_LL, 0.83, 1.95, -0.06))
  leaf.add(k.ball(0.09, k.glow(0xffd23c, 0.5), 1.45, 1.3, 0.1), k.ball(0.09, k.glow(0xffd23c, 0.5), 1.45, 1.3, -0.1))
  leaf.position.set(-0.89, 0, 0)
  leaf.rotation.y = 1.3
  exit.add(leaf)
  // 문 위 초록 비상구 간판 (흰 글씨) + 양옆 작은 불빛
  exit.add(k.box(2.3, 0.84, 0.1, k.mat(0x1f8f55), 0, 3.62, 0.0, { shadow: false }), k.sign(2.14, 0.8, '나가기', 'EXIT', '#2fbf71', '#ffffff', 0, 3.62, 0.07))
  exit.add(k.ball(0.1, k.glow(0xb9ffd2, 1), -1.3, 3.62, 0.05), k.ball(0.1, k.glow(0xb9ffd2, 1), 1.3, 3.62, 0.05))
  exit.add(k.label('나가기', '', { bg: '#2fbf71', fg: '#ffffff', icon: '🚪', px: 42, aspect: 3 }, 0, 4.15, 0)) // 어느 각도에서도 보이는 출구 표지
  // 문 앞 초록 매트 + 바깥(문 쪽)을 가리키는 흰 화살표 3개
  exit.add(k.box(1.7, 0.05, 1.5, k.glow(0x37d67a, 0.35), 0, 0.03, -0.95, { shadow: false }))
  for (let i = 0; i < 3; i++) {
    const zc = -1.45 + i * 0.5, w = k.glow(0xffffff, 0.85)
    const r = k.box(0.5, 0.03, 0.12, w, 0.18, 0.07, zc - 0.18, { shadow: false }), l = k.box(0.5, 0.03, 0.12, w, -0.18, 0.07, zc - 0.18, { shadow: false })
    r.rotation.y = Math.PI / 4; l.rotation.y = -Math.PI / 4
    exit.add(r, l)
  }
  exit.position.set(0, 0, hz + 0.2)
  exit.userData.spotId = 'exit'
  // 문 밖 풍경: 잔디 + 흙길 + 덤불·꽃 (문이 '밖'으로 이어진다는 걸 보여 준다)
  const outdoor = new THREE.Group()
  outdoor.add(k.box(22, 0.2, 12, k.mat(0x8fd36e), 0, -0.13, hz + 0.35 + 6, { shadow: false }), k.box(1.7, 0.06, 12, k.mat(0xf2e3c6), 0, -0.02, hz + 0.35 + 6, { shadow: false }))
  for (let i = 0; i < 10; i++) outdoor.add(k.box(1.7, 0.07, 0.05, k.mat(0xd9c6a3), 0, -0.015, hz + 1.2 + i * 1.1, { shadow: false }))
  for (const [x, z, r] of [[-2.0, 1.0, 0.5], [2.0, 1.0, 0.5], [-3.4, 2.2, 0.62], [3.4, 2.4, 0.58], [-2.2, 4.0, 0.45], [2.4, 4.4, 0.5], [-5, 3.4, 0.7], [5.2, 3.0, 0.7]]) outdoor.add(k.ball(r, k.mat(0x4fb36a), x, r * 0.8, hz + 0.4 + z))
  for (const [x, z, c] of [[-1.6, 0.8, 0xff7eb3], [1.7, 1.6, 0xffe27a], [-2.7, 3.0, 0xffffff], [2.9, 3.2, 0xff7eb3], [-1.5, 5.2, 0xffe27a]]) outdoor.add(k.ball(0.1, k.mat(c), x, 0.1, hz + 0.4 + z))
  return { exit, outdoor }
}
