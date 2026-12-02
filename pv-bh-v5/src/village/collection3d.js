// 컬렉션 룸 3D: 가운데 통로 양옆(좌우)에 나라마다 부스 하나가 마주 서고, 모은 인형이 그 안에 서 있고 (못 모은 건 어두운 실루엣), 같은 인형을 여러 번 모을수록 더 빛난다.
// 방 구조(좌표·충돌)는 layout.js 의 COLLECTION, 빛 단계는 collectionGlow.js. 이 파일은 그리기만 한다.
// view = [{ id, name:{ko,en}, theme:[밝은색, 진한색], items:[{ id, count }], claim(받을 보상 있음), space }], anyClaim 은 호출 쪽이 넘긴다.
import * as THREE from 'three'
import { createDollGroup, getDollModel } from '../visual/productVisual.js?v=27'
import { PRODUCT_TYPES, productDiameter } from '../products.js?v=27'
import { COLLECTION, BOOTH_W as STAND_W, BOOTH_D as STAND_D, AISLE } from './layout.js?v=27'
import { buildDoorway } from './buildings3d.js?v=27'
import { glowLook, glowLevel } from './collectionGlow.js?v=27'
import { makeLabelSprite, makeSignTexture, SIGN_FONT, fontsReady } from './labels.js?v=27'

const FUR_DOLL_BUDGET = 10 // 털 겹까지 그리는 인형 수(많이 모은 것부터). 나머지는 몸·외곽선만 — 폰에서 그리기 부담을 줄인다
const SLOT_X = [-1.2, 0, 1.2]

function radialTexture(size = 64, stops = [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const x = c.getContext('2d'); const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [o, col] of stops) g.addColorStop(o, col)
  x.fillStyle = g; x.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
function pillarTexture() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 128
  const x = c.getContext('2d'); const g = x.createLinearGradient(0, 128, 0, 0)
  g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.5, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 8, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
// 빛 단계 안내판 그림: 모을수록 달라지는 세 가지 빛
function legendTexture(lang) {
  const W = 768, H = 512
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const paint = () => {
    const x = c.getContext('2d'); x.clearRect(0, 0, W, H)
    x.fillStyle = 'rgba(43,30,74,0.35)'; x.beginPath(); x.roundRect(14, 22, W - 28, H - 28, 44); x.fill()
    x.fillStyle = '#fffaf0'; x.beginPath(); x.roundRect(10, 10, W - 20, H - 30, 44); x.fill()
    x.lineWidth = 10; x.strokeStyle = '#ffffff'; x.stroke(); x.lineWidth = 4; x.strokeStyle = 'rgba(43,30,74,0.5)'; x.beginPath(); x.roundRect(28, 28, W - 56, H - 66, 32); x.stroke()
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
    const T = (txt, px, cx, cy, fill = '#2b2140') => { x.font = `400 ${px}px ${SIGN_FONT}`; x.lineWidth = px * 0.14; x.strokeStyle = 'rgba(255,255,255,0.95)'; x.strokeText(txt, cx, cy); x.fillStyle = fill; x.fillText(txt, cx, cy) }
    T(lang === 'en' ? 'Collect more, shine more!' : '모을수록 빛나요!', 66, W / 2, 92)
    const cols = [['#bfe9ff', '×2', lang === 'en' ? 'soft glow' : '은은한 빛'], ['#ffd23c', '×4', lang === 'en' ? 'golden aura' : '황금빛'], ['#ff7ad6', '×8', lang === 'en' ? 'rainbow beam' : '무지개 빛기둥']]
    cols.forEach(([col, n, txt], i) => {
      const cx = 128 + i * 256, cy = 270
      const g = x.createRadialGradient(cx, cy, 6, cx, cy, 92); g.addColorStop(0, col); g.addColorStop(0.55, col + 'aa'); g.addColorStop(1, col + '00')
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 92, 0, Math.PI * 2); x.fill()
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 30, 0, Math.PI * 2); x.fill()
      x.lineWidth = 6; x.strokeStyle = col; x.stroke()
      T(n, 72, cx, 392); T(txt, 40, cx, 452, '#5a4a85')
    })
  }
  paint()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  fontsReady().then(() => { paint(); t.needsUpdate = true })
  return t
}

export function createCollectionRoom(kit, { track, getLang = () => 'ko' }) {
  const group = new THREE.Group()
  group.visible = false
  let own = [] // 이 방이 따로 만든 지오메트리·재질·텍스처 (다시 지을 때 비운다)
  const mine = (o) => { own.push(o); return o }
  let labels = [] // 이 방의 이름표(빌보드) — village3d 가 크기를 맞춘다
  let fx = [] // 움직이는 효과
  let spotObjs = []
  let tex = null // 공용 텍스처

  function ensureTex() {
    if (tex) return tex
    tex = { radial: radialTexture(), pillar: pillarTexture(), spark: radialTexture(32, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]) }
    return tex
  }
  const silMat = () => (silMat.m ||= track(new THREE.MeshBasicMaterial({ color: 0x4a4370, transparent: true, opacity: 0.82 })))

  function clear() {
    for (const o of [...group.children]) group.remove(o)
    for (const o of own) o.dispose?.()
    own = []; labels = []; fx = []; spotObjs = []
  }

  // ---- 인형 한 칸 ----
  function placeDoll(parent, item, x, y, z, furOn, phase, lang, faceYaw = 0) {
    const own_ = item.count > 0
    const type = PRODUCT_TYPES[item.id]
    const top = type ? type.top : 1, dia = type ? productDiameter(item.id) : 1
    const s = Math.min(1.15 / top, 1.1 / dia, 1.8)
    const slot = new THREE.Group(); slot.position.set(x, y, z)
    // 받침(바닥 원판)
    const pad = new THREE.Mesh(mine(new THREE.CylinderGeometry(0.56, 0.6, 0.07, 28)), mine(new THREE.MeshStandardMaterial({ color: own_ ? 0xffffff : 0x6f6a96, roughness: 0.6 })))
    pad.position.y = 0.035; pad.receiveShadow = true; slot.add(pad)
    const body = new THREE.Group(); body.position.y = 0.07; body.scale.setScalar(s)
    if (own_) body.add(createDollGroup(item.id, { fur: furOn }))
    else { const m = getDollModel(item.id); if (m) body.add(new THREE.Mesh(m.geo, silMat())) }
    slot.add(body)
    const look = own_ ? glowLook(item.count) : null
    const lvl = own_ ? glowLevel(item.count) : 0
    if (look) {
      const T = ensureTex()
      const col = new THREE.Color(look.color)
      const h = top * s
      // 바닥 빛 링
      const ringMat = mine(new THREE.MeshBasicMaterial({ map: T.radial, color: col, transparent: true, opacity: look.ring, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
      const ring = new THREE.Mesh(mine(new THREE.CircleGeometry(0.95, 32)), ringMat)
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; slot.add(ring)
      fx.push({ t: 'ring', mat: ringMat, base: look.ring, phase, rainbow: look.rainbow, col })
      if (look.aura) {
        const am = mine(new THREE.SpriteMaterial({ map: T.radial, color: col, transparent: true, opacity: look.aura, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
        const aura = new THREE.Sprite(am); const as = Math.max(1.6, h * 1.9); aura.scale.set(as, as, 1); aura.position.y = 0.07 + h * 0.5; slot.add(aura)
        fx.push({ t: 'aura', mat: am, base: look.aura, phase, rainbow: look.rainbow, col, sprite: aura, size: as })
      }
      if (look.pillar) {
        const pm = mine(new THREE.MeshBasicMaterial({ map: T.pillar, color: col, transparent: true, opacity: look.pillar, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
        const pil = new THREE.Mesh(mine(new THREE.CylinderGeometry(0.46, 0.58, 3.0, 24, 1, true)), pm); pil.position.y = 1.55; slot.add(pil)
        fx.push({ t: 'pillar', mat: pm, base: look.pillar, phase, rainbow: true, col })
      }
      if (look.sparks) {
        const n = look.sparks, pos = new Float32Array(n * 3)
        const g = mine(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        const sm = mine(new THREE.PointsMaterial({ map: T.spark, color: col, size: lvl >= 3 ? 0.2 : 0.16, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false }))
        const pts = new THREE.Points(g, sm); pts.frustumCulled = false; slot.add(pts)
        fx.push({ t: 'sparks', pts, pos, n, mat: sm, phase, rainbow: look.rainbow, col, h: h + 0.2, r: 0.55 + (lvl >= 3 ? 0.15 : 0) })
      }
    }
    fx.push({ t: 'sway', obj: body, phase, owned: own_, base: faceYaw }) // base: 부스가 돌아가 있어도 인형은 늘 남쪽(문·처음 카메라 쪽)을 보게
    parent.add(slot)
    return slot
  }

  // ---- 전시대 하나 ----
  function buildStand(def, q, lang) {
    const g = new THREE.Group(); g.position.set(q.x, 0, q.z)
    g.rotation.y = q.side < 0 ? Math.PI / 2 : -Math.PI / 2 // 부스 앞면(+z)이 통로를 본다
    const [light, deep] = def.theme || ['#d9c4ff', '#9b74ff']
    const owned = def.items.filter((i) => i.count > 0).length, total = def.items.length
    const done = owned === total && total > 0
    const trim = done ? '#ffd23c' : deep
    const bz = -STAND_D / 2 + 0.08 // 뒤 판 z
    g.add(kit.box(STAND_W, 0.32, STAND_D, kit.mat(deep), 0, 0.16, 0), kit.box(STAND_W - 0.3, 0.05, STAND_D - 0.3, kit.mat(light), 0, 0.34, 0))
    g.add(kit.box(STAND_W - 0.3, 0.3, 0.9, kit.mat(light), 0, 0.47, -0.65), kit.box(STAND_W - 0.2, 0.06, 1.0, kit.mat(trim), 0, 0.64, -0.65, { shadow: false })) // 뒤 단
    g.add(kit.box(STAND_W, 2.1, 0.16, kit.mat(deep), 0, 1.37, bz)) // 뒤 판
    g.add(kit.box(STAND_W + 0.2, 0.18, 0.34, kit.mat(trim), 0, 2.45, bz + 0.02)) // 윗 띠
    for (const sx of [-1, 1]) g.add(kit.box(0.14, 1.5, 0.14, kit.mat(trim), sx * (STAND_W / 2 - 0.05), 0.95, STAND_D / 2 - 0.1), kit.ball(0.13, kit.glow(done ? 0xffd23c : 0xfff1a0, 1), sx * (STAND_W / 2 - 0.05), 1.78, STAND_D / 2 - 0.1)) // 앞 기둥 + 빛 구슬
    g.add(kit.sign(3.1, 0.78, def.name[lang] || def.name.ko, `${owned} / ${total}`, done ? '#ffd23c' : light, '#2b2140', 0, 1.95, bz + 0.12, def.icon || ''))
    if (done) g.add(kit.ball(0.26, kit.glow(0xffd23c, 1.1), 0, 2.85, bz + 0.1)) // 완성 별
    // 인형 6칸: 뒤 줄 3 · 앞 줄 3 (모두 남쪽을 본다)
    def.items.forEach((item, k) => {
      const back = k < 3, x = SLOT_X[k % 3]
      placeDoll(g, item, x, back ? 0.64 : 0.34, back ? -0.65 : 0.5, furSet.has(`${def.id}:${item.id}`), (q.i * 6 + k) * 0.9, lang, 0)
    })
    // 이름표(어느 각도에서도). 보상 안내는 각 나라 전시대가 아니라 중앙 책상(desk)에서만 — 전시대마다 뜨면
    // 어느 나라 보상인지 매칭이 안 돼 헷갈린다는 피드백으로 2026-11-21 제거
    g.userData.spotId = `stand:${def.id}`
    spotObjs.push(g)
    return g
  }
  let furSet = new Set() // 털 겹까지 그릴 인형 (전 전시대에서 많이 모은 순 FUR_DOLL_BUDGET 개)

  function build(view, { anyClaim = false, spaceOpen = false } = {}) {
    clear()
    const lang = getLang() === 'en' ? 'en' : 'ko'
    furSet = new Set(view.flatMap((d) => d.items.filter((i) => i.count > 0).map((i) => ({ k: `${d.id}:${i.id}`, c: i.count }))).sort((a, b) => b.c - a.c).slice(0, FUR_DOLL_BUDGET).map((o) => o.k))
    const hx = COLLECTION.half.x, hz = COLLECTION.half.z
    // 바닥 · 카펫 · 벽
    group.add(kit.box(hx * 2 + 0.6, 0.2, hz * 2 + 0.6, kit.mat(0xf1e4cc), 0, -0.1, 0), kit.box(AISLE + 0.5, 0.04, hz * 2 - 1.2, kit.mat(0xe9658d), 0, 0.02, 0, { shadow: false }), kit.box(AISLE - 0.1, 0.05, hz * 2 - 1.4, kit.mat(0xfff0f6), 0, 0.025, 0, { shadow: false }))
    const wallM = kit.mat(0xeaf4ff), bandM = kit.mat(0x9fd4ff)
    group.add(kit.box(hx * 2 + 0.6, 4.6, 0.3, wallM, 0, 2.3, -hz - 0.15), kit.box(hx * 2 + 0.6, 1.1, 0.34, bandM, 0, 0.55, -hz - 0.14))
    for (const s of [-1, 1]) group.add(kit.box(0.3, 1.8, hz * 2 + 0.3, wallM, s * (hx + 0.15), 0.9, 0), kit.box(0.34, 1.1, hz * 2 + 0.3, bandM, s * (hx + 0.14), 0.55, 0))
    const gapL = -1.0, gapR = 1.0
    group.add(kit.box(gapL + hx + 0.3, 0.6, 0.3, wallM, (-hx - 0.3 + gapL) / 2, 0.3, hz + 0.15), kit.box(hx + 0.3 - gapR, 0.6, 0.3, wallM, (gapR + hx + 0.3) / 2, 0.3, hz + 0.15))
    // 우주 히든이 아직 안 열렸으면 북쪽 벽을 별 무늬 커튼이 가린다(비밀). 열리면 커튼 없이 우주 부스가 같은 방식으로 이어서 선다
    if (!spaceOpen) {
      const cur = new THREE.Group(); cur.position.set(0, 0, -hz + 0.12)
      for (let x = -hx + 0.5, i = 0; x <= hx - 0.4; x += 0.9, i++) cur.add(kit.box(0.86, 3.7, 0.14, kit.mat(i % 2 ? 0x3a2a6a : 0x4b3a85), x, 1.85, 0))
      cur.add(kit.box(hx * 2, 0.14, 0.2, kit.mat(0xffd166), 0, 3.78, 0))
      for (let i = 0; i < 14; i++) cur.add(kit.ball(0.05, kit.glow(0xfff1a0, 0.9), -hx + 0.8 + ((i * 37) % 100) / 100 * (hx * 2 - 1.6), 0.6 + ((i * 53) % 100) / 100 * 2.8, 0.1))
      const q = makeLabelSprite('???', '', { bg: '#5a4a99', fg: '#ffffff', icon: '✨', px: 40, aspect: 2.6, track: mine })
      q.position.set(0, 3.95, 0.3); cur.add(q); labels.push(q)
      group.add(cur)
    }
    // 불빛 (3개)
    for (const f of [-0.6, 0, 0.6]) { const lamp = new THREE.PointLight(0xfff0dd, 34, 24, 1.5); lamp.position.set(0, 4.0, hz * f); group.add(lamp) }
    // 전시대
    view.forEach((def, i) => { const q = COLLECTION.stands[i]; if (q) group.add(buildStand(def, q, lang)) })
    // 입구 문 (집과 같은 문) + 책상 + 안내판
    const { exit, outdoor } = buildDoorway(kit, hz)
    group.add(exit, outdoor); spotObjs.push(exit)
    const D = COLLECTION.desk
    const desk = new THREE.Group(); desk.position.set(D.x, 0, D.z)
    desk.add(kit.box(1.5, 0.95, 1.1, kit.mat(0xa97c44), 0, 0.48, 0), kit.box(1.6, 0.1, 1.2, kit.mat(0xc89a5e), 0, 1.0, 0))
    const book = new THREE.Group(); book.position.set(0, 1.22, 0); book.rotation.x = -0.45
    book.add(kit.box(1.2, 0.12, 0.84, kit.mat(0x7a4dff), 0, 0, 0), kit.box(1.08, 0.08, 0.74, kit.mat(0xfff6e0), 0, 0.09, 0), kit.box(0.04, 0.1, 0.78, kit.mat(0xffd23c), 0, 0.1, 0))
    desk.add(book, kit.ball(0.13, kit.glow(0xffd166, 1), 0.55, 1.55, 0.25))
    const dl = makeLabelSprite(lang === 'en' ? 'Collection' : '도감 · 보상', lang === 'en' ? 'rewards here' : '보상은 여기서', { bg: '#c9b4ff', fg: '#2b2140', icon: '📖', px: 42, aspect: 3.4, track: mine })
    dl.position.set(0, 1.9, 0); desk.add(dl); labels.push(dl)
    // 2026-11-22: "보상!" 3D 박스를 없애고 다른 알림(퀘스트·도감)과 같은 UI 빨간 점으로 통일 — village.js leftItems()의 dot: anyClaim 참고
    desk.userData.spotId = 'desk'
    group.add(desk); spotObjs.push(desk)
    const L = COLLECTION.legend
    const leg = new THREE.Group(); leg.position.set(L.x, 0, L.z)
    const lm = mine(new THREE.MeshBasicMaterial({ map: mine(legendTexture(lang)), transparent: true, toneMapped: false }))
    leg.add(kit.box(0.1, 1.4, 0.1, kit.mat(0x8a5a3a), -0.9, 0.7, 0.05), kit.box(0.1, 1.4, 0.1, kit.mat(0x8a5a3a), 0.9, 0.7, 0.05))
    const board = new THREE.Mesh(mine(new THREE.PlaneGeometry(2.4, 1.6)), lm); board.position.set(0, 1.55, 0.12); leg.add(board)
    group.add(leg)
  }

  const _c = new THREE.Color()
  function update(t) {
    for (const f of fx) {
      if (f.t === 'sway') f.obj.rotation.y = (f.base || 0) + (f.owned ? Math.sin(t * 0.7 + f.phase) * 0.28 : 0)
      else if (f.t === 'bob') f.obj.position.y = f.base + Math.sin(t * 3 + f.phase) * f.amp
      else {
        if (f.rainbow) { _c.setHSL((t * 0.12 + f.phase * 0.05) % 1, 0.85, 0.7); f.col.copy(_c); f.mat.color.copy(_c) }
        if (f.t === 'ring') f.mat.opacity = f.base * (0.75 + 0.25 * Math.sin(t * 2.2 + f.phase))
        else if (f.t === 'aura') { f.mat.opacity = f.base * (0.8 + 0.2 * Math.sin(t * 1.7 + f.phase)); const k = 1 + 0.06 * Math.sin(t * 1.7 + f.phase); f.sprite.scale.set(f.size * k, f.size * k, 1) }
        else if (f.t === 'pillar') f.mat.opacity = f.base * (0.8 + 0.2 * Math.sin(t * 2.6 + f.phase))
        else if (f.t === 'sparks') {
          for (let i = 0; i < f.n; i++) {
            const a = t * (0.6 + (i % 3) * 0.25) + (i / f.n) * Math.PI * 2 + f.phase
            const rise = ((t * 0.35 + i * 0.37 + f.phase) % 1)
            f.pos[i * 3] = Math.cos(a) * f.r * (0.7 + 0.3 * Math.sin(i + t)); f.pos[i * 3 + 1] = 0.15 + rise * f.h; f.pos[i * 3 + 2] = Math.sin(a) * f.r * (0.7 + 0.3 * Math.sin(i * 1.7 + t))
          }
          f.pts.geometry.attributes.position.needsUpdate = true
        }
      }
    }
  }

  return { group, build, update, get labels() { return labels }, spotObjects: () => spotObjs, dispose() { clear(); tex && Object.values(tex).forEach((x) => x.dispose()); tex = null } }
}
