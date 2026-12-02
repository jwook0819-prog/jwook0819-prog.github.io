// 월드투어 6 호주 상품 6종 (오리지널 가칭): 코알라 인형(★1) · 웜뱃 인형(★1, 통나무 같은 통통 몸) · 쿼카 인형(★2, 혀를 내민 웃는 얼굴·잘 굴러감) · 쿠카부라 인형(★2, 큰 머리라 앞으로 기울어짐) · 오리너구리 인형(★3, 앉은 자세·말려 올라간 꼬리) · 아기 품은 캥거루(★4, 보스 대왕판, 주머니 테두리 고리)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread). 그림은 visual/products_australia_visual.js (치수는 충돌체와 같게 맞춘다)
// 기믹이 '깡충 패드'(패드 위 인형이 박자마다 톡 튐)라 쿼카만 구름 저항을 낮추고 나머지는 중간. 반발 0
// 2026-10-29 재설계(docs/art/인형_디자인기준_2026-10-29.md): 납작한 미트파이 쿠션을 웜뱃으로 교체, 오리너구리는 눕지 않고 앉은 자세, 나머지는 실제 동물 시그니처로 다듬음
// 금지: 오페라하우스·울루루·원주민 무늬·UGG·산불 연기·경마/슬롯 연출, 'Captain Kangaroo'·'Skippy' 이름, 지역마다 다른 영어 낱말
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_AUSTRALIA = {
  koala: {
    id: 'koala', name: { ko: '코알라 인형', en: 'Koala Buddy' }, grade: 1, top: 1.1, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.6 }, // 둥근 몸통
      { shape: 'ball', r: 0.27, y: 0.82, massShare: 0.32 }, // 머리
      { shape: 'ball', r: 0.1, x: -0.25, y: 0.99, z: -0.02, massShare: 0.04 }, // 큰 둥근 귀 (집게 발이 걸린다)
      { shape: 'ball', r: 0.1, x: 0.25, y: 0.99, z: -0.02, massShare: 0.04 },
    ],
  },
  wombat: {
    id: 'wombat', name: { ko: '웜뱃 인형', en: 'Wombat Buddy' }, grade: 1, top: 0.78, aimR: 0.42,
    colliders: [
      { shape: 'ball', r: 0.35, y: 0.36, z: -0.18, massShare: 0.26 }, // 통나무처럼 두툼한 통 몸 = 공 3개를 앞뒤로 이은 길쭉한 통 (폭 0.7, 높이 0.7, 길이 약 1.0)
      { shape: 'ball', r: 0.35, y: 0.36, z: -0.02, massShare: 0.26 },
      { shape: 'ball', r: 0.34, y: 0.36, z: 0.1, massShare: 0.2 },
      { shape: 'ball', r: 0.21, y: 0.54, z: 0.36, massShare: 0.2 }, // 몸에 파묻힌 작은 머리 (뭉툭한 코가 앞으로)
      { shape: 'ball', r: 0.055, x: -0.14, y: 0.72, z: 0.3, massShare: 0.04 }, // 작은 둥근 귀 (집게 발이 걸린다)
      { shape: 'ball', r: 0.055, x: 0.14, y: 0.72, z: 0.3, massShare: 0.04 },
    ],
  },
  quokka: {
    id: 'quokka', name: { ko: '쿼카 인형', en: 'Quokka Buddy' }, grade: 2, top: 0.98, aimR: 0.32,
    colliders: [
      { shape: 'ball', r: 0.29, y: 0.29, massShare: 0.5 }, // 아래가 넓은 서양배 몸통
      { shape: 'ball', r: 0.22, y: 0.52, z: 0.05, massShare: 0.15 }, // 앞으로 웅크린 가슴
      { shape: 'ball', r: 0.22, y: 0.76, z: 0.08, massShare: 0.25 }, // 웃는 얼굴
      { shape: 'ball', r: 0.09, y: 0.7, z: 0.27, massShare: 0.04 }, // 짧고 둥글게 나온 주둥이
      { shape: 'ball', r: 0.06, x: -0.2, y: 0.88, z: 0.0, massShare: 0.03 }, // 작고 둥근 귀 (머리 옆에 낮게)
      { shape: 'ball', r: 0.06, x: 0.2, y: 0.88, z: 0.0, massShare: 0.03 },
    ],
  },
  kookaburra: {
    id: 'kookaburra', name: { ko: '쿠카부라 인형', en: 'Kookaburra Buddy' }, grade: 2, top: 1.0, aimR: 0.36,
    colliders: [
      { shape: 'ball', r: 0.28, y: 0.28, massShare: 0.38 }, // 몸통
      { shape: 'ball', r: 0.3, y: 0.7, z: 0.06, massShare: 0.42 }, // 몸통보다 큰 머리 (무게가 위·앞쪽에 쏠린다)
      { shape: 'cuboid', hx: 0.075, hy: 0.075, hz: 0.17, y: 0.64, z: 0.4, massShare: 0.08 }, // 크고 굵은 부리 (머리 앞면에서 길이 약 0.25)
      { shape: 'capsule', halfH: 0.13, r: 0.05, y: 0.2, z: -0.29, massShare: 0.12 }, // 뒤로 늘어진 줄무늬 꼬리
    ],
  },
  platypus: {
    id: 'platypus', name: { ko: '오리너구리 인형', en: 'Platypus Buddy' }, grade: 3, top: 0.98, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.31, y: 0.33, z: -0.02, massShare: 0.5 }, // 통통하게 앉은 둥근 몸
      { shape: 'ball', r: 0.21, y: 0.76, z: 0.09, massShare: 0.2 }, // 머리
      { shape: 'cuboid', hx: 0.12, hy: 0.035, hz: 0.14, y: 0.7, z: 0.38, massShare: 0.08 }, // 넓적한 주걱 부리
      { shape: 'cuboid', hx: 0.16, hy: 0.04, hz: 0.14, y: 0.045, z: -0.33, massShare: 0.08 }, // 뒤로 깔린 넓은 꼬리 (바닥 쪽)
      { shape: 'cuboid', hx: 0.165, hy: 0.12, hz: 0.04, y: 0.22, z: -0.5, massShare: 0.1 }, // 위로 말려 올라간 꼬리 끝 (집게가 걸린다)
      { shape: 'ball', r: 0.07, x: -0.24, y: 0.12, z: 0.18, massShare: 0.02 }, // 앞 물갈퀴 발
      { shape: 'ball', r: 0.07, x: 0.24, y: 0.12, z: 0.18, massShare: 0.02 },
    ],
  },
  kangaroo: {
    id: 'kangaroo', name: { ko: '아기 품은 캥거루', en: 'Pouch Kangaroo' }, bossName: { ko: '대왕 아기 품은 캥거루', en: 'Giant Pouch Kangaroo' }, grade: 4, top: 1.1, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.39 }, // 통통한 몸
      { shape: 'ball', r: 0.22, y: 0.8, z: 0.02, massShare: 0.17 }, // 머리
      { shape: 'ball', r: 0.07, y: 0.74, z: 0.36, massShare: 0.02 }, // 길게 나온 주둥이
      { shape: 'capsule', halfH: 0.08, r: 0.045, x: -0.12, y: 1.02, z: -0.02, massShare: 0.03 }, // 길고 뾰족한 선 귀
      { shape: 'capsule', halfH: 0.08, r: 0.045, x: 0.12, y: 1.02, z: -0.02, massShare: 0.03 },
      { shape: 'ball', r: 0.12, y: 0.13, z: -0.26, massShare: 0.08 }, // 굵은 꼬리 받침 (뒤로 쏠림, 바닥에 닿아 몸을 받친다)
      { shape: 'cuboid', hx: 0.085, hy: 0.05, hz: 0.13, x: -0.17, y: 0.05, z: 0.19, massShare: 0.02 }, // 크고 긴 뒷발
      { shape: 'cuboid', hx: 0.085, hy: 0.05, hz: 0.13, x: 0.17, y: 0.05, z: 0.19, massShare: 0.02 },
      { shape: 'ball', r: 0.15, x: -0.22, y: 0.2, z: -0.04, massShare: 0.04 }, // 튼튼한 뒷다리 허벅지
      { shape: 'ball', r: 0.15, x: 0.22, y: 0.2, z: -0.04, massShare: 0.04 },
      ...ringBalls(0.14, 0.035, 0.6, 0.16, 6).map((b) => ({ ...b, z: b.z + 0.22 })), // 배 앞 주머니 테두리 고리 (앞쪽 절반이 몸 밖으로 나와 집게 발이 걸린다)
    ],
  },
}

// 쿼카만 구름 저항을 낮게(잘 굴러감), 웜뱃은 묵직하고 미끄럽지 않음, 나머지는 중간. 반발 0
export const PRODUCT_TUNING_AUSTRALIA = {
  koala: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  wombat: { dens: 0.7, friction: 1.6, restitution: 0, angularDamping: 6 },
  quokka: { dens: 0.85, friction: 1.0, restitution: 0, angularDamping: 1.2 },
  kookaburra: { dens: 1.1, friction: 1.4, restitution: 0, angularDamping: 3 },
  platypus: { dens: 1.1, friction: 1.1, restitution: 0, angularDamping: 3.5 },
  kangaroo: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 3.5 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_AUSTRALIA = {
  koala: { ko: '크고 검은 코와 털 복슬한 큰 귀가 포근한 코알라 친구. 귀에 집게가 걸려요.', en: 'A cuddly koala with a big dark nose and fluffy ears. Claws catch on its ears.' },
  wombat: { ko: '통나무처럼 두툼하고 묵직한 웜뱃. 작은 귀에 집게를 걸어 보세요.', en: 'A sturdy, log-shaped wombat. Hook the claw on its little ears.' },
  quokka: { ko: '혀를 쏙 내밀고 언제나 방긋 웃는 쿼카. 동글동글해서 잘 굴러가요.', en: 'A quokka that always smiles with its tongue peeking out. It rolls easily!' },
  kookaburra: { ko: '큰 머리와 굵은 부리로 웃음소리를 내는 쿠카부라. 머리가 무거워 앞으로 기울어요.', en: 'A kookaburra with a big head and a thick beak. Its heavy head tips it forward.' },
  platypus: { ko: '주걱 부리와 말려 올라간 꼬리를 가진 오리너구리. 꼬리에 집게를 걸어 보세요.', en: 'A platypus with a flat bill and a curled-up tail. Hook the claw on its tail.' },
  kangaroo: { ko: '주머니 속 아기와 함께 폴짝! 주머니 테두리에 집게를 걸어 보자. 호주 편의 마지막 도전!', en: 'Hop along with the baby in its pouch! Hook the pouch rim. The final challenge of Australia!' },
}
