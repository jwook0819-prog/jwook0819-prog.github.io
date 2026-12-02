// 호주 20스테이지 데이터 (STAGE_RULES.md 형식). 20번이 보스(대왕 아기 품은 캥거루). 인형 6종: 코알라·웜뱃(통통)·쿼카(잘 굴러감)·쿠카부라·오리너구리·캥거루.
// 기믹: 깡충 패드 — 1·2·4·8번을 뺀 모든 스테이지 (src/fx.js, 기획서 4-1). fx: { type:'pad', period, lift, fwd, pads:[{ x, z, r, dir, lift?, fwd? }] }
//   패드는 바닥 인형(높이 0.5 이하)만 박자마다 톡 튀고 화살표 쪽으로 조금 밀린다. 3번은 출구 쪽으로 돕는 패드. 12번부터 출구 반대쪽 패드가 섞인다.
//   안전 규칙: 패드 가장자리~출구 칸막이 1.2 이상, 칸막이를 정면으로 향하는 화살표는 2.0 이상, lift ≤ 1.98 (튀는 높이 0.2 이하)
// 배치는 layout.js 의 결정적 함수만 쓴다(무작위 없음). 쉬운 스테이지는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, makeSlope } from './layout.js?v=14'
import { finishStages } from './finish.js?v=14'

export const AUSTRALIA_NAME = { ko: '호주', en: 'Australia' }

const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G
const GRIP_K = 0.9 // 나라 집게 힘 배율: 스테이지별 기준값 kg × 0.9

const dropAt = (layout, spots, r = 0.3) => layout.filter((c) => !spots.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < r))

function bigOf(layout, spots, id, scale) {
  const out = layout.map((c) => ({ ...c }))
  for (const [x, z] of spots) {
    let best = null
    for (const c of out) if (!c.scale && (!best || Math.hypot(c.x - x, c.z - z) < Math.hypot(best.x - x, best.z - z))) best = c
    if (best) Object.assign(best, { id, scale })
  }
  return out
}

// 위층 인형이 아래 인형과 겹치면(xz 거리 0.8 미만) 위층 쪽을 뺀다 (로더가 위로 올려 생성하는 경고 방지)
// 오리너구리(길쭉)는 가장 가까운 이웃이 x 쪽이면 몸 방향을 z 축으로, z 쪽이면 x 축으로 돌려 옆 인형과 덜 겹치게 한다
function deconflict(layout) {
  const kept = layout.filter((d) => !layout.some((e) => e !== d && e.y < d.y - 0.3 && Math.hypot(e.x - d.x, e.z - d.z) < 0.74))
  return kept.map((d) => {
    if (d.id !== 'platypus') return d
    let nb = null
    for (const e of kept) if (e !== d && Math.abs(e.y - d.y) < 0.3 && (!nb || Math.hypot(e.x - d.x, e.z - d.z) < Math.hypot(nb.x - d.x, nb.z - d.z))) nb = e
    if (!nb || Math.hypot(nb.x - d.x, nb.z - d.z) > 1.3) return d
    return { ...d, yaw: Math.abs(nb.x - d.x) >= Math.abs(nb.z - d.z) ? 0 : Math.PI / 2 }
  })
}

// ---- 1 유칼립투스 그늘 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 코알라 5 + 웜뱃 4 + 쿼카 3. 코알라 3개
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-1.875, 0.625]],
  'koala',
  { wombat: 4, quokka: 3 },
)

// ---- 2 웜뱃 굴 마을: 5x5 = 21. 웜뱃 5 가 근·중·원에 분산, 3개 모으기
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'wombat',
  { koala: 8, quokka: 4, kookaburra: 3 },
  2,
)

// ---- 3 첫 깡충 (돕는 패드): 벌집 4x4 = 14. 코알라 4(패드 위 1) + 웜뱃 4 + 쿼카 4 + 쿠카부라 2. 코알라 3개
const layout3 = dropAt(
  pinned(
    gridLayer({ x0: -2.05, z0: -2.05, nx: 4, nz: 4, s: 1.14, y: Y0, hex: true, skip: EX }),
    [[-2.0, -0.9], [-0.9, 0.2], [0.2, -2.0], [1.3, -0.9]],
    'koala',
    { wombat: 4, quokka: 4, kookaburra: 2 },
    1,
  ),
  [[0.23, 0.23], [1.37, 0.23]],
)

// ---- 4 모래 언덕 (패드 없음, 10° 경사): 경사 위 15칸. 코알라 6 중 4개 (경사 위에서 웜뱃이 굴러 내려오는 모래 언덕)
const slope4 = makeSlope(10)
const layout4 = pinned(
  slope4.cells,
  [[-2, -2 * G], [-1, -2 * G], [-2, 0], [-1, G], [0, -G], [0, 2 * G]],
  'koala',
  { wombat: 4, quokka: 3, kookaburra: 2 },
)

// ---- 5 여름 크리스마스 (특별): 5x5 = 21 — 아무 인형 5개. 패드 1
const layout5 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { koala: 5, wombat: 5, quokka: 4, kookaburra: 4, platypus: 3 })

// ---- 6 쿼카 웃음 언덕: 중앙 1 + 안쪽 고리 6 + 바깥 고리 12 (출구 쪽 비움). 쿼카 4, 4개 모으기
const layout6 = pinned(
  [
    ...gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: Y0 }),
    ...ringLayer({ cx: 0, cz: 0, r: 1.2, n: 6, y: Y0, skip: EX }),
    ...ringLayer({ cx: 0, cz: 0, r: 2.1, n: 12, start: 0.2, y: Y0, skip: EX }),
  ],
  [[0, 0], [-1.2, 0], [0, -2.1], [-2.0, 0.6], [-1.5, -1.5]],
  'quokka',
  { koala: 4, wombat: 4, kookaburra: 3 },
  1,
)

// ---- 7 쿠카부라 나무: 1층 4x4(1.25 간격) 12 + 2층 3x3 8. 쿠카부라 5 = 1층 3 + 2층 2, 4개 모으기
const layout7 = [
  ...pinned(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }), [[-1.875, -1.875, 0], [0.625, -0.625, 0], [-0.625, 0.625, 0]], 'kookaburra', { koala: 5, wombat: 3, quokka: 2 }, 1),
  ...pinned(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX }), [[-1.25, -1.25], [0, 0]], 'kookaburra', { koala: 3, quokka: 2, platypus: 2 }, 1),
]

// ---- 8 해변 울타리 (패드 없음): 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다. 쿼카 4개
const WALL8 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout8 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07]],
    'quokka',
    { koala: 4, wombat: 4, kookaburra: 3 },
    3,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { koala: 1, quokka: 1, wombat: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 2, y: L2 }), { koala: 1, quokka: 1 }),
]
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.thick, WALL8.h, WALL8.len] }]

// ---- 9 캥거루 점프장: 1층 5x5(앞줄 비움) + 2층 체크무늬 7. 코알라 5 = 1층 4 + 2층 1, 4개 모으기
const layout9 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }),
    [[-2 * G, -G, 0], [0, -2 * G, 0], [-G, 0, 0], [2 * G, -G, 0]],
    'koala',
    { kookaburra: 5, quokka: 4, wombat: 3 },
    2,
  ),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[1.6, -1.6]], 'koala', { kookaburra: 3, quokka: 2, wombat: 2 }, 1),
]

// ---- 10 쌍둥이 해변 (첫 복수 목표 쿼카 3 + 코알라 3): 1층 5x5 가득(21)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { quokka: 7, koala: 7, wombat: 4, kookaburra: 3 })

// ---- 11 오리너구리 강가: 5x5 = 21. 오리너구리 4(길쭉·납작, ★3 첫 등장) + 나머지. 3개 모으기
const layout11 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, -G], [G, -2 * G], [-2 * G, G], [0, 0]],
  'platypus',
  { koala: 6, wombat: 4, quokka: 4, kookaburra: 3 },
  2,
)

// ---- 12 붉은 흙길 (출구 반대쪽 패드): 세로 담장 + 5x5. 쿠카부라 5 중 5개 모으기
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [-1.07, 1.07], [0, 1.07], [1.07, -2.14]],
    'kookaburra',
    { koala: 4, wombat: 4, quokka: 3, platypus: 1 },
    2,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { koala: 1, quokka: 1, wombat: 1 }),
]

// ---- 13 분수 연못 (목표 2종류: 코알라 4 + 오리너구리 3): 가운데 원통 연못 둘레
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { koala: 7, platypus: 5, quokka: 3, wombat: 3, kookaburra: 2 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { koala: 2, platypus: 1, quokka: 1 }),
  ],
  [[1.07, -1.07], [-1.07, 1.07]],
)
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 쿼카 광장: 5x5 가득 (쿼카 5개). 쿼카 8
const layout14 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-2.14, -2.14], [0, -2.14], [-1.07, 0], [-2.14, 1.07], [1.07, -1.07], [0, 1.07], [-1.07, -2.14], [1.07, -2.14]],
  'quokka',
  { koala: 5, wombat: 4, kookaburra: 3, platypus: 1 },
  1,
)

// ---- 15 트램펄린 마당 (특별): 세 층. 아무 인형이나 6개. 큰 패드 3
const layout15 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { koala: 3, wombat: 3, quokka: 3, kookaburra: 2, platypus: 1 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { koala: 1, quokka: 1, kookaburra: 1, platypus: 1 }),
  ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 + 0.3 }), { koala: 1 }),
]

// ---- 16 유칼립투스 숲길 (목표 3종류: 코알라 3 + 쿠카부라 3 + 쿼카 2): 세로 담장
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    { koala: 5, kookaburra: 5, quokka: 4, wombat: 3, platypus: 2 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { kookaburra: 1, quokka: 1, koala: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 1, y: L2 }), { quokka: 1 }),
]

// ---- 17 모래 선반 (웜뱃 5): 넓은 한 단 + 앞 바닥 줄
const SHELF17 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout17 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF17.h + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { wombat: 12, koala: 3, quokka: 2, kookaburra: 1 },
)
const props17 = [{ kind: 'box', pos: [SHELF17.x, SHELF17.h / 2, SHELF17.z], size: [SHELF17.w, SHELF17.h, SHELF17.d] }]

// ---- 18 큰 모래 무대 (목표 3종류: 오리너구리 3 + 쿠카부라 3 + 코알라 3): 넓은 한 단 + 위 2층 + 앞 바닥 두 줄. 패드는 앞 바닥에
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
    ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { platypus: 5, kookaburra: 5, koala: 6, quokka: 2, wombat: 1 },
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]
// ---- 19 쉬어 가는 해변 (목표 2종류: 코알라 3 + 웜뱃 3): 한 층 5x5
const layout19 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { koala: 7, wombat: 7, quokka: 4, kookaburra: 3 })

// ---- 20 보스 (대왕 캥거루 1 + 코알라 2 + 웜뱃 2): 대왕판(상대 1.7) + 둘레 대형 쿠카부라(1.2배) + 바깥 고리·2층 고리. 보스 아래 큰 패드(수직만)
const BOSS = { x: -0.8, z: -1.0 }
const layout20 = [
  { id: 'kangaroo', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.5 },
  ...dropAt(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.7, n: 8, y: Y0 }), [[0.4, 0.2]]).map((c) => ({ id: 'kookaburra', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.2 })),
  ...bigOf(
    pinned(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.5, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.5, n: 8, start: Math.PI / 8, y: 1.05 + Y0 }),
      ],
      [[-1.9, -1.7, Y0], [-1.9, 0.5, Y0], [-0.5, 1.55, Y0], [1.7, -1.6, Y0], [1.7, -0.2, Y0]],
      'koala',
      { wombat: 10, quokka: 2, platypus: 1 },
      3,
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    'platypus',
    1.15,
  ),
]

// ---- fx(깡충 패드) ----
const P = (period, lift, pads, fwd = 0.3) => ({ type: 'pad', period, lift, fwd, pads })
const fx3 = P(3.0, 1.0, [{ x: -1.6, z: -1.07, r: 0.8, dir: 'exit' }])
const fx5 = P(2.8, 1.1, [{ x: -1.4, z: -0.9, r: 0.8, dir: 'exit' }])
const fx6 = P(2.8, 1.1, [{ x: -1.2, z: -1.6, r: 0.8, dir: 'exit' }])
const fx7 = P(2.8, 1.1, [{ x: -1.6, z: 0.4, r: 0.8, dir: 0 }])
const fx9 = P(2.6, 1.2, [{ x: -1.6, z: -1.2, r: 0.8, dir: 'exit' }, { x: 0.2, z: -1.6, r: 0.7, dir: 90 }])
const fx10 = P(2.6, 1.2, [{ x: -1.4, z: -1.4, r: 0.8, dir: 'exit' }, { x: -1.2, z: 0.5, r: 0.7, dir: 0 }])
const fx11 = P(2.4, 1.3, [{ x: -1.5, z: -1.2, r: 0.8, dir: 'exit' }, { x: 0.2, z: -1.7, r: 0.7, dir: 90 }])
const fx12 = P(2.4, 1.3, [{ x: -2.1, z: -0.5, r: 0.7, dir: 'exit' }, { x: 1.7, z: -1.6, r: 0.7, dir: 'away' }])
const fx13 = P(2.4, 1.3, [{ x: -1.9, z: 0.0, r: 0.8, dir: 'exit' }, { x: 0.3, z: -1.8, r: 0.7, dir: 'away' }])
const fx14 = P(2.4, 1.3, [{ x: -1.3, z: -1.4, r: 0.8, dir: 'away' }, { x: -1.2, z: 0.4, r: 0.7, dir: 180 }])
const fx15 = P(2.2, 1.4, [{ x: -1.5, z: -1.3, r: 0.9, dir: 'exit' }, { x: 0.2, z: -1.7, r: 0.8, dir: 180 }, { x: -1.5, z: 0.5, r: 0.8, dir: 270 }], 0.25)
const fx16 = P(2.2, 1.4, [{ x: -2.0, z: -1.5, r: 0.7, dir: 'exit' }, { x: -0.9, z: -0.2, r: 0.7, dir: 'away' }, { x: -2.0, z: 1.0, r: 0.6, dir: 0 }])
const fx17 = P(2.1, 1.4, [{ x: -0.9, z: 1.7, r: 0.55, dir: 270 }, { x: -2.1, z: 1.6, r: 0.5, dir: 0 }])
const fx18 = P(2.0, 1.5, [{ x: -2.0, z: 1.5, r: 0.55, dir: 'away' }, { x: -0.9, z: 1.6, r: 0.5, dir: 270 }])
const fx19 = P(2.0, 1.5, [{ x: -1.5, z: -1.3, r: 0.8, dir: 'exit' }, { x: -1.2, z: 0.2, r: 0.7, dir: 'away' }])
const fx20 = {
  type: 'pad',
  period: 2.0,
  lift: 1.5,
  fwd: 0.3,
  pads: [{ x: BOSS.x, z: BOSS.z, r: 1.0, dir: 0, fwd: 0 }, { x: -1.6, z: 0.6, r: 0.7, dir: 'away' }],
}

// ---- 스테이지 목록 ----
// kg = 기준 집게 힘(실제 gripScale = kg x 0.9). 앞쪽은 후하게, 뒤로 갈수록 약하게, 보스가 가장 약함
const m = (product, count) => ({ type: 'collect', product, count })
const g = (product, count) => ({ product, count })
const D = [
  { name: { ko: '유칼립투스 그늘', en: 'Eucalyptus Shade' }, quest: m('koala', 3), avgTries: 3, kg: 1.25, layout: deconflict(layout1) },
  { name: { ko: '웜뱃 굴 마을', en: 'Wombat Burrow Town' }, quest: m('wombat', 3), avgTries: 7, kg: 1.25, layout: deconflict(layout2) },
  { name: { ko: '첫 깡충', en: 'First Hop' }, quest: m('koala', 3), avgTries: 5, kg: 1.15, layout: deconflict(layout3), fx: fx3 },
  { name: { ko: '모래 언덕', en: 'Sand Dune' }, quest: m('koala', 3), avgTries: 12, kg: 1.1, layout: deconflict(layout4), props: slope4.props, hubTop: 6.0, settle: 600 },
  { name: { ko: '여름 크리스마스', en: 'Summer Christmas' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 9, kg: 1.2, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: dropAt(deconflict(layout5), [[-1.07, 0]], 0.1), fx: fx5 },
  { name: { ko: '쿼카 웃음 언덕', en: 'Quokka Smile Hill' }, quest: m('quokka', 4), avgTries: 13, kg: 1.1, layout: deconflict(layout6), fx: fx6 },
  { name: { ko: '쿠카부라 나무', en: 'Kookaburra Tree' }, quest: m('kookaburra', 4), avgTries: 18, kg: 0.95, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout7), fx: fx7, settle: 600 },
  { name: { ko: '해변 울타리', en: 'Beach Fence' }, quest: m('quokka', 4), avgTries: 14, kg: 0.95, layout: deconflict(layout8), props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '캥거루 점프장', en: 'Kangaroo Jump Zone' }, quest: m('koala', 4), avgTries: 17, kg: 0.92, layout: dropAt(deconflict(layout9), [[0.51, 0.51]], 0.1), fx: fx9, settle: 240 },
  { name: { ko: '쌍둥이 해변', en: 'Twin Beach' }, goals: [g('quokka', 3), g('koala', 3)], avgTries: 16, kg: 0.9, layout: deconflict(layout10), fx: fx10, hubTop: 5.2, settle: 240 },
  { name: { ko: '오리너구리 강가', en: 'Platypus Creek' }, quest: m('platypus', 3), avgTries: 20, kg: 0.92, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: dropAt(deconflict(layout11), [[0, 1.07], [-2.14, 2.14]], 0.1), fx: fx11, settle: 240 },
  { name: { ko: '붉은 흙길', en: 'Red Dirt Road' }, quest: m('kookaburra', 5), avgTries: 21, kg: 0.9, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: dropAt(deconflict(layout12), [[2.14, 0]], 0.1), fx: fx12, props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '분수 연못', en: 'Fountain Pond' }, goals: [g('koala', 4), g('platypus', 3)], avgTries: 20, kg: 0.88, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout13), fx: fx13, props: props13, hubTop: 5.4, settle: 600 },
  { name: { ko: '쿼카 광장', en: 'Quokka Square' }, quest: m('quokka', 5), avgTries: 23, kg: 0.86, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout14), fx: fx14, settle: 240 },
  { name: { ko: '트램펄린 마당', en: 'Trampoline Yard' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 22, kg: 0.88, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout15), fx: fx15, hubTop: 5.6, settle: 600 },
  { name: { ko: '유칼립투스 숲길', en: 'Eucalyptus Trail' }, goals: [g('koala', 3), g('kookaburra', 3), g('quokka', 2)], avgTries: 25, kg: 0.84, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout16), fx: fx16, props: props8, hubTop: 5.2, settle: 240 },
  { name: { ko: '모래 선반', en: 'Sand Shelf' }, quest: m('wombat', 5), avgTries: 28, kg: 0.82, layout: dropAt(deconflict(layout17), [[-1.6, -1.6], [-0.53, -1.6]], 0.1), fx: fx17, props: props17, hubTop: 5.8, settle: 600 },
  { name: { ko: '큰 연못 광장', en: 'Grand Pond Plaza' }, goals: [g('platypus', 3), g('kookaburra', 3), g('koala', 3)], avgTries: 27, kg: 0.8, productScale: { platypus: 0.92 }, productScale: { platypus: 0.92 }, layout: deconflict(layout18), fx: fx18, props: props18, hubTop: 5.8, settle: 600 },
  { name: { ko: '쉬어 가는 해변', en: 'Rest Beach' }, goals: [g('koala', 3), g('wombat', 3)], avgTries: 28, kg: 0.8, layout: deconflict(layout19), fx: fx19, hubTop: 5.2, settle: 240 },
  { name: { ko: '보스: 대왕 아기 품은 캥거루', en: 'Boss: Giant Pouch Kangaroo' }, boss: true, goals: [g('kangaroo', 1), g('koala', 2), g('wombat', 2)], avgTries: 70, kg: 0.62, layout: bossPile(dropAt(layout20, [[0.59, -0.43]], 0.1), 'kangaroo', 1.25, ['wombat', 'koala', 'wombat'], { n: 3, r: 1.1 }), fx: fx20, hubTop: 6.1, settle: 800 },
]

export const STAGES_AUSTRALIA = finishStages(
  'au',
  D.map(({ kg, ...d }) => ({ ...d, gripScale: Math.round(kg * GRIP_K * 1000) / 1000 })),
)
