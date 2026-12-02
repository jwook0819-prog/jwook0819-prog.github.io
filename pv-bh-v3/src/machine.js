// 기계(상자) 물리: 바닥 · 투명 벽 · 뚜껑(천장) · 출구 칸막이, 충돌 그룹, 경계 판정
// 보이는 모양은 src/visual/cabinet.js
import RAPIER from '@dimforge/rapier3d-compat'
import {
  BIN,
  CEILING_Y,
  WALL_THICK,
  EXIT_SIZE,
  PARTITION_HEIGHT,
  OUT_MARGIN,
  PGS_ITERATIONS,
  CONTACT_FREQ,
} from './config.js'

// 출구 구멍의 안쪽 경계 (x, z 모두 이 값 ~ BIN 사이가 출구)
export const EXIT_INNER = BIN - EXIT_SIZE
// 투명 벽 충돌체의 아래 끝 (출구 통로 깊이)
export const WALL_BOTTOM = -1.0
// 출구 구멍 중앙 = 집게가 시작하고 상품을 놓는 위치 (claw.js 의 CLAW_HOME, 이동 범위 안으로 제한)
export const EXIT_POS = { x: BIN - EXIT_SIZE / 2, z: BIN - EXIT_SIZE / 2 }

// 충돌 그룹: (소속 << 16) | 부딪히는 대상. 집게 부품끼리는 서로 부딪히지 않는다
// 투명 벽·천장(WALL)은 상품과 집게 모두 막는다 (발이 유리 밖으로 뚫고 나가지 않게).
// 평소에는 집게 이동 범위·출구 위 대기 위치를 벌린 발 끝 기준으로 정해 두어 발이 벽에 닿지 않는다 (claw.js 참고)
const G_STATIC = 0x1
const G_PRODUCT = 0x2
const G_CLAW = 0x4
const G_WALL = 0x8
export const GROUP = {
  STATIC: (G_STATIC << 16) | (G_PRODUCT | G_CLAW),
  WALL: (G_WALL << 16) | (G_PRODUCT | G_CLAW),
  PRODUCT: (G_PRODUCT << 16) | (G_STATIC | G_WALL | G_PRODUCT | G_CLAW),
  CLAW: (G_CLAW << 16) | (G_STATIC | G_WALL | G_PRODUCT),
}

// 물리 충돌체만 만든다. 보이는 모양(캐비닛·유리·바닥·배출구)은 src/visual/cabinet.js 가 그린다.
// (scene 인자는 예전 호출과의 호환용으로만 남겨 두었다)
export function buildMachine(world, scene) { // eslint-disable-line no-unused-vars
  // 접촉 단단함: 게임과 모든 헤드리스 시험이 이 함수로 세계를 만들므로 여기서 한 번에 건다 (집게가 인형 더미를 눌러 파고드는 깊이를 줄임)
  world.integrationParameters.numInternalPgsIterations = PGS_ITERATIONS
  world.integrationParameters.contact_natural_frequency = CONTACT_FREQ
  function box(hx, hy, hz, x, y, z, { group = GROUP.STATIC } = {}) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z))
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(1.0).setRestitution(0).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(group), // 반발 0 (폭신한 느낌): 벽·바닥·칸막이는 절대 튕기지 않는다
      body,
    )
  }

  // 바닥: 오른쪽 앞 모서리(출구 자리)를 비워 두고 두 조각으로 깐다
  box((EXIT_INNER + BIN) / 2, 0.5, BIN, (EXIT_INNER - BIN) / 2, -0.5, 0)
  box(EXIT_SIZE / 2, 0.5, (EXIT_INNER + BIN) / 2, EXIT_POS.x, -0.5, (EXIT_INNER - BIN) / 2)

  // 바깥 투명 벽: 바닥 아래(출구 통로)부터 천장까지.
  // 충돌체는 상자 바깥쪽으로 두껍게(WALL_THICK) 두어 세게 부딪혀도 뚫리지 않게 한다
  const T = WALL_THICK / 2
  const bottom = WALL_BOTTOM
  const WH = (CEILING_Y - bottom) / 2
  const WY = bottom + WH
  const OUT = BIN + T
  const SPAN = BIN + WALL_THICK
  const WALL = { group: GROUP.WALL }
  box(T, WH, SPAN, -OUT, WY, 0, WALL) // 왼쪽
  box(T, WH, SPAN, OUT, WY, 0, WALL) // 오른쪽
  box(SPAN, WH, T, 0, WY, -OUT, WALL) // 뒤
  box(SPAN, WH, T, 0, WY, OUT, WALL) // 앞
  // 뚜껑(천장): 집게 대기 높이(HUB_TOP)와 줄보다 위
  box(SPAN, T, SPAN, 0, CEILING_Y + T, 0, WALL)

  // 출구 칸막이 — 출구의 안쪽 두 면을 막는다. 나머지 두 면은 바깥 벽
  const PH = PARTITION_HEIGHT / 2
  box(0.05, PH, EXIT_SIZE / 2 + 0.05, EXIT_INNER, PH, EXIT_POS.z - 0.05)
  box(EXIT_SIZE / 2 + 0.05, PH, 0.05, EXIT_POS.x - 0.05, PH, EXIT_INNER)
}

// 스테이지 구조물(경사판·계단·원통 받침)의 고정 충돌체. props: [{kind:'box', pos, size(전체 치수), rotZ?, friction?} | {kind:'cylinder', pos, r, h}]
// 표면 마찰 기본 0.6, 반발 0. 마찰은 인형과 작은 쪽(Min)으로 합쳐 구조물 값이 이긴다. 돌려주는 값은 removeProps 로 지운다
export function buildProps(world, props = []) {
  return props.filter((p) => p.kind !== 'post').map((p) => { // post = 그림만 있는 받침 기둥
    const rot = p.rotZ ? { x: 0, y: 0, z: Math.sin(p.rotZ / 2), w: Math.cos(p.rotZ / 2) } : { x: 0, y: 0, z: 0, w: 1 }
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...p.pos).setRotation(rot))
    const desc = p.kind === 'cylinder' ? RAPIER.ColliderDesc.cylinder(p.h / 2, p.r) : RAPIER.ColliderDesc.cuboid(p.size[0] / 2, p.size[1] / 2, p.size[2] / 2)
    world.createCollider(
      desc.setFriction(p.friction ?? 0.6).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(GROUP.STATIC),
      body,
    )
    return body
  })
}

export function removeProps(world, bodies) {
  for (const b of bodies) world.removeRigidBody(b)
}

// 출구 구멍 위(또는 안)에 있는지
export function inExit(t) {
  return t.x > EXIT_INNER - 0.3 && t.z > EXIT_INNER - 0.3
}

// 상자 밖으로 나갔는지 (안전장치용)
export function isOutside(t) {
  const lim = BIN + OUT_MARGIN
  return Math.abs(t.x) > lim || Math.abs(t.z) > lim || t.y > CEILING_Y + OUT_MARGIN
}
