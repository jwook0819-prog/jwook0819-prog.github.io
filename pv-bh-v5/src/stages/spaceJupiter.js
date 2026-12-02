// 목성(jupiter) 우주 히든 스테이지 20개 (STAGE_RULES.md 형식). korea.js 의 검증된 20스테이지 기하(layout1~20)를 뼈대로 그대로 재사용하고,
// 상품 id·이름·목표 개수만 목성 로스터(6종)로 교체했다. 배치 자체는 바꾸지 않았으므로 물리 안전성(벽 여유·출구 금지구역·접근 가능성)은
// korea.js 와 동일하게 보장된다. 무작위 없음(같은 데이터 = 같은 결과).
// 난이도 곡선은 STAGE_RULES.md 3절 표를 그대로 따른다(목표 개수·avgTries). fx(폭풍 소용돌이)·gravity·theme 는 이 파일에 넣지 않는다(통합은 추후).
//
// 목성 로스터 (6종: 5개 일반 + 보스 1개) — korea.js 역할 대응
//   jupiterbelt  (grade1, top0.64) — 흔한 필러   (korea: mongle)
//   iovolcano    (grade2, top0.5)  — 흔한 필러2  (korea: songpyeon)
//   stormrider   (grade2, top0.6)  — 중간 역할   (korea: rabbit)
//   europajelly  (grade3, top0.78) — 작은/중간   (korea: bokju)
//   astrobear    (미국 나라 인형, 전 행성 공통)   — 포인트 역할 (korea: magpie)
//   jupiterking  (보스, grade4, top1.5)           — 보스 역할   (korea: tiger)
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, withScale, makeSlope } from './layout.js?v=24'
import { finishStages } from './finish.js?v=24'

const Y0 = 0.03 // 바닥층 인형 원점 높이
const EXZ = 0.6 // 출구 칸막이 둘레: 이 값 이상인 칸(x, z 모두)은 비운다
const EX = exitZone(EXZ)
const L2 = 0.72 + Y0 // 2층 높이
const G = 1.07 // 기본 격자 간격
const G0 = -2 * G // 5칸 격자 시작 (-2.14)

// 방해물 대형화: 목표가 될 수 있는 종류는 건드리지 않고 jupiterbelt·iovolcano 만 키운다 (korea.js bigNon 과 동일 로직, id 교체)
const bigNon = (layout, spots, scale = 1.15, id = 'jupiterbelt') => {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (c.id === 'jupiterbelt' || c.id === 'iovolcano') && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}
// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 1 첫 벨트 채집 (쉬움, korea 1): 1.25 간격 4x4, 출구 쪽 비움 = 12. 벨트조각 6 (모서리·바깥쪽 위주)
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625], [-1.875, -0.625]],
  'jupiterbelt',
  { stormrider: 3, astrobear: 3 },
)

// ---- 2 목성 벨트 밭 (korea 2): 5x5 1층 (21). 벨트조각 7 가 근·중·원에 분산
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [0, 2 * G]],
  'jupiterbelt',
  { iovolcano: 8, stormrider: 6 },
  2,
)

// ---- 3 이오 화산 지대 (korea 3): 헥스 밀집 1층. 화산쿠션 7, 해파리 첫 등장
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[G / 2, -2 * G], [-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [-2 * G, 2 * G], [0, 0], [G, -G], [G, G / 2]],
  'iovolcano',
  { jupiterbelt: 5, stormrider: 3, europajelly: 2, astrobear: 2 },
  1,
)

// ---- 4 폭풍 비행단 기지 (korea 4): 1층 15(앞줄 비움) + 2층 체크무늬 7. 비행정 6 (1층 4 + 2층 2)
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0], [G, -2 * G, 0], [2 * G, -2 * G, 0], [-2 * G, 0, 0]], 'stormrider', { jupiterbelt: 4, iovolcano: 3, europajelly: 2, astrobear: 2 }, 1),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6], [0.5, -1.6], [-0.5, 0.5]], 'stormrider', { jupiterbelt: 2, iovolcano: 2, astrobear: 1 }, 1),
]

// ---- 5 목성 축제 (특별, korea 5): 1.25 간격 1층 12 + 2층 체크무늬 4 = 16, 아무 인형이나 5개
const layout5 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { jupiterbelt: 3, iovolcano: 1, stormrider: 2, europajelly: 1, astrobear: 2 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { jupiterbelt: 1, iovolcano: 1, stormrider: 1, astrobear: 1 }),
]

// ---- 6 화산 비탈 (korea 6, 새 기믹 시작): 12° 경사판(makeSlope). 경사 위 15칸, 화산쿠션 7 (경사 끝 바깥 바닥엔 인형 없음)
const slope6 = makeSlope(12, { endTopY: 0.4 })
const layout6 = pinned(slope6.cells, [[0.3, -2 * G], [-0.8, G], [0.3, 2 * G], [-1.9, G], [-0.8, -G], [-1.9, -2 * G], [-0.8, 0], [-1.9, 0]], 'iovolcano', { stormrider: 3, jupiterbelt: 2, europajelly: 1, astrobear: 1 })

// ---- 7 우주비행사 전망대 계단 (korea 7): 3단 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 우주비행사곰 6, 대형 벨트조각 방해물 2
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
      { jupiterbelt: 5, iovolcano: 4, stormrider: 4, europajelly: 3 },
      0,
    ),
    [[-G, 1.9], [G, -1.1]],
  ),
  [[2.14, -1.1], [-1.07, 0.1], [0, 0.1]],
)
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 유로파 해파리 시장 (korea 8): 가운데 칸막이 벽(높이 1.17) 앞뒤로 인형. 해파리 7 (작은 고리 인형, 0.85배)
const WALL8 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const layout8 = dropAt(
  [
    ...pinned(
      gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL8.z) < 0.6 && x < WALL8.x + WALL8.len / 2 + 0.3) }),
      [[-2 * G, -2 * G], [2 * G, -2 * G], [0, -2 * G], [-G, -2 * G], [G, -2 * G], [-2 * G, 2 * G], [-G, 2 * G], [0, G], [-2 * G, G]],
      'europajelly',
      { jupiterbelt: 4, iovolcano: 3, stormrider: 3, astrobear: 2 },
      1,
    ),
    ...assign(gridLayer({ x0: -1.6, z0: -1.6, nx: 4, nz: 1, y: L2 }), { jupiterbelt: 2, iovolcano: 1, stormrider: 1 }),
  ],
  [[-2.14, -1.07], [-1.07, -1.07], [0, -1.07]],
)
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.len, WALL8.h, WALL8.thick] }]

// ---- 9 폭풍 감시탑 (korea 9): 원통 받침 위 피라미드(7 → 3 → 꼭대기 우주비행사곰) + 둘레 바닥·2층. 비행정 6~
const TOWER = { x: -0.4, z: -0.4, r: 1.4, h: 0.65 }
const tower = assign(
  [{ x: TOWER.x, z: TOWER.z, y: TOWER.h + Y0, yaw: 0 }, ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.92, n: 6, y: TOWER.h + Y0 })],
  { stormrider: 2, jupiterbelt: 3, iovolcano: 2, europajelly: 1 },
)
const towerB = assign(ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.5, n: 3, start: Math.PI / 2, y: TOWER.h + 0.65 + Y0 }), { jupiterbelt: 1, iovolcano: 1, europajelly: 1 })
const towerTop = [{ id: 'astrobear', x: TOWER.x, z: TOWER.z, y: TOWER.h + 1.3 + Y0, yaw: 0 }]
const farTower = (d) => (x, z) => EX(x, z) || Math.hypot(x - TOWER.x, z - TOWER.z) < d
const around = [
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farTower(2.0) }), { stormrider: 8, jupiterbelt: 3, iovolcano: 2, astrobear: 1, europajelly: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farTower(2.3), keep: (i, j) => (i + j) % 2 === 0 }), { stormrider: 2, jupiterbelt: 1, iovolcano: 1 }),
]
const layout9 = dropAt([...tower, ...towerB, ...towerTop, ...around], [[-0.04, 1.62]], 0.4)
const props9 = [{ kind: 'cylinder', pos: [TOWER.x, TOWER.h / 2, TOWER.z], r: TOWER.r, h: TOWER.h }]

// ---- 10 쌍둥이 폭풍 기지 (첫 복수 목표, korea 10): 1층 5x5 가득(21). 해파리는 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { stormrider: 7, europajelly: 7, iovolcano: 4, jupiterbelt: 3 })

// ---- 11 벨트 소용돌이 마당 (새 기믹: 작은 목표 + 큰 방해물, korea 11): 헥스 1층 + 2층. 벨트조각 8 (0.88배), 화산 큰 방해물(1.2배)
const layout11 = withScale(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }), { jupiterbelt: 9, iovolcano: 5, stormrider: 3, europajelly: 2, astrobear: 1 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 1 }), { jupiterbelt: 3, iovolcano: 2, stormrider: 1, europajelly: 1 }),
  ],
  { iovolcano: 1.2 },
)

// ---- 12 화산 용암 바닥 (9° 경사 + 위층, korea 12): 경사 위 15칸 + 위층 10. 화산쿠션 9 (0.9배)
const slope12 = makeSlope(11)
const layout12 = pinned(slope12.cells, [[-1.9, -2 * G], [-0.8, -2 * G], [-1.9, 0], [-0.8, G], [0.3, -G], [0.3, 2 * G], [-0.8, 0], [-1.9, G]], 'iovolcano', { jupiterbelt: 4, stormrider: 2, europajelly: 1 })

// ---- 13 용암 호수가 (목표 2종류: 벨트조각 4 + 비행정 3, korea 13): 가운데 원통 연못 둘레에 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { jupiterbelt: 8, stormrider: 6, iovolcano: 2, europajelly: 1, astrobear: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { jupiterbelt: 2, stormrider: 2, iovolcano: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 폭풍벽 두 줄 (작은 비행정 7, 0.9배, korea 14): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { stormrider: 6, jupiterbelt: 4, iovolcano: 3, europajelly: 2, astrobear: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { stormrider: 1, jupiterbelt: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { stormrider: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]

// ---- 15 목성 축제 2 (특별, korea 15): 세 층 + 크기 섞기. 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { jupiterbelt: 3, iovolcano: 2, stormrider: 2, europajelly: 3, astrobear: 2 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { jupiterbelt: 2, iovolcano: 1, stormrider: 1, astrobear: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { stormrider: 1 }),
  ],
  { europajelly: 0.85 },
)

// ---- 16 가스 저장고 벽 (목표 3종류: 벨트조각 3 + 화산쿠션 3 + 해파리 2, korea 16): 세로 담장(x=-0.6)이 뒤쪽을 가름
const WALL16 = { x: -0.6, z: -1.1, len: 3.6, thick: 0.2, h: 1.17 }
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL16.x) < 1.2 && z < WALL16.z + WALL16.len / 2 + 0.2) }),
    { jupiterbelt: 4, iovolcano: 4, europajelly: 3, stormrider: 2, astrobear: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { jupiterbelt: 1, iovolcano: 1, europajelly: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { iovolcano: 1, stormrider: 1, jupiterbelt: 1 }),
]
const props16 = [{ kind: 'box', pos: [WALL16.x, WALL16.h / 2, WALL16.z], size: [WALL16.thick, WALL16.h, WALL16.len] }]

// ---- 17 해파리 계단밭 (가로로 오르는 3단, korea 17): 해파리 8 (0.9배)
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
    'europajelly',
    { jupiterbelt: 6, iovolcano: 5, stormrider: 4, astrobear: 3 },
    0,
  ),
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 대폭풍 시장 (목표 3종류 각 3개: 벨트조각·비행정·우주비행사곰, korea 18): 낮은 3단 위 두 겹 + 대형 화산 방해물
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
      { jupiterbelt: 7, stormrider: 6, astrobear: 5, iovolcano: 3, europajelly: 2 },
    ),
    [[0, 1.9], [G, 0.1]],
    1.25,
    'iovolcano',
  ),
  [[1.07, 0.1], [-1.07, 0.1], [0, 0.1]],
)
const props18 = STEPS18.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 19 대형 감시탑 (비행정 5 + 해파리 4, korea 19): 큰 원통 받침 + 3겹 피라미드 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(
      [{ x: BIG.x, z: BIG.z, y: BIG.h + Y0, yaw: 0 }, ...ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 })],
      { stormrider: 3, europajelly: 2, jupiterbelt: 1, iovolcano: 1 },
    ),
    ...assign(ringLayer({ cx: BIG.x, cz: BIG.z, r: 0.5, n: 3, start: Math.PI / 2, y: BIG.h + 0.72 + Y0 }), { europajelly: 1, stormrider: 1, jupiterbelt: 1 }),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { stormrider: 9, europajelly: 9, jupiterbelt: 3, iovolcano: 3, astrobear: 1 },
    ),
  ],
  [[-2.14, 1.07]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (목성의 폭풍 대왕 1 + 비행정 3 + 우주비행사곰 2, korea 20): 대왕판(상대 1.6) + 둘레 대형 벨트조각(1.5배) 8 + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'jupiterking', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.6 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'jupiterbelt', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.5 })),
  ...bigNon(
    assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.5 }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.4, n: 8, start: 0.6, y: 0.78 + Y0 }),
      ],
      { stormrider: 7, astrobear: 5, iovolcano: 3, jupiterbelt: 2 },
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
  ),
]

// ---- 스테이지 목록 (STAGE_RULES.md 3절 곡선 그대로: 목표 개수·avgTries) ----
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '첫 벨트 채집', en: 'First Belt Grab' }, quest: m('jupiterbelt', 3), avgTries: 4, layout: layout1 },
  { name: { ko: '목성 벨트 밭', en: 'Jupiter Belt Field' }, quest: m('jupiterbelt', 3), avgTries: 5, layout: layout2 },
  { name: { ko: '이오 화산 지대', en: 'Io Volcano Field' }, quest: m('iovolcano', 4), avgTries: 7, layout: layout3 },
  { name: { ko: '폭풍 비행단 기지', en: 'Storm Rider Base' }, quest: m('stormrider', 4), avgTries: 8, layout: layout4 },
  { name: { ko: '목성 축제', en: 'Jupiter Festival' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 10, layout: layout5, settle: 600 },
  { name: { ko: '화산 비탈', en: 'Volcanic Slope' }, quest: m('iovolcano', 5), avgTries: 11, layout: layout6, props: slope6.props, hubTop: 5.9, settle: 240 },
  { name: { ko: '우주비행사 전망대 계단', en: 'Astrobear Observation Stairs' }, quest: m('astrobear', 5), avgTries: 12, layout: layout7, props: props7, hubTop: 5.8, settle: 600 },
  { name: { ko: '유로파 해파리 시장', en: 'Europa Jelly Market' }, quest: m('europajelly', 6), avgTries: 14, layout: layout8, props: props8, hubTop: 5.0, settle: 240 },
  { name: { ko: '폭풍 감시탑', en: 'Storm Watch Tower' }, quest: m('stormrider', 6), avgTries: 15, layout: layout9, props: props9, hubTop: 6.0, settle: 400 },
  { name: { ko: '쌍둥이 폭풍 기지', en: 'Twin Storm Outposts' }, goals: [{ product: 'stormrider', count: 3 }, { product: 'europajelly', count: 3 }], avgTries: 17, productScale: { europajelly: 0.9 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '벨트 소용돌이 마당', en: 'Belt Swirl Yard' }, quest: m('jupiterbelt', 6), avgTries: 17, productScale: { jupiterbelt: 1 }, layout: layout11, hubTop: 5.2, settle: 240 },
  { name: { ko: '화산 용암 바닥', en: 'Volcanic Lava Floor' }, quest: m('iovolcano', 7), avgTries: 19, productScale: { iovolcano: 0.9 }, layout: layout12, props: slope12.props, hubTop: 6.1, settle: 400 },
  { name: { ko: '용암 호수가', en: 'Lava Lakeside' }, goals: [{ product: 'jupiterbelt', count: 4 }, { product: 'stormrider', count: 3 }], avgTries: 21, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '폭풍벽 두 줄', en: 'Storm Wall Rows' }, quest: m('stormrider', 7), avgTries: 23, productScale: { stormrider: 1 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '목성 축제 2', en: 'Jupiter Festival II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 24, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '가스 저장고 벽', en: 'Gas Vault Wall' }, goals: [{ product: 'jupiterbelt', count: 3 }, { product: 'iovolcano', count: 3 }, { product: 'europajelly', count: 2 }], avgTries: 26, layout: layout16, props: props16, hubTop: 5.2, settle: 600 },
  { name: { ko: '해파리 계단밭', en: 'Jelly Terraces' }, quest: m('europajelly', 8), avgTries: 28, layout: layout17, props: props17, hubTop: 5.6, settle: 240 },
  { name: { ko: '대폭풍 시장', en: 'Great Storm Market' }, goals: [{ product: 'jupiterbelt', count: 3 }, { product: 'stormrider', count: 3 }, { product: 'astrobear', count: 3 }], avgTries: 30, layout: layout18, props: props18, hubTop: 5.8, settle: 300 },
  { name: { ko: '대형 감시탑', en: 'Grand Watch Tower' }, goals: [{ product: 'stormrider', count: 5 }, { product: 'europajelly', count: 4 }], avgTries: 33, layout: layout19, props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 목성의 폭풍 대왕', en: 'Boss: Jupiter Storm King' }, boss: true, goals: [{ product: 'jupiterking', count: 1 }, { product: 'stormrider', count: 3 }, { product: 'astrobear', count: 2 }], avgTries: 55, gripScale: 1.2, layout: bossPile(layout20, 'jupiterking', 1.5, ['jupiterbelt', 'iovolcano', 'europajelly'], { n: 3, r: 0.6 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_SPACE_JUPITER = finishStages('spjup', D, { gripScale: [1.3, 0.85] })
