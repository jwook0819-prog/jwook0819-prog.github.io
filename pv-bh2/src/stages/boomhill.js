// 넥슨 붐힐마을 10개 스테이지 데이터 (한 판 더! 붐힐마을 인형뽑기)
// 다오·배찌·디지니·마리드·케피·우니·로두마니
import { gridLayer, ringLayer, pinned, exitZone } from './layout.js'
import { finishStages } from './finish.js'

export const BOOMHILL_NAME = { ko: '붐힐마을', en: 'Boomhill' }

const Y0 = 0.03
const EXZ = 0.6
const EX = exitZone(EXZ)
const G = 1.07
const G0 = -2 * G

// 1. 붐힐 광장 첫 걸음 (쉬움): 다오 5, 배찌 4
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625]],
  'dao',
  { bazzi: 4, dizni: 2 }
)

// 2. 배찌의 낮잠 공원: 배찌 6, 케피 4
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [0, 2 * G]],
  'bazzi',
  { dao: 5, kephi: 4 },
  2
)

// 3. 디지니의 꽃밭: 디지니 6, 다오 5
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [0, 0], [G, -G], [G, G / 2]],
  'dizni',
  { dao: 6, marid: 5 }
)

// 4. 마리드의 리본 가게: 마리드 6, 디지니 4
const layout4 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, 0], [G, 0], [0, -G], [0, G], [-2 * G, -G], [G, -2 * G]],
  'marid',
  { dizni: 6, bazzi: 4 }
)

// 5. 케피의 간식 창고: 케피 5, 배찌 6
const layout5 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[-G, -G], [G, -G], [0, 0], [-2 * G, 0], [0, G]],
  'kephi',
  { bazzi: 7, dao: 5 }
)

// 6. 아기 우니의 장난감: 우니 6, 다오 4
const layout6 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [G, G], [-2 * G, -G], [G, -2 * G], [0, -G], [-G, -2 * G]],
  'uni',
  { dao: 6, kephi: 4 }
)

// 7. 크레이지파크 물풍선 축제: 다오 4, 배찌 4
const layout7 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, 0], [0, -G], [-2 * G, -2 * G], [G, -2 * G]],
  'dao',
  { bazzi: 5, dizni: 4, marid: 3 }
)

// 8. 버블 아레나 격돌: 디지니 3, 마리드 3
const layout8 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[-G, 0], [G, 0], [0, -G], [0, G], [-G, -G], [G, -G]],
  'dizni',
  { marid: 5, uni: 4, kephi: 3 }
)

// 9. 해적단의 기습: 우니 3, 케피 3
const layout9 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, -G], [G, -G], [0, 0], [-2 * G, 0]],
  'uni',
  { kephi: 5, dao: 4, bazzi: 4 }
)

// 10. 보스: 대왕 해적 로두마니!
const layout10 = [
  { id: 'lodumani', x: 0, z: -0.6, y: Y0 + 0.1, yaw: 0, scale: 1.6 },
  ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => Math.hypot(x, z - (-0.6)) < 1.3 || EX(x, z) }).map((c, i) => ({
    ...c,
    id: ['bazzi', 'dao', 'dizni', 'marid', 'kephi', 'uni'][i % 6],
  })),
]

const D = [
  { name: { ko: '1 붐힐 광장 첫 걸음', en: '1 Boomhill Square' }, goals: [{ product: 'dao', count: 1 }], layout: layout1, avgTries: 2 },
  { name: { ko: '2 배찌의 낮잠 공원', en: '2 Bazzi\'s Park' }, goals: [{ product: 'bazzi', count: 1 }], layout: layout2, avgTries: 3 },
  { name: { ko: '3 디지니의 꽃밭', en: '3 Dizni\'s Garden' }, goals: [{ product: 'dizni', count: 1 }], layout: layout3, avgTries: 3.5 },
  { name: { ko: '4 마리드의 리본 가게', en: '4 Marid\'s Boutique' }, goals: [{ product: 'marid', count: 1 }], layout: layout4, avgTries: 4 },
  { name: { ko: '5 케피의 간식 창고', en: '5 Kephi\'s Pantry' }, goals: [{ product: 'kephi', count: 1 }], layout: layout5, avgTries: 4.5 },
  { name: { ko: '6 아기 우니의 장난감', en: '6 Uni\'s Toybox' }, goals: [{ product: 'uni', count: 1 }], layout: layout6, avgTries: 5 },
  { name: { ko: '7 크레이지파크 물풍선', en: '7 Crazy Park Water Balloon' }, goals: [{ product: 'dao', count: 1 }, { product: 'bazzi', count: 1 }], layout: layout7, avgTries: 5.5 },
  { name: { ko: '8 버블 아레나', en: '8 Bubble Arena' }, goals: [{ product: 'dizni', count: 1 }, { product: 'marid', count: 1 }], layout: layout8, avgTries: 6 },
  { name: { ko: '9 해적단의 기습', en: '9 Pirate Ambush' }, goals: [{ product: 'uni', count: 1 }, { product: 'kephi', count: 1 }], layout: layout9, avgTries: 6.5 },
  { name: { ko: '10 대왕 해적 로두마니', en: '10 Captain Lodumani' }, boss: true, goals: [{ product: 'lodumani', count: 1 }], layout: layout10, avgTries: 7.5 },
]

export const STAGES_BOOMHILL = finishStages('boomhill', D, { gripScale: [1.25, 0.85] })
