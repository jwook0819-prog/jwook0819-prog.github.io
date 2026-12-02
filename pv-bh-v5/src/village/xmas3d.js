// 크리스마스 장식 (마을·건물·집 안). 켜고 끄는 것은 theme.js / 마을 화면이 정한다: 이 파일의 함수는 '꾸밀 때만' 불린다.
// 전부 기본 도형·색으로 만든다(이미지·텍스처 파일 없음). 건물 장식은 건물 그룹의 로컬 좌표(가운데 0,0,0 · 앞면 +z)로 얹는다.
// 걸어서 부딪히는 것(큰 트리·눈사람·가로등·집 안 트리·벽난로)의 위치는 theme.js 의 XMAS_PROPS / XMAS_HOUSE_PROPS 와 같아야 한다(시험이 지킨다).
import * as THREE from 'three'
import { XMAS_PROPS, XMAS_HOUSE } from './theme.js?v=16'

const RED = 0xe63946, GREEN = 0x1f7a46, GREEN2 = 0x27904f, GOLD = 0xffd23c, BLUE = 0x4aa3ff, PINK = 0xff8fb1, SNOWC = 0xffffff
const BULBS = [RED, GOLD, BLUE, 0x56d48a]
const prop = (id) => XMAS_PROPS.find((p) => p.id === id)

// ---------- 빛무리 점 그림(캔버스) · 반짝이 가루 ----------
function glowTex(track) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 1, 32, 32, 31)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return track(new THREE.CanvasTexture(c))
}
function starTex(track) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d'); x.translate(32, 32)
  const gr = x.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = gr; x.fillRect(-32, -32, 64, 64)
  x.fillStyle = 'rgba(255,255,255,0.95)'
  for (let r = 0; r < 2; r++) { x.rotate(r ? Math.PI / 4 : 0); x.beginPath(); x.moveTo(0, -30); x.lineTo(2.6, -2.6); x.lineTo(30, 0); x.lineTo(2.6, 2.6); x.lineTo(0, 30); x.lineTo(-2.6, 2.6); x.lineTo(-30, 0); x.lineTo(-2.6, -2.6); x.closePath(); x.fill() }
  return track(new THREE.CanvasTexture(c))
}
// 공중에 흩뿌린 반짝이(십자 별). 3묶음이 시간차로 번쩍인다. box = [x0,x1,y0,y1,z0,z1]
export function createSparkles({ box, n = 60, size = 0.5, colors = [0xfff3b0, 0xffffff, 0xbfe4ff], track = (o) => o, seed = 99 } = {}) {
  const g = new THREE.Group()
  let a = seed
  const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)
  const tex = starTex(track)
  const mats = []
  for (let b = 0; b < 3; b++) {
    const arr = []
    for (let i = 0; i < Math.ceil(n / 3); i++) arr.push(box[0] + r() * (box[1] - box[0]), box[2] + r() * (box[3] - box[2]), box[4] + r() * (box[5] - box[4]))
    const geo = track(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3))
    const m = track(new THREE.PointsMaterial({ map: tex, color: colors[b % colors.length], size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
    const p = new THREE.Points(geo, m); p.frustumCulled = false; p.renderOrder = 7
    g.add(p); mats.push(m)
  }
  return { group: g, update(t) { mats.forEach((m, i) => { const w = Math.max(0, Math.sin(t * 2.4 + i * 2.1)); m.opacity = 0.15 + 0.85 * w * w; m.size = size * (0.6 + 0.6 * w) }) } }
}

// ---------- 공용 부품 ----------
function parts(k, track) {
  const SNOW = k.mat(SNOWC, { roughness: 1 })
  const snowBox = (w, d, x, y, z, rx = 0, rz = 0, t = 0.22) => { const m = k.box(w, t, d, SNOW, x, y, z, { shadow: false }); m.rotation.x = rx; m.rotation.z = rz; return m }
  const lump = (r, x, y, z, sy = 0.4) => { const m = k.ball(r, SNOW, x, y, z); m.scale.set(1, sy, 1); m.castShadow = false; return m }
  const wreath = (x, y, z, R = 0.42, ry = 0) => {
    const g = new THREE.Group()
    g.add(k.torus(R, R * 0.3, k.mat(GREEN, { roughness: 0.9 }), 0, 0, 0))
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; g.add(k.ball(R * 0.15, k.mat(RED), Math.cos(a) * R, Math.sin(a) * R, R * 0.2)) }
    const bow = k.mat(RED)
    for (const s of [-1, 1]) { const l = k.box(R * 0.55, R * 0.26, R * 0.12, bow, s * R * 0.3, -R * 1.0, R * 0.2, { shadow: false }); l.rotation.z = s * 0.5; g.add(l) }
    g.add(k.ball(R * 0.16, bow, 0, -R * 0.98, R * 0.24))
    g.position.set(x, y, z); g.rotation.y = ry
    return g
  }
  const santaHat = (x, y, z, s = 1, tilt = 0.25) => {
    const g = new THREE.Group()
    g.add(k.cone(0.62, 1.3, k.mat(RED), 0, 0.65, 0, 20))
    g.add(k.torus(0.6, 0.14, k.mat(SNOWC, { roughness: 1 }), 0, 0.04, 0, Math.PI / 2))
    g.add(k.ball(0.18, k.mat(SNOWC, { roughness: 1 }), 0.1, 1.28, 0))
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.z = tilt
    return g
  }
  const gift = (x, y, z, s, c1, c2, ry = 0) => {
    const g = new THREE.Group()
    const w = s
    g.add(k.box(w, w * 0.85, w, k.mat(c1), 0, w * 0.425, 0))
    const rb = k.mat(c2)
    g.add(k.box(w * 1.02, w * 0.86, w * 0.18, rb, 0, w * 0.43, 0, { shadow: false }), k.box(w * 0.18, w * 0.86, w * 1.02, rb, 0, w * 0.43, 0, { shadow: false }))
    for (const sgn of [-1, 1]) { const l = k.box(w * 0.3, w * 0.12, w * 0.14, rb, sgn * w * 0.16, w * 0.92, 0, { shadow: false }); l.rotation.z = sgn * 0.5; g.add(l) }
    g.position.set(x, y, z); g.rotation.y = ry
    return g
  }
  const icicles = (x0, x1, y, z, n, along = 'x') => {
    const g = new THREE.Group()
    const m = k.mat(0xdff3ff, { roughness: 0.2, emissive: 0x9fd4ff, emissiveIntensity: 0.25 })
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1), v = x0 + (x1 - x0) * t, len = 0.28 + ((i * 37) % 5) * 0.09
      const c = k.cone(0.055, len, m, 0, 0, 0, 6); c.rotation.x = Math.PI; c.castShadow = false
      if (along === 'x') c.position.set(v, y - len / 2, z); else c.position.set(z, y - len / 2, v)
      g.add(c)
    }
    return g
  }
  // 줄 전구: 점 여러 개를 같은 재질 4색으로 돌려가며(깜빡임은 update 에서 색별 재질 밝기로)
  const bulbMats = BULBS.map((c) => track(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 })))
  const bulbG = k.geo('xbulb', () => new THREE.SphereGeometry(0.1, 8, 6))
  // 전구마다 번지는 빛무리(덧칠 합성 점): 색 4가지마다 한 벌. 색별로 시간차를 두고 깜빡인다
  const haloTex = glowTex(track)
  const haloMats = BULBS.map((c) => track(new THREE.PointsMaterial({ map: haloTex, color: c, size: 0.7, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })))
  const bulbString = (pts) => {
    const g = new THREE.Group()
    pts.forEach(([x, y, z], i) => { const m = new THREE.Mesh(bulbG, bulbMats[i % 4]); m.position.set(x, y, z); g.add(m) })
    for (let c = 0; c < 4; c++) {
      const arr = []
      pts.forEach((p, i) => { if (i % 4 === c) arr.push(...p) })
      if (!arr.length) continue
      const geo = track(new THREE.BufferGeometry())
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3))
      const pt = new THREE.Points(geo, haloMats[c]); pt.frustumCulled = false; pt.renderOrder = 6
      g.add(pt)
    }
    return g
  }
  const line = (x0, y0, z0, x1, y1, z1, n, sag = 0) => { const a = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); a.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t]) } return a }
  const twinkle = (t) => {
    bulbMats.forEach((m, i) => { const w = Math.max(0, Math.sin(t * 3.0 + i * 1.7)); m.emissiveIntensity = 0.4 + 0.9 * w })
    haloMats.forEach((m, i) => { const w = 0.5 + 0.5 * Math.sin(t * 3.0 + i * 1.7); m.opacity = 0.25 + 0.75 * w; m.size = 0.5 + 0.35 * w })
  }
  const candy = (x, z) => {
    const g = new THREE.Group()
    const r = k.mat(RED), w = k.mat(SNOWC)
    for (let i = 0; i < 6; i++) g.add(k.cyl(0.075, 0.18, i % 2 ? w : r, 0, 0.09 + i * 0.18, 0, { seg: 8 }))
    const arc = new THREE.Mesh(k.geo('xcandy', () => new THREE.TorusGeometry(0.2, 0.075, 6, 12, Math.PI)), r)
    arc.position.set(0.2, 1.08, 0); arc.castShadow = true
    g.add(arc)
    g.position.set(x, 0, z)
    return g
  }
  return { SNOW, snowBox, lump, wreath, santaHat, gift, icicles, bulbString, line, twinkle, candy }
}

// ---------- 눈 내림 (Points 한 장) ----------
export function createSnow({ count = 600, w = 60, h = 26, d = 60, size = 0.2, track = (o) => o } = {}) {
  const geo = track(new THREE.BufferGeometry())
  const base = new Float32Array(count * 3), spd = new Float32Array(count), ph = new Float32Array(count)
  const pos = new Float32Array(count * 3)
  let a = 7777
  const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < count; i++) { base[i * 3] = r() * w; base[i * 3 + 1] = r() * h; base[i * 3 + 2] = r() * d; spd[i] = 0.9 + r() * 1.3; ph[i] = r() * 6.28 }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  // 부드러운 동그라미(그림 파일 없이 캔버스로)
  const c = document.createElement('canvas'); c.width = c.height = 32
  const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 1, 16, 16, 15)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32)
  const tex = track(new THREE.CanvasTexture(c))
  const mat = track(new THREE.PointsMaterial({ map: tex, size, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff }))
  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false; pts.renderOrder = 5
  const fall = new Float32Array(count)
  return {
    points: pts,
    // dt 초, t 시간, (cx,cz) = 눈 상자의 가운데(보통 내 캐릭터 자리). 눈송이는 세상에 고정된 격자라 걸으면 지나가는 것처럼 보인다
    update(dt, t, cx, cz) {
      for (let i = 0; i < count; i++) {
        fall[i] += spd[i] * dt
        const y = (((base[i * 3 + 1] - fall[i]) % h) + h) % h
        const u = ((((base[i * 3] - cx) % w) + w) % w) - w / 2
        const v = ((((base[i * 3 + 2] - cz) % d) + d) % d) - d / 2
        pos[i * 3] = cx + u + Math.sin(t * 0.6 + ph[i]) * 0.5
        pos[i * 3 + 1] = y
        pos[i * 3 + 2] = cz + v
      }
      geo.attributes.position.needsUpdate = true
    },
  }
}

// ---------- 마을: 큰 트리 · 눈사람 · 가로등 ----------
export function buildVillageProps(k, { track }) {
  const P = parts(k, track)
  const g = new THREE.Group()
  const upd = []

  // 큰 트리
  const bt = prop('bigtree')
  const tree = new THREE.Group(); tree.position.set(bt.x, 0, bt.z); g.add(tree)
  tree.add(k.cyl(0.42, 1.2, k.mat(0x7a4a2a), 0, 0.6, 0, { rb: 0.55 }))
  const lv = [[2.2, 2.1, 0.9], [1.78, 2.0, 2.3], [1.36, 1.9, 3.65], [0.94, 1.8, 4.95]]
  lv.forEach(([r, h, y0], i) => {
    tree.add(k.cone(r, h, k.mat(i % 2 ? GREEN2 : GREEN, { roughness: 0.95 }), 0, y0 + h / 2, 0, 18))
    const sc = k.cone(r * 0.62, h * 0.46, P.SNOW, 0, y0 + h - h * 0.23 + 0.03, 0, 18); sc.castShadow = false; tree.add(sc)
  })
  const star = k.ball(0.3, k.glow(GOLD, 1.1), 0, 6.95, 0); tree.add(star)
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const sp = k.cone(0.1, 0.55, k.glow(GOLD, 1), Math.cos(a) * 0.38, 6.95 + Math.sin(a) * 0.38, 0, 6); sp.rotation.z = a - Math.PI / 2; sp.castShadow = false; tree.add(sp) }
  const orn = [RED, GOLD, BLUE, PINK]
  for (let i = 0; i < 26; i++) {
    const t = i / 25, y = 1.4 + t * 5.0, rr = lv[Math.min(3, Math.floor(t * 4))][0] * (1 - ((t * 4) % 1) * 0.82) * 0.86 + 0.15
    const a = i * 2.4
    tree.add(k.ball(0.15, k.glow(orn[i % 4], 0.45, { roughness: 0.25 }), Math.cos(a) * rr, y, Math.sin(a) * rr))
  }
  const strand = []
  for (let i = 0; i < 64; i++) { const t = i / 63, y = 1.1 + t * 5.5, rr = (2.15 * (1 - t) + 0.25) * 0.92; const a = i * 0.62; strand.push([Math.cos(a) * rr, y, Math.sin(a) * rr]) }
  tree.add(P.bulbString(strand))
  upd.push((t) => { star.scale.setScalar(1 + Math.sin(t * 3) * 0.08) })
  // 트리 아래 선물(부딪히는 반지름 밖에 두어 길을 막지 않는다)
  const gs = [[2.15, 0.9, 0.5, RED, GOLD, 0.2], [-2.0, 1.4, 0.45, BLUE, SNOWC, 0.7], [1.2, 2.3, 0.6, 0x56d48a, RED, 1.2], [-0.4, 2.5, 0.4, GOLD, BLUE, 0.1], [2.5, -0.6, 0.38, PINK, SNOWC, 0.5], [-2.3, -0.9, 0.55, RED, SNOWC, 0.3]]
  gs.forEach(([x, z, s, c1, c2, ry]) => tree.add(P.gift(x, 0, z, s, c1, c2, ry)))

  // 눈사람
  const snowman = (x, z, ry) => {
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry
    s.add(k.ball(0.55, P.SNOW, 0, 0.5, 0), k.ball(0.4, P.SNOW, 0, 1.25, 0), k.ball(0.29, P.SNOW, 0, 1.8, 0))
    const dark = k.mat(0x2b2140)
    for (const sx of [-1, 1]) s.add(k.ball(0.04, dark, sx * 0.1, 1.86, 0.26))
    const nose = k.cone(0.045, 0.28, k.mat(0xff8a1f), 0, 1.78, 0.34, 8); nose.rotation.x = Math.PI / 2; s.add(nose)
    for (let i = 0; i < 3; i++) s.add(k.ball(0.04, dark, 0, 1.4 - i * 0.2, 0.38 - i * 0.02))
    s.add(k.torus(0.31, 0.07, k.mat(RED), 0, 1.5, 0, Math.PI / 2))
    const tail = k.box(0.1, 0.4, 0.07, k.mat(RED), 0.2, 1.3, 0.28, { shadow: false }); tail.rotation.z = 0.2; s.add(tail)
    s.add(k.cyl(0.26, 0.05, dark, 0, 2.07, 0, { seg: 14 }), k.cyl(0.17, 0.26, dark, 0, 2.2, 0, { seg: 14 }), k.cyl(0.175, 0.06, k.mat(RED), 0, 2.1, 0, { seg: 14 }))
    for (const sx of [-1, 1]) { const arm = k.cyl(0.025, 0.6, k.mat(0x6b4a2a), sx * 0.6, 1.3, 0, { seg: 5 }); arm.rotation.z = sx * 1.0; s.add(arm) }
    return s
  }
  for (const id of ['snowman1', 'snowman2']) { const p = prop(id); g.add(snowman(p.x, p.z, id === 'snowman1' ? -0.5 : 0.5)) }

  // 가로등: 기둥 + 따뜻한 등 + 빛무리(스프라이트) + 작은 빨간 리본
  const haloTex = track((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,220,150,0.95)'); gr.addColorStop(0.4, 'rgba(255,190,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })())
  const haloMat = track(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  for (const id of ['lamp1', 'lamp2', 'lamp3', 'lamp4']) {
    const p = prop(id)
    const l = new THREE.Group(); l.position.set(p.x, 0, p.z)
    l.add(k.cyl(0.07, 3.0, k.mat(0x2b2140), 0, 1.5, 0, { rb: 0.1, seg: 8 }), k.cyl(0.2, 0.12, k.mat(0x2b2140), 0, 0.06, 0, { rb: 0.25, seg: 10 }))
    l.add(k.ball(0.27, k.glow(0xffe0a0, 1.0), 0, 3.15, 0), k.cone(0.34, 0.3, k.mat(RED), 0, 3.5, 0, 8))
    l.add(k.torus(0.2, 0.05, k.mat(GREEN), 0, 3.4, 0, Math.PI / 2))
    const sp = new THREE.Sprite(haloMat); sp.scale.set(2.6, 2.6, 1); sp.position.set(0, 3.15, 0); sp.renderOrder = 6; l.add(sp)
    g.add(l)
  }
  const sp = createSparkles({ box: [-20, 20, 0.6, 6.5, -16, 20], n: 140, size: 0.55, track, seed: 11 }); g.add(sp.group); upd.push(sp.update)
  const sp2 = createSparkles({ box: [bt.x - 2.6, bt.x + 2.6, 1, 7, bt.z - 2.6, bt.z + 2.6], n: 30, size: 0.45, track, seed: 12 }); g.add(sp2.group); upd.push(sp2.update)
  return { group: g, update(t) { P.twinkle(t); for (const f of upd) f(t) } }
}

// ---------- 건물별 장식 (건물 그룹 로컬 좌표) ----------
export function decorateBuilding(id, g, b, k, { track }) {
  const P = parts(k, track)
  const { w, d, h } = b
  const upd = []
  const add = (...o) => o.forEach((x) => g.add(x))
  if (id === 'arcade') {
    add(P.snowBox(w + 0.5, d + 0.5, 0, h + 0.97, 0, 0, 0, 0.24), P.snowBox(w - 0.6, d - 0.6, 0, h + 1.26, 0, 0, 0, 0.2))
    for (const s of [-1, 1]) { const tx = s * (w / 2 - 0.05), tz = d / 2 - 0.05; const cap = k.cone(0.8, 0.85, P.SNOW, tx, h + 2.8, tz, 16); cap.castShadow = false; add(cap) }
    add(P.santaHat(0, h + 4.2, -0.4, 0.95, 0.3))
    for (const s of [-1, 1]) add(P.wreath(s * 3.7, 2.4, d / 2 + 0.16, 0.82))
    add(P.bulbString(P.line(-w / 2 + 0.3, 5.2, d / 2 + 0.3, w / 2 - 0.3, 5.2, d / 2 + 0.3, 22, 0.25)))
  } else if (id === 'collection') {
    add(P.snowBox(w + 0.3, d + 0.3, 0, 5.28, 0, 0, 0, 0.22))
    const cap = new THREE.Mesh(k.geo('xdome', () => new THREE.SphereGeometry(1.5, 18, 8, 0, Math.PI * 2, 0, 0.82)), P.SNOW)
    cap.position.set(0, b.h + 1.5, -0.4); add(cap)
    add(P.wreath(0, 3.55, d / 2 + 0.12, 0.5))
    add(P.bulbString(P.line(-3.3, 4.12, d / 2 + 1.4, 3.3, 4.12, d / 2 + 1.4, 16, 0.2)))
    const zc = d / 2 + 0.6
    add(P.snowBox(6.9, 1.6, 0, 5.34, zc, 0, 0, 0.12))
  } else if (id === 'atelier') {
    for (let i = 0; i < 3; i++) add(P.snowBox(w + 0.4, 2.7, 0, h + 0.82, -2.5 + i * 2.5, -0.32, 0, 0.2))
    add(P.snowBox(1.3, 1.3, 2.4, h + 3.2, -1.8, 0, 0, 0.3), P.lump(0.5, 2.1, h + 3.4, -1.9), P.lump(0.38, 2.7, h + 3.42, -1.7))
    add(P.gift(2.7, 0, d / 2 + 1.5, 0.7, RED, GOLD, 0.3), P.gift(3.5, 0, d / 2 + 1.35, 0.55, BLUE, SNOWC, -0.3), P.gift(3.1, 0.7, d / 2 + 1.45, 0.45, 0x56d48a, RED, 0.6))
    add(P.wreath(-2.4, 3.1, d / 2 + 0.28, 1.25))
    add(P.bulbString(P.line(-w / 2 + 0.3, h + 0.2, d / 2 + 0.12, w / 2 - 0.3, h + 0.2, d / 2 + 0.12, 16, 0.2)))
  } else if (id === 'home') {
    const rh = 2.5, run = Math.hypot(w / 2 + 0.5, rh) + 0.1, ang = Math.atan2(rh, w / 2 + 0.5)
    for (const s of [-1, 1]) {
      const cx = s * (w / 4 + 0.15), cy = h + 0.3 + rh / 2 + 0.15
      const nx = s * Math.sin(ang) * 0.16, ny = Math.cos(ang) * 0.16
      const sn = P.snowBox(run * 0.98, d + 0.95, cx + nx, cy + ny, 0, 0, -s * ang, 0.2); add(sn)
      // 처마 고드름: 지붕 판의 바깥(낮은) 끝
      const ex = cx + s * Math.cos(ang) * (run / 2), ey = cy - Math.sin(ang) * (run / 2)
      add(P.icicles(-d / 2 - 0.35, d / 2 + 0.35, ey - 0.1, ex, 12, 'z'))
    }
    add(P.snowBox(0.95, 0.95, -1.6, h + 3.5, -0.9, 0, 0, 0.26))
    add(P.wreath(0, 1.45, d / 2 + 0.16, 0.36))
    // 문 옆 눈사람(작은 것) — 울타리와 겹치지 않게 문 가까이
    const sm = new THREE.Group(); sm.position.set(-1.7, 0, d / 2 + 1.2)
    sm.add(k.ball(0.38, P.SNOW, 0, 0.38, 0), k.ball(0.28, P.SNOW, 0, 0.95, 0), k.ball(0.2, P.SNOW, 0, 1.36, 0))
    const nose = k.cone(0.035, 0.2, k.mat(0xff8a1f), 0, 1.35, 0.24, 8); nose.rotation.x = Math.PI / 2; sm.add(nose)
    sm.add(k.torus(0.22, 0.05, k.mat(RED), 0, 1.12, 0, Math.PI / 2), P.santaHat(0, 1.5, 0, 0.45, 0.35))
    add(sm)
    add(P.bulbString(P.line(-w / 2 + 0.2, h + 0.55, d / 2 + 0.16, w / 2 - 0.2, h + 0.55, d / 2 + 0.16, 14, 0.18)))
  } else if (id === 'shop') {
    const R = Math.hypot(w, d) * 0.55, H = 2.8, ch = 1.75, cr = R * (ch / H) * 1.04
    const cap = k.cone(cr, ch, P.SNOW, 0, h + 1.55 + H / 2 - ch / 2 + 0.03, 0, 6); cap.castShadow = false; add(cap)
    // 지붕 꼭대기 큰 리본
    const rb = k.mat(RED)
    const loops = []
    for (const s of [-1, 1]) { const l = k.torus(0.5, 0.14, rb, s * 0.55, h + 3.35, 0, 0); l.rotation.y = 0; l.scale.set(1.2, 1, 0.7); loops.push(l) }
    add(...loops, k.ball(0.2, rb, 0, h + 3.35, 0))
    add(P.candy(1.45, d / 2 + 0.55), P.candy(-1.2, d / 2 + 0.55))
    add(P.wreath(0, 2.95 + 0.4, d / 2 + 0.2, 0.34))
    add(P.bulbString(P.line(-w / 2 + 0.3, 2.35, d / 2 + 1.55, w / 2 - 0.3, 2.35, d / 2 + 1.55, 14, 0.12)))
  } else if (id === 'plane') {
    // 비행기: 몸통 위 눈 + 활주로 가장자리 따뜻한 전구줄
    add(P.snowBox(9, 1.3, 1.4 - 0.0, 2.45 + 1.7, 0, 0, 0, 0.14))
    for (const s of [-1, 1]) add(P.bulbString(P.line(-11, 0.22, s * 3.9, 12, 0.22, s * 3.9, 20, 0)))
  }
  return { update: (t) => { P.twinkle(t); for (const f of upd) f(t) } }
}

// ---------- 집 안 ----------
export function buildHouseXmas(k, { hx, hz, track }) {
  const P = parts(k, track)
  const g = new THREE.Group()
  const upd = []
  // 트리 (뒤 오른쪽 모서리, 책상 옆)
  const T = XMAS_HOUSE.tree
  const tree = new THREE.Group(); tree.position.set(T.x, 0, T.z); tree.scale.setScalar(1.1); g.add(tree)
  tree.add(k.cyl(0.14, 0.5, k.mat(0x7a4a2a), 0, 0.25, 0))
  const lv = [[0.82, 1.0, 0.3], [0.64, 0.95, 1.0], [0.46, 0.9, 1.7]]
  lv.forEach(([r, h, y0], i) => {
    tree.add(k.cone(r, h, k.mat(i % 2 ? GREEN2 : GREEN, { roughness: 0.95 }), 0, y0 + h / 2, 0, 16))
    const sc = k.cone(r * 0.6, h * 0.4, P.SNOW, 0, y0 + h - h * 0.2 + 0.02, 0, 16); sc.castShadow = false; tree.add(sc)
  })
  const star = k.ball(0.14, k.glow(GOLD, 1.1), 0, 2.75, 0); tree.add(star)
  for (let i = 0; i < 12; i++) { const t = i / 11, y = 0.8 + t * 1.75, rr = (0.72 * (1 - t) + 0.12) * 0.88, a = i * 2.3; tree.add(k.ball(0.07, k.glow([RED, GOLD, BLUE, PINK][i % 4], 0.45, { roughness: 0.25 }), Math.cos(a) * rr, y, Math.sin(a) * rr)) }
  const strand = []
  for (let i = 0; i < 30; i++) { const t = i / 29, y = 0.6 + t * 2.0, rr = (0.78 * (1 - t) + 0.1) * 0.95, a = i * 0.7; strand.push([Math.cos(a) * rr, y, Math.sin(a) * rr]) }
  tree.add(P.bulbString(strand))
  upd.push((t) => star.scale.setScalar(1 + Math.sin(t * 3) * 0.08))
  g.add(P.gift(T.x - 1.0, 0, T.z + 0.9, 0.45, RED, GOLD, 0.3), P.gift(T.x - 0.5, 0, T.z + 1.35, 0.36, BLUE, SNOWC, -0.4), P.gift(T.x + 0.1, 0, T.z + 1.1, 0.5, 0x56d48a, RED, 0.8))

  // 벽난로 (뒤 벽, 침대 옆): 벽돌 틀 + 불 + 벽난로 선반 + 양말 3개 + 위 리스
  const F = XMAS_HOUSE.fireplace // 오른쪽 벽에 붙고 방 안쪽(-x)을 본다
  const fp = new THREE.Group(); fp.position.set(hx - 0.45, 0, F.z); fp.rotation.y = -Math.PI / 2; g.add(fp)
  const brick = k.mat(0xb2593a), brick2 = k.mat(0x8f4630)
  fp.add(k.box(1.8, 1.5, 0.8, brick, 0, 0.75, 0))
  for (let i = 0; i < 5; i++) fp.add(k.box(1.82, 0.04, 0.82, brick2, 0, 0.2 + i * 0.28, 0, { shadow: false }))
  fp.add(k.box(1.1, 0.85, 0.2, k.mat(0x2b1f1a), 0, 0.55, 0.36, { shadow: false })) // 아궁이 안쪽
  const fire = [k.cone(0.22, 0.6, k.glow(0xff7a1f, 1.2), -0.15, 0.45, 0.4, 7), k.cone(0.2, 0.52, k.glow(0xffc23c, 1.3), 0.14, 0.42, 0.42, 7), k.cone(0.12, 0.38, k.glow(0xfff0a0, 1.3), 0, 0.38, 0.44, 7)]
  fire.forEach((f) => { f.castShadow = false; fp.add(f) })
  fp.add(k.box(2.1, 0.14, 1.0, k.mat(0x7a4a2a), 0, 1.57, 0.08))
  for (let i = 0; i < 3; i++) {
    const sock = new THREE.Group(); sock.position.set(-0.6 + i * 0.6, 1.5, 0.58)
    const c = [RED, GREEN, GOLD][i]
    sock.add(k.box(0.2, 0.42, 0.12, k.mat(c), 0, -0.22, 0, { shadow: false }), k.box(0.32, 0.12, 0.12, k.mat(SNOWC), 0, 0, 0, { shadow: false }))
    const toe = k.box(0.28, 0.14, 0.12, k.mat(c), 0.08, -0.44, 0, { shadow: false }); sock.add(toe)
    fp.add(sock)
  }
  fp.add(P.wreath(0, 2.5, 0.38, 0.4))
  fp.add(k.ball(0.1, k.glow(GOLD, 0.8), -0.85, 1.72, 0.1), k.ball(0.1, k.glow(RED, 0.8), 0.85, 1.72, 0.1))
  upd.push((t) => fire.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (7 + i * 2) + i) * 0.18; f.material.emissiveIntensity = 1.0 + Math.sin(t * 9 + i) * 0.25 }))

  // 러그 위에 크리스마스 무늬(빨강 · 초록 · 하양 둥근 겹)
  g.add(k.cyl(2.0, 0.03, k.mat(0xd62839), 0, 0.075, 0.3, { shadow: false }), k.cyl(1.45, 0.035, k.mat(0x1f7a46), 0, 0.085, 0.3, { shadow: false }), k.cyl(0.95, 0.04, k.mat(0xfff5f0), 0, 0.095, 0.3, { shadow: false }))
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.add(k.ball(0.07, k.mat(GOLD), Math.cos(a) * 1.72, 0.12, 0.3 + Math.sin(a) * 1.72)) }
  // 침대 담요 위 빨간 띠, 책상 위 작은 트리
  g.add(k.box(2.27, 0.22, 0.42, k.mat(0xd62839), -7.1, 0.86, -5.42 + 0.95, { shadow: false }))
  const mt = new THREE.Group(); mt.position.set(3.75, 1.11, -6.45)
  mt.add(k.cone(0.24, 0.45, k.mat(GREEN), 0, 0.28, 0, 10), k.cone(0.18, 0.4, k.mat(GREEN2), 0, 0.56, 0, 10), k.ball(0.06, k.glow(GOLD, 1), 0, 0.82, 0))
  g.add(mt)
  // 줄 전구: 왼쪽 벽(침대~책장~집게함 위)과 뒤 벽 아래 처짐
  g.add(P.bulbString(P.line(-hx + 0.18, 3.1, -hz + 0.3, -hx + 0.18, 3.1, hz - 0.5, 18, 0.3)))
  g.add(P.bulbString(P.line(-hx + 0.4, 3.55, -hz + 0.2, hx - 0.4, 3.55, -hz + 0.2, 22, 0.2)))
  const hs = createSparkles({ box: [-hx + 0.6, hx - 0.6, 0.8, 3.4, -hz + 0.4, hz - 1.5], n: 66, size: 0.32, track, seed: 21 }); g.add(hs.group); upd.push(hs.update)
  const ts = createSparkles({ box: [T.x - 1.0, T.x + 1.0, 0.6, 3.2, T.z - 0.9, T.z + 0.9], n: 21, size: 0.3, track, seed: 22 }); g.add(ts.group); upd.push(ts.update)
  // 커튼 전구: 창 옆 천장에서 늘어진 줄 5개
  for (let i = 0; i < 5; i++) { const x = -3.4 + i * 0.7; g.add(P.bulbString(P.line(x, 3.6, -hz + 0.25, x, 2.1 + (i % 2) * 0.3, -hz + 0.25, 7, 0))) }
  // 창밖 눈: 창(−1.0, 2.3, 뒤 벽) 유리 앞에서 내리는 눈송이
  const wn = 34
  const wg = track(new THREE.BufferGeometry()), wp = new Float32Array(wn * 3), wb = []
  let a = 4242; const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < wn; i++) wb.push([r() * 2.1, r() * 1.5, r() * 0.25, 0.25 + r() * 0.35, r() * 6.28])
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3))
  const flakeTex = track((() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); const gr = x.createRadialGradient(8, 8, 0.5, 8, 8, 7.5); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 16, 16); return new THREE.CanvasTexture(c) })())
  const wm = track(new THREE.PointsMaterial({ map: flakeTex, size: 0.1, sizeAttenuation: true, transparent: true, depthWrite: false, color: 0xffffff }))
  const wpts = new THREE.Points(wg, wm); wpts.frustumCulled = false; wpts.renderOrder = 5; g.add(wpts)
  upd.push((t) => {
    for (let i = 0; i < wn; i++) {
      const [bx, by, bz, sp, ph] = wb[i]
      wp[i * 3] = -2.05 + bx + Math.sin(t * 0.8 + ph) * 0.08
      wp[i * 3 + 1] = 3.05 - ((by + t * sp) % 1.5)
      wp[i * 3 + 2] = -hz + 0.16 + bz
    }
    wg.attributes.position.needsUpdate = true
  })
  return { group: g, update(t) { P.twinkle(t); for (const f of upd) f(t) } }
}
