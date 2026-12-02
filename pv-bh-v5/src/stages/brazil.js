// 브라질 20스테이지 데이터 (STAGE_RULES.md 형식). 1~10 은 기존 배치를 살려 목표 개수를 늘리고, 11~20 은 새로 만들었다. 20번이 보스(대왕 축제 깃털 앵무새).
// 기믹: 리듬 진동 바닥 — 2·6·11번을 뺀 모든 스테이지 (src/rhythm.js).
// rhythm: { period(초), strength(박자마다 인형에 주는 속도 변화 m/s), dir('exit') }. 후반일수록 박자가 빠르고 세다(period 2.4 → 1.2, strength 0.18 → 0.42).
//   strength 상한 0.42: 0.5 를 넘으면 한 주기에 인형이 0.6~1.1 씩 움직여 박자만으로 출구로 쏟아졌다(이전 측정).
// 배치는 layout.js 의 결정적 함수만 쓴다(무작위 없음). 2층 위에는 축구공(잘 굴러감)을 두지 않는다. 키 큰 투칸은 목표 개수를 3~4 이하로.
// 쉬운 스테이지(구조물 없음·16개 이하·간격 1.2 이상·크기 변형 없음)는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, withScale, makeSlope } from './layout.js?v=11'
import { finishStages } from './finish.js?v=11'

export const BRAZIL_NAME = { ko: '브라질', en: 'Brazil' }

const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G
const GRIP_K = 0.88 // 나라 집게 힘 배율: 스테이지별 기준값 kg × 0.88

// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// layout.js 의 bigAt 은 기본이 몽글곰이라, 상품 id 를 지정해 가장 가까운 칸을 대형으로 바꾼다
function bigOf(layout, spots, id, scale) {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}

// ---- 1 해변 축구장 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 축구공 5 + 파인애플 4 + 투칸 3. 축구공 3개 모으기
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-1.875, 0.625]],
  'soccerball',
  { pineapple: 4, toucan: 3 },
)

// ---- 2 열대 과일 가판대(박자 없음): 5x5 = 21. 파인애플 5 가 근·중·원에 분산, 4개 모으기
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'pineapple',
  { soccerball: 8, toucan: 4, sloth: 3 },
  2,
)

// ---- 3 투칸 나무 위: 벌집(hex) 4x4 = 14. 투칸 4 + 축구공 4 + 파인애플 4 + 나무늘보 2. 투칸 3개
const layout3 = dropAt(
  pinned(
    gridLayer({ x0: -2.05, z0: -2.05, nx: 4, nz: 4, s: 1.14, y: Y0, hex: true, skip: EX }),
    [[-2.0, -0.9], [-0.9, 0.2], [0.2, -2.0], [1.3, -0.9]],
    'toucan',
    { soccerball: 4, pineapple: 4, sloth: 2 },
    1,
  ),
  [[0.23, 0.23], [1.37, 0.23]],
)

// ---- 4 나무늘보 숲: 1층 5x5(앞줄 비움) + 2층 체크무늬 7. 나무늘보 4 = 1층 3 + 2층 1, 3개 모으기
const layout4 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }),
    [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0]],
    'sloth',
    { soccerball: 5, pineapple: 5, toucan: 3 },
    1,
  ),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6]], 'sloth', { pineapple: 3, toucan: 3 }, 1),
]

// ---- 5 삼바 카니발 대잔치(특별): 5x5 = 21 — 아무 인형 6개. 박자가 센 편
const layout5 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { soccerball: 6, pineapple: 5, toucan: 4, sloth: 3, capybara: 3 })

// ---- 6 카피바라 연못(박자 없음): 중앙 1 + 안쪽 고리 6 + 바깥 고리 12 (출구 쪽 비움). 카피바라 4, 3개 모으기
const layout6 = pinned(
  [
    ...gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: Y0 }),
    ...ringLayer({ cx: 0, cz: 0, r: 1.2, n: 6, y: Y0, skip: EX }),
    ...ringLayer({ cx: 0, cz: 0, r: 2.1, n: 12, start: 0.2, y: Y0, skip: EX }),
  ],
  [[0, 0], [-1.2, 0], [0, -2.1], [-2.0, 0.6]],
  'capybara',
  { soccerball: 4, pineapple: 4, toucan: 3, sloth: 3 },
  1,
)

// ---- 7 정글 피라미드: 1층 4x4(1.25 간격) 12 + 2층 3x3 8(1층 칸 사이에 앉음). 투칸 5 = 1층 3 + 2층 2, 4개 모으기
const layout7 = [
  ...pinned(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }), [[-1.875, -1.875, 0], [0.625, -0.625, 0], [-0.625, 0.625, 0]], 'toucan', { soccerball: 5, pineapple: 3, sloth: 2 }, 1),
  ...pinned(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX }), [[-1.25, -1.25], [0, 0]], 'toucan', { pineapple: 3, sloth: 2, capybara: 2 }, 1),
]

// ---- 8 삼바 퍼레이드: 벌집(hex) 5x5 = 20. 축구공 5(굴러다니는 목표, 0.9배로 작게) + 파인애플 5 + 투칸 4 + 나무늘보 3 + 카피바라 3. 축구공 4개
const layout8 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, hex: true, skip: EX }),
  [[-2.14, -2.14], [2.14, -2.14], [-0.535, -1.07], [-1.605, 1.07], [0, 0]],
  'soccerball',
  { pineapple: 5, toucan: 4, sloth: 3, capybara: 3 },
  1,
)

// ---- 9 카피바라 온천: 1층 5x5(앞줄 비움) + 2층 체크무늬 7. 카피바라 5 = 1층 4 + 2층 1, 대형 나무늘보 방해물 2. 카피바라 4개
const layout9 = bigOf(
  [
    ...pinned(
      gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }),
      [[-2 * G, -G, 0], [0, -2 * G, 0], [-G, 0, 0], [2 * G, -G, 0]],
      'capybara',
      { sloth: 5, toucan: 4, pineapple: 3, soccerball: 3 },
      2,
    ),
    ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[1.6, -1.6]], 'capybara', { sloth: 3, toucan: 2, pineapple: 2 }, 1),
  ],
  [[-2 * G, 0], [G, -G]],
  'sloth',
  1.15,
)

// ---- 10 쌍둥이 연회장 (첫 복수 목표 축구공 3 + 파인애플 3): 1층 5x5 가득(21). 파인애플 0.9배
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { soccerball: 7, pineapple: 7, toucan: 4, sloth: 3 })

// ---- 11 코코넛 비탈 (10° 경사, 박자 없음): 경사 위 15칸. 파인애플 6 중 5개
const slope11 = makeSlope(10)
const layout11 = pinned(
  slope11.cells,
  [[-2, -2 * G], [-1, -2 * G], [-2, 0], [-1, G], [0, -G], [0, 2 * G]],
  'pineapple',
  { toucan: 3, sloth: 3, capybara: 2, soccerball: 1 },
)

// ---- 12 세로 담장 정원: 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다. 카피바라 4개
const WALL12 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07]],
    'capybara',
    { soccerball: 4, pineapple: 4, toucan: 2, sloth: 3 },
    3,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { sloth: 1, capybara: 1, pineapple: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 2, y: L2 }), { pineapple: 1, capybara: 1 }),
]
const props12 = [{ kind: 'box', pos: [WALL12.x, WALL12.h / 2, WALL12.z], size: [WALL12.thick, WALL12.h, WALL12.len] }]

// ---- 13 분수 정원 (목표 2종류: 파인애플 4 + 투칸 3): 가운데 원통 연못 둘레 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { pineapple: 7, toucan: 6, soccerball: 3, sloth: 3, capybara: 1 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { pineapple: 2, toucan: 2, sloth: 1 }),
  ],
  [[1.07, -1.07], [-1.07, 1.07]],
)
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 가로 담장 정원 (나무늘보 5, 0.9배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { sloth: 8, pineapple: 3, capybara: 3, soccerball: 2, toucan: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { sloth: 1, pineapple: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { sloth: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]

// ---- 15 삼바 카니발 대잔치 2 (특별): 세 층 + 크기 섞기(나무늘보 0.85). 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { soccerball: 3, pineapple: 3, toucan: 2, sloth: 3, capybara: 1 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { pineapple: 1, sloth: 1, capybara: 1, toucan: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 + 0.3 }), { pineapple: 1 }),
  ],
  { sloth: 0.85 },
)

// ---- 16 정글 미로 (목표 3종류: 축구공 3 + 투칸 3 + 카피바라 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    { soccerball: 5, toucan: 5, capybara: 4, pineapple: 3, sloth: 2 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { toucan: 1, capybara: 1, sloth: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 1, y: L2 }), { capybara: 1 }),
]

// ---- 17 나무 계단 (가로로 오르는 3단): 나무늘보 5. 계단 칸에는 키 있는 인형만, 바닥 줄에만 축구공·파인애플
const STEPS17 = [{ x: 0.1, h: 0.45 }, { x: -1.1, h: 0.9 }, { x: -2.3, h: 1.35 }].map((s) => ({ ...s, depth: 1.2 }))
const col = (x, y, z0 = G0, nz = 5) => gridLayer({ x0: x, z0, nx: 1, nz, y: y + Y0, skip: EX })
const layout17 = dropAt(
  [
    ...pinned(
      [...STEPS17.flatMap((s) => col(s.x, s.h)), ...col(-1.1, STEPS17[1].h + 0.72, -1.6, 4)],
      [[-2.3, -2 * G, 1.35], [-2.3, 0, 1.35], [-2.3, G, 1.35], [-1.1, -2 * G, 0.9], [-1.1, G, 0.9], [0.1, -2 * G, 0.45]],
      'sloth',
      { capybara: 4, toucan: 3 },
      0,
    ),
    ...pinned(col(1.9, 0), [[1.9, -G, 0], [1.9, -2 * G, 0]], 'sloth', { soccerball: 2, pineapple: 1 }),
  ],
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 큰 퍼레이드 무대 (목표 3종류: 투칸 3 + 카피바라 3 + 파인애플 3): 넓은 한 단 + 위 2층 + 앞 바닥 + 대형 나무늘보 방해물
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = bigOf(
  assign(
    [
      ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
      ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
      ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
    ],
    { toucan: 6, capybara: 6, pineapple: 7, soccerball: 1 },
  ),
  [[-1.07, 1.0], [-2.14, 2.07]],
  'sloth',
  1.1,
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]

// ---- 19 큰 연못 탑 (카피바라 4 + 투칸 3, 카피바라 1.1배): 큰 원통 받침 + 위 고리 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 }), { capybara: 3, toucan: 2, sloth: 1 }),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { capybara: 9, toucan: 6, sloth: 2, pineapple: 2 },
    ),
  ],
  [[-2.14, -2.14], [1.07, -2.14], [-2.14, 1.07]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (대왕 앵무새 1 + 파인애플 3 + 나무늘보 2): 대왕판(상대 1.7) + 둘레 대형 카피바라(1.3배) 8 + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'parrot', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.4 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'capybara', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.3 })),
  ...bigOf(
    pinned(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.4, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: Math.PI / 8, y: 1.05 + Y0 }),
      ],
      [[-1.9, -1.7, Y0], [-1.9, 0.5, Y0], [-0.5, 1.55, Y0], [1.7, -1.6, Y0], [1.7, -0.2, Y0]],
      'pineapple',
      { sloth: 6, toucan: 2, soccerball: 2, capybara: 1 },
      3,
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    'capybara',
    1.15,
  ),
]

// ---- 스테이지 목록 ----
// kg = 기준 집게 힘(실제 gripScale = kg x 0.88). 앞쪽은 후하게, 뒤로 갈수록 약하게, 보스가 가장 약함
const R = (period, strength) => ({ period, strength, dir: 'exit' })
const m = (product, count) => ({ type: 'collect', product, count })
const g = (product, count) => ({ product, count })
const D = [
  { name: { ko: '해변 축구장', en: 'Beach Soccer Pitch' }, quest: m('soccerball', 3), avgTries: 3, kg: 1.25, layout: layout1, rhythm: R(2.4, 0.18) },
  { name: { ko: '열대 과일 가판대', en: 'Tropical Fruit Stall' }, quest: m('pineapple', 4), avgTries: 4, kg: 1.2, layout: layout2 },
  { name: { ko: '투칸 나무 위', en: 'Toucan Treetop' }, quest: m('toucan', 3), avgTries: 4, kg: 1.15, layout: layout3, rhythm: R(2.3, 0.22) },
  { name: { ko: '나무늘보 숲', en: 'Sloth Forest' }, quest: m('sloth', 3), avgTries: 14, kg: 1.1, layout: layout4, rhythm: R(2.2, 0.25), settle: 600 },
  { name: { ko: '삼바 카니발 대잔치', en: 'Samba Carnival Rush' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 9, kg: 1.2, layout: layout5, rhythm: R(1.8, 0.4) },
  { name: { ko: '카피바라 연못', en: 'Capybara Pond' }, quest: m('capybara', 3), avgTries: 14, kg: 1.1, layout: layout6 },
  { name: { ko: '정글 피라미드', en: 'Jungle Pyramid' }, quest: m('toucan', 4), avgTries: 12, kg: 0.92, layout: layout7, rhythm: R(2.1, 0.28) },
  { name: { ko: '삼바 퍼레이드', en: 'Samba Parade' }, quest: m('soccerball', 4), avgTries: 7, kg: 0.85, productScale: { soccerball: 0.9 }, layout: layout8, rhythm: R(2.0, 0.28) },
  { name: { ko: '카피바라 온천', en: 'Capybara Hot Spring' }, quest: m('capybara', 4), avgTries: 19, kg: 0.9, layout: layout9, rhythm: R(1.9, 0.32), settle: 240 },
  { name: { ko: '쌍둥이 연회장', en: 'Twin Banquet' }, goals: [g('soccerball', 3), g('pineapple', 3)], avgTries: 9, kg: 0.88, productScale: { pineapple: 1 }, layout: layout10, rhythm: R(1.8, 0.34), hubTop: 5.2, settle: 240 },
  { name: { ko: '코코넛 비탈', en: 'Coconut Slope' }, quest: m('pineapple', 5), avgTries: 24, kg: 0.92, layout: layout11, props: slope11.props, hubTop: 6.0, settle: 600 },
  { name: { ko: '세로 담장 정원', en: 'Tall Wall Garden' }, quest: m('capybara', 4), avgTries: 19, kg: 0.88, layout: layout12, rhythm: R(1.7, 0.36), props: props12, hubTop: 5.2, settle: 600 },
  { name: { ko: '분수 정원', en: 'Fountain Garden' }, goals: [g('pineapple', 4), g('toucan', 3)], avgTries: 29, kg: 0.86, layout: layout13, rhythm: R(1.7, 0.36), props: props13, hubTop: 5.4, settle: 600 },
  { name: { ko: '가로 담장 정원', en: 'Long Wall Garden' }, quest: m('sloth', 5), avgTries: 14, kg: 0.84, productScale: { sloth: 1 }, layout: layout14, rhythm: R(1.6, 0.38), props: props14, hubTop: 5.2, settle: 600 },
  { name: { ko: '삼바 카니발 대잔치 2', en: 'Samba Carnival Rush II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 23, kg: 0.88, layout: layout15, rhythm: R(1.5, 0.38), hubTop: 5.6, settle: 240 },
  { name: { ko: '정글 미로', en: 'Jungle Maze' }, goals: [g('soccerball', 3), g('toucan', 3), g('capybara', 2)], avgTries: 16, kg: 0.82, layout: layout16, rhythm: R(1.5, 0.38), props: props12, hubTop: 5.2, settle: 240 },
  { name: { ko: '나무 계단', en: 'Wooden Stairs' }, quest: m('sloth', 5), avgTries: 12, kg: 0.8, layout: layout17, rhythm: R(1.5, 0.34), props: props17, hubTop: 5.6, settle: 600 },
  { name: { ko: '큰 퍼레이드 무대', en: 'Grand Parade Stage' }, goals: [g('toucan', 3), g('capybara', 3), g('pineapple', 3)], avgTries: 38, kg: 0.78, layout: layout18, rhythm: R(1.4, 0.4), props: props18, hubTop: 5.8, settle: 600 },
  { name: { ko: '큰 연못 탑', en: 'Grand Pond Tower' }, goals: [g('capybara', 4), g('toucan', 3)], avgTries: 17, kg: 0.76, productScale: { capybara: 1.1 }, layout: layout19, rhythm: R(1.3, 0.4), props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 대왕 축제 깃털 앵무새', en: 'Boss: Giant Festival Parrot' }, boss: true, goals: [g('parrot', 1), g('pineapple', 3), g('sloth', 2)], avgTries: 83, kg: 0.6, layout: bossPile(layout20, 'parrot', 1.0, ['soccerball', 'toucan', 'capybara'], { r: 1.1 }), rhythm: R(1.2, 0.42), hubTop: 6.1, settle: 800 },
]

export const STAGES_BRAZIL = finishStages(
  'br',
  D.map(({ kg, ...d }) => ({ ...d, gripScale: Math.round(kg * GRIP_K * 1000) / 1000 })),
)
