import boomhill from './backdrops/boomhill.js?v=19'
// 나라별 기계 주변 배경 조립 (실제 그림은 backdrops/*.js 에서 나라별로 만든다)
// 층 구조 (바깥 → 안):
//  1) 하늘 반구(반지름 60, 안쪽 면, 구름이 천천히 돈다) — 낮/노을 팔레트의 밝은 그라데이션 + 먼 능선
//  2) 원경 빌보드(반지름 38~50, 큰 랜드마크) · 중경 빌보드(반지름 16~34, 건물·나무 — 낮음에서는 생략)
//     → 한 장의 아틀라스 텍스처 + 한 메시 (드로우콜 1)
//  3) 가까운 3D 소품(반지름 8~15, 나무·등롱·가로등 등) → 정점 색 지오메트리 한 메시 (드로우콜 1)
//  4) 바닥: 나라별 소재 무늬 타일(768², 3x3 반복) + 가장자리로 사라지는 알파
// 나라가 바뀌면 이전 나라의 지오메트리·재질·텍스처를 모두 dispose 한다. 외부 파일 없음, 모두 정적(구름·꽃잎·새·네온만 움직임).
import * as THREE from 'three'
import { makeCanvas, rng, canvasTex, vgrad, puff, Atlas, Batch } from './backdrops/draw.js?v=19'
import korea from './backdrops/korea.js?v=19'
import japan from './backdrops/japan.js?v=19'
import france from './backdrops/france.js?v=19'
import usa from './backdrops/usa.js?v=19'
import brazil from './backdrops/brazil.js?v=19'
import australia from './backdrops/australia.js?v=19'
import newzealand from './backdrops/newzealand.js?v=19'
import canada from './backdrops/canada.js?v=19'
import space_moon from './backdrops/space_moon.js?v=19'
import space_mars from './backdrops/space_mars.js?v=19'
import space_saturn from './backdrops/space_saturn.js?v=19'
import space_jupiter from './backdrops/space_jupiter.js?v=19'

const MODS = { boomhill, korea, japan, france, usa, brazil, australia, newzealand, canada, space_moon, space_mars, space_saturn, space_jupiter }
const FLOOR_S = 768
const FLOOR_REPEAT = 3 // 바닥 평면(48 x 48)을 3x3 번 → 타일 한 장 = 16 월드 단위

function skyTexture(spec) {
  const [c, g] = makeCanvas(512, 256)
  vgrad(g, 0, 0, 512, 256, spec.stops)
  if (spec.horizon) spec.horizon(g, 512, 256)
  const r = rng(spec.clouds.seed)
  for (let i = 0; i < spec.clouds.n; i++) puff(g, r() * 512, 256 * (0.12 + r() * 0.3), 50 + r() * 70, spec.clouds.color, spec.clouds.alpha * (0.5 + r() * 0.5), r)
  return canvasTex(c, { aniso: 1 })
}

function floorTexture(mod) {
  const [c, g] = makeCanvas(FLOOR_S, FLOOR_S)
  mod.floor(g, FLOOR_S)
  return canvasTex(c, { repeat: [FLOOR_REPEAT, FLOOR_REPEAT], aniso: 4 })
}

// 가운데는 완전 불투명, 가장자리에서 서서히 사라지는 알파 (하늘 반구의 땅 색과 이어진다)
function floorAlpha() {
  const [c, g] = makeCanvas(128, 128)
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  rg.addColorStop(0, '#ffffff')
  rg.addColorStop(0.55, '#ffffff')
  rg.addColorStop(1, '#000000')
  g.fillStyle = rg
  g.fillRect(0, 0, 128, 128)
  return canvasTex(c, { srgb: false, aniso: 1 })
}

// 장면 안의 한 나라 배경 묶음을 지운다
function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []
    for (const m of ms) {
      if (m.map) m.map.dispose()
      m.dispose()
    }
  })
}

// onMood(mood): 나라 분위기에 맞는 조명 색·세기를 renderView 가 적용하도록 알려 준다
export function createBackdrop(scene, floorMesh, { onMood = null } = {}) {
  let cid = null
  let low = false
  let root = null
  let dome = null
  let floorTex = null
  let alphaTex = null
  let owned = []
  let updaters = []

  function clear() {
    if (root) {
      scene.remove(root)
      disposeTree(root)
      root = null
    }
    for (const o of owned) o.dispose && o.dispose()
    owned = []
    updaters = []
    dome = null
  }

  function build() {
    clear()
    const mod = MODS[cid]
    root = new THREE.Group()
    root.name = 'backdrop'
    // 하늘 반구
    const skyTex = skyTexture(mod.sky)
    dome = new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false }),
    )
    dome.renderOrder = -10
    dome.frustumCulled = false
    root.add(dome)
    // 바닥 무늬
    const oldFloor = floorTex
    floorTex = floorTexture(mod)
    floorMesh.material.map = floorTex
    floorMesh.material.roughness = 0.9
    floorMesh.material.metalness = 0
    floorMesh.material.needsUpdate = true
    if (oldFloor) oldFloor.dispose()
    if (!alphaTex) {
      alphaTex = floorAlpha()
      floorMesh.material.alphaMap = alphaTex
    }
    // 원경·중경 빌보드 + 가까운 소품
    const K = {
      S: FLOOR_S,
      low,
      root,
      atlas: new Atlas(1024, 640),
      near: new Batch(),
      own: (...o) => owned.push(...o),
      onUpdate: (fn) => updaters.push(fn),
    }
    mod.scene(K)
    const bb = K.atlas.build()
    if (bb) root.add(bb)
    const nb = K.near.build()
    if (nb) root.add(nb)
    scene.add(root)
    scene.background = new THREE.Color(mod.mood.clear)
    if (onMood) onMood(mod.mood)
  }

  function setCountry(next) {
    next = MODS[next] ? next : 'korea'
    if (next === cid && root) return
    cid = next
    build()
  }

  function setQuality(name) {
    const nextLow = name === 'low'
    if (nextLow === low) return
    low = nextLow
    if (cid) build()
  }

  function resize() {} // 화면 고정 배경이 아니므로 비율에 맞춰 자를 필요가 없다

  function update(t) {
    if (!root) return
    if (dome) dome.rotation.y = t * 0.004 // 구름이 아주 천천히 흐른다
    for (const fn of updaters) fn(t)
  }

  function dispose() {
    clear()
    if (floorTex) floorTex.dispose()
    if (alphaTex) alphaTex.dispose()
    floorTex = null
    alphaTex = null
  }

  return { setCountry, setQuality, resize, update, dispose }
}
