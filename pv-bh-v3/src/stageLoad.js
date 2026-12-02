// 스테이지 올리기: 구조물 + 상품 배치를 물리에 올리고, 보이지 않게 정착 시뮬레이션을 돌린 뒤 모두 재운다(sleep).
// 게임(game.js)과 헤드리스 테스트(tools/test_claw.mjs)가 같은 코드를 쓴다. 무작위 없음 — 같은 스테이지는 매번 같은 정착 결과.
import { SETTLE_STEPS, SETTLE_LIN_DAMP, SETTLE_ANG_DAMP, ACQUIRE_Y } from './config.js'
import { buildProps, removeProps } from './machine.js'
import { createProduct, removeProduct, stepWorld, guardScale } from './products.js'
import { resolveSpawnY } from './stageOverlap.js'

// 2026-11-20: 너무 작아 보이던 인형(키 0.95·폭 1.1 미만)을 키(top)·폭 기준으로 키웠다 — 상한 1.6 (products.js SCALE_MAX)
// 인형 하나의 상대 크기 배수: layout[].scale (개별) > stage.productScale[종류] (종류별) > 1. 범위·출구 가드는 products.js guardScale (일반 0.8~1.3, 보스 0.8~2.0)
// 작은 인형(키·부피가 작아 집게로 잡기 어려운 종류)의 기본 키움 (2026-10-25). 개별 scale 이 있으면 그쪽이 우선, 스테이지 productScale 은 이 기본값에 곱해진다
export const DEFAULT_REL_SCALE = {
  kiwibird: 1.15, // (2026-11-20 추가)
  tuatara: 1.1, // (2026-11-20 추가)
  pineapple: 1.05, // (2026-11-20 추가)
  songpyeon: 1.25, // 높이 0.36 으로 가장 납작함
  macaron: 1.6, // 0.5
  mochi: 1.25, // 0.6
  croissant: 1.15, // 0.62
  soccerball: 1.45, // 0.65
  baseball: 1.45, // 0.65
  koi: 1.2, // 0.7
  popcorn: 1.25, // 0.76
  bokju: 1.2, // 0.78
  wombat: 0.8, // 길이 1.0 으로 긴 편이라 크게 두면 이웃 인형·집게 발과 부딪혀 잡기 어렵다 (호주, 가드 최소값)
  quokka: 1.12, // 몸 r 0.28 로 작은 편 (호주)
  penguin: 1.12, // 몸 r 0.27 로 작은 편 (뉴질랜드)
  kiwifruit: 1.2, // 달걀형 통째 열매: 키워서 집게가 감싸기 쉽게 (뉴질랜드)
  sheep: 0.9, // 양털 뭉치·긴 얼굴로 몸 외접 지름이 커서 집게 발 사이(1.67)에 맞춤 (뉴질랜드)
  chickadee: 1.1, // 몸 r 0.34 로 작은 편 (캐나다 박새)
  // 2026-11-19: 우주 히든 스테이지 상품은 나라 상품보다 나중에 추가돼 이 표(2026-10-25)에서 빠져 있었다 —
  // 키(top)가 0.3~0.7 로 유독 작은 것들만 같은 기준(작을수록 더 많이 키움)으로 추가
  ringcushion: 1.4, // 0.3, 납작한 쿠션(토성)
  marscookie: 1.6, // 0.32, 작은 쿠키(화성)
  mooncake: 1.45, // 0.35, 작은 월병(달)
  rover: 1.3, // 0.5, 탐사차(화성)
  hulahoop: 1.1, // 2026-11-20 토성 구슬 키링으로 키를 키움(top 0.86)
  iceturtle: 1.25, // 0.5, 얼음거북(토성)
  iovolcano: 1.6, // 0.5, 화산 키링(목성)
  ufo: 1.6, // 0.52, 비행접시(화성)
  stormrider: 1.6, // 0.6, 비행정(목성)
  moonrock: 1.5, // 0.64, 돌(달)
  jupiterbelt: 1.5, // 0.64, 쿠션(목성)
  moonrabbit: 1.35, // 0.7, 작은 토끼(달) — 나라판 달토끼(rabbit, 1.27)보다 눈에 띄게 작았다
  europajelly: 1.2, // 0.78, 해파리(목성)
}
export const relScaleOf = (stage, L) => guardScale(L.id, L.scale ?? (stage.productScale?.[L.id] ?? 1) * (DEFAULT_REL_SCALE[L.id] ?? 1), !!stage.boss)

// world: 물리 세계, stage: 스테이지 데이터({layout, props, settle?, productScale?}), claw: 있으면 정착 중 같이 한 단계씩(없어도 됨)
// 돌려주는 값: { products, propBodies, lost(정착 중 출구로 빠져 지운 개수), steps }
export function loadStage(world, stage, { claw = null, steps } = {}) {
  const propBodies = buildProps(world, stage.props || [])
  // 쌓기 배치에서 위 인형이 아래 인형 몸속에 생성되면 물리가 풀지 못하고 파묻힌 채 앉으므로, 겹치면 겹침이 풀릴 높이까지 올려서 만든다 (stageOverlap.js)
  const rels = stage.layout.map((L) => relScaleOf(stage, L))
  const spawnY = resolveSpawnY(stage.layout, rels)
  let products = stage.layout.map((L, k) => createProduct(world, null, L.id, { x: L.x, y: spawnY[k], z: L.z }, L.yaw, rels[k]))
  const n = steps ?? stage.settle ?? SETTLE_STEPS
  // 정착 중에는 감쇠를 크게 해 쌓은 더미가 굴러 흩어지지 않고 제자리에 앉게 한다 (끝나면 원래 값으로)
  const damp = products.map((p) => [p.body.linearDamping(), p.body.angularDamping()])
  for (const p of products) {
    p.body.setLinearDamping(SETTLE_LIN_DAMP)
    p.body.setAngularDamping(SETTLE_ANG_DAMP)
  }
  for (let i = 0; i < n; i++) {
    if (claw) claw.step()
    stepWorld(world)
  }
  products.forEach((p, i) => {
    p.body.setLinearDamping(damp[i][0])
    p.body.setAngularDamping(damp[i][1])
  })
  // 정착 중 출구 구멍·바닥 아래로 빠진 인형은 뺀다 (배치가 출구를 막지 않으니 보통 0)
  const gone = products.filter((p) => p.body.translation().y < ACQUIRE_Y)
  for (const p of gone) removeProduct(world, null, p)
  products = products.filter((p) => !gone.includes(p))
  // 모두 재운다: 집게가 닿은 더미만 깨어난다. 되돌릴 자리도 정착한 자리로
  for (const p of products) {
    const t = p.body.translation()
    p.home = { x: t.x, y: t.y, z: t.z }
    p.body.setLinvel({ x: 0, y: 0, z: 0 }, false)
    p.body.setAngvel({ x: 0, y: 0, z: 0 }, false)
    p.body.sleep()
  }
  return { products, propBodies, lost: gone.length, steps: n }
}

export function unloadStage(world, loaded) {
  for (const p of loaded.products) removeProduct(world, null, p)
  removeProps(world, loaded.propBodies)
  loaded.products = []
  loaded.propBodies = []
}
