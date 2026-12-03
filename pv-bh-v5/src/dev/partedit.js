// 개발 전용: 인형 부품 하나하나(위치·크기·방향·색·털 유무)를 직접 만지는 도구.
// furtune.html(털 전체 느낌)과 달리 이건 "어느 부품"을 "어떻게" 바꿀지 고르는 도구다.
// 구조(어떤 부품을 쓸지: 타원체냐 막대냐, 눈·코·입을 새로 넣거나 빼는 것)는 여전히 코드로만 가능 —
// 이미 있는 부품의 위치/크기/회전/색/털(길이·색·유무)만 자유롭게 조정해서 "값 내보내기"로 채팅에 붙여넣으면 반영해 드립니다.
// 3D 화면에서 부품을 직접 클릭해도 선택됩니다. 부품 이름은 소스 코드의 줄 끝 주석(// ...)을 그대로 가져와 붙입니다.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { PRODUCT_TYPES, PRODUCT_IDS } from '../products.js?v=36'
import { bodyMaterialFor, outlineMaterialFor, buildFurMeshes, isFurryDoll, FUR_OVERRIDES, FUR_TUNE_DEFAULTS } from '../visual/productVisual.js?v=36'
import { makeStaticKeyring } from '../visual/keyringSim.js?v=36'
import { createSnapshot, loadSnapshot, renameSnapshot, deleteSnapshot } from './parteditSnapshots.js?v=36'
import { SCHEMA, getAt, setAt, colorToHex, deepClone, mergeOverride, partsSignature, FUR_KEYS, SHELL_DEFAULT, effectiveFur, furOverrideLiteral } from './parteditCore.js?v=36'
import { BUILDERS_KOREA } from '../visual/buildersKorea.js?v=36'
import { BUILDERS_JAPAN } from '../visual/buildersJapan.js?v=36'
import { BUILDERS_FRANCE } from '../visual/products_france_visual.js?v=36'
import { BUILDERS_USA } from '../visual/products_usa_visual.js?v=36'
import { BUILDERS_BRAZIL } from '../visual/products_brazil_visual.js?v=36'
import { BUILDERS_AUSTRALIA } from '../visual/products_australia_visual.js?v=36'
import { BUILDERS_NEWZEALAND } from '../visual/products_newzealand_visual.js?v=36'
import { BUILDERS_CANADA } from '../visual/products_canada_visual.js?v=36'
import { BUILDERS_SPACE_MOON } from '../visual/buildersSpaceMoon.js?v=36'
import { BUILDERS_SPACE_MARS } from '../visual/buildersSpaceMars.js?v=36'
import { BUILDERS_SPACE_SATURN } from '../visual/buildersSpaceSaturn.js?v=36'
import { BUILDERS_SPACE_JUPITER } from '../visual/buildersSpaceJupiter.js?v=36'

import { buildWithPatches } from '../visual/partPatches.js?v=36'
const BUILDERS = { ...BUILDERS_KOREA, ...BUILDERS_JAPAN, ...BUILDERS_FRANCE, ...BUILDERS_USA, ...BUILDERS_BRAZIL, ...BUILDERS_AUSTRALIA, ...BUILDERS_NEWZEALAND, ...BUILDERS_CANADA, ...BUILDERS_SPACE_MOON, ...BUILDERS_SPACE_MARS, ...BUILDERS_SPACE_SATURN, ...BUILDERS_SPACE_JUPITER }

// ---------- 부품 이름: 소스 코드 줄 끝 주석을 읽어 온다 ----------
// __PART_OVERRIDE 안에서 스택트레이스를 떠서 "어느 빌더 파일의 몇 번째 줄에서 호출됐는지" 찾고,
// 그 줄 끝의 // 주석을 그대로 이름으로 쓴다 (코드에 있는 설명 그대로라 가장 정확하다).
const BUILDER_FILES = ['buildersKorea.js', 'buildersJapan.js', 'products_france_visual.js', 'products_usa_visual.js', 'products_brazil_visual.js', 'products_australia_visual.js', 'products_newzealand_visual.js', 'products_canada_visual.js', 'buildersSpaceMoon.js', 'buildersSpaceMars.js', 'buildersSpaceSaturn.js', 'buildersSpaceJupiter.js']
const sourceByFile = {}
async function preloadSources() {
  await Promise.all(BUILDER_FILES.map(async (f) => {
    try { sourceByFile[f] = (await (await fetch('/src/visual/' + f)).text()).split('\n') } catch { sourceByFile[f] = [] }
  }))
}
function labelForFrame(stack, kind, i) {
  const lines = (stack || '').split('\n')
  for (const line of lines) {
    const file = BUILDER_FILES.find((f) => line.includes(f))
    if (!file) continue
    const m = line.match(/:(\d+):(\d+)\)?\s*$/)
    if (!m) continue
    const text = (sourceByFile[file] || [])[Number(m[1]) - 1] || ''
    const cm = text.match(/\/\/\s*(.+)$/)
    if (cm) return cm[1].trim()
    break
  }
  return `${kind} #${i}`
}

const view = document.getElementById('view')
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.85
renderer.setClearColor(0x15102a, 1)
view.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.6
pmrem.dispose()
new RGBELoader().load('./env/studio_small_03_256.hdr', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping
  const p2 = new THREE.PMREMGenerator(renderer)
  const old = scene.environment
  scene.environment = p2.fromEquirectangular(tex).texture
  p2.dispose()
  old?.dispose()
})
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
key.position.set(1.5, 3, 4)
scene.add(key)

const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 20)
cam.position.set(0, 0.55, 2.2)
const controls = new OrbitControls(cam, renderer.domElement)
controls.target.set(0, 0.45, 0)
controls.enableDamping = true

let group = null
let pickGroup = null // 보이지 않는 클릭용 겹치기 도형들 (부품마다 하나)
let currentId = null
let capturedParts = [] // 이번 빌드에서 잡힌 부품 목록: { i, kind, label, args(현재 값) }
const STORAGE_KEY = 'partedit_overrides_v1'
const SNAPSHOT_KEY = 'partedit_snapshots_v1'
const overrides = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') // id -> { partIndex -> args 배열 } — 새로고침해도 남는다
let snapshots = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || '[]')
// 인형 전체 털 설정(길이·모량 등): id -> { off?, len?, thick?, ... } 바꾼 키만 저장
const FUR_STORAGE_KEY = 'partedit_fur_v1'
const furTunes = JSON.parse(localStorage.getItem(FUR_STORAGE_KEY) || '{}')
// 편집값을 저장했을 때의 부품 목록 서명 — 코드가 바뀌어 번호가 어긋났는지 확인용
const SIG_KEY = 'partedit_sigs_v1'
const sigs = JSON.parse(localStorage.getItem(SIG_KEY) || '{}')
// 이전 버전 편집기에서 저장해 서명이 없는데, 그 뒤 부품 목록 자체가 바뀐 인형(편집값 번호가 어긋났을 수 있음)
const STRUCTURE_CHANGED = new Set(['bison', 'capybara', 'sheep'])
const forceApply = new Set() // 번호가 어긋났어도 사용자가 "그래도 적용"을 고른 인형
let staleInfo = null // 현재 인형의 편집값이 어긋났을 때 { saved, now }
const partsByDoll = {} // id -> capturedParts (내보내기에서 라벨 쓰려고 들렀던 인형은 캐시해 둔다)
const expanded = {} // id -> Set(partIndex) 펼쳐진 부품 (다시 그려도 유지)
let selectedIdx = null
function saveOverrides() { localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides)) }
function saveSnapshots() { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshots)) }
function saveFur() { localStorage.setItem(FUR_STORAGE_KEY, JSON.stringify(furTunes)) }
function saveSigs() { localStorage.setItem(SIG_KEY, JSON.stringify(sigs)) }
function replaceFur(next) {
  for (const key of Object.keys(furTunes)) delete furTunes[key]
  Object.assign(furTunes, next || {})
  saveFur()
}
function replaceOverrides(next) {
  for (const key of Object.keys(overrides)) delete overrides[key]
  Object.assign(overrides, next || {})
  saveOverrides()
}
function dollsWithChanges() {
  const ids = new Set(Object.keys(overrides).filter((id) => Object.keys(overrides[id] || {}).length))
  for (const id of Object.keys(furTunes)) if (Object.keys(furTunes[id] || {}).length) ids.add(id)
  return [...ids]
}
// 화면에 안 그리고 부품 목록만 잡는다 (아직 안 들른 인형을 "전체 내보내기"에서 라벨로 쓰려고)
function captureHeadless(id) {
  const myOverrides = (overrides[id] ||= {})
  const parts = []
  globalThis.__PART_OVERRIDE = (i, kind, args) => {
    const ov = myOverrides[i]
    const merged = ov ? mergeOverride(args, ov) : null
    parts.push({ i, kind, label: labelForFrame(new Error().stack, kind, i), args: deepClone(merged || args) })
    return merged
  }
  buildWithPatches(id, BUILDERS[id])
  globalThis.__PART_OVERRIDE = null
  partsByDoll[id] = parts
  return parts
}

// 부품 하나의 대략적인 중심점+반지름 (클릭 판정용 보이지 않는 도형, 정확하지 않아도 됨)
function hitSphereFor(part) {
  const a = part.args
  if (part.kind === 'ell') return { c: a[0], r: Math.max(...a[1]) }
  if (part.kind === 'limb' || part.kind === 'arm') {
    const [ax, ay, az] = a[0], [bx, by, bz] = a[1]
    return { c: [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2], r: Math.hypot(ax - bx, ay - by, az - bz) / 2 + a[2] * 1.4 }
  }
  if (part.kind === 'cone') return { c: a[0], r: Math.max(a[1], a[2] / 2) }
  if (part.kind === 'cyl') return { c: a[0], r: Math.max(a[1], a[2] / 2, a[4]?.rBot || 0) }
  if (part.kind === 'slab') return { c: a[0], r: Math.max(...a[1]) }
  if (part.kind === 'coneBT') {
    const [ax, ay, az] = a[0], [bx, by, bz] = a[1]
    return { c: [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2], r: Math.hypot(ax - bx, ay - by, az - bz) / 2 + a[2] }
  }
  if (part.kind === 'arc') return { c: a[0], r: a[1] + a[2] }
  if (part.kind === 'arcOn') return { c: a[0], r: a[1] + a[2] }
  if (part.kind === 'face' || part.kind === 'bump' || part.kind === 'poly') {
    const head = a[0], yaw = a[1], pitch = a[2]
    const d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
    return { c: [head.c[0] + d[0] * head.r[0], head.c[1] + d[1] * head.r[1], head.c[2] + d[2] * head.r[2]], r: (part.kind === 'face' ? Math.max(...a[3]) : Math.max(a[3], a[4])) * 1.6 }
  }
  return null
}

// 지금 코드가 만드는 부품 목록의 서명(편집값 없이 한 번 돌려 본다)
function signatureOf(id) {
  const parts = []
  globalThis.__PART_OVERRIDE = (i, kind) => { parts.push({ i, kind }); return null }
  try { buildWithPatches(id, BUILDERS[id]) } finally { globalThis.__PART_OVERRIDE = null }
  return partsSignature(parts)
}

let bodyMesh = null // 클릭 판정에 쓰는 본체 메시(정점마다 부품 번호 partIdx 가 들어 있다)
let highlightMesh = null
function furState(id) { return effectiveFur(furTunes[id], FUR_OVERRIDES[id], FUR_TUNE_DEFAULTS) }
function rebuildFurOnly() {
  if (!group || !lastBuilt) return
  for (const o of [...group.children]) {
    if (o.userData?.isFur) { group.remove(o); o.material.dispose?.() } // 쉘 퍼 메시만 지우고 다시 쌓는다
  }
  const f = furState(currentId)
  if (f.off) return
  for (const fm of buildFurMeshes(currentId, f.tune, f.shellCount, lastBuilt)) group.add(fm)
}
let lastBuilt = null

function rebuild(renderUI = true) {
  if (!group) { group = new THREE.Group(); scene.add(group); pickGroup = new THREE.Group(); group.add(pickGroup) }
  while (group.children.length) { const c = group.children.pop(); c.geometry?.dispose?.(); c.material?.dispose?.() }
  pickGroup = new THREE.Group()
  highlightMesh = null
  capturedParts = []
  const myOverrides = (overrides[currentId] ||= {})
  // 코드가 바뀌어 부품 번호가 어긋났으면 엉뚱한 부품이 바뀌지 않도록 저장된 편집값을 적용하지 않고 알린다
  const nowSig = signatureOf(currentId)
  const hasOv = Object.keys(myOverrides).length > 0
  const sigMismatch = sigs[currentId] ? sigs[currentId] !== nowSig : STRUCTURE_CHANGED.has(currentId)
  staleInfo = hasOv && sigMismatch && !forceApply.has(currentId) ? { saved: sigs[currentId] || '(서명 없음)', now: nowSig } : null
  globalThis.__PART_OVERRIDE = (i, kind, args) => {
    const ov = staleInfo ? null : myOverrides[i]
    const merged = ov ? mergeOverride(args, ov) : null
    const label = labelForFrame(new Error().stack, kind, i)
    capturedParts.push({ i, kind, label, args: deepClone(merged || args) })
    return merged
  }
  let built
  try { built = buildWithPatches(currentId, BUILDERS[currentId]) } finally { globalThis.__PART_OVERRIDE = null }
  lastBuilt = built
  partsByDoll[currentId] = capturedParts
  bodyMesh = new THREE.Mesh(built.geo, bodyMaterialFor(currentId))
  group.add(bodyMesh)
  if (built.outline) group.add(new THREE.Mesh(built.outline, outlineMaterialFor(currentId)))
  if (built.keyring) group.add(makeStaticKeyring(built.keyring))
  const f = furState(currentId)
  if (!f.off) for (const fm of buildFurMeshes(currentId, f.tune, f.shellCount, built)) group.add(fm) // 게임과 같은 털 + 이 도구에서 바꾼 털 설정 + 방금 편집한 지오메트리
  // (정점 번호로 정확히 못 집는 부품용) 보이지 않는 대략 구 — 보조 판정
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  capturedParts.forEach((part) => {
    const hs = hitSphereFor(part)
    if (!hs) return
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), hitMat)
    m.position.set(...hs.c)
    m.scale.setScalar(Math.max(hs.r, 0.02))
    m.userData.partIndex = part.i
    m.userData.radius = hs.r
    pickGroup.add(m)
  })
  group.add(pickGroup)
  const h = PRODUCT_TYPES[currentId]?.top || 1
  group.position.y = -h * 0.5
  controls.target.set(0, h * 0.12, 0)
  setHighlight(selectedIdx)
  if (renderUI) renderPanel()
  else updateStatus()
}

function selectDoll(id) {
  currentId = id
  selectedIdx = null
  rebuild()
  renderFurPanel()
}

// 선택한 부품만 반투명 하늘색으로 겹쳐 보여 준다 (3D 화면에서 \"지금 어느 부품이지\"를 바로 확인)
function setHighlight(idx) {
  if (highlightMesh) { group.remove(highlightMesh); highlightMesh.geometry.dispose(); highlightMesh.material.dispose(); highlightMesh = null }
  if (idx == null || !bodyMesh) return
  const g = bodyMesh.geometry
  const pi = g.attributes.partIdx, pos = g.attributes.position
  if (!pi) return
  const idxArr = g.index ? g.index.array : null
  const triCount = (idxArr ? idxArr.length : pos.count) / 3
  const out = []
  for (let t = 0; t < triCount; t++) {
    const a = idxArr ? idxArr[t * 3] : t * 3, b = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1, c = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2
    if (Math.round(pi.getX(a)) !== idx) continue
    for (const v of [a, b, c]) out.push(pos.getX(v), pos.getY(v), pos.getZ(v))
  }
  if (!out.length) return
  const hg = new THREE.BufferGeometry()
  hg.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0x6cf0ff, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))
  m.renderOrder = 999
  highlightMesh = m
  group.add(m)
}

function markSelected() {
  list.querySelectorAll('details.part').forEach((b) => b.classList.toggle('selected', Number(b.dataset.i) === selectedIdx))
}
function selectPart(idx, { scroll = true, rerender = true } = {}) {
  selectedIdx = idx
  ;(expanded[currentId] ||= new Set()).add(idx)
  setHighlight(idx)
  if (rerender) renderPanel()
  else markSelected()
  if (scroll) requestAnimationFrame(() => list.querySelector(`details[data-i="${idx}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}

// ---------- 3D 화면 클릭으로 선택 ----------
// 눈에 보이는 면을 직접 쏴서(정점의 partIdx) 정확한 부품을 고른다. 놓치면(키링 등) 보조 구 중 가장 작은 것을 고른다.
// 돌리려고 끌었을 때(5px 이상 움직임)는 선택하지 않는다.
const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()
window.__pe = { get pickGroup() { return pickGroup }, get capturedParts() { return capturedParts }, get bodyMesh() { return bodyMesh }, get group() { return group }, cam, raycaster, mouse, pickAt: null }
let downAt = null
renderer.domElement.addEventListener('pointerdown', (ev) => { downAt = { x: ev.clientX, y: ev.clientY } })
function pickAtClient(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, cam)
  let idx = null
  if (bodyMesh) {
    const hit = raycaster.intersectObject(bodyMesh, false)[0]
    const pi = bodyMesh.geometry.attributes.partIdx
    if (hit && pi && hit.face) { const v = Math.round(pi.getX(hit.face.a)); if (v >= 0) idx = v }
  }
  if (idx == null) {
    const hits = raycaster.intersectObjects(pickGroup.children, false)
    if (hits.length) idx = hits.reduce((best, h) => (h.object.userData.radius < best.object.userData.radius ? h : best)).object.userData.partIndex
  }
  return idx
}
window.__pe.pickAt = pickAtClient
renderer.domElement.addEventListener('pointerup', (ev) => {
  if (!downAt) return
  const moved = Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y)
  downAt = null
  if (moved > 5) return
  const idx = pickAtClient(ev.clientX, ev.clientY)
  if (idx != null) selectPart(idx)
})

// ---------- 패널 ----------
const sel = document.getElementById('dollSel')
for (const id of PRODUCT_IDS) {
  const o = document.createElement('option')
  o.value = id
  o.textContent = id
  sel.appendChild(o)
}
sel.addEventListener('change', () => selectDoll(sel.value))

const list = document.getElementById('partList')
const filterInput = document.getElementById('filterInput')

// SCHEMA 에서 이 kind 의 color 필드 path 를 찾는다 (override 저장할 때 숫자/Color객체 대신 항상 hex 문자열로 고정해 두려고)
function colorPathFor(kind) {
  const f = SCHEMA[kind]?.find((f) => f.kind === 'color')
  return f?.path
}
function fieldInput(part, field) {
  const cur = getAt(part.args, field.path)
  const wrap = document.createElement('div')
  wrap.className = 'field'
  const lab = document.createElement('label')
  lab.textContent = field.label
  wrap.appendChild(lab)
  const onChange = (val) => {
    const ov = (overrides[currentId] ||= {})
    const base = ov[part.i] || deepClone(part.args)
    setAt(base, field.path, val)
    const cp = colorPathFor(part.kind) // 색 필드는 숫자/Color객체로 남아있을 수 있어 항상 hex 문자열로 고정
    if (cp) { const cv = getAt(base, cp); if (cv !== undefined) setAt(base, cp, colorToHex(cv)) }
    ov[part.i] = base
    saveOverrides()
    sigs[currentId] = partsSignature(capturedParts); saveSigs()
    rebuild(false) // 패널을 다시 그리면 끌고 있던 슬라이더가 사라져 드래그가 끊긴다 — 3D 만 다시 만든다
    const box = wrap.closest('details')
    if (box) {
      box.classList.add('edited')
      if (field.kind === 'color') { const sw = box.querySelector('.sw'); if (sw) sw.style.background = val }
    }
  }
  if (field.kind === 'color') {
    const inp = document.createElement('input')
    inp.type = 'color'
    inp.value = colorToHex(cur ?? '#888888')
    const txt = document.createElement('input')
    txt.type = 'text'
    txt.className = 'numtxt'
    txt.value = inp.value
    inp.addEventListener('input', () => { txt.value = inp.value; onChange(inp.value) })
    txt.addEventListener('change', () => {
      let v = txt.value.trim()
      if (!v.startsWith('#')) v = '#' + v
      try { inp.value = colorToHex(v) } catch { return }
      txt.value = inp.value
      onChange(inp.value)
    })
    wrap.appendChild(inp); wrap.appendChild(txt)
  } else if (field.kind === 'bool') {
    const inp = document.createElement('input')
    inp.type = 'checkbox'
    inp.checked = cur !== undefined ? !!cur : !!field.default
    inp.addEventListener('change', () => onChange(inp.checked))
    wrap.appendChild(inp)
  } else if (field.kind === 'deg') {
    const inp = document.createElement('input')
    inp.type = 'range'
    inp.min = -180; inp.max = 180; inp.step = 1
    inp.value = ((cur ?? 0) * 180) / Math.PI
    const txt = document.createElement('input')
    txt.type = 'number'
    txt.className = 'numtxt'
    txt.step = 1
    txt.value = Number(inp.value).toFixed(1)
    const apply = (deg) => { onChange((Number(deg) * Math.PI) / 180) }
    inp.addEventListener('input', () => { txt.value = inp.value; apply(inp.value) })
    txt.addEventListener('change', () => {
      const v = Number(txt.value)
      if (Number.isNaN(v)) return
      if (v < Number(inp.min)) inp.min = v
      if (v > Number(inp.max)) inp.max = v
      inp.value = v
      apply(v)
    })
    wrap.appendChild(inp); wrap.appendChild(txt)
  } else if (field.kind === 'fur') {
    const sel2 = document.createElement('select')
    const curFur = cur
    ;[['inherit', '기본(종류 기본값)'], ['off', '털 없음'], ['on', '털 있음(길이 지정)']].forEach(([v, t]) => {
      const o = document.createElement('option'); o.value = v; o.textContent = t; sel2.appendChild(o)
    })
    sel2.value = curFur === false ? 'off' : curFur && typeof curFur === 'object' ? 'on' : 'inherit'
    const lenInp = document.createElement('input')
    lenInp.type = 'range'; lenInp.min = 0.3; lenInp.max = 2; lenInp.step = 0.05
    lenInp.value = curFur && curFur.len ? curFur.len : 1
    lenInp.style.display = sel2.value === 'on' ? 'block' : 'none'
    const lenTxt = document.createElement('input')
    lenTxt.type = 'number'; lenTxt.className = 'numtxt'; lenTxt.step = 0.05
    lenTxt.value = lenInp.value
    lenTxt.style.display = lenInp.style.display
    sel2.addEventListener('change', () => {
      const on = sel2.value === 'on'
      lenInp.style.display = lenTxt.style.display = on ? 'block' : 'none'
      onChange(sel2.value === 'off' ? false : on ? { len: Number(lenInp.value) } : null)
    })
    lenInp.addEventListener('input', () => { lenTxt.value = lenInp.value; onChange({ len: Number(lenInp.value) }) })
    lenTxt.addEventListener('change', () => { const v = Number(lenTxt.value); if (Number.isNaN(v)) return; lenInp.value = v; onChange({ len: v }) })
    wrap.appendChild(sel2); wrap.appendChild(lenInp); wrap.appendChild(lenTxt)
  } else {
    const inp = document.createElement('input')
    inp.type = 'range'
    inp.min = field.min ?? -1; inp.max = field.max ?? 1; inp.step = field.step ?? 0.01
    const curNum = Number(cur ?? 0)
    if (curNum < Number(inp.min)) inp.min = curNum - 0.1
    if (curNum > Number(inp.max)) inp.max = curNum + 0.1
    inp.value = curNum
    const txt = document.createElement('input')
    txt.type = 'number'
    txt.className = 'numtxt'
    txt.step = field.step ?? 0.01
    txt.value = curNum
    inp.addEventListener('input', () => { txt.value = inp.value; onChange(Number(inp.value)) })
    txt.addEventListener('change', () => {
      const v = Number(txt.value)
      if (Number.isNaN(v)) return
      if (v < Number(inp.min)) inp.min = v
      if (v > Number(inp.max)) inp.max = v
      inp.value = v
      onChange(v)
    })
    wrap.appendChild(inp); wrap.appendChild(txt)
  }
  return wrap
}

function renderPanel() {
  const scrollTop = list.scrollTop
  list.innerHTML = ''
  const filter = (filterInput.value || '').trim().toLowerCase()
  const openSet = (expanded[currentId] ||= new Set())
  capturedParts.forEach((part) => {
    if (!SCHEMA[part.kind]) return
    const searchText = `${part.label} ${part.kind} #${part.i}`.toLowerCase()
    if (filter && !searchText.includes(filter)) return
    const box = document.createElement('details')
    box.dataset.i = part.i
    box.open = openSet.has(part.i)
    box.className = 'part' + (overrides[currentId]?.[part.i] ? ' edited' : '') + (selectedIdx === part.i ? ' selected' : '')
    box.addEventListener('toggle', () => { if (box.open) openSet.add(part.i); else openSet.delete(part.i) })
    const sum = document.createElement('summary')
    const colorArg = part.kind === 'ell' || part.kind === 'slab' ? part.args[2] : part.kind === 'limb' || part.kind === 'arm' || part.kind === 'coneBT' || part.kind === 'cyl' || part.kind === 'cone' ? part.args[3] : part.kind === 'arc' || part.kind === 'face' ? part.args[4] : null
    sum.innerHTML = `<span class="sw" style="background:${colorArg ? colorToHex(colorArg) : '#555'}"></span><span class="pl">${part.label}</span><span class="pk">${part.kind} #${part.i}</span>`
    // 목록에서 부품 제목을 누르면 3D 화면에 그 부품이 하늘색으로 표시된다 (화면에 안 보이는 부품도 어느 것인지 확인 가능)
    sum.addEventListener('click', () => { selectedIdx = part.i; setHighlight(part.i); markSelected() })
    box.appendChild(sum)
    for (const field of SCHEMA[part.kind]) box.appendChild(fieldInput(part, field))
    list.appendChild(box)
  })
  list.scrollTop = scrollTop
  renderStaleBanner()
  updateStatus()
}
filterInput.addEventListener('input', renderPanel)

const snapshotName = document.getElementById('snapshotName')
const snapshotList = document.getElementById('snapshotList')
function formatSavedAt(ms) {
  return new Date(ms).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function renderSnapshots() {
  snapshotList.innerHTML = ''
  if (!snapshots.length) {
    snapshotList.textContent = '저장본 없음'
    snapshotList.style.color = '#9c8dc8'
    snapshotList.style.fontSize = '11px'
    return
  }
  snapshotList.style.color = ''
  snapshotList.style.fontSize = ''
  ;[...snapshots].reverse().forEach((item) => {
    const box = document.createElement('div')
    box.className = 'snapshot'
    const title = document.createElement('div')
    title.className = 'snapshot-title'
    title.textContent = item.name
    const meta = document.createElement('div')
    meta.className = 'snapshot-meta'
    meta.textContent = `${item.dollId} · ${formatSavedAt(item.savedAt)}`
    const actions = document.createElement('div')
    actions.className = 'snapshot-actions'
    const loadBtn = document.createElement('button')
    loadBtn.className = 'load'; loadBtn.textContent = '불러오기'
    loadBtn.addEventListener('click', () => {
      const saved = loadSnapshot(snapshots, item.id)
      if (!saved) return
      replaceOverrides(saved.overrides)
      replaceFur(saved.fur)
      sel.value = saved.dollId
      selectDoll(saved.dollId)
    })
    const renameBtn = document.createElement('button')
    renameBtn.textContent = '이름변경'
    renameBtn.addEventListener('click', () => {
      const name = prompt('새 저장 이름', item.name)
      if (!name) return
      snapshots = renameSnapshot(snapshots, item.id, name)
      saveSnapshots(); renderSnapshots()
    })
    const deleteBtn = document.createElement('button')
    deleteBtn.className = 'delete'; deleteBtn.textContent = '삭제'
    deleteBtn.addEventListener('click', () => {
      if (!confirm(`"${item.name}" 저장본을 삭제할까요?`)) return
      snapshots = deleteSnapshot(snapshots, item.id)
      saveSnapshots(); renderSnapshots()
    })
    actions.append(loadBtn, renameBtn, deleteBtn)
    box.append(title, meta, actions)
    snapshotList.appendChild(box)
  })
}
document.getElementById('saveSnapshotBtn').addEventListener('click', () => {
  snapshots = createSnapshot(snapshots, snapshotName.value, currentId, overrides, Date.now(), furTunes)
  saveSnapshots()
  snapshotName.value = ''
  renderSnapshots()
})
renderSnapshots()

document.getElementById('resetAllBtn').addEventListener('click', () => {
  overrides[currentId] = {}
  delete furTunes[currentId]
  saveOverrides(); saveFur()
  forceApply.delete(currentId)
  rebuild(); renderFurPanel()
})
function exportText(ids) {
  const lines = []
  for (const id of ids) {
    const ov = overrides[id] || {}
    const idxs = Object.keys(ov).map(Number).sort((a, b) => a - b)
    const hasFur = Object.keys(furTunes[id] || {}).length > 0
    if (!idxs.length && !hasFur) continue
    lines.push(`// ===== ${id} =====`)
    if (idxs.length) {
      const parts = id === currentId ? capturedParts : partsByDoll[id] || captureHeadless(id)
      for (const i of idxs) {
        const part = parts.find((p) => p.i === i)
        lines.push(`${part ? part.label : '?'} (${part ? part.kind : '?'} #${i}): ${JSON.stringify(ov[i])}`)
      }
    }
    if (hasFur) lines.push(`털 설정 FUR_OVERRIDES: ${furOverrideLiteral(id, furState(id), FUR_TUNE_DEFAULTS)}`)
  }
  return lines.length ? lines.join('\n') : '바꾼 부품이 없습니다.'
}
document.getElementById('exportBtn').addEventListener('click', () => {
  const text = exportText([currentId])
  document.getElementById('out').value = text
  navigator.clipboard?.writeText(text).catch(() => {})
})
document.getElementById('exportAllBtn').addEventListener('click', () => {
  const ids = dollsWithChanges()
  const text = ids.length ? `// partedit.html 에서 바꾼 값 — 건드린 인형 ${ids.length}개 한번에\n` + exportText(ids) : '바꾼 부품이 없습니다.'
  document.getElementById('out').value = text
  navigator.clipboard?.writeText(text).catch(() => {})
})
document.getElementById('clearAllBtn').addEventListener('click', () => {
  if (!confirm('모든 인형의 바뀐 값을 전부 지울까요? (되돌릴 수 없음)')) return
  for (const k of Object.keys(overrides)) delete overrides[k]
  for (const k of Object.keys(furTunes)) delete furTunes[k]
  saveOverrides(); saveFur()
  forceApply.clear()
  rebuild(); renderFurPanel()
})
function updateStatus() {
  const n = dollsWithChanges().length
  document.getElementById('status').textContent = n ? `${n}개 인형에 아직 안 보낸 변경 있음` : '변경 없음'
}

// ---------- 인형 전체 털 설정 (furtune.html 의 슬라이더를 이 도구 안으로) ----------
const furBox = document.getElementById('furBox')
const furBody = document.getElementById('furBody')
function renderFurPanel() {
  const id = currentId
  const furry = isFurryDoll(id)
  furBody.innerHTML = ''
  if (!furry) {
    furBody.textContent = '이 인형은 털(쉘 퍼)을 쓰지 않는 재질이에요 (깃털·빵·금속·직물 등). 부품별 "털" 설정도 화면에는 나타나지 않아요.'
    furBody.style.color = '#9c8dc8'; furBody.style.fontSize = '11.5px'
    document.getElementById('furSummary').textContent = '🧶 털 설정 (이 인형은 해당 없음)'
    return
  }
  furBody.style.color = ''; furBody.style.fontSize = ''
  const st = furState(id)
  const changed = Object.keys(furTunes[id] || {}).length > 0
  document.getElementById('furSummary').textContent = `🧶 털 설정 (이 인형 전체)${changed ? ' · 바꿈' : ''}${st.off ? ' · 꺼짐' : ''}`
  const onWrap = document.createElement('label')
  onWrap.className = 'furOn'
  const on = document.createElement('input'); on.type = 'checkbox'; on.checked = !st.off
  on.addEventListener('change', () => {
    ;(furTunes[id] ||= {}).off = !on.checked
    saveFur(); rebuildFurOnly(); renderFurPanel(); updateStatus()
  })
  onWrap.append(on, document.createTextNode(' 이 인형에 털(쉘 퍼) 사용'))
  furBody.appendChild(onWrap)
  for (const row of FUR_KEYS) {
    if (row.sect) { const h = document.createElement('div'); h.className = 'furSect'; h.textContent = row.sect; furBody.appendChild(h) }
    const wrap = document.createElement('div'); wrap.className = 'field'
    const lab = document.createElement('label'); lab.textContent = row.label
    const inp = document.createElement('input'); inp.type = 'range'; inp.min = row.min; inp.max = row.max; inp.step = row.step
    const cur = row.k === 'shellCount' ? st.shellCount : st.tune[row.k]
    inp.value = cur
    const txt = document.createElement('input'); txt.type = 'number'; txt.className = 'numtxt'; txt.step = row.step; txt.value = Number(cur)
    const apply = (v) => {
      ;(furTunes[id] ||= {})[row.k] = v
      saveFur()
      rebuildFurOnly() // 패널은 다시 그리지 않는다 (끌고 있는 슬라이더 유지)
      document.getElementById('furSummary').textContent = '🧶 털 설정 (이 인형 전체) · 바꿈'
      updateStatus()
    }
    inp.addEventListener('input', () => { txt.value = inp.value; apply(Number(inp.value)) })
    txt.addEventListener('change', () => { const v = Number(txt.value); if (Number.isNaN(v)) return; if (v < Number(inp.min)) inp.min = v; if (v > Number(inp.max)) inp.max = v; inp.value = v; apply(v) })
    wrap.append(lab, inp, txt)
    furBody.appendChild(wrap)
  }
  const rst = document.createElement('button')
  rst.textContent = '이 인형 털 설정 되돌리기'
  rst.style.background = '#4a3b7a'; rst.style.color = '#fff'
  rst.addEventListener('click', () => { delete furTunes[id]; saveFur(); rebuildFurOnly(); renderFurPanel(); updateStatus() })
  furBody.appendChild(rst)
}

// 코드가 바뀌어 저장된 편집값 번호가 어긋났을 때의 안내
function renderStaleBanner() {
  const el = document.getElementById('staleBanner')
  if (!staleInfo) { el.style.display = 'none'; return }
  el.style.display = 'block'
  el.innerHTML = ''
  const msg = document.createElement('div')
  msg.textContent = '⚠️ 이 인형의 모양 코드가 바뀌어(부품 개수·순서 달라짐) 저장해 둔 편집값이 다른 부품에 붙을 수 있어요. 그래서 일단 적용하지 않았습니다.'
  const b1 = document.createElement('button'); b1.textContent = '저장된 편집값 버리기'
  b1.addEventListener('click', () => { overrides[currentId] = {}; delete sigs[currentId]; saveOverrides(); saveSigs(); rebuild() })
  const b2 = document.createElement('button'); b2.textContent = '그래도 적용'; b2.style.background = '#6a5a2a'
  b2.addEventListener('click', () => { forceApply.add(currentId); rebuild() })
  el.append(msg, b1, b2)
}

preloadSources().then(() => selectDoll(PRODUCT_IDS[0]))

function resize() {
  const w = view.clientWidth, h = view.clientHeight
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(w, h)
  cam.aspect = w / h
  cam.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

function loop() {
  requestAnimationFrame(loop)
  controls.update()
  renderer.render(scene, cam)
}
loop()
