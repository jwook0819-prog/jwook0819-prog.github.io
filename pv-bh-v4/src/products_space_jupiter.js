// 우주 히든 스테이지 · 목성 인형 5종(초안): 목성 줄무늬 쿠션(★1) · 이오 화산 키링(★2) · 폭풍 비행정(★2) ·
// 유로파 심해 해파리(★3) · 목성의 폭풍 대왕(★4 보스). docs/planning/SPACE_STAGE_PLAN.md 패턴 + 실제 천문학 조사 근거:
//  · 목성 표면 = 암모니아·수증기 구름이 만든 가로 줄무늬(짙은 "벨트"·옅은 "존")와 대적점(지구보다 큰 역방향 폭풍, 300년 이상 유지, 풍속 400km/h대)
//  · 갈릴레이 위성 4개(1610년 갈릴레오 발견): 이오(태양계에서 가장 화산활동이 활발, 황 화합물 때문에 노랑-주황빛),
//    유로파(얼음 각질 아래 액체 바다 추정, 표면에 갈라진 틈 무늬), 가니메데(태양계 최대 위성), 칼리스토(크레이터로 뒤덮인 고대 지형)
//  · 보스는 로마 신화의 주피터(유피테르, 번개와 독수리를 거느린 신들의 왕) 모티프 + 목성의 소용돌이·고리 장식
// 우주비행사 곰(astrobear, 미국)은 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_SPACE_JUPITER = {
  jupiterbelt: {
    id: 'jupiterbelt', name: { ko: '목성 줄무늬 쿠션', en: 'Jupiter Belt Cushion' }, grade: 1, top: 0.64, aimR: 0.4,
    colliders: [{ shape: 'ball', r: 0.33, y: 0.33, massShare: 1 }], // 가로 줄무늬+대적점 무늬를 두른 둥근 쿠션(다른 행성 쿠션과 같은 두께)
  },
  iovolcano: {
    id: 'iovolcano', name: { ko: '이오 화산 키링', en: 'Io Volcano Keyring' }, grade: 2, top: 0.5, aimR: 0.3,
    colliders: [
      { shape: 'ball', r: 0.2, y: 0.2, massShare: 0.75 }, // 노랑-주황 화산 달 본체
      ...ringBalls(0.1, 0.03, 0.42, 0.25), // 위 키링 고리
    ],
  },
  stormrider: {
    id: 'stormrider', name: { ko: '폭풍 비행정', en: 'Storm Rider Blimp' }, grade: 2, top: 0.6, aimR: 0.36,
    colliders: [
      { shape: 'capsule', halfH: 0.18, r: 0.16, y: 0.38, massShare: 0.6 }, // 길쭉한 비행선 선체(소용돌이를 탐사하는 설정)
      { shape: 'ball', r: 0.1, y: 0.18, massShare: 0.4 }, // 아래 매달린 곤돌라
    ],
  },
  europajelly: {
    id: 'europajelly', name: { ko: '유로파 심해 해파리', en: 'Europa Deep-Sea Jelly' }, grade: 3, top: 0.78, aimR: 0.36,
    colliders: [
      { shape: 'ball', r: 0.24, y: 0.5, massShare: 0.55 }, // 둥근 유리질 갓(얼음 각질 아래 바다 생명체 상상)
      { shape: 'capsule', halfH: 0.14, r: 0.028, x: -0.14, y: 0.2, massShare: 0.15 }, // 늘어진 다리
      { shape: 'capsule', halfH: 0.14, r: 0.028, x: 0.14, y: 0.2, massShare: 0.15 },
      { shape: 'capsule', halfH: 0.12, r: 0.026, y: 0.18, massShare: 0.15 },
    ],
  },
  jupiterking: {
    id: 'jupiterking', name: { ko: '목성의 폭풍 대왕', en: 'Jupiter Storm King' }, bossName: { ko: '목성의 폭풍 대왕', en: 'Great Jupiter Storm King' }, grade: 4, top: 1.5, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.38, y: 0.4, massShare: 0.55 }, // 로마 신화 주피터(유피테르) 모티프 — 거대한 몸통
      { shape: 'ball', r: 0.33, y: 1.02, massShare: 0.3 }, // 머리
      { shape: 'capsule', halfH: 0.14, r: 0.09, x: -0.26, y: 0.95, massShare: 0.075 }, // 독수리 날개(양쪽)
      { shape: 'capsule', halfH: 0.14, r: 0.09, x: 0.26, y: 0.95, massShare: 0.075 },
    ],
  },
}

export const PRODUCT_TUNING_SPACE_JUPITER = {
  jupiterbelt: { dens: 1.3, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  iovolcano: { dens: 1.1, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  stormrider: { dens: 1.1, friction: 1.3, restitution: 0, angularDamping: 3.2 },
  europajelly: { dens: 0.9, friction: 1.2, restitution: 0.05, angularDamping: 3 },
  jupiterking: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 4 },
}

export const PRODUCT_DESC_SPACE_JUPITER = {
  jupiterbelt: { ko: '목성의 갈색·주황 줄무늬(벨트·존)와 대적점을 두른 둥근 쿠션.', en: 'A round cushion banded like Jupiter\u2019s belts and zones, with a Great-Red-Spot patch.' },
  iovolcano: { ko: '태양계에서 가장 화산활동이 활발한 위성 이오를 닮은 키링. 황 화합물의 노랑-주황빛과 작은 화산 돌기가 특징.', en: 'A keyring modeled on Io, the most volcanically active moon in the solar system.' },
  stormrider: { ko: '목성의 거센 소용돌이 폭풍 속을 탐험하는 작은 비행정.', en: 'A tiny airship built to explore Jupiter\u2019s raging storm vortices.' },
  europajelly: { ko: '얼음 각질 아래 바다가 있을 것으로 추정되는 위성 유로파에서 상상한 심해 해파리.', en: 'An imagined deep-sea jelly from Europa, the icy moon thought to hide a subsurface ocean.' },
  jupiterking: { ko: '로마 신화의 신들의 왕 유피테르(주피터)를 본뜬 폭풍의 대왕. 독수리 날개와 소용돌이 왕관을 둘렀다. 우주 히든 스테이지의 보스!', en: 'The storm king modeled on Jupiter, king of the Roman gods — with eagle wings and a swirling crown. The hidden space stage boss!' },
}
