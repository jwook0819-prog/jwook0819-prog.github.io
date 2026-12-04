import { createBoomhillGlbSystem } from './visual/boomhillGlb.js?v=39'
// 한 판 더! 인형뽑기 — 플레이 화면(한 판 루프). 앱 골격(app.js)이 불러 쓰는 모듈: 맨 아래 api 로 시작·재시작·켜기·끄기를 한다.
// 플레이 화면이 아닐 때는 물리·렌더 루프가 멈춘다 (activate/deactivate). 코인·별 저장과 화면 이동은 app.js 가 hooks 로 맡는다.
// 조정 상수는 src/config.js, 기계는 machine.js, 집게는 claw.js, 뽑기 동작 순서는 sequence.js
// 보이는 모양은 src/visual/ (상품 인스턴싱 productVisual.js, 조준 링 aimRing.js)

import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import {
  STEP,
  SOLVER_ITERATIONS,
  GONE_Y,
  ACQUIRE_Y,
  MOVE_SPEED,
  JOY_DEADZONE,
  TIME_LIMIT,
  SETTLE_TIME,
  HUB_TOP,
  HELD_RADIUS,
  CAM_TARGET_Y,
  CAM_FIT_MARGIN,
  CAM_ZOOM_MIN,
  CAM_ZOOM_MAX,
  CAM_PITCH,
  CAM_PITCH_MIN,
  CAM_PITCH_MAX,
  CAM_ROTATE_SPEED,
  CAM_ZOOM_SPEED,
  CLAW_YAW_BTN_SPEED,
  CLAW_YAW_SHAKE_STEP,
  GRAVITY_Y,
} from './config.js?v=39'
import { buildMachine, removeProps, EXIT_INNER, inExit, isOutside, EXIT_POS } from './machine.js?v=39'
import { loadStage } from './stageLoad.js?v=39'
import { createClaw, CLAW_HOME, clampToMoveLimit } from './claw.js?v=39'
import { createGrabSequence } from './sequence.js?v=39'
import { PRODUCT_IDS, PRODUCT_TYPES, GRADE, removeProduct, returnProductHome, productName, stepWorld } from './products.js?v=39'
import { createJoyGuard, joyTouchHeld } from './joyGuard.js?v=39'
import { resetLayout } from './resetLayout.js?v=39'
import { STAGE, MAX_COUNTS, questProgress, isQuestDone, questText, questCounts, questChipRows, questGoalRows, anyIconIds } from './stage.js?v=39'
import { calcStars } from './rules.js?v=39'
import { insertCoin, payPlay, INSERT_OPTIONS } from './economy.js?v=39'
import { isUnlimited, TEST_COINS_SHOWN } from './testMode.js?v=39'
import { sfx, setDuck, setMusicTheme, audioState } from './audio.js?v=39'
import { isBeatStep, applyBeat, beatView } from './rhythm.js?v=39'
import { hasFx, isFxStep, isFxWarnStep, applyFx, fxView, fxPadView, fxWindView, windStepDelta } from './fx.js?v=39'
import { applyFloat, isBurialFx, isBurialEventStep, applyBurialEvent, stepBurialTimers, pokeBuried, isDebrisFx, isDebrisSpawnStep, canSpawnDebris, spawnDebrisChunk, stepDebris, isStormFx, applyStorm, stormIntensity, isGravityCycleActive, gravityCycleFactor, applyExitSuction, EXIT_SUCTION_DEFAULTS } from './spaceFx.js?v=39'
import { createWindFx } from './visual/windFx.js?v=39'
import { createSpaceFxVisual } from './visual/spaceFxVisual.js?v=39'
import { createRenderView } from './visual/renderView.js?v=39'
import { createFrameRunner } from './errorGuard.js?v=39'
import { buildCabinet, LAYOUT } from './visual/cabinet.js?v=39'
import { createClawVisual } from './visual/clawVisual.js?v=39'
import { createWaterPop, popSplash } from './visual/waterPop.js?v=39'
import { createProductVisual, renderThumbnails, createProductViewer } from './visual/productVisual.js?v=39'
import { createPropsVisual } from './visual/propsVisual.js?v=39'
import { createAimRing } from './visual/aimRing.js?v=39'
import * as store from './storage.js?v=39'
import { applyTierToClaw, activeTier, canChooseFingers, fingersOf } from './clawUpgrade.js?v=39'
import { boot } from './ui/boot.js?v=39'
import { t, getLang, pick } from './ui/i18n.js?v=39'
import { vibrate as buzz } from './ui/dom.js?v=39'
import { createGovernor } from './perf.js?v=39'
import { IS_TESTING } from './adConfig.js?v=39'
import { createPerfOverlay } from './perfOverlay.js?v=39'

// 키보드 대체 입력 (화살표 키 / WASD). [오른쪽, 아래(화면 앞쪽)]
const KEY_DIR = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
}

const $ = (s) => document.querySelector(s)
const app = $('#app')
const el = {
  hud: $('#hud'),
  stage: $('#stage-name'),
  country: $('#stage-country'),
  coins: $('#coins'),
  questChips: $('#quest-chips'),
  questCount: $('#quest-count'),
  questCard: $('#quest-card'),
  tries: $('#tries'),
  insAmount: $('#ins-amount'),
  insLabel: $('#ins-label'),
  insert: $('#insert'),
  insBar: $('#insert-bar'),
  insOpts: [...document.querySelectorAll('#insert .ins-opt')],
  timer: $('#timer'),
  timerChip: $('#timer-chip'),
  toast: $('#toast'),
  acquire: $('#acquire'),
  acquireIcon: $('#acquire-icon'),
  acquireTitle: $('#acquire-title'),
  acquireSub: $('#acquire-sub'),
  acquireNew: $('#acquire .acq-new'),
  acquireCard: $('#acquire .acq-card'),
  acquireClose: $('#acquire-close'),
  result: $('#result'),
  resultTitle: $('#result-title'),
  resultStars: $('#result-stars'),
  resultCards: $('#result-cards'),
  resultDetail: $('#result-detail'),
  nextBtn: $('#next-stage'),
  toMap: $('#to-map'),
  resultReward: $('#result-reward'),
  exit: $('#exit'),
  exitLabel: $('#exit-label'),
  reset: $('#reset'),
  resetLabel: $('#reset-label'),
  fingers: $('#fingers'),
  fing3: $('#fing-3'),
  fing4: $('#fing-4'),
}
const joyEl = $('#joystick')
const stickEl = $('#stick')
const dropBtn = $('#drop')
const rotBtns = { ccw: $('#rot-ccw'), cw: $('#rot-cw') } // 집게 회전 버튼 (위에서 볼 때 반시계/시계)

// 글꼴·Rapier WASM 초기화는 app.js 의 로딩 단계에서 끝낸 뒤 이 모듈을 불러온다
await boot.step('models')
const world = new RAPIER.World({ x: 0, y: GRAVITY_Y, z: 0 })
world.timestep = STEP
world.integrationParameters.numSolverIterations = SOLVER_ITERATIONS

// ---------- 렌더러 / 씬 (조명·환경광·배경·후처리·품질 설정은 visual/renderView.js) ----------
// settings.quality 'auto' | 'high' | 'low', qualityManual: 설정에서 직접 고른 값인가 (옛 버전이 자동 측정 결과를 'high'/'low' 로 저장해 둔 경우는 수동이 아님 → 자동으로 다룬다)
const qualitySetting = store.get().settings.quality
const savedQuality = qualitySetting !== 'auto' && store.get().settings.qualityManual === true ? qualitySetting : null
const view = createRenderView(app, { savedQuality, perfLevel: store.get().settings.perfLevel })
const { renderer, scene } = view
const canvas = renderer.domElement

// ---------- 카메라 (기계 중심 기준 궤도 회전) ----------
// yaw: 수평 각도(0 = 정면, 출구는 오른쪽 앞), pitch: 위아래 각도, zoom: 자동 거리(fitDist)의 배수
// goal 을 바꾸면 cam 이 부드럽게 따라간다
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 100)
const CAM_PRESET = {
  front: { yaw: 0, pitch: CAM_PITCH, zoom: 1 },
  side: { yaw: Math.PI / 2, pitch: CAM_PITCH, zoom: 1 },
  top: { yaw: 0, pitch: CAM_PITCH_MAX, zoom: 1 },
}
const camGoal = { ...CAM_PRESET.front }
const cam = { ...CAM_PRESET.front }
const camTarget = new THREE.Vector3(0, CAM_TARGET_Y, 0)
// 코인을 넣고 시작하면 카메라가 살짝 다가간다: 입장 직후는 기계 전체가 보이고(focus 0), 첫 코인 투입 뒤 부드럽게 확대(focus 1).
// 기계 위쪽(간판 일부)은 화면 위로 잘려도 되고 집게·인형이 크게 보인다. 사용자 회전·핀치·시점 버튼은 그대로 쓸 수 있다. 결과·나가기에서 원래대로
const FOCUS_ZOOM = 0.7 // focus 1 일 때 거리 배수
const FOCUS_DY = -0.65 // focus 1 일 때 카메라가 바라보는 높이 변화 (음수 = 아래쪽(인형 쪽)을 더 본다)
let focus = 0
let focusGoal = 0
let devCloseup = false // 개발 전용: ?closeup 이면 카메라가 집게를 따라가며 가까이 본다 (스크린샷용)
const clampPitch = (p) => Math.max(CAM_PITCH_MIN, Math.min(CAM_PITCH_MAX, p))
const clampZoom = (z) => Math.max(CAM_ZOOM_MIN, Math.min(CAM_ZOOM_MAX, z))

// 기본 시점(정면)에서 기계 전체(받침대~간판, 조작 패널 포함)가 화면 안에 들어오는 거리. 화면 비율이 바뀔 때마다 다시 계산
// 상단 HUD(재화 바·퀘스트)가 간판을 가리지 않도록, 화면 위쪽 topReserve 픽셀을 비우고 그 아래 영역에 맞춘다:
//  기계를 세로 범위 ±(1 - topReserve/H) 안에 맞춘 뒤, 카메라 화면을 topReserve/2 만큼 아래로 민다 (setViewOffset)
let fitDist = 15
let fitK = CAM_FIT_MARGIN
function fitDistance() {
  const B = LAYOUT.BOUNDS
  const corners = []
  for (const x of [-B.halfW, B.halfW]) for (const y of [B.minY, B.maxY]) for (const z of [-B.halfW, B.frontZ]) corners.push(new THREE.Vector3(x, y, z))
  const c = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.1, 200)
  const v = new THREE.Vector3()
  const fits = (d) => {
    c.position.set(0, camTarget.y + d * Math.sin(CAM_PITCH), d * Math.cos(CAM_PITCH))
    c.lookAt(camTarget)
    c.updateMatrixWorld()
    return corners.every((p) => {
      v.copy(p).project(c)
      return Math.abs(v.x) <= CAM_FIT_MARGIN && Math.abs(v.y) <= fitK
    })
  }
  let lo = 4
  let hi = 60
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2
    if (fits(m)) hi = m
    else lo = m
  }
  return hi
}

// 카메라 상태: 'free'(코인 투입 뒤 [내리기] 전까지 자유 조작) → 'returning'(내리기 순간부터 기본 시점으로 CAM_RETURN_TIME 초 ease-out 복귀)
// → 복귀가 끝나면 다시 자유 조작 (2026-10-17: 예전엔 판이 끝날 때까지 잠겼음).
// 복귀한 기본 시점에서 풀리므로 이전에 돌려 둔 각도로 튀지 않는다. 보간은 프레임 dt 기반(렌더 전용, 물리와 무관)
const CAM_RETURN_TIME = 0.7
const camReturn = { active: false, t: 0, yaw: 0, pitch: 0, zoom: 1 }
// 복귀 애니메이션(0.7초)이 끝나면 바로 자유 조작(하강 중에도). 복귀 중에 유저가 돌리거나 확대하면 복귀를 멈추고 현재 시점에서 이어받는다(유저 조작 우선).
// 잠금은 조이스틱을 누르고 있는 동안(camLocked)뿐
const camInputBlocked = () => joyGuard.locked
const cancelCamReturn = () => { camReturn.active = false }
function startCamReturn() {
  setCamPreset('front') // camGoal 을 기본 시점(정면, 기본 확대)으로. focus(코인 투입 후 확대)는 그대로 유지
  camReturn.active = true
  camReturn.t = 0
  camReturn.yaw = cam.yaw
  camReturn.pitch = cam.pitch
  camReturn.zoom = cam.zoom
}

function setCamPreset(name) {
  camReturn.active = false
  const p = CAM_PRESET[name]
  // 가장 가까운 방향으로 돌도록 yaw 를 현재 값 근처로 맞춘다
  const turns = Math.round((camGoal.yaw - p.yaw) / (Math.PI * 2))
  camGoal.yaw = p.yaw + turns * Math.PI * 2
  camGoal.pitch = p.pitch
  camGoal.zoom = p.zoom
}

function updateCamera(dt) {
  if (devCloseup) {
    const t = claw.hubBody.translation()
    camTarget.set(t.x, t.y - 0.45, t.z)
  }
  const k = 1 - Math.exp(-12 * dt)
  focus += (focusGoal - focus) * (1 - Math.exp(-3 * dt))
  if (!devCloseup) camTarget.y = CAM_TARGET_Y + FOCUS_DY * focus
  if (camReturn.active) {
    camReturn.t += dt
    const u = Math.min(1, camReturn.t / CAM_RETURN_TIME)
    const e = 1 - (1 - u) * (1 - u) * (1 - u) // ease-out cubic
    cam.yaw = camReturn.yaw + (camGoal.yaw - camReturn.yaw) * e
    cam.pitch = camReturn.pitch + (camGoal.pitch - camReturn.pitch) * e
    cam.zoom = camReturn.zoom + (camGoal.zoom - camReturn.zoom) * e
    if (u >= 1) camReturn.active = false
  } else {
    cam.yaw += (camGoal.yaw - cam.yaw) * k
    cam.pitch += (camGoal.pitch - cam.pitch) * k
    cam.zoom += (camGoal.zoom - cam.zoom) * k
  }
  const dist = fitDist * cam.zoom * (1 - (1 - FOCUS_ZOOM) * focus)
  const c = Math.cos(cam.pitch)
  camera.position.set(
    camTarget.x + dist * Math.sin(cam.yaw) * c,
    camTarget.y + dist * Math.sin(cam.pitch),
    camTarget.z + dist * Math.cos(cam.yaw) * c,
  )
  camera.lookAt(camTarget)
}

// 화면(캔버스) 드래그 = 회전, 두 손가락 핀치 / 마우스 휠 = 확대·축소
// 조이스틱·버튼은 캔버스 위의 별도 요소라서 그쪽을 누르면 캔버스로 이벤트가 오지 않는다 (간섭 없음)
// 카메라 잠금: 조이스틱을 누르고 있는 동안(camLocked)은 다른 손가락이 캔버스에 닿아도 회전·확대하지 않는다.
// (손가락 위치는 계속 기록해 두어, 조이스틱을 놓은 뒤 이어서 드래그해도 시점이 튀지 않는다)
const camPointers = new Map() // pointerId → {x, y}
let pinchDist = 0
// (잠금 상태는 joyGuard.js 가 가진다: 해제를 놓쳐도 터치 동기화·와치독이 풀어 준다 — QA-024)
const joyGuard = createJoyGuard()

function pinchLength() {
  const [a, b] = [...camPointers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId)
  camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType })
  if (camPointers.size === 2) pinchDist = pinchLength()
})
canvas.addEventListener('pointermove', (e) => {
  const p = camPointers.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x
  const dy = e.clientY - p.y
  p.x = e.clientX
  p.y = e.clientY
  if (camInputBlocked()) {
    if (camPointers.size === 2) pinchDist = pinchLength()
    return
  }
  if (camReturn.active && (dx || dy)) cancelCamReturn()
  if (camPointers.size === 1) {
    camGoal.yaw -= dx * CAM_ROTATE_SPEED
    camGoal.pitch = clampPitch(camGoal.pitch + dy * CAM_ROTATE_SPEED)
  } else if (camPointers.size === 2) {
    const len = pinchLength()
    if (pinchDist > 0 && len > 0) camGoal.zoom = clampZoom(camGoal.zoom * (pinchDist / len))
    pinchDist = len
  }
})
function endCamPointer(e) {
  camPointers.delete(e.pointerId)
  if (camPointers.size === 2) pinchDist = pinchLength()
}
canvas.addEventListener('pointerup', endCamPointer)
canvas.addEventListener('pointercancel', endCamPointer)
canvas.addEventListener('lostpointercapture', endCamPointer)
// 유령 포인터 방지: pointerup/cancel 을 놓쳐 목록에 죽은 손가락이 남으면 손가락 1개 드래그가 '핀치 확대'로 오인된다.
// 화면 전환·앱 전환·팝업 등으로 이벤트가 끊기는 경우에 대비해 목록을 비운다 (남은 손가락은 다음 pointerdown 부터 새로 센다)
function clearCamPointers() {
  camPointers.clear()
  pinchDist = 0
}
// 실제로 화면에 닿아 있는 터치 수(TouchEvent.touches)가 0 이면 터치 포인터는 하나도 없다. 마우스 포인터는 그대로 둔다
function syncCamPointersToTouches(e) {
  if (e.touches.length === 0) {
    for (const [id, p] of camPointers) if (p.type !== 'mouse') camPointers.delete(id)
    pinchDist = 0
  } else if (e.type === 'touchstart') {
    // 화면에 손가락이 하나뿐인데 목록에 터치 포인터가 둘 이상이면 앞의 것은 유령이다 (pointerdown 이 touchstart 보다 먼저라 마지막 항목이 지금 닿은 손가락)
    if (e.touches.length === 1) {
      const ids = [...camPointers].filter(([, p]) => p.type !== 'mouse').map(([id]) => id)
      for (const id of ids.slice(0, -1)) camPointers.delete(id)
      pinchDist = 0
    }
  } else {
    // 터치가 남아 있어도 목록이 실제 손가락 수보다 많으면(유령) 비우고, 아직 닿아 있는 손가락은 다음 pointermove 에서 다시 기준점을 잡도록 한다
    let touchCount = 0
    for (const p of camPointers.values()) if (p.type !== 'mouse') touchCount++
    if (touchCount > e.touches.length) clearCamPointers()
  }
}
for (const ev of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(ev, syncCamPointersToTouches, { passive: true, capture: true })
window.addEventListener('blur', clearCamPointers)
window.addEventListener('pagehide', clearCamPointers)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') clearCamPointers()
})
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (camInputBlocked()) return
    cancelCamReturn()
    camGoal.zoom = clampZoom(camGoal.zoom * Math.exp(e.deltaY * CAM_ZOOM_SPEED))
  },
  { passive: false },
)

function resize() {
  view.resize()
  const w = window.innerWidth
  const h = window.innerHeight
  const topReserve = Math.min(h * 0.3, el.hud.getBoundingClientRect().bottom + 4)
  fitK = CAM_FIT_MARGIN * (1 - topReserve / h)
  fitDist = fitDistance()
  camera.setViewOffset(w, h, 0, -topReserve / 2, w, h)
}
window.addEventListener('resize', resize)
view.setCamera(camera)
resize()

// 그래픽 품질 (설정 화면에서 바꾼다. mode: 'auto' | 'high' | 'low'. 'auto' 는 아래 감시자가 프레임 시간을 재서 단계를 내린다)
function setQuality(mode) {
  view.setMode(mode, store.get().settings.perfLevel)
  cabinet.setQuality(view.getQuality()) // 기계 외관 장식 단순화(낮음)
  resize()
  resetGovernor()
}

// ---------- 기계 · 집게 (물리는 machine.js·claw.js, 보이는 모양은 visual/) ----------
buildMachine(world)
let cur = STAGE // 지금 플레이 중인 스테이지 (app.js 가 begin 으로 바꿔 준다)
const signLabel = (st) => `${st.displayId} · ${st.country.ko} ${st.country.en.toUpperCase()}`
const cabinet = buildCabinet(scene, { stageLabel: signLabel(cur) })
const windFx = createWindFx() // 뉴질랜드 산들바람 화면 연출 (바람 줄기·나뭇잎, 렌더 전용)
const spaceFxVisual = createSpaceFxVisual(scene) // 화성 매몰·토성 낙하 조각 화면 표시 (렌더 전용, src/spaceFx.js 물리와 분리)
const waterPop = createWaterPop(scene) // 붐힐마을 물풍선 POP! (출구에서 물방울이 퍼지는 연출, 렌더 전용)
// 집게는 출구 바로 위에서 시작한다
const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z)
let clawVisual = createClawVisual(scene, claw)
const seq = createGrabSequence(claw)
// 상품: 종류별 InstancedMesh (배치 표에 있는 개수만큼)
// 한국 전체 스테이지의 종류별 최대 개수만큼 한 번에 만들어 두고(스테이지가 바뀌어도 다시 만들지 않음), 더 필요하면 새로 만든다
let visualMax = { ...MAX_COUNTS.korea }
let productVisual = null
let boomhillGlbs = null
function ensureVisual(layout) {
  const need = {}
  for (const L of layout) need[L.id] = (need[L.id] || 0) + 1
  if (productVisual && Object.keys(need).every((id) => need[id] <= (visualMax[id] || 0))) return
  for (const id of Object.keys(need)) visualMax[id] = Math.max(visualMax[id] || 0, need[id])
  if (productVisual) productVisual.dispose()
  productVisual = createProductVisual(scene, visualMax)
  if (!boomhillGlbs) boomhillGlbs = createBoomhillGlbSystem(scene)
  view.setQuality(view.getQuality()) // 새 재질에도 품질 설정 적용
}
ensureVisual(cur.layout)
const aimRing = createAimRing(scene)
view.setQuality(view.getQuality()) // 기계·인형 재질이 생긴 뒤 품질 설정을 한 번 더 적용 (낮음: 코팅 광택·벨벳 광택·외곽선 끔)
// UI 카드·퀘스트 아이콘용 인형 썸네일 (한 번만 그림)
await boot.step('thumbs')
const thumbs = renderThumbnails(renderer, scene.environment)
// 획득 카드용 큰 그림 (캔버스가 작아도 넘치지 않게 크기를 맞춘다)
// 홈 기계 안 인형(몽글곰·달토끼·까봉이): 배경 투명 그림 3장 (home.js 의 SHOWCASE 와 같은 종류)
const heroThumbs = renderThumbnails(renderer, scene.environment, 256, { ids: ['mongle', 'rabbit', 'magpie'], transparent: true })
const bigThumbs = renderThumbnails(renderer, scene.environment, Math.max(160, Math.min(256, Math.floor(Math.min(canvas.width, canvas.height) / renderer.getPixelRatio()))))
let viewer = null // 도감 상세용 3D 보기: 처음 필요할 때 만든다 (전용 렌더러)

// ---------- 그래픽 적응형 조정 (판정 로직은 perf.js createGovernor, 시험 test\perf.test.mjs) ----------
// 자동 모드에서 최근 60프레임 평균이 34ms(약 30fps 미만)를 3초 넘게 이어가면 한 단계 내린다:
//  비율 2 → 1.5 → 1.25 + 블룸 끔 → 낮음. 한 번 내리면 올리지 않고, 단계는 settings.perfLevel 에 저장해 다음 실행부터 바로 적용한다
let gov = null
function resetGovernor() {
  gov = view.isAuto() ? createGovernor({ level: view.perfInfo().level }) : null
}
function checkTier(ms) {
  if (!gov) return
  const n = gov.push(ms)
  if (n === null) return
  view.setPerfLevel(n)
  cabinet.setQuality(view.getQuality())
  resize()
  store.update((s) => (s.settings.perfLevel = n))
}
resetGovernor()

// ---------- 개발 전용 기능 (false 일 때만. 릴리스 빌드에는 이 블록이 빠진다) ----------
// ?cam=side|top: 시작 시점 / ?autodrop=초: 준비되면 그 시간 뒤 자동으로 내리기 / ?stats: 왼쪽 아래 fps·그리기 호출 표시
// window.__dev: 콘솔에서 view·claw 접근
let devStatsEl = null
let statsFrames = 0
let statsT0 = performance.now()
if (false) {
  const devParams = new URLSearchParams(location.search)
  window.__dev = {
    view,
    world, // 확인용: window.__dev.world.gravity.y 로 현재 중력 값
    begin: (s, h) => api.begin(s, h), // 확인용: window.__dev.begin({...cur, gravity: -3.4}, hooks) 로 임시 스테이지 중력 시험 (호출 시점엔 api 가 이미 초기화돼 있음)
    setQuality,
    perfHud: () => (perfHud ? perfHud.toggle() : false), // FPS 오버레이 켜기/끄기 (확인용)
    claw,
    renderer,
    // 스크린샷·확인용: 결과 팝업 / 획득 팝업 강제로 띄우기
    showResult: (cleared = true, acquired = { mongle: 2, rabbit: 1 }, plays = 3) => {
      game.acquired = { ...acquired }
      game.plays = plays
      showResult()
    },
    showAcquire: (id = 'mongle', isNew = true) => showAcquire(id, isNew),
    audio: audioState,
    insert: (n = 1) => onInsert(n), // 확인용: [n회] 넣기
    acquire: (id = 'mongle') => onAcquire({ typeId: id }), // 확인용: 출구에 넣은 것처럼 획득 처리(도감·퀘스트 저장 포함)
    // 확인용: 우주 신규 기믹(spaceFx.js) 상태 스냅샷 — 매몰·부양·낙하 조각이 실제로 동작하는지 콘솔에서 바로 확인
    spaceFx: () => ({
      steps: spaceSteps,
      running: spaceRunning,
      debrisChunks: debrisChunks.map((c) => ({ x: c.x, y: c.y, z: c.z, landed: c.landed, meltTimer: c.meltTimer })),
      products: products.map((p) => ({ typeId: p.typeId, y: p.body.translation().y, buried: !!p.buried, buryContacts: p.buryContacts, buryTimer: p.buryTimer, debrisLoad: p.debrisLoad })),
    }),
    showToast: (...a) => showToast(...a),
    // 스크린샷용: 집게를 (0, 0.3) 으로 옮기고 주기에 맞춰 좌우로 밀며 sec 초 동안 물리를 미리 돌려 크게 흔들어 놓는다
    swing: (sec = 6.5, free = 0.33) => {
      claw.reset(0, 0.3)
      for (let i = 0; i < Math.round((sec + free) / STEP); i++) {
        const dir = i * STEP >= sec ? 0 : Math.floor((i * STEP) / 0.65) % 2 === 0 ? -1 : 1
        const p = clampToMoveLimit(claw.hub.x + dir * MOVE_SPEED * STEP, claw.hub.z)
        claw.hub.x = p.x
        claw.step()
        stepWorld(world)
      }
    },
    // 물리 1스텝 평균 시간(ms): n 스텝을 돌려 잰다 (인형이 움직일 수 있으니 측정용)
    bench: (n = 60) => {
      const t0 = performance.now()
      for (let i = 0; i < n; i++) stepWorld(world)
      return (performance.now() - t0) / n
    },
    bodies: () => products.length,
    goto: (id = 'mongle') => { const p = products.find((q) => q.typeId === id); if (!p) return; const t = p.body.translation(); const m = clampToMoveLimit(t.x, t.z); claw.hub.x = m.x; claw.hub.z = m.z }, // 스크린샷용: 집게를 그 종류 인형 위로
    state: () => ({ phase, seq: seq.phase, hubX: claw.hub.x, hubY: claw.hub.y, stop: seq.stopReason, grip: claw.gripMul() }), // 확인용 상태 (스크린샷 조건식에 쓴다)
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries }),
  }
  if (devParams.has('stats')) {
    devStatsEl = document.createElement('div')
    Object.assign(devStatsEl.style, {
      position: 'fixed',
      left: '8px',
      bottom: '4px',
      zIndex: '5',
      padding: '2px 6px',
      borderRadius: '4px',
      background: 'rgba(0, 0, 0, 0.6)',
      color: '#9f9',
      font: '11px monospace',
      pointerEvents: 'none',
    })
    document.body.appendChild(devStatsEl)
  }
}
function updateStats() {
  if (!devStatsEl) return
  statsFrames++
  const statsAcc = (performance.now() - statsT0) / 1000 // 실제 경과 시간 (dt 는 0.1초로 잘려 있어 쓰지 않음)
  if (statsAcc < 0.5) return
  const i = renderer.info
  devStatsEl.textContent = `${Math.round(statsFrames / statsAcc)}fps · 그리기 ${i.render.calls} · 삼각형 ${i.render.triangles} · 텍스처 ${i.memory.textures} · ${view.getQuality()}`
  statsT0 = performance.now()
  statsFrames = 0
}

// ---------- 상품 배치 (결정적 배치 + 구조물, 무작위 없음) ----------
// 스테이지를 올릴 때 구조물·인형을 놓고 안 보이게 정착 시뮬레이션(stageLoad.js: 120스텝 후 모두 sleep)을 돌린다. 이 함수는 화면을 켜기 전(begin/restart)에 불린다
let products = []
let propBodies = []
let propsVisual = null
let propsFor = null
let layoutOverride = null // 스테이지 리셋 때만: 이미 뽑은 만큼 뺀 배치 (startStage 가 비운다)

function spawnProducts() {
  for (const p of products) removeProduct(world, scene, p)
  removeProps(world, propBodies)
  const loaded = loadStage(world, layoutOverride ? { ...cur, layout: layoutOverride } : cur, { claw })
  products = loaded.products
  propBodies = loaded.propBodies
  if (propsFor !== cur.id) {
    propsFor = cur.id
    if (propsVisual) propsVisual.dispose()
    propsVisual = createPropsVisual(scene, cur.props)
    view.setQuality(view.getQuality()) // 새 재질에도 품질 설정 적용
  }
}

// ---------- 입력 (조이스틱 · 키보드) ----------
// joy: 조이스틱 입력 (-1~1). x는 화면 오른쪽(+), y는 화면 아래(+)
const joy = { x: 0, y: 0 }
const heldKeys = new Set()

// ---------- 집게 회전 입력 ----------
// 버튼(누르고 있는 동안 CLAW_YAW_BTN_SPEED 로 목표 각도 이동) · 키보드 Q/E · 조이스틱 흔들기(좌→우→좌 / 우→좌→우 로 0.5초 안에 끝까지 밀기 → 18° 한 단계)
// 회전 부호: 위에서 내려다볼 때 시계 방향 = 음수 (three.js y축 회전은 반시계가 +)
const rotHeld = { ccw: false, cw: false }
const SHAKE_EDGE = 0.85 // 이 이상 밀어야 끝까지 민 것으로 센다
const SHAKE_WINDOW_MS = 500
const SHAKE_SWINGS = 3 // 반대편으로 넘어간 횟수
let shakeSide = 0
let shakeTimes = []
function detectJoyShake() {
  const x = joy.x
  const side = x >= SHAKE_EDGE ? 1 : x <= -SHAKE_EDGE ? -1 : 0
  if (side === 0 || side === shakeSide) return
  const now = performance.now()
  shakeSide = side
  shakeTimes.push(now)
  shakeTimes = shakeTimes.filter((tm) => now - tm <= SHAKE_WINDOW_MS)
  if (shakeTimes.length >= SHAKE_SWINGS && phase === 'ready' && canDrop()) {
    shakeTimes = []
    nudgeYaw(side > 0 ? -CLAW_YAW_SHAKE_STEP : CLAW_YAW_SHAKE_STEP) // 마지막으로 민 쪽 = 그 방향(오른쪽 → 시계)
  }
}
function nudgeYaw(delta) {
  claw.setYaw(claw.getYawTarget() + delta)
  timerOn = true
  vibrate(8)
}
for (const [key, btn] of Object.entries(rotBtns)) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    rotHeld[key] = true
    btn.classList.add('pressed')
    btn.setPointerCapture?.(e.pointerId)
  })
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    btn.addEventListener(ev, () => {
      rotHeld[key] = false
      btn.classList.remove('pressed')
    })
  }
}
// 준비 단계에서 매 프레임: 누르고 있는 회전 입력을 목표 각도에 반영 (하강이 시작되면 잠긴다)
function rotateInput(dt) {
  const k = (rotHeld.ccw || heldKeys.has('KeyQ') ? 1 : 0) - (rotHeld.cw || heldKeys.has('KeyE') ? 1 : 0)
  if (k === 0) return
  claw.setYaw(claw.getYawTarget() + k * CLAW_YAW_BTN_SPEED * dt)
  timerOn = true
}

function setJoyFromPointer(e) {
  const rect = joyEl.getBoundingClientRect()
  const half = rect.width / 2
  let dx = (e.clientX - (rect.left + half)) / half
  let dy = (e.clientY - (rect.top + half)) / half

  const len = Math.hypot(dx, dy)
  if (len > 1) {
    dx /= len
    dy /= len
  }
  joy.x = dx
  joy.y = dy
  detectJoyShake()
  stickEl.style.transform = `translate(${dx * half * 0.6}px, ${dy * half * 0.6}px)`
}

function releaseJoy(e) {
  if (e && !joyGuard.owns(e.pointerId)) return
  joyGuard.release()
  shakeSide = 0
  shakeTimes = []
  joy.x = 0
  joy.y = 0
  stickEl.style.transform = ''
}

joyEl.addEventListener('pointerdown', (e) => {
  // 새 터치가 오면 이전 상태(해제를 놓친 유령 포함)를 정리하고 새 손가락으로 교체한다 (QA-024: 예전엔 무시해서 영구 고정)
  if (joyGuard.locked) releaseJoy()
  joyGuard.press(e.pointerId, e.pointerType, performance.now())
  try {
    joyEl.setPointerCapture(e.pointerId)
  } catch {
    // 이미 끝난 포인터면 캡처가 실패할 수 있다: 잠금은 와치독이 풀어 준다
  }
  setJoyFromPointer(e)
})
joyEl.addEventListener('pointermove', (e) => {
  if (!joyGuard.owns(e.pointerId)) return
  if (joyGuard.mouseMoveWithoutButton(e.pointerType, e.buttons)) return releaseJoy()
  setJoyFromPointer(e)
})
joyEl.addEventListener('pointerup', releaseJoy)
joyEl.addEventListener('pointercancel', releaseJoy)
joyEl.addEventListener('lostpointercapture', releaseJoy) // 조이스틱이 사라지거나 포인터 캡처를 잃으면 camLocked 가 남아 화면 조작이 잠기는 것을 막는다
window.addEventListener('blur', () => releaseJoy())
window.addEventListener('pagehide', () => releaseJoy())
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') releaseJoy()
})
// 터치 동기화: pointerup/cancel 을 놓쳐도 touchend/touchcancel 에는 실제로 남은 손가락이 온다.
// 남은 터치 중 조이스틱에서 시작한 것이 없으면 조이스틱을 푼다 (iOS 는 pointerId 와 touch.identifier 가 달라 시작 요소로 판단)
for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
  document.addEventListener(
    ev,
    (e) => {
      const lost = joyGuard.touchEvent(e.touches.length, joyTouchHeld(e.touches, (n) => n instanceof Node && joyEl.contains(n)))
      if (lost && ev !== 'touchstart') releaseJoy()
    },
    { passive: true, capture: true },
  )
}

let devSwing = null // 개발 전용: ?swing 이면 조이스틱을 주기에 맞춰 좌우로 미는 입력을 흉내 낸다 (스크린샷용)
function currentMoveInput() {
  if (devSwing) return devSwing()
  let ix = joy.x
  let iy = joy.y
  for (const code of heldKeys) {
    if (!KEY_DIR[code]) continue
    const [kx, ky] = KEY_DIR[code]
    ix += kx
    iy += ky
  }
  return { x: Math.max(-1, Math.min(1, ix)), y: Math.max(-1, Math.min(1, iy)) }
}

// ---------- 게임 상태 ----------
const game = {
  plays: 0, // 이번 스테이지에서 낸 판 수 (별 기준)
  acquired: {}, // { 상품id: 개수 } 이번 입장에서 뽑은 것
  kept: {}, // { 상품id: 개수 } 이전 입장 때 뽑아 저장해 둔 것 (입장할 때 한 번 읽음). 퀘스트 개수 = kept + acquired
  grab: 0, // 이번 집게 동작에서 출구에 넣은 개수
  bestGrab: 0, // 이번 판에서 한 번에 가장 많이 넣은 개수 ("한 번에 n개" 퀘스트)
  lastHeld: 0, // 참고용: 올라갔을 때 집게에 잡혀 있던 개수
}

// settle → ready → grab(sequence.js 가 진행) → ready … → result
let phase = 'settle'
let phaseT = 0
let timeLeft = TIME_LIMIT
let resultShown = false // 클리어 결과(정산)를 이미 띄웠는가: showResult 가 켜고 startStage 가 끈다 (정산 중복 방지)
let timerOn = false // 투입 후 집게를 처음 움직이면 켜진다 (판이 끝나면 다시 꺼짐)

// app.js 가 넘겨 주는 연결 함수 (코인·별 저장, 화면 이동). begin() 에서 채운다
let hooks = {}
let active = false // 플레이 화면이 켜져 있는가 (꺼지면 물리·렌더 루프 정지)
let paused = false
let rafId = 0
const qExtra = () => ({ bestGrab: game.bestGrab })
// 퀘스트 집계용: 유지된 개수 + 이번 입장에서 뽑은 개수 (배치는 새로 깔리지만 이미 뽑은 만큼을 다시 세지 않는다)
function totalAcquired() {
  const all = { ...game.kept }
  for (const [id, n] of Object.entries(game.acquired)) all[id] = (all[id] || 0) + n
  return all
}
const lang = () => getLang()

function noCoinPopup() {
  releaseJoy() // 팝업이 뜨면 조이스틱은 푼다
  return hooks.onNoCoin?.()
}

function setPhase(next) {
  phase = next
  phaseT = 0
}

// ---------- 알림 / 획득 카드 / 결과 ----------
// 꼭 필요한 오류 안내만 짧게 띄운다 (안내 말풍선은 쓰지 않는다)
let toastTimer = 0
// 알림 위치: 상단 HUD(코인·스테이지·나가기·인형 수·판 수·타이머) 바로 아래로 잡아 겹치지 않게 한다 (HUD 가 더 높아져도 따라감). 앱 알림(#app-toast)도 플레이 화면에서는 같은 자리를 쓴다
function placeToast() {
  const hud = document.getElementById('hud')
  const hb = hud ? hud.getBoundingClientRect().bottom : 0
  const top = Math.max(hb + 14, innerHeight * 0.3) // 최소 화면 30% 아래 (HUD 보다 위로는 안 감)
  document.documentElement.style.setProperty('--toast-top', `${Math.round(top)}px`)
}
function showToast(text, seconds = 1.8) {
  el.toast.textContent = text
  placeToast()
  el.toast.classList.add('show')
  toastTimer = seconds
}

// 짧은 진동 (설정에서 끌 수 있음)
const vibrate = (pattern) => buzz(pattern, store.get().settings.vibration)

// 등급 태그: 알약 + 별 개수 + 등급 색 테두리 (등급마다 테두리 모양도 다름: 실선·이중선·점선·금빛)
function gradeTagHTML(grade) {
  const g = GRADE[grade]
  return `<span class="grade-tag g${grade}"><span class="gstars">${'★'.repeat(grade)}</span>${lang() === 'ko' ? g.ko : g.en || g.ko}</span>`
}

// 획득 카드: 얻은 인형을 화면 가운데에 크게 (통통 튀며 등장 · 탭하면 닫힘 · 2.4초 뒤 저절로 닫힘). 연달아 얻으면 차례로 보여 준다
const acq = { queue: [], showing: false, timer: 0, gap: 0 }
function renderAcquire({ id, isNew }) {
  releaseJoy() // 획득 카드가 뜨는 순간 조이스틱 해제 (카드 뒤에서 놓친 해제가 남지 않게)
  el.acquireIcon.src = bigThumbs[id] || thumbs[id]
  el.acquireTitle.textContent = productName(id, lang())
  el.acquireNew.hidden = !isNew
  el.acquireSub.innerHTML = gradeTagHTML(PRODUCT_TYPES[id].grade)
  el.acquire.classList.remove('show', 'hide')
  void el.acquire.offsetWidth // 애니메이션 다시 시작
  el.acquire.classList.add('show')
  acq.showing = true
  acq.timer = acq.queue.length ? 1.5 : 2.4
}
function showAcquire(id, isNew = false) {
  if (acq.showing || acq.gap > 0) {
    if (acq.queue.length < 4) acq.queue.push({ id, isNew })
    return
  }
  renderAcquire({ id, isNew })
}
function closeAcquire() {
  if (!acq.showing) return
  acq.showing = false
  acq.timer = 0
  el.acquire.classList.remove('show')
  el.acquire.classList.add('hide')
  acq.gap = 0.28 // 닫히는 애니메이션이 끝난 뒤 다음 카드
}
function hideAcquireNow() {
  acq.queue.length = 0
  acq.showing = false
  acq.timer = 0
  acq.gap = 0
  el.acquire.classList.remove('show', 'hide')
}
el.acquireCard.addEventListener('pointerdown', closeAcquire)
// 2026-11-20: 카드 오른쪽 위 [✕] 버튼 — 어디를 눌러도 닫히지만 "닫는 곳이 있다"는 걸 눈에 보이게 한다(카드 탭과 같은 동작)
el.acquireClose.setAttribute('aria-label', t('close'))
el.acquireClose.addEventListener('pointerdown', (e) => {
  e.stopPropagation()
  closeAcquire()
})

// 출구 통과 즉시 획득 확정: 개수 + 카드 + 출구 빛·간판 LED 번쩍 + 소리 + 진동
// 붐힐마을은 거기에 더해 출구에서 물풍선이 톡 터지는 POP! 연출을 낸다 (다른 나라는 기존 연출 그대로)
function popAtExit(scale = 1) {
  if (cur?.countryId !== 'boomhill') return
  waterPop.burst({ x: EXIT_POS.x, y: 0.22, z: EXIT_POS.z }, scale)
}
function onAcquire(p) {
  if (phase === 'result' || resultShown) return
  if (practice.on) {
    // 연습: 개수·도감·퀘스트·저장에 반영하지 않는다 (연출만)
    cabinet.flash()
    sfx.acquire()
    popAtExit(0.8)
    showToast(t('tutPracticeNoRecord'), 1.6)
    return
  }
  game.acquired[p.typeId] = (game.acquired[p.typeId] || 0) + 1
  game.grab++
  game.bestGrab = Math.max(game.bestGrab, game.grab)
  const isNew = !!hooks.onAcquire?.(p.typeId) // 도감 저장 (처음 얻었으면 true)
  showAcquire(p.typeId, isNew)
  cabinet.flash()
  sfx.acquire()
  if (cur?.countryId === 'boomhill') sfx.waterPop()
  popAtExit(isNew ? 1.25 : 1.1)
  vibrate([40, 50, 70])
  checkClear() // 대기 중(집게 복귀 뒤)에 굴러 들어온 인형도 바로 판정 (집게 동작 중이면 endTry 에서)
}

// 클리어 판정의 단일 창구. 목표 달성 && 결과 미표시 && (대기 중이거나 한 판 종료 직후) 일 때 한 번만 결과를 띄운다.
// 집게가 하강·복귀 중(phase 'grab')이면 동작이 끝날 때(endTry)까지 기다린다. 코인은 쓰지 않는다
function checkClear(afterTry = false) {
  if (resultShown || phase === 'result' || !cur || practice.on) return false
  if (phase !== 'ready' && !afterTry) return false
  if (!isQuestDone(cur.quest, totalAcquired(), qExtra())) return false
  showResult()
  return true
}

const STAR_SVG = '<svg viewBox="0 0 24 24"><use href="#i-star" /></svg>'
// 결과: 퀘스트를 달성하면 클리어 (판 수 제한이 없어 실패 화면은 없다). 별 = 사용한 판 수 기준
function showResult() {
  if (resultShown) return
  resultShown = true
  releaseJoy()
  const q = cur.quest
  hideAcquireNow()
  stopCarrySounds()
  focusGoal = 0 // 원래 구도로
  const localStars = calcStars(cur, game.plays)
  // 별·코인 저장·남은 투입 코인 환불은 app.js 가 한다: 정산 결과 { rewardText, refundText, hasNext, unlockedNext } 를 돌려받아 보여 준다
  // (서버 모드에서는 onResult 가 Promise 를 돌려준다: 정산 응답이 올 때까지 '정산 중' 으로 두고, 오면 renderResult)
  const r = hooks.onResult?.({ cleared: true, stars: localStars, plays: game.plays, acquired: { ...game.acquired } })
  if (r && typeof r.then === 'function') {
    el.resultTitle.textContent = t('settling')
    el.resultStars.innerHTML = ''
    el.resultCards.innerHTML = ''
    el.resultDetail.textContent = ''
    el.resultReward.hidden = true
    el.nextBtn.hidden = true
    el.nextBtn.style.display = 'none'
    el.toMap.style.visibility = 'hidden'
    el.result.hidden = false
    setPhase('result')
    r.then(
      (info) => renderResult(info || {}, localStars, q),
      () => renderResult({}, localStars, q),
    )
    return
  }
  renderResult(r || {}, localStars, q)
}

function renderResult(info, localStars, q) {
  const stars = Number.isFinite(info.stars) ? info.stars : localStars // 서버 모드는 서버가 센 별
  el.toMap.style.visibility = ''
  el.resultTitle.textContent = t('cleared')
  // 별 3개가 하나씩 통통 튀며 등장 (별당 0.25초)
  el.resultStars.innerHTML = STAR_SVG.repeat(3)
  el.resultStars.querySelectorAll('svg').forEach((svg, i) => {
    if (i < stars) {
      svg.classList.add('on')
      svg.style.animationDelay = `${0.3 + i * 0.25}s`
    }
  })
  // 획득 상품 카드
  const all = totalAcquired() // 유지된 개수 포함
  const got = PRODUCT_IDS.filter((id) => all[id])
  el.resultCards.innerHTML = got
    .map(
      (id, i) => `<div class="card g${PRODUCT_TYPES[id].grade}" style="animation-delay:${1.1 + i * 0.12}s">
        <img src="${thumbs[id]}" alt="" /><div class="cname">${productName(id, lang())}</div>
        ${gradeTagHTML(PRODUCT_TYPES[id].grade)}<div class="ccount">×${all[id]}</div></div>`,
    )
    .join('')
  el.resultDetail.textContent = t('clearedDetail', { q: questText(q, lang()), n: game.plays, p: questProgress(q, totalAcquired(), qExtra()), m: q.count })
  const extra = [info.rewardText, info.unlockedNext ? t('unlockedNext') : '', info.refundText].filter(Boolean)
  el.resultReward.innerHTML = extra.map((x) => `<div>${x}</div>`).join('')
  el.resultReward.hidden = !extra.length
  el.nextBtn.textContent = t('nextStage')
  const showNext = info.hasNext === true // 정산 결과가 확정되어 true 일 때만 보인다 (기본 숨김). 마지막 스테이지면 [나가기]만
  el.nextBtn.hidden = !showNext
  el.nextBtn.style.display = showNext ? '' : 'none' // 다른 CSS 의 display 가 hidden 을 덮어쓰는 경우에도 확실히 숨김
  el.toMap.textContent = t('leave')
  el.result.hidden = false
  setPhase('result')
  sfx.clear()
  // 붐힐마을: 결과 팝업 위로 물풍선이 크게 터지는 연출 (팝업이 3D 화면을 덮으므로 화면에 뿌린다)
  if (cur?.countryId === 'boomhill') {
    sfx.waterPop()
    popSplash(el.result, 18)
  }
  vibrate([30, 40, 30, 40, 60])
}

// ---------- 스테이지 시작 ----------
// 입장은 무료. 판을 처음 상태로 만든다 (투입 코인 0 → 사용자가 [코인 넣기]로 필요한 만큼 넣는다)
function startStage() {
  el.result.hidden = true
  el.nextBtn.hidden = true // 이전 스테이지 결과의 버튼 상태가 남지 않게 (showResult 가 다시 정한다)
  el.nextBtn.style.display = 'none'
  el.toMap.style.visibility = ''
  resultShown = false
  hideAcquireNow()
  game.kept = { ...(hooks.getKept?.() || {}) }
  game.plays = Object.keys(game.kept).length ? hooks.getPlays?.() || 0 : 0 // 유지된 개수가 있으면 판 수도 이어 센다
  game.acquired = {}
  game.grab = 0
  game.bestGrab = 0
  game.lastHeld = 0
  rhythmSteps = 0 // 리듬 바닥 박자는 플레이 시작부터 센다
  rhythmRunning = false
  fxSteps = 0 // fx 박자 카운터 초기화 (코인을 넣어 흐르기 시작할 때도 다시 0 부터)
  fxRunning = false

  applyClawChoice() // 집게 단계·발 개수(플레이 화면 선택 반영) 적용
  claw.setHubTop(cur.hubTop || HUB_TOP) // 더미·탑이 높은 스테이지는 대기 높이를 올린다
  claw.reset(CLAW_HOME.x, CLAW_HOME.z) // 출구 바로 위에서 시작
  layoutOverride = null
  spawnProducts()
  timeLeft = TIME_LIMIT
  timerOn = false
  setPhase('settle')
  focus = focusGoal = 0
  setCamPreset('front') // 입장 직후는 기계 전체가 보이는 구도
  buildQuestPips()
}

// 집게 단계(힘 배율·외형)와 발 개수를 저장된 선택대로 맞춘다 (스테이지 입장 때, 그리고 플레이 화면 발 개수 토글 때). 전설은 항상 금색·전설 특전, 3발/4발은 발 개수 보정만
function applyClawChoice() {
  const clawLv = activeTier(store.get())
  const wantFingers = fingersOf(store.get()) // 전설은 3|4 선택값, 그 외 3 (외형·특전은 항상 사용 단계 그대로)
  applyTierToClaw(claw, cur.gripScale, clawLv, wantFingers) // 스테이지별 쥐는 힘 배율(기본 1) × 집게 업그레이드 배율(0단계 = 1) + 단계 특전(운반 힘 유지·마찰). clawUpgrade.js
  if (claw.getFingerCount() !== wantFingers) {
    claw.setFingerCount(wantFingers) // 물리 발을 새로 만들고, 보이는 집게도 발 수에 맞춰 다시 만든다 (reset 은 호출한 쪽에서)
    scene.remove(clawVisual.root)
    clawVisual.root.traverse((o) => o.geometry && o.geometry.dispose())
    clawVisual = createClawVisual(scene, claw)
  }
  clawVisual.setTier(clawLv) // 집게 외형(색) — 단계마다 다름
  clawVisual.setTheme(cur && cur.countryId) // 나라 테마(붐힐마을 = 물풍선 집게)
}

// 플레이 화면 [3발/4발] 토글: 전설 보유자만, 집게가 대기 위치에서 서 있을 때(phase 'ready')만. 위치·판 수·투입 코인은 그대로 (발만 다시 만들고 같은 자리에서 reset)
const canToggleFingers = () => active && !paused && !practice.on && !resultShown && phase === 'ready' && !dropPending && !!cur && canChooseFingers(store.get())
function toggleFingers() {
  if (!canToggleFingers()) return
  const hx = claw.hub.x, hz = claw.hub.z, yawT = claw.getYawTarget()
  store.update((s) => (s.clawFingers = fingersOf(s) === 4 ? 3 : 4))
  applyClawChoice()
  claw.reset(hx, hz)
  claw.setYaw(yawT)
  showToast(t(fingersOf(store.get()) === 4 ? 'fingers4Done' : 'fingers3Done'), 1.2)
}

// ---------- 스테이지 리셋 (플레이 화면 [리셋]) ----------
// 배치를 처음 상태로 새로 깐다. 이미 뽑은 인형(game.acquired / 저장된 stageKept / 도감)과 목표 진행은 그대로이고,
// 배치에서는 이번 입장에서 뽑은 만큼 같은 종류를 빼서 중복 집계가 없게 한다.
// 판 수(game.plays)·투입 코인은 환불·초기화하지 않는다 (리셋으로 별 기준을 피하지 못하게).
// 집게 이동·하강 중(phase 가 ready 가 아닐 때), 결과 화면, 일시정지, 연습, 서버 결제 대기 중에는 무시한다
const canResetStage = () => active && !paused && !practice.on && !resultShown && phase === 'ready' && !dropPending && !!cur
function resetStage() {
  if (!canResetStage()) return false
  releaseJoy()
  heldKeys.clear()
  rotHeld.ccw = rotHeld.cw = false
  hideAcquireNow()
  stopCarrySounds()
  const totals = totalAcquired()
  const r = resetLayout(cur.layout, game.acquired, (rest) => {
    // 남은 배치를 전부 뽑는다고 쳤을 때 목표를 채울 수 있는가 (못 채우면 배치를 줄이지 않는다)
    const all = { ...totals }
    for (const L of rest) all[L.id] = (all[L.id] || 0) + 1
    return isQuestDone(cur.quest, all, { bestGrab: Math.max(game.bestGrab, rest.length) })
  })
  layoutOverride = r.layout
  claw.reset(CLAW_HOME.x, CLAW_HOME.z)
  spawnProducts()
  game.grab = 0
  game.lastHeld = 0
  rhythmSteps = 0
  rhythmRunning = false
  fxSteps = 0
  fxRunning = false
  timeLeft = TIME_LIMIT
  timerOn = false
  setPhase('settle')
  showToast(t('stageResetDone'), 1.4)
  return true
}
el.fingers.addEventListener('click', toggleFingers)
el.reset.addEventListener('click', () => {
  if (!canResetStage()) return
  releaseJoy()
  hooks.onReset?.() // 확인 팝업은 app.js (확인하면 api.resetStage())
})

// ---------- 진행 ----------
const camRight = new THREE.Vector3()
const camForward = new THREE.Vector3()

// 조이스틱 방향은 현재 카메라 방향 기준: 위로 밀면 화면 안쪽, 오른쪽으로 밀면 화면 오른쪽
let moving = false // 이번 프레임에 조이스틱으로 집게가 움직였는가 (모터음용)
function moveHub(dt) {
  const input = currentMoveInput()
  moving = Math.hypot(input.x, input.y) >= JOY_DEADZONE
  if (!moving) return
  camRight.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw))
  camForward.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw))
  const mx = camRight.x * input.x - camForward.x * input.y
  const mz = camRight.z * input.x - camForward.z * input.y
  // 벌린 발 끝이 유리벽 안쪽에 남는 범위로 제한 (claw.js 의 MOVE_LIMIT)
  const p = clampToMoveLimit(claw.hub.x + mx * MOVE_SPEED * dt, claw.hub.z + mz * MOVE_SPEED * dt)
  claw.hub.x = p.x
  claw.hub.z = p.z
}

// ---------- 연습 게임 (튜토리얼 마지막 단계, src/tutorial.js) ----------
// 연습 중에는 코인·통계·퀘스트·도감·별·저장 진행·stageLeft/stagePlays 어느 것도 건드리지 않는다:
//  dropClaw(코인·판 수·onDrop 건너뜀) · onAcquire(개수·hooks 건너뜀) · endTry(onGrabEnd 건너뜀) · checkClear(클리어 판정 건너뜀) · 제한 시간 정지.
// 끝나면(기회 소진 또는 나가기) 배치를 처음 상태로 되돌린다 (startStage). 나가면 begin→startStage 가 상태를 새로 만든다
const practice = { on: false, left: 0, listener: null }
function practiceNotify() {
  practice.listener?.({ on: practice.on, left: practice.left })
}
function finishPractice() {
  practice.on = false
  practice.left = 0
  startStage() // 인형 배치·집게·카메라·상태 초기화 (코인 투입 바가 평소처럼 나타난다)
  practiceNotify()
  checkClear(true) // 유지된 개수만으로 이미 달성이면 begin 과 같이 바로 클리어
}

// 투입한 코인이 1판 가격 이상이어야 내릴 수 있다 (연습 중에는 남은 기회가 있으면 가능)
const canDrop = () => (practice.on ? practice.left > 0 : store.get().inserted >= cur.price)

// [1회][3회][5회]: 지갑에서 1판 가격×회수를 기계에 넣는다. 남은 판이 있으면 버튼이 숨겨져 있으므로 무시. 모자라면 코인 부족 시트(app.js)
function onInsert(plays = 1) {
  if (phase === 'result' || paused || !active || canDrop()) return
  if (hooks.canInsert && !hooks.canInsert()) return // 서버 모드: 연결이 안 된 상태면 안내만 하고 막는다
  const was = canDrop()
  const opt = INSERT_OPTIONS.find((o) => o.plays === plays) || INSERT_OPTIONS[0]
  // 코인이 모자라면(어느 버튼이든) 코인 부족 시트로 (광고 받기 유도)
  if (!isUnlimited() && store.get().coins < cur.price * opt.pay) return noCoinPopup()
  if (!insertCoin(cur.price * opt.pay, cur.price * opt.plays)) return
  sfx.coin()
  vibrate(15)
  focusGoal = 1 // 첫 코인을 넣으면 카메라가 살짝 다가간다
  if (!was && canDrop()) {
    timeLeft = TIME_LIMIT
    timerOn = false
  }
}

// "내리기" 버튼 또는 시간 초과로 호출된다. 이때 1판 값(보스 20·일반 10)을 투입 코인에서 낸다
let aimTarget = null // 조준 링이 가리키는 상품 (판정에는 쓰지 않음)
let dropPending = false // 서버 모드: 판 결제 응답을 기다리는 중 (중복 요청 방지)
async function dropClaw() {
  if (phase !== 'ready' || resultShown || paused || !active || !canDrop() || dropPending) return
  if (practice.on) {
    // 연습: 코인·판 수·통계·onDrop 없이 기회만 하나 줄인다
    practice.left--
    practiceNotify()
    startDrop()
    return
  }
  if (hooks.payDrop) {
    // 서버 모드: 판 결제는 서버가 한다. 실패하면 그 판은 시작하지 않는다 (안내·코인 부족 시트는 hooks.payDrop 안에서)
    dropPending = true
    let paid = null
    try {
      paid = await hooks.payDrop()
    } catch (e) {
      console.error(e)
    }
    dropPending = false
    if (!paid) {
      timeLeft = TIME_LIMIT // 실패해도 제한 시간이 매 프레임 재요청하지 않게 처음부터 다시 센다 (첫 이동부터)
      timerOn = false
      return
    }
    payPlay(cur.price) // 투입 코인 표시를 줄인다 (서버 결제는 끝남)
    hooks.afterPay?.(paid)
    game.plays++
    hooks.onDrop?.(game.plays)
    if (phase !== 'ready' || resultShown || !active) return // 기다리는 사이 화면이 바뀌었으면 동작은 시작하지 않는다
  } else {
    if (!payPlay(cur.price)) return
    game.plays++
    hooks.onDrop?.(game.plays) // 퀘스트: 집게 내리기 횟수
  }
  startDrop()
}
function startDrop() {
  game.grab = 0
  claw.holdYaw() // 하강 직전 각도를 그대로 유지한 채 하강·닫기 (회전 잠금)
  rotHeld.ccw = rotHeld.cw = false
  seq.start()
  setPhase('grab')
  startCamReturn() // [내리기]: 기본 시점으로 부드럽게 복귀(0.7초). 복귀 뒤에는 바로 자유 조작
  sfx.motor(false)
  sfx.descend(true)
}

// 집게 동작 소리 켜기/끄기 정리
function stopCarrySounds() {
  sfx.descend(false)
  sfx.rise(false)
  sfx.motor(false)
}
// 동작 단계가 바뀔 때의 효과음: 하강 → 닫힘 → 상승 → 운반(모터)
function onSeqPhase(p) {
  if (p === 'close') {
    sfx.descend(false)
    sfx.close()
  } else if (p === 'ascend') sfx.rise(true)
  else if (p === 'carry') sfx.rise(false)
}

// 참고용: 집게 높이 근처, 집게 바로 아래에 매달린 상품 수
function countHeld() {
  const hub = claw.hubBody.translation()
  return products.filter(({ body }) => {
    const t = body.translation()
    return t.y > claw.getHubTop() - 2.5 && Math.hypot(t.x - hub.x, t.z - hub.z) < HELD_RADIUS
  }).length
}
seq.onAscended = () => {
  game.lastHeld = countHeld()
}
// 잡힘 연출: 닫다가 멈칫하는 순간 집게가 바르르 떨고 짧은 진동
seq.onStutter = () => {
  clawVisual.shake(0.22)
  vibrate(25)
}

// 한 판(뽑기 1회)이 끝났을 때: 성공 / 실패 / 다음 판 (집게는 출구 위에 머문 채로 다음 판 시작)
function endTry() {
  if (practice.on) {
    stopCarrySounds()
    timeLeft = TIME_LIMIT
    timerOn = false
    // 기회를 다 썼으면 잠깐 결과를 보여 준 뒤 배치를 초기화하고 실전으로 (updateSequence 'practiceEnd')
    setPhase(practice.left > 0 ? 'ready' : 'practiceEnd')
    return
  }
  hooks.onGrabEnd?.(game.grab) // 퀘스트: 집게 한 번에 넣은 개수
  stopCarrySounds()
  if (!checkClear(true)) {
    timeLeft = TIME_LIMIT
    timerOn = false
    setPhase('ready')
    autoNoCoin(900) // 판이 끝났는데 남은 판도 코인도 없으면 바로 코인 부족 팝업 (광고 보고 받기 · 상점)
  }
}

// 코인 부족 팝업 자동 띄우기: 투입된 판도 없고 지갑도 1판 값보다 적을 때 (연습·테스트 무제한·결과 화면·첫 입장 가이드 중에는 안 띄움).
// 지연 동안 상태가 바뀌면(결과 팝업·일시정지·코인 획득) 취소. 닫은 뒤에도 [코인 넣기]를 누르면 평소처럼 다시 열린다
function autoNoCoin(delayMs) {
  setTimeout(() => {
    if (!active || paused || resultShown || practice.on || phase !== 'ready' || !cur || isUnlimited()) return
    if (!store.get().tutorialDone) return
    const s = store.get()
    if (s.inserted >= cur.price || s.coins >= cur.price) return
    noCoinPopup()
  }, delayMs)
}

function updateSequence(dt) {
  phaseT += dt
  switch (phase) {
    case 'settle':
      if (phaseT >= SETTLE_TIME) {
        setPhase('ready')
        autoNoCoin(700) // 코인 없이 들어왔으면 바로 안내
      }
      break
    case 'ready':
      if (canDrop()) {
        // 코인을 넣은 뒤에만 조작되고, 시간은 첫 이동부터 간다
        moveHub(dt)
        rotateInput(dt)
        if (moving) timerOn = true
      } else moving = false
      if (canDrop() && timerOn && !practice.on) {
        timeLeft -= dt
        if (timeLeft <= 0) {
          timeLeft = 0
          dropClaw()
        }
      }
      break
    case 'practiceEnd':
      if (phaseT >= 1.8) finishPractice()
      break
    case 'grab': {
      const before = seq.phase
      const r = seq.update(dt)
      if (seq.phase !== before) onSeqPhase(seq.phase)
      if (r === 'done') endTry()
      break
    }
  }
}

// ---------- 리듬 진동 바닥 (브라질 기믹, src/rhythm.js) ----------
// 박자는 물리 스텝 수로 센다(프레임 시간 아님): 코인을 넣어 조작 가능한 대기 중이거나 집게 동작 중일 때만 흐르고, 정착·결과·코인 없는 대기에는 멈춘다 → 같은 조작 = 같은 결과
let rhythmSteps = 0
let rhythmRunning = false
const CARRY_PHASES = ['close', 'hold', 'ascend', 'carry']
// 집게에 물려 올라가는 중인 인형은 박자에서 제외 (집게 바로 아래 HELD_RADIUS 안, 바닥에서 떠 있음)
function isHeldByClaw(p, t) {
  if (phase !== 'grab' || !CARRY_PHASES.includes(seq.phase) || t.y < 0.4) return false
  const hub = claw.hubBody.translation()
  return Math.hypot(t.x - hub.x, t.z - hub.z) < HELD_RADIUS
}
// 2026-11-17 사용자 지시: "우주선 안들어간다고, 빨아들이는 모션+실제 효과가 잘 나오게 해" — 실기기 재현 결과,
// 출구 반경 안으로 흡입된 인형이 달의 "저중력 부양(floatFx)" 같은 행성 환경 기믹에 의해 계속 위아래로
// 다시 튕겨 올라와(바닥에 닿기 직전까지 떨어졌다가 float 가 그 인형을 다시 들어올림) 구멍을 영영 통과하지
// 못하고 출구 중심에서 무한히 맴도는 버그를 발견했다(teleport 로 출구 정중앙에 놓고 지켜보니 y 가 0.42~
// -0.01 사이를 계속 왕복, x·z 는 정확히 고정 — applyExitSuction 은 제대로 당기고 있었는데 applyFloat 가
// 매 스텝 그걸 도로 밀어올리고 있었다). 출구 흡입 반경 안의 인형은 환경 기믹(부양·소용돌이) 대상에서 빼서
// 일단 흡입이 시작되면 끝까지 떨어지게 한다.
function isHeldOrNearExit(p, t) {
  if (isHeldByClaw(p, t)) return true
  const dx = EXIT_POS.x - t.x, dz = EXIT_POS.z - t.z
  return Math.hypot(dx, dz) < EXIT_SUCTION_DEFAULTS.radius
}
function stepRhythm() {
  const r = cur?.rhythm
  rhythmRunning = !!r && (phase === 'grab' || (phase === 'ready' && canDrop()))
  if (!rhythmRunning) return
  rhythmSteps++
  if (isBeatStep(r, rhythmSteps)) applyBeat(products, r, isHeldByClaw)
}

// ---------- 스테이지 기믹 틀 fx (신규 나라 공통, src/fx.js): 호주 깡충 패드 등 ----------
// 브라질 리듬 바닥과 같은 조건(코인을 넣어 조작 가능한 대기 중 또는 집게 동작 중)에서만 박자가 흐르고, 멈췄다 다시 흐를 때(스테이지 진입·코인 재투입)마다 0 부터 센다
let fxSteps = 0
let fxRunning = false
function stepFx() {
  const fx = cur?.fx
  const running = hasFx(fx) && (phase === 'grab' || (phase === 'ready' && canDrop()))
  if (running && !fxRunning) fxSteps = 0 // 멈춰 있다 다시 흐르는 순간: 박자 카운터 리셋
  fxRunning = running
  if (!running) return
  fxSteps++
  const wind = fx.type === 'wind'
  if (isFxWarnStep(fx, fxSteps)) (wind ? sfx.fxWindWarn : sfx.fxWarn)()
  if (isFxStep(fx, fxSteps)) {
    if (wind) sfx.fxGust()
    else if (applyFx(products, fx, isHeldByClaw)) sfx.fxHop()
  }
  if (wind) pushHubByWind(fx)
}
// 산들바람(wind): 집게 허브의 '이동'(조작 대기)·'하강' 단계에만 풍속을 더한다. 쥐기·상승·운반·복귀 중엔 0 (잡은 인형 보호). 상자 이동 범위 클램프는 그대로
function pushHubByWind(fx) {
  const hubPhase = phase === 'ready' ? 'move' : phase === 'grab' && seq.phase === 'descend' ? 'descend' : null
  const d = windStepDelta(fx, fxSteps, hubPhase)
  if (!d.dx && !d.dz) return
  const p = clampToMoveLimit(claw.hub.x + d.dx, claw.hub.z + d.dz)
  claw.hub.x = p.x
  claw.hub.z = p.z
}

// ---------- 우주 스테이지 전용 신규 기믹(src/spaceFx.js): 달 부양·화성 매몰·토성 낙하 조각 ----------
// fx(위)와 같은 조건(코인을 넣어 조작 가능~집게 동작 중)에서만 흐르고, 멈췄다 다시 흐를 때 0부터 센다.
// 스테이지에 floatFx/buryFx/debrisFx 중 하나만 있거나 아예 없을 수 있다(기존 나라는 전부 없음 → 완전히 안전).
let spaceSteps = 0
let spaceRunning = false
let burialEventNo = 0
let debrisSpawnNo = 0
let debrisChunks = []
function stepSpaceFx() {
  const floatFx = cur?.floatFx
  const buryFx = cur?.buryFx
  const debrisFx = cur?.debrisFx
  const stormFx = cur?.stormFx
  const gravityCycle = isGravityCycleActive(cur?.gravity) // 우주맵 전체 공통: 행성별 기믹 유무와 상관없이 중력 자체가 있으면 항상 켬
  const active = floatFx || buryFx || debrisFx || stormFx || gravityCycle
  const running = !!active && (phase === 'grab' || (phase === 'ready' && canDrop()))
  if (running && !spaceRunning) { // 멈춰 있다 다시 흐르는 순간: 카운터·조각 목록 리셋
    spaceSteps = 0
    burialEventNo = 0
    debrisSpawnNo = 0
    debrisChunks = []
  }
  spaceRunning = running
  if (!running) {
    if (gravityCycle) world.gravity.y = cur.gravity // 쉬는 동안은 그 행성 평소 중력으로 고정(주기 중간에 멈춰도 다음에 이상하게 안 남게)
    return
  }
  spaceSteps++
  const tSec = spaceSteps * STEP

  if (gravityCycle) world.gravity.y = cur.gravity * gravityCycleFactor(tSec)

  if (floatFx) applyFloat(products, floatFx, tSec, isHeldOrNearExit)

  if (isBurialFx(buryFx)) {
    if (isBurialEventStep(buryFx, spaceSteps)) {
      applyBurialEvent(products, buryFx, burialEventNo, isHeldByClaw)
      burialEventNo++
    }
    stepBurialTimers(products, buryFx, STEP)
    if (phase === 'grab' && ['descend', 'close'].includes(seq.phase)) {
      pokeBuried(products, buryFx, claw.hubBody.translation())
    }
  }

  if (isDebrisFx(debrisFx)) {
    if (isDebrisSpawnStep(debrisFx, spaceSteps) && canSpawnDebris(debrisChunks, debrisFx)) {
      debrisChunks.push(spawnDebrisChunk(debrisFx, debrisSpawnNo))
      debrisSpawnNo++
    }
    debrisChunks = stepDebris(debrisChunks, debrisFx, products, STEP)
  }

  if (isStormFx(stormFx)) applyStorm(products, stormFx, tSec, STEP, isHeldOrNearExit)
}

// 출구 통과 즉시 획득 확정 + 바닥 아래로 떨어진 상품 정리 + 상자 밖으로 나간 상품 되돌리기
// 획득: 상품 중심이 ACQUIRE_Y 아래 + 출구 범위 안 (출구 통로는 사방이 막혀 있어 되돌아 나올 수 없다)
function checkProducts() {
  for (const p of products) {
    if (p.acquired) continue
    const t = p.body.translation()
    if (t.y < ACQUIRE_Y && inExit(t)) {
      p.acquired = true
      onAcquire(p)
    } else if (isOutside(t)) returnProductHome(p) // 안전장치
  }
  const gone = products.filter((p) => p.body.translation().y < GONE_Y)
  if (!gone.length) return
  for (const p of gone) removeProduct(world, scene, p)
  products = products.filter((p) => !gone.includes(p))
}

// ---------- HUD ----------
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text
}

// HUD 퀘스트 칩: 종류마다 [아이콘 + 얻은/필요], 달성하면 체크 배지. 글자는 숫자뿐이라 잘리지 않는다 (아이콘 설명은 시작 팝업에 있음)
let questChipNodes = []
function buildQuestPips() {
  const q = cur.quest
  const rows = questChipRows(q, totalAcquired(), qExtra(), lang())
  el.questChips.replaceChildren()
  questChipNodes = rows.map((r) => {
    const chip = document.createElement('span')
    chip.className = 'qchip'
    const num = document.createElement('b')
    num.className = 'num'
    if (r.icon === 'any') {
      // 아무 인형이나 뽑는 퀘스트: 서로 다른 인형 몇 종을 겹쳐 보여 준다 (한 종류만 보이면 그 인형을 뽑으라는 뜻으로 오해함)
      const stack = document.createElement('span')
      stack.className = 'any-stack'
      for (const id of anyIconIds(cur)) {
        const im = document.createElement('img')
        im.alt = ''
        im.src = thumbs[id]
        stack.append(im)
      }
      chip.append(stack, num)
    } else {
      const img = document.createElement('img')
      img.alt = ''
      img.src = thumbs[r.icon]
      chip.append(img, num)
    }
    if (r.label) {
      const lab = document.createElement('small')
      lab.textContent = r.label
      chip.append(lab)
    }
    el.questChips.append(chip)
    return { chip, num }
  })
  updateQuestChips()
}
function updateQuestChips() {
  const rows = questChipRows(cur.quest, totalAcquired(), qExtra(), lang())
  rows.forEach((r, i) => {
    const n = questChipNodes[i]
    if (!n) return
    setText(n.num, `${r.have}/${r.count}`)
    n.chip.classList.toggle('done', r.have >= r.count)
  })
}

function updateHud(dt) {
  const q = cur.quest
  const prog = questProgress(q, totalAcquired(), qExtra())
  setText(el.stage, cur.displayId)
  setText(el.country, cur.country[lang()] || cur.country.ko)
  setText(el.coins, isUnlimited() ? String(TEST_COINS_SHOWN) : String(store.get().coins))
  setText(el.questCount, `${prog}/${q.count}`)
  el.questCount.classList.toggle('done', prog >= q.count)
  updateQuestChips()
  // 투입 코인 · 남은 판 수 (보스는 20코인이라 10/20 처럼 모자란 만큼도 보여 준다)
  const ins = store.get().inserted
  const can = canDrop() // 연습 중에는 남은 연습 기회가 크레딧 역할
  setText(el.insAmount, String(ins))
  setText(el.tries, String(practice.on ? practice.left : Math.floor(ins / cur.price)))
  setText(el.timer, phase === 'ready' && can && !practice.on ? String(Math.ceil(timeLeft)) : '-') // 연습 중에는 제한 시간 없음
  el.timerChip.classList.toggle('warn', phase === 'ready' && can && !practice.on && timeLeft <= 5)
  setText(el.insLabel, t('insLabel'))
  el.insBar.classList.toggle('gone', can || practice.on) // 연습 중에는 항상 숨김. 남은 판이 있으면 숨겨 화면을 가리지 않는다
  for (const b of el.insOpts) {
    const opt = INSERT_OPTIONS.find((o) => o.plays === Number(b.dataset.n)) || INSERT_OPTIONS[0]
    const cost = opt.pay * cur.price
    b.classList.toggle('off', !isUnlimited() && store.get().coins < cost)
    if (!b.firstChild || !b.firstChild.className) {
      b.innerHTML = '<span class="io-main"></span><span class="io-sub"></span><span class="io-bonus"></span>'
    }
    setText(b.children[0], t('insPlays', { n: opt.plays }))
    setText(b.children[1], t('insCost', { c: cost }))
    setText(b.children[2], opt.bonus ? `+${opt.bonus} 무료` : '')
    b.children[2].hidden = !opt.bonus
  }
  setText(el.exitLabel, t('leave'))
  setText(el.resetLabel, t('stageReset'))
  el.reset.classList.toggle('disabled', !canResetStage())
  const choose = canChooseFingers(store.get()) // 전설 보유자만 발 개수 버튼이 보인다
  el.fingers.hidden = !choose
  if (choose) {
    const nf = fingersOf(store.get())
    el.fing3.classList.toggle('on', nf === 3)
    el.fing4.classList.toggle('on', nf === 4)
    el.fingers.setAttribute('aria-label', t('ariaFingers', { n: nf }))
    el.fingers.classList.toggle('disabled', !canToggleFingers())
  }
  dropBtn.classList.toggle('disabled', phase !== 'ready' || !can || dropPending)
  joyEl.classList.toggle('locked', !can) // 코인을 넣기 전엔 조이스틱도 잠김
  for (const b of Object.values(rotBtns)) b.classList.toggle('disabled', phase !== 'ready' || !can) // 회전 버튼도 같은 조건

  if (toastTimer > 0) {
    toastTimer -= dt
    if (toastTimer <= 0) el.toast.classList.remove('show')
  }
  if (acq.timer > 0) {
    acq.timer -= dt
    if (acq.timer <= 0) closeAcquire()
  }
  if (acq.gap > 0) {
    acq.gap -= dt
    if (acq.gap <= 0 && acq.queue.length) renderAcquire(acq.queue.shift())
  }
}

// ---------- 입력 연결 ----------
// 길게 누르기·우클릭으로 뜨는 메뉴가 게임 조작을 방해하지 않게 막는다
window.addEventListener('contextmenu', (e) => e.preventDefault())
// iOS Safari: 두 손가락 핀치 확대·제스처를 막는다 (일부 버전은 touch-action 만으로 부족)
// 캡처 단계 + passive:false 로 걸어 어떤 요소 위에서 시작한 제스처도 막는다
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false, capture: true })
// 페이지 줌 방지: 손가락 2개 이상 touchstart/touchmove 는 브라우저 기본 동작(핀치 줌)을 막는다.
// 게임 안 카메라 핀치는 pointer 이벤트로 따로 처리하므로 영향 없음 (touch 의 preventDefault 는 pointer 이벤트를 막지 않는다)
for (const ev of ['touchstart', 'touchmove']) {
  document.addEventListener(
    ev,
    (e) => {
      if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault()
    },
    { passive: false },
  )
}
// 더블탭 확대 방지: 300ms 안의 두 번째 탭은 기본 동작 취소
let lastTouchEnd = 0
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now()
    if (now - lastTouchEnd < 300) e.preventDefault()
    lastTouchEnd = now
  },
  { passive: false },
)
document.addEventListener('dblclick', (e) => e.preventDefault())
// 이미 확대된 경우 복구: viewport 를 잠깐 바꿨다 되돌린다 (iOS 버전에 따라 완벽하지 않을 수 있음)
const vpMeta = document.querySelector('meta[name="viewport"]')
const vpContent = vpMeta ? vpMeta.content : ''
let vpResetting = false
function resetPageZoom() {
  if (!vpMeta || vpResetting) return
  vpResetting = true
  vpMeta.content = 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
  setTimeout(() => {
    vpMeta.content = vpContent
    vpResetting = false
  }, 120)
}
// iOS Safari 는 user-scalable=no 를 무시하므로(iOS 10+) 확대가 한 번 걸리면 resize 말고도 scroll(확대한 채 이동)·손가락을 뗄 때·창 크기 변화로도 확인해 되돌린다.
// 되돌리기가 한 번에 안 먹는 iOS 버전이 있어 확대가 남아 있으면 150ms 뒤 다시 시도한다(최대 5회)
let zoomFixTries = 0
function checkPageZoom() {
  const vv = window.visualViewport
  if (!vv || vv.scale <= 1.01) {
    zoomFixTries = 0
    return
  }
  window.scrollTo(0, 0)
  resetPageZoom()
  if (zoomFixTries++ < 5) setTimeout(checkPageZoom, 150 + 120)
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', checkPageZoom)
  window.visualViewport.addEventListener('scroll', checkPageZoom)
}
window.addEventListener('orientationchange', () => setTimeout(checkPageZoom, 300))
document.addEventListener('touchend', () => setTimeout(checkPageZoom, 0), { passive: true })
// 내리기: 누르는 순간 바로 반응 (click 은 손을 뗄 때라 늦다)
dropBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  dropBtn.classList.add('pressed')
  dropClaw()
})
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) dropBtn.addEventListener(ev, () => dropBtn.classList.remove('pressed'))
el.insert.addEventListener('click', (e) => {
  const b = e.target.closest('.ins-opt')
  if (b) onInsert(Number(b.dataset.n))
})
el.nextBtn.addEventListener('click', () => hooks.onNext?.())
el.toMap.addEventListener('click', () => hooks.onExit?.())
el.exit.addEventListener('click', () => {
  releaseJoy()
  hooks.onPause?.()
})
// 목표 카드(퀘스트바)를 누르면 "어떤 인형을 몇 개 뽑는지" 자세히 보여주는 팝업 (2026-11-16 신규)
el.questCard.addEventListener('click', () => {
  hooks.onQuestInfo?.({
    rows: questGoalRows(cur.quest, totalAcquired()),
    have: questProgress(cur.quest, totalAcquired(), qExtra()),
    count: cur.quest.count,
    text: questText(cur.quest, lang()),
    anyIcons: anyIconIds(cur),
  })
})
window.addEventListener('keydown', (e) => {
  if (!active || paused) return
  if (KEY_DIR[e.code]) {
    heldKeys.add(e.code)
    e.preventDefault()
  }
  if (e.code === 'KeyQ' || e.code === 'KeyE') heldKeys.add(e.code) // 집게 회전 (Q 반시계 / E 시계). 이동 입력(KEY_DIR)에는 없다
  if (e.code === 'Space') {
    e.preventDefault()
    dropClaw()
  }
  if (e.code === 'KeyC') onInsert()
})
window.addEventListener('keyup', (e) => {
  heldKeys.delete(e.code)
})
window.addEventListener('blur', () => heldKeys.clear())

// ---------- 개발 전용 주소 옵션 (개발 서버에서만, 첫 begin 때 한 번) ----------
let devDone = false
function devInit() {
  if (!false || devDone) return
  devDone = true
  // 확인·스크린샷용 주소 옵션 (개발 빌드에서만): ?cam=side|top, ?autodrop=초
  const devParams = new URLSearchParams(location.search)
  if (CAM_PRESET[devParams.get('cam')]) {
    setCamPreset(devParams.get('cam'))
    Object.assign(cam, camGoal)
  }
  // ?result=clear: 준비되면 결과 팝업을 바로 띄운다 / ?acquire=상품id: 획득 카드를 바로 띄운다 / ?insert=N: [코인 넣기] N번 (헤드리스 스크린샷용)
  const forced = devParams.get('result')
  const forcedAcq = devParams.get('acquire')
  if (forced || forcedAcq || devParams.has('insert')) {
    const timer = setInterval(() => {
      if (phase !== 'ready') return
      clearInterval(timer)
      if (devParams.has('insert')) window.__dev.insert(Number(devParams.get('insert')) || 1)
      if (forcedAcq && PRODUCT_TYPES[forcedAcq]) {
        onAcquire({ typeId: forcedAcq }) // 개수 +1 · 카드 · LED · 진동
      }
      if (forced) window.__dev.showResult(true, { mongle: 2, rabbit: 1 }, 3)
    }, 50)
  }
  // ?swing: 준비 단계에서 조이스틱을 흔들림 주기(1.3초)에 맞춰 좌우로 밀어 집게를 흔든다 (스크린샷용)
  if (devParams.has('swing')) {
    let moved = false // 출구 위(흔들림 상한 절반)를 피해 처음 한 번 가운데로 옮겨 놓고 흔든다
    devSwing = () => {
      if (phase !== 'ready') return { x: 0, y: 0 }
      if (!moved) {
        moved = true
        claw.reset(0, 0.3)
      }
      return { x: Math.floor(phaseT / 0.65) % 2 === 0 ? -1 : 1, y: 0 }
    }
  }
  if (devParams.has('closeup')) {
    devCloseup = true
    camGoal.zoom = Number(devParams.get('closeup')) || 0.2
    camGoal.pitch = 0.08
    Object.assign(cam, camGoal)
  }
  if (devParams.has('autodrop')) {
    const wait = Number(devParams.get('autodrop')) || 0
    const timer = setInterval(() => {
      if (phase === 'ready' && phaseT >= wait) {
        clearInterval(timer)
        dropClaw()
      }
    }, 50)
  }
}

// ---------- 메인 루프 (플레이 화면이 켜져 있을 때만 돈다) ----------
let acc = 0
let last = performance.now()

// 한 프레임에 쌓는 시간 상한 = 물리 최대 3스텝(1/60 x 3). 프레임이 늦을 때 스텝을 몰아 돌려 더 느려지는 악순환을 막는다.
// 스텝 크기(STEP)는 그대로라 결과는 같고, 20fps 아래에서는 게임 시간이 실제보다 느리게 흐른다
const MAX_FRAME_DT = 0.05

// 비공개 테스트 빌드 전용 FPS 오버레이 (출시 빌드에서는 IS_TESTING=false 라 이 블록이 번들에서 빠진다)
let perfHud = null
let stepsThisFrame = 0
let stepsMax = 0
if (IS_TESTING) {
  perfHud = createPerfOverlay(() => {
    const pi = view.perfInfo()
    return {
      quality: pi.quality, manual: pi.manual, level: pi.level, bloom: pi.bloom, pixelRatio: pi.pixelRatio,
      w: canvas.width, h: canvas.height, maxSteps: stepsMax,
      calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      resetSteps: () => (stepsMax = 0),
    }
  })
}

// 한 프레임 오류가 나도 루프가 멈추지 않게: 다음 프레임 예약을 먼저 하고 본문은 try/catch (errorGuard.createFrameRunner, 연속 오류 로그는 제한)
const runFrame = createFrameRunner({
  schedule: () => (rafId = requestAnimationFrame(frame)),
  body: (now) => frameBody(now),
  onError: (now) => (last = now), // 다음 프레임 dt 가 폭주하지 않게
})
function frame(now) {
  rafId = 0
  if (!active) return
  runFrame(now)
}

let activeSoftGrabDoll = null

function frameBody(now) {
  const ms = now - last // 실제 프레임 간격 (측정용)
  const dt = Math.min(ms / 1000, MAX_FRAME_DT)
  last = now
  stepsThisFrame = 0
  if (joyGuard.watchdog(performance.now())) releaseJoy() // 와치독: 조이스틱이 눌렸다는데 실제 터치가 없으면 자동 해제 (QA-024)
  if (!paused) {
    checkTier(ms)
    acc += dt
    while (acc >= STEP) {
      stepsThisFrame++
      updateSequence(STEP)
      claw.step()
      stepRhythm()
      stepFx()
      stepSpaceFx()
      if (cur?.gravity != null) applyExitSuction(products, EXIT_POS, isHeldByClaw) // 우주 스테이지 전체: 출구 근처에서 모서리에 걸리지 않게 당김(세기는 spaceFx.js EXIT_SUCTION_DEFAULTS)
      stepWorld(world)
      checkProducts()
      checkClear() // 대기 중 목표 달성 상태가 남아 있으면 안전망으로 매 스텝 확인 (resultShown 으로 1회만)
      acc -= STEP
    }
  }

  // 집게 이동 모터음: 조이스틱으로 움직이는 동안, 그리고 인형을 옮기는 동안만
  sfx.motor(!paused && ((phase === 'ready' && moving) || (phase === 'grab' && seq.phase === 'carry')))

  // 전체 인형 솜털 물리 단일 타겟 추적 (집게에 잡힌 인형에 국소 솜털 물리 자동 적용)
  const GRIP_PHASES = ['close', 'hold', 'ascend', 'carry']
  if (phase === 'grab' && GRIP_PHASES.includes(seq.phase)) {
    if (!activeSoftGrabDoll) {
      // 닫기 시작 시점에 집게 허브 바로 아래에 있는 가장 가까운 인형을 단일 타겟으로 확정
      const clawHub = claw.hubBody.translation()
      let minDist = Infinity
      for (const p of products) {
        const t = p.body.translation()
        const d = Math.hypot(t.x - clawHub.x, t.z - clawHub.z)
        if (d < 0.45 && d < minDist && !p.buried) { // 매몰된 인형(화성)은 집게가 바로 잡지 못한다
          minDist = d
          activeSoftGrabDoll = p
        }
      }
    }
  } else {
    activeSoftGrabDoll = null
  }

  const clawHub = claw.hubBody.translation()
  for (const p of products) {
    const t = p.body.translation()
    p.held = isHeldByClaw(p, t) // 키링이 바닥 제한 없이 아래로 늘어지도록 (keyringSim)
    if (p === activeSoftGrabDoll) {
      p.pinchTarget = true
      p.isGripLocked = ['hold', 'ascend', 'carry'].includes(seq.phase)
      if (seq.phase === 'close') {
        p.pinchGoal = Math.min(1.0, seq.t / 0.45)
      } else if (seq.phase === 'hold' || seq.phase === 'ascend' || seq.phase === 'carry') {
        p.pinchGoal = 1.0
      } else if (seq.phase === 'release') {
        p.pinchGoal = Math.max(0.0, 1.0 - seq.t / 0.25)
      } else {
        p.pinchGoal = 0.0
      }
    } else {
      p.pinchTarget = false
      p.isGripLocked = false
      p.pinchGoal = 0.0
    }
  }
  productVisual.update(products, dt, view.getQuality(), claw)
  waterPop.update(dt)
  if (boomhillGlbs) boomhillGlbs.sync(products, dt)
  aimTarget = aimRing.update(claw.hubBody.translation(), products, phase === 'ready' && !paused, dt, now / 1000)
  clawVisual.update()
  // 간판은 코인을 넣어 진행 중(조작 가능~하강·복귀)에는 반투명, 대기·결과에서는 불투명
  cabinet.setSignFade(phase === 'grab' || (phase === 'ready' && canDrop()))
  const bv = beatView(cur?.rhythm, rhythmSteps, rhythmRunning)
  cabinet.setRhythm(bv.pulse, bv.warn) // 리듬 바닥: 바닥 들썩임·가장자리 LED (렌더 전용)
  if (cur?.fx) {
    const fv = fxView(cur.fx, fxSteps, fxRunning)
    cabinet.setFx(fv.pulse, fv.warn) // 깡충 패드 등: 패드 예고 밝기·번쩍임 (렌더 전용)
    if (cur.fx.type === 'wind') {
      const wv = fxWindView(cur.fx, fxSteps, fxRunning)
      cabinet.setFxWind(wv) // 풍향 자루 (렌더 전용)
      windFx.mount(canvas.parentElement) // 화면 위 바람 줄기·나뭇잎 (렌더 전용, windFx.js)
      windFx.update(wv, now / 1000)
    } else windFx.hide()
  } else windFx.hide()
  // 2026-11-17: 이전엔 buryFx/debrisFx/stormFx 스테이지에서만 spaceFxVisual.update 를 불렀는데, 출구 흡입은
  // 우주 전체(달 포함) 공통이라 조건을 cur?.gravity 로 넓힌다(달 전용 floatFx 뿐인 스테이지도 포함).
  if (cur?.gravity != null) {
    const stormFx = cur?.stormFx
    const storm = isStormFx(stormFx) ? { active: spaceRunning, intensity: stormIntensity(stormFx, spaceSteps * STEP), center: stormFx.center ?? { x: 0, z: 0 }, radius: stormFx.radius ?? 1.8 } : null
    const exit = { pos: EXIT_POS, tSec: now / 1000, radius: EXIT_SUCTION_DEFAULTS.radius } // 출구 흡입 소용돌이는 코인 투입 여부와 무관하게 항상 돈다
    spaceFxVisual.update(products, debrisChunks, storm, exit)
  }
  cabinet.update(now / 1000)

  updateCamera(dt)
  updateHud(dt)
  view.render()
  updateStats()
  if (perfHud && perfHud.on) {
    if (stepsThisFrame > stepsMax) stepsMax = stepsThisFrame
    perfHud.push(ms, now)
  }
}

// ---------- app.js 가 쓰는 입구 ----------
export const api = {
  thumbs,
  bigThumbs,
  heroThumbs,
  avatarView: () => ({ renderer, environment: scene.environment }), // 캐릭터 그림 찍기(visual/avatarSnap.js)가 메인 렌더러를 빌려 쓴다
  // 스테이지를 정하고 처음 상태로 만든다 (입장은 무료, 투입 코인 0). hooks: onAcquire(id) → 처음이면 true · onDrop() · onGrabEnd(n) · onResult(info) → 정산 · onNext() · onExit() · onPause() · onNoCoin()
  begin(stage, h) {
    cur = stage
    world.gravity.y = cur.gravity ?? GRAVITY_Y // 스테이지별 중력(우주 등). 없으면 기본 지구 중력으로 되돌아간다
    hooks = h || {}
    practice.on = false // 새 스테이지는 항상 실전으로 시작 (연습은 튜토리얼이 startPractice 로 켠다)
    practice.left = 0
    spaceSteps = 0 // 우주 스테이지 전용 기믹(spaceFx.js) 카운터·조각 목록도 스테이지가 바뀌면 리셋
    spaceRunning = false
    burialEventNo = 0
    debrisSpawnNo = 0
    debrisChunks = []
    practiceNotify()
    ensureVisual(cur.layout)
    cabinet.setLabel(signLabel(cur))
    cabinet.setQuality(view.getQuality())
    cabinet.setTheme(cur.countryId)
    clawVisual.setTheme(cur.countryId) // 붐힐마을이면 집게 허브가 물풍선이 된다
    cabinet.setFxPads(cur.fx ? fxPadView(cur.fx) : null) // 바닥 패드 그림 (fx 없는 스테이지는 없앰)
    cabinet.setFxWind(null) // 풍향 자루 숨김 (wind 스테이지는 프레임마다 다시 켜진다)
    view.setCountry(cur.countryId) // 나라별 기계 주변 배경(하늘·원경·바닥)
    setMusicTheme(cur.countryId) // 나라별 배경음악 악기
    startStage()
    devInit()
    // 이미 뽑아 둔 개수만으로 목표를 채웠으면(앱이 결과 전에 꺼진 경우 등) 집게 없이 바로 클리어. 코인은 쓰지 않는다
    checkClear(true)
  },
  activate() {
    if (active) return
    active = true
    paused = false
    acc = 0
    last = performance.now()
    resize()
    updateCamera(0)
    if (cur) setMusicTheme(cur.countryId)
    setDuck(0.75) // 플레이 중에는 음악을 조금 낮춘다
    if (!rafId) rafId = requestAnimationFrame(frame)
  },
  deactivate() {
    active = false
    heldKeys.clear()
    releaseJoy()
    clearCamPointers()
    stopCarrySounds()
    setDuck(1)
    setMusicTheme('korea') // 나라 밖(세계지도·홈)은 기존 음색
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  },
  resetStage,
  canResetStage,
  setPaused(b) {
    paused = b
    if (b) {
      heldKeys.clear()
      releaseJoy()
      clearCamPointers()
      stopCarrySounds()
    }
    last = performance.now()
  },
  // 연습 게임: 코인 없이 chances 회. 인형 배치는 지금 것을 그대로 쓰고, 끝나면 초기화해 실전으로 (finishPractice)
  startPractice(chances = 3) {
    if (!cur || practice.on || resultShown) return false
    practice.on = true
    practice.left = chances
    focusGoal = 1 // 코인을 넣었을 때와 같이 카메라가 살짝 다가간다
    timeLeft = TIME_LIMIT
    timerOn = false
    practiceNotify()
    return true
  },
  isPractice: () => practice.on,
  // 연습 상태 변화 알림 ({ on, left }) — 튜토리얼 배지용
  onPractice(fn) {
    practice.listener = fn
  },
  setQuality,
  quality: () => view.getQuality(),
  qualityMode: () => (view.isAuto() ? 'auto' : view.getQuality()), // 설정 화면 표시용: 'auto' | 'high' | 'low'
  // 비공개 테스트 빌드 전용: FPS 오버레이 켜기/끄기 (출시 빌드에서는 항상 false)
  togglePerfHud: () => (perfHud ? perfHud.toggle() : false),
  resultOpen: () => !el.result.hidden,
  // 도감 상세의 3D 돌려 보기: 전용 렌더러의 캔버스를 돌려준다 (실패하면 null → 화면은 썸네일 그림으로 대신한다)
  getViewer() {
    if (!viewer) {
      try {
        viewer = createProductViewer()
      } catch (e) {
        console.error(e)
        viewer = false
      }
    }
    return viewer || null
  },
  // 2026-12-03: 도감 상세를 닫을 때 전용 렌더러를 반납한다. 게임 화면과 도감 뷰어가 WebGL 컨텍스트를
  // 동시에 들고 있으면(특히 저사양·SwiftShader) 스테이지 입장 때 컨텍스트가 끊겨 errorGuard 가 새로고침하고,
  // 새로 뜬 앱이 홈으로 돌아가는 것처럼 보였다. 다음에 열 때 getViewer 가 새로 만든다.
  releaseViewer() {
    if (viewer && viewer !== false) {
      try {
        viewer.dispose()
      } catch (e) {
        console.error(e)
      }
    }
    viewer = null
  },
}

// 흔들림 조절 패널: 개발 서버·테스트 빌드 전용이며 주소에 ?tune=1 이 있을 때만 켠다(평소엔 버튼이 안 보임). 출시 빌드에서는 이 조건이 거짓으로 굳어 패널 코드가 번들에서 빠진다.
// (플레이 화면에서만 보이게 하는 것은 style.css 의 body[data-screen] 규칙)
if ((false || 'production' === 'phonetest' || false) && new URLSearchParams(location.search).get('tune') === '1') import('./tunePanel.js?v=39').then((m) => m.mountTunePanel())
