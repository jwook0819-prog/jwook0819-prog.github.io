// 후원자의 섬(비밀의 섬) 3D 공간 환경 및 조이스틱 컨트롤러
// Three.js 기반 실시간 3D 열대 섬 렌더링, 4대 초호화 입체 트로피, 고대 신전 & 차원 포탈, 내 커스텀 캐릭터, 터치 오빗&핀치 줌
import * as THREE from 'three'
import { buildFromStateAsync } from '../visual/avatarVisual.js?v=36'

// 4대 트로피 전시대 3D 좌표 및 설정 — 제단 가는 길 오른쪽에 5.5m 간격 일렬 (동→은→금→다이아, 길 폭 ±5.25 밖)
// 언덕 구간(z<-2)은 슬로프 높이에서 0.15 낮춰 아랫쪽 받침대가 뜨지 않게 한다
export const PEDESTAL_COORDS = [
  { x: 7.5, z: 6.0, y: 2.05, name: '동 트로피', badge: '🥉 동 트로피', tier: 0, cost: 10000, color: 0xcd7f32, lightColor: 0xffaa5e },
  { x: 7.5, z: 0.5, y: 2.05, name: '은 트로피', badge: '🥈 은 트로피', tier: 1, cost: 30000, color: 0xedf2fb, lightColor: 0x8ab8ff },
  { x: 7.5, z: -5.0, y: 2.38, name: '금 트로피', badge: '🥇 금 트로피', tier: 2, cost: 50000, color: 0xffd700, lightColor: 0xffd23c },
  { x: 7.5, z: -10.5, y: 3.26, name: '다이아 트로피', badge: '💎 다이아 트로피', tier: 3, cost: 100000, color: 0xebf8ff, lightColor: 0x70eaff },
]

export const TEMPLE_POS_3D = { x: 0, y: 3.75, z: -18.5 }

// 섬 지형 고도 계산 함수 (잔디밭에서 슬로프 언덕, 신전 계단 및 제단 바닥까지 0.1mm 단위 무결점 고도 추종)
export function getGroundY(x, z) {
  const ax = Math.abs(x)

  // 1. 신전 대리석 계단 및 제단 바닥 (x: +-7.2, z: -11.5 ~ -21.0)
  if (z <= -11.5 && z >= -21.0 && ax <= 7.2) {
    // 3단 제단 바닥 (성소 / 포탈 / 제단 상단 단상: step 2, top Y = 4.625)
    if (z <= -13.1 && ax <= 6.2) {
      return 4.625
    }
    // 2단 계단 (step 1, top Y = 4.275)
    if (z <= -12.3 && ax <= 6.6) {
      return 4.275
    }
    // 1단 계단 (step 0, top Y = 3.925)
    if (ax <= 7.0) {
      return 3.925
    }
  }

  // 2. 신전 앞 대리석 광장 (courtMesh: z -11.5 ~ -23.0, ax <= 7.6, top Y = 3.81)
  if (z <= -11.5 && z >= -23.0 && ax <= 7.6) {
    return 3.81
  }

  // 3. 정상 신전 언덕 잔디 테라스 (summitMesh: z <= -12.0)
  if (z <= -12.0) {
    return 3.65
  }

  // 4. 완만한 언덕 슬로프 (z: -2.0 ~ -12.0) - 수학적 3D 경사면 박스와 100% 일치
  if (z < -2.0) {
    const t = (-2.0 - z) / 10.0
    return 2.05 + t * 1.60
  }

  // 5. 본토 평지 잔디밭 (z >= -2.0)
  return 2.05
}

function lerpAngle(from, to, t) {
  let diff = (to - from) % (Math.PI * 2)
  if (diff < -Math.PI) diff += Math.PI * 2
  if (diff > Math.PI) diff -= Math.PI * 2
  return from + diff * t
}

export function createIsle3D(container, { getSupport, getSpaceGate, getUserName, getAvatarState, onNearTrophy, onLeaveTrophy, onNearTemple, onLeaveTemple, onBubble }) {
  let dead = false
  let animId = null
  let walkClock = 0
  let idleClock = 0
  let portalClock = 0
  let nearTrophyIndex = -1
  let nearTempleState = false
  let portalAuto = false
  let portalOpen = false // 우주 포탈이 열렸는가 (getSpaceGate().open, 없으면 트로피 4개)
  let gateClock = 0

  // 자율 산책 상태
  const WANDER_POINTS = [
    { x: 4.5, z: 6.0, say: '🥉 동 트로피 구경 중!' },
    { x: 0, z: 10.5, say: '🌴 바닷바람이 상쾌해!' },
    { x: 4.5, z: 0.5, say: '🥈 은빛 날개가 반짝여!' },
    { x: 0, z: -1.0, say: '✨ 대리석 산책로 걷기' },
    { x: 4.5, z: -5.0, say: '🥇 황금 트로피 멋지다!' },
    { x: 0, z: -10.0, say: '🏛️ 저기 신전이 보여!' },
    { x: 4.5, z: -10.5, say: '💎 눈부신 다이아 트로피!' },
    { x: 0, z: -15.5, say: '🏛️ 신전 계단 올라왔다!' },
  ]
  let wanderIdx = 0
  let manualIdleTime = 0
  let wanderWaitTime = 0

  // 1. 렌더러 생성
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.domElement.className = 'isle-3d-canvas'
  container.prepend(renderer.domElement)

  // 2. 씬 & 카메라
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x7fd6ff)
  scene.fog = new THREE.FogExp2(0x7fd6ff, 0.012)

  const camera = new THREE.PerspectiveCamera(46, 430 / 640, 0.1, 250)
  camera.position.set(0, 11, 25)
  camera.lookAt(0, 2.5, 8)

  // 3. 조명
  const ambLight = new THREE.AmbientLight(0xffffff, 1.1)
  scene.add(ambLight)

  const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.0)
  sunLight.position.set(22, 38, 22)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.width = 1024
  sunLight.shadow.mapSize.height = 1024
  sunLight.shadow.camera.near = 0.5
  sunLight.shadow.camera.far = 90
  sunLight.shadow.camera.left = -26
  sunLight.shadow.camera.right = 26
  sunLight.shadow.camera.top = 26
  sunLight.shadow.camera.bottom = -26
  sunLight.shadow.bias = -0.0005
  scene.add(sunLight)

  // 4. 3D 섬 지형 환경
  // 4-1. 바다
  const seaGeo = new THREE.PlaneGeometry(160, 160, 8, 8)
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x3b9bea, roughness: 0.15, metalness: 0.15 })
  const seaMesh = new THREE.Mesh(seaGeo, seaMat)
  seaMesh.rotation.x = -Math.PI / 2
  seaMesh.position.y = -0.8
  scene.add(seaMesh)

  // 4-2. 모래사장
  const beachGeo = new THREE.CylinderGeometry(25.5, 28, 2.2, 48)
  const beachMat = new THREE.MeshStandardMaterial({ color: 0xf6dca0, roughness: 0.92 })
  const beachMesh = new THREE.Mesh(beachGeo, beachMat)
  beachMesh.position.y = -0.3
  beachMesh.receiveShadow = true
  scene.add(beachMesh)

  // 4-3. 본토 잔디 언덕 (상단 표면 y = 0.95 + 1.1 = 2.05)
  const grassGeo = new THREE.CylinderGeometry(23.5, 25.5, 2.2, 48)
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x72d15d, roughness: 0.82 })
  const grassMesh = new THREE.Mesh(grassGeo, grassMat)
  grassMesh.position.set(0, 0.95, 2.0)
  grassMesh.receiveShadow = true
  scene.add(grassMesh)

  // 4-4. 완만한 언덕 슬로프 경사면 (z = -2.0 ~ -12.0 슬로프, y: 2.05 -> 3.65)
  const rampGeo = new THREE.BoxGeometry(22, 2.0, 10.13)
  const rampMesh = new THREE.Mesh(rampGeo, grassMat)
  rampMesh.position.set(0, 1.86, -7.0)
  rampMesh.rotation.x = 0.1587
  rampMesh.receiveShadow = true
  scene.add(rampMesh)

  // 4-5. 정상 신전 언덕 테라스 (상단 표면 y = 3.65, z: -12.0 ~ -24.0)
  // 원기둥(반지름 11)은 윗면이 z=-7까지 뻗어 슬로프·언덕 계단을 3.65 높이로 덮어 버려 캐릭터가 땅에 꺼졌다.
  // 상판이 z=-12(슬로프 끝)에서 정확히 끝나는 상자로 교체: x ±13, z -24 ~ -12
  const summitGeo = new THREE.BoxGeometry(26, 2.2, 12)
  const summitMat = new THREE.MeshStandardMaterial({ color: 0x62c24f, roughness: 0.82 })
  const summitMesh = new THREE.Mesh(summitGeo, summitMat)
  summitMesh.position.set(0, 2.55, -18.0)
  summitMesh.receiveShadow = true
  scene.add(summitMesh)

  // 4-6. 신전 대리석 광장 (상단 표면 y = 3.75)
  const courtGeo = new THREE.BoxGeometry(15, 0.22, 11)
  const courtMat = new THREE.MeshStandardMaterial({ color: 0xfcfaf4, roughness: 0.35, metalness: 0.05 })
  const courtMesh = new THREE.Mesh(courtGeo, courtMat)
  courtMesh.position.set(0, 3.70, -17.5)
  courtMesh.receiveShadow = true
  scene.add(courtMesh)

  // 4-7. 대리석 산책로 재질
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.4 })

  // 4-8. 언덕 오르막 와이드 대리석 계단 4단 (각 발판이 슬로프 표면 위에 3cm 안착)
  const hillSteps = [
    { z: -3.5, y: 2.30 },
    { z: -6.0, y: 2.70 },
    { z: -8.5, y: 3.10 },
    { z: -11.0, y: 3.50 },
  ]
  hillSteps.forEach((st) => {
    const stMesh = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 2.0), pathMat)
    stMesh.position.set(0, st.y, st.z)
    stMesh.receiveShadow = true
    scene.add(stMesh)
  })

  // 4-9. 대리석 산책로 디딤돌들
  const pathNodes = [
    { x: 0, z: 17, w: 5, d: 4 },
    { x: 0, z: 12, w: 4.5, d: 4 },
    { x: -5, z: 9, w: 4, d: 3 },
    { x: 5, z: 6, w: 4, d: 3 },
    { x: 0, z: 2, w: 4.5, d: 5 },
  ]
  pathNodes.forEach((p) => {
    const pMesh = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.18, p.d), pathMat)
    const py = getGroundY(p.x, p.z) + 0.02
    pMesh.position.set(p.x, py, p.z)
    pMesh.receiveShadow = true
    scene.add(pMesh)
  })

  // 4-7. 야자수 나무들
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x8a582c, roughness: 0.85 })
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3fa236, roughness: 0.7 })
  const palmPos = [
    { x: -16, z: 12 },
    { x: 17, z: 11 },
    { x: -18, z: -3 },
    { x: 18, z: -4 },
    { x: -12, z: -16 },
    { x: 13, z: -17 },
  ]
  palmPos.forEach((pos) => {
    const palm = new THREE.Group()
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 5, 8), palmTrunkMat)
    trunk.position.y = 2.5
    trunk.castShadow = true
    palm.add(trunk)
    for (let k = 0; k < 5; k++) {
      const ang = (k * Math.PI * 2) / 5
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.5, 4), palmLeafMat)
      leaf.position.set(Math.cos(ang) * 1.3, 5.2, Math.sin(ang) * 1.3)
      leaf.rotation.x = Math.PI / 3.2
      leaf.rotation.y = ang
      leaf.castShadow = true
      palm.add(leaf)
    }
    const baseY = getGroundY(pos.x, pos.z)
    palm.position.set(pos.x, baseY, pos.z)
    scene.add(palm)
  })

  // 4-8. 떠다니는 저폴리 구름
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.85 })
  const clouds = []
  ;[-22, 0, 24].forEach((cx, idx) => {
    const cg = new THREE.Group()
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 8), cloudMat)
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 8), cloudMat)
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), cloudMat)
    s2.position.set(-1.8, -0.4, 0)
    s3.position.set(1.8, -0.4, 0)
    cg.add(s1, s2, s3)
    cg.position.set(cx, 19 + idx * 2, -10 + idx * 8)
    scene.add(cg)
    clouds.push(cg)
  })

  // 5. 4대 초호화 입체 트로피 전시대 구축
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfcfaf4, roughness: 0.35, metalness: 0.05 })
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.22, metalness: 0.88 })
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.08, metalness: 0.2 })
  const darkTrophyMat = new THREE.MeshStandardMaterial({ color: 0x30244d, roughness: 0.75, metalness: 0.3 })

  const trophyGroups = []
  const trophyLights = []
  const pedestalClickBoxes = []
  const diamondDynamicObjects = [] // 다이아 자이로스코프 회전체
  let crownSpinObject = null // 골드 왕관 회전체

  PEDESTAL_COORDS.forEach((info, tierIdx) => {
    const pedGroup = new THREE.Group()
    pedGroup.position.set(info.x, info.y, info.z)

    // 대리석 원형 기둥 받침대
    const baseCol = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 1.4, 24), marbleMat)
    baseCol.position.y = 0.7
    baseCol.receiveShadow = true
    baseCol.castShadow = true
    pedGroup.add(baseCol)

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.09, 8, 24), goldTrimMat)
    ring1.rotation.x = Math.PI / 2
    ring1.position.y = 1.38
    pedGroup.add(ring1)

    // 크리스탈 유리 돔 쇼케이스 (상위로 갈수록 더 웅장하게 확대)
    const domeH = 2.6 + tierIdx * 0.35
    const domeR = 1.35 + tierIdx * 0.1
    const glassDome = new THREE.Mesh(new THREE.CylinderGeometry(domeR, domeR, domeH, 24, 1, true), glassMat)
    glassDome.position.y = 1.4 + domeH / 2
    pedGroup.add(glassDome)

    const glassCap = new THREE.Mesh(new THREE.SphereGeometry(domeR, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat)
    glassCap.position.y = 1.4 + domeH
    pedGroup.add(glassCap)

    // 상위 트로피별 화려한 고유 3D 디자인 조립
    const trophyInner = new THREE.Group()
    trophyInner.position.y = 1.6 + (tierIdx * 0.15)

    if (tierIdx === 0) {
      // 🥉 동 트로피: 클래식 볼륨 승리의 컵
      const bCup = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.28, 1.05, 16), darkTrophyMat)
      bCup.position.y = 0.55
      const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 8, 20), darkTrophyMat)
      bRim.rotation.x = Math.PI / 2
      bRim.position.y = 1.08
      const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.28, 16), darkTrophyMat)
      bBase.position.y = -0.1
      const bHandleL = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16, Math.PI), darkTrophyMat)
      bHandleL.position.set(-0.76, 0.55, 0)
      bHandleL.rotation.z = Math.PI / 2
      const bHandleR = bHandleL.clone()
      bHandleR.position.x = 0.76
      bHandleR.rotation.z = -Math.PI / 2
      trophyInner.add(bCup, bRim, bBase, bHandleL, bHandleR)
    } else if (tierIdx === 1) {
      // 🥈 은 트로피: 찬란한 입체 천사 날개 성배 + 사파이어 보석
      const sCup = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.3, 1.25, 20), darkTrophyMat)
      sCup.position.y = 0.65
      const sRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 8, 24), darkTrophyMat)
      sRim.rotation.x = Math.PI / 2
      sRim.position.y = 1.28
      const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.32, 20), darkTrophyMat)
      sBase.position.y = -0.1

      // 3D 날개 좌우 2쌍
      for (let w = 0; w < 4; w++) {
        const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.0 - w * 0.15, 6), darkTrophyMat)
        wingL.position.set(-0.78 - w * 0.12, 0.75 + w * 0.22, 0)
        wingL.rotation.z = Math.PI / 2.8 - w * 0.15
        const wingR = wingL.clone()
        wingR.position.x = 0.78 + w * 0.12
        wingR.rotation.z = -Math.PI / 2.8 + w * 0.15
        trophyInner.add(wingL, wingR)
      }

      // 중앙 사파이어 보석
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), darkTrophyMat)
      gem.position.set(0, 0.65, 0.62)
      trophyInner.add(sCup, sRim, sBase, gem)
    } else if (tierIdx === 2) {
      // 🥇 금 트로피: 황실 3단 골드 트로피 + 회전하는 입체 3D 왕관
      const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.38, 24), darkTrophyMat)
      gBase.position.y = -0.15
      const gStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 16), darkTrophyMat)
      gStem.position.y = 0.25
      const gUrn = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 16), darkTrophyMat)
      gUrn.position.y = 0.85
      gUrn.scale.set(1.0, 1.2, 1.0)
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.08, 8, 24), darkTrophyMat)
      gRing.rotation.x = Math.PI / 2
      gRing.position.y = 0.85

      const gHandleL = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 8, 20, Math.PI * 1.4), darkTrophyMat)
      gHandleL.position.set(-0.78, 0.85, 0)
      gHandleL.rotation.z = Math.PI / 4
      const gHandleR = gHandleL.clone()
      gHandleR.position.x = 0.78
      gHandleR.rotation.z = -Math.PI / 4

      // 트로피 상단 회전하는 골드 왕관
      const crown = new THREE.Group()
      crown.position.y = 1.75
      const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.18, 16, 1, true), darkTrophyMat)
      crown.add(crownBase)
      for (let p = 0; p < 5; p++) {
        const ang = (p * Math.PI * 2) / 5
        const peak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 4), darkTrophyMat)
        peak.position.set(Math.cos(ang) * 0.42, 0.22, Math.sin(ang) * 0.42)
        crown.add(peak)
      }
      trophyInner.add(gBase, gStem, gUrn, gRing, gHandleL, gHandleR, crown)
      crownSpinObject = crown
    } else if (tierIdx === 3) {
      // 💎 다이아 트로피: 공중 부양 우주 자이로스코프 + 다면체 대형 스타 크리스탈 + 4개 위성 샤드
      const dBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.45, 24), darkTrophyMat)
      dBase.position.y = -0.2

      // 2중 자이로스코프 링
      const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 8, 32), darkTrophyMat)
      ringOuter.position.y = 1.1
      const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 32), darkTrophyMat)
      ringInner.position.y = 1.1

      // 중앙 찬란한 20면체 스타 크리스탈
      const crystalCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 0), darkTrophyMat)
      crystalCore.position.y = 1.1

      // 4개 궤도 위성 샤드
      const shardGroup = new THREE.Group()
      shardGroup.position.y = 1.1
      for (let sh = 0; sh < 4; sh++) {
        const ang = (sh * Math.PI * 2) / 4
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), darkTrophyMat)
        shard.position.set(Math.cos(ang) * 1.35, Math.sin(ang * 2) * 0.35, Math.sin(ang) * 1.35)
        shardGroup.add(shard)
      }

      trophyInner.add(dBase, ringOuter, ringInner, crystalCore, shardGroup)
      diamondDynamicObjects.push({ ringOuter, ringInner, crystalCore, shardGroup })
    }

    pedGroup.add(trophyInner)
    trophyGroups.push(trophyInner)

    // 트로피 전용 포인트 라이트
    const ptLight = new THREE.PointLight(info.lightColor, 0, 10 + tierIdx * 2)
    ptLight.position.set(0, 2.5 + tierIdx * 0.2, 0)
    pedGroup.add(ptLight)
    trophyLights.push(ptLight)

    // 터치/클릭 감지용 충돌 박스
    const clickBox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, domeH + 1.6, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    )
    clickBox.position.y = (domeH + 1.6) / 2
    pedGroup.add(clickBox)
    pedestalClickBoxes.push(clickBox)

    scene.add(pedGroup)
  })

  // 6. 3D 고대 신전 & 차원 포탈
  const templeGroup = new THREE.Group()
  templeGroup.position.set(TEMPLE_POS_3D.x, TEMPLE_POS_3D.y, TEMPLE_POS_3D.z)

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(14 - s * 0.8, 0.35, 9 - s * 0.6), marbleMat)
    step.position.set(0, s * 0.35, 2.5 - s * 0.5)
    step.receiveShadow = true
    templeGroup.add(step)
  }

  const roofCeil = new THREE.Mesh(new THREE.BoxGeometry(14, 0.65, 9), marbleMat)
  roofCeil.position.set(0, 6.2, 0)
  roofCeil.castShadow = true
  templeGroup.add(roofCeil)

  const pedimentShape = new THREE.Shape()
  pedimentShape.moveTo(-7.2, 0)
  pedimentShape.lineTo(7.2, 0)
  pedimentShape.lineTo(0, 3.2)
  pedimentShape.closePath()
  const pedimentGeo = new THREE.ExtrudeGeometry(pedimentShape, { depth: 8.8, bevelEnabled: false })
  const pedimentMesh = new THREE.Mesh(pedimentGeo, goldTrimMat)
  pedimentMesh.position.set(0, 6.5, -4.4)
  pedimentMesh.castShadow = true
  templeGroup.add(pedimentMesh)

  const colGeo = new THREE.CylinderGeometry(0.55, 0.65, 5.5, 16)
  ;[-5.2, 5.2].forEach((cx) => {
    ;[-3, 3].forEach((cz) => {
      const col = new THREE.Mesh(colGeo, marbleMat)
      col.position.set(cx, 3.5, cz)
      col.castShadow = true
      templeGroup.add(col)
    })
  })

  const portalArch = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.45, 12, 32, Math.PI), goldTrimMat)
  portalArch.position.set(0, 3.3, 0)
  templeGroup.add(portalArch)

  const portalCanvas = document.createElement('canvas')
  portalCanvas.width = 256
  portalCanvas.height = 256
  const portalCtx = portalCanvas.getContext('2d')
  const portalTex = new THREE.CanvasTexture(portalCanvas)

  const portalDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.85, 32),
    new THREE.MeshBasicMaterial({ map: portalTex, transparent: true, side: THREE.DoubleSide }),
  )
  portalDisc.position.set(0, 3.2, -0.05)
  templeGroup.add(portalDisc)

  const lockMesh = new THREE.Group()
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.4), goldTrimMat)
  const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 8, 16, Math.PI), marbleMat)
  lockRing.position.set(0, 0.55, 0)
  lockMesh.add(lockBody, lockRing)
  lockMesh.position.set(0, 3.2, 0.4)
  templeGroup.add(lockMesh)

  const portalLight = new THREE.PointLight(0xff7eb3, 0, 16)
  portalLight.position.set(0, 3.5, 1.5)
  templeGroup.add(portalLight)

  const gemSockets = []
  const gemColors = [0xff5d73, 0x4da3ff, 0xffc93c, 0xe6f7ff]
  ;[-3.6, -1.2, 1.2, 3.6].forEach((gx) => {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshStandardMaterial({ color: 0x30244d, roughness: 0.6 }))
    gem.position.set(gx, 6.2, 4.6)
    templeGroup.add(gem)
    gemSockets.push(gem)
  })

  // 7. 진행도 구조물 (2026-11-20): 8개국 스테이지를 깰수록 신전이 변한다.
  //   · 신전 둘레를 도는 8개 나라 수정 — 그 나라 진행도(깬 수/20)만큼 커지고 밝아지며, 20개를 다 깨면 가장 크게 반짝인다
  //   · 포탈 아치 위 링 — 전체 진행도에 따라 금빛이 차오른다
  //   · 160개를 다 깨서 포탈이 열리면 하늘로 빛기둥이 솟는다
  const GATE_GEM_COLORS = [0xff5d73, 0xff9ac8, 0x4da3ff, 0xff8a3c, 0x39d98a, 0xffc93c, 0xb58cff, 0xe6f7ff] // 한국·일본·프랑스·미국·브라질·호주·뉴질랜드·캐나다
  const gateGroup = new THREE.Group()
  gateGroup.position.set(0, 8.5, 0)
  const gateGems = GATE_GEM_COLORS.map((color, k) => {
    const a = (k / GATE_GEM_COLORS.length) * Math.PI * 2
    const holder = new THREE.Group()
    holder.position.set(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5)
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), new THREE.MeshStandardMaterial({ color: 0x30244d, roughness: 0.6 }))
    mesh.scale.set(0.7, 1.15, 0.7)
    holder.add(mesh)
    gateGroup.add(holder)
    return { holder, mesh, color }
  })
  const gateRing = new THREE.Mesh(
    new THREE.TorusGeometry(9.5, 0.1, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.12 }),
  )
  gateRing.rotation.x = Math.PI / 2
  gateGroup.add(gateRing)
  templeGroup.add(gateGroup)
  const gateBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.4, 40, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  gateBeam.position.set(0, 26, 0.5)
  gateBeam.visible = false
  templeGroup.add(gateBeam)

  scene.add(templeGroup)

  // 7. 내 실제 커스텀 아바타 조립 (종욱)
  const charGroup = new THREE.Group()
  charGroup.position.set(0, getGroundY(0, 13) + 0.08, 13)
  charGroup.rotation.y = Math.PI

  const charBody = new THREE.Group()
  charGroup.add(charBody)

  let builtAvatar = null
  let avatarDisposer = null

  // 비상 대체용 귀여운 툰 사람 모델 — GLB 를 읽는 동안 먼저 세워 둔다 (2026-12-03: 몸이 공식 3D GLB 로 바뀌어 비동기)
  const fallbackGuy = new THREE.Group()
  {
    const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 16), new THREE.MeshStandardMaterial({ color: 0xfbe5d6, roughness: 0.5 }))
    fHead.position.y = 1.35
    const fHair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.8), new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 0.8 }))
    fHair.position.y = 1.42
    const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.65, 16), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.6 }))
    fBody.position.y = 0.75
    const fPants = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.35, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }))
    fPants.position.y = 0.28
    fallbackGuy.add(fHead, fHair, fBody, fPants)
    fallbackGuy.scale.set(1.2, 1.2, 1.2)
    charBody.add(fallbackGuy)
  }
  if (getAvatarState) {
    const st = getAvatarState()
    Promise.resolve()
      .then(() => buildFromStateAsync(JSON.parse(JSON.stringify(st))))
      .then((built) => {
        const avMesh = built.av && (built.av.isObject3D ? built.av : built.av.root)
        if (!avMesh) return
        builtAvatar = avMesh
        avatarDisposer = built.dispose
        avMesh.scale.set(1.4, 1.4, 1.4)
        avMesh.position.y = 0
        avMesh.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = true
            node.receiveShadow = true
          }
        })
        charBody.remove(fallbackGuy)
        charBody.add(avMesh)
      })
      .catch((err) => console.warn('[isle3d] avatar build error:', err))
  }

  // 발밑 부드러운 원형 그림자
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshBasicMaterial({ color: 0x1d1436, transparent: true, opacity: 0.28 }),
  )
  shadowMesh.rotation.x = -Math.PI / 2
  shadowMesh.position.y = 0.03
  charGroup.add(shadowMesh)

  scene.add(charGroup)

  // 8. 3D 공간 위 HTML UI 오버레이
  const uiOverlay = document.createElement('div')
  uiOverlay.className = 'isle-3d-ui'

  const charTag = document.createElement('div')
  charTag.className = 'isle-3d-nametag'
  charTag.textContent = getUserName ? getUserName() : '종욱'

  const bubbleEl = document.createElement('div')
  bubbleEl.className = 'isle-3d-bubble'
  bubbleEl.textContent = '✨'

  const joyWrap = document.createElement('div')
  joyWrap.className = 'isle-joy'
  joyWrap.setAttribute('aria-label', '캐릭터 이동 조이스틱')
  const joyStick = document.createElement('div')
  joyStick.className = 'isle-stick'
  joyWrap.appendChild(joyStick)

  const actionBtn = document.createElement('button')
  actionBtn.type = 'button'
  actionBtn.className = 'isle-action-btn'
  actionBtn.hidden = true
  actionBtn.innerHTML = '<span>🔍 트로피 보기</span>'

  // 전시대 4개 3D 뱃지 태그 (금액 제거, 깔끔한 칭호 배지 + 직접 터치 시 팝업 오픈)
  const pedestalBadges = PEDESTAL_COORDS.map((p, idx) => {
    const el = document.createElement('div')
    el.className = 'isle-ped-badge'
    el.textContent = p.badge
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
    })
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      const sp = getSupport()
      const own = sp && sp.earned && sp.earned[idx]
      if (onNearTrophy) onNearTrophy(idx, own)
    })
    uiOverlay.appendChild(el)
    return el
  })

  // 신전 포탈 3D 뱃지 태그
  const templeBadge = document.createElement('div')
  templeBadge.className = 'isle-temple-badge'
  templeBadge.textContent = '🏛️ 고대 신전'
  uiOverlay.appendChild(templeBadge)

  uiOverlay.append(charTag, bubbleEl, joyWrap, actionBtn)
  container.append(uiOverlay)

  function showBubble(text, duration = 2400) {
    bubbleEl.textContent = text
    bubbleEl.classList.add('pop')
    clearTimeout(bubbleEl._t)
    bubbleEl._t = setTimeout(() => bubbleEl.classList.remove('pop'), duration)
  }

  // 9. 가상 조이스틱 입력 처리 & 키보드 WASD
  let joyVec = { x: 0, y: 0 }
  let joyActive = false
  let joyPointerId = null

  function onJoyPointerDown(e) {
    joyActive = true
    manualIdleTime = 0
    wanderWaitTime = 0
    joyPointerId = e.pointerId
    try {
      joyWrap.setPointerCapture(e.pointerId)
    } catch {}
    updateJoyPos(e)
  }

  function updateJoyPos(e) {
    if (!joyActive) return
    manualIdleTime = 0
    wanderWaitTime = 0
    const rect = joyWrap.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = e.clientX - cx
    let dy = e.clientY - cy
    const maxR = rect.width * 0.38
    const dist = Math.hypot(dx, dy)
    if (dist > maxR) {
      dx = (dx / dist) * maxR
      dy = (dy / dist) * maxR
    }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`
    joyVec.x = dx / maxR
    joyVec.y = dy / maxR
  }

  function onJoyPointerUp(e) {
    if (e && joyPointerId !== null && e.pointerId !== joyPointerId) return
    joyActive = false
    joyPointerId = null
    joyVec.x = 0
    joyVec.y = 0
    joyStick.style.transform = 'translate(0px, 0px)'
  }

  joyWrap.addEventListener('pointerdown', onJoyPointerDown)
  joyWrap.addEventListener('pointermove', updateJoyPos)
  joyWrap.addEventListener('pointerup', onJoyPointerUp)
  joyWrap.addEventListener('pointercancel', onJoyPointerUp)

  const keys = { w: false, a: false, s: false, d: false, up: false, left: false, down: false, right: false }
  function onKeyDown(e) {
    manualIdleTime = 0
    wanderWaitTime = 0
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.up = true
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.down = true
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.left = true
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.right = true
  }
  function onKeyUp(e) {
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.up = false
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.down = false
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keys.left = false
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keys.right = false
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)

  // 10. 손가락 스크롤 360도 카메라 회전 및 핀치 줌인/줌아웃
  let camYaw = 0
  let camPitch = 0.38
  let camDist = 17.5
  let targetYaw = 0
  let targetPitch = 0.38
  let targetDist = 17.5
  let userZoomed = false, fitOnce = false

  let isOrbiting = false
  let lastTouchX = 0
  let lastTouchY = 0
  let touchStartX = 0
  let touchStartY = 0
  let touchStartTime = 0
  let lastPinchDist = 0
  const activePointers = new Map()

  function getPointersDist() {
    const pts = Array.from(activePointers.values())
    if (pts.length < 2) return 0
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
  }

  // 3D 오브젝트 직접 탭(터치) 레이캐스터 검사
  const raycaster = new THREE.Raycaster()
  const mouseVec = new THREE.Vector2()

  function checkTapOn3DObjects(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect()
    mouseVec.x = ((clientX - rect.left) / rect.width) * 2 - 1
    mouseVec.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouseVec, camera)

    // 4대 전시대 클릭
    for (let i = 0; i < pedestalClickBoxes.length; i++) {
      const hits = raycaster.intersectObject(pedestalClickBoxes[i], true)
      if (hits.length > 0) {
        const sp = getSupport()
        const own = sp && sp.earned && sp.earned[i]
        if (onNearTrophy) onNearTrophy(i, own)
        return true
      }
    }

    // 신전 클릭
    const templeHits = raycaster.intersectObject(templeGroup, true)
    if (templeHits.length > 0) {
      if (onNearTemple) onNearTemple(portalOpen)
      return true
    }
    return false
  }

  function onCanvasPointerDown(e) {
    if (e.target.closest('.isle-joy') || e.target.closest('.isle-action-btn') || e.target.closest('.isle-ped-badge')) {
      return
    }
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (activePointers.size === 1) {
      isOrbiting = true
      lastTouchX = e.clientX
      lastTouchY = e.clientY
      touchStartX = e.clientX
      touchStartY = e.clientY
      touchStartTime = performance.now()
    } else if (activePointers.size === 2) {
      isOrbiting = false
      lastPinchDist = getPointersDist()
    }
  }

  function onCanvasPointerMove(e) {
    if (!activePointers.has(e.pointerId)) return
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointers.size === 2) {
      // 핀치 줌인 / 줌아웃
      const dist = getPointersDist()
      if (lastPinchDist > 0 && dist > 0) {
        const deltaPinch = (lastPinchDist - dist) * 0.04
        userZoomed = true; targetDist = Math.max(8.5, Math.min(32.0, targetDist + deltaPinch))
      }
      lastPinchDist = dist
    } else if (isOrbiting && activePointers.size === 1) {
      // 1손가락 드래그 (360도 카메라 회전 및 각도 조절)
      const dx = e.clientX - lastTouchX
      const dy = e.clientY - lastTouchY
      targetYaw -= dx * 0.0075
      targetPitch = Math.max(0.12, Math.min(0.72, targetPitch + dy * 0.005))
      lastTouchX = e.clientX
      lastTouchY = e.clientY
    }
  }

  function onCanvasPointerUp(e) {
    if (activePointers.has(e.pointerId)) {
      if (activePointers.size === 1 && isOrbiting) {
        // 짧고 움직임이 적은 터치면 오브젝트 직접 탭으로 판정
        const moveDist = Math.hypot(e.clientX - touchStartX, e.clientY - touchStartY)
        const moveTime = performance.now() - touchStartTime
        if (moveDist < 10 && moveTime < 320) {
          checkTapOn3DObjects(e.clientX, e.clientY)
        }
      }
      activePointers.delete(e.pointerId)
    }
    if (activePointers.size === 0) {
      isOrbiting = false
      lastPinchDist = 0
    } else if (activePointers.size === 1) {
      const remaining = activePointers.values().next().value
      lastTouchX = remaining.x
      lastTouchY = remaining.y
      isOrbiting = true
    }
  }

  function onCanvasWheel(e) {
    e.preventDefault()
    const zoomDelta = e.deltaY * 0.016
    userZoomed = true; targetDist = Math.max(8.5, Math.min(32.0, targetDist + zoomDelta))
  }

  container.addEventListener('pointerdown', onCanvasPointerDown)
  container.addEventListener('pointermove', onCanvasPointerMove)
  container.addEventListener('pointerup', onCanvasPointerUp)
  container.addEventListener('pointercancel', onCanvasPointerUp)
  container.addEventListener('wheel', onCanvasWheel, { passive: false })

  // 11. 상태 갱신
  function applySupportState(sp) {
    const allOwn = sp && sp.earned && sp.earned.every(Boolean)
    const gotN = sp && sp.earned ? sp.earned.filter(Boolean).length : 0

    PEDESTAL_COORDS.forEach((info, i) => {
      const own = sp && sp.earned && sp.earned[i]
      const grp = trophyGroups[i]
      const light = trophyLights[i]
      const mat = own ? new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.18, metalness: 0.92 }) : darkTrophyMat
      grp.children.forEach((c) => {
        if (c.isMesh) c.material = mat
        if (c.children) c.children.forEach((cc) => (cc.material = mat))
      })
      light.intensity = own ? (3.2 + i * 1.0) : 0
    })

    gemSockets.forEach((gem, idx) => {
      const on = sp && sp.earned && sp.earned[idx]
      gem.material = on
        ? new THREE.MeshStandardMaterial({ color: gemColors[idx], roughness: 0.15, metalness: 0.3, emissive: gemColors[idx], emissiveIntensity: 0.6 })
        : new THREE.MeshStandardMaterial({ color: 0x30244d, roughness: 0.6 })
    })

    // 포탈이 열리는 조건은 이제 "8개국 전 스테이지 클리어"(후원 트로피와 무관). getSpaceGate 가 없으면 예전처럼 트로피 4개
    const gate = getSpaceGate ? getSpaceGate() : null
    const open = gate ? gate.open : allOwn
    portalOpen = open
    lockMesh.visible = !open
    portalLight.intensity = open ? 4.5 : 0.8
    portalLight.color.setHex(open ? 0xffd54a : 0x7b4dff)
    templeBadge.textContent = open ? '✨ 차원 포탈 개방!' : gate ? `🏛️ 고대 신전 (${gate.cleared}/${gate.total})` : `🏛️ 고대 신전 (${gotN}/4)`
    templeBadge.className = `isle-temple-badge${open ? ' active' : ''}`
    if (gate) {
      gateGems.forEach((g, k) => {
        const c = gate.countries[k]
        const f = c && c.total ? c.cleared / c.total : 0
        g.fraction = f
        g.mesh.material = f > 0
          ? new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.15, metalness: 0.3, emissive: g.color, emissiveIntensity: 0.15 + 0.85 * f })
          : new THREE.MeshStandardMaterial({ color: 0x30244d, roughness: 0.6 })
        const sc = 0.55 + 0.75 * f
        g.holder.scale.setScalar(sc)
      })
      const tf = gate.total ? gate.cleared / gate.total : 0
      gateRing.material.opacity = 0.12 + 0.7 * tf
      gateBeam.visible = open
    }
  }

  applySupportState(getSupport())

  function drawPortalTexture(allOwn) {
    portalClock += 0.04
    portalCtx.clearRect(0, 0, 256, 256)
    const cx = 128
    const cy = 128

    if (allOwn) {
      const g = portalCtx.createRadialGradient(cx, cy, 10, cx, cy, 120)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(0.3, '#ffd54a')
      g.addColorStop(0.65, '#ff5d8f')
      g.addColorStop(0.85, '#6ee7b7')
      g.addColorStop(1, '#3b82f6')
      portalCtx.fillStyle = g
      portalCtx.beginPath()
      portalCtx.arc(cx, cy, 120, 0, Math.PI * 2)
      portalCtx.fill()

      portalCtx.save()
      portalCtx.translate(cx, cy)
      portalCtx.rotate(portalClock)
      for (let r = 0; r < 5; r++) {
        portalCtx.beginPath()
        portalCtx.arc(0, 0, 30 + r * 18, (r * Math.PI) / 2.5, (r * Math.PI) / 2.5 + Math.PI)
        portalCtx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
        portalCtx.lineWidth = 4
        portalCtx.stroke()
      }
      portalCtx.restore()
    } else {
      const g = portalCtx.createRadialGradient(cx, cy, 10, cx, cy, 120)
      g.addColorStop(0, '#7b4dff')
      g.addColorStop(0.4, '#3a1f6e')
      g.addColorStop(0.8, '#1d1436')
      g.addColorStop(1, '#0e081c')
      portalCtx.fillStyle = g
      portalCtx.beginPath()
      portalCtx.arc(cx, cy, 120, 0, Math.PI * 2)
      portalCtx.fill()

      portalCtx.save()
      portalCtx.translate(cx, cy)
      portalCtx.rotate(portalClock * 0.4)
      for (let r = 0; r < 3; r++) {
        portalCtx.beginPath()
        portalCtx.arc(0, 0, 40 + r * 25, 0, Math.PI * 1.2)
        portalCtx.strokeStyle = 'rgba(167, 139, 250, 0.45)'
        portalCtx.lineWidth = 3
        portalCtx.stroke()
      }
      portalCtx.restore()
    }
    portalTex.needsUpdate = true
  }

  // 12. 메인 렌더 루프
  let lastTime = performance.now()

  function animate(now) {
    if (dead) return
    animId = requestAnimationFrame(animate)

    const delta = Math.min((now - lastTime) / 1000, 0.1)
    lastTime = now

    clouds.forEach((cg, idx) => {
      cg.position.x += delta * (0.8 + idx * 0.3)
      if (cg.position.x > 32) cg.position.x = -32
    })

    // 4대 트로피 역동적 애니메이션
    trophyGroups.forEach((grp, idx) => {
      grp.rotation.y += delta * (1.1 + idx * 0.25)
    })

    if (crownSpinObject) {
      crownSpinObject.rotation.y += delta * 1.8
    }

    diamondDynamicObjects.forEach((d) => {
      d.ringOuter.rotation.x += delta * 1.4
      d.ringOuter.rotation.y += delta * 0.8
      d.ringInner.rotation.y += delta * 1.8
      d.ringInner.rotation.z += delta * 1.2
      d.crystalCore.rotation.x += delta * 1.2
      d.crystalCore.rotation.y += delta * 1.6
      d.shardGroup.rotation.y += delta * 2.2
    })

    const sp = getSupport()
    const allOwn = portalOpen
    drawPortalTexture(allOwn)
    gateClock += delta
    gateGroup.rotation.y += delta * 0.3
    gateGems.forEach((g, k) => {
      g.mesh.rotation.y += delta * (g.fraction >= 1 ? 2.2 : 0.8)
      g.holder.position.y = Math.sin(gateClock * 1.2 + k) * 0.35
    })
    if (gateBeam.visible) gateBeam.material.opacity = 0.22 + Math.sin(gateClock * 2) * 0.08

    let mx = joyVec.x
    let mz = joyVec.y
    if (keys.left) mx -= 1
    if (keys.right) mx += 1
    if (keys.up) mz -= 1
    if (keys.down) mz += 1

    const manualInputLen = Math.hypot(mx, mz)
    const isManual = joyActive || manualInputLen > 0.08

    let walkX = 0
    let walkZ = 0
    let moveSpeed = 10.5
    let activeMoving = false

    if (isManual) {
      manualIdleTime = 0
      wanderWaitTime = 0

      // 카메라 수평 Forward / Right 벡터 (camYaw 기준 절대 삼각함수 공식)
      // camera -> target: (-sin(camYaw), -cos(camYaw))
      // camera right: (cos(camYaw), -sin(camYaw))
      const fwdX = -Math.sin(camYaw)
      const fwdZ = -Math.cos(camYaw)
      const rightX = Math.cos(camYaw)
      const rightZ = -Math.sin(camYaw)

      // 조이스틱: mx (+우, -좌), mz (+하, -상)
      const normRight = mx / Math.max(1, manualInputLen)
      const normFwd = -mz / Math.max(1, manualInputLen) // 상(+1) / 하(-1)

      walkX = rightX * normRight + fwdX * normFwd
      walkZ = rightZ * normRight + fwdZ * normFwd
      activeMoving = true
    } else {
      manualIdleTime += delta
      if (manualIdleTime > 2.2) {
        if (wanderWaitTime > 0) {
          wanderWaitTime -= delta
          activeMoving = false
        } else {
          const wp = WANDER_POINTS[wanderIdx]
          const dx = wp.x - charGroup.position.x
          const dz = wp.z - charGroup.position.z
          const dist = Math.hypot(dx, dz)
          if (dist < 1.1) {
            wanderWaitTime = 2.4 + Math.random() * 1.5
            showBubble(wp.say, 2200)
            wanderIdx = (wanderIdx + 1) % WANDER_POINTS.length
            activeMoving = false
          } else {
            walkX = dx / dist
            walkZ = dz / dist
            moveSpeed = 4.8
            activeMoving = true
          }
        }
      }
    }

    if (activeMoving) {
      let nextX = charGroup.position.x + walkX * moveSpeed * delta
      let nextZ = charGroup.position.z + walkZ * moveSpeed * delta

      // 1. 트로피 전시대 4개 원형 충돌 판정 (외곽 슬라이딩)
      PEDESTAL_COORDS.forEach((p) => {
        const dx = nextX - p.x
        const dz = nextZ - p.z
        const dist = Math.hypot(dx, dz)
        const colRadius = 2.05 // 대리석 기둥 받침대 반경(1.7m) + 캐릭터 반경(0.35m)
        if (dist < colRadius && dist > 0.001) {
          nextX = p.x + (dx / dist) * colRadius
          nextZ = p.z + (dz / dist) * colRadius
        }
      })

      // 2. 신전 대리석 기둥 4개 충돌 판정
      const templeCols = [
        { x: -5.2, z: -15.5 },
        { x: -5.2, z: -21.5 },
        { x: 5.2, z: -15.5 },
        { x: 5.2, z: -21.5 },
      ]
      templeCols.forEach((col) => {
        const dx = nextX - col.x
        const dz = nextZ - col.z
        const dist = Math.hypot(dx, dz)
        const colRadius = 1.15
        if (dist < colRadius && dist > 0.001) {
          nextX = col.x + (dx / dist) * colRadius
          nextZ = col.z + (dz / dist) * colRadius
        }
      })

      // 3. 신전 포탈 뒷벽 및 제단 후방 이탈 방지 한계선
      if (nextZ < -18.8 && Math.abs(nextX) < 3.2) {
        nextZ = -18.8
      }

      // 4. 섬 전체 외곽 충돌 한계선 (바다 추락 방지)
      const centerDist = Math.hypot(nextX, nextZ + 3)
      if (centerDist > 20.2) {
        const factor = 20.2 / centerDist
        nextX *= factor
        nextZ = (nextZ + 3) * factor - 3
      }
      if (nextZ < -20.5) nextZ = -20.5

      charGroup.position.x = nextX
      charGroup.position.z = nextZ

      const targetGroundY = getGroundY(charGroup.position.x, charGroup.position.z) + 0.08
      charGroup.position.y = THREE.MathUtils.lerp(charGroup.position.y, targetGroundY, 0.35)

      walkClock += delta * (isManual ? 14 : 9)
      charBody.position.y = Math.abs(Math.sin(walkClock)) * 0.18
      charBody.rotation.z = Math.sin(walkClock) * 0.06

      const targetAngle = Math.atan2(walkX, walkZ)
      charGroup.rotation.y = lerpAngle(charGroup.rotation.y, targetAngle, 0.22)
    } else {
      idleClock += delta * 3.2
      const targetGroundY = getGroundY(charGroup.position.x, charGroup.position.z) + 0.08
      charGroup.position.y = THREE.MathUtils.lerp(charGroup.position.y, targetGroundY, 0.35)
      charBody.position.y = Math.max(0, Math.sin(idleClock) * 0.035)
      charBody.rotation.z = 0
    }

    // 13. 손가락 스크롤 오빗 카메라 보간
    camYaw = THREE.MathUtils.lerp(camYaw, targetYaw, 0.14)
    camPitch = THREE.MathUtils.lerp(camPitch, targetPitch, 0.14)
    camDist = THREE.MathUtils.lerp(camDist, targetDist, 0.14)

    const lookTarget = new THREE.Vector3(charGroup.position.x, charGroup.position.y + 1.6, charGroup.position.z)
    const hDist = camDist * Math.cos(camPitch)
    const vDist = camDist * Math.sin(camPitch)

    const camX = lookTarget.x + Math.sin(camYaw) * hDist
    const camY = lookTarget.y + vDist
    const camZ = lookTarget.z + Math.cos(camYaw) * hDist

    camera.position.set(camX, camY, camZ)
    camera.lookAt(lookTarget)

    // 3D 좌표 -> HTML 스크린 투영 (이름표 & 말풍선)
    const curW = container.clientWidth || 430
    const curH = container.clientHeight || 640

    const charScreenPos = charGroup.position.clone()
    charScreenPos.y += 2.4
    charScreenPos.project(camera)
    const scrX = ((charScreenPos.x + 1) / 2) * curW
    const scrY = ((-charScreenPos.y + 1) / 2) * curH

    // 화면 경계 안전 클램핑
    const padX = 56
    const clampedX = Math.max(padX, Math.min(curW - padX, scrX))
    const clampedY = Math.max(26, Math.min(curH - 42, scrY))
    charTag.style.left = `${clampedX}px`
    charTag.style.top = `${clampedY}px`

    const bPadX = 72
    const bClampedX = Math.max(bPadX, Math.min(curW - bPadX, scrX))
    const bClampedY = Math.max(18, Math.min(curH - 75, scrY - 36))
    bubbleEl.style.left = `${bClampedX}px`
    bubbleEl.style.top = `${bClampedY}px`

    // 전시대 4개 3D 뱃지 태그 투영
    PEDESTAL_COORDS.forEach((p, i) => {
      const pos = new THREE.Vector3(p.x, p.y + 4.2, p.z)
      pos.project(camera)
      const bx = ((pos.x + 1) / 2) * curW
      const by = ((-pos.y + 1) / 2) * curH
      const el = pedestalBadges[i]
      if (pos.z < 1) {
        const cBx = Math.max(55, Math.min(curW - 55, bx))
        el.style.display = 'block'
        el.style.left = `${cBx}px`
        el.style.top = `${by}px`
      } else {
        el.style.display = 'none'
      }
    })

    // 신전 포탈 3D 뱃지 태그 투영
    const tPos = new THREE.Vector3(TEMPLE_POS_3D.x, TEMPLE_POS_3D.y + 7.4, TEMPLE_POS_3D.z)
    tPos.project(camera)
    const tx = ((tPos.x + 1) / 2) * curW
    const ty = ((-tPos.y + 1) / 2) * curH
    if (tPos.z < 1) {
      const cTx = Math.max(80, Math.min(curW - 80, tx))
      templeBadge.style.display = 'block'
      templeBadge.style.left = `${cTx}px`
      templeBadge.style.top = `${ty}px`
    } else {
      templeBadge.style.display = 'none'
    }

    checkProximity(sp, allOwn)

    renderer.render(scene, camera)
  }

  function checkProximity(sp, allOwn) {
    const cx = charGroup.position.x
    const cz = charGroup.position.z

    let foundTrophy = -1
    PEDESTAL_COORDS.forEach((p, i) => {
      const dist = Math.hypot(cx - p.x, cz - p.z)
      if (dist < 2.8) foundTrophy = i
    })

    const templeDist = Math.hypot(cx - TEMPLE_POS_3D.x, cz - (TEMPLE_POS_3D.z + 2.5))
    const isNearTemple = templeDist < 3.8
    // 포탈이 열려 있으면 문 앞(2.2m 안)까지 가기만 해도 바로 들어간다. 한 번 들어간 뒤에는 멀어졌다 와야 다시 켜진다
    if (templeDist > 5) portalAuto = true
    else if (allOwn && portalAuto && templeDist < 2.2) { portalAuto = false; if (onNearTemple) onNearTemple(true) }

    if (foundTrophy >= 0) {
      const p = PEDESTAL_COORDS[foundTrophy]
      actionBtn.hidden = false
      actionBtn.style.display = 'flex'
      actionBtn.className = 'isle-action-btn active'
      actionBtn.innerHTML = `<span>🔍 ${p.name} 보기</span>`
      actionBtn.onclick = () => {
        const own = sp && sp.earned && sp.earned[foundTrophy]
        if (onNearTrophy) onNearTrophy(foundTrophy, own)
      }
      nearTrophyIndex = foundTrophy
      nearTempleState = false
    } else if (isNearTemple) {
      actionBtn.hidden = false
      actionBtn.style.display = 'flex'
      if (allOwn) {
        actionBtn.className = 'isle-action-btn portal-ready active'
        actionBtn.innerHTML = '<span>🌀 포탈로 뛰어들기!</span>'
        actionBtn.onclick = () => {
          if (onNearTemple) onNearTemple(true)
        }
      } else {
        actionBtn.className = 'isle-action-btn active'
        actionBtn.innerHTML = '<span>🔒 신전 조사하기</span>'
        actionBtn.onclick = () => {
          if (onNearTemple) onNearTemple(false)
        }
      }
      nearTempleState = true
      nearTrophyIndex = -1
    } else {
      // 아무것도 가까이 없을 때 확실하게 숨김 (display: none 강제)
      actionBtn.hidden = true
      actionBtn.style.display = 'none'
      actionBtn.className = 'isle-action-btn'
      if (nearTrophyIndex >= 0 && onLeaveTrophy) onLeaveTrophy()
      if (nearTempleState && onLeaveTemple) onLeaveTemple()
      nearTrophyIndex = -1
      nearTempleState = false
    }
  }

  animId = requestAnimationFrame(animate)

  // 14. ResizeObserver를 통한 정밀 해상도 추종
  function handleResize() {
    if (dead) return
    const nw = Math.max(320, container.clientWidth || 430)
    const nh = Math.max(480, container.clientHeight || 640)
    camera.aspect = nw / nh
    // 세로(폰) 화면: 섬 좌우(신전·트로피 약 19m)가 잘리지 않게 시야각을 넓히고 기본 거리를 맞춘다. 사용자가 핀치로 직접 조절했으면 건드리지 않는다
    camera.fov = camera.aspect < 0.85 ? 62 : 46
    camera.updateProjectionMatrix()
    if (!userZoomed) {
      const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)
      const fit = Math.max(17.5, Math.min(30, 10.5 / Math.tan(hHalf)))
      targetDist = fit; if (!fitOnce) { camDist = fit; fitOnce = true }
    }
    renderer.setSize(nw, nh)
  }

  const ro = new ResizeObserver(() => handleResize())
  ro.observe(container)
  setTimeout(handleResize, 50)
  setTimeout(handleResize, 300)

  window.addEventListener('resize', handleResize)

  return {
    updateSupport(sp) {
      applySupportState(sp)
    },
    popBubble(text) {
      showBubble(text)
    },
    cheer() {
      walkClock = 0
      showBubble('🎉 얏호!')
    },
    // 2026-11-21: 아래 진행도 패널이 펼쳐지면 화면 위로 투영되는 전시대 뱃지들이 그 패널 글자와 겹쳐 보인다는
    // 신고 — 패널이 열려 있는 동안은 뱃지들을 숨긴다(어차피 패널을 읽는 중엔 트로피를 누를 일도 없다)
    setBadgesHidden(hidden) {
      for (const el of pedestalBadges) el.classList.toggle('isle-badge-hide', hidden)
      templeBadge.classList.toggle('isle-badge-hide', hidden)
      charTag.classList.toggle('isle-badge-hide', hidden) // 2026-11-22: 닉네임 태그도 패널 펼칠 때 같이 숨김(패널 글자와 겹쳐 보이던 문제)
    },
    destroy() {
      dead = true
      if (animId) cancelAnimationFrame(animId)
      ro.disconnect()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      joyWrap.removeEventListener('pointerdown', onJoyPointerDown)
      joyWrap.removeEventListener('pointermove', updateJoyPos)
      joyWrap.removeEventListener('pointerup', onJoyPointerUp)
      joyWrap.removeEventListener('pointercancel', onJoyPointerUp)
      container.removeEventListener('pointerdown', onCanvasPointerDown)
      container.removeEventListener('pointermove', onCanvasPointerMove)
      container.removeEventListener('pointerup', onCanvasPointerUp)
      container.removeEventListener('pointercancel', onCanvasPointerUp)
      container.removeEventListener('wheel', onCanvasWheel)

      if (avatarDisposer) {
        try {
          avatarDisposer()
        } catch {}
      }

      uiOverlay.remove()
      renderer.dispose()
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement)
      }
    },
  }
}
