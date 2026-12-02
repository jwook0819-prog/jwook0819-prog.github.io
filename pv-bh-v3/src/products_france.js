// 월드투어 3 프랑스 상품 6종 (오리지널 가칭): 마카롱 키링(★1) · 크루아상 쿠션(★1) · 바게트 인형(★2) · 불독 '불봉'(★2) · 베레모 수탉(★3) · 마카롱 탑 대왕(★4, 보스 대왕판)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread).
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_FRANCE = {
  macaron: {
    id: 'macaron', name: { ko: '마카롱 키링', en: 'Macaron Keyring' }, grade: 1, top: 0.5, aimR: 0.36,
    colliders: [
      { shape: 'cylinder', halfH: 0.17, r: 0.34, y: 0.17, massShare: 0.85 }, // 쿠키-크림-쿠키 (납작한 원반)
      ...ringBalls(0.1, 0.035, 0.46, 0.15), // 위 키링 고리
    ],
  },
  croissant: {
    id: 'croissant', name: { ko: '크루아상 쿠션', en: 'Croissant Cushion' }, grade: 1, top: 0.62, aimR: 0.42,
    colliders: [
      { shape: 'ball', r: 0.27, y: 0.27, massShare: 0.5 }, // 가운데 통통한 마디 (납작하지 않게 부풀림)
      { shape: 'ball', r: 0.19, x: -0.27, z: 0.1, y: 0.2, massShare: 0.2 }, // 휘어진 양끝
      { shape: 'ball', r: 0.19, x: 0.27, z: 0.1, y: 0.2, massShare: 0.2 },
      ...ringBalls(0.09, 0.035, 0.58, 0.1, 5), // 위 태그 끈 고리 (집게 발이 걸린다)
    ],
  },
  baguette: {
    id: 'baguette', name: { ko: '바게트 인형', en: 'Baguette Buddy' }, grade: 2, top: 1.0, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.45 }, // 통통한 빵 몸통 (아래)
      { shape: 'ball', r: 0.27, y: 0.62, massShare: 0.45 }, // 빵 머리 (위)
      ...ringBalls(0.12, 0.04, 0.93, 0.1), // 머리 위 리본 매듭 고리 (집게 발이 걸린다)
    ],
  },
  bulldog: {
    id: 'bulldog', name: { ko: '불독 불봉', en: 'Bulbong the Bulldog' }, grade: 2, top: 1.3, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.62 }, // 몸통
      { shape: 'ball', r: 0.3, y: 0.82, massShare: 0.3 }, // 큰 머리
      { shape: 'capsule', halfH: 0.07, r: 0.06, x: -0.2, y: 1.18, massShare: 0.04 }, // 박쥐 귀 (집게 발이 걸린다)
      { shape: 'capsule', halfH: 0.07, r: 0.06, x: 0.2, y: 1.18, massShare: 0.04 },
    ],
  },
  rooster: {
    id: 'rooster', name: { ko: '베레모 수탉', en: 'Beret Rooster' }, grade: 3, top: 1.12, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.58 }, // 통통한 몸
      { shape: 'ball', r: 0.22, y: 0.74, z: 0.08, massShare: 0.2 }, // 머리
      { shape: 'cylinder', halfH: 0.04, r: 0.27, y: 0.99, z: 0.04, massShare: 0.1 }, // 납작한 베레모
      { shape: 'ball', r: 0.15, y: 0.58, z: -0.36, massShare: 0.12 }, // 꼬리깃 (뒤로 쏠림)
    ],
  },
  macatower: {
    id: 'macatower', name: { ko: '마카롱 탑 대왕', en: 'Grand Macaron Tower' }, bossName: { ko: '대왕 마카롱 탑', en: 'Giant Macaron Tower' }, grade: 4, top: 1.1, aimR: 0.34,
    colliders: [
      { shape: 'cylinder', halfH: 0.13, r: 0.3, y: 0.13, massShare: 0.45 }, // 3단 쌓은 마카롱 (집게 벌림에 맞춰 폭 0.6)
      { shape: 'cylinder', halfH: 0.11, r: 0.24, y: 0.37, massShare: 0.28 },
      { shape: 'cylinder', halfH: 0.1, r: 0.18, y: 0.58, massShare: 0.17 },
    ],
  },
}

export const PRODUCT_TUNING_FRANCE = {
  macaron: { dens: 1.5, friction: 0.9, restitution: 0, angularDamping: 3.5 }, // 작고 미끄러운 원반
  croissant: { dens: 1.5, friction: 1.0, restitution: 0, angularDamping: 3.5 }, // 납작해서 미끄러짐
  baguette: { dens: 0.9, friction: 1.5, restitution: 0, angularDamping: 3.5 }, // 짧고 통통 + 리본 고리
  bulldog: { dens: 1.2, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  rooster: { dens: 1.1, friction: 1.55, restitution: 0, angularDamping: 4 },
  macatower: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 4 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_FRANCE = {
  macaron: { ko: '파리 파티스리 진열장에서 온 파스텔 마카롱. 키링 고리에 집게를 걸어 보자.', en: 'A pastel macaron from a Paris patisserie window. Hook the keyring loop!' },
  croissant: { ko: '겹겹이 부푼 크루아상 쿠션. 위의 태그 끈에 집게를 걸어 보자.', en: 'A flaky, puffy croissant cushion. Hook the tag loop on top.' },
  baguette: { ko: '통통하게 구운 바게트 친구. 머리 위 리본에 집게를 걸어 보자.', en: 'A plump baguette buddy. Hook the ribbon on its head.' },
  bulldog: { ko: '박쥐 귀가 쫑긋한 프렌치 불독 불봉. 귀에 집게가 걸려요.', en: 'Bulbong, a French bulldog with perky bat ears. Claws catch on them.' },
  rooster: { ko: '베레모를 쓴 갈리아 수탉. 꼬리가 무거워 뒤로 기울어요.', en: 'A Gallic rooster in a beret. Its heavy tail tips it backward.' },
  macatower: { ko: '마카롱을 높이 쌓은 대왕 탑. 프랑스 편의 마지막 도전!', en: 'A towering stack of macarons. The final challenge of France!' },
}
