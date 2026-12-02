// 월드투어 2 일본 상품 6종 (오리지널 캐릭터 가칭): 모찌몽(★1) · 달마 오뚝이(★1) · 여우 코코(★2) · 너구리 폰타(★2) · 코이 잉어(★3) · 황금 복냥이 대장(★4, 보스는 1.8배 대왕판)
// 이 파일은 아무것도 불러오지 않는다. products.js 가 PRODUCT_TYPES·PRODUCT_TUNING 에 합친다. 그림은 visual/buildersJapan.js
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const JAPAN_ITEMS = ['mochi', 'daruma', 'fox', 'tanuki', 'koi', 'neko']

export const PRODUCTS_JAPAN = {
  mochi: {
    id: 'mochi',
    name: { ko: '모찌몽', en: 'Mochimon' },
    grade: 1,
    top: 0.6,
    aimR: 0.36,
    colliders: [{ shape: 'roundCuboid', hx: 0.26, hy: 0.18, hz: 0.23, br: 0.1, y: 0.28, massShare: 1 }], // 납작 둥근 떡 덩어리
  },
  daruma: {
    id: 'daruma',
    name: { ko: '달마 오뚝이', en: 'Daruma Roly' },
    grade: 1,
    top: 0.96,
    aimR: 0.36,
    colliders: [
      { shape: 'ball', r: 0.36, y: 0.36, massShare: 0.7 }, // 아래 배
      { shape: 'ball', r: 0.3, y: 0.66, massShare: 0.3 }, // 위 얼굴
    ],
  },
  fox: {
    id: 'fox',
    name: { ko: '여우 코코', en: 'Koko Fox' },
    grade: 2,
    top: 1.3,
    aimR: 0.32,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.5 }, // 몸통
      { shape: 'ball', r: 0.26, y: 0.76, massShare: 0.28 }, // 머리
      { shape: 'capsule', halfH: 0.09, r: 0.06, x: -0.14, y: 1.05, massShare: 0.04 }, // 선 귀 두 개 (집게 발이 걸린다)
      { shape: 'capsule', halfH: 0.09, r: 0.06, x: 0.14, y: 1.05, massShare: 0.04 },
      { shape: 'ball', r: 0.16, y: 0.3, z: -0.36, massShare: 0.14 }, // 복슬 꼬리 (뒤로 → 무게가 쏠림)
    ],
  },
  tanuki: {
    id: 'tanuki',
    name: { ko: '너구리 폰타', en: 'Ponta Tanuki' },
    grade: 2,
    top: 1.18,
    aimR: 0.38,
    colliders: [
      { shape: 'ball', r: 0.38, y: 0.38, massShare: 0.74 }, // 볼록한 배
      { shape: 'ball', r: 0.26, y: 0.86, massShare: 0.24 }, // 머리
      { shape: 'cuboid', hx: 0.1, hy: 0.02, hz: 0.12, y: 1.14, massShare: 0.02 }, // 머리 위 나뭇잎
    ],
  },
  koi: {
    id: 'koi',
    name: { ko: '코이 잉어', en: 'Koi Carp' },
    grade: 3,
    top: 0.7,
    aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.29, y: 0.3, z: 0.12, massShare: 0.45 }, // 머리 (앞 = +z)
      { shape: 'ball', r: 0.27, y: 0.29, z: -0.1, massShare: 0.35 }, // 몸 (머리와 겹쳐 짧고 통통)
      { shape: 'cuboid', hx: 0.05, hy: 0.16, hz: 0.1, y: 0.3, z: -0.34, massShare: 0.12 }, // 꼬리지느러미
      { shape: 'capsule', halfH: 0.06, r: 0.05, y: 0.63, z: -0.05, massShare: 0.08 }, // 등지느러미 (집게 발이 걸린다)
    ],
  },
  neko: {
    id: 'neko',
    name: { ko: '황금 복냥이 대장', en: 'Captain Golden Lucky Cat' },
    bossName: { ko: '대왕 황금 복냥이', en: 'Giant Golden Lucky Cat' },
    grade: 4,
    top: 1.34,
    aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.33, massShare: 0.52 }, // 몸통
      { shape: 'ball', r: 0.3, y: 0.84, massShare: 0.3 }, // 머리
      { shape: 'capsule', halfH: 0.1, r: 0.07, x: 0.27, y: 1.0, massShare: 0.08 }, // 번쩍 든 오른손 (복을 부르는 손)
      { shape: 'ball', r: 0.06, x: -0.2, y: 1.13, massShare: 0.05 }, // 귀
      { shape: 'ball', r: 0.06, x: 0.2, y: 1.13, massShare: 0.05 },
    ],
  },
}

export const TUNING_JAPAN = {
  mochi: { dens: 1, friction: 1.7, restitution: 0, angularDamping: 3.5 }, // 끈적하게 달라붙는 떡
  daruma: { dens: 1.3, friction: 1.5, restitution: 0, angularDamping: 4 },
  fox: { dens: 1.05, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  tanuki: { dens: 1.3, friction: 1.55, restitution: 0, angularDamping: 3.5 },
  koi: { dens: 1.2, friction: 1.3, restitution: 0, angularDamping: 4 },
  neko: { dens: 1, friction: 1.4, restitution: 0, angularDamping: 4 },
}

export const DESC_JAPAN = {
  mochi: { ko: '말랑말랑 하얀 떡 덩어리, 머리에 벚꽃잎 한 장', en: 'A soft white rice cake with a cherry petal' },
  daruma: { ko: '넘어져도 오뚝 일어나는 빨간 달마', en: 'A red daruma that always bounces back up' },
  fox: { ko: '신사를 지키는 빨간 목도리 아기 여우', en: 'A little shrine fox in a red scarf' },
  tanuki: { ko: '머리에 나뭇잎을 얹은 배불뚝이 너구리', en: 'A round-bellied tanuki with a leaf hat' },
  koi: { ko: '연못을 헤엄치던 알록달록 코이 잉어', en: 'A colorful koi from the garden pond' },
  neko: { ko: '손을 번쩍 들어 복을 부르는 황금 고양이 대장', en: 'The golden cat captain who waves in luck' },
}
