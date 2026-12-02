// 프랑스 20스테이지 데이터 (STAGE_RULES.md 형식). 1~10 은 기존 배치를 다듬고(목표 개수↑), 11~20 은 새로 만들었다. 20번이 보스(대왕 마카롱 탑).
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 난이도 = 목표 개수·종류(goals)·배치·인형 크기(scale)·gripScale.
// 프랑스 특징: 진열 선반·서랍 계단·칸막이 담장·피라미드 탑(층층 쌓임). 목표는 마카롱·크루아상·불독·바게트 위주, 키 큰 수탉은 방해 인형(7·9번 목표 제외).
// 쉬운 스테이지(구조물 없음·16개 이하·간격 1.2 이상·크기 변형 없음)는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, bigAt, exitZone, withScale, makeSlope } from './layout.js?v=20'
import { finishStages } from './finish.js?v=20'

export const FRANCE_NAME = { ko: '프랑스', en: 'France' }

const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G

// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 1 첫 마카롱 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 마카롱 4 + 크루아상 5 + 바게트 3
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875]],
  'macaron',
  { croissant: 5, baguette: 3 },
)

// ---- 2 빵집 앞줄: 5x5 = 21. 크루아상 5 가 근·중·원에 분산 (납작해서 미끄러움)
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [-2 * G, 0]],
  'croissant',
  { macaron: 8, baguette: 4 },
  2,
)

// ---- 3 바게트 바구니: 헥스 밀집 1층, 바게트 5 (쓰러지기 쉬움)
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[G / 2, -2 * G], [-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [-2 * G, 2 * G], [0, -G]],
  'baguette',
  { macaron: 6, croissant: 4, bulldog: 3 },
  3,
)

// ---- 4 마카롱 산책: 1층 15(앞줄 비움) + 2층 체크무늬 7, 마카롱 5 = 1층 3 + 2층 2
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[G, -G, 0], [0, 0, 0], [-G, 0, 0], [2 * G, -2 * G, 0]], 'macaron', { bulldog: 4, croissant: 5, baguette: 2, rooster: 2 }, 3),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-0.5, -0.5], [0.5, -1.6]], 'macaron', { bulldog: 2, croissant: 2, baguette: 1 }, 1),
]

// ---- 5 파티스리 대잔치(특별): 1층 12 + 2층 체크무늬 4 = 16 — 아무 인형 6개
const layout5 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { macaron: 3, croissant: 2, baguette: 1, bulldog: 2, rooster: 1 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { macaron: 1, croissant: 1, bulldog: 1, rooster: 1 }),
]

// ---- 6 2단 진열 선반: 뒤쪽 왼쪽에 높이 1.0 선반(고정 상자) 위에 바게트 3 포함 6개, 앞 바닥과 오른쪽 바닥 12 = 18. 바게트 4 = 선반 3 + 바닥 1
const SHELF = { x: -1.15, z: -1.45, w: 3.3, d: 2.5, h: 1.0 }
const shelfCells = gridLayer({ x0: -2.14, z0: -2.14, nx: 3, nz: 2, y: SHELF.h + Y0 })
const layout6 = [
  ...pinned(shelfCells, [[-2.14, -2.14], [-1.07, -2.14], [0, -1.07]], 'baguette', { macaron: 2, croissant: 1 }),
  ...pinned(gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }), [[-G, 1.0], [-2.14, 2.07], [0, 1.0]], 'baguette', { macaron: 3, croissant: 2, bulldog: 1 }),
  ...assign(gridLayer({ x0: 2.0, z0: -2.14, nx: 1, nz: 3, y: Y0 }), { macaron: 1, croissant: 1, bulldog: 1 }),
]
const props6 = [{ kind: 'box', pos: [SHELF.x, SHELF.h / 2, SHELF.z], size: [SHELF.w, SHELF.h, SHELF.d] }]

// ---- 7 서랍 계단: 3단(뒤로 오를수록 높음) 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 수탉 4 = 3단 위 3 + 바닥 1 (3개 모으기), 대형 불독 방해물 2
const STEPS = [
  { z: 0.1, depth: 1.2, h: 0.6 },
  { z: -1.1, depth: 1.2, h: 1.2 },
  { z: -2.3, depth: 1.2, h: 1.8 },
]
const row = (z, y, x0 = G0, nx = 5) => gridLayer({ x0, z0: z, nx, nz: 1, y: y + Y0 })
const layout7 = bigAt(
  dropAt(pinned(
    [
      ...row(-2.15, STEPS[2].h),
      ...row(STEPS[1].z, STEPS[1].h),
      ...row(STEPS[0].z, STEPS[0].h),
      ...gridLayer({ x0: G0, z0: 1.9, nx: 5, nz: 1, y: Y0, skip: EX }),
      ...row(STEPS[0].z, STEPS[0].h + 0.72, -1.6, 4),
    ],
    [[-G, -2.15, STEPS[2].h], [0, -2.15, STEPS[2].h], [G, -2.15, STEPS[2].h], [-0.5, 1.9, 0], [G, 1.9, 0]],
    'rooster',
    { macaron: 6, croissant: 4, bulldog: 5, baguette: 3 },
  ), [[-2.14, -1.1], [-1.07, -1.1], [0, -1.1], [-2.14, 0.1], [-1.07, 0.1], [2.14, 0.1], [2.14, -1.1], [1.07, 0.1]]),
  [[-G, 1.9], [G, -1.1]],
  1.15,
  'bulldog',
)
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 바게트 담장: 가운데 칸막이 벽(높이 1.17) 앞뒤로 인형, 바게트 5 = 벽 뒤 3 + 앞 2 (벽 뒤에서 끌어내야 한다)
const WALL8 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const floor8 = dropAt(pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL8.z) < 0.6 && x < WALL8.x + WALL8.len / 2 + 0.3) }),
  [[-2 * G, -2 * G], [2 * G, -2 * G], [0, -2 * G], [-2 * G, 2 * G], [0, 2 * G]],
  'baguette',
  { macaron: 4, croissant: 3, bulldog: 4, rooster: 3 },
  1,
), [[-2.14, -1.07], [-1.07, -1.07], [0, -1.07]])
// 2층 4개는 아래 바닥 인형 4개(틈 대각 거리 0.76)가 모두 받치는 자리에만 놓는다 (통통해진 바게트 둘레에서 받침이 빠지면 굴러 떨어짐)
const upper8 = gridLayer({ x0: -1.6, z0: -1.6, nx: 4, nz: 1, y: L2 }).filter((c) => floor8.filter((f) => Math.hypot(f.x - c.x, f.z - c.z) < 0.8).length >= 4)
const layout8 = [...floor8, ...assign(upper8, { macaron: 2, croissant: 1, bulldog: 1 })]
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.len, WALL8.h, WALL8.thick] }]

// ---- 9 불독 탑: 원통 받침 위 마카롱 3 포함 5개 + 꼭대기 수탉(방해) + 받침 둘레 바깥 고리. 불독 4개 모으기
const TOWER = { x: -0.4, z: -0.4, r: 1.4, h: 0.65 }
const tower = pinned(
  ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.95, n: 5, y: TOWER.h + Y0 }),
  [[TOWER.x + 0.95, TOWER.z], [TOWER.x - 0.77, TOWER.z - 0.56], [TOWER.x - 0.77, TOWER.z + 0.56]],
  'bulldog',
  { croissant: 1, macaron: 1 },
)
const towerTop = [{ id: 'rooster', x: TOWER.x, z: TOWER.z, y: TOWER.h + 0.65 + Y0, yaw: 0 }]
const around = pinned(
  [
    ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 2.6, n: 13, start: 0.2, y: Y0, skip: EX }),
    ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 2.05, n: 5, start: Math.PI / 11, y: L2, skip: EX }),
  ],
  [[-1.5, -2.0, 0], [1.57, 0.18, L2], [0.76, -2.09, L2]],
  'bulldog',
  { croissant: 4, macaron: 4, baguette: 2, rooster: 2 },
  2,
)
const layout9 = dropAt([...tower, ...towerTop, ...around], [[-1.42, 1.38], [1.17, -1.72], [1.65, -0.4], [2.15, 0.12]], 0.4)
const props9 = [{ kind: 'cylinder', pos: [TOWER.x, TOWER.h / 2, TOWER.z], r: TOWER.r, h: TOWER.h }]

// ---- 10 쌍둥이 진열대 (첫 복수 목표 마카롱 3 + 불독 3): 1층 5x5 가득(21). 불독은 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { macaron: 7, bulldog: 7, croissant: 4, baguette: 3 })

// ---- 11 마카롱 비탈 (10° 경사): 경사 위 15칸. 마카롱 9 중 5개
const slope11 = makeSlope(10)
const layout11 = pinned(slope11.cells, [[-1.9, -2 * G], [-0.8, -2 * G], [-1.9, 0], [-0.8, G], [0.3, -G], [0.3, 2 * G], [-0.8, 0], [-1.9, G], [-1.9, 2 * G]], 'macaron', { croissant: 2, bulldog: 2, baguette: 2 })

// ---- 12 세로 진열 담장 (마카롱 5): 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다
const WALL12 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07], [-1.07, 1.07]],
    'macaron',
    { croissant: 4, bulldog: 4, baguette: 2 },
    3,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { croissant: 1, macaron: 1, bulldog: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { croissant: 1, macaron: 1, bulldog: 1 }),
]
const props12 = [{ kind: 'box', pos: [WALL12.x, WALL12.h / 2, WALL12.z], size: [WALL12.thick, WALL12.h, WALL12.len] }]

// ---- 13 분수 정원 (목표 2종류: 마카롱 4 + 크루아상 3): 가운데 원통 분수 둘레 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { macaron: 7, croissant: 6, bulldog: 4, rooster: 1, baguette: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { macaron: 2, croissant: 2, bulldog: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 바게트 담장 2 (불독 6, 0.85배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { bulldog: 8, macaron: 3, croissant: 3, baguette: 2, rooster: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { bulldog: 1, macaron: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { bulldog: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]

// ---- 15 파티스리 대잔치 2 (특별): 세 층 + 크기 섞기. 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { macaron: 5, croissant: 2, baguette: 1, bulldog: 4, rooster: 1 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { macaron: 2, croissant: 1, bulldog: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { macaron: 1 }),
  ],
  { bulldog: 0.85 },
)

// ---- 16 진열장 미로 (목표 3종류: 마카롱 3 + 불독 3 + 바게트 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL12.x) < 1.2 && z < WALL12.z + WALL12.len / 2 + 0.2) }),
    { macaron: 6, bulldog: 6, baguette: 4, croissant: 3, rooster: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { macaron: 1, bulldog: 1, baguette: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { bulldog: 1, baguette: 1, macaron: 1 }),
]

// ---- 17 계단 진열 (가로로 오르는 3단): 바게트 6
const STEPS17 = [{ x: 0.1, h: 0.45 }, { x: -1.1, h: 0.9 }, { x: -2.3, h: 1.35 }].map((s) => ({ ...s, depth: 1.2 }))
const col = (x, y, z0 = G0, nz = 5) => gridLayer({ x0: x, z0, nx: 1, nz, y: y + Y0, skip: EX })
// 납작한 마카롱·크루아상은 계단 위에서 발이 닿지 못하므로 계단 칸에는 키 있는 인형만, 바닥 줄에만 납작한 인형을 둔다
const layout17 = dropAt(
  [
    ...pinned(
      [...STEPS17.flatMap((s) => col(s.x, s.h)), ...col(-1.1, STEPS17[1].h + 0.72, -1.6, 4)],
      [[-2.3, -2 * G, 1.35], [-2.3, -G, 1.35], [-2.3, 0, 1.35], [-2.3, G, 1.35], [-1.1, -2 * G, 0.9], [-1.1, G, 0.9], [0.1, -2 * G, 0.45]],
      'baguette',
      { bulldog: 5, rooster: 2 },
      0,
    ),
    ...pinned(col(1.9, 0), [[1.9, -G, 0], [1.9, -2 * G, 0]], 'baguette', { macaron: 2, croissant: 1 }),
  ],
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 큰 진열 계단 (목표 3종류: 마카롱 3 + 불독 3 + 크루아상 3): 낮은 3단 위 두 겹 + 대형 수탉 방해물
// (넓은 진열대 한 단 + 위 2층 + 앞 바닥. 납작한 인형도 닿는 넓은 판 형태)
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = bigAt(
  assign(
    [
      ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
      ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
      ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
    ],
    { macaron: 6, bulldog: 6, croissant: 7, baguette: 1 },
  ),
  [[-1.07, 1.0], [-2.14, 2.07]],
  1.1,
  'rooster',
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]

// ---- 19 큰 마카롱 탑 (마카롱 4 + 불독 3): 큰 원통 받침 + 피라미드 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 }), { macaron: 3, bulldog: 3, baguette: 1 }),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { macaron: 9, bulldog: 8, croissant: 3, baguette: 1, rooster: 1 },
    ),
  ],
  [[-2.14, -2.14], [1.07, -2.14], [-2.14, 1.07]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (대왕 마카롱 탑 1 + 불독 2 + 바게트 2): 대왕판(상대 1.7) + 둘레 대형 수탉(1.3배) 8 + 바깥 고리·2층 고리
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'macatower', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.6 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'rooster', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.3 })),
  ...bigAt(
    pinned(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.25, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: Math.PI / 8, y: 0.78 + Y0 }),
      ],
      [[-1.9, -1.7, Y0], [-1.9, 0.5, Y0], [-0.5, 1.55, Y0], [1.7, -1.6, Y0], [1.7, -0.2, Y0]],
      'bulldog',
      { baguette: 9, croissant: 1, macaron: 1, rooster: 1 },
      3,
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    1.15,
    'rooster',
  ),
]

// ---- 스테이지 목록 ----
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '첫 마카롱', en: 'First Macaron' }, quest: m('macaron', 3), avgTries: 4, layout: layout1 },
  { name: { ko: '빵집 앞줄', en: 'Bakery Front Row' }, quest: m('croissant', 4), avgTries: 8, layout: layout2 },
  { name: { ko: '바게트 바구니', en: 'Baguette Basket' }, quest: m('baguette', 4), avgTries: 5, layout: layout3 },
  { name: { ko: '마카롱 산책', en: 'Macaron Stroll' }, quest: m('macaron', 4), avgTries: 13, layout: layout4, settle: 600 },
  { name: { ko: '파티스리 대잔치', en: 'Patisserie Party' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 13, layout: layout5, settle: 240 },
  { name: { ko: '2단 진열 선반', en: 'Two-Tier Shelf' }, quest: m('baguette', 5), avgTries: 6, layout: layout6, props: props6, hubTop: 5.4, settle: 240 },
  { name: { ko: '서랍 계단', en: 'Drawer Stairs' }, quest: m('rooster', 3), avgTries: 7, layout: layout7, props: props7, hubTop: 5.8, settle: 240 },
  { name: { ko: '바게트 담장', en: 'Baguette Fence' }, quest: m('baguette', 4), avgTries: 24, productScale: { baguette: 0.95 }, layout: layout8, props: props8, hubTop: 5.0, settle: 240 },
  { name: { ko: '불독 탑', en: 'Bulldog Tower' }, quest: m('bulldog', 4), avgTries: 19, productScale: { bulldog: 0.95 }, layout: layout9, props: props9, hubTop: 5.6, settle: 600 },
  { name: { ko: '쌍둥이 진열대', en: 'Twin Displays' }, goals: [{ product: 'macaron', count: 3 }, { product: 'bulldog', count: 3 }], avgTries: 14, productScale: { bulldog: 1 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '마카롱 비탈', en: 'Macaron Slope' }, quest: m('macaron', 5), avgTries: 19, layout: layout11, props: slope11.props, hubTop: 6.0, settle: 400 },
  { name: { ko: '세로 진열 담장', en: 'Tall Display Wall' }, quest: m('macaron', 5), avgTries: 35, layout: layout12, props: props12, hubTop: 5.2, settle: 240 },
  { name: { ko: '분수 정원', en: 'Fountain Garden' }, goals: [{ product: 'macaron', count: 4 }, { product: 'croissant', count: 3 }], avgTries: 33, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '바게트 담장 2', en: 'Baguette Fence II' }, quest: m('bulldog', 6), avgTries: 19, productScale: { bulldog: 0.95 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '파티스리 대잔치 2', en: 'Patisserie Party II' }, special: true, quest: { type: 'count', count: 8 }, avgTries: 25, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '진열장 미로', en: 'Display Maze' }, goals: [{ product: 'macaron', count: 3 }, { product: 'bulldog', count: 3 }, { product: 'baguette', count: 2 }], avgTries: 19, layout: layout16, props: props12, hubTop: 5.2, settle: 240 },
  { name: { ko: '계단 진열', en: 'Stepped Display' }, quest: m('baguette', 6), avgTries: 28, layout: layout17, props: props17, hubTop: 5.6, settle: 600 },
  { name: { ko: '큰 진열 계단', en: 'Grand Display Stairs' }, goals: [{ product: 'macaron', count: 3 }, { product: 'bulldog', count: 3 }, { product: 'croissant', count: 3 }], avgTries: 21, layout: layout18, props: props18, hubTop: 5.8, settle: 240 },
  { name: { ko: '큰 마카롱 탑', en: 'Grand Macaron Tower' }, goals: [{ product: 'macaron', count: 4 }, { product: 'bulldog', count: 3 }], avgTries: 11, layout: layout19, props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 대왕 마카롱 탑', en: 'Boss: Grand Macaron Tower' }, boss: true, goals: [{ product: 'macatower', count: 1 }, { product: 'bulldog', count: 2 }, { product: 'baguette', count: 2 }], avgTries: 28, gripScale: 1.6, layout: bossPile(layout20, 'macatower', 1.1, ['macaron', 'croissant', 'rooster'], { r: 1.1 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_FRANCE = finishStages('fr', D, { gripScale: [1.35, 0.95] })
