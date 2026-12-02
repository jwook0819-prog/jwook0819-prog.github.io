// 우주 히든 스테이지 · 토성 인형 (신규 5종, 초안): 고리 조각 쿠션(★1) · 얼음 펭귄 비행사(★2) · 고리 훌라후프 키링(★2) · 얼음 거북 수호자(★3) · 고리의 수호왕(★4 보스)
// 우주비행사 곰(astrobear, 미국)은 products.js 의 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
// docs/planning/SPACE_STAGE_PLAN.md 3-4절 기획, 7절 규칙(신규 인형은 초안만)에 따라 간단한 1차 형태로만 작성했다.
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_SPACE_SATURN = {
  ringcushion: {
    id: 'ringcushion', name: { ko: '고리 조각 쿠션', en: 'Ring Piece Cushion' }, grade: 1, top: 0.3, aimR: 0.48,
    colliders: [{ shape: 'cylinder', halfH: 0.14, r: 0.39, y: 0.14, massShare: 1 }], // 금빛 도넛 모양 쿠션(2026-11-16: 납작해서 안 잡힘 — ×1.15)
  },
  icepenguin: {
    id: 'icepenguin', name: { ko: '얼음 펭귄 비행사', en: 'Ice Penguin Pilot' }, grade: 2, top: 0.95, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.55 }, // 몸통
      { shape: 'ball', r: 0.2, y: 0.68, massShare: 0.3 }, // 머리
      { shape: 'capsule', halfH: 0.1, r: 0.06, y: 0.3, z: -0.28, massShare: 0.15 }, // 등에 멘 제트팩
    ],
  },
  hulahoop: {
    id: 'hulahoop', name: { ko: '고리 훌라후프 키링', en: 'Saturn Ring Keyring' }, grade: 2, top: 0.86, aimR: 0.42,
    colliders: [{ shape: 'ball', r: 0.27, y: 0.34, massShare: 0.55 }, ...ringBalls(0.4, 0.045, 0.34, 0.2), { shape: 'ball', r: 0.05, y: 0.6, massShare: 0.05 }, ...ringBalls(0.14, 0.04, 0.8, 0.2)], // 토성 구슬 + 적도 고리 + 꼭대기 걸이 고리(집게가 걸리는 수평 고리)
  },
  iceturtle: {
    id: 'iceturtle', name: { ko: '얼음 거북 수호자', en: 'Ice Turtle Guardian' }, grade: 3, top: 0.5, aimR: 0.38,
    colliders: [
      { shape: 'cylinder', halfH: 0.1, r: 0.32, y: 0.28, massShare: 0.5 }, // 고리 모양 등껍질
      { shape: 'ball', r: 0.16, y: 0.2, z: 0.3, massShare: 0.3 }, // 머리
      { shape: 'ball', r: 0.06, x: -0.2, y: 0.08, z: 0.18, massShare: 0.05 },
      { shape: 'ball', r: 0.06, x: 0.2, y: 0.08, z: 0.18, massShare: 0.05 },
      { shape: 'ball', r: 0.06, x: -0.2, y: 0.08, z: -0.18, massShare: 0.05 },
      { shape: 'ball', r: 0.06, x: 0.2, y: 0.08, z: -0.18, massShare: 0.05 },
    ],
  },
  ringking: {
    id: 'ringking', name: { ko: '고리의 수호왕', en: 'Guardian King of the Rings' }, bossName: { ko: '고리의 수호왕', en: 'Guardian King of the Rings' }, grade: 4, top: 1.02, aimR: 0.33,
    // 2026-11-16: 다른 행성 보스(화성 0.74·목성 0.76)보다 제트팩이 몸통 밖으로 많이 튀어나와(원래 반지름 0.44) 전체 지름이 0.88로 커서
    // 출구를 지나다 바깥쪽(제트팩 쪽)으로 더 잘 걸렸다 — moonking 과 같은 비율(×0.8125)로 전체를 줄이고, 제트팩은 몸 쪽으로 더 바짝 당겼다(z -0.36→-0.27)
    colliders: [
      { shape: 'ball', r: 0.31, y: 0.31, massShare: 0.5 }, // 몸통(펭귄 확대판)
      { shape: 'ball', r: 0.21, y: 0.72, massShare: 0.3 }, // 머리
      { shape: 'capsule', halfH: 0.11, r: 0.065, y: 0.31, z: -0.27, massShare: 0.2 }, // 제트팩(몸 쪽으로 당김)
    ],
  },
}

export const PRODUCT_TUNING_SPACE_SATURN = {
  ringcushion: { dens: 1.4, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  icepenguin: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  hulahoop: { dens: 1.5, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  iceturtle: { dens: 1.2, friction: 1.4, restitution: 0, angularDamping: 3.8 },
  ringking: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 4 },
}

export const PRODUCT_DESC_SPACE_SATURN = {
  ringcushion: { ko: '토성의 고리 한 조각을 닮은 금빛 도넛 쿠션.', en: 'A golden ring-shaped cushion, like a sliver of Saturn\u2019s rings.' },
  icepenguin: { ko: '고글과 미니 제트팩을 멘 얼음 펭귄 비행사.', en: 'An ice penguin pilot with goggles and a mini jetpack.' },
  hulahoop: { ko: '보석 박힌 금빛 고리를 두른 토성 구슬 키링.', en: 'A Saturn-bead keyring with a gem-studded golden ring.' },
  iceturtle: { ko: '등껍질이 토성의 고리 모양인 거북이.', en: 'A turtle whose shell looks like Saturn\u2019s rings.' },
  ringking: { ko: '거대한 제트팩을 멘 고리의 수호왕. 우주 히든 스테이지의 보스!', en: 'The Guardian King of the Rings — boss of the hidden space stage!' },
}
