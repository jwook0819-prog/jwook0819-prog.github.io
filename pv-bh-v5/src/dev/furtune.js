// 개발 전용: 털(쉘 퍼) 세밀 조정 도구 (furtune.html). 마우스로 돌려보며 슬라이더로
// FUR_TUNE_DEFAULTS 값을 실시간으로 바꿔본다. "값 복사"를 누르면 현재 값이
// 복사되어, 채팅에 붙여넣으면 그 값을 실제 게임 코드(productVisual.js)에 반영한다.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { PRODUCT_TYPES, PRODUCT_IDS } from '../products.js?v=32'
import { getDollModel, isFurryDoll, bodyMaterialFor, outlineMaterialFor, buildFurMeshes, FUR_TUNE_DEFAULTS } from '../visual/productVisual.js?v=32'
import { makeStaticKeyring } from '../visual/keyringSim.js?v=32'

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
let currentId = null
const tune = { ...FUR_TUNE_DEFAULTS }
let shellCount = 10

function rebuildDoll(id) {
  currentId = id
  if (group) { scene.remove(group); group.traverse((o) => o.material?.dispose?.()) }
  group = new THREE.Group()
  const M = getDollModel(id)
  group.add(new THREE.Mesh(M.geo, bodyMaterialFor(id)), new THREE.Mesh(M.outline, outlineMaterialFor(id)))
  for (const fm of buildFurMeshes(id, tune, shellCount)) group.add(fm)
  if (M.keyring) group.add(makeStaticKeyring(M.keyring))
  const h = PRODUCT_TYPES[id].top
  group.position.y = -h * 0.5
  controls.target.set(0, h * 0.12, 0)
  scene.add(group)
}

function rebuildFurOnly() {
  if (!group || !currentId) return
  for (const o of [...group.children]) {
    if (o.userData?.isFur) { group.remove(o); o.material.dispose() } // 쉘 퍼 메시만 지우고 다시 쌓는다
  }
  for (const fm of buildFurMeshes(currentId, tune, shellCount)) group.add(fm)
}

// 돌 선택
const sel = document.getElementById('dollSel')
const furryIds = PRODUCT_IDS.filter(isFurryDoll)
for (const id of furryIds) {
  const o = document.createElement('option')
  o.value = id
  o.textContent = id
  sel.appendChild(o)
}
sel.value = furryIds.includes('mongle') ? 'mongle' : furryIds[0]
sel.addEventListener('change', () => rebuildDoll(sel.value))

// 슬라이더 바인딩 — len/shellCount 는 재빌드, 나머지는 uniform 만 업데이트(즉시 반영)
const ROWS = document.querySelectorAll('.row')
function syncRow(row) {
  const k = row.dataset.k
  const input = row.querySelector('input')
  const val = row.querySelector('.val')
  const v = k === 'shellCount' ? shellCount : tune[k]
  input.value = v
  val.textContent = typeof v === 'number' ? (k === 'shellCount' ? v : v.toFixed(3)) : v
}
for (const row of ROWS) {
  syncRow(row)
  const k = row.dataset.k
  const input = row.querySelector('input')
  input.addEventListener('input', () => {
    const v = Number(input.value)
    row.querySelector('.val').textContent = k === 'shellCount' ? v : v.toFixed(3)
    if (k === 'shellCount') {
      shellCount = v
      rebuildFurOnly()
      return
    }
    tune[k] = v
    if (k === 'len' || k === 'faceMul' || k === 'droop' || k === 'curl') {
      rebuildFurOnly() // uLen/uFaceMul 은 메시마다 생성 시점에 박히므로 다시 쌓아야 함
    } else {
      group?.traverse((o) => {
        const u = o.material?.uniforms
        if (u && u[`u${k[0].toUpperCase()}${k.slice(1)}`]) u[`u${k[0].toUpperCase()}${k.slice(1)}`].value = v
      })
    }
  })
}

document.getElementById('resetBtn').addEventListener('click', () => {
  Object.assign(tune, FUR_TUNE_DEFAULTS)
  shellCount = 10
  for (const row of ROWS) syncRow(row)
  rebuildFurOnly()
})
document.getElementById('copyBtn').addEventListener('click', async () => {
  const text = `// furtune.html 에서 조정한 값 (${currentId})\nconst tune = ${JSON.stringify(tune, null, 2)}\nshellCount: ${shellCount}`
  document.getElementById('out').value = text
  try { await navigator.clipboard.writeText(text) } catch {}
})

rebuildDoll(sel.value)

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
