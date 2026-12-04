// 인형뽑기 기계 캐비닛 — 보이는 모양만 (충돌 없음). 물리는 machine.js 에 그대로 있다.
// 아래 받침 캐비닛(배출구 통로·꺼내는 문·조작 패널) + 크롬 기둥 + 유리판 + 상단 테두리·간판 + LED
// 고정 부품은 재질별로 하나의 메시로 합쳐 그리기 호출을 줄인다.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BIN, CEILING_Y, WALL_OPACITY, PARTITION_HEIGHT } from '../config.js?v=38'
import { EXIT_INNER, EXIT_POS } from '../machine.js?v=38'
import { PALETTE, materials } from './palette.js?v=38'
import { buildCountryDecor, THEME, signStyle } from './cabinetDecor.js?v=38'
import { countryBackPanel } from './backdrops/panels.js?v=38'
import { signTexture, SIGN_TEX_W, SIGN_TEX_H, backPanelTexture, arcadePanelTexture, feltTexture, glassTexture } from './textures.js?v=38'

// 기계 치수 (보이는 모양 기준)
export const LAYOUT = {
  CAB: BIN + 0.35, // 받침 캐비닛·테두리의 바깥 반폭
  POST: BIN + 0.12, // 크롬 기둥 위치
  BASE_Y: -3.5, // 받침대 바닥(오락실 바닥 높이)
  CAB_Y: -3.3, // 캐비닛 몸체 아래 끝
  FRAME_Y: CEILING_Y + 0.38, // 상단 테두리 윗면
  SIGN_H: 1.15, // 간판 높이 (시야를 덜 가리도록 1.75 에서 낮춤)
  SIGN_D: 0.18, // 간판 상자 두께
}
LAYOUT.TOP_Y = LAYOUT.FRAME_Y + LAYOUT.SIGN_H + 0.02
// 카메라가 화면에 다 담아야 하는 범위
LAYOUT.BOUNDS = { minY: LAYOUT.BASE_Y, maxY: LAYOUT.TOP_Y, halfW: LAYOUT.CAB + 0.1, frontZ: LAYOUT.CAB + 0.75 }

const M = materials()

// 재질별로 모았다가 합친다
function makeBatch() {
  const parts = new Map()
  function add(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(g)
  }
  function build(group, { cast = false, receive = true } = {}) {
    for (const [mat, list] of parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat)
      mesh.castShadow = cast
      mesh.receiveShadow = receive
      group.add(mesh)
    }
  }
  return { add, build }
}

function roundRect(shape, x0, y0, x1, y1, r) {
  shape.moveTo(x0 + r, y0)
  shape.lineTo(x1 - r, y0)
  shape.quadraticCurveTo(x1, y0, x1, y0 + r)
  shape.lineTo(x1, y1 - r)
  shape.quadraticCurveTo(x1, y1, x1 - r, y1)
  shape.lineTo(x0 + r, y1)
  shape.quadraticCurveTo(x0, y1, x0, y1 - r)
  shape.lineTo(x0, y0 + r)
  shape.quadraticCurveTo(x0, y0, x0 + r, y0)
}

// 받침 캐비닛 한 층: 둥근 사각 기둥에 배출구 통로(출구 구멍)가 위아래로 뚫려 있다
function cabinetSlab(y0, y1, half, bevel = 0.06) {
  const shape = new THREE.Shape()
  roundRect(shape, -half + bevel, -half + bevel, half - bevel, half - bevel, 0.32)
  // 모양 좌표 (sx, sy) → 세계 (x = sx, z = -sy)
  const hole = new THREE.Path()
  const a = EXIT_INNER - bevel
  const b = BIN + bevel
  hole.moveTo(a, -a)
  hole.lineTo(a, -b)
  hole.lineTo(b, -b)
  hole.lineTo(b, -a)
  hole.lineTo(a, -a)
  shape.holes.push(hole)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: y1 - y0 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y0 + bevel, 0)
  return geo
}

// stageLabel: 간판 위쪽에 표시할 스테이지·나라 (예: '1-1 · 한국 KOREA')
export function buildCabinet(scene, { stageLabel } = {}) {
  const root = new THREE.Group()
  root.name = 'cabinet'
  const { CAB, POST, CAB_Y, FRAME_Y, SIGN_H } = LAYOUT
  // 본체·테두리 색은 나라별로 바꾸므로 공유 재질(M.body)을 복제해 기계 외관에만 쓴다 (상자 안 소품 색은 그대로)
  const CB = { body: M.body.clone(), bodyDeep: M.bodyDeep.clone() }
  const solid = makeBatch() // 그림자를 드리우는 부품 (받침 캐비닛)
  const deco = makeBatch() // 그림자를 드리우지 않는 부품 (상자 안으로 그림자가 지지 않게)

  // ---------- 받침 캐비닛 ----------
  solid.add(cabinetSlab(CAB_Y, -0.32, CAB), CB.body)
  solid.add(cabinetSlab(-0.32, 0, CAB + 0.04, 0.08), CB.bodyDeep) // 윗단 테두리(진한 분홍)
  solid.add(new RoundedBoxGeometry(CAB * 2 - 0.2, 0.24, CAB * 2 - 0.2, 2, 0.08), M.dark, { y: LAYOUT.BASE_Y + 0.12 }) // 받침대

  // 배출구 통로 안쪽 (어두운 구멍)
  const holeGeo = new THREE.BoxGeometry(BIN - EXIT_INNER - 0.01, -CAB_Y - 0.1, BIN - EXIT_INNER - 0.01)
  const hole = new THREE.Mesh(holeGeo, M.hole)
  hole.position.set(EXIT_POS.x, (CAB_Y + 0.1) / 2 - 0.001, EXIT_POS.z)
  root.add(hole)

  // 앞면: 꺼내는 문(배출구 아래) + 무늬 패널
  const front = CAB
  const doorX = EXIT_POS.x
  const EXIT_DOOR_W = BIN - EXIT_INNER + 0.4 // 꺼내는 문 폭 (출구 구멍보다 조금 넓게)
  const panelCX = (-CAB + 0.15 + (doorX - EXIT_DOOR_W / 2 - 0.15)) / 2 // 무늬 패널: 왼쪽 가장자리 ~ 문 사이
  const panelW = doorX - EXIT_DOOR_W / 2 - 0.15 - (-CAB + 0.15)
  solid.add(new RoundedBoxGeometry(EXIT_DOOR_W, 1.2, 0.08, 2, 0.04), M.cream, { x: doorX, y: -2.15, z: front })
  solid.add(new RoundedBoxGeometry(EXIT_DOOR_W - 0.3, 0.85, 0.06, 2, 0.03), M.dark, { x: doorX, y: -2.15, z: front + 0.025 })
  solid.add(new RoundedBoxGeometry(0.5, 0.07, 0.07, 2, 0.03), M.chrome, { x: doorX, y: -1.82, z: front + 0.1 })
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(EXIT_DOOR_W - 0.35, 0.8), M.acrylic)
  flap.position.set(doorX, -2.17, front + 0.065)
  flap.rotation.x = -0.08
  root.add(flap)

  const panelMat = new THREE.MeshStandardMaterial({ map: backPanelTexture(), roughness: 0.5 })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.2, 2.1), panelMat)
  panel.position.set(panelCX, -1.75, front + 0.012)
  panel.receiveShadow = true
  root.add(panel)
  solid.add(new RoundedBoxGeometry(panelW, 2.3, 0.04, 2, 0.02), M.cream, { x: panelCX, y: -1.75, z: front - 0.012 })

  // 조작 패널 (장식: 실제 조작은 화면 조이스틱)
  const cpY = -0.6
  const cpZ = CAB + 0.32
  const tilt = 0.14
  solid.add(new RoundedBoxGeometry(CAB * 2 - 0.1, 0.28, 0.7, 3, 0.1), M.cream, { y: cpY, z: cpZ, rx: tilt })
  const top = cpY + 0.14
  const CP = BIN * 0.65 // 조작 패널 장식 간격 (상자 크기에 비례)
  deco.add(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 20), M.dark, { x: -CP, y: top, z: cpZ })
  deco.add(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8), M.chrome, { x: -CP, y: top + 0.14, z: cpZ })
  deco.add(new THREE.SphereGeometry(0.11, 16, 12), CB.bodyDeep, { x: -CP, y: top + 0.3, z: cpZ })
  deco.add(new THREE.TorusGeometry(0.17, 0.025, 8, 24), M.chrome, { x: CP * 0.42, y: top + 0.02, z: cpZ, rx: Math.PI / 2 })
  deco.add(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 24), CB.bodyDeep, { x: CP * 0.42, y: top + 0.04, z: cpZ })
  deco.add(new RoundedBoxGeometry(0.32, 0.04, 0.42, 2, 0.015), M.chrome, { x: CP * 1.2, y: top, z: cpZ })
  deco.add(new THREE.BoxGeometry(0.04, 0.02, 0.24), M.dark, { x: CP * 1.2, y: top + 0.025, z: cpZ })

  // 붐힐마을 아케이드 조작부 (2026-12): 반짝이는 물풍선 손잡이 + 아쿠아·골드 원형 버튼. 다른 나라 테마에서는 숨긴다
  const arcadeCtl = new THREE.Group()
  arcadeCtl.name = 'arcadeControls'
  {
    const glossy = new THREE.MeshPhysicalMaterial({ color: 0x2f8bff, roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x123a92, emissiveIntensity: 0.35 })
    const aqua = new THREE.MeshStandardMaterial({ color: 0x35e0ff, roughness: 0.3, emissive: 0x35e0ff, emissiveIntensity: 0.7 })
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.35, emissive: 0x6a4a00, emissiveIntensity: 0.3 })
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), glossy)
    knob.position.set(-CP, top + 0.31, cpZ)
    knob.scale.set(1, 1.08, 1)
    arcadeCtl.add(knob)
    const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), gold)
    knot.position.set(-CP, top + 0.47, cpZ)
    arcadeCtl.add(knot)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 24), aqua)
    ring.position.set(CP * 0.42, top + 0.1, cpZ)
    ring.rotation.x = Math.PI / 2
    arcadeCtl.add(ring)
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 18), gold)
    btn.position.set(CP * 0.42, top + 0.11, cpZ)
    arcadeCtl.add(btn)
    for (let i = 0; i < 3; i++) {
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), i % 2 ? aqua : gold)
      b2.position.set(CP * 1.2 - 0.12 + i * 0.12, top + 0.035, cpZ + 0.02)
      arcadeCtl.add(b2)
    }
  }
  arcadeCtl.visible = false
  root.add(arcadeCtl)

  // ---------- 상자 안 ----------
  // 펠트 바닥 (출구 구멍 자리는 비운 L자 모양)
  const fs = new THREE.Shape()
  fs.moveTo(-BIN, -BIN)
  fs.lineTo(EXIT_INNER, -BIN)
  fs.lineTo(EXIT_INNER, -EXIT_INNER)
  fs.lineTo(BIN, -EXIT_INNER)
  fs.lineTo(BIN, BIN)
  fs.lineTo(-BIN, BIN)
  fs.lineTo(-BIN, -BIN)
  const feltGeo = new THREE.ShapeGeometry(fs)
  feltGeo.rotateX(-Math.PI / 2) // (sx, sy) → (x, z = -sy)
  // ShapeGeometry 의 uv 는 모양 좌표 그대로 → 0~1 로 맞춘다
  const uv = feltGeo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + BIN) / (BIN * 2), (uv.getY(i) + BIN) / (BIN * 2))
  const felt = new THREE.Mesh(feltGeo, new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.95, color: 0xffffff }))
  felt.position.y = 0.004
  felt.receiveShadow = true
  root.add(felt)
  // 리듬 진동 바닥(브라질) 연출: 바닥 가장자리 LED 띠. 박자 직전 0.3초에 점점 밝아지고(예고), 박자 순간 번쩍인다. 평소엔 숨김 (렌더 전용, 물리 영향 없음)
  const rhythmLedMat = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false })
  const rhythmLed = new THREE.Mesh(
    mergeGeometries([
      new THREE.BoxGeometry(BIN * 2 - 0.2, 0.02, 0.07).translate(0, 0.02, -BIN + 0.1), // 뒤
      new THREE.BoxGeometry(0.07, 0.02, BIN * 2 - 0.2).translate(-BIN + 0.1, 0.02, 0), // 왼쪽
      new THREE.BoxGeometry(EXIT_INNER + BIN - 0.2, 0.02, 0.07).translate((EXIT_INNER - BIN) / 2, 0.02, BIN - 0.1), // 앞 (출구 자리 앞까지)
      new THREE.BoxGeometry(0.07, 0.02, EXIT_INNER + BIN - 0.2).translate(BIN - 0.1, 0.02, (EXIT_INNER - BIN) / 2), // 오른쪽
    ]),
    rhythmLedMat,
  )
  rhythmLed.visible = false
  root.add(rhythmLed)

  // 뒷판 (한국 테마: 보름달·구름무늬·기와 지붕) + 그 뒤의 분홍 벽
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(BIN * 2, CEILING_Y),
    new THREE.MeshStandardMaterial({ map: countryBackPanel('korea'), roughness: 0.55 }),
  )
  back.position.set(0, CEILING_Y / 2, -BIN - 0.06)
  back.receiveShadow = true
  root.add(back)
  solid.add(new RoundedBoxGeometry(CAB * 2, CEILING_Y + 0.1, 0.22, 3, 0.08), CB.body, { y: CEILING_Y / 2, z: -BIN - 0.18 })

  // 출구 칸막이: 투명 아크릴 + 위 테두리 (충돌체와 같은 위치·크기)
  const PH = PARTITION_HEIGHT
  const pz = EXIT_POS.z - 0.05
  const px = EXIT_POS.x - 0.05
  const plen = BIN - EXIT_INNER + 0.1
  const acr = makeBatch()
  acr.add(new THREE.BoxGeometry(0.1, PH, plen), M.acrylic, { x: EXIT_INNER, y: PH / 2, z: pz })
  acr.add(new THREE.BoxGeometry(plen, PH, 0.1), M.acrylic, { x: px, y: PH / 2, z: EXIT_INNER })
  const acrGroup = new THREE.Group()
  acr.build(acrGroup, { receive: false })
  acrGroup.children[0].renderOrder = 2
  root.add(acrGroup)
  deco.add(new RoundedBoxGeometry(0.13, 0.06, plen + 0.02, 2, 0.025), CB.bodyDeep, { x: EXIT_INNER, y: PH + 0.01, z: pz })
  deco.add(new RoundedBoxGeometry(plen + 0.02, 0.06, 0.13, 2, 0.025), CB.bodyDeep, { x: px, y: PH + 0.01, z: EXIT_INNER })
  // 칸막이 위 LED 띠 (깜빡임)
  const exitLedMat = new THREE.MeshBasicMaterial({ color: PALETTE.ledYellow, toneMapped: false })
  const exitLed = new THREE.Mesh(
    mergeGeometries([
      new THREE.BoxGeometry(0.035, 0.03, plen).translate(EXIT_INNER, PH + 0.055, pz),
      new THREE.BoxGeometry(plen, 0.03, 0.035).translate(px, PH + 0.055, EXIT_INNER),
    ]),
    exitLedMat,
  )
  root.add(exitLed)

  // 획득 연출: 출구 구멍에서 빛이 퍼진다 (평소엔 보이지 않고 flash() 때만 잠깐: 빛 번짐 + 위로 솟는 빛기둥)
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 128
  {
    const g2 = glowCanvas.getContext('2d')
    const grad = g2.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.35, 'rgba(255,238,170,0.7)')
    grad.addColorStop(1, 'rgba(255,220,120,0)')
    g2.fillStyle = grad
    g2.fillRect(0, 0, 128, 128)
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas)
  glowTex.colorSpace = THREE.SRGBColorSpace
  const exitGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  exitGlow.position.set(EXIT_POS.x, PH + 0.5, EXIT_POS.z)
  exitGlow.renderOrder = 5
  exitGlow.visible = false
  root.add(exitGlow)
  const exitBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.8, 2.6, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  )
  exitBeam.position.set(EXIT_POS.x, PH + 1.3, EXIT_POS.z)
  exitBeam.renderOrder = 5
  exitBeam.visible = false
  root.add(exitBeam)

  // ---------- 크롬 기둥 · 상단 테두리 ----------
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      deco.add(new THREE.CylinderGeometry(0.085, 0.085, CEILING_Y + 0.05, 16), M.chrome, { x: sx * POST, y: CEILING_Y / 2, z: sz * POST })
    }
  }
  const fh = FRAME_Y - CEILING_Y
  const fy = CEILING_Y + fh / 2
  deco.add(new RoundedBoxGeometry(CAB * 2, fh, 0.3, 3, 0.1), CB.body, { y: fy, z: CAB - 0.15 })
  deco.add(new RoundedBoxGeometry(CAB * 2, fh, 0.3, 3, 0.1), CB.body, { y: fy, z: -CAB + 0.15 })
  deco.add(new RoundedBoxGeometry(0.3, fh, CAB * 2 - 0.1, 3, 0.1), CB.body, { x: CAB - 0.15, y: fy })
  deco.add(new RoundedBoxGeometry(0.3, fh, CAB * 2 - 0.1, 3, 0.1), CB.body, { x: -CAB + 0.15, y: fy })

  // 간판 (앞쪽 위에 세움). 위에서 내려다보는 시점에서도 상자 안이 보이도록 지붕은 유리로 둔다
  const signY = FRAME_Y + SIGN_H / 2
  const signZ = CAB - 0.2
  const SIGN_D = LAYOUT.SIGN_D
  const SIGN_W = SIGN_H * (SIGN_TEX_W / SIGN_TEX_H) // 간판 그림 비율 그대로
  // 간판 상자·그림판은 플레이 중 흐리게 하므로 공유 재질(CB.bodyDeep)을 복제한 전용 재질을 쓴다
  const signBoxMat = CB.bodyDeep.clone()
  const signBox = new THREE.Mesh(new RoundedBoxGeometry(CAB * 2 + 0.1, SIGN_H, SIGN_D, 4, 0.08), signBoxMat)
  signBox.position.set(0, signY, signZ)
  signBox.receiveShadow = true
  signBox.renderOrder = 4
  root.add(signBox)
  let curLabel = stageLabel
  let curSignStyle = signStyle('korea')
  let signTex = signTexture(stageLabel, curSignStyle)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN_W, SIGN_H),
    new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.35 }),
  )
  sign.position.set(0, signY, signZ + SIGN_D / 2 + 0.002)
  sign.renderOrder = 5
  root.add(sign)
  // 간판 흐림: 0(불투명) ~ 1(SIGN_FADED_OPACITY 까지 흐림). 목표값으로 SIGN_FADE_TIME 초에 걸쳐 따라간다
  const SIGN_FADED_OPACITY = 0.27
  const SIGN_FADE_TIME = 0.3
  let signFadeTarget = 0
  let signFadeCur = 0
  let signFadeT = null
  function applySignFade() {
    const op = 1 - signFadeCur * (1 - SIGN_FADED_OPACITY)
    const fading = op < 0.999
    for (const m of [signBoxMat, sign.material]) {
      if (m.transparent !== fading) {
        m.transparent = fading
        m.needsUpdate = true
      }
      m.opacity = op
      m.depthWrite = !fading
    }
  }

  // ---------- 유리판 ----------
  const glassMat = new THREE.MeshPhysicalMaterial({
    map: glassTexture(WALL_OPACITY),
    transparent: true,
    opacity: 0.35, // 2026-11-20: 유리판이 뿌옇다는 지적 — 켠 상태가 끈 상태보다 안쪽이 ~6% 밝아져(대비↓) 불투명해 보였다. 0.35배로 줄여 헤이즈를 ~60% 낮추고 가장자리 반사는 남긴다
    roughness: 0.2, // 0.05→0.2: 유리판에 비친 환경 하이라이트가 번쩍이지 않게
    metalness: 0,
    envMapIntensity: 0.3, // 0.5→0.3: 환경 반사로 유리가 하얗게 번지는 눈부심 완화
    specularIntensity: 0.35, // 키라이트가 유리에 맺히는 하이라이트를 줄인다(기본 1)
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const G = 0.02
  const gl = [
    new THREE.PlaneGeometry(BIN * 2, CEILING_Y).translate(0, CEILING_Y / 2, BIN + G), // 앞
    new THREE.PlaneGeometry(BIN * 2, CEILING_Y).rotateY(Math.PI / 2).translate(BIN + G, CEILING_Y / 2, 0), // 오른쪽
    new THREE.PlaneGeometry(BIN * 2, CEILING_Y).rotateY(-Math.PI / 2).translate(-BIN - G, CEILING_Y / 2, 0), // 왼쪽
    new THREE.PlaneGeometry(BIN * 2, BIN * 2).rotateX(-Math.PI / 2).translate(0, CEILING_Y + G, 0), // 지붕
  ]
  const glass = new THREE.Mesh(mergeGeometries(gl), glassMat)
  glass.renderOrder = 3
  root.add(glass)

  // ---------- LED 전구 (간판 테두리 + 앞 기둥) — 인스턴싱으로 한 번에 그린다 ----------
  const bulbs = []
  const bw = SIGN_W / 2 - 0.1
  const bh = SIGN_H / 2 - 0.08
  const per = 2 * (bw * 2 + bh * 2)
  const nSign = Math.round(per / 0.21)
  for (let i = 0; i < nSign; i++) {
    let d = (i / nSign) * per
    let x, y
    if (d < bw * 2) [x, y] = [-bw + d, bh]
    else if ((d -= bw * 2) < bh * 2) [x, y] = [bw, bh - d]
    else if ((d -= bh * 2) < bw * 2) [x, y] = [bw - d, -bh]
    else [x, y] = [-bw, -bh + (d - bw * 2)]
    bulbs.push({ p: [x, signY + y, signZ + SIGN_D / 2 + 0.02], k: i, kind: 0 })
  }
  const nPost = 16
  for (const sx of [-1, 1]) {
    for (let i = 0; i < nPost; i++) {
      bulbs.push({ p: [sx * POST, 0.25 + (i * (CEILING_Y - 0.5)) / (nPost - 1), POST + 0.085], k: i, kind: 1 })
    }
  }
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.048, 10, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    bulbs.length,
  )
  const mtx = new THREE.Matrix4()
  bulbs.forEach((b, i) => bulbMesh.setMatrixAt(i, mtx.makeTranslation(b.p[0], b.p[1], b.p[2])))
  bulbMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(bulbs.length * 3), 3)
  root.add(bulbMesh)
  const COL = [new THREE.Color(PALETTE.ledPink), new THREE.Color(PALETTE.ledYellow), new THREE.Color(PALETTE.ledWhite)]
  const tmp = new THREE.Color()

  solid.build(root, { cast: true })
  deco.build(root, { cast: false })
  scene.add(root)

  // 획득 연출: 출구 LED·전구가 잠깐 번쩍인다 (flash() 호출 시각부터 FLASH_TIME 초)
  const FLASH_TIME = 1.2
  let flashAt = -10
  let nowT = 0
  function flash() {
    flashAt = nowT
  }

  // 리듬 진동 바닥 연출 (렌더 전용): pulse = 박자 직후 0.15초 동안 1→0, warn = 박자 직전 0.3초 동안 0→1. 바닥이 살짝 들썩이고 밝아지며 가장자리 LED 가 켜진다
  let beatPulse = 0
  function setRhythm(pulse = 0, warn = 0) {
    beatPulse = pulse
    felt.position.y = 0.004 + 0.012 * pulse
    felt.material.color.setScalar(1 + 0.35 * pulse)
    rhythmLed.visible = pulse > 0 || warn > 0
    if (pulse > 0) rhythmLedMat.color.set(PALETTE.ledWhite).multiplyScalar(2 + 4 * pulse)
    else if (warn > 0) rhythmLedMat.color.set(0xffb020).multiplyScalar(0.4 + 1.8 * warn)
  }

  // 바닥 패드 그림 (깡충 패드 등 fx 기믹, src/fx.js): 둥근 판 + 테두리 + 화살표(수직 전용은 가운데 점). 충돌체 없음, 바닥 위 약 0.01.
  // 색에만 의존하지 않도록 화살표 모양과 밝기 변화를 같이 쓴다. 박자 0.4초 전부터 점점 밝아지고 박자 순간 번쩍이며 고리가 퍼진다 (번쩍임은 박자당 1번, 주기 0.5초 이상이라 초당 3회 이하).
  // OS 의 '동작 줄이기'(prefers-reduced-motion)가 켜져 있으면 퍼지는 고리·밝기 변화를 끄고 고정 밝기로만 보여 준다 (물리는 그대로)
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const fxGroup = new THREE.Group()
  fxGroup.visible = false
  root.add(fxGroup)
  const fxMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const FX_COL = { disk: 0x2fd0b8, ring: 0xffd23f, arrow: 0xffffff, burst: 0xfff2a8 }
  const fxMats = { disk: fxMat(FX_COL.disk, 0.6), ring: fxMat(FX_COL.ring, 0.9), arrow: fxMat(FX_COL.arrow, 0.95), burst: fxMat(FX_COL.burst, 0) }
  let fxPadMeshes = []
  const flat = (geo) => geo.rotateX(-Math.PI / 2) // (sx, sy) → (x, z = -sy): 바닥에 눕힌다
  function padArrowGeo(r) {
    const s = new THREE.Shape()
    s.moveTo(-0.5 * r, -0.13 * r)
    s.lineTo(0.08 * r, -0.13 * r)
    s.lineTo(0.08 * r, -0.34 * r)
    s.lineTo(0.66 * r, 0)
    s.lineTo(0.08 * r, 0.34 * r)
    s.lineTo(0.08 * r, 0.13 * r)
    s.lineTo(-0.5 * r, 0.13 * r)
    s.closePath()
    return flat(new THREE.ShapeGeometry(s))
  }
  function setFxPads(pads) {
    for (const m of fxPadMeshes) {
      fxGroup.remove(m)
      m.geometry.dispose()
    }
    fxPadMeshes = []
    fxGroup.visible = !!(pads && pads.length)
    if (!fxGroup.visible) return
    for (const p of pads) {
      const put = (geo, mat, y, rotY = 0) => {
        const m = new THREE.Mesh(geo, mat)
        m.position.set(p.x, y, p.z)
        m.rotation.y = rotY
        m.renderOrder = 1
        fxGroup.add(m)
        fxPadMeshes.push(m)
        return m
      }
      put(flat(new THREE.CircleGeometry(p.r, 40)), fxMats.disk, 0.009)
      put(flat(new THREE.RingGeometry(p.r * 0.9, p.r, 40)), fxMats.ring, 0.011)
      put(p.still ? flat(new THREE.CircleGeometry(p.r * 0.22, 24)) : padArrowGeo(p.r), fxMats.arrow, 0.013, p.still ? 0 : -p.ang)
      const burst = put(flat(new THREE.RingGeometry(p.r * 0.96, p.r * 1.08, 40)), fxMats.burst, 0.015)
      burst.userData.burst = true
      burst.visible = false
    }
  }
  // pulse = 박자 직후 0.15초 동안 1→0, warn = 박자 직전 0.4초 동안 0→1
  function setFx(pulse = 0, warn = 0) {
    if (!fxGroup.visible) return
    if (reducedMotion) {
      fxMats.disk.color.setHex(FX_COL.disk).multiplyScalar(1)
      fxMats.arrow.color.setHex(FX_COL.arrow)
      return
    }
    const k = 0.7 + 0.8 * warn + 1.2 * pulse
    fxMats.disk.color.setHex(FX_COL.disk).multiplyScalar(k)
    fxMats.arrow.color.setHex(FX_COL.arrow).multiplyScalar(0.85 + 0.5 * warn + 1.2 * pulse)
    fxMats.ring.color.setHex(FX_COL.ring).multiplyScalar(0.8 + 0.9 * warn + 1.2 * pulse)
    fxMats.burst.opacity = 0.85 * pulse
    for (const m of fxPadMeshes) {
      if (!m.userData.burst) continue
      m.visible = pulse > 0
      m.scale.setScalar(1 + 0.45 * (1 - pulse))
    }
  }

  // 풍향 자루 (산들바람 wind, src/fx.js): 간판 위 기둥 끝의 주황 자루. 풍향(view.ang)으로 돌고, 바람 세기로 처진 각도에서 수평으로 들린다. 충돌체 없음.
  // 예고(warn)엔 자루가 부풀어 오르며 조금 들리고, 돌풍(gust)엔 수평. '동작 줄이기'면 흔들림 없이 풍향 각도·반쯤 든 모양만 쓴다. view = null 이면 숨김
  const windGroup = new THREE.Group()
  windGroup.visible = false
  windGroup.position.set(LAYOUT.CAB - 0.45, LAYOUT.TOP_Y, 0)
  root.add(windGroup)
  const windMat = new THREE.MeshBasicMaterial({ color: 0xff7a3d, side: THREE.DoubleSide, toneMapped: false })
  const windPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 8), M.dark)
  windPole.position.y = 0.4
  windGroup.add(windPole)
  const windPivot = new THREE.Group() // 기둥 끝에서 풍향으로 도는 축 (+x 가 앞쪽)
  windPivot.position.y = 0.8
  windGroup.add(windPivot)
  const windSock = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 12, 1, true).rotateZ(-Math.PI / 2).translate(0.35, 0, 0), windMat) // 넓은 쪽이 기둥, 뾰족한 쪽이 +x
  windPivot.add(windSock)
  function setFxWind(view) {
    windGroup.visible = !!view
    if (!view) return
    const lift = reducedMotion ? 0.5 : Math.min(1, 0.12 + 0.3 * view.warn + 0.88 * view.gust)
    const flutter = reducedMotion ? 0 : 0.06 * view.gust * Math.sin(nowT * 18)
    windPivot.rotation.y = -view.ang
    windSock.rotation.z = -(Math.PI / 2) * (1 - lift) + flutter
    const s = 1 + (reducedMotion ? 0 : 0.25 * view.warn * (1 - view.gust)) // 예고 중 부푼다
    windSock.scale.set(1, s, s)
  }

  // LED 깜빡임 애니메이션 (t: 초)
  let lastT = -1
  function update(t) {
    nowT = t
    // 간판 흐림 보간 (프레임 시간 기반, 렌더 전용)
    if (signFadeT !== null && signFadeCur !== signFadeTarget) {
      const step = Math.max(0, t - signFadeT) / SIGN_FADE_TIME
      signFadeCur = signFadeCur < signFadeTarget ? Math.min(signFadeTarget, signFadeCur + step) : Math.max(signFadeTarget, signFadeCur - step)
      applySignFade()
    }
    signFadeT = t
    const ledMul = 1 - 0.85 * signFadeCur // 간판 LED 는 흐려질 때 어두워진다
    if (t - lastT < 1 / 30) return // 30fps 로만 갱신 (충분히 부드럽고 CPU 절약)
    lastT = t
    const ft = t - flashAt
    const flashing = ft >= 0 && ft < FLASH_TIME
    // 획득 연출 전구: 초당 2.5번 부드럽게 오르내림 (예전: 초당 7번 딱딱 점멸 + 최대 밝기 5.2 → 블룸 문턱 2.4 를 넘나들어 번짐이 깜빡임). 밝기는 문턱 아래(최대 2.2)로 제한.
    // 반짝임은 출구 빛 번짐·빛기둥이 맡는다. '동작 줄이기'면 점멸 없이 고정 밝기
    const blink = flashing ? (reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(ft * Math.PI * 2 * 2.5)) * (1 - ft / FLASH_TIME) : 0
    // 출구 빛: 퍼지며 사라진다
    const gl = flashing ? 1 - ft / FLASH_TIME : 0
    exitGlow.visible = exitBeam.visible = flashing
    if (flashing) {
      exitGlow.material.opacity = Math.min(1, gl * 1.6)
      exitGlow.scale.setScalar(2.2 + 2.6 * (ft / FLASH_TIME))
      exitBeam.material.opacity = gl * 0.5
      exitBeam.scale.set(1 + 0.5 * (ft / FLASH_TIME), 1 + 0.25 * (ft / FLASH_TIME), 1 + 0.5 * (ft / FLASH_TIME))
    }
    bulbs.forEach((b, i) => {
      let on
      if (flashing) {
        // 번쩍: 전구 전체가 금색·흰색으로 빠르게 깜빡임
        tmp.copy(COL[b.k % 2 ? 1 : 2])
        bulbMesh.setColorAt(i, tmp.multiplyScalar((1.4 + 0.8 * blink) * (b.kind === 0 ? ledMul : 1)))
        return
      }
      if (beatPulse > 0 && !reducedMotion) {
        // 리듬 바닥 박자: 간판·기둥 전구가 짧게 하얗게 번쩍
        tmp.copy(COL[2])
        bulbMesh.setColorAt(i, tmp.multiplyScalar(1.5 + 5 * beatPulse))
        return
      }
      if (b.kind === 0) {
        // 간판: 세 칸씩 도는 체이스
        // 예전: 초당 8칸 딱딱 이동(전구마다 0.28↔1 로 뚝뚝 바뀜). 지금: 같은 3칸 주기의 부드러운 물결, 전구마다 초당 1번 오르내림, '동작 줄이기'면 고정
        on = reducedMotion ? 0.6 : 0.28 + 0.72 * (0.5 + 0.5 * Math.cos(((t * 3 - b.k) / 3) * Math.PI * 2))
        tmp.copy(COL[b.k % 2 ? 1 : 0])
        bulbMesh.setColorAt(i, tmp.multiplyScalar(on * 2.3 * ledMul)) // 최대 2.3: 블룸 문턱(2.4) 아래라 번짐이 깜빡이지 않는다
        return
      } else {
        // 앞 기둥: 아래에서 위로 흐르는 물결
        on = reducedMotion ? 0.65 : 0.3 + 0.7 * Math.max(0, Math.sin(t * 4 - b.k * 0.55))
        tmp.copy(COL[2])
      }
      bulbMesh.setColorAt(i, tmp.multiplyScalar(on * 3.2 * (b.kind === 0 ? ledMul : 1)))
    })
    bulbMesh.instanceColor.needsUpdate = true
    if (flashing) exitLedMat.color.set(PALETTE.ledWhite).multiplyScalar(2 + 0.35 * blink)
    else exitLedMat.color.set(PALETTE.ledYellow).multiplyScalar(1.0 + 1.6 * (reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5)))
  }

  // 스테이지가 바뀌면 간판 글자를 새로 그린다
  function setLabel(label) {
    const old = signTex
    curLabel = label
    signTex = signTexture(label, curSignStyle)
    sign.material.map = signTex
    sign.material.emissiveMap = signTex
    sign.material.needsUpdate = true
    old.dispose()
  }

  // 나라별 외관 장식(상단 장식·몸체 띠·전구 모양). 나라·품질이 바뀔 때만 다시 만들고 이전 것은 해제한다
  let decor = null
  let decorCid = null
  let decorLow = false
  const baseBulbGeo = bulbMesh.geometry
  function applyDecor(cid, low) {
    if (decor && decorCid === cid && decorLow === low) return
    if (decor) {
      root.remove(decor.group)
      decor.dispose()
    } else baseBulbGeo.dispose()
    decor = buildCountryDecor(cid, { LAYOUT, low })
    decorCid = cid
    decorLow = low
    root.add(decor.group)
    bulbMesh.geometry = decor.bulbGeo
  }
  applyDecor('korea', false)
  // 나라별 색: 본체·테두리·간판 상자·전구·간판 그림·뒷판 풍경. 나라가 바뀔 때만 다시 만든다 (이전 텍스처는 해제)
  let themeCid = null
  function applyThemeColors(cid) {
    if (themeCid === cid) return
    themeCid = cid
    const th = THEME[cid]
    CB.body.color.set(th.body)
    CB.bodyDeep.color.set(th.bodyDeep)
    signBoxMat.color.set(th.bodyDeep)
    COL[0].set(th.led[0])
    COL[1].set(th.led[1])
    // 뒷판 풍경 (CanvasTexture 한 장). 붐힐마을은 광장·관람차·물풍선 그림
    const oldBack = back.material.map
    back.material.map = countryBackPanel(cid)
    back.material.needsUpdate = true
    if (oldBack) oldBack.dispose()
    // 앞면 아래 무늬 패널: 붐힐마을은 아케이드판, 그 밖은 기존 하트·별 패널
    const oldPanel = panelMat.map
    panelMat.map = cid === 'boomhill' ? arcadePanelTexture() : backPanelTexture()
    panelMat.needsUpdate = true
    if (oldPanel) oldPanel.dispose()
    // 아케이드 조이스틱·버튼 장식은 붐힐마을에서만
    arcadeCtl.visible = cid === 'boomhill'
    // 간판 그림
    curSignStyle = signStyle(cid)
    const oldSign = signTex
    signTex = signTexture(curLabel, curSignStyle)
    sign.material.map = signTex
    sign.material.emissiveMap = signTex
    sign.material.needsUpdate = true
    oldSign.dispose()
  }
  applyThemeColors('korea')
  const setTheme = (cid) => {
    const id = THEME[cid] ? cid : 'korea'
    applyThemeColors(id)
    applyDecor(id, decorLow)
  }
  const setQuality = (name) => applyDecor(decorCid, name === 'low')

  // 간판 흐림 켜기/끄기 (true: 플레이 중 반투명, false: 불투명)
  function setSignFade(on) {
    signFadeTarget = on ? 1 : 0
  }

  return { root, update, flash, setLabel, setTheme, setQuality, setSignFade, setRhythm, setFx, setFxPads, setFxWind }
}
