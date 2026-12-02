// 렌더러·조명·환경광·배경·후처리 + 그래픽 품질(낮음/높음)
// 높음: 그림자 1024 부드럽게 + 블룸(LED 빛 번짐) + 멀티샘플 + 픽셀 비율 최대 2
// 낮음: 그림자 512 + 후처리 없음 + 픽셀 비율 최대 1.25 (저가 폰용)
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { createBackdrop } from './countryBackdrop.js'
import { LAYOUT } from './cabinet.js'
import { setProductFx } from './productVisual.js'
import { pickPixelRatio } from '../perf.js'

export const QUALITY = {
  // exposure: 노출(낮음 0.8 유지, 높음은 후처리·광택으로 늘어난 밝기를 상쇄). sheenScale/coatScale: 높음에서 원래 값에 곱하는 비율
  high: { label: '높음', shadow: 1024, shadowRadius: 3, bloom: true, maxPixelRatio: 2, exposure: 0.72, sheenScale: 0.5, coatScale: 0.5, bloomStrength: 0.25, bloomRadius: 0.3, bloomThreshold: 2.4 },
  low: { label: '낮음', shadow: 512, shadowRadius: 1, bloom: false, maxPixelRatio: 1.25, exposure: 0.8, sheenScale: 0, coatScale: 0, bloomStrength: 0, bloomRadius: 0, bloomThreshold: 0 },
}

// 비교용 주소 옵션 ?bloom=0.25&exp=0.72 (개발 빌드에서만 읽힘 — 출시 빌드에서는 번들에서 제거됨)
const DEV_OVERRIDE = import.meta.env.DEV
  ? (() => {
      const p = new URLSearchParams(location.search)
      const num = (k) => (p.has(k) && Number.isFinite(parseFloat(p.get(k))) ? parseFloat(p.get(k)) : null)
      return { bloom: num('bloom'), exp: num('exp') }
    })()
  : null

// 성능 단계(자동 모드): 프레임이 느리면 game.js 의 감시자가 0 → 3 으로 한 단계씩 내린다 (다시 올리지 않음)
//  0 높음(최대 비율 2) · 1 높음(비율 1.5) · 2 높음(비율 1.25, 블룸 끔) · 3 낮음(비율 1)
// 수동 모드(설정에서 높음/낮음을 직접 고름)는 기존 값 그대로: 높음 = 0단계, 낮음 = QUALITY.low 의 비율 1.25
export const PERF_LEVELS = [
  { q: 'high', cap: 2, bloom: true },
  { q: 'high', cap: 1.5, bloom: true },
  { q: 'high', cap: 1.25, bloom: false },
  { q: 'low', cap: 1, bloom: false },
]
export const MAX_PERF_LEVEL = PERF_LEVELS.length - 1

// 시작 단계: 수동이면 그 등급, 자동이면 저장된 단계 → 기기 성능(코어·메모리 4 이하는 3단계) → 0단계
function initialLevel(manualQuality, savedLevel) {
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(location.search).get('quality')
    if (q && QUALITY[q]) return { manual: true, level: q === 'low' ? MAX_PERF_LEVEL : 0 }
  }
  if (manualQuality && QUALITY[manualQuality]) return { manual: true, level: manualQuality === 'low' ? MAX_PERF_LEVEL : 0 }
  if (Number.isInteger(savedLevel) && savedLevel >= 0 && savedLevel <= MAX_PERF_LEVEL) return { manual: false, level: savedLevel }
  const weakCores = (navigator.hardwareConcurrency || 8) <= 4
  const weakMemory = (navigator.deviceMemory || 8) <= 4 // 크롬 등에서만 값이 있다
  return { manual: false, level: weakCores || weakMemory ? MAX_PERF_LEVEL : 0 }
}

// savedQuality: 사용자가 직접 고른 등급('high'|'low', 자동이면 null) · perfLevel: 자동 조정이 저장해 둔 단계(없으면 -1)
export function createRenderView(container, { savedQuality = null, perfLevel = -1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // 톤 매핑: 기본은 Khronos PBR Neutral(파스텔·상품 색이 덜 바래고 하이라이트는 ACES처럼 부드럽게 눌러 줌).
  // 비교용 주소 옵션 ?tm=aces / ?tm=agx 는 개발 빌드에서만 동작한다
  const TM = { neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping }
  const tmParam = import.meta.env.DEV ? new URLSearchParams(location.search).get('tm') : null
  renderer.toneMapping = TM[tmParam] ?? TM.neutral
  renderer.toneMappingExposure = 0.8
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.info.autoReset = false
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()

  // 환경광: 실사 CC0 스튜디오 HDRI(Poly Haven, studio_small_03, 256x128로 축소해 ~104KB)를 PMREM 으로 굽는다.
  // 로드 전/실패 시엔 즉시 쓸 수 있는 three.js 내장 RoomEnvironment(파일 없음)로 우선 굽고, 받아지면 교체한다(깜빡임 없이 한 번만 더 구움)
  let hdrTex = null // 한 번 받으면 캐시 — 컨텍스트 복구 때 다시 안 받아도 됨
  function bakeEnvironment(source) {
    const pmrem = new THREE.PMREMGenerator(renderer)
    const old = scene.environment
    if (source) {
      scene.environment = pmrem.fromEquirectangular(source).texture
    } else {
      const room = new RoomEnvironment()
      scene.environment = pmrem.fromScene(room, 0.04).texture
      room.dispose?.()
    }
    scene.environmentIntensity = 0.5
    pmrem.dispose()
    if (old) old.dispose()
  }
  bakeEnvironment()
  new RGBELoader().load(
    '/env/studio_small_03_256.hdr',
    (tex) => {
      hdrTex = tex
      hdrTex.mapping = THREE.EquirectangularReflectionMapping
      bakeEnvironment(hdrTex)
    },
    undefined,
    (err) => console.warn('[화면] 실사 HDRI 로드 실패 — 기본 환경광 유지', err),
  )
  // 컨텍스트가 복구되면 GPU 에 있던 환경맵 내용이 사라져 금속·광택이 검게 나올 수 있으므로 다시 굽는다 (썸네일 등 다른 곳이 쥔 옛 텍스처는 건드리지 않도록 dispose 는 위에서 옛 것만)
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    try {
      scene.environment = null
      bakeEnvironment(hdrTex)
    } catch (e) {
      console.error('[화면] 환경맵 복구 실패', e)
    }
  })

  // 바닥 (가장자리가 하늘 반구의 땅으로 사라짐). 무늬·알파는 나라별로 backdrop 이 정한다
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 48),
    new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, metalness: 0, depthWrite: false }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = LAYOUT.BASE_Y
  floor.receiveShadow = true
  floor.renderOrder = -1
  scene.add(floor)

  // 조명: 따뜻한 키 라이트(그림자) + 차가운 보조광 + 하늘/바닥 반사광 (색·세기는 나라 분위기에 따라 backdrop 이 조금씩 바꾼다)
  const hemi = new THREE.HemisphereLight(0xfff0f6, 0x8a7090, 0.45)
  scene.add(hemi)
  const key = new THREE.DirectionalLight(0xfff1e2, 1.9)
  key.position.set(3.5, 15, 7.5)
  key.target.position.set(0, 1, 0)
  key.castShadow = true
  const sc = key.shadow.camera
  sc.left = -5.6
  sc.right = 5.6
  sc.top = 7.2
  sc.bottom = -7.2
  sc.near = 4
  sc.far = 26
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.025
  scene.add(key, key.target)
  const fill = new THREE.DirectionalLight(0xc4dcff, 0.7)
  fill.position.set(-7, 5, -2)
  scene.add(fill)
  const rim = new THREE.DirectionalLight(0xffb3d1, 0.6)
  rim.position.set(3, 4, -8)
  scene.add(rim)

  // 나라별 배경(하늘 반구·원경/중경 빌보드·가까운 소품·바닥 무늬·움직임). 처음은 한국
  function applyMood(m) {
    hemi.color.set(m.hemiSky)
    hemi.groundColor.set(m.hemiGround)
    hemi.intensity = m.hemiI
    key.color.set(m.key)
    key.intensity = m.keyI
    fill.color.set(m.fill)
    fill.intensity = m.fillI
    rim.color.set(m.rim)
    rim.intensity = m.rimI
  }
  const backdrop = createBackdrop(scene, floor, { onMood: applyMood })
  backdrop.setCountry('korea')

  // ---------- 후처리 (높음에서만) ----------
  let composer = null
  let bloomPass = null
  // 후처리 자원을 모두 해제한다 (패스별 내부 타깃·재질 + 컴포저의 읽기/쓰기 타깃·복사 패스). 재생성 때마다 GPU 메모리가 쌓이지 않게
  function disposeComposer() {
    if (!composer) return
    for (const pass of composer.passes) pass.dispose?.()
    composer.dispose()
    composer = null
    bloomPass = null
  }
  function buildComposer() {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2())
    // 멀티샘플 4 + HalfFloat 렌더 타깃은 해상도에 비례해 무겁다 (2560x1600 급에서 약 4MP x 8B x 4샘플). 큰 화면은 2샘플로 줄인다
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: size.x * size.y > 2.0e6 ? 2 : 4 })
    composer = new EffectComposer(renderer, rt)
    composer.addPass(new RenderPass(scene, camera))
    // 블룸은 내부적으로 절반 해상도부터 시작한다. 조명 받은 크림색 면은 번지지 않고 LED(밝기 1.8 이상)만 번지게 문턱값을 높게
    const Q = QUALITY.high
    const strength = DEV_OVERRIDE?.bloom ?? Q.bloomStrength
    bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), strength, Q.bloomRadius, Q.bloomThreshold)
    composer.addPass(bloomPass)
    composer.addPass(new OutputPass())
  }

  let camera = null
  const init = initialLevel(savedQuality, perfLevel)
  let manual = init.manual // true: 사용자가 높음/낮음을 직접 고름 (자동 조정 안 함)
  let level = init.level
  let quality = PERF_LEVELS[level].q
  let pixelRatio = 1

  function applyQuality(name) {
    quality = name
    backdrop.setQuality(name)
    const Q = QUALITY[name]
    const L = PERF_LEVELS[level]
    // 렌더 픽셀 수 예산(PIXEL_BUDGET)과 단계별 상한 안에서 비율을 정한다. 수동 낮음은 기존 상한(1.25) 유지
    pixelRatio = pickPixelRatio(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, manual ? Q.maxPixelRatio : L.cap)
    renderer.setPixelRatio(pixelRatio)
    renderer.toneMappingExposure = DEV_OVERRIDE?.exp ?? Q.exposure // OutputPass 도 이 값을 읽는다
    key.shadow.mapSize.set(Q.shadow, Q.shadow)
    key.shadow.radius = Q.shadowRadius
    if (key.shadow.map) {
      key.shadow.map.dispose()
      key.shadow.map = null
    }
    disposeComposer()
    if (Q.bloom && (manual || L.bloom) && camera) buildComposer()
    // 낮음: 플라스틱 코팅 광택(clearcoat)을 꺼서 셰이더를 가볍게
    // 낮음: 인형 광택(sheen)도 끄고, 인형 외곽선(userData.highOnly)은 숨긴다. 인형 질감 노이즈·범프·림은 uniform 스위치로 끈다(재컴파일 없음)
    setProductFx(name !== 'low')
    scene.traverse((o) => {
      if (o.userData.highOnly) {
        o.userData.qualityOn = name !== 'low' || o.userData.lowKeep === true // 털 쉘 중 lowKeep 은 낮음에서도 켠다
        o.visible = o.userData.qualityOn && o.userData.hasItems !== false // 개수 0 인 외곽선은 계속 숨김 (productVisual 이 켜고 끈다)
      }
      const m = o.material
      if (!m || !m.isMeshPhysicalMaterial) return
      if (m.userData.clearcoat === undefined) m.userData.clearcoat = m.clearcoat
      if (m.userData.sheen === undefined) m.userData.sheen = m.sheen
      const cc = m.userData.clearcoat * Q.coatScale
      const sh = m.userData.sheen * Q.sheenScale
      if (m.clearcoat !== cc || m.sheen !== sh) {
        m.clearcoat = cc
        m.sheen = sh
        m.needsUpdate = true
      }
    })
    resize()
  }

  function resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    renderer.setSize(w, h)
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(w, h)
    }
    if (camera) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    // 배경 그림을 화면 비율에 맞춰 잘라 쓴다 (늘어나 보이지 않게)
    backdrop.resize(w, h)
  }

  function setCamera(cam) {
    camera = cam
    applyQuality(quality)
  }

  // 같은 등급이면 재질 등에 설정을 다시 적용만 한다(모드·단계 유지). 다른 등급이면 수동으로 바꾼다
  function setQuality(name) {
    if (name !== quality) {
      manual = true
      level = name === 'low' ? MAX_PERF_LEVEL : 0
    }
    applyQuality(name)
  }
  // 설정 화면: 'auto' 면 자동 조정(저장된 단계에서 시작), 'high'/'low' 면 수동
  function setMode(mode, savedLevel = -1) {
    if (mode === 'auto') {
      manual = false
      level = Number.isInteger(savedLevel) && savedLevel >= 0 ? Math.min(savedLevel, MAX_PERF_LEVEL) : 0
      applyQuality(PERF_LEVELS[level].q)
    } else setQuality(mode)
  }
  // 자동 조정이 한 단계 내려갈 때 (수동이면 무시)
  function setPerfLevel(n) {
    if (manual) return
    level = Math.max(0, Math.min(MAX_PERF_LEVEL, n))
    applyQuality(PERF_LEVELS[level].q)
  }

  // 재질별 envMapIntensity 를 실제로 적용한다. three 0.186 은 material.envMap 이 비어 있으면(= scene.environment 를 쓰면) 재질의 envMapIntensity 를 무시하고
  // scene.environmentIntensity 하나만 쓴다 → 유리 0.3·크롬 0.6 등 '반사 줄이기' 값이 전부 효과가 없어, 금속·유리가 스튜디오 조명판을 그대로 비춰 각도에 따라 번쩍였다(눈부심 근본 원인).
  // 기본값(1)이 아닌 값을 코드가 일부러 지정한 재질만 envMap 을 직접 물려 주고 강도 = 지정값 × scene.environmentIntensity 로 맞춘다(기본 재질은 그대로).
  let envSweep = 0
  function bindEnvIntensity() {
    const env = scene.environment
    if (!env) return
    scene.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [].concat(o.material)) {
        if (!m || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) continue
        if (m.userData.envI0 === undefined) { if (m.envMap || m.envMapIntensity === 1) continue; m.userData.envI0 = m.envMapIntensity }
        if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true }
        m.envMapIntensity = m.userData.envI0 * scene.environmentIntensity
      }
    })
  }
  function render() {
    renderer.info.reset()
    backdrop.update(performance.now() / 1000)
    if (envSweep++ % 30 === 0) bindEnvIntensity()
    if (composer) composer.render()
    else renderer.render(scene, camera)
  }

  return {
    renderer,
    scene,
    setCamera,
    resize,
    render,
    setCountry: backdrop.setCountry,
    getQuality: () => quality,
    setQuality,
    setMode,
    setPerfLevel,
    isAuto: () => !manual,
    perfInfo: () => ({ level, manual, quality, pixelRatio, bloom: !!composer }),
  }
}
