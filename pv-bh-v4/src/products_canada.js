// 월드투어 8 캐나다 상품 6종 (오리지널 가칭): 박새 인형(★1, 아주 둥글고 통통) · 푸틴 컵 쿠션(★1, 튀김 막대가 삐죽) · 메이플시럽 병 키링(★2, 납작 직사각 병·손잡이 고리) · 무스 인형(★2, 어깨 혹·손바닥 뿔) · 북극곰 인형(★3, 긴 목·긴 몸) · 통나무 비버 대장(★4, 보스 대왕판, 노 꼬리·갉은 통나무)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread). 그림은 visual/products_canada_visual.js (치수는 충돌체와 같게 맞춘다)
// 2026-10-29 재설계: 대표 지시(납작한 인형 금지, 실물 대상 모델 반영). 하키 퍽(납작 원반)은 박새로 교체. 기준서 docs/art/인형_디자인기준_2026-10-29.md
// 기믹이 '얼음 바닥'(마찰 낮은 얇은 구조물, src/fx.js ice)이라 인형 자체 마찰은 일반 값이다 (구조물 마찰과 작은 쪽이 이긴다). 반발 0
// 금지: 국기형 단풍잎·국기, 리그·팀 로고(NHL 등), 'Tim Hortons' 같은 상표 컵·실제 시럽 브랜드 병 모양, 'BeaverTails' 이름, 의류 브랜드 비버 로고, 음료 광고 곰 연상, 이눅슈크·토템·원주민 상징, 기마경찰
export const PRODUCT_TYPES_CANADA = {
  chickadee: {
    id: 'chickadee', name: { ko: '박새 인형', en: 'Chickadee Buddy' }, grade: 1, top: 0.84, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.32, y: 0.34, massShare: 0.56 }, // 아주 둥글고 통통한 몸
      { shape: 'ball', r: 0.21, y: 0.62, z: 0.08, massShare: 0.26 }, // 검은 모자 쓴 머리
      { shape: 'cuboid', hx: 0.07, hy: 0.045, hz: 0.14, y: 0.26, z: -0.4, massShare: 0.1 }, // 뒤로 뻗은 꼬리깃 (집게 발이 걸린다)
      { shape: 'ball', r: 0.05, y: 0.6, z: 0.29, massShare: 0.03 }, // 짧은 부리
      { shape: 'ball', r: 0.05, x: -0.2, y: 0.18, z: 0.06, massShare: 0.025 }, // 발 (작은 받침)
      { shape: 'ball', r: 0.05, x: 0.2, y: 0.18, z: 0.06, massShare: 0.025 },
    ],
  },
  poutine: {
    id: 'poutine', name: { ko: '푸틴 컵 쿠션', en: 'Poutine Cup Cushion' }, grade: 1, top: 0.94, aimR: 0.4,
    colliders: [
      { shape: 'cylinder', halfH: 0.27, r: 0.3, y: 0.27, massShare: 0.56 }, // 위가 살짝 넓은 종이컵 (바닥 지름 0.5, 입구 지름 0.68)
      { shape: 'ball', r: 0.15, x: -0.14, y: 0.74, z: 0.05, massShare: 0.11 }, // 컵 위로 삐죽 솟은 감자튀김·치즈 커드 무더기 (집게가 걸린다)
      { shape: 'ball', r: 0.15, x: 0.14, y: 0.74, z: -0.03, massShare: 0.11 },
      { shape: 'ball', r: 0.13, x: 0.0, y: 0.78, z: -0.14, massShare: 0.11 },
      { shape: 'ball', r: 0.13, x: 0.0, y: 0.78, z: 0.1, massShare: 0.11 },
    ],
  },
  maplesyrup: {
    id: 'maplesyrup', name: { ko: '메이플시럽 병 키링', en: 'Maple Syrup Bottle Keyring' }, grade: 2, top: 0.95, aimR: 0.38,
    colliders: [
      { shape: 'roundCuboid', hx: 0.25, hy: 0.31, hz: 0.14, br: 0.05, y: 0.31, massShare: 0.6 }, // 납작한 직사각 병 몸통
      { shape: 'roundCuboid', hx: 0.17, hy: 0.05, hz: 0.1, br: 0.04, y: 0.67, massShare: 0.08 }, // 어깨
      { shape: 'cylinder', halfH: 0.125, r: 0.09, y: 0.825, massShare: 0.16 }, // 목 + 검은 스크류 캡
      { shape: 'ball', r: 0.04, x: 0.2, y: 0.81, massShare: 0.04 }, // 목 옆 손잡이 고리 (집게 발이 걸린다)
      { shape: 'ball', r: 0.04, x: 0.25, y: 0.74, massShare: 0.04 },
      { shape: 'ball', r: 0.04, x: 0.2, y: 0.67, massShare: 0.04 },
      { shape: 'ball', r: 0.04, x: 0.13, y: 0.67, massShare: 0.04 },
    ],
  },
  moose: {
    id: 'moose', name: { ko: '무스 인형', en: 'Moose Buddy' }, grade: 2, top: 1.0, aimR: 0.42,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.4, massShare: 0.45 }, // 통통한 짙은 갈색 몸
      { shape: 'ball', r: 0.2, y: 0.62, z: 0.3, massShare: 0.2 }, // 큰 둥근 머리
      { shape: 'ball', r: 0.1, y: 0.53, z: 0.45, massShare: 0.06 }, // 짧게 처진 주둥이
      { shape: 'cuboid', hx: 0.28, hy: 0.09, hz: 0.04, y: 0.86, z: 0.3, massShare: 0.1 }, // 양옆으로 넓적한 작은 손바닥 뿔 (옆 인형에 걸린다)
      { shape: 'ball', r: 0.09, x: -0.15, y: 0.09, z: 0.17, massShare: 0.0475 }, // 짧고 통통한 다리 네 개
      { shape: 'ball', r: 0.09, x: 0.15, y: 0.09, z: 0.17, massShare: 0.0475 },
      { shape: 'ball', r: 0.09, x: -0.15, y: 0.09, z: -0.17, massShare: 0.0475 },
      { shape: 'ball', r: 0.09, x: 0.15, y: 0.09, z: -0.17, massShare: 0.0475 },
    ],
  },
  polarbear: {
    id: 'polarbear', name: { ko: '북극곰 인형', en: 'Polar Bear Buddy' }, grade: 3, top: 0.85, aimR: 0.44,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.38, z: -0.05, massShare: 0.5 }, // 둥글고 통통한 몸
      { shape: 'ball', r: 0.22, y: 0.6, z: 0.32, massShare: 0.2 }, // 큰 둥근 머리
      { shape: 'ball', r: 0.09, y: 0.55, z: 0.5, massShare: 0.05 }, // 살짝 길쭉한 주둥이
      { shape: 'ball', r: 0.1, x: -0.17, y: 0.1, z: 0.25, massShare: 0.0625 }, // 짧고 굵은 다리 네 개
      { shape: 'ball', r: 0.1, x: 0.17, y: 0.1, z: 0.25, massShare: 0.0625 },
      { shape: 'ball', r: 0.1, x: -0.17, y: 0.1, z: -0.28, massShare: 0.0625 },
      { shape: 'ball', r: 0.1, x: 0.17, y: 0.1, z: -0.28, massShare: 0.0625 },
    ],
  },
  logbeaver: {
    id: 'logbeaver', name: { ko: '통나무 비버 대장', en: 'Log Beaver Captain' }, bossName: { ko: '대왕 통나무 비버', en: 'Giant Log Beaver' }, grade: 4, top: 0.98, aimR: 0.42,
    colliders: [
      { shape: 'roundCuboid', hx: 0.125, hy: 0.125, hz: 0.1, br: 0.04, y: 0.18, z: 0.21, massShare: 0.3 }, // 앞에 눕힌 갉은 통나무 (집게 발이 걸리는 곳)
      { shape: 'ball', r: 0.27, y: 0.47, z: -0.1, massShare: 0.3 }, // 앉은 둥근 비버 몸
      { shape: 'ball', r: 0.21, y: 0.82, z: 0.0, massShare: 0.15 }, // 큰 머리
      { shape: 'cuboid', hx: 0.2, hy: 0.23, hz: 0.05, y: 0.52, z: -0.31, massShare: 0.1 }, // 뒤에 선 노 모양 꼬리
      { shape: 'ball', r: 0.1, x: -0.22, y: 0.09, z: 0.08, massShare: 0.075 }, // 물갈퀴 발
      { shape: 'ball', r: 0.1, x: 0.22, y: 0.09, z: 0.08, massShare: 0.075 },
    ],
  },}

// 박새는 둥글어 굴러가기 쉬워 마찰을 크게 하고 회전 감쇠를 높게, 푸틴 컵은 가벼운 종이, 시럽 병은 유리라 무겁고 미끄럽다. 반발 0
export const PRODUCT_TUNING_CANADA = {
  chickadee: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 4.5 },
  poutine: { dens: 0.9, friction: 1.1, restitution: 0, angularDamping: 3.5 },
  maplesyrup: { dens: 1.3, friction: 1.0, restitution: 0, angularDamping: 3.5 },
  moose: { dens: 1.0, friction: 1.3, restitution: 0, angularDamping: 3.5 },
  polarbear: { dens: 1.2, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  logbeaver: { dens: 1.1, friction: 1.4, restitution: 0, angularDamping: 3.5 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_CANADA = {
  chickadee: { ko: '검은 모자와 하얀 볼의 통통한 박새 인형. 뒤로 뻗은 꼬리깃을 집게로 잡아 보세요.', en: 'A plump chickadee with a black cap and white cheeks. Try grabbing the tail feathers with your claw.' },
  poutine: { ko: '감자튀김과 치즈 커드가 소복한 푸틴 컵 쿠션. 삐죽 솟은 튀김 막대에 집게가 걸려요.', en: 'A cushion shaped like a cup piled with fries, cheese curds and gravy. The sticking-up fries are easy to hook.' },
  maplesyrup: { ko: '납작한 유리병 모양 메이플시럽 키링. 목 옆 손잡이에 집게를 걸어 보세요.', en: 'A flat glass maple syrup bottle keyring. Try hooking the little handle by its neck with your claw.' },
  moose: { ko: '어깨가 불룩하고 손바닥 같은 뿔이 멋진 무스 인형. 넓은 뿔이 옆 인형에 걸리기도 해요.', en: 'A moose with a big shoulder hump and wide, palm-shaped antlers. The antlers can snag on the plushies beside it.' },
  polarbear: { ko: '목이 길고 코가 긴 크림빛 북극곰. 크고 무거워서 꽉 잡아야 해요.', en: 'A creamy-white polar bear with a long neck and a long nose. It is large and heavy, so grab it firmly!' },
  logbeaver: { ko: '갉아 놓은 통나무에 앉은 비버 대장! 노 같은 꼬리 때문에 기우뚱해요. 캐나다 편의 마지막 도전!', en: 'A beaver captain sitting on a gnawed log! Its paddle-like tail makes it wobble. The final challenge of Canada!' },
}
