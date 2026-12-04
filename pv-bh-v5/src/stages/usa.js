// 미국 20스테이지 데이터 (STAGE_RULES.md 형식). 1~10 은 기존 배치를 다듬고(목표 개수↑), 11~20 은 새로 만들었다. 20번이 보스(대왕 대머리독수리 대장).
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 난이도 = 목표 개수·종류(goals)·배치·인형 크기(scale)·gripScale.
// 미국 기믹 = 경사로와 굴러가는 상품(팝콘 통·야구공). 경사판 아래 끝에는 낮은 턱이 있어 굴러간 상품이 상자 밖으로 떨어지지 않고 턱 앞에 멈춘다.
// 경사 접근 대책(2026-10): ① 판 끝 높이를 1.25 → 0.4 로 낮췄다(slopeOpts.endTopY — 발이 턱 위에서 멈추는 높이가 인형 높이의 1/3 안쪽) ②
// 턱 바로 앞(x 1.05)에 처음부터 인형 몇 개를 두어 '굴러 내려와 모인' 상태도 집게가 닿는지 check_stages 가 검사하게 한다 ③ 경사 끝 바깥 바닥에는 인형을 두지 않는다.
// 정착(settle) 중에는 감쇠가 커서 상품이 거의 안 굴러간다 → 정착 뒤 재워 두고, 집게가 건드려 깨우면 경사를 따라 턱까지 굴러간다.
// 쉬운 스테이지(구조물 없음·16개 이하·간격 1.2 이상·크기 변형 없음)는 1번 하나뿐. 키 큰 우주비행사 곰은 주로 방해 인형.
import { bossPile, gridLayer, ringLayer, assign, pinned, bigAt, exitZone, withScale, makeSlope } from './layout.js?v=37'
import { finishStages } from './finish.js?v=37'

export const USA_NAME = { ko: '미국', en: 'USA' }

const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G

const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 경사 공통: 낮은 판 끝 + 턱 앞 칸 ----
const slopeOpts = { endTopY: 0.4 }
// 턱 바로 앞(x 1.05) 칸: zs 목록의 z 에 판 윗면 높이로
const lipRow = (s, zs) => zs.map((z, k) => ({ x: s.lipX - 0.33, z, y: s.surf(1.05) + 0.03, yaw: ((k * 5 + 3) % 12) * (Math.PI / 6) }))

// ---- 1 핫도그 스탠드 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 핫도그 4 + 들소 5 + 팝콘 3
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875]],
  'hotdog',
  { bison: 5, popcorn: 3 },
)

// ---- 2 야구장 앞줄: 5x5 = 21. 핫도그 5 가 근·중·원에 분산
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'hotdog',
  { bison: 8, popcorn: 4, baseball: 3 },
  2,
)

// ---- 3 팝콘 비탈: 10° 경사 위 15 + 턱 앞 2. 팝콘 5 중 4개 (경사 위 팝콘·야구공은 건드리면 턱까지 굴러간다)
const slope3 = makeSlope(10, slopeOpts)
const layout3 = pinned([...slope3.cells, ...lipRow(slope3, [-1.6, 1.6])], [[0.3, -G], [-0.8, 0], [0.3, G], [-1.9, -2 * G], [1.05, 1.6]], 'popcorn', { hotdog: 5, bison: 3, baseball: 3 }, 1)

// ---- 4 들소 평원: 1층 15(앞줄 비움) + 2층 체크무늬 7. 들소 5 중 4개
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0]], 'bison', { hotdog: 5, popcorn: 4, baseball: 2, astrobear: 1 }, 1),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6], [0.54, -1.6]], 'bison', { hotdog: 3, popcorn: 3 }, 1),
]

// ---- 5 놀이공원 대잔치(특별): 9° 완만한 경사 위 15 + 턱 앞 2 — 아무 인형 5개. 팝콘·야구공이 많이 섞여 굴러다닌다
const slope5 = makeSlope(9, slopeOpts)
const layout5 = assign([...slope5.cells, ...lipRow(slope5, [-1.6, 1.6])], { hotdog: 4, popcorn: 4, bison: 4, baseball: 3, astrobear: 2 })

// ---- 6 야구공 언덕: 12° 경사 위 15 + 턱 앞 2. 야구공 6 중 5개 (가장 잘 굴러가는 공이 목표)
const slope6 = makeSlope(12, slopeOpts)
const layout6 = pinned([...slope6.cells, ...lipRow(slope6, [-0.53, 1.6])], [[0.3, -2 * G], [-0.8, G], [0.3, 2 * G], [-1.9, G], [-0.8, -G], [1.05, -0.53]], 'baseball', { hotdog: 4, bison: 4, popcorn: 3 })

// ---- 7 관람석 계단: 3단(뒤로 오를수록 높음) 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 들소 6 중 5개 = 3단 위 3 + 2단 1 + 바닥 2, 대형 우주비행사 곰 방해물 2
const STEPS = [
  { z: 0.1, depth: 1.2, h: 0.4 },
  { z: -1.1, depth: 1.2, h: 0.8 },
  { z: -2.3, depth: 1.2, h: 1.2 },
]
const row = (z, y, x0 = G0, nx = 5) => gridLayer({ x0, z0: z, nx, nz: 1, y: y + Y0 })
const layout7 = bigAt(
  pinned(
    [
      ...row(-2.15, STEPS[2].h),
      ...row(STEPS[1].z, STEPS[1].h),
      ...row(STEPS[0].z, STEPS[0].h),
      ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
      ...row(STEPS[0].z, STEPS[0].h + 0.72, -1.6, 4),
    ],
    [[-G, -2.15, STEPS[2].h], [0, -2.15, STEPS[2].h], [G, -2.15, STEPS[2].h], [-2.14, 1.9, 0], [0, 1.9, 0], [0, -1.1, STEPS[1].h], [2.14, -1.1, STEPS[1].h]],
    'bison',
    { hotdog: 8, astrobear: 4 },
  ),
  [[-G, 1.9], [G, -1.1]],
  1.15,
  'astrobear',
)
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 극장 비탈: 11° 경사 위 15 + 턱 앞 2. 팝콘 통 7 중 6개를 뽑는다(야구공 섞임). 대형 우주비행사 곰 방해물 2
const slope8 = makeSlope(11, slopeOpts)
const layout8 = bigAt(
  pinned([...slope8.cells, ...lipRow(slope8, [-1.6, 0.53])], [[0.3, -2 * G], [-0.8, -G], [0.3, 0], [-0.8, 2 * G], [0.3, 2 * G], [-0.8, 0], [1.05, 0.53]], 'popcorn', { hotdog: 3, bison: 3, baseball: 3, astrobear: 1 }, 1),
  [[-1.9, -G], [-1.9, 2 * G]],
  1.15,
  'astrobear',
)

// ---- 9 스타디움 비탈: 12° 경사 위 15 + 턱 앞 2. 들소 7 중 6개, 굴러다니는 공이 길을 막는다
const slope9 = makeSlope(12, slopeOpts)
const layout9 = pinned([...slope9.cells, ...lipRow(slope9, [-1.6, 1.6])], [[-1.9, -2 * G], [-0.8, -G], [-1.9, G], [0.3, 0], [-0.8, 2 * G], [-1.9, 0], [0.3, -2 * G]], 'bison', { baseball: 4, popcorn: 3, hotdog: 2, astrobear: 2 })

// ---- 10 쌍둥이 진열대 (첫 복수 목표 핫도그 3 + 들소 3): 1층 5x5 가득(21). 들소는 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { hotdog: 7, bison: 7, popcorn: 4, baseball: 3 })

// ---- 11 핫도그 비탈 (10° 경사): 경사 위 15 + 턱 앞 3. 핫도그 7 중 6개, 대형 들소 방해물 2
const slope11 = makeSlope(10, slopeOpts)
const layout11 = bigAt(
  pinned([...slope11.cells, ...lipRow(slope11, [-1.6, 0.53, 1.6])], [[-1.9, -2 * G], [-0.8, -2 * G], [0.3, -G], [-0.8, G], [0.3, 2 * G], [-1.9, 0], [1.05, 0]], 'hotdog', { popcorn: 4, baseball: 3, astrobear: 2, bison: 2 }, 1),
  [[-1.9, G], [-0.8, 0]],
  1.15,
  'bison',
)

// ---- 12 세로 진열 담장 (팝콘 6): 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다
const WALL12 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07], [-1.07, 1.07], [-2.14, 2.14]],
    'popcorn',
    { hotdog: 4, bison: 4, baseball: 2, astrobear: 1 },
    2,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { hotdog: 1, bison: 1, popcorn: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { hotdog: 1, popcorn: 1, bison: 1 }),
]
const props12 = [{ kind: 'box', pos: [WALL12.x, WALL12.h / 2, WALL12.z], size: [WALL12.thick, WALL12.h, WALL12.len] }]

// ---- 13 분수 광장 (목표 2종류: 팝콘 4 + 핫도그 3): 가운데 원통 분수 둘레 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { popcorn: 7, hotdog: 6, bison: 4, baseball: 2, astrobear: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { popcorn: 2, hotdog: 2, bison: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 가로 담장 (들소 7, 0.85배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { bison: 9, hotdog: 3, popcorn: 3, baseball: 2, astrobear: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { bison: 1, hotdog: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { bison: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]

// ---- 15 놀이공원 대잔치 2 (특별): 세 층 + 크기 섞기. 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { hotdog: 3, popcorn: 3, bison: 4, baseball: 1, astrobear: 1 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { hotdog: 2, bison: 1, popcorn: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { hotdog: 1 }),
  ],
  { bison: 0.85 },
)

// ---- 16 관중석 미로 (목표 3종류: 핫도그 3 + 야구공 3 + 들소 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    { hotdog: 6, baseball: 5, bison: 5, popcorn: 3, astrobear: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { hotdog: 1, baseball: 1, bison: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { baseball: 1, bison: 1, hotdog: 1 }),
]

// ---- 17 계단 진열 (가로로 오르는 3단): 핫도그 6
const STEPS17 = [{ x: 0.1, h: 0.45 }, { x: -1.1, h: 0.9 }, { x: -2.3, h: 1.35 }].map((s) => ({ ...s, depth: 1.2 }))
const col = (x, y, z0 = G0, nz = 5) => gridLayer({ x0: x, z0, nx: 1, nz, y: y + Y0, skip: EX })
// 납작한 팝콘·야구공은 계단 위에서 발이 닿지 못하므로 계단 칸에는 키 있는 인형만, 바닥 줄에만 납작한 인형을 둔다
const layout17 = dropAt(
  [
    ...pinned(
      [...STEPS17.flatMap((s) => col(s.x, s.h)), ...col(-1.1, STEPS17[1].h + 0.72, -1.6, 4)],
      [[-2.3, -2 * G, 1.35], [-2.3, -G, 1.35], [-2.3, 0, 1.35], [-2.3, G, 1.35], [-1.1, -2 * G, 0.9], [-1.1, G, 0.9], [0.1, -2 * G, 0.45]],
      'hotdog',
      { bison: 5, astrobear: 2 },
      0,
    ),
    ...pinned(col(1.9, 0), [[1.9, -G, 0], [1.9, -2 * G, 0]], 'hotdog', { popcorn: 2, baseball: 1 }),
  ],
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 큰 진열 계단 (목표 3종류: 팝콘 3 + 들소 3 + 핫도그 3): 낮은 단 한 개 위 두 겹 + 대형 우주비행사 곰 방해물 (넓은 판이라 납작한 팝콘도 닿는다)
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = bigAt(
  assign(
    [
      ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
      ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
      ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
    ],
    { popcorn: 6, bison: 6, hotdog: 6, baseball: 1 },
  ),
  [[-1.07, 1.0], [-2.14, 2.07]],
  1.1,
  'astrobear',
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]

// ---- 19 챔피언 비탈 (12° 경사, 팝콘 5 + 핫도그 4): 경사 위 15 + 턱 앞 3, 대형 들소 방해물 2
const slope19 = makeSlope(12, slopeOpts)
const layout19 = bigAt(
  assign([...slope19.cells, ...lipRow(slope19, [-1.6, 0.53, 1.6])], { popcorn: 7, hotdog: 6, baseball: 3, astrobear: 2 }),
  [[-1.9, -G], [-1.9, 2 * G]],
  1.15,
  'bison',
)

// ---- 20 보스 (대왕 독수리 대장 1 + 핫도그 2 + 팝콘 2): 대왕판 + 둘레 대형 들소(1.3배) 6(독수리 날개가 넓어 8→6으로 틈을 둠) + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'eagle', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.4 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.7, n: 6, y: Y0 }).map((c) => ({ id: 'bison', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.3 })),
  ...bigAt(
    assign(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.25, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: Math.PI / 8, y: 0.78 + Y0 }),
      ],
      { hotdog: 6, popcorn: 6, baseball: 3, astrobear: 2, bison: 1 },
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    1.15,
    'bison',
  ),
]

// ---- 스테이지 목록 ----
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '핫도그 스탠드', en: 'Hot Dog Stand' }, quest: m('hotdog', 3), avgTries: 3, layout: layout1 },
  { name: { ko: '야구장 앞줄', en: 'Ballpark Front Row' }, quest: m('hotdog', 3), avgTries: 3, layout: layout2 },
  { name: { ko: '팝콘 비탈', en: 'Popcorn Slope' }, quest: m('popcorn', 4), avgTries: 9, layout: layout3, props: slope3.props, hubTop: 5.2, settle: 300 },
  { name: { ko: '들소 평원', en: 'Bison Prairie' }, quest: m('bison', 4), avgTries: 13, productScale: { bison: 0.95 }, layout: layout4, settle: 240 },
  { name: { ko: '놀이공원 대잔치', en: 'Carnival Rush' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 11, layout: layout5, props: slope5.props, hubTop: 5.2, settle: 600 },
  { name: { ko: '야구공 언덕', en: 'Baseball Hill' }, quest: m('baseball', 5), avgTries: 14, layout: layout6, props: slope6.props, hubTop: 5.2, settle: 300 },
  { name: { ko: '관람석 계단', en: 'Bleacher Stairs' }, quest: m('bison', 5), avgTries: 6, layout: layout7, props: props7, hubTop: 5.8, settle: 240 },
  { name: { ko: '극장 비탈', en: 'Movie Night Slope' }, quest: m('popcorn', 6), avgTries: 16, layout: layout8, props: slope8.props, hubTop: 5.2, settle: 300 },
  { name: { ko: '스타디움 비탈', en: 'Stadium Slope' }, quest: m('bison', 6), avgTries: 23, layout: layout9, props: slope9.props, hubTop: 5.2, settle: 300 },
  { name: { ko: '쌍둥이 진열대', en: 'Twin Displays' }, goals: [{ product: 'hotdog', count: 3 }, { product: 'bison', count: 3 }], avgTries: 7, productScale: { bison: 1 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '핫도그 비탈', en: 'Hot Dog Slope' }, quest: m('hotdog', 6), avgTries: 20, layout: layout11, props: slope11.props, hubTop: 5.2, settle: 400 },
  { name: { ko: '세로 진열 담장', en: 'Tall Display Wall' }, quest: m('popcorn', 6), avgTries: 14, layout: layout12, props: props12, hubTop: 5.2, settle: 240 },
  { name: { ko: '분수 광장', en: 'Fountain Plaza' }, goals: [{ product: 'popcorn', count: 4 }, { product: 'hotdog', count: 3 }], avgTries: 19, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '가로 담장', en: 'Long Fence' }, quest: m('bison', 7), avgTries: 24, productScale: { bison: 0.95 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '놀이공원 대잔치 2', en: 'Carnival Rush II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 22, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '관중석 미로', en: 'Stands Maze' }, goals: [{ product: 'hotdog', count: 3 }, { product: 'baseball', count: 3 }, { product: 'bison', count: 2 }], avgTries: 37, layout: layout16, props: props12, hubTop: 5.2, settle: 240 },
  { name: { ko: '계단 진열', en: 'Stepped Display' }, quest: m('hotdog', 6), avgTries: 12, layout: layout17, props: props17, hubTop: 5.6, settle: 240 },
  { name: { ko: '큰 진열 계단', en: 'Grand Display Stairs' }, goals: [{ product: 'popcorn', count: 3 }, { product: 'bison', count: 3 }, { product: 'hotdog', count: 3 }], avgTries: 25, layout: layout18, props: props18, hubTop: 5.8, settle: 240 },
  { name: { ko: '챔피언 비탈', en: 'Champion Slope' }, goals: [{ product: 'popcorn', count: 5 }, { product: 'hotdog', count: 4 }], avgTries: 47, layout: layout19, props: slope19.props, hubTop: 5.4, settle: 400 },
  { name: { ko: '보스: 대왕 대머리독수리 대장', en: 'Boss: Giant Bald Eagle Captain' }, boss: true, goals: [{ product: 'eagle', count: 1 }, { product: 'hotdog', count: 2 }, { product: 'popcorn', count: 2 }], avgTries: 68, gripScale: 1.8, layout: bossPile(layout20, 'eagle', 1.0, ['bison', 'baseball', 'astrobear'], { r: 1.1 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_USA = finishStages('us', D, { gripScale: [1.6, 1.1] })
