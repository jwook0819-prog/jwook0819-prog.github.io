// 집게: 가운데 허브(키네마틱) + 경첩(회전 관절)으로 매달린 곡선 발 3개(동적 물체)
// 각 발은 실물 집게처럼 길고 거의 곧게 내려오다 아래쪽에서 완만하게 안쪽으로 굽는다 (FINGER_SHAPE, 세그먼트 4개의 캡슐 충돌체).
// 허브는 진자 각도만큼 기울어진다 (키네마틱 회전 → 발·충돌체도 같이 기운다).
// 경첩 모터가 정해진 힘(CLAW_GRIP, 최대 CLAW_MAX_TORQUE)으로 발을 벌리고 오므린다 — 무작위 요소 없음.
// 물리만 만든다. 보이는 모양(크롬 집게·케이블·레일)은 src/visual/clawVisual.js 가 이 물체들을 따라 그린다
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import {
  HUB_TOP,
  FINGER_COUNT,
  FINGER_YAW,
  FINGER_SHAPE,
  FINGER_RADIUS,
  FINGER_MASS,
  FINGER_FRICTION,
  HINGE_RADIUS,
  HUB_RADIUS,
  HUB_HALF_H,
  CLAW_OPEN_ANGLE,
  CLAW_RELEASE_ANGLE,
  CLAW_OPEN_STIFFNESS,
  CLAW_GRIP,
  CLAW_DAMPING,
  CLAW_MAX_TORQUE,
  TOUCH_NORMAL_Y,
  STEP,
  CLAW_NEAR_HALF_H,
  CLAW_NEAR_RADIUS,
  CLAW_NEAR_Y,
  HOME_WALL_MARGIN,
  EXIT_HOME_SHIFT,
  SWAY_CARRY_END_DAMP,
  BIN,
  MOVE_RANGE,
  WALL_CLEARANCE,
  CLAW_MIN_OPEN,
  SWAY_LENGTH,
  SWAY_LENGTH_GROW,
  SWAY_LAG,
  SWAY_CALM_DAMP,
  SWAY_ACC_MAX,
  SWAY_MAX,
  SWAY_MAX_DROP,
  SWAY_EXIT_RADIUS,
  PLUNGER_BOTTOM,
  SPEED,
  GRIP_CARRY_END,
  GRIP_TIP_ASSIST_G,
  GRIP_TIP_ASSIST_LIFT,
  GRIP_TIP_FRICTION_BOOST,
  GRIP_TIP_ASSIST_MIN_F,
  GRAVITY_Y,
  CLAW_YAW_SPEED,
} from './config.js'
import { GROUP, EXIT_POS } from './machine.js'
import { TUNE, angleScale } from './tuning.js'

export const HINGE_Y = -HUB_HALF_H + 0.03 // 경첩 높이 (허브 중심 기준)
const UP = new THREE.Vector3(0, 1, 0)
// 아래 링크 암 보조 충돌체 (발 몸체 기준 [안쪽 거리, 높이]): 링크가 발에 붙는 점 Q → 허브 아래면 근처. 그림(clawVisual.js Q_LOCAL)과 같은 Q
const LINK_Q = [0.06, -0.4]
const LINK_END = [-0.08, -0.01]
const LINK_RADIUS = 0.025

// i 번째 발이 향하는 방향 (rad)
// n: 발 개수 (기본 3. 4발 집게는 4 → 90° 간격, 같은 FINGER_YAW 에서 시작)
const fingerYaw = (i, n = FINGER_COUNT) => FINGER_YAW + (i * Math.PI * 2) / n

// 발을 angle 만큼 벌렸을 때 집게가 허브 중심에서 각 방향(+x, -x, +z, -z)으로 차지하는 최대 거리
// (발 두께·허브 포함). 발 모양 꺾은선의 꼭짓점만 보면 된다 (선분은 꼭짓점 사이에 있으므로)
export function clawReach(angle, yaw = 0, n = FINGER_COUNT) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const r = { px: HUB_RADIUS, nx: HUB_RADIUS, pz: HUB_RADIUS, nz: HUB_RADIUS }
  for (let i = 0; i < n; i++) {
    const a = fingerYaw(i, n) - yaw
    for (const [d, y] of FINGER_SHAPE) {
      const out = HINGE_RADIUS + d * c - y * s // 경첩 축으로 angle 만큼 돌린 뒤 허브 중심에서의 바깥 거리
      const x = out * Math.cos(a)
      const z = out * Math.sin(a)
      r.px = Math.max(r.px, x + FINGER_RADIUS)
      r.nx = Math.max(r.nx, -x + FINGER_RADIUS)
      r.pz = Math.max(r.pz, z + FINGER_RADIUS)
      r.nz = Math.max(r.nz, -z + FINGER_RADIUS)
    }
  }
  return r
}

// 발 하나(방향 a)가 허브 (hx, hz)에서 유리벽 안쪽면까지 WALL_CLEARANCE 를 남기고 벌릴 수 있는 최대 각도.
// 벽 쪽을 향한 발만 덜 벌어지고, 나머지 발은 그대로 벌어진다 (유리에 닿은 것처럼). 무작위 없음.
const JOINT_MAX = CLAW_RELEASE_ANGLE + 0.2 // 벽에서 멀 때의 경첩 한계
// q: 허브 기울기(쿼터니언, 없으면 똑바로). 기울면 발 끝이 기운 쪽으로 더 나간다 (허브 중심을 축으로 회전)
const _v = new THREE.Vector3()
function fingerFits(a, hx, hz, angle, q) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const lim = BIN - WALL_CLEARANCE - FINGER_RADIUS
  for (const [d, y] of FINGER_SHAPE) {
    const out = HINGE_RADIUS + d * c - y * s
    _v.set(out * Math.cos(a), HINGE_Y + d * s + y * c, out * Math.sin(a))
    if (q) _v.applyQuaternion(q)
    if (Math.abs(hx + _v.x) > lim || Math.abs(hz + _v.z) > lim) return false
  }
  return true
}
export function fingerMaxAngle(a0, hx, hz, q = null, yaw = 0) {
  const a = a0 - yaw // yaw: 집게 몸통 회전(three.js Y축 +회전 = 방향각 a 가 줄어드는 쪽) (0 이면 기존과 같다)
  if (fingerFits(a, hx, hz, JOINT_MAX, q)) return JOINT_MAX
  let lo = 0
  let hi = JOINT_MAX
  for (let k = 0; k < 12; k++) {
    const m = (lo + hi) / 2
    if (fingerFits(a, hx, hz, m, q)) lo = m
    else hi = m
  }
  return lo
}
// 허브가 (hx, hz) 에서 기울기 q 일 때 모든 발이 최소 CLAW_MIN_OPEN 만큼은 벽 안에서 벌어질 수 있는지
function tiltFitsWalls(hx, hz, q, yaw = 0, n = FINGER_COUNT) {
  for (let i = 0; i < n; i++) if (!fingerFits(fingerYaw(i, n) - yaw, hx, hz, CLAW_MIN_OPEN, q)) return false
  return true
}
const DOWN = new THREE.Vector3(0, -1, 0)
// 허브 오프셋 (ox, oz), 진자 길이 L → 허브 기울기: 허브 아래쪽 축이 "캐리지 → 허브" 방향(케이블 방향)을 향하게
function tiltQuat(ox, oz, L, out = new THREE.Quaternion()) {
  const y = -Math.sqrt(Math.max(L * L - ox * ox - oz * oz, 1e-6))
  _v.set(ox * TUNE.tilt, y, oz * TUNE.tilt).normalize() // TUNE.tilt: 허브 기울기 배율
  return out.setFromUnitVectors(DOWN, _v)
}

// 조이스틱으로 움직일 수 있는 허브 중심 범위: 벽에 붙어도 모든 발을 최소 CLAW_MIN_OPEN 만큼은 벌릴 수 있는 곳까지
const MIN_REACH = clawReach(CLAW_MIN_OPEN)
export const MOVE_LIMIT = {
  minX: Math.max(-MOVE_RANGE, -BIN + MIN_REACH.nx + WALL_CLEARANCE),
  maxX: Math.min(MOVE_RANGE, BIN - MIN_REACH.px - WALL_CLEARANCE),
  minZ: Math.max(-MOVE_RANGE, -BIN + MIN_REACH.nz + WALL_CLEARANCE),
  maxZ: Math.min(MOVE_RANGE, BIN - MIN_REACH.pz - WALL_CLEARANCE),
}
export const clampToMoveLimit = (x, z) => ({
  x: Math.max(MOVE_LIMIT.minX, Math.min(MOVE_LIMIT.maxX, x)),
  z: Math.max(MOVE_LIMIT.minZ, Math.min(MOVE_LIMIT.maxZ, z)),
})

// 출구 위 대기·놓는 위치 = 출구 구멍 정중앙 (발 끝이 벽에 붙을 때만 안쪽으로 당김) (이동 범위 안).
// 놓을 때 벌린(CLAW_RELEASE_ANGLE = 잡기 전 벌림 수준) 발 끝이 유리벽에서 HOME_WALL_MARGIN 이상 떨어지도록 계산한다 (벌려도 벽에 안 닿음)
const REL_REACH = clawReach(CLAW_RELEASE_ANGLE)
export const CLAW_HOME = clampToMoveLimit(
  Math.min(EXIT_POS.x - EXIT_HOME_SHIFT, BIN - REL_REACH.px - HOME_WALL_MARGIN),
  Math.min(EXIT_POS.z - EXIT_HOME_SHIFT, BIN - REL_REACH.pz - HOME_WALL_MARGIN),
)

function axisAngleQuat(axis, angle) {
  const s = Math.sin(angle / 2)
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(angle / 2) }
}

// ---------- 흔들림 = 2축 진자 (docs/CLAW_MECHANICS.md 3-1) ----------
// hub.x/z 는 "캐리지 위치"(조이스틱·출구 이동이 바꾸는 값). 허브는 캐리지 아래 길이 L 의 진자 끝에 있다.
// 축(x, z)마다 각도 θ:  θ'' = -(g'/L)·sinθ - 2ζω·θ' - SWAY_GAIN·(a/L)·cosθ   (a = 부드럽게 한 캐리지 가속도)
// 허브 = 캐리지 + L·sinθ. 키네마틱 허브를 매 단계 그 위치로 옮기므로 흔들리는 속도가 발·인형에 전달된다.
// g' 는 대기 높이(L = SWAY_LENGTH)에서 주기가 SWAY_PERIOD 가 되게 정한다. 무작위 없음.
const swayG = () => ((2 * Math.PI) / TUNE.period) ** 2 * SWAY_LENGTH // 주기·감쇠 등은 tuning.js 의 TUNE 값을 매 단계 읽는다 (테스트 빌드 패널에서 실시간 변경)
const SWAY_FILTER = 1 - Math.exp(-STEP / SWAY_LAG)
const swayZeta = (m) => ({ move: TUNE.damp, drop: TUNE.dropDamp, carry: TUNE.carryDamp, carryEnd: SWAY_CARRY_END_DAMP, calm: SWAY_CALM_DAMP })[m]
export const swayLength = (y, top = HUB_TOP) => SWAY_LENGTH + Math.max(0, top - y) * SWAY_LENGTH_GROW // top: 그 스테이지의 대기 높이
function newSway(p) {
  return { p, f: 0, pf: 0, th: 0, w: 0 } // p: 이전 캐리지 위치, f: 부드러운 속도, pf: 이전 f, th: 각도, w: 각속도
}

// fingerCount0: 발 개수(기본 3 = 0~3단계 집게, 4 = 4발 집게). 도중에 setFingerCount 로 바꿀 수 있다
export function createClaw(world, scene, startX, startZ, hubTop0 = HUB_TOP, fingerCount0 = FINGER_COUNT) {
  let count = fingerCount0 === 4 ? 4 : FINGER_COUNT
  let hubTop = hubTop0 // 집게 대기 높이 (스테이지마다 다를 수 있음: setHubTop)
  const hub = { x: startX, y: hubTop, z: startZ }
  const phys = { x: startX, z: startZ } // 허브가 실제로 있는 x·z (흔들림 포함, 벽 여유 안)
  const tilt = new THREE.Quaternion() // 허브 기울기 (진자 각도). 키네마틱 허브에 그대로 건다
  const tiltTry = new THREE.Quaternion()
  const yawQ = new THREE.Quaternion() // 몸통 회전(수직축). 허브 자세 = tilt · yawQ (먼저 수직축으로 돌리고 진자 기울기)
  const hubQ = new THREE.Quaternion()
  let yaw = 0 // 현재 각도 (rad, 제한 없음, ±2π 로 정규화). 목표 yawTarget 으로 CLAW_YAW_SPEED 이하로 움직인다
  let yawTarget = 0
  const swayX = newSway(startX)
  const swayZ = newSway(startZ)
  let swayMode = 'move' // 'move' 이동·정지 / 'drop' 하강 / 'carry' 잡고 출구로 이동 / 'carryEnd' 출구 도착 직전 / 'calm' 닫힘·상승 (감쇠비와 상한이 다르다)
  let gripPower = 1 // 쥐는 힘 시간 곡선 값 (sequence.js 가 정함, 0~1)
  let gripScale = 1 // 스테이지별 배율 (stage.gripScale)
  let gripDist = 1 // 잡은 지점~출구 거리 배율 (sequence.js 가 닫기 직전에 정함)

  function swayAxis(a, pivot, L, om, zeta) {
    const vCmd = (pivot - a.p) / STEP
    a.p = pivot
    a.f += (vCmd - a.f) * SWAY_FILTER
    const acc = Math.max(-SWAY_ACC_MAX, Math.min(SWAY_ACC_MAX, (a.f - a.pf) / STEP))
    a.pf = a.f
    a.w += (-om * om * Math.sin(a.th) - 2 * zeta * om * a.w - (TUNE.gain * acc * Math.cos(a.th)) / L) * STEP
    a.th += a.w * STEP
  }

  // 축의 허브 오프셋을 off 로 맞춘다 (상한·벽에 걸렸을 때). 그 방향으로 가던 각속도는 0
  function pinAxis(a, off, L) {
    a.th = Math.asin(Math.max(-1, Math.min(1, off / L)))
    if (a.w * a.th > 0) a.w = 0
  }

  function swayStep() {
    const L = swayLength(hub.y, hubTop)
    const om = Math.sqrt(swayG() / L)
    swayAxis(swayX, hub.x, L, om, swayZeta(swayMode))
    swayAxis(swayZ, hub.z, L, om, swayZeta(swayMode))
    // ① 각도 상한 (두 축을 합친 기울기 기준)
    const r = Math.hypot(swayX.th, swayZ.th)
    if (r > TUNE.maxAngle) {
      const k = TUNE.maxAngle / r
      const ux = swayX.th / r
      const uz = swayZ.th / r
      const wr = swayX.w * ux + swayZ.w * uz // 바깥쪽 각속도는 버린다
      if (wr > 0) {
        swayX.w -= wr * ux
        swayZ.w -= wr * uz
      }
      swayX.th *= k
      swayZ.th *= k
    }
    // ② 오프셋 상한: 이동 SWAY_MAX / 하강 SWAY_MAX_DROP, 출구 위 대기점 근처는 절반
    let cap = (swayMode === 'drop' ? SWAY_MAX_DROP : SWAY_MAX) * angleScale()
    if (Math.hypot(hub.x - CLAW_HOME.x, hub.z - CLAW_HOME.z) < SWAY_EXIT_RADIUS) cap *= 0.5
    let ox = L * Math.sin(swayX.th)
    let oz = L * Math.sin(swayZ.th)
    const d = Math.hypot(ox, oz)
    if (d > cap) {
      ox *= cap / d
      oz *= cap / d
      pinAxis(swayX, ox, L)
      pinAxis(swayZ, oz, L)
    }
    // ③ 벽 여유: 허브가 이동 범위 밖으로 나가지 않게 자르고, 잘린 축은 진자도 그 자리에 멈춘다
    let p = clampToMoveLimit(hub.x + ox, hub.z + oz)
    if (Math.abs(p.x - hub.x - ox) > 1e-9) {
      swayX.th = Math.asin(Math.max(-1, Math.min(1, (p.x - hub.x) / L)))
      swayX.w = 0
    }
    if (Math.abs(p.z - hub.z - oz) > 1e-9) {
      swayZ.th = Math.asin(Math.max(-1, Math.min(1, (p.z - hub.z) / L)))
      swayZ.w = 0
    }
    // ④ 기울기 반영 벽 여유: 기울면 발 끝이 기운 쪽으로 더 나간다. 벽에 걸리면 흔들림(오프셋·기울기)을 줄인다
    ox = p.x - hub.x
    oz = p.z - hub.z
    for (let k = 0; k < 12 && !tiltFitsWalls(p.x, p.z, tiltQuat(ox, oz, L, tiltTry), yaw, count); k++) {
      ox *= 0.8
      oz *= 0.8
      pinAxis(swayX, ox, L)
      pinAxis(swayZ, oz, L)
      swayX.w *= 0.85 // 벽에 닿으면 진자 속도도 깎는다 (벽 근처에서만 작동. 벽 반대쪽 움직임은 자유)
      swayZ.w *= 0.85
      p = { x: hub.x + ox, z: hub.z + oz }
    }
    // ⑤ 몸통이 돌아간 상태: 돌아간 발 끝이 벽에 닿지 않게 허브를 안쪽으로 당긴다 (yaw 0 이면 건너뜀 → 기존 동작 그대로)
    if (yaw !== 0) {
      const rr = clawReach(CLAW_MIN_OPEN, yaw, count)
      p = {
        x: Math.max(-BIN + rr.nx + WALL_CLEARANCE, Math.min(BIN - rr.px - WALL_CLEARANCE, p.x)),
        z: Math.max(-BIN + rr.nz + WALL_CLEARANCE, Math.min(BIN - rr.pz - WALL_CLEARANCE, p.z)),
      }
    }
    phys.x = p.x
    phys.z = p.z
    tiltQuat(p.x - hub.x, p.z - hub.z, L, tilt)
  }

  // 몸통 회전 한 단계: 목표로 최대 속도 이하로 이동 → 수직축 쿼터니언
  function yawStep() {
    const dmax = CLAW_YAW_SPEED * STEP
    yaw += Math.max(-dmax, Math.min(dmax, yawTarget - yaw))
    // 제한 없이 계속 회전: 숫자가 커지지 않게 현재 각도와 목표를 같은 2π 배수만큼 함께 줄인다 (자세는 그대로)
    if (Math.abs(yaw) > Math.PI * 2) {
      const w = Math.sign(yaw) * Math.PI * 2 * Math.floor(Math.abs(yaw) / (Math.PI * 2))
      yaw -= w
      yawTarget -= w
    }
    yawQ.setFromAxisAngle(UP, yaw)
  }

  const hubBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(hub.x, hub.y, hub.z),
  )
  const hubCollider = world.createCollider(
    RAPIER.ColliderDesc.cylinder(HUB_HALF_H, HUB_RADIUS).setFriction(1.0).setCollisionGroups(GROUP.CLAW),
    hubBody,
  )

  // 가운데 플런저 막대(그림과 같은 길이): 허브 아래면에서 PLUNGER_BOTTOM 아래 끝(팁 포함)까지. 없으면 인형이 막대를 뚫고 올라와 보인다
  const PLUNGER_R = 0.05
  const plungerTop = -HUB_HALF_H
  const plungerBot = PLUNGER_BOTTOM - 0.08 // 팁 구슬 중심
  const plungerCollider = world.createCollider(
    RAPIER.ColliderDesc.capsule((plungerTop - plungerBot) / 2, PLUNGER_R)
      .setTranslation(0, (plungerTop + plungerBot) / 2, 0)
      .setFriction(1.0)
      .setCollisionGroups(GROUP.CLAW),
    hubBody,
  )

  // 접근 감지 센서 (물리 충돌 없음): 발 끝 둘레 + 발 끝 아래 CLAW_NEAR_MARGIN 까지. 안에 상품이 있으면 하강 속도를 줄여 첫 접촉 충격을 약하게 한다
  const sensor = world.createCollider(
    RAPIER.ColliderDesc.cylinder(CLAW_NEAR_HALF_H, CLAW_NEAR_RADIUS)
      .setSensor(true)
      .setTranslation(0, CLAW_NEAR_Y, 0)
      .setCollisionGroups((GROUP.CLAW & 0xffff0000) | (GROUP.PRODUCT >>> 16)),
    hubBody,
  )

  // ---------- 발 3개 ----------
  const fingers = []
  function buildFingers() {
  for (let i = 0; i < count; i++) {
    const a = fingerYaw(i, count)
    const radial = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    // 경첩 축(접선 방향). 이 축으로 + 회전하면 발이 바깥으로 벌어진다
    const axis = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
    const hinge = { x: radial.x * HINGE_RADIUS, y: HINGE_Y, z: radial.z * HINGE_RADIUS }

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(hub.x + hinge.x, hub.y + hinge.y, hub.z + hinge.z)
        .setRotation(axisAngleQuat(axis, Math.min(CLAW_OPEN_ANGLE, fingerMaxAngle(a, hub.x, hub.z))))
        .setAngularDamping(0.5)
        .setCanSleep(false),
    )

    const segCount = FINGER_SHAPE.length - 1
    const colliders = []
    for (let k = 0; k < segCount; k++) {
      const [r0, y0] = FINGER_SHAPE[k]
      const [r1, y1] = FINGER_SHAPE[k + 1]
      const p0 = radial.clone().multiplyScalar(r0).setY(y0)
      const p1 = radial.clone().multiplyScalar(r1).setY(y1)
      const mid = p0.clone().add(p1).multiplyScalar(0.5)
      const d = p1.clone().sub(p0)
      const len = d.length()
      const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())

      colliders.push(
        world.createCollider(
          RAPIER.ColliderDesc.capsule(len / 2, FINGER_RADIUS)
            .setTranslation(mid.x, mid.y, mid.z)
            .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
            .setMass(FINGER_MASS / segCount)
            .setFriction(FINGER_FRICTION)
            .setRestitution(0)
            .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
            .setCollisionGroups(GROUP.CLAW),
          body,
        ),
      )
    }

    // 아래 링크 암(그림의 허브 아래면 → 발 연결점)이 지나는 안쪽 구간의 보조 충돌체. 발 몸체 기준 연결점 Q(안쪽 0.06, 높이 -0.4)에서 허브 아래면 쪽 점으로.
    // 인형이 발 사이로 들어와 링크 암을 뚫고 보이는 것을 막는다 (질량 거의 0, 인형만 옆으로 밀어낸다)
    {
      const q0 = radial.clone().multiplyScalar(LINK_Q[0]).setY(LINK_Q[1])
      const q1 = radial.clone().multiplyScalar(LINK_END[0]).setY(LINK_END[1])
      const mid = q0.clone().add(q1).multiplyScalar(0.5)
      const d = q1.clone().sub(q0)
      const len = d.length()
      const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())
      colliders.push(
        world.createCollider(
          RAPIER.ColliderDesc.capsule(len / 2, LINK_RADIUS)
            .setTranslation(mid.x, mid.y, mid.z)
            .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
            .setMass(0.001)
            .setFriction(FINGER_FRICTION)
            .setRestitution(0)
            .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
            .setCollisionGroups(GROUP.CLAW),
          body,
        ),
      )
    }

    const joint = world.createImpulseJoint(
      RAPIER.JointData.revolute(hinge, { x: 0, y: 0, z: 0 }, { x: axis.x, y: axis.y, z: axis.z }),
      hubBody,
      body,
      true,
    )
    joint.setContactsEnabled(false)
    joint.setLimits(0, JOINT_MAX)
    joint.configureMotorModel(RAPIER.MotorModel.ForceBased)
    joint.setMotorMaxForce(CLAW_MAX_TORQUE)
    joint.configureMotorPosition(CLAW_OPEN_ANGLE, CLAW_OPEN_STIFFNESS, CLAW_DAMPING)

    // 발 모양 꼭짓점 (발 몸체 기준 좌표) — 테스트에서 발 끝이 벽 밖으로 나갔는지 검사할 때 쓴다
    const points = FINGER_SHAPE.map(([d, y]) => ({ x: radial.x * d, y, z: radial.z * d }))
    fingers.push({ body, joint, axis, hinge, colliders, points, yaw: a, target: CLAW_OPEN_ANGLE, k: CLAW_OPEN_STIFFNESS, force: CLAW_MAX_TORQUE, max: JOINT_MAX })
  }
  }
  buildFingers()

  updateLimits()

  // 발 하나의 현재 벌어진 각도 (rad, 0 = 완전히 닫힘)
  const fingerQ = new THREE.Quaternion()
  const fingerQ2 = new THREE.Quaternion()
  function fingerAngle(f) {
    // 허브(몸통 회전 yaw·진자 기울기 포함)에 대한 상대 회전에서 경첩 각도를 구한다. 월드 회전을 그대로 쓰면 몸통을 돌렸을 때 각도가 엉뚱하게(±2π 근처) 나오고 흔들려 기울 때도 값이 섞여, 벌어짐 감속이 괜히 켜져 하강이 느려졌다
    const qb = f.body.rotation()
    const qh = hubBody.rotation()
    fingerQ.set(qh.x, qh.y, qh.z, qh.w).invert().multiply(fingerQ2.set(qb.x, qb.y, qb.z, qb.w))
    return 2 * Math.atan2(fingerQ.x * f.axis.x + fingerQ.y * f.axis.y + fingerQ.z * f.axis.z, fingerQ.w)
  }

  // 경첩 모터의 목표 각도. 벌릴 때(open=true)는 강하게, 쥘 때는 CLAW_GRIP 으로
  // 벽 근처에서는 발마다 fingerMaxAngle 로 목표 각도와 경첩 한계를 줄인다 (발 끝이 유리 밖으로 나가지 않게)
  function applyMotor(f) {
    f.joint.configureMotorPosition(Math.min(f.target, f.max), f.k, CLAW_DAMPING)
    f.joint.setMotorMaxForce(f.force)
  }
  // 쥐는 힘 배율 (거리 × 시간 곡선 × 스테이지). 쥘 때의 강도(k)와 최대 토크 둘 다 이 배율이 곱해진다 — 벌릴 때는 영향 없음
  const gripMul = () => Math.max(0.05, gripDist * gripPower * gripScale)
  function setTarget(angle, open = false) {
    const m = open ? 1 : gripMul()
    for (const f of fingers) {
      f.target = angle
      f.open = open
      f.k = open ? CLAW_OPEN_STIFFNESS : CLAW_GRIP * m
      f.force = open ? CLAW_MAX_TORQUE : CLAW_MAX_TORQUE * m
      applyMotor(f)
    }
  }
  // 닫혀 있는 동안 힘 배율이 바뀌면 모터에 다시 건다 (변화가 작으면 건너뜀)
  let lastMul = 1
  function refreshGrip() {
    const m = gripMul()
    if (Math.abs(m - lastMul) < 0.004) return
    lastMul = m
    for (const f of fingers) {
      if (f.open) continue
      f.k = CLAW_GRIP * m
      f.force = CLAW_MAX_TORQUE * m
      applyMotor(f)
    }
  }
  // 허브 위치에 맞춰 발마다 벌릴 수 있는 최대 각도를 다시 계산해 경첩 한계로 건다
  function updateLimits() {
    for (const f of fingers) {
      const max = fingerMaxAngle(f.yaw, phys.x, phys.z, tilt, yaw)
      if (Math.abs(max - f.max) < 1e-4) continue
      f.max = max
      f.joint.setLimits(0, max)
      applyMotor(f)
    }
  }

  // 매 물리 단계 전에 호출: 진자를 한 단계 진행하고, 허브를 (캐리지 + 흔들림) 위치로 옮긴다 (발은 관절로 따라온다)
  function step() {
    swayStep()
    hubBody.setNextKinematicTranslation({ x: phys.x, y: hub.y, z: phys.z })
    yawStep()
    hubQ.copy(tilt).multiply(yawQ)
    hubBody.setNextKinematicRotation({ x: hubQ.x, y: hubQ.y, z: hubQ.z, w: hubQ.w })
    updateLimits()
  }

  // 흔들림 단계: 'move'(이동·정지) / 'drop'(하강, 흔들림 유지) / 'calm'(닫힘·상승, 빨리 가라앉힘)
  function setSwayMode(mode) {
    if (swayZeta(mode) !== undefined) swayMode = mode
  }

  // 집게를 (x, z) 대기 높이로 순간 이동하고 벌린 상태로 되돌린다 (흔들림도 0으로)
  function reset(x, z) {
    hub.x = x
    hub.y = hubTop
    hub.z = z
    Object.assign(swayX, newSway(x))
    Object.assign(swayZ, newSway(z))
    swayMode = 'move'
    gripPower = 1
    gripDist = 1
    lastMul = 1
    assistSet.clear()
    setFingerFriction(1)
    setSlip(false)
    restoreStuck()
    const p = clampToMoveLimit(x, z)
    phys.x = p.x
    phys.z = p.z
    tilt.identity()
    yaw = 0 // 스테이지 입장(reset) 때만 0 으로. 판이 끝난 뒤에는 각도를 유지한다
    yawTarget = 0
    yawQ.identity()
    hubQ.identity()
    hubBody.setTranslation({ x: phys.x, y: hubTop, z: phys.z }, true)
    hubBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
    hubBody.setNextKinematicTranslation({ x: phys.x, y: hubTop, z: phys.z })
    hubBody.setNextKinematicRotation({ x: 0, y: 0, z: 0, w: 1 })
    for (const f of fingers) {
      f.body.setTranslation({ x: phys.x + f.hinge.x, y: hubTop + f.hinge.y, z: phys.z + f.hinge.z }, true)
      f.body.setRotation(axisAngleQuat(f.axis, Math.min(CLAW_OPEN_ANGLE, fingerMaxAngle(f.yaw, phys.x, phys.z))), true)
      f.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      f.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }
    updateLimits()
    setTarget(CLAW_OPEN_ANGLE, true)
  }

  // 접촉 감지 (물리 한 단계마다 호출 가능, 하강·닫기·상승 중에 쓴다). 결과는 sensed 에 담긴다:
  //  push: 허브·발이 상품을 위에서(접촉면 기울기 ≥ TOUCH_NORMAL_Y) 누르는 반력 합계 (충격량 / STEP) — 하강을 늦추고 멈추는 기준
  //  spread: 인형에 밀려 발이 벽 쪽 한계 각도(fingerMaxAngle)를 넘어 벌어진 정도(rad) — 크면 더 눌러 내리지 않는다 (유리벽에 발이 파고드는 것 방지)
  //  floor: 발이 바닥(고정물) 위에 닿았거나 허브가 고정물에 닿음
  //  pressed: Map<상품 body handle, {f}> — 집게(허브·발)가 상품을 미는 힘 합계(f). 상품이 눌리고 있는지(크기 > 0)만 보는 용도
  const sensed = { push: 0, force: 0, floor: false, spread: 0, near: false, hubTouch: false, wallSpread: 0, pressed: new Map() }
  let parts = [hubCollider, plungerCollider, ...fingers.flatMap((f) => f.colliders)]
  // 발 개수를 바꾼다(3 ↔ 4): 옛 발을 월드에서 지우고 새로 만든다. fingers 배열은 같은 객체를 그대로 고쳐 쓴다. 호출한 뒤 reset() 으로 자리를 잡는다
  function setFingerCount(n) {
    const want = n === 4 ? 4 : FINGER_COUNT
    if (want === count) return
    for (const f of fingers) world.removeRigidBody(f.body)
    fingers.length = 0
    count = want
    buildFingers()
    parts = [hubCollider, plungerCollider, ...fingers.flatMap((f) => f.colliders)]
    assistSet.clear()
    updateLimits()
  }
  function sense() {
    sensed.push = 0
    sensed.force = 0
    sensed.floor = false
    sensed.spread = 0
    sensed.near = false
    sensed.hubTouch = false
    world.intersectionPairsWith(sensor, () => {
      sensed.near = true
    })
    sensed.wallSpread = 0
    for (const f of fingers) {
      const s = fingerAngle(f) - f.max
      sensed.spread = Math.max(sensed.spread, s)
      if (f.max < JOINT_MAX - 0.02) sensed.wallSpread = Math.max(sensed.wallSpread, s) // 유리벽 때문에 벌림 한계가 줄어든 발만
    }
    sensed.pressed.clear()
    for (const c of parts) {
      const isHub = c === hubCollider || c === plungerCollider
      world.contactPairsWith(c, (other) => {
        const body = other.parent()
        const fixed = body.isFixed()
        world.contactPair(c, other, (m) => {
          if (m.numSolverContacts() === 0) return
          const n = m.normal() // c → other 방향
          const ny = Math.abs(n.y)
          if (fixed) {
            if (isHub || ny >= TOUCH_NORMAL_Y) { sensed.floor = true; if (globalThis.FLOORDBG) console.log("FLOOR", isHub, n.x.toFixed(2), n.y.toFixed(2), n.z.toFixed(2), body.translation().y.toFixed(2), c.translation().y.toFixed(2)) }
            return
          }
          if (isHub) sensed.hubTouch = true
          let imp = 0
          for (let i = 0; i < m.numContacts(); i++) imp += m.contactImpulse(i)
          const f = imp / STEP
          sensed.force += f
          if (ny >= TOUCH_NORMAL_Y) sensed.push += f * ny
          let e = sensed.pressed.get(body.handle)
          if (!e) sensed.pressed.set(body.handle, (e = { f: 0, body }))
          e.f += f
        })
      })
    }
    return sensed
  }

  // ---------- 끝부분 약한 그립 보조 (config.js GRIP_TIP_*) ----------
  // latchTipAssist(): 닫기를 마친 시점에 집게와 힘 있게 닿아 있는 인형을 정한다. tipAssist(rise): 상승 중 매 단계(sense() 뒤) 호출 —
  // 상승한 높이 rise 가 GRIP_TIP_ASSIST_LIFT 안이면 그 인형들을 위로 끌어올리고(집게 상승 속도를 넘지 않게) 발 마찰을 올린다. 그 높이를 넘으면 0.
  let assistSet = new Set()
  let frictionMul = 1
  // 집게 단계 특전(perk, clawUpgrade.js CLAW_PERKS): carryEnd = 운반 끝 쥐는 힘 비율(기본 GRIP_CARRY_END), assist = 끝부분 보조 강화(들어 올리는 높이·가속·마찰 부스트 배율 1+assist), fric = 발 마찰 배율. 0단계는 기본값이라 기존과 완전히 같다
  const perk = { carryEnd: GRIP_CARRY_END, assist: 0, fric: 1, depth: 0 }
  function setFingerFriction(m, force = false) {
    if (!force && Math.abs(m - frictionMul) < 1e-3) return
    frictionMul = m
    for (const f of fingers) for (const c of f.colliders) c.setFriction(FINGER_FRICTION * m * perk.fric)
  }
  function setPerk(p = {}) {
    perk.carryEnd = Number.isFinite(p.carryEnd) ? p.carryEnd : GRIP_CARRY_END
    perk.assist = Number.isFinite(p.assist) ? p.assist : 0
    perk.fric = Number.isFinite(p.fric) ? p.fric : 1
    perk.depth = Number.isFinite(p.depth) ? p.depth : 0 // 접촉 뒤 더 눌러 내려가는 깊이에 더하는 값(발이 인형을 더 깊이 감싼다)
    setFingerFriction(frictionMul, true)
  }
  // 끝부분 보조는 지구 중력(GRAVITY_Y) 기준으로 튜닝된 수치라, 저중력 행성(우주 스테이지, gravity 가
  // 0에 가까움)에서 그대로 world.gravity.y 를 곱하면 보조 힘이 거의 사라져 버린다(토성 -0.9 는 지구
  // 대비 약 1/11). 보조 계산에서만 "유효 중력"에 지구 중력의 ASSIST_GRAVITY_FLOOR_FRAC 배 이하로는
  // 안 떨어지는 바닥을 둔다 — 지구(-9.81)·그보다 센 중력에서는 바닥보다 항상 크므로 Math.max 가 원래
  // 값을 그대로 돌려줘 기존 국가 스테이지 동작·난이도는 전혀 바뀌지 않는다. 다른 곳(fx.js 등)의
  // world.gravity 사용은 건드리지 않는다
  const ASSIST_GRAVITY_FLOOR_FRAC = 0.7
  function assistGravity() {
    return Math.max(-world.gravity.y, -GRAVITY_Y * ASSIST_GRAVITY_FLOOR_FRAC)
  }
  function latchTipAssist() {
    assistSet = new Set()
    for (const [h, e] of sensed.pressed) {
      if (e.f >= GRIP_TIP_ASSIST_MIN_F * e.body.mass() * assistGravity()) assistSet.add(h)
    }
  }
  function endTipAssist() {
    assistSet.clear()
    setFingerFriction(1)
  }
  function tipAssist(rise) {
    const x = rise / (GRIP_TIP_ASSIST_LIFT * (1 + perk.assist))
    const u = Math.max(0, Math.min(1, (x - 0.6) / 0.4))
    const w = assistSet.size === 0 || x >= 1 ? 0 : 1 - u * u * (3 - 2 * u) // 0.6 까지 1 → 1.0 에서 0 (부드럽게)
    setFingerFriction(1 + (GRIP_TIP_FRICTION_BOOST - 1) * (1 + perk.assist) * w)
    if (w === 0) return
    for (const h of assistSet) {
      const e = sensed.pressed.get(h)
      if (!e) continue // 지금 닿아 있지 않은 인형(미끄러져 빠진 것)은 돕지 않는다
      const v = e.body.linvel().y
      const dv = Math.min(GRIP_TIP_ASSIST_G * (1 + perk.assist) * assistGravity() * STEP * w, Math.max(0, SPEED - v))
      if (dv > 0) e.body.applyImpulse({ x: 0, y: e.body.mass() * dv, z: 0 }, true)
    }
  }

  // ---------- 놓기(release) 상태: 마찰 0 + 끼임 구제 (2026-11-06 대표 지시) ----------
  // setSlip(true): 집게(발·링크·허브·플런저)의 마찰을 0 으로, 합치기 규칙을 Min 으로 (인형 마찰과 합쳐도 0). 다른 인형끼리·바닥·벽 마찰은 그대로. setSlip(false): 원복
  let slip = false
  function setSlip(on) {
    if (on === slip) return
    slip = on
    const rule = on ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average
    for (const c of parts) {
      const isHub = c === hubCollider || c === plungerCollider
      c.setFriction(on ? 0 : isHub ? 1.0 : FINGER_FRICTION * frictionMul * perk.fric)
      c.setFrictionCombineRule(rule)
    }
  }
  // 놓기 후 오래 지나도 집게에 닿아 있는 인형(끼임): 그 인형과 집게 사이 충돌만 끈다 (인형만 충돌 그룹을 CLAW 와 안 부딪히는 것으로). freeStuck() 은 sense() 뒤에 부른다. restoreStuck() 으로 원복
  const FREE_GROUP = (GROUP.PRODUCT & ~0x4) >>> 0
  const freed = new Set()
  function freeStuck() {
    let n = 0
    for (const e of sensed.pressed.values()) {
      if (e.body.isFixed() || freed.has(e.body)) continue
      for (let i = 0; i < e.body.numColliders(); i++) e.body.collider(i).setCollisionGroups(FREE_GROUP)
      freed.add(e.body)
      n++
    }
    return n
  }
  function restoreStuck() {
    for (const b of freed) for (let i = 0; i < b.numColliders(); i++) b.collider(i).setCollisionGroups(GROUP.PRODUCT)
    freed.clear()
  }

  return {
    setSlip,
    setPerk,
    carryEnd: () => perk.carryEnd,
    perkDepth: () => perk.depth,
    freeStuck,
    restoreStuck,
    freedCount: () => freed.size,
    setFingerCount,
    getFingerCount: () => count,
    latchTipAssist,
    tipAssist,
    endTipAssist,
    hub, // 캐리지 위치 (조이스틱·이동이 바꾸는 값). 실제 허브 위치는 hubBody.translation()
    fingers,
    hubBody,
    step,
    reset,
    setSwayMode,
    // 진자 상태 (테스트·그림용): 각도(rad)·각속도, 현재 길이
    sway: () => ({ x: swayX.th, z: swayZ.th, wx: swayX.w, wz: swayZ.w, L: swayLength(hub.y, hubTop), mode: swayMode }),
    getHubTop: () => hubTop,
    setHubTop: (v) => {
      hubTop = v
    },
    // 몸통 회전: setYaw(목표 rad, 제한 없음 — 360° 이상 연속 회전) · holdYaw()(지금 각도에서 멈춤, 하강 직전) · getYaw()/getYawTarget()
    setYaw: (v) => {
      yawTarget = v
    },
    holdYaw: () => {
      yawTarget = yaw
    },
    getYaw: () => yaw,
    getYawTarget: () => yawTarget,
    setTarget,
    sense,
    sensed,
    lastPush: () => sensed.push,
    // 쥐는 힘: setGripDist(거리 배율) · setGripPower(시간 곡선 0~1) · setGripScale(스테이지 배율). 현재 합계 배율은 gripMul()
    setGripDist: (v) => {
      gripDist = v
      refreshGrip()
    },
    setGripPower: (v) => {
      gripPower = v
      refreshGrip()
    },
    setGripScale: (v) => {
      gripScale = v
      refreshGrip()
    },
    gripMul,
    angles: () => fingers.map(fingerAngle),
    // 모든 발 꼭짓점의 월드 좌표 (발 두께 FINGER_RADIUS 는 포함하지 않음)
    fingerPoints: () => {
      const res = []
      for (const f of fingers) {
        const p = f.body.translation()
        const q = f.body.rotation()
        const qq = new THREE.Quaternion(q.x, q.y, q.z, q.w)
        for (const v of f.points) res.push(new THREE.Vector3(v.x, v.y, v.z).applyQuaternion(qq).add(p))
      }
      return res
    },
  }
}
