// 넥슨 붐힐마을 10개 스테이지 데이터 (한 판 더! 붐힐마을 인형뽑기)
// 다오·배찌·디지니·마리드·케피·우니·로두마니
import { gridLayer, ringLayer, pinned, exitZone } from './layout.js?v=36'
import { finishStages } from './finish.js?v=36'

export const BOOMHILL_NAME = { ko: '붐힐마을', en: 'Boomhill' }

const Y0 = 0.03
const EXZ = 0.6
const EX = exitZone(EXZ)
const G = 1.07
const G0 = -2 * G

// 2026-12-03: 붐힐 인형은 넥슨 공식 GLB라 앞면이 +Z(플레이어 카메라)다.
// 격자·원형 배치의 무작위 yaw(30° 간격)를 그대로 쓰면 절반은 뒷통수를 보여 트레이가 어색하다.
// 트레이에 진열된 인형은 모두 정면을 보게 스폰 yaw 를 0 으로 둔다(집게에 잡히면 물리 회전을 그대로 따른다).
const faceFront = (cells) => cells.map((c) => ({ ...c, yaw: 0 }))

// 1. 붐힐 광장 첫 걸음 (쉬움): 다오 5, 배찌 4
const layout1 = faceFront(pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625]],
  'dao',
  { bazzi: 4, dizni: 2 }
))

// 2. 배찌의 낮잠 공원: 배찌 6, 케피 4
const layout2 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [0, 2 * G]],
  'bazzi',
  { dao: 5, kephi: 4 },
  2
))

// 3. 디지니의 꽃밭: 디지니 6, 다오 5
const layout3 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [0, 0], [G, -G], [G, G / 2]],
  'dizni',
  { dao: 6, marid: 5 }
))

// 4. 마리드의 리본 가게: 마리드 6, 디지니 4
const layout4 = faceFront(pinned(
  ringLayer({ cx: 0, cz: 0, r: 1.8, n: 8, y: Y0, skip: EX }),
  [[-1.8, 0], [1.8, 0], [0, 1.8], [0, -1.8]],
  'marid',
  { dizni: 5, bazzi: 4 }
))

// 5. 케피의 간식 창고: 케피 7, 배찌 5 (무게감)
const layout5 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, 0], [G, 0], [0, -G], [0, G], [G, G]],
  'kephi',
  { bazzi: 6, dao: 4 }
))

// 6. 아기 우니의 장난감: 우니 8, 다오 5 (작고 민첩)
const layout6 = faceFront(pinned(
  gridLayer({ x0: -2.1, z0: -2.1, nx: 6, nz: 6, s: 0.84, y: Y0, skip: EX }),
  [[-1.68, -1.68], [1.68, -1.68], [0, 0], [-0.84, 0.84], [0.84, 0.84]],
  'uni',
  { dao: 6, dizni: 4 }
))

// 7. 크레이지파크 물풍선 축제: 다오 5, 배찌 5, 우니 4
const layout7 = faceFront(pinned(
  ringLayer({ cx: 0, cz: 0, r: 2.1, n: 10, y: Y0, skip: EX }),
  [[-2.1, 0], [2.1, 0], [0, 2.1], [-1.5, -1.5], [1.5, 1.5]],
  'dao',
  { bazzi: 5, uni: 5, marid: 3 }
))

// 8. 버블 아레나 결승: 디지니 6, 마리드 5, 케피 4
const layout8 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[-G, -G], [G, -G], [-G, G], [G, G], [0, 0]],
  'dizni',
  { marid: 6, kephi: 5 }
))

// 9. 해적단의 기습: 로두마니 부하들 (다오 6, 케피 5, 우니 4)
const layout9 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-2 * G, -2 * G], [2 * G, 2 * G], [0, -G], [0, G]],
  'kephi',
  { dao: 7, bazzi: 6 }
))

// 10. 대왕 해적 로두마니 (보스): 로두마니 1 (대형 보스 인형) + 부하 12
const layout10 = faceFront(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[0, 0]], // 중앙에 대왕 로두마니
  'lodumani',
  { dao: 4, bazzi: 4, kephi: 3, dizni: 3 }
))

const STAGES_RAW = [
  { num: 1, name: { ko: '붐힐 광장 첫 걸음', en: 'Boomhill Square' }, target: 'dao', count: 1, cost: 10, stars: [2, 3], layout: layout1, quest: { type: 'count', product: 'dao', count: 1 }, avgTries: 3 },
  { num: 2, name: { ko: '배찌의 낮잠 공원', en: "Bazzi's Nap Park" }, target: 'bazzi', count: 1, cost: 10, stars: [2, 3], layout: layout2, quest: { type: 'count', product: 'bazzi', count: 1 }, avgTries: 3 },
  { num: 3, name: { ko: '디지니의 꽃밭', en: "Dizni's Flower Bed" }, target: 'dizni', count: 1, cost: 15, stars: [3, 4], layout: layout3, quest: { type: 'count', product: 'dizni', count: 1 }, avgTries: 4 },
  { num: 4, name: { ko: '마리드의 리본 가게', en: "Marid's Ribbon Shop" }, target: 'marid', count: 1, cost: 15, stars: [3, 4], layout: layout4, quest: { type: 'count', product: 'marid', count: 1 }, avgTries: 4 },
  { num: 5, name: { ko: '케피의 간식 창고', en: "Kephi's Snack Storage" }, target: 'kephi', count: 1, cost: 20, stars: [3, 5], layout: layout5, quest: { type: 'count', product: 'kephi', count: 1 }, avgTries: 5 },
  { num: 6, name: { ko: '아기 우니의 장난감', en: "Baby Uni's Toy Box" }, target: 'uni', count: 1, cost: 20, stars: [3, 5], layout: layout6, quest: { type: 'count', product: 'uni', count: 1 }, avgTries: 5 },
  { num: 7, name: { ko: '크레이지파크 물풍선', en: 'Crazy Park Balloons' }, target: 'dao', count: 2, cost: 25, stars: [4, 6], layout: layout7, quest: { type: 'count', product: 'dao', count: 2 }, avgTries: 6 },
  { num: 8, name: { ko: '버블 아레나', en: 'Bubble Arena' }, target: 'dizni', count: 2, cost: 25, stars: [4, 6], layout: layout8, quest: { type: 'count', product: 'dizni', count: 2 }, avgTries: 6 },
  { num: 9, name: { ko: '해적단의 기습', en: 'Pirates Ambush' }, target: 'kephi', count: 2, cost: 30, stars: [5, 7], layout: layout9, quest: { type: 'count', product: 'kephi', count: 2 }, avgTries: 7 },
  { num: 10, name: { ko: '대왕 해적 로두마니', en: 'Boss Lodumani' }, target: 'lodumani', count: 1, cost: 50, stars: [4, 6], layout: layout10, quest: { type: 'count', product: 'lodumani', count: 1 }, avgTries: 8, boss: true },
]

export const STAGES_BOOMHILL = finishStages('boomhill', STAGES_RAW)
