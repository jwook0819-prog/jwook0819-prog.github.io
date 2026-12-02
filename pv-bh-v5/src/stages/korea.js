// 한국 20스테이지 데이터 (STAGE_RULES.md 형식). 1~10 은 기존 배치를 다듬고, 11~20 은 새로 만들었다. 20번이 보스.
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 난이도 = 목표 개수·종류(goals)·배치·인형 크기(scale)·gripScale.
// avgTries: 중앙 실력 평균 판 수 → par 는 finishStages 가 계산. 나라 합계 292판(한국은 첫 나라라 쉬운 편).
// 쉬운 스테이지(구조물 없음·16개 이하·간격 1.2 이상·크기 변형 없음)는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, withScale, makeSlope, MAGPIE_YAW } from './layout.js?v=11'
import { finishStages } from './finish.js?v=11'

export const KOREA_NAME = { ko: '한국', en: 'Korea' }

const Y0 = 0.03 // 바닥층 인형 원점 높이
const EXZ = 0.6 // 출구 칸막이 둘레: 이 값 이상인 칸(x, z 모두)은 비운다
const EX = exitZone(EXZ)
const L2 = 0.72 + Y0 // 2층 높이
const G = 1.07 // 기본 격자 간격
const G0 = -2 * G // 5칸 격자 시작 (-2.14)

// 방해물 대형화: 목표가 될 수 있는 종류(달토끼·까봉이·복주머니)는 건드리지 않고 몽글곰·송편만 키운다
const bigNon = (layout, spots, scale = 1.15, id = 'mongle') => {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (c.id === 'mongle' || c.id === 'songpyeon') && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}
// 접근 불가 '죽은 인형' 제거
const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

// ---- 1 첫 번째 뽑기 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 몽글곰 6 (모서리·바깥쪽 위주)
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-0.625, -0.625], [-1.875, -0.625]],
  'mongle',
  { rabbit: 3, magpie: 3 },
)

// ---- 2 몽글몽글 숲: 5x5 1층 (21). 몽글곰 7 가 근·중·원에 분산
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [0, 2 * G]],
  'mongle',
  { songpyeon: 8, rabbit: 6 },
  2,
)

// ---- 3 송편 한 접시: 헥스 밀집 1층. 송편 7, 복주머니 첫 등장
const layout3 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }),
  [[G / 2, -2 * G], [-2 * G, -2 * G], [2 * G, -2 * G], [-2 * G, 0], [-2 * G, 2 * G], [0, 0], [G, -G], [G, G / 2]],
  'songpyeon',
  { mongle: 5, rabbit: 3, bokju: 2, magpie: 2 },
  1,
)

// ---- 4 달토끼 방앗간: 1층 15(앞줄 비움) + 2층 체크무늬 7. 달토끼 6 (1층 4 + 2층 2)
const layout4 = [
  ...pinned(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }), [[-2 * G, -2 * G, 0], [-G, -G, 0], [0, -G, 0], [G, -2 * G, 0], [2 * G, -2 * G, 0], [-2 * G, 0, 0]], 'rabbit', { mongle: 4, songpyeon: 3, bokju: 2, magpie: 2 }, 1),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[-1.6, -1.6], [0.5, -1.6], [-0.5, 0.5]], 'rabbit', { mongle: 2, songpyeon: 2, magpie: 1 }, 1),
]

// ---- 5 한가위 대잔치 (특별): 1.25 간격 1층 12 + 2층 체크무늬 4 = 16, 아무 인형이나 5개
const layout5 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { mongle: 3, songpyeon: 1, rabbit: 2, bokju: 1, magpie: 2 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { mongle: 1, songpyeon: 1, rabbit: 1, magpie: 1 }),
]

// ---- 6 미끄럼 언덕: 12° 경사판(makeSlope). 경사 위 15칸, 달토끼 7 (경사 끝 바깥 바닥엔 인형 없음)
const slope6 = makeSlope(12, { endTopY: 0.4 })
const layout6 = pinned(slope6.cells, [[0.3, -2 * G], [-0.8, G], [0.3, 2 * G], [-1.9, G], [-0.8, -G], [-1.9, -2 * G], [-0.8, 0], [-1.9, 0]], 'songpyeon', { rabbit: 3, mongle: 2, bokju: 1, magpie: 1 })

// ---- 7 도깨비 계단: 3단 위 한 줄씩 + 바닥 앞 한 줄 + 1단 위 2층 4개. 까봉이 6, 대형 몽글곰 방해물 2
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
      'magpie',
      { mongle: 5, songpyeon: 4, rabbit: 4, bokju: 3 },
      0,
    ),
    [[-G, 1.9], [G, -1.1]],
  ),
  [[2.14, -1.1], [-1.07, 0.1], [0, 0.1]],
)
const props7 = STEPS.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 8 복주머니 장터: 가운데 칸막이 벽(높이 1.17) 앞뒤로 인형. 복주머니 7 (작은 고리 인형, 0.85배)
const WALL8 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const layout8 = dropAt(
  [
    ...pinned(
      gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL8.z) < 0.6 && x < WALL8.x + WALL8.len / 2 + 0.3) }),
      [[-2 * G, -2 * G], [2 * G, -2 * G], [0, -2 * G], [-G, -2 * G], [G, -2 * G], [-2 * G, 2 * G], [-G, 2 * G], [0, G], [-2 * G, G]],
      'bokju',
      { mongle: 4, songpyeon: 3, rabbit: 3, magpie: 2 },
      1,
    ),
    ...assign(gridLayer({ x0: -1.6, z0: -1.6, nx: 4, nz: 1, y: L2 }), { mongle: 2, songpyeon: 1, rabbit: 1 }),
  ],
  [[-2.14, -1.07], [-1.07, -1.07], [0, -1.07]],
)
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.len, WALL8.h, WALL8.thick] }]

// ---- 9 봉수대 탑: 원통 받침 위 피라미드(7 → 3 → 꼭대기 까봉이) + 둘레 바닥·2층. 달토끼 6~
const TOWER = { x: -0.4, z: -0.4, r: 1.4, h: 0.65 }
const tower = assign(
  [{ x: TOWER.x, z: TOWER.z, y: TOWER.h + Y0, yaw: 0 }, ...ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.92, n: 6, y: TOWER.h + Y0 })],
  { rabbit: 2, mongle: 3, songpyeon: 2, bokju: 1 },
)
const towerB = assign(ringLayer({ cx: TOWER.x, cz: TOWER.z, r: 0.5, n: 3, start: Math.PI / 2, y: TOWER.h + 0.65 + Y0 }), { mongle: 1, songpyeon: 1, bokju: 1 })
const towerTop = [{ id: 'magpie', x: TOWER.x, z: TOWER.z, y: TOWER.h + 1.3 + Y0, yaw: MAGPIE_YAW }]
const farTower = (d) => (x, z) => EX(x, z) || Math.hypot(x - TOWER.x, z - TOWER.z) < d
const around = [
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farTower(2.0) }), { rabbit: 8, mongle: 3, songpyeon: 2, magpie: 1, bokju: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farTower(2.3), keep: (i, j) => (i + j) % 2 === 0 }), { rabbit: 2, mongle: 1, songpyeon: 1 }),
]
const layout9 = dropAt([...tower, ...towerB, ...towerTop, ...around], [[-0.04, 1.62]], 0.4)
const props9 = [{ kind: 'cylinder', pos: [TOWER.x, TOWER.h / 2, TOWER.z], r: TOWER.r, h: TOWER.h }]

// ---- 10 쌍둥이 방앗간 (첫 복수 목표 달토끼 3 + 복주머니 3): 1층 5x5 가득(21). 복주머니는 작게(0.9)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { rabbit: 7, bokju: 7, songpyeon: 4, mongle: 3 })

// ---- 11 풍물 마당 (새 기믹: 작은 목표 + 큰 방해물): 헥스 1층 + 2층. 몽글곰 8 (0.88배), 송편 큰 방해물(1.2배)
const layout11 = withScale(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, hex: true, y: Y0, skip: EX }), { mongle: 9, songpyeon: 5, rabbit: 3, bokju: 2, magpie: 1 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 1 }), { mongle: 3, songpyeon: 2, rabbit: 1, bokju: 1 }),
  ],
  { songpyeon: 1.2 },
)

// ---- 12 한옥 마루 (9° 경사 + 위층): 경사 위 15칸 + 위층 10. 송편 9 (0.9배)
const slope12 = makeSlope(11)
// 2026-11-16: 송편 퀘스트가 어렵다는 피드백으로 12번(rabbit)·16번(goals) 두 스테이지의 송편 퀘스트를 다른 인형으로 교체 — 10라운드 이후만 대상
const layout12 = pinned(slope12.cells, [[-1.9, -2 * G], [-0.8, -2 * G], [-1.9, 0], [-0.8, G], [0.3, -G], [0.3, 2 * G], [-0.8, 0], [-1.9, G]], 'rabbit', { mongle: 4, bokju: 1 })

// ---- 13 연못가 (목표 2종류: 몽글곰 4 + 달토끼 3): 가운데 원통 연못 둘레에 두 겹 + 위층
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt([
  ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { mongle: 8, rabbit: 6, songpyeon: 2, bokju: 1, magpie: 1 }),
  ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { mongle: 2, rabbit: 2, songpyeon: 1 }),
], [[1.07, -1.07], [-1.07, 1.07]])
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 돌담 두 줄 (작은 달토끼 6, 0.9배): 가로 담장(z=-0.6)이 상자를 앞뒤로 가르고 인형은 담장 양쪽 줄과 위층에 있다
const WALL14 = { x: -0.8, z: -0.6, len: 3.8, thick: 0.2, h: 1.17 }
const layout14 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(z - WALL14.z) < 1.2 && x < WALL14.x + WALL14.len / 2 + 0.2) }),
    { rabbit: 6, mongle: 4, songpyeon: 3, bokju: 2, magpie: 1 },
  ),
  ...assign([-2.14, 1.07].map((z) => ({ x: -1.6, z, y: L2, yaw: 0 })), { rabbit: 1, mongle: 1 }),
  ...assign(gridLayer({ x0: 0.9, z0: 1.0, nx: 1, nz: 1, y: L2, skip: EX }), { rabbit: 1 }),
]
const props14 = [{ kind: 'box', pos: [WALL14.x, WALL14.h / 2, WALL14.z], size: [WALL14.len, WALL14.h, WALL14.thick] }]
// ---- 15 한가위 대잔치 2 (특별): 세 층 + 크기 섞기. 아무 인형이나 8개
const layout15 = withScale(
  [
    ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { mongle: 3, songpyeon: 2, rabbit: 2, bokju: 3, magpie: 2 }),
    ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { mongle: 2, songpyeon: 1, rabbit: 1, magpie: 1 }),
    ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 }), { rabbit: 1 }),
  ],
  { bokju: 0.85 },
)

// ---- 16 장독대 담장 (목표 3종류: 몽글곰 3 + 송편 3 + 복주머니 2): 세로 담장(x=-0.6)이 뒤쪽을 가름
const WALL16 = { x: -0.6, z: -1.1, len: 3.6, thick: 0.2, h: 1.17 }
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL16.x) < 1.2 && z < WALL16.z + WALL16.len / 2 + 0.2) }),
    { mongle: 4, songpyeon: 4, bokju: 3, rabbit: 2, magpie: 1 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { mongle: 1, songpyeon: 1, bokju: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 3, y: L2 }), { songpyeon: 1, rabbit: 1, mongle: 1 }),
]
const props16 = [{ kind: 'box', pos: [WALL16.x, WALL16.h / 2, WALL16.z], size: [WALL16.thick, WALL16.h, WALL16.len] }]

// ---- 17 다랑이 논 (가로로 오르는 3단): 복주머니 9 (0.9배)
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
    'bokju',
    { mongle: 6, songpyeon: 5, rabbit: 4, magpie: 3 },
    0,
  ),
  [[0.1, 2.14], [-1.1, -1.07]],
)
const props17 = STEPS17.map((s) => ({ kind: 'box', pos: [s.x, s.h / 2, 0], size: [s.depth, s.h, 5.8] }))

// ---- 18 큰 장터 (목표 3종류 각 3개: 몽글곰·달토끼·까봉이): 낮은 3단 위 두 겹 + 대형 송편 방해물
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
      { mongle: 7, rabbit: 6, magpie: 5, songpyeon: 3, bokju: 2 },
    ),
    [[0, 1.9], [G, 0.1]],
    1.25,
    'songpyeon',
  ),
  [[1.07, 0.1], [-1.07, 0.1], [0, 0.1]],
)
const props18 = STEPS18.map((s) => ({ kind: 'box', pos: [0, s.h / 2, s.z], size: [5.8, s.h, s.depth] }))

// ---- 19 큰 봉수대 (달토끼 5 + 복주머니 4): 큰 원통 받침 + 3겹 피라미드 + 둘레 두 겹·2층
const BIG = { x: -0.5, z: -0.5, r: 1.55, h: 0.9 }
const layout19 = dropAt(
  [
    ...assign(
      [{ x: BIG.x, z: BIG.z, y: BIG.h + Y0, yaw: 0 }, ...ringLayer({ cx: BIG.x, cz: BIG.z, r: 1.0, n: 6, y: BIG.h + Y0 })],
      { rabbit: 3, bokju: 2, mongle: 1, songpyeon: 1 },
    ),
    ...assign(ringLayer({ cx: BIG.x, cz: BIG.z, r: 0.5, n: 3, start: Math.PI / 2, y: BIG.h + 0.72 + Y0 }), { bokju: 1, rabbit: 1, mongle: 1 }),
    ...assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.0 }),
        ...gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: (x, z) => EX(x, z) || Math.hypot(x - BIG.x, z - BIG.z) < 2.3, keep: (i, j) => (i + j) % 2 === 0 }),
      ],
      { rabbit: 9, bokju: 9, mongle: 3, songpyeon: 3, magpie: 1 },
    ),
  ],
  [[-2.14, 1.07]],
  0.4,
)
const props19 = [{ kind: 'cylinder', pos: [BIG.x, BIG.h / 2, BIG.z], r: BIG.r, h: BIG.h }]

// ---- 20 보스 (대왕 까치호랑이 1 + 달토끼 3 + 까봉이 2): 대왕판(상대 1.4) + 둘레 대형 몽글곰(1.5배) 8 + 바깥 고리·2층 고리
// 2026-11-19: 호랑이는 몸통 외접 지름이 가장 큰 보스라(모든 보스 중 1위) scale 1.6 에서 출구(EXIT_SIZE 2.0, 안전폭 1.9)보다
// 실제로 더 컸다(1.955 > 1.9, -0.055 오버) — 끼이는 체감 민원의 실제 원인. 1.4 로 낮춰 margin 0.19 확보(다른 보스들과 비슷한 여유)
const BOSS = { x: -0.3, z: -0.7 }
const layout20 = [
  { id: 'tiger', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.4 },
  ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.6, n: 8, y: Y0 }).map((c) => ({ id: 'mongle', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.2 })),
  ...bigNon(
    assign(
      [
        ...gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.5 }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: 0.6, y: 0.78 + Y0 }),
      ],
      { rabbit: 7, magpie: 5, songpyeon: 3, mongle: 2 },
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
  ),
]

// ---- 스테이지 목록 ----
const m = (product, count) => ({ type: 'collect', product, count })
const D = [
  { name: { ko: '첫 번째 뽑기', en: 'First Grab' }, quest: m('mongle', 3), avgTries: 3, layout: layout1 },
  { name: { ko: '몽글몽글 숲', en: 'Fluffy Forest' }, quest: m('mongle', 4), avgTries: 5, layout: layout2 },
  { name: { ko: '송편 한 접시', en: 'Songpyeon Plate' }, quest: m('songpyeon', 3), avgTries: 17, layout: layout3 },
  { name: { ko: '달토끼 방앗간', en: 'Moon Rabbit Mill' }, quest: m('rabbit', 4), avgTries: 17, layout: layout4 },
  { name: { ko: '한가위 대잔치', en: 'Harvest Feast' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 9, layout: layout5, settle: 600 },
  { name: { ko: '미끄럼 언덕', en: 'Slippery Hill' }, quest: m('songpyeon', 4), avgTries: 14, layout: layout6, props: slope6.props, hubTop: 5.9, settle: 240 },
  { name: { ko: '도깨비 계단', en: 'Goblin Stairs' }, quest: m('magpie', 4), avgTries: 9, layout: layout7, props: props7, hubTop: 5.8, settle: 600 },
  { name: { ko: '복주머니 장터', en: 'Lucky Pouch Market' }, quest: m('bokju', 4), avgTries: 14, layout: layout8, props: props8, hubTop: 5.0, settle: 240 },
  { name: { ko: '봉수대 탑', en: 'Beacon Tower' }, quest: m('rabbit', 4), avgTries: 10, layout: layout9, props: props9, hubTop: 6.0, settle: 400 },
  { name: { ko: '쌍둥이 방앗간', en: 'Twin Mills' }, goals: [{ product: 'rabbit', count: 2 }, { product: 'bokju', count: 2 }], avgTries: 7, productScale: { bokju: 0.9 }, layout: layout10, hubTop: 5.2, settle: 240 },
  { name: { ko: '풍물 마당', en: 'Folk Music Yard' }, quest: m('mongle', 5), avgTries: 18, productScale: { mongle: 1 }, layout: layout11, hubTop: 5.2, settle: 240 },
  { name: { ko: '한옥 마루', en: 'Hanok Floor' }, quest: m('rabbit', 5), avgTries: 11, layout: layout12, props: slope12.props, hubTop: 6.1, settle: 400 },
  { name: { ko: '연못가', en: 'Pondside' }, goals: [{ product: 'mongle', count: 2 }, { product: 'rabbit', count: 3 }], avgTries: 13, layout: layout13, props: props13, hubTop: 5.4, settle: 240 },
  { name: { ko: '돌담 두 줄', en: 'Stone Wall Rows' }, quest: m('rabbit', 5), avgTries: 18, productScale: { rabbit: 1 }, layout: layout14, props: props14, hubTop: 5.2, settle: 240 },
  { name: { ko: '한가위 대잔치 2', en: 'Harvest Feast II' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 13, layout: layout15, hubTop: 5.6, settle: 240 },
  { name: { ko: '장독대 담장', en: 'Jangdok Wall' }, goals: [{ product: 'mongle', count: 3 }, { product: 'rabbit', count: 2 }, { product: 'bokju', count: 2 }], avgTries: 25, layout: layout16, props: props16, hubTop: 5.2, settle: 600 },
  { name: { ko: '다랑이 논', en: 'Terraced Paddy' }, quest: m('bokju', 5), avgTries: 11, layout: layout17, props: props17, hubTop: 5.6, settle: 240 },
  { name: { ko: '큰 장터', en: 'Grand Market' }, goals: [{ product: 'mongle', count: 2 }, { product: 'rabbit', count: 2 }, { product: 'magpie', count: 2 }], avgTries: 26, layout: layout18, props: props18, hubTop: 5.8, settle: 300 },
  { name: { ko: '큰 봉수대', en: 'Grand Beacon' }, goals: [{ product: 'rabbit', count: 2 }, { product: 'bokju', count: 2 }], avgTries: 10, layout: layout19, props: props19, hubTop: 5.8, settle: 360 },
  { name: { ko: '보스: 대왕 까치호랑이', en: 'Boss: Giant Tiger-Magpie' }, boss: true, goals: [{ product: 'tiger', count: 1 }, { product: 'rabbit', count: 2 }, { product: 'magpie', count: 2 }], avgTries: 44, gripScale: 1.2, layout: bossPile(layout20, 'tiger', 1.26, ['mongle', 'songpyeon', 'bokju'], { n: 3, r: 1.1 }), hubTop: 6.1, settle: 800 },
]

export const STAGES_KOREA = finishStages('kr', D, { gripScale: [1.4, 1.0] })
