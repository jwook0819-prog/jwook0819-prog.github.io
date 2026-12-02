// 일본 20스테이지 데이터 (STAGE_RULES.md 형식). 1~10 은 기존 배치를 다듬고, 11~20 은 새로 만들었다. 20번이 보스(황금 복냥이 대장).
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 난이도 = 목표 개수·종류(goals)·배치·인형 크기(scale)·gripScale.
// 일본 특징: 경사 언덕, 3단 돌계단, 칸막이 장터, 봉수대 탑. 한국보다 목표 수·avgTries 가 약간 높고 gripScale 곡선이 낮다.
// 쉬운 스테이지(구조물 없음·16개 이하·간격 1.2 이상·크기 변형 없음)는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, bigAt, exitZone, withScale, makeSlope } from './layout.js?v=22'
import { finishStages } from './finish.js?v=22'

export const JAPAN_NAME = { ko: '일본', en: 'Japan' }

const Y0 = 0.03 // 바닥층 인형 원점 높이
const EXZ = 0.6 // 출구 칸막이 둘레: 이 값 이상인 칸(x, z 모두)은 비운다
const EX = exitZone(EXZ)
const L2 = 0.72 + Y0 // 2층 높이
const G = 1.07 // 기본 격자 간격
const G0 = -2 * G // 5칸 격자 시작 (-2.14)

// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 1 벚꽃 정원 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 몽글곰 5 (모서리·바깥쪽 위주)
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625]],
  'mochi',
  { fox: 4, koi: 3 },
)

// ---- 2 달마 공방: 5x5 1층 (21). 달마 5 가 근·중·원에 분산
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'daruma',
  { mochi: 10, fox: 4 },
  2,
)

// ---- 3 여우 신사: 헥스 밀집 1층. 여우 6 (중·원), 복주머니 대신 너구리 첫 등장
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[G / 2, -2 * G], [-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [-2 * G, 2 * G], [G, -G]],
  'tanuki',
  { mochi: 7, daruma: 3, fox: 2, koi: 2 },
  1,
)

// ---- 4 여우 찻집: 1층 15(앞줄 비움) + 2층 체크무늬 7. 여우 7 (1층 4 + 2층 3)
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0], [G, -2 * G, 0]], 'mochi', { koi: 3, daruma: 4, tanuki: 4 }, 1),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6], [0.5, -1.6], [-0.5, 0.5]], 'mochi', { koi: 1, daruma: 2 }, 1),
]

// ---- 5 마츠리 대잔치 (특별): 1.25 간격 1층 12 + 2층 체크무늬 4 = 16, 아무 인형이나 6개
const layout5 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { mochi: 5, daruma: 2, fox: 1, tanuki: 3, koi: 1 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { mochi: 2, daruma: 1, tanuki: 1 }),
]

// ---- 6 도리이 언덕: 14° 가파른 경사판(makeSlope, 턱 없음). 경사 위 15칸, 여우 6
const slope6 = makeSlope(11)
const layout6 = pinned(slope6.cells, [[0.3, -2 * G], [-0.8, G], [0.3, 2 * G], [-1.9, G], [-0.8, -G], [-1.9, -2 * G]], 'mochi', { daruma: 3, fox: 2, tanuki: 2, koi: 2 })

// ---- 7 도깨비 계단 (연못 돌계단): 3단 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 잉어 5, 대형 너구리 방해물 2
const STEPS = [
  { z: 0.1, depth: 1.2, h: 0.6 },
  { z: -1.1, depth: 1.2, h: 1.2 },
  { z: -2.3, depth: 1.2, h: 1.8 },
]
const row = (z, y, x0 = G0, nx = 5) => gridLayer({ x0, z0: z, nx, nz: 1, y: y + Y0 })
const layout7 = dropAt(bigAt(
  pinned(
    [
      ...row(-2.15, STEPS[2].h),
      ...row(STEPS[1].z, STEPS[1].h),
      ...row(STEPS[0].z, STEPS[0].h),
      ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
      ...row(STEPS[0].z, STEPS[0].h + 0.72, -1.6, 4),
    ],
    [[-G, -2.15, STEPS[2].h], [0, -2.15, STEPS[2].h], [G, -2.15, STEPS[2].h], [-0.5, 1.9, 0], [G, 1.9, 0], [-2 * G, -2.15, STEPS[2].h]],
    'koi',
    { mochi: 6, daruma: 4, fox: 5, tanuki: 3 },
    0,
  ),
  [[-G, 1.9], [G, -1.1]],
  1.15,
  'tanuki',
), [[0, -1.1], [-2.14, 0.1], [-1.07, 0.1], [-2.14, -1.1], [1.07, 0.1]])
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 복주머니 장터 (연못가 장터): 가운데 칸막이 벽(높이 1.17) 앞뒤로 인형. 여우 6 = 칸막이 뒤·앞
const WALL8 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const layout8 = dropAt([
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL8.z) < 0.6 && x < WALL8.x + WALL8.len / 2 + 0.3) }),
    [[-2 * G, 2 * G], [-G, 2 * G], [0, G], [-G, G], [-2 * G, G], [2 * G, -2 * G], [0, -2 * G]],
    'daruma',
    { mochi: 4, tanuki: 3, fox: 3, koi: 3 },
    2,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: -1.6, nx: 4, nz: 1, y: L2 }), { mochi: 2, daruma: 1, fox: 1 }),
], [[-2.14, -1.07], [-1.07, -1.07], [0, -1.07]])
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.len, WALL8.h, WALL8.thick] }]

// ---- 9 봉수대 탑 (오중탑): 원통 받침 위 피라미드 + 둘레 바닥·2층. 잉어 6 = 꼭대기 + 탑 받침 위 3 + 바닥 2 (받침 위 잉어는 사이를 넓게)
const TOWER = { x: -0.4, z: -0.4, r: 1.4, h: 0.65 }
const tower = pinned(
  [
    ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.95, n: 5, y: TOWER.h + Y0 }),
  ],
  [[TOWER.x + 0.95, TOWER.z], [TOWER.x - 0.77, TOWER.z - 0.56], [TOWER.x - 0.77, TOWER.z + 0.56]],
  'daruma',
  { fox: 3, mochi: 2, koi: 1 },
)
const around = pinned(
  [
    ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 2.6, n: 13, start: 0.2, y: Y0, skip: EX }),
    ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 2.05, n: 5, start: Math.PI / 11, y: L2, skip: EX }),
  ],
  [[-1.5, -2.0, 0], [1.57, 0.18, L2], [0.76, -2.09, L2]],
  'daruma',
  { fox: 5, mochi: 6, koi: 4, tanuki: 3 },
  2,
)
const layout9 = dropAt([...tower, ...around], [[-1.42, 1.38], [1.17, -1.72], [1.65, -0.4]], 0.4) // 탑 받침 바로 옆이라 발이 닿지 못하는 바닥 칸
const props9 = [{ kind: 'cylinder', pos: [TOWER.x, TOWER.h / 2, TOWER.z], r: TOWER.r, h: TOWER.h }]

// ---- 10 쌍둥이 공방 (첫 복수 목표 여우 3 + 잉어 3): 1층 5x5 가득(21). 잉어는 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { mochi: 7, koi: 7, daruma: 4, fox: 3 })

// ---- 11 마을 축제 (작은 목표 + 큰 방해물): 헥스 1층 + 2층. 몽글곰 12 (0.9배), 달마 큰 방해물(1.2배)
const layout11 = withScale(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }), { mochi: 9, daruma: 5, fox: 3, tanuki: 2, koi: 1 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 1 }), { mochi: 3, daruma: 2, fox: 1, tanuki: 1 }),
  ],
  { daruma: 1.15 },
)

// ---- 12 단풍 비탈 (12° 경사): 경사 위 15칸. 달마 9 (0.9배)
const slope12 = makeSlope(9)
const layout12 = pinned(slope12.cells, [[-1.9, -2 * G], [-0.8, -2 * G], [-1.9, 0], [-0.8, G], [0.3, -G], [0.3, 2 * G], [-0.8, 0], [-1.9, G]], 'mochi', { daruma: 4, fox: 2, tanuki: 1 })

// ---- 13 석등 정원 (목표 2종류: 몽글곰 4 + 여우 3): 가운데 원통 석등 둘레 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { mochi: 8, tanuki: 6, daruma: 2, fox: 1, koi: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { mochi: 2, tanuki: 2, daruma: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 기와 담장 (떡 5, 0.9배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { mochi: 8, tanuki: 3, daruma: 2, fox: 2, koi: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { mochi: 1, tanuki: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { mochi: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]

// ---- 15 마츠리 대잔치 2 (특별): 세 층 + 크기 섞기. 아무 인형이나 7개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { mochi: 5, daruma: 2, fox: 1, tanuki: 4, koi: 1 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { mochi: 2, daruma: 1, tanuki: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { fox: 1 }),
  ],
  { tanuki: 0.85 },
)

// ---- 16 장독 담장 (목표 3종류: 몽글곰 3 + 달마 3 + 잉어 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const WALL16 = { x: -0.6, z: -1.1, len: 3.6, thick: 0.2, h: 1.17 }
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL16.x) < 1.2 && z < WALL16.z + WALL16.len / 2 + 0.2) }),
    { mochi: 6, daruma: 5, tanuki: 4, fox: 1, koi: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { mochi: 1, daruma: 1, tanuki: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { daruma: 1, fox: 1, mochi: 1 }),
]
const props16 = [{ kind: 'box', pos: [WALL16.x, WALL16.h / 2, WALL16.z], size: [WALL16.thick, WALL16.h, WALL16.len] }]

// ---- 17 계단 밭 (가로로 오르는 3단): 여우 7
const STEPS17 = [{ x: 0.1, h: 0.45 }, { x: -1.1, h: 0.9 }, { x: -2.3, h: 1.35 }].map((s) => ({ ...s, depth: 1.2 }))
const col = (x, y, z0 = G0, nz = 5) => gridLayer({ x0: x, z0, nx: 1, nz, y: y + Y0, skip: EX })
const layout17 = dropAt(
  pinned(
    [
      ...STEPS17.flatMap((s) => col(s.x, s.h)),
      ...col(1.9, 0),
      ...col(-1.1, STEPS17[1].h + 0.72, -1.6, 4),
    ],
    [[-2.3, -2 * G, 1.35], [-2.3, -G, 1.35], [-2.3, 0, 1.35], [-2.3, G, 1.35], [-1.1, -2 * G, 0.9], [-1.1, G, 0.9], [0.1, -2 * G, 0.45], [1.9, -G, 0], [1.9, -2 * G, 0], [-1.1, 0, 0.9]],
    'mochi',
    { daruma: 6, tanuki: 5, fox: 4, koi: 3 },
    0,
  ),
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 큰 장터 (목표 3종류: 여우 3 + 너구리 2 + 잉어 2): 낮은 3단 위 두 겹 + 대형 달마 방해물
const STEPS18 = [{ z: 0.1, depth: 1.2, h: 0.5 }, { z: -1.1, depth: 1.2, h: 1.0 }, { z: -2.3, depth: 1.2, h: 1.5 }]
const layout18 = dropAt(
  bigAt(
    assign(
      [
        ...row(-2.15, STEPS18[2].h),
        ...row(STEPS18[1].z, STEPS18[1].h),
        ...row(STEPS18[0].z, STEPS18[0].h),
        ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
        ...row(STEPS18[1].z, STEPS18[1].h + 0.72, -1.6, 4),
      ],
      { mochi: 9, tanuki: 5, koi: 5, fox: 2, daruma: 2 },
    ),
    [[0, 1.9], [G, 0.1]],
    1.25,
    'daruma',
  ),
  [[1.07, 0.1], [-1.07, 0.1], [0, 0.1], [-2.14, -1.1], [0, -1.1], [2.14, -1.1], [2.14, 0.1]],
)
const props18 = STEPS18.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 19 큰 오중탑 (여우 3 + 달마 3): 큰 원통 받침 + 3겹 피라미드 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(
      ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 }),
      { mochi: 3, daruma: 3, fox: 1 },
    ),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { mochi: 9, daruma: 7, fox: 2, tanuki: 2, koi: 1 },
    ),
  ],
  [[-2.14, 1.07], [-2.14, -2.14], [1.07, -2.14]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (대왕 황금 복냥이 1 + 여우 3 + 달마 2): 대왕판(상대 1.7) + 둘레 대형 떡(1.3배) 8 + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'neko', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.6 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'mochi', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.3 })),
  ...bigAt(
    [
      ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.2 }), [[2.14, -1.07]], 'tanuki', { tanuki: 4, daruma: 5, fox: 1 }, 1),
      ...assign(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: Math.PI / 8, y: 0.62 + Y0 }), { fox: 4, koi: 4 }),
    ],
    [[0.4, -1.9], [-1.9, 0.4]],
    1.15,
    'mochi',
  ),
]

// ---- 스테이지 목록 ----
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '벚꽃 정원', en: 'Cherry Garden' }, quest: m('mochi', 3), avgTries: 4, layout: layout1 },
  { name: { ko: '달마 공방', en: 'Daruma Workshop' }, quest: m('daruma', 4), avgTries: 4, layout: layout2, settle: 600 },
  { name: { ko: '너구리 신사', en: 'Tanuki Shrine' }, quest: m('tanuki', 4), avgTries: 5, layout: layout3 },
  { name: { ko: '떡 찻집', en: 'Mochi Tea House' }, quest: m('mochi', 4), avgTries: 13, layout: layout4, settle: 240 },
  { name: { ko: '마츠리 대잔치', en: 'Matsuri Festival' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 10, layout: layout5, settle: 240 },
  { name: { ko: '도리이 언덕', en: 'Torii Hill' }, quest: m('mochi', 5), avgTries: 12, layout: layout6, props: slope6.props, hubTop: 5.9, settle: 300 },
  { name: { ko: '연못 돌계단', en: 'Pond Steps' }, quest: m('koi', 5), avgTries: 13, layout: layout7, props: props7, hubTop: 5.8 },
  { name: { ko: '연못가 장터', en: 'Pondside Market' }, quest: m('daruma', 4), avgTries: 13, layout: layout8, props: props8, hubTop: 5.0, settle: 240 },
  { name: { ko: '오중탑', en: 'Five-Story Pagoda' }, quest: m('daruma', 5), avgTries: 13, layout: layout9, props: props9, hubTop: 5.6, settle: 240 },
  { name: { ko: '쌍둥이 공방', en: 'Twin Workshops' }, goals: [{ product: 'mochi', count: 3 }, { product: 'koi', count: 3 }], avgTries: 35, productScale: { koi: 0.9 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '마을 축제', en: 'Village Festival' }, quest: m('mochi', 5), avgTries: 29, layout: layout11, hubTop: 5.2, settle: 240 },
  { name: { ko: '단풍 비탈', en: 'Maple Slope' }, quest: m('mochi', 7), avgTries: 15, layout: layout12, props: slope12.props, hubTop: 6.1, settle: 400 },
  { name: { ko: '석등 정원', en: 'Lantern Garden' }, goals: [{ product: 'mochi', count: 4 }, { product: 'tanuki', count: 3 }], avgTries: 16, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '기와 담장', en: 'Tiled Wall' }, quest: m('mochi', 6), avgTries: 16, productScale: { mochi: 0.85 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '마츠리 대잔치 2', en: 'Matsuri Festival II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 25, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '장독 담장', en: 'Jar Wall' }, goals: [{ product: 'mochi', count: 3 }, { product: 'daruma', count: 2 }, { product: 'tanuki', count: 2 }], avgTries: 22, layout: layout16, props: props16, hubTop: 5.2, settle: 240 },
  { name: { ko: '계단 밭', en: 'Terraced Field' }, quest: m('mochi', 7), avgTries: 19, layout: layout17, props: props17, hubTop: 5.6, settle: 240 },
  { name: { ko: '큰 장터', en: 'Grand Market' }, goals: [{ product: 'mochi', count: 3 }, { product: 'tanuki', count: 3 }, { product: 'koi', count: 2 }], avgTries: 21, layout: layout18, props: props18, hubTop: 5.8, settle: 300 },
  { name: { ko: '큰 오중탑', en: 'Grand Pagoda' }, goals: [{ product: 'mochi', count: 3 }, { product: 'daruma', count: 3 }], avgTries: 14, layout: layout19, props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 대왕 황금 복냥이', en: 'Boss: Giant Golden Lucky Cat' }, boss: true, goals: [{ product: 'neko', count: 1 }, { product: 'tanuki', count: 2 }, { product: 'daruma', count: 2 }], avgTries: 26, gripScale: 1.5, layout: bossPile(layout20, 'neko', 1.34, ['mochi', 'fox', 'koi'], { n: 3, r: 1.1 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_JAPAN = finishStages('jp', D, { gripScale: [1.38, 0.98] })
