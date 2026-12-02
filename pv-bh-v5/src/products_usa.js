// 월드투어 4 미국 상품 6종 (오리지널 가칭): 핫도그 키링(★1) · 팝콘 통 쿠션(★1, 굴러감) · 들소 인형(★2) · 야구공 말랑이(★2, 굴러감) · 우주비행사 곰(★3) · 대머리독수리 대장(★4, 보스 대왕판)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread). 그림은 visual/products_usa_visual.js (치수는 충돌체와 같게 맞춘다)
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_USA = {
  hotdog: {
    id: 'hotdog', name: { ko: '핫도그 키링', en: 'Hot Dog Keyring' }, grade: 1, top: 1.0, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.55 }, // 빵 몸통 (서 있는 통통한 핫도그)
      { shape: 'ball', r: 0.24, y: 0.7, massShare: 0.35 }, // 소시지 머리
      ...ringBalls(0.12, 0.035, 0.96, 0.1), // 머리 위 케첩 매듭 고리 (집게 발이 걸린다)
    ],
  },
  popcorn: {
    id: 'popcorn', name: { ko: '팝콘 통 쿠션', en: 'Popcorn Cushion' }, grade: 1, top: 0.76, aimR: 0.4,
    colliders: [
      { shape: 'cylinder', halfH: 0.2, r: 0.34, y: 0.2, massShare: 0.5 }, // 낮고 넓은 팝콘 통 (굴러간다)
      { shape: 'ball', r: 0.2, y: 0.56, massShare: 0.2 }, // 가운데 팝콘 뭉치
      ...ringBalls(0.18, 0.14, 0.48, 0.3, 4), // 둘레 팝콘 뭉치 4개 (집게 발이 걸린다)
    ],
  },
  bison: {
    id: 'bison', name: { ko: '들소 인형', en: 'Bison Buddy' }, grade: 2, top: 1.05, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.5 }, // 몸통
      { shape: 'ball', r: 0.27, y: 0.72, z: 0.06, massShare: 0.28 }, // 큰 머리
      { shape: 'ball', r: 0.2, y: 0.62, z: -0.17, massShare: 0.12 }, // 어깨 혹
      { shape: 'capsule', halfH: 0.05, r: 0.05, x: -0.2, y: 0.95, z: 0.04, massShare: 0.05 }, // 작은 뿔 (집게 발이 걸린다)
      { shape: 'capsule', halfH: 0.05, r: 0.05, x: 0.2, y: 0.95, z: 0.04, massShare: 0.05 },
    ],
  },
  baseball: {
    id: 'baseball', name: { ko: '야구공 말랑이', en: 'Baseball Squish' }, grade: 2, top: 0.65, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.88 }, // 공 (굴러간다)
      ...ringBalls(0.12, 0.03, 0.62, 0.12, 5), // 위 꼭지 고리 (집게 발이 걸린다)
    ],
  },
  astrobear: {
    id: 'astrobear', name: { ko: '우주비행사 곰', en: 'Astro Bear' }, grade: 3, top: 1.02, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.5 }, // 우주복 몸통
      { shape: 'ball', r: 0.29, y: 0.68, massShare: 0.38 }, // 헬멧 쓴 큰 머리
      ...ringBalls(0.11, 0.035, 0.98, 0.12), // 헬멧 위 안테나 고리 (집게 발이 걸린다)
    ],
  },
  eagle: {
    id: 'eagle', name: { ko: '대머리독수리 대장', en: 'Bald Eagle Captain' }, bossName: { ko: '대왕 대머리독수리 대장', en: 'Giant Bald Eagle Captain' }, grade: 4, top: 1.0, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.5 }, // 통통한 몸
      { shape: 'ball', r: 0.24, y: 0.72, z: 0.04, massShare: 0.25 }, // 흰 머리
      { shape: 'cuboid', hx: 0.07, hy: 0.2, hz: 0.22, x: -0.35, y: 0.36, massShare: 0.07 }, // 접은 날개 (폭 0.84)
      { shape: 'cuboid', hx: 0.07, hy: 0.2, hz: 0.22, x: 0.35, y: 0.36, massShare: 0.07 },
      { shape: 'ball', r: 0.05, y: 0.68, z: 0.3, massShare: 0.02 }, // 부리
      { shape: 'ball', r: 0.1, y: 0.22, z: -0.32, massShare: 0.04 }, // 꼬리깃 (뒤로 쏠림)
    ],
  },
}

// 굴러가는 상품(popcorn·baseball)은 구름 저항(angularDamping)을 낮게. 선형 감쇠는 전역(PRODUCT_LIN_DAMP)이라 그대로
export const PRODUCT_TUNING_USA = {
  hotdog: { dens: 1.3, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  popcorn: { dens: 0.9, friction: 1.1, restitution: 0, angularDamping: 0.7 }, // 둥근 통이라 경사에서 굴러간다
  bison: { dens: 1.2, friction: 1.55, restitution: 0, angularDamping: 3.5 },
  baseball: { dens: 0.6, friction: 1.0, restitution: 0, angularDamping: 0.4 }, // 가벼운 공 (가장 잘 굴러감)
  astrobear: { dens: 1.1, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  eagle: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 4 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_USA = {
  hotdog: { ko: '빵 두 개로 폭 감싼 통통한 핫도그. 머리 위 케첩 매듭에 집게를 걸어 보자.', en: 'A plump hot dog snug in its buns. Hook the ketchup knot on its head.' },
  popcorn: { ko: '극장에서 온 말랑한 팝콘 통 쿠션. 데굴데굴 굴러가니 조심!', en: 'A squishy movie-night popcorn tub. Watch it roll!' },
  bison: { ko: '넓은 초원을 누비던 들소 친구. 작은 뿔에 집게가 걸려요.', en: 'A bison buddy from the wide prairie. Claws catch on its little horns.' },
  baseball: { ko: '말랑말랑 야구공 쿠션. 공이라 데굴데굴 잘 굴러요.', en: 'A squishy baseball that rolls every which way.' },
  astrobear: { ko: '헬멧을 쓰고 우주를 탐사하는 곰. 안테나 고리에 집게를 걸어 보자.', en: 'A space-exploring bear in a helmet. Hook the antenna loop.' },
  eagle: { ko: '하늘을 지키는 흰머리 독수리 대장. 미국 편의 마지막 도전!', en: 'The bald eagle captain who guards the skies. The final challenge of the USA!' },
}
