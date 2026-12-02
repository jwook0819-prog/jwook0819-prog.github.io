// 넥슨 붐힐마을 3D 캐릭터 7종 정의 및 물리 설정
// 다오·배찌·디지니·마리드·케피·우니·로두마니
export const BOOMHILL_IDS = ['dao', 'bazzi', 'dizni', 'marid', 'kephi', 'uni', 'lodumani']

const BH_BASE_TUNE = { dens: 1.0, friction: 0.65, restitution: 0.15, angularDamping: 0.6 }
export const TUNING_BOOMHILL = {
  dao: { ...BH_BASE_TUNE },
  bazzi: { ...BH_BASE_TUNE, restitution: 0.28 }, // 배찌의 뒹굴거리는 반발력
  dizni: { ...BH_BASE_TUNE, dens: 0.95 },
  marid: { ...BH_BASE_TUNE },
  kephi: { ...BH_BASE_TUNE, dens: 1.25, angularDamping: 0.8 }, // 묵직한 케피
  uni: { ...BH_BASE_TUNE, dens: 0.85, friction: 0.7 },      // 아기 우니
  lodumani: { ...BH_BASE_TUNE, dens: 1.4, friction: 0.8 },   // 보스 로두마니
}

export const PRODUCTS_BOOMHILL = {
  dao: {
    id: 'dao',
    name: { ko: '다오', en: 'Dao' },
    country: 'boomhill',
    tier: 1,
    scale: 0.95,
    top: 1.15,
    rot: [0, Math.PI, 0], // 카메라 정면을 바라보도록 180도 회전
    glb: './assets/boomhill/3d/dao.glb',
    icon: './assets/boomhill/ui/slot_dao.png',
  },
  bazzi: {
    id: 'bazzi',
    name: { ko: '배찌', en: 'Bazzi' },
    country: 'boomhill',
    tier: 1,
    scale: 0.95,
    top: 1.15,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/bazzi.glb',
    icon: './assets/boomhill/ui/slot_bazzi.png',
  },
  dizni: {
    id: 'dizni',
    name: { ko: '디지니', en: 'Dizni' },
    country: 'boomhill',
    tier: 1,
    scale: 0.95,
    top: 1.15,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/dizni.glb',
    icon: './assets/boomhill/ui/slot_dizni.png',
  },
  marid: {
    id: 'marid',
    name: { ko: '마리드', en: 'Marid' },
    country: 'boomhill',
    tier: 2,
    scale: 0.95,
    top: 1.15,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/marid.glb',
    icon: './assets/boomhill/ui/slot_marid.png',
  },
  kephi: {
    id: 'kephi',
    name: { ko: '케피', en: 'Kephi' },
    country: 'boomhill',
    tier: 2,
    scale: 1.05,
    top: 1.25,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/kephi.glb',
    icon: './assets/boomhill/ui/slot_kephi.png',
  },
  uni: {
    id: 'uni',
    name: { ko: '우니', en: 'Uni' },
    country: 'boomhill',
    tier: 2,
    scale: 0.88,
    top: 1.0,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/uni.glb',
    icon: './assets/boomhill/ui/slot_uni.png',
  },
  lodumani: {
    id: 'lodumani',
    name: { ko: '대왕 해적 로두마니', en: 'Pirate Lodumani' },
    country: 'boomhill',
    tier: 3,
    scale: 1.25,
    top: 1.45,
    rot: [0, Math.PI, 0],
    glb: './assets/boomhill/3d/lodumani.glb',
    icon: './assets/boomhill/ui/slot_lodumani.png',
  },
}
