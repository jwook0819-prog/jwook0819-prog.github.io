// 넥슨 리플레이(NEXON REPLAY) Lab Track: 붐힐마을 공식 3D 캐릭터 피규어 라인업 7종
// 다오(★1) · 배찌(★1) · 디지니(★2) · 마리드(★2) · 케피(★3) · 우니(★3) · 로두마니 대장(★4 보스)
// 물리 충돌체는 Rapier3D 복합 구/캡슐로 최적화하고, 외형은 public/assets/boomhill/3d/*.glb 모델과 연동합니다.

export const BOOMHILL_ITEMS = ['dao', 'bazzi', 'dizni', 'marid', 'kephi', 'uni', 'lodumani']

export const PRODUCTS_BOOMHILL = {
  dao: {
    id: 'dao',
    name: { ko: '다오 피규어', en: 'Dao Plush' },
    grade: 1,
    top: 1.18,
    aimR: 0.35,
    glb: './assets/boomhill/3d/dao.glb',
    thumb: './assets/boomhill/3d/dao.webp',
    colliders: [
      { shape: 'ball', r: 0.30, y: 0.30, massShare: 0.55 }, // 몸통
      { shape: 'ball', r: 0.34, y: 0.82, massShare: 0.45 }, // 머리(파란 헬멧)
    ],
  },
  bazzi: {
    id: 'bazzi',
    name: { ko: '배찌 피규어', en: 'Bazzi Plush' },
    grade: 1,
    top: 1.15,
    aimR: 0.35,
    glb: './assets/boomhill/3d/bazzi.glb',
    thumb: './assets/boomhill/3d/bazzi.webp',
    colliders: [
      { shape: 'ball', r: 0.32, y: 0.32, massShare: 0.55 }, // 통통한 몸통
      { shape: 'ball', r: 0.33, y: 0.80, massShare: 0.45 }, // 둥근 빨간 머리
    ],
  },
  dizni: {
    id: 'dizni',
    name: { ko: '디지니 피규어', en: 'Dizni Plush' },
    grade: 2,
    top: 1.16,
    aimR: 0.34,
    glb: './assets/boomhill/3d/dizni.glb',
    thumb: './assets/boomhill/3d/dizni.webp',
    colliders: [
      { shape: 'ball', r: 0.28, y: 0.28, massShare: 0.5 }, // 몸통
      { shape: 'ball', r: 0.32, y: 0.80, massShare: 0.5 }, // 노란 양갈래 머리
    ],
  },
  marid: {
    id: 'marid',
    name: { ko: '마리드 피규어', en: 'Marid Plush' },
    grade: 2,
    top: 1.18,
    aimR: 0.35,
    glb: './assets/boomhill/3d/marid.glb',
    thumb: './assets/boomhill/3d/marid.webp',
    colliders: [
      { shape: 'ball', r: 0.29, y: 0.29, massShare: 0.5 }, // 원피스 몸통
      { shape: 'ball', r: 0.33, y: 0.82, massShare: 0.5 }, // 주황 리본 머리
    ],
  },
  kephi: {
    id: 'kephi',
    name: { ko: '케피 피규어', en: 'Kephi Plush' },
    grade: 3,
    top: 1.25,
    aimR: 0.40,
    glb: './assets/boomhill/3d/kephi.glb',
    thumb: './assets/boomhill/3d/kephi.webp',
    colliders: [
      { shape: 'ball', r: 0.38, y: 0.38, massShare: 0.65 }, // 큼직한 배
      { shape: 'ball', r: 0.30, y: 0.90, massShare: 0.35 }, // 머리
    ],
  },
  uni: {
    id: 'uni',
    name: { ko: '우니 피규어', en: 'Uni Plush' },
    grade: 3,
    top: 1.05,
    aimR: 0.30,
    glb: './assets/boomhill/3d/uni.glb',
    thumb: './assets/boomhill/3d/uni.webp',
    colliders: [
      { shape: 'ball', r: 0.25, y: 0.25, massShare: 0.5 }, // 아기 몸통
      { shape: 'ball', r: 0.28, y: 0.72, massShare: 0.5 }, // 쪽쪽이 머리
    ],
  },
  lodumani: {
    id: 'lodumani',
    name: { ko: '해적 로두마니', en: 'Captain Lodumani' },
    grade: 4,
    top: 1.35,
    aimR: 0.44,
    glb: './assets/boomhill/3d/lodumani.glb',
    thumb: './assets/boomhill/3d/lodumani.webp',
    colliders: [
      { shape: 'ball', r: 0.38, y: 0.38, massShare: 0.55 }, // 보스 몸통
      { shape: 'ball', r: 0.36, y: 0.92, massShare: 0.35 }, // 해적 두건 머리
      { shape: 'roundCuboid', hx: 0.28, hy: 0.08, hz: 0.28, br: 0.04, y: 1.25, massShare: 0.1 }, // 해적 모자 챙 (걸림 포인트)
    ],
  },
}

const BH_BASE_TUNE = { dens: 1.0, friction: 0.65, restitution: 0.15, angularDamping: 0.6 }
export const TUNING_BOOMHILL = {
  dao: { ...BH_BASE_TUNE },
  bazzi: { ...BH_BASE_TUNE },
  dizni: { ...BH_BASE_TUNE },
  marid: { ...BH_BASE_TUNE },
  kephi: { ...BH_BASE_TUNE },
  uni: { ...BH_BASE_TUNE },
  lodumani: { ...BH_BASE_TUNE, dens: 1.35 },
}

export const DESC_BOOMHILL = {
  dao: { ko: '정의롭고 용감한 붐힐마을의 리더. 푸른 헬멧이 트레이드마크!', en: 'The brave and righteous leader of Boomhill.' },
  bazzi: { ko: '느긋하고 잠이 많은 영리한 친구. 언제나 여유만만!', en: 'The easygoing and clever sleepyhead of Boomhill.' },
  dizni: { ko: '상냥하고 다정한 소녀. 붐힐마을 친구들을 따뜻하게 챙겨줘요.', en: 'The kind-hearted and gentle girl of Boomhill.' },
  marid: { ko: '화려한 리본과 당당한 매력의 부티크 소녀. 지는 건 절대 못 참아!', en: 'The confident and stylish boutique girl with a big ribbon.' },
  kephi: { ko: '먹는 것과 힘자랑을 좋아하는 듬직한 대식가 친구.', en: 'The dependable friend who loves eating snacks and showing strength.' },
  uni: { ko: '노란 모자와 쪽쪽이를 문 붐힐마을의 귀여운 아기!', en: 'The adorable baby of Boomhill with a pacifier and yellow hat.' },
  lodumani: { ko: '붐힐마을을 위협하는 캡틴 로두마니! 묵직한 카리스마의 해적 대장.', en: 'The notorious pirate captain who threatens Boomhill!' },
}
