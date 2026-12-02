// 개발 전용 아이템 시트 (itemsheet.html). avatarItems_*.js 의 ITEM_VISUALS 를 전부 모아 여러 각도·머리형·피부톤·조합으로 한 장에 찍는다.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildAvatar, HAIR_STYLES, SKIN_TONES, HAIR_COLORS, applyCovers, countTriangles } from '../visual/avatarBody.js?v=29'
import { CATALOG, CATALOG_BY_ID, STARTER_SET } from '../avatar/avatarData.js?v=29'

const mods = { '../visual/avatarItems_basic.js': await import('../visual/avatarItems_basic.js?v=29'), '../visual/avatarItems_boomhill.js': await import('../visual/avatarItems_boomhill.js?v=29'), '../visual/avatarItems_country.js': await import('../visual/avatarItems_country.js?v=29'), '../visual/avatarItems_fancy.js': await import('../visual/avatarItems_fancy.js?v=29'), '../visual/avatarItems_fun.js': await import('../visual/avatarItems_fun.js?v=29') }
const VIS = {}
for (const m of Object.values(mods)) Object.assign(VIS, m.ITEM_VISUALS || {})

const q = new URLSearchParams(location.search)
const mode = q.get('mode') || 'views'
const cell = Number(q.get('cell') || 150)
const hairColor = q.get('hc') || 'brown'
const skinQ = Number(q.get('skin') || 3)
const hairQ = q.get('hair') || 'hair_m1'
const view = q.get('view') || 'full'

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.8
renderer.setClearColor(0xfff6e5, 1)
const scene = new THREE.Scene()
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.55
pmrem.dispose()
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
key.position.set(1.5, 3, 4)
scene.add(key)
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
renderer.setPixelRatio(1)
const sheet = document.getElementById('sheet')

// ---------- 입히기 ----------
const stats = {}
const meshesOf = (av) => { const s = new Set(); av.traverse((o) => o.isMesh && s.add(o)); return s }
const triOf = (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3
// ids: 입힐 아이템 id 목록. 빠진 칸은 기본 무료 세트로 채운다(base=none 이면 비움)
function dress(av, ids) {
  const slots = { ...STARTER_SET }
  if (q.get('base') === 'none') for (const k of Object.keys(slots)) slots[k] = null
  for (const id of ids) { const it = CATALOG_BY_ID[id]; if (it) slots[it.slot] = id }
  let covers = []
  for (const id of Object.values(slots)) {
    const fn = id && VIS[id]
    if (!fn) continue
    const before = meshesOf(av)
    const r = fn(av, {}) || {}
    covers = covers.concat(r.covers || [])
    if (!stats[id]) {
      let body = 0, line = 0
      av.traverse((o) => { if (o.isMesh && !before.has(o)) { if (o.name.endsWith(':line')) line += triOf(o); else body += triOf(o) } })
      stats[id] = { body, line, covers: r.covers || [] }
    }
  }
  applyCovers(av, covers)
  return av
}
const build = (hair, skin, ids, extra = {}) => {
  const st = HAIR_STYLES.find((s) => s.id === hair)
  return dress(buildAvatar({ gender: st.gender, skin, hair, hairColor: extra.hc || hairColor }), ids)
}
const del = (av) => av.traverse((o) => o.isMesh && o.geometry.dispose())

// ---------- 찍기 ----------
function shot(av, w, h, { yaw = 0, view: v = 'full' } = {}) {
  renderer.setSize(w, h, false)
  cam.aspect = w / h
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  av.rotation.y = yaw
  scene.add(av)
  const fit = 1 / Math.min(1, cam.aspect * 1.2)
  if (v === 'head') { cam.position.set(0, 1.36, 2.7 * fit); cam.lookAt(0, 1.34, 0) }
  else if (v === 'upper') { cam.position.set(0, 1.0, 3.3 * fit); cam.lookAt(0, 0.95, 0) }
  else if (v === 'lower') { cam.position.set(0, 0.34, 2.3 * fit); cam.lookAt(0, 0.3, 0) }
  else { cam.position.set(0, 1.02, 3.9 * fit); cam.lookAt(0, 0.9, 0) }
  cam.updateProjectionMatrix()
  renderer.render(scene, cam)
  c.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h)
  scene.remove(av)
  return c
}
function row(label, canvases, caps = null) {
  const r = document.createElement('div')
  r.className = 'row'
  const l = document.createElement('div')
  l.className = 'lab'
  l.textContent = label
  r.appendChild(l)
  canvases.forEach((c, i) => {
    if (caps) {
      const w = document.createElement('div')
      w.appendChild(c)
      const t = document.createElement('div')
      t.className = 'cap'
      t.textContent = caps[i]
      w.appendChild(t)
      r.appendChild(w)
    } else r.appendChild(c)
  })
  sheet.appendChild(r)
}
const deg = (d) => (d * Math.PI) / 180
const H = Math.round(cell * 1.25)
const slotQ = q.get('slot')
const idsQ = q.get('ids') ? q.get('ids').split(',') : null
const catalogIds = CATALOG.map((x) => x.id).filter((id) => VIS[id])
const pick = (slot) => catalogIds.filter((id) => (!slot || CATALOG_BY_ID[id].slot === slot) && (!idsQ || idsQ.includes(id)))
const nm = (id) => CATALOG_BY_ID[id].name.ko
const one = (hair, skin, ids, w, h, o = {}) => { const av = build(hair, skin, ids, o); const c = shot(av, w, h, o); del(av); return c }
const hairIds = HAIR_STYLES.map((s) => s.id)

if (mode === 'views') {
  const dims = view === 'full' ? [cell, H] : [cell, cell]
  for (const id of pick(slotQ)) {
    row(nm(id), [0, 45, 90, 180, 270].map((d) => one(hairQ, skinQ, [id], ...dims, { yaw: deg(d), view })), ['앞', '3/4', '옆', '뒤', '반대 옆'])
  }
} else if (mode === 'hats') {
  const yaw = { front: 0, side: 90, back: 180, three: 40 }[q.get('view') || 'three']
  for (const id of pick('hat')) row(nm(id), hairIds.map((h) => one(h, skinQ, [id], cell, cell, { yaw: deg(yaw), view: 'head' })), HAIR_STYLES.map((s) => s.name))
} else if (mode === 'skins') {
  for (const id of pick(slotQ)) row(nm(id), SKIN_TONES.map((t) => one(hairQ, t.id, [id], cell, H, { view })), SKIN_TONES.map((t) => `피부 ${t.id}`))
} else if (mode === 'outfit') {
  const yaw = { front: 0, side: 90, back: 180, three: 40 }[q.get('view') || 'three']
  const bottoms = pick('bottom')
  for (const top of pick('top')) row(nm(top), bottoms.map((b) => one(hairQ, skinQ, [top, b], cell, H, { yaw: deg(yaw) })), bottoms.map(nm))
} else if (mode === 'shoes') {
  const yaw = { front: 0, side: 90, back: 180, three: 40 }[q.get('view') || 'three']
  const bottoms = pick('bottom')
  for (const s of pick('shoes')) row(nm(s), bottoms.map((b) => one(hairQ, skinQ, [s, b], cell, cell, { yaw: deg(yaw), view: 'lower' })), bottoms.map(nm))
} else if (mode === 'detail') {
  const v = q.get('view') || 'head'
  for (const id of pick(slotQ)) row(nm(id), [0, 40, 90, 180].map((d) => one(hairQ, skinQ, [id], cell, v === 'full' ? H : cell, { yaw: deg(d), view: v })), ['앞', '3/4', '옆', '뒤'])
} else if (mode === 'tris') {
  for (const id of pick(slotQ)) build(hairQ, skinQ, [id]).traverse(() => {})
}

// 모든 아이템 통계 (tris 모드는 전부, 아닌 모드는 찍힌 것만)
if (mode === 'tris' || q.get('stats')) for (const id of catalogIds) if (!stats[id]) del(build(hairQ, skinQ, [id]))
const info = document.createElement('div')
info.id = 'info'
const ordered = catalogIds.filter((id) => stats[id])
info.textContent = '삼각형(본체/외곽선) ' + ordered.map((id) => `${nm(id)} ${stats[id].body}/${stats[id].line}`).join('  ·  ')
sheet.appendChild(info)
const a = buildAvatar({ gender: 'm', skin: 3, hair: 'hair_m3' })
window.__tris = countTriangles(a)
window.__stats = stats
window.__sheetDone = true
