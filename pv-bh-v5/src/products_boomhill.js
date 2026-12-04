// 넥슨 붐힐마을 3D 캐릭터 7종 + 물풍선 인형 5종 정의 및 물리 설정
// 캐릭터: 다오·배찌·디지니·마리드·케피·우니·로두마니
// 물풍선(2026-12-04 v39): 클래식·버블·별빛·황금·해적 — 공식 GLB 가 없어 buildersBoomhill.js 의 절차적 빌더로 그린다
export const BOOMHILL_IDS = ['dao', 'bazzi', 'dizni', 'marid', 'kephi', 'uni', 'lodumani', 'wb_classic', 'wb_bubble', 'wb_star', 'wb_gold', 'wb_pirate']

// 2026-12 v37: angularDamping 0.6 → 2.6. 붐힐 인형은 구 두 개(몸통·대두) 충돌체라 바닥에 누우면 한 점으로 기대는데,
// 점 접촉에는 제자리 회전 마찰이 없어 감쇠만이 회전을 줄인다. 0.6 은 다른 나라(3.5~4)보다 훨씬 낮아
// 집게에 한 번 휘저으면 누운 인형이 10초 넘게 뱅뱅 돌았다. 굴러가는 맛은 남기고 제자리 회전만 빨리 죽는 값으로 올린다.
const BH_BASE_TUNE = { dens: 1.0, friction: 0.65, restitution: 0.15, angularDamping: 2.6 }

// 물풍선 표준 물리 설정 (2026-12-04 v39). 몸통 구체 + 상단 꼭지 구체.
// 누운 물풍선이 한 점으로 기대면 제자리 회전이 안 죽으므로 angularDamping 을 2.8 로 둔다(캐릭터 2.6 보다 조금 높게).
const WB_BASE_TUNE = { dens: 0.95, friction: 0.62, restitution: 0.22, angularDamping: 2.8 }
export const TUNING_BOOMHILL = {
  dao: { ...BH_BASE_TUNE },
  bazzi: { ...BH_BASE_TUNE, restitution: 0.28 },
  dizni: { ...BH_BASE_TUNE, dens: 0.95 },
  marid: { ...BH_BASE_TUNE },
  kephi: { ...BH_BASE_TUNE, dens: 1.25, angularDamping: 2.9 },
  uni: { ...BH_BASE_TUNE, dens: 0.85, friction: 0.7 },
  lodumani: { ...BH_BASE_TUNE, dens: 1.4, friction: 0.8 },
  // 물풍선: 속이 빈 장난감이라 가볍고 잘 굴러간다. 다만 누웠을 때 뱅뱅 돌지 않게 각 감쇠를 2.8 로 올린다
  wb_classic: { ...WB_BASE_TUNE },
  wb_bubble: { ...WB_BASE_TUNE, restitution: 0.26 },
  wb_star: { ...WB_BASE_TUNE, restitution: 0.26 },
  wb_gold: { ...WB_BASE_TUNE, dens: 1.15, friction: 0.6 },
  wb_pirate: { ...WB_BASE_TUNE, dens: 1.2, friction: 0.62 },
}

// 붐힐 대두 2등신 체형 표준 콜라이더 (몸통 구체 + 대두 머리 구체)
const defaultColliders = (top = 1.15) => [
  { shape: 'ball', r: 0.32, y: 0.32, massShare: 0.45 },
  { shape: 'ball', r: 0.38, y: 0.78, massShare: 0.55 },
]

export const PRODUCTS_BOOMHILL = {
  dao: {
    id: 'dao',
    name: { ko: '다오', en: 'Dao' },
    country: 'boomhill',
    grade: 1,
    tier: 1,
    scale: 0.95,
    top: 1.15,
    aimR: 0.38,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/dao.glb',
    icon: './assets/boomhill/ui/slot_dao.png',
    colliders: defaultColliders(1.15),
  },
  bazzi: {
    id: 'bazzi',
    name: { ko: '배찌', en: 'Bazzi' },
    country: 'boomhill',
    grade: 1,
    tier: 1,
    scale: 0.95,
    top: 1.15,
    aimR: 0.38,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/bazzi.glb',
    icon: './assets/boomhill/ui/slot_bazzi.png',
    colliders: defaultColliders(1.15),
  },
  dizni: {
    id: 'dizni',
    name: { ko: '디지니', en: 'Dizni' },
    country: 'boomhill',
    grade: 1,
    tier: 1,
    scale: 0.95,
    top: 1.15,
    aimR: 0.38,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/dizni.glb',
    icon: './assets/boomhill/ui/slot_dizni.png',
    colliders: defaultColliders(1.15),
  },
  marid: {
    id: 'marid',
    name: { ko: '마리드', en: 'Marid' },
    country: 'boomhill',
    grade: 2,
    tier: 2,
    scale: 0.95,
    top: 1.15,
    aimR: 0.38,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/marid.glb',
    icon: './assets/boomhill/ui/slot_marid.png',
    colliders: defaultColliders(1.15),
  },
  kephi: {
    id: 'kephi',
    name: { ko: '케피', en: 'Kephi' },
    country: 'boomhill',
    grade: 2,
    tier: 2,
    scale: 1.05,
    top: 1.25,
    aimR: 0.42,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/kephi.glb',
    icon: './assets/boomhill/ui/slot_kephi.png',
    colliders: [
      { shape: 'ball', r: 0.38, y: 0.38, massShare: 0.5 },
      { shape: 'ball', r: 0.42, y: 0.85, massShare: 0.5 },
    ],
  },
  uni: {
    id: 'uni',
    name: { ko: '우니', en: 'Uni' },
    country: 'boomhill',
    grade: 2,
    tier: 2,
    scale: 0.85,
    top: 1.0,
    aimR: 0.34,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/uni.glb',
    icon: './assets/boomhill/ui/slot_uni.png',
    colliders: [
      { shape: 'ball', r: 0.28, y: 0.28, massShare: 0.45 },
      { shape: 'ball', r: 0.34, y: 0.7, massShare: 0.55 },
    ],
  },
  lodumani: {
    id: 'lodumani',
    name: { ko: '로두마니', en: 'Lodumani' },
    country: 'boomhill',
    grade: 3,
    tier: 3,
    scale: 1.1,
    top: 1.3,
    aimR: 0.45,
    rot: [0, 0, 0], // 2026-12-03: GLB 앞면이 +z(카메라)라 회전 없이 세운다(전에는 180° 뒤통수)
    glb: './assets/boomhill/3d/lodumani.glb',
    icon: './assets/boomhill/ui/slot_lodumani.png',
    colliders: [
      { shape: 'ball', r: 0.4, y: 0.4, massShare: 0.5 },
      { shape: 'ball', r: 0.44, y: 0.9, massShare: 0.5 },
    ],
  },

  // ---------- 물풍선 인형 5종 (2026-12-04 v39) ----------
  // 구형 몸통 + 위로 솟은 꼭지. 실제 GLB 가 없으므로 procedural 빌더(buildersBoomhill.js)가 모델을 만들고
  // renderThumbnails 가 그 모델로 도감 썸네일을 그린다 (icon 파일 없음).
  wb_classic: {
    id: 'wb_classic',
    name: { ko: '물풍선', en: 'Water Balloon' },
    country: 'boomhill',
    grade: 1,
    tier: 1,
    scale: 0.95,
    top: 0.86,
    aimR: 0.34,
    rot: [0, 0, 0],
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.9 }, // 몸통
      { shape: 'ball', r: 0.085, y: 0.76, massShare: 0.1 }, // 상단 꼭지 (집게 발이 걸린다)
    ],
  },
  wb_bubble: {
    id: 'wb_bubble',
    name: { ko: '핑크 버블 물풍선', en: 'Pink Bubble Balloon' },
    country: 'boomhill',
    grade: 1,
    tier: 1,
    scale: 0.95,
    top: 0.86,
    aimR: 0.34,
    rot: [0, 0, 0],
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.9 },
      { shape: 'ball', r: 0.085, y: 0.76, massShare: 0.1 },
    ],
  },
  wb_star: {
    id: 'wb_star',
    name: { ko: '별빛 물풍선', en: 'Starlight Balloon' },
    country: 'boomhill',
    grade: 2,
    tier: 2,
    scale: 0.95,
    top: 0.88,
    aimR: 0.34,
    rot: [0, 0, 0],
    colliders: [
      { shape: 'ball', r: 0.34, y: 0.34, massShare: 0.9 },
      { shape: 'ball', r: 0.09, y: 0.77, massShare: 0.1 },
    ],
  },
  wb_gold: {
    id: 'wb_gold',
    name: { ko: '황금 물풍선', en: 'Golden Balloon' },
    country: 'boomhill',
    grade: 2,
    tier: 2,
    scale: 1.0,
    top: 0.9,
    aimR: 0.36,
    rot: [0, 0, 0],
    colliders: [
      { shape: 'ball', r: 0.35, y: 0.35, massShare: 0.88 },
      { shape: 'ball', r: 0.095, y: 0.79, massShare: 0.12 },
    ],
  },
  wb_pirate: {
    id: 'wb_pirate',
    name: { ko: '해적 물풍선', en: 'Pirate Balloon' },
    country: 'boomhill',
    grade: 3,
    tier: 3,
    scale: 1.0,
    top: 0.92,
    aimR: 0.36,
    rot: [0, 0, 0],
    colliders: [
      { shape: 'ball', r: 0.35, y: 0.35, massShare: 0.88 },
      { shape: 'ball', r: 0.1, y: 0.81, massShare: 0.12 },
    ],
  },
}
