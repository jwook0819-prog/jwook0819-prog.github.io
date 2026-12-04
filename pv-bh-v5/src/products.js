import { PRODUCTS_BOOMHILL, TUNING_BOOMHILL, BOOMHILL_IDS } from './products_boomhill.js?v=37'
// 상품 데이터(이름·등급·충돌체)와 물리 생성/제거. 보이는 모양은 src/visual/productVisual.js (인스턴싱)
// 월드투어 1 한국 상품 6종: 몽글곰(★1) · 송편 말랑이(★1) · 달토끼(★2) · 복주머니 키링(★2, 걸기 고리) · 까봉이(★3) · 까치호랑이 대장(★4, 보스는 1.9배 대왕판). 모두 오리지널 캐릭터(가칭)
import RAPIER from '@dimforge/rapier3d-compat'
import { LANG, EXIT_SIZE, STEP, PRODUCT_TUNING, PRODUCT_DENSITY, PRODUCT_COLLIDER_K, PRODUCT_LIN_DAMP, PRODUCT_MAX_SPEED, PRODUCT_MAX_SPIN, PRODUCT_REST_SPIN_SPEED, PRODUCT_REST_SPIN_DAMP } from './config.js?v=37'
import { GROUP } from './machine.js?v=37'
import { PRODUCTS_JAPAN, TUNING_JAPAN } from './products_japan.js?v=37'
import { PRODUCT_TYPES_FRANCE, PRODUCT_TUNING_FRANCE } from './products_france.js?v=37'
import { PRODUCT_TYPES_USA, PRODUCT_TUNING_USA } from './products_usa.js?v=37'
import { PRODUCT_TYPES_BRAZIL, PRODUCT_TUNING_BRAZIL } from './products_brazil.js?v=37'
import { PRODUCT_TYPES_AUSTRALIA, PRODUCT_TUNING_AUSTRALIA } from './products_australia.js?v=37'
import { PRODUCT_TYPES_NEWZEALAND, PRODUCT_TUNING_NEWZEALAND } from './products_newzealand.js?v=37'
import { PRODUCT_TYPES_CANADA, PRODUCT_TUNING_CANADA } from './products_canada.js?v=37'
import { PRODUCT_TYPES_SPACE_MOON, PRODUCT_TUNING_SPACE_MOON } from './products_space_moon.js?v=37'
import { PRODUCT_TYPES_SPACE_MARS, PRODUCT_TUNING_SPACE_MARS } from './products_space_mars.js?v=37'
import { PRODUCT_TYPES_SPACE_SATURN, PRODUCT_TUNING_SPACE_SATURN } from './products_space_saturn.js?v=37'
import { PRODUCT_TYPES_SPACE_JUPITER, PRODUCT_TUNING_SPACE_JUPITER } from './products_space_jupiter.js?v=37'
import { EXTRA_COLLIDERS } from './colliderPatches.js?v=37'

// 원호 위에 작은 공 n 개를 붙인 고리 충돌체 (수평 고리: 집게 발이 구멍으로 들어가 걸 수 있다)
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

// colliders: 물리 모양 (x·z 는 생략하면 0, 앞쪽 = +z). massShare: 질량 배분 비율(합 1)
// grade: 등급 1~4 (★ 개수, 확률과 무관한 수집 등급)
// top: 바로 선 자세에서 가장 높은 곳(조준 링 높이), aimR: 조준 링이 "상품 위"로 보는 수평 거리
export const PRODUCT_TYPES = {
  ...PRODUCTS_BOOMHILL,
  mongle: {
    id: 'mongle',
    name: { ko: '몽글곰', en: 'Mongle Bear' },
    grade: 1,
    top: 1.18,
    aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.65 }, // 몸통
      { shape: 'ball', r: 0.29, y: 0.88, massShare: 0.35 }, // 머리 (토이 비율로 크게)
    ],
  },
  songpyeon: {
    id: 'songpyeon',
    name: { ko: '송편 말랑이', en: 'Songpyeon Squish' },
    grade: 1,
    top: 0.42, // 2026-11-16: 너무 납작해서 집게가 못 무는다는 지적 — ×1.15 키움(0.36→0.42)
    aimR: 0.46,
    colliders: [
      { shape: 'roundCuboid', hx: 0.35, hy: 0.145, hz: 0.2, br: 0.06, y: 0.2, massShare: 1 }, // 납작한 반달 쿠션(2026-11-16: ×1.15 확대)
    ],
  },
  rabbit: {
    id: 'rabbit',
    name: { ko: '달토끼', en: 'Moon Bunny' },
    grade: 2,
    top: 1.27,
    aimR: 0.32,
    colliders: [
      { shape: 'ball', r: 0.31, y: 0.31, massShare: 0.6 }, // 몸통
      { shape: 'ball', r: 0.27, y: 0.8, massShare: 0.32 }, // 머리
      { shape: 'capsule', halfH: 0.1, r: 0.07, x: -0.1, y: 1.1, massShare: 0.08 }, // 선 귀 (집게 발이 걸린다)
    ],
  },
  bokju: {
    id: 'bokju',
    name: { ko: '복주머니 키링', en: 'Lucky Pouch Keyring' },
    grade: 2,
    top: 0.78,
    aimR: 0.3,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.72 }, // 주머니 몸통
      ...ringBalls(0.2, 0.045, 0.72, 0.28), // 위쪽 끈 고리 (지름 약 0.45, 수평)
    ],
  },
  magpie: {
    id: 'magpie',
    name: { ko: '까봉이', en: 'Kkabong' },
    grade: 3,
    top: 0.95,
    aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.35, y: 0.35, massShare: 0.7 }, // 통통한 몸
      { shape: 'ball', r: 0.22, y: 0.73, z: 0.1, massShare: 0.22 }, // 머리 (조금 앞으로)
      { shape: 'cuboid', hx: 0.08, hy: 0.035, hz: 0.15, y: 0.42, z: -0.42, massShare: 0.08 }, // 꼬리 (뒤로 → 무게가 쏠림)
    ],
  },
  // 까치호랑이 대장: 일반 크기(scale 1)는 높이 약 1.2. 보스 스테이지에는 scale 1.9 의 대왕판만 나온다 (도감은 같은 항목)
  tiger: {
    id: 'tiger',
    name: { ko: '까치호랑이 대장', en: 'Captain Tiger-Magpie' },
    bossName: { ko: '대왕 까치호랑이', en: 'Giant Tiger-Magpie' },
    grade: 4,
    top: 1.26,
    aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.55 }, // 몸통
      { shape: 'ball', r: 0.27, y: 0.8, massShare: 0.27 }, // 머리
      // 팔·발·귀: 그림이 몸통 공 밖으로 0.14 넘게 나와 집게가 속을 파고드는 것처럼 보였다 (2026-10-25). 질량 합은 0.9 그대로
      { shape: 'ball', r: 0.085, x: 0.3, y: 0.33, z: 0.1, massShare: 0.0133 },
      { shape: 'ball', r: 0.085, x: -0.3, y: 0.33, z: 0.1, massShare: 0.0133 },
      { shape: 'ball', r: 0.085, x: 0.17, y: 0.1, z: 0.22, massShare: 0.0133 },
      { shape: 'ball', r: 0.085, x: -0.17, y: 0.1, z: 0.22, massShare: 0.0133 },
      { shape: 'ball', r: 0.09, x: 0.21, y: 1.03, z: 0, massShare: 0.0133 },
      { shape: 'ball', r: 0.09, x: -0.21, y: 1.03, z: 0, massShare: 0.0133 },
      { shape: 'ball', r: 0.09, y: 0.28, z: -0.38, massShare: 0 }, // 꼬리
      { shape: 'ball', r: 0.07, x: 0.25, y: 1.07, z: -0.05, massShare: 0 }, // 까치 깃털
    ],
  },
}

// 다른 나라 상품을 합친다 (나라를 더할 때 products_<나라>.js 를 만들고 여기 두 줄 추가)
// 우주 히든 스테이지(달·화성·토성, docs/planning/SPACE_STAGE_PLAN.md)는 월드맵 나라 목록과 분리되어 있지만,
// 인형 물리 등록(PRODUCT_TYPES/PRODUCT_TUNING)은 나라 상품과 같은 전역 표를 그대로 쓴다(9절 설계: stage.js BY_COUNTRY 만 분리)
Object.assign(PRODUCT_TYPES, PRODUCTS_JAPAN, PRODUCT_TYPES_FRANCE, PRODUCT_TYPES_USA, PRODUCT_TYPES_BRAZIL, PRODUCT_TYPES_AUSTRALIA, PRODUCT_TYPES_NEWZEALAND, PRODUCT_TYPES_CANADA, PRODUCT_TYPES_SPACE_MOON, PRODUCT_TYPES_SPACE_MARS, PRODUCT_TYPES_SPACE_SATURN, PRODUCT_TYPES_SPACE_JUPITER)
Object.assign(PRODUCT_TUNING, TUNING_BOOMHILL, TUNING_JAPAN, PRODUCT_TUNING_FRANCE, PRODUCT_TUNING_USA, PRODUCT_TUNING_BRAZIL, PRODUCT_TUNING_AUSTRALIA, PRODUCT_TUNING_NEWZEALAND, PRODUCT_TUNING_CANADA, PRODUCT_TUNING_SPACE_MOON, PRODUCT_TUNING_SPACE_MARS, PRODUCT_TUNING_SPACE_SATURN, PRODUCT_TUNING_SPACE_JUPITER)
// 그림이 충돌체 밖으로 튀어나온 부분(팔·귀·꼬리 등)을 덮는 보조 공 (tools/gen_collider_patches.mjs 가 만든다). 생성기는 원래 모양을 재야 해서 끌 수 있다
if (!globalThis.__NO_COLLIDER_PATCH) {
  for (const [id, extra] of Object.entries(EXTRA_COLLIDERS)) if (PRODUCT_TYPES[id]) PRODUCT_TYPES[id].colliders.push(...extra)
}

// 모든 인형의 전체 크기 배수 (2026-10-09: 1.0 → 1.3, "인형이 너무 작다"). 배치 간격·벽 거리는 이 값에 맞춰 stages/ 에서 정한다
export const PRODUCT_SIZE = 1.3

export const PRODUCT_IDS = Object.keys(PRODUCT_TYPES)

// ---- 크기 배율 가드 (스테이지 데이터의 layout[].scale · stage.productScale 가 쓰는 "상대 배수") ----
// 실제 크기 = 상대 배수 × PRODUCT_SIZE. 그림·충돌체·질량(scale^2.5)·조준 링은 createProduct 가 같은 값으로 처리하므로 여기서는 범위만 지킨다.
//  일반 스테이지: 0.8 ~ 1.3, 그리고 출구를 못 지나가는 크기는 막는다 (몸통 외접 지름 × 크기 ≤ EXIT_SIZE - 0.1)
//  보스 스테이지: 0.8 ~ 2.0 (보스 대왕판 1.7·방해물 1.5 같은 기존 값 그대로. 출구 가드는 걸지 않는다 — 날개·팔은 지름 계산에 크게 잡히지만 실제로는 통과)
export const SCALE_MIN = 0.8
export const SCALE_MAX = 1.6
export const SCALE_MAX_BOSS = 2.0
// 충돌체 전체를 감싸는 원(중심 = 상품 원점)의 지름, 상대 배수 1.0 · PRODUCT_SIZE 곱하기 전 기준
export function productDiameter(typeId) {
  let reach = 0
  for (const c of PRODUCT_TYPES[typeId].colliders) {
    if (c.extra) continue // 보조 공은 출구 크기 계산에서 제외 (스테이지 크기 한도가 달라지지 않게)
    const r = c.shape === 'ball' || c.shape === 'cylinder' || c.shape === 'capsule' ? c.r : Math.hypot(c.hx, c.hz) + (c.br || 0)
    reach = Math.max(reach, Math.hypot(c.x || 0, c.z || 0) + r)
  }
  return 2 * reach
}
export function guardScale(typeId, rel = 1, boss = false) {
  if (!Number.isFinite(rel)) return 1
  let hi = boss ? SCALE_MAX_BOSS : SCALE_MAX
  if (!boss) hi = Math.min(hi, (EXIT_SIZE - 0.1) / (productDiameter(typeId) * PRODUCT_SIZE))
  return Math.max(SCALE_MIN, Math.min(hi, rel))
}

export function productName(id, lang = LANG) {
  return PRODUCT_TYPES[id].name[lang]
}

// 퀘스트 문구용 이름: 보스 대왕판이 있는 상품은 대왕 이름
export function questProductName(id, lang = LANG) {
  const t = PRODUCT_TYPES[id]
  return (t.bossName || t.name)[lang]
}

// 등급 표시 정보 (색은 docs/ART_DIRECTION.md 2-1 등급 색)
export const GRADE = {
  1: { key: 'common', ko: '일반', en: 'COMMON', color: '#A7B0BF' },
  2: { key: 'rare', ko: '레어', en: 'RARE', color: '#3D9BFF' },
  3: { key: 'epic', ko: '에픽', en: 'EPIC', color: '#E84FD0' },
  4: { key: 'legend', ko: '전설', en: 'LEGEND', color: '#FFB020' },
}

function colliderDesc(c, k = 1) {
  let d
  if (c.shape === 'ball') d = RAPIER.ColliderDesc.ball(c.r * k)
  else if (c.shape === 'cylinder') d = RAPIER.ColliderDesc.cylinder(c.halfH * k, c.r * k)
  else if (c.shape === 'capsule') d = RAPIER.ColliderDesc.capsule(c.halfH * k, c.r * k)
  else if (c.shape === 'roundCuboid') d = RAPIER.ColliderDesc.roundCuboid(c.hx * k, c.hy * k, c.hz * k, c.br * k)
  else d = RAPIER.ColliderDesc.cuboid(c.hx * k, c.hy * k, c.hz * k)
  return d.setTranslation((c.x || 0) * k, c.y * k, (c.z || 0) * k)
}

// 충돌체 하나의 부피 (질량 = 밀도 × 부피). roundCuboid 는 둥근 모서리까지 포함한 바깥 상자로 근사
function colliderVolume(c) {
  if (c.shape === 'ball') return (4 / 3) * Math.PI * c.r ** 3
  if (c.shape === 'cylinder') return Math.PI * c.r ** 2 * 2 * c.halfH
  if (c.shape === 'capsule') return Math.PI * c.r ** 2 * 2 * c.halfH + (4 / 3) * Math.PI * c.r ** 3
  if (c.shape === 'roundCuboid') return 8 * (c.hx + c.br) * (c.hy + c.br) * (c.hz + c.br) * 0.93
  return 8 * c.hx * c.hy * c.hz
}
// 상품 질량: 기준 밀도 × 종류 밀도 배율 × 부피(scale=1 기준) × scale^2.5 (기획 v0.5: 질량 = 밀도 × 크기^2.5).
// 부피 자체는 scale³ 배지만, 지수를 2.5로 낮춰 적용한다 (보스 대왕판 scale 1.9 → 1.9^2.5 ≈ 5배)
export function productMass(typeId, scale = 1) {
  const vol = PRODUCT_TYPES[typeId].colliders.reduce((a, c) => a + colliderVolume(c), 0)
  return PRODUCT_DENSITY * (PRODUCT_TUNING[typeId].dens ?? 1) * vol * scale ** 2.5
}

// 폭신한 느낌을 위한 속도 상한: 상품 몸체를 월드별로 모아 두고, stepWorld 가 매 단계 뒤 빠른 것을 잘라낸다
// (벽·집게에 맞고 날아가 출구까지 가거나 상자 밖으로 튀는 것을 막는다. 잠든 것은 건너뜀)
const SOFT = new WeakMap() // world → Set<body>
function softSet(world) {
  let set = SOFT.get(world)
  if (!set) SOFT.set(world, (set = new Set()))
  return set
}
// world.step() 대신 쓴다 (게임·정착·테스트 공통)
export function stepWorld(world) {
  world.step()
  const set = SOFT.get(world)
  if (!set) return
  for (const b of set) {
    if (b.isSleeping()) continue
    const v = b.linvel()
    const sp = Math.hypot(v.x, v.y, v.z)
    if (sp > PRODUCT_MAX_SPEED) {
      const k = PRODUCT_MAX_SPEED / sp
      b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, false)
    }
    const w = b.angvel()
    const ws = Math.hypot(w.x, w.y, w.z)
    if (ws > PRODUCT_MAX_SPIN) {
      const k = PRODUCT_MAX_SPIN / ws
      w.x *= k
      w.y *= k
      w.z *= k
      b.setAngvel({ x: w.x, y: w.y, z: w.z }, false)
    }
    // 2026-12 v37: 거의 멈춘 인형의 제자리 회전을 확실히 죽인다(바닥에 누워 뱅뱅 도는 버그).
    // 구형 접점에는 제자리 회전 마찰이 없고 Rapier 에 구름 저항이 없어서, 각속도는 물체 자신의 감쇠(종류별 0.6~4)로만 줄어든다.
    // 선속도가 거의 0(굴러가지 않고 제자리에서 돎)일 때만 걸므로 굴러가는 인형·리듬 스테이지의 공은 그대로 굴러간다.
    if (ws > 0.01 && sp < PRODUCT_REST_SPIN_SPEED) {
      const k = Math.exp(-PRODUCT_REST_SPIN_DAMP * STEP)
      b.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, false)
    }
  }
}

// 상품 1개를 만들어 물리 세계에 넣는다. pos: {x,y,z}, yaw: 세로축 회전(rad), scale: 크기 배수(보스 대왕판 1.9)
// 질량은 부피 비례(productMass) — 대왕판은 scale³ 배. 충돌체는 그림보다 PRODUCT_COLLIDER_K 만큼 작게(원점=바닥 기준으로 줄임)
// 반발 0 + 합치는 규칙 Min → 무엇과 부딪혀도 튕기지 않는다. 보이는 모양은 productVisual 이 products 목록을 보고 인스턴스로 그린다 (scene 인자는 예전 호출과의 호환용)
// home: 상자 밖으로 나갔을 때 되돌릴 자리
export function createProduct(world, scene, typeId, pos, yaw = 0, rel = 1) { // eslint-disable-line no-unused-vars
  const scale = rel * PRODUCT_SIZE // 실제 크기 = 상대 배수 × 전체 크기 (그림·충돌체·질량·조준 링이 모두 이 값을 따른다)
  const type = PRODUCT_TYPES[typeId]
  const tune = PRODUCT_TUNING[typeId]
  const mass = productMass(typeId, scale)

  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setLinearDamping(PRODUCT_LIN_DAMP)
      .setAngularDamping(tune.angularDamping)
      .setCcdEnabled(true), // 세게 부딪혀도 벽을 뚫고 나가지 않게
  )
  for (const c of type.colliders) {
    world.createCollider(
      colliderDesc(c, scale * PRODUCT_COLLIDER_K)
        .setMass(mass * c.massShare)
        .setFriction(tune.friction)
        .setRestitution(tune.restitution)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GROUP.PRODUCT),
      body,
    )
  }
  softSet(world).add(body)

  return { typeId, body, scale, acquired: false, home: { x: pos.x, y: pos.y, z: pos.z } }
}

export function removeProduct(world, scene, product) { // eslint-disable-line no-unused-vars
  SOFT.get(world)?.delete(product.body)
  world.removeRigidBody(product.body)
}

// 안전장치: 상자 밖으로 나간 상품을 원래 자리 위로 되돌린다 (속도 0)
export function returnProductHome(product) {
  const { body, home } = product
  body.setTranslation({ x: home.x, y: home.y + 1.5, z: home.z }, true)
  body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
  body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  body.setAngvel({ x: 0, y: 0, z: 0 }, true)
}
