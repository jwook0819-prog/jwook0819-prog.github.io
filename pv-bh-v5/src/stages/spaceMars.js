// 화성 20스테이지 데이터 (STAGE_RULES.md 형식). korea.js 의 1~20번 레이아웃을 뼈대로 그대로 재사용하고
// 상품 id·이름(ko/en)·목표 개수만 화성 로스터로 교체했다(기하 배치는 손대지 않음 — 물리 안전성 확보, STAGE_RULES.md 체크리스트).
// 화성 인형 6종: marscookie(필러1, korea mongle 역할) · rover(필러2, korea songpyeon 역할) · martian(중간, korea rabbit 역할) ·
//              ufo(작은/중간, korea bokju 역할) · astrobear(포인트, korea magpie 역할, 우주 공통 재사용) · marsking(보스, korea tiger 역할)
// avgTries·목표 개수는 STAGE_RULES.md 3절 난이도 곡선 표를 그대로 따른다(1~20번). 20번만 boss:true.
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 이 파일은 fx(모래 매몰)·gravity·theme 를 넣지 않는다(space.js 에서 통합).
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, withScale, makeSlope, MAGPIE_YAW } from './layout.js?v=15'
import { finishStages } from './finish.js?v=15'

const Y0 = 0.03 // 바닥층 인형 원점 높이
const EXZ = 0.6 // 출구 칸막이 둘레: 이 값 이상인 칸(x, z 모두)은 비운다
const EX = exitZone(EXZ)
const L2 = 0.72 + Y0 // 2층 높이
const G = 1.07 // 기본 격자 간격
const G0 = -2 * G // 5칸 격자 시작 (-2.14)

// 방해물 대형화: 목표가 될 수 있는 종류(화성인·UFO·우주곰)는 건드리지 않고 운석쿠키·로버만 키운다
const bigNon = (layout, spots, scale = 1.15, id = 'marscookie') => {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (c.id === 'marscookie' || c.id === 'rover') && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}
// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 1 첫 번째 착륙 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 운석쿠키 6 (모서리·바깥쪽 위주)
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625], [-1.875, -0.625]],
  'marscookie',
  { martian: 3, astrobear: 3 },
)

// ---- 2 화성 평원 탐사: 5x5 1층 (21). 운석쿠키 7 가 근·중·원에 분산
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [0, 2 * G]],
  'marscookie',
  { rover: 8, martian: 6 },
  2,
)

// ---- 3 로버 정비소: 헥스 밀집 1층. 로버 7, UFO 첫 등장
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[G / 2, -2 * G], [-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [-2 * G, 2 * G], [0, 0], [G, -G], [G, G / 2]],
  'rover',
  { marscookie: 5, martian: 3, ufo: 2, astrobear: 2 },
  1,
)

// ---- 4 화성인 마을: 1층 15(앞줄 비움) + 2층 체크무늬 7. 화성인 6 (1층 4 + 2층 2)
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0], [G, -2 * G, 0], [2 * G, -2 * G, 0], [-2 * G, 0, 0]], 'martian', { marscookie: 4, rover: 3, ufo: 2, astrobear: 2 }, 1),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6], [0.5, -1.6], [-0.5, 0.5]], 'martian', { marscookie: 2, rover: 2, astrobear: 1 }, 1),
]

// ---- 5 화성 탐사 축제 (특별): 1.25 간격 1층 12 + 2층 체크무늬 4 = 16, 아무 인형이나 5개
const layout5 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { marscookie: 3, rover: 1, martian: 2, ufo: 1, astrobear: 2 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { marscookie: 1, rover: 1, martian: 1, astrobear: 1 }),
]

// ---- 6 모래언덕 미끄럼: 12° 경사판(makeSlope). 경사 위 15칸, 로버 7 (경사 끝 바깥 바닥엔 인형 없음)
const slope6 = makeSlope(12, { endTopY: 0.4 })
const layout6 = pinned(slope6.cells, [[0.3, -2 * G], [-0.8, G], [0.3, 2 * G], [-1.9, G], [-0.8, -G], [-1.9, -2 * G], [-0.8, 0], [-1.9, 0]], 'rover', { martian: 3, marscookie: 2, ufo: 1, astrobear: 1 })

// ---- 7 운석 구덩이 계단: 3단 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 우주곰 6, 대형 운석쿠키 방해물 2
const STEPS = [
  { z: 0.1, depth: 1.2, h: 0.6 },
  { z: -1.1, depth: 1.2, h: 1.2 },
  { z: -2.3, depth: 1.2, h: 1.8 },
]
const row = (z, y, x0 = G0, nx = 5) => gridLayer({ x0, z0: z, nx, nz: 1, y: y + Y0 })
const layout7 = dropAt(
  bigNon(
    pinned(
      [
        ...row(-2.15, STEPS[2].h),
        ...row(STEPS[1].z, STEPS[1].h),
        ...row(STEPS[0].z, STEPS[0].h),
        ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
        ...row(STEPS[0].z, STEPS[0].h + 0.72, -1.6, 4),
      ],
      [[-G, -2.15, STEPS[2].h], [0, -2.15, STEPS[2].h], [G, -2.15, STEPS[2].h], [-2 * G, -2.15, STEPS[2].h], [-0.5, 1.9, 0], [-0.5, -1.1, STEPS[1].h], [-2 * G, -1.1, STEPS[1].h], [G, 1.9, 0]],
      'astrobear',
      { marscookie: 5, rover: 4, martian: 4, ufo: 3 },
      0,
    ),
    [[-G, 1.9], [G, -1.1]],
  ),
  [[2.14, -1.1], [-1.07, 0.1], [0, 0.1]],
)
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 UFO 격납고 시장: 가운데 칸막이 벽(높이 1.17) 앞뒤로 인형. UFO 7 (작은 고리 인형, 0.85배)
const WALL8 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const layout8 = dropAt(
  [
    ...pinned(
      gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL8.z) < 0.6 && x < WALL8.x + WALL8.len / 2 + 0.3) }),
      [[-2 * G, -2 * G], [2 * G, -2 * G], [0, -2 * G], [-G, -2 * G], [G, -2 * G], [-2 * G, 2 * G], [-G, 2 * G], [0, G], [-2 * G, G]],
      'ufo',
      { marscookie: 4, rover: 3, martian: 3, astrobear: 2 },
      1,
    ),
    ...assign(gridLayer({ x0: -1.6, z0: -1.6, nx: 4, nz: 1, y: L2 }), { marscookie: 2, rover: 1, martian: 1 }),
  ],
  [[-2.14, -1.07], [-1.07, -1.07], [0, -1.07]],
)
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.len, WALL8.h, WALL8.thick] }]

// ---- 9 탐사 비컨 타워: 원통 받침 위 피라미드(7 → 3 → 꼭대기 우주곰) + 둘레 바닥·2층. 화성인 6~
const TOWER = { x: -0.4, z: -0.4, r: 1.4, h: 0.65 }
const tower = assign(
  [{ x: TOWER.x, z: TOWER.z, y: TOWER.h + Y0, yaw: 0 }, ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.92, n: 6, y: TOWER.h + Y0 })],
  { martian: 2, marscookie: 3, rover: 2, ufo: 1 },
)
const towerB = assign(ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.5, n: 3, start: Math.PI / 2, y: TOWER.h + 0.65 + Y0 }), { marscookie: 1, rover: 1, ufo: 1 })
const towerTop = [{ id: 'astrobear', x: TOWER.x, z: TOWER.z, y: TOWER.h + 1.3 + Y0, yaw: MAGPIE_YAW }]
const farTower = (d) => (x, z) => EX(x, z) || Math.hypot(x - TOWER.x, z - TOWER.z) < d
const around = [
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farTower(2.0) }), { martian: 8, marscookie: 3, rover: 2, astrobear: 1, ufo: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farTower(2.3), keep: (i, j) => (i + j) % 2 === 0 }), { martian: 2, marscookie: 1, rover: 1 }),
]
const layout9 = dropAt([...tower, ...towerB, ...towerTop, ...around], [[-0.04, 1.62]], 0.4)
const props9 = [{ kind: 'cylinder', pos: [TOWER.x, TOWER.h / 2, TOWER.z], r: TOWER.r, h: TOWER.h }]

// ---- 10 쌍둥이 탐사 기지 (첫 복수 목표 화성인 3 + UFO 3): 1층 5x5 가득(21). UFO는 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { martian: 7, ufo: 7, rover: 4, marscookie: 3 })

// ---- 11 운석 쿠키 창고 (새 기믹: 작은 목표 + 큰 방해물): 헥스 1층 + 2층. 운석쿠키 8 (0.88배), 로버 큰 방해물(1.2배)
const layout11 = withScale(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }), { marscookie: 9, rover: 5, martian: 3, ufo: 2, astrobear: 1 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 1 }), { marscookie: 3, rover: 2, martian: 1, ufo: 1 }),
  ],
  { rover: 1.2 },
)

// ---- 12 로버 경사 트랙 (9° 경사 + 위층): 경사 위 15칸 + 위층 10. 로버 9 (0.9배)
const slope12 = makeSlope(11)
const layout12 = pinned(slope12.cells, [[-1.9, -2 * G], [-0.8, -2 * G], [-1.9, 0], [-0.8, G], [0.3, -G], [0.3, 2 * G], [-0.8, 0], [-1.9, G]], 'rover', { marscookie: 4, martian: 2, ufo: 1 })

// ---- 13 건조 호수 분화구 (목표 2종류: 운석쿠키 4 + 화성인 3): 가운데 원통 분화구 둘레에 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { marscookie: 8, martian: 6, rover: 2, ufo: 1, astrobear: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { marscookie: 2, martian: 2, rover: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 붉은 돌담 두 줄 (작은 화성인 6, 0.9배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { martian: 6, marscookie: 4, rover: 3, ufo: 2, astrobear: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { martian: 1, marscookie: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { martian: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]
// ---- 15 화성 탐사 축제 2 (특별): 세 층 + 크기 섞기. 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { marscookie: 3, rover: 2, martian: 2, ufo: 3, astrobear: 2 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { marscookie: 2, rover: 1, martian: 1, astrobear: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { martian: 1 }),
  ],
  { ufo: 0.85 },
)

// ---- 16 보급고 담장 (목표 3종류: 운석쿠키 3 + 로버 3 + UFO 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const WALL16 = { x: -0.6, z: -1.1, len: 3.6, thick: 0.2, h: 1.17 }
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL16.x) < 1.2 && z < WALL16.z + WALL16.len / 2 + 0.2) }),
    { marscookie: 4, rover: 4, ufo: 3, martian: 2, astrobear: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { marscookie: 1, rover: 1, ufo: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { rover: 1, martian: 1, marscookie: 1 }),
]
const props16 = [{ kind: 'box', pos: [WALL16.x, WALL16.h / 2, WALL16.z], size: [WALL16.thick, WALL16.h, WALL16.len] }]

// ---- 17 계단식 크레이터 (가로로 오르는 3단): UFO 9 (0.9배)
const STEPS17 = [{ x: 0.1, h: 0.45 }, { x: -1.1, h: 0.9 }, { x: -2.3, h: 1.35 }].map((s) => ({ ...s, depth: 1.2 }))
const col = (x, y, z0 = G0, nz = 5) => gridLayer({ x0: x, z0, nx: 1, nz, y: y + Y0, skip: EX })
const layout17 = dropAt(
  pinned(
    [
      ...STEPS17.flatMap((s) => col(s.x, s.h)),
      ...col(1.9, 0),
      ...col(-1.1, STEPS17[1].h + 0.72, -1.6, 4),
    ],
    [[-2.3, -2 * G, 1.35], [-2.3, -G, 1.35], [-2.3, 0, 1.35], [-2.3, G, 1.35], [-1.1, -2 * G, 0.9], [-1.1, G, 0.9], [0.1, -2 * G, 0.45], [1.9, -G, 0], [1.9, -2 * G, 0], [-1.1, 0, 0.9], [0.1, 0, 0.45], [0.1, -G, 0.45]],
    'ufo',
    { marscookie: 6, rover: 5, martian: 4, astrobear: 3 },
    0,
  ),
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 대형 탐사 시장 (목표 3종류 각 3개: 운석쿠키·화성인·우주곰): 낮은 3단 위 두 겹 + 대형 로버 방해물
const STEPS18 = [{ z: 0.1, depth: 1.2, h: 0.5 }, { z: -1.1, depth: 1.2, h: 1.0 }, { z: -2.3, depth: 1.2, h: 1.5 }]
const layout18 = dropAt(
  bigNon(
    assign(
      [
        ...row(-2.15, STEPS18[2].h),
        ...row(STEPS18[1].z, STEPS18[1].h),
        ...row(STEPS18[0].z, STEPS18[0].h),
        ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
        ...row(STEPS18[1].z, STEPS18[1].h + 0.72, -1.6, 4),
      ],
      { marscookie: 7, martian: 6, astrobear: 5, rover: 3, ufo: 2 },
    ),
    [[0, 1.9], [G, 0.1]],
    1.25,
    'rover',
  ),
  [[1.07, 0.1], [-1.07, 0.1], [0, 0.1]],
)
const props18 = STEPS18.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 19 대형 비컨 타워 (화성인 5 + UFO 4): 큰 원통 받침 + 3겹 피라미드 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(
      [{ x: BIG.x, z: BIG.z, y: BIG.h + Y0, yaw: 0 }, ...ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 })],
      { martian: 3, ufo: 2, marscookie: 1, rover: 1 },
    ),
    ...assign(ringLayer({ cx: BIG.x, cz: BIG.z, r: 0.5, n: 3, start: Math.PI / 2, y: BIG.h + 0.72 + Y0 }), { ufo: 1, martian: 1, marscookie: 1 }),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { martian: 9, ufo: 9, marscookie: 3, rover: 3, astrobear: 1 },
    ),
  ],
  [[-2.14, 1.07]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (화성 대왕 1 + 화성인 3 + 우주곰 2): 대왕판(상대 1.6) + 둘레 대형 운석쿠키(1.5배) 8 + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'marsking', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.6 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'marscookie', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.5 })),
  ...bigNon(
    assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.5 }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.4, n: 8, start: 0.6, y: 0.78 + Y0 }),
      ],
      { martian: 7, astrobear: 5, rover: 3, marscookie: 2 },
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
  ),
]

// ---- 스테이지 목록 ---- (STAGE_RULES.md 3절 난이도 곡선 그대로: avgTries·목표 개수)
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '첫 번째 착륙', en: 'First Landing' }, quest: m('marscookie', 3), avgTries: 4, layout: layout1 },
  { name: { ko: '화성 평원 탐사', en: 'Martian Plains' }, quest: m('marscookie', 3), avgTries: 5, layout: layout2 },
  { name: { ko: '로버 정비소', en: 'Rover Garage' }, quest: m('rover', 4), avgTries: 7, layout: layout3 },
  { name: { ko: '화성인 마을', en: 'Martian Village' }, quest: m('martian', 4), avgTries: 8, layout: layout4 },
  { name: { ko: '화성 탐사 축제', en: 'Mars Landing Festival' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 10, layout: layout5, settle: 600 },
  { name: { ko: '모래언덕 미끄럼', en: 'Sand Dune Slide' }, quest: m('rover', 5), avgTries: 11, layout: layout6, props: slope6.props, hubTop: 5.9, settle: 240 },
  { name: { ko: '운석 구덩이 계단', en: 'Crater Steps' }, quest: m('astrobear', 5), avgTries: 12, layout: layout7, props: props7, hubTop: 5.8, settle: 600 },
  { name: { ko: '비행접시 격납고 시장', en: 'Saucer Hangar Market' }, quest: m('ufo', 6), avgTries: 14, layout: layout8, props: props8, hubTop: 5.0, settle: 240 },
  { name: { ko: '탐사 비컨 타워', en: 'Mars Beacon Tower' }, quest: m('martian', 6), avgTries: 15, layout: layout9, props: props9, hubTop: 6.0, settle: 400 },
  { name: { ko: '쌍둥이 탐사 기지', en: 'Twin Outposts' }, goals: [{ product: 'martian', count: 3 }, { product: 'ufo', count: 3 }], avgTries: 17, productScale: { ufo: 0.9 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '운석 쿠키 창고', en: 'Meteor Cookie Cache' }, quest: m('marscookie', 6), avgTries: 17, productScale: { marscookie: 1 }, layout: layout11, hubTop: 5.2, settle: 240 },
  { name: { ko: '로버 경사 트랙', en: 'Rover Ramp Trail' }, quest: m('rover', 7), avgTries: 19, productScale: { rover: 0.9 }, layout: layout12, props: slope12.props, hubTop: 6.1, settle: 400 },
  { name: { ko: '건조 호수 분화구', en: 'Dry Lake Crater' }, goals: [{ product: 'marscookie', count: 4 }, { product: 'martian', count: 3 }], avgTries: 21, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '붉은 돌담 두 줄', en: 'Red Stone Wall Rows' }, quest: m('martian', 7), avgTries: 23, productScale: { martian: 1 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '화성 탐사 축제 2', en: 'Mars Landing Festival II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 24, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '보급고 담장', en: 'Supply Depot Wall' }, goals: [{ product: 'marscookie', count: 3 }, { product: 'rover', count: 3 }, { product: 'ufo', count: 2 }], avgTries: 26, layout: layout16, props: props16, hubTop: 5.2, settle: 600 },
  { name: { ko: '계단식 크레이터', en: 'Terraced Craters' }, quest: m('ufo', 8), avgTries: 28, layout: layout17, props: props17, hubTop: 5.6, settle: 240 },
  { name: { ko: '대형 탐사 시장', en: 'Grand Expedition Market' }, goals: [{ product: 'marscookie', count: 3 }, { product: 'martian', count: 3 }, { product: 'astrobear', count: 3 }], avgTries: 30, layout: layout18, props: props18, hubTop: 5.8, settle: 300 },
  { name: { ko: '대형 비컨 타워', en: 'Grand Beacon Tower' }, goals: [{ product: 'martian', count: 5 }, { product: 'ufo', count: 4 }], avgTries: 33, layout: layout19, props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 화성 대왕', en: 'Boss: Mars King' }, boss: true, goals: [{ product: 'marsking', count: 1 }, { product: 'martian', count: 3 }, { product: 'astrobear', count: 2 }], avgTries: 55, gripScale: 1.2, layout: bossPile(layout20, 'marsking', 1.2, ['marscookie', 'rover', 'ufo'], { n: 3, r: 0.6 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_SPACE_MARS = finishStages('spmars', D, { gripScale: [1.3, 0.85] })
