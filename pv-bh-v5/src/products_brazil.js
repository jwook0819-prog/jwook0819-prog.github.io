// 월드투어 5 브라질 상품 6종 (오리지널 가칭): 축구공 키링(★1, 굴러감) · 파인애플 쿠션(★1) · 투칸 인형(★2) · 나무늘보 인형(★2, 긴 팔이 걸림) · 카피바라 인형(★3) · 축제 깃털 앵무새(★4, 보스 대왕판)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread). 그림은 visual/products_brazil_visual.js (치수는 충돌체와 같게 맞춘다)
// 기믹이 '리듬 진동 바닥'이라 마찰은 중간(미국보다 낮게), 반발 0, 각감쇠 중간. 실존 상표·팀·대회 로고·국기 문양 없음
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_BRAZIL = {
  soccerball: {
    id: 'soccerball', name: { ko: '축구공 키링', en: 'Soccer Ball Keyring' }, grade: 1, top: 0.65, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.88 }, // 공 (굴러간다)
      ...ringBalls(0.12, 0.03, 0.62, 0.12, 5), // 위 꼭지 키링 고리 (집게 발이 걸린다)
    ],
  },
  pineapple: {
    id: 'pineapple', name: { ko: '파인애플 쿠션', en: 'Pineapple Cushion' }, grade: 1, top: 0.9, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.7 }, // 둥근 열매 몸통
      ...[0, 1, 2, 3].map((k) => ({ shape: 'capsule', halfH: 0.07, r: 0.05, x: 0.12 * Math.cos((k * Math.PI) / 2), y: 0.78, z: 0.12 * Math.sin((k * Math.PI) / 2), massShare: 0.075 })), // 위 잎 돌기 4개 (집게 발이 걸린다)
    ],
  },
  toucan: {
    id: 'toucan', name: { ko: '투칸 인형', en: 'Toucan Buddy' }, grade: 2, top: 1.0, aimR: 0.36,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.5 }, // 몸통
      { shape: 'ball', r: 0.24, y: 0.68, massShare: 0.26 }, // 머리
      { shape: 'ball', r: 0.1, y: 0.66, z: 0.3, massShare: 0.08 }, // 짧고 굵은 큰 부리 (뿌리)
      { shape: 'ball', r: 0.07, y: 0.64, z: 0.38, massShare: 0.04 }, // 부리 끝 (머리 앞면에서 길이 0.21)
      ...ringBalls(0.11, 0.035, 0.96, 0.12), // 머리 위 깃 장식 고리 (집게 발이 걸린다)
    ],
  },
  sloth: {
    id: 'sloth', name: { ko: '나무늘보 인형', en: 'Sloth Buddy' }, grade: 2, top: 0.95, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.32, y: 0.32, massShare: 0.48 }, // 통통한 몸통
      { shape: 'ball', r: 0.22, y: 0.66, z: 0.04, massShare: 0.22 }, // 작은 얼굴
      { shape: 'capsule', halfH: 0.1, r: 0.06, x: -0.37, y: 0.5, massShare: 0.1 }, // 짧은 양팔 (길이 0.32, 갈고리처럼 발이 걸린다)
      { shape: 'capsule', halfH: 0.1, r: 0.06, x: 0.37, y: 0.5, massShare: 0.1 },
      ...ringBalls(0.1, 0.035, 0.92, 0.1, 5), // 머리 위 잎 뭉치 고리
    ],
  },
  capybara: {
    id: 'capybara', name: { ko: '카피바라 인형', en: 'Capybara Buddy' }, grade: 3, top: 0.98, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.36, y: 0.36, massShare: 0.58 }, // 둥글고 넓적한 몸통 (폭 0.72)
      { shape: 'ball', r: 0.24, y: 0.66, z: 0.1, massShare: 0.27 }, // 머리
      ...ringBalls(0.1, 0.035, 0.93, 0.15, 5).map((b) => ({ ...b, z: b.z + 0.1 })), // 머리(z 0.1) 위 귤 모자 고리 (집게 발이 걸린다)
    ],
  },
  parrot: {
    id: 'parrot', name: { ko: '축제 깃털 앵무새', en: 'Festival Parrot' }, bossName: { ko: '대왕 축제 깃털 앵무새', en: 'Giant Festival Parrot' }, grade: 4, top: 1.0, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.5 }, // 통통한 몸
      { shape: 'ball', r: 0.24, y: 0.72, z: 0.04, massShare: 0.24 }, // 머리
      { shape: 'cuboid', hx: 0.06, hy: 0.2, hz: 0.2, x: -0.34, y: 0.36, massShare: 0.07 }, // 몸에 붙여 접은 날개 (폭 0.80)
      { shape: 'cuboid', hx: 0.06, hy: 0.2, hz: 0.2, x: 0.34, y: 0.36, massShare: 0.07 },
      { shape: 'ball', r: 0.06, y: 0.68, z: 0.3, massShare: 0.02 }, // 짧은 부리
      { shape: 'ball', r: 0.1, y: 0.2, z: -0.33, massShare: 0.05 }, // 꼬리 깃 (뒤로 쏠림)
    ],
  },
}

// soccerball 만 구름 저항을 낮게(굴러감), 나머지는 중간. 마찰은 진동 바닥에서 미끄러지도록 중간, 반발 0
export const PRODUCT_TUNING_BRAZIL = {
  soccerball: { dens: 0.6, friction: 0.9, restitution: 0, angularDamping: 1.5 },
  pineapple: { dens: 1.1, friction: 1.2, restitution: 0, angularDamping: 3 },
  toucan: { dens: 1.1, friction: 1.2, restitution: 0, angularDamping: 3 },
  sloth: { dens: 1.2, friction: 1.25, restitution: 0, angularDamping: 3 },
  capybara: { dens: 1.2, friction: 1.2, restitution: 0, angularDamping: 3 },
  parrot: { dens: 1.0, friction: 1.15, restitution: 0, angularDamping: 3 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_BRAZIL = {
  soccerball: { ko: '운동장을 누비던 말랑한 축구공 키링. 데굴데굴 굴러가니 조심!', en: 'A squishy soccer ball keyring from the playground. Watch it roll!' },
  pineapple: { ko: '달콤한 열대 과일 파인애플 쿠션. 위쪽 잎사귀에 집게를 걸어 보자.', en: 'A sweet tropical pineapple cushion. Hook its leafy crown.' },
  toucan: { ko: '커다란 부리가 매력인 열대우림의 투칸. 머리 위 깃 고리를 노려 보자.', en: 'A rainforest toucan with a big cheerful beak. Aim for the feather loop on its head.' },
  sloth: { ko: '느긋느긋 나뭇가지에 매달린 나무늘보. 긴 팔에 집게가 걸려요.', en: 'A laid-back sloth hanging around. Claws catch on its long arms.' },
  capybara: { ko: '어디서나 느긋한 카피바라. 머리 위 귤 모자 고리에 집게를 걸어 보자.', en: 'A chill capybara who gets along with everyone. Hook the tangerine hat ring.' },
  parrot: { ko: '화려한 깃털로 축제를 이끄는 앵무새. 브라질 편의 마지막 도전!', en: 'The parrot who leads the festival in dazzling feathers. The final challenge of Brazil!' },
}
