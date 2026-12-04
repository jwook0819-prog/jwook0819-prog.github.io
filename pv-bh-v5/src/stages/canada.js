// 캐나다 20스테이지 데이터 (STAGE_RULES.md 형식). 20번이 보스(대왕 통나무 비버). 인형 6종: 하키 퍽(납작 원반)·푸틴 컵(위가 울퉁불퉁)·메이플시럽 병(손잡이 고리)·무스(넓은 뿔)·북극곰(크고 무거움)·통나무 비버(보스).
// 기믹: 얼음 바닥 — 1·2·4·8번을 뺀 모든 스테이지 (src/fx.js ice, 기획서 4-3). 상시, 박자·예고 없음.
//   fx: { type:'ice', zones:[{ x, z, w, d, friction, y? }] } 한 곳에 얼음판 목록을 두고, 같은 목록에서 마찰 낮은 얇은 상자 구조물(props, look:'ice')을 만든다 → 물리는 기존 buildProps(friction) 그대로.
//   얼음판은 출구 칸막이에서 1.2 이상 떨어뜨린다(조작 없이 얼음 때문에 출구로 흘러들지 않게, check_stages 가 검사). 16번부터는 1.5 이상(출구 앞은 얼음 없음 = 밀어 넣기가 쉬워지지 않게).
//   얼음 위 인형은 판 두께만큼 올려 놓는다(onIceLift). 후반 빈 바닥 채우기(finish.js)로 늘어난 인형도 같은 규칙으로 올린다.
// 배치는 layout.js 의 결정적 함수만 쓴다(무작위 없음). 쉬운 스테이지는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, makeSlope } from './layout.js?v=38'
import { finishStages } from './finish.js?v=38'
import { iceProps, onIce, ICE_THICK } from '../fx.js?v=38'

export const CANADA_NAME = { ko: '캐나다', en: 'Canada' }
const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G
const GRIP_K = 0.92 // 나라 집게 힘 배율: 스테이지별 기준값 kg × 0.92 (얼음 체감 보정으로 호주 0.9 보다 조금 후하게, 기획서 3-6)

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
// 무스(뿔이 x 로 넓음)는 가장 가까운 이웃이 x 쪽이면 뿔 방향을 z 축으로, z 쪽이면 x 축으로 돌려 옆 인형과 덜 겹치게 한다
function deconflict(layout) {
  const kept = layout.filter((d) => !layout.some((e) => e !== d && e.y < d.y - 0.3 && Math.hypot(e.x - d.x, e.z - d.z) < 0.74))
  return kept.map((d) => {
    if (d.id !== 'moose') return d
    let nb = null
    for (const e of kept) if (e !== d && Math.abs(e.y - d.y) < 0.3 && (!nb || Math.hypot(e.x - d.x, e.z - d.z) < Math.hypot(nb.x - d.x, nb.z - d.z))) nb = e
    if (!nb || Math.hypot(nb.x - d.x, nb.z - d.z) > 1.3) return d
    return { ...d, yaw: Math.abs(nb.x - d.x) >= Math.abs(nb.z - d.z) ? Math.PI / 2 : 0 }
  })
}

// ---- 1 양 목장 아침 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 푸틴 컵 5 + 하키 퍽 4 + 시럽 병 3. 푸틴 컵 3개
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-1.875, 0.625]],
  'poutine',
  { chickadee: 4, maplesyrup: 3 },
)

// ---- 2 키위 과수원: 5x5 = 21. 하키 퍽 5 가 근·중·원에 분산, 4개 모으기
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'chickadee',
  { poutine: 8, maplesyrup: 4, moose: 3 },
  2,
)

// ---- 3 첫 얼음 (출구 쪽 얼음 띠): 벌집 4x4 = 14. 푸틴 컵 4(얼음 위 1) + 하키 퍽 4 + 시럽 병 4 + 무스 2. 푸틴 컵 3개
const layout3 = dropAt(
  pinned(
    gridLayer({ x0: -2.05, z0: -2.05, nx: 4, nz: 4, s: 1.14, y: Y0, hex: true, skip: EX }),
    [[-2.0, -0.9], [-0.9, 0.2], [0.2, -2.0], [1.3, -0.9]],
    'poutine',
    { chickadee: 4, maplesyrup: 4, moose: 2 },
    1,
  ),
  [[0.23, 0.23], [1.37, 0.23]],
)

// ---- 4 언덕길 (10° 경사): 경사 위 15칸. 푸틴 컵 6 중 4개 (푹신한 털뭉치라 경사에서 잘 안 구르고 잡기 쉬움)
const slope4 = makeSlope(10)
const layout4 = pinned(
  slope4.cells,
  [[-2, -2 * G], [-1, -2 * G], [-2, 0], [-1, G], [0, -G], [0, 2 * G]],
  'poutine',
  { chickadee: 4, maplesyrup: 3, moose: 2 },
)

// ---- 5 얼음 마당 (특별): 5x5 = 21 — 아무 인형 5개.
const layout5 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { poutine: 5, chickadee: 5, maplesyrup: 4, moose: 4, polarbear: 3 })

// ---- 6 펭귄 해안: 중앙 1 + 안쪽 고리 6 + 바깥 고리 12 (출구 쪽 비움). 시럽 병 4, 4개 모으기
const layout6 = pinned(
  [
    ...gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: Y0 }),
    ...ringLayer({ cx: 0, cz: 0, r: 1.2, n: 6, y: Y0, skip: EX }),
    ...ringLayer({ cx: 0, cz: 0, r: 2.1, n: 12, start: 0.2, y: Y0, skip: EX }),
  ],
  [[0, 0], [-1.2, 0], [0, -2.1], [-2.0, 0.6], [-1.5, -1.5]],
  'maplesyrup',
  { poutine: 4, chickadee: 4, moose: 3 },
  1,
)

// ---- 7 무스 숲길: 1층 4x4(1.25 간격) 12 + 2층 3x3 8. 무스 5 = 1층 3 + 2층 2, 4개 모으기
const layout7 = [
  ...pinned(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }), [[-1.875, -1.875, 0], [0.625, -0.625, 0], [-0.625, 0.625, 0]], 'moose', { poutine: 5, chickadee: 3, maplesyrup: 2 }, 1),
  ...pinned(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX }), [[-1.25, -1.25], [0, 0]], 'moose', { poutine: 3, maplesyrup: 2, polarbear: 2 }, 1),
]

// ---- 8 양털 울타리: 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다. 시럽 병 4개
const WALL8 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout8 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07]],
    'maplesyrup',
    { poutine: 4, chickadee: 4, moose: 3 },
    3,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { poutine: 1, maplesyrup: 1, chickadee: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 2, y: L2 }), { poutine: 1, maplesyrup: 1 }),
]
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.thick, WALL8.h, WALL8.len] }]

// ---- 9 얼음 언덕: 1층 5x5(앞줄 비움) + 2층 체크무늬 7. 푸틴 컵 5 = 1층 4 + 2층 1, 4개 모으기
const layout9 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }),
    [[-2 * G, -G, 0], [0, -2 * G, 0], [-G, 0, 0], [2 * G, -G, 0]],
    'poutine',
    { moose: 5, maplesyrup: 4, chickadee: 3 },
    2,
  ),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[1.6, -1.6]], 'poutine', { moose: 3, maplesyrup: 2, chickadee: 2 }, 1),
]

// ---- 10 쌍둥이 목장 (첫 복수 목표 시럽 병 3 + 하키 퍽 3): 1층 5x5 가득(21)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { maplesyrup: 7, chickadee: 6, poutine: 5, moose: 3 })

// ---- 11 북극곰 숲: 5x5 = 21. 북극곰 4(길쭉·납작, ★3 첫 등장) + 나머지. 3개 모으기
const layout11 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, -G], [G, -2 * G], [-2 * G, G], [0, 0]],
  'polarbear',
  { poutine: 6, chickadee: 4, maplesyrup: 4, moose: 3 },
  2,
)

// ---- 12 안개 숲길: 세로 담장 + 5x5. 무스 5 중 5개 모으기
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [-1.07, 1.07], [0, 1.07], [1.07, -2.14]],
    'moose',
    { poutine: 4, chickadee: 4, maplesyrup: 3, polarbear: 1 },
    2,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { poutine: 1, maplesyrup: 1, chickadee: 1 }),
]

// ---- 13 호수 목장 (목표 2종류: 푸틴 컵 4 + 북극곰 3): 가운데 원통 연못 둘레
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { poutine: 7, polarbear: 5, maplesyrup: 3, chickadee: 3, moose: 2 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { poutine: 2, polarbear: 1, maplesyrup: 1 }),
  ],
  [[1.07, -1.07], [-1.07, 1.07]],
)
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 펭귄 광장: 5x5 가득 (시럽 병 5개). 시럽 병 8
const layout14 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-2.14, -2.14], [0, -2.14], [-1.07, 0], [-2.14, 1.07], [1.07, -1.07], [0, 1.07], [-1.07, -2.14], [1.07, -2.14]],
  'maplesyrup',
  { poutine: 5, chickadee: 4, moose: 3, polarbear: 1 },
  1,
)

// ---- 15 호수 스케이트장 (특별): 세 층. 아무 인형이나 6개.
const layout15 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { poutine: 3, chickadee: 3, maplesyrup: 3, moose: 2, polarbear: 1 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { poutine: 1, maplesyrup: 1, moose: 1, polarbear: 1 }),
  ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 + 0.3 }), { poutine: 1 }),
]

// ---- 16 초록 언덕길 (목표 3종류: 푸틴 컵 3 + 무스 3 + 시럽 병 2): 세로 담장
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    { poutine: 5, moose: 5, maplesyrup: 4, chickadee: 3, polarbear: 2 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { moose: 1, maplesyrup: 1, poutine: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 1, y: L2 }), { maplesyrup: 1 }),
]

// ---- 17 키위 선반 (하키 퍽 5): 넓은 한 단 + 앞 바닥 줄
const SHELF17 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout17 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF17.h + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { chickadee: 12, poutine: 3, maplesyrup: 2, moose: 1 },
)
const props17 = [{ kind: 'box', pos: [SHELF17.x, SHELF17.h / 2, SHELF17.z], size: [SHELF17.w, SHELF17.h, SHELF17.d] }]

// ---- 18 큰 호수 광장 (목표 3종류: 북극곰 3 + 무스 3 + 푸틴 컵 3): 넓은 한 단 + 위 2층 + 앞 바닥 두 줄.
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
    ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { polarbear: 5, moose: 5, poutine: 6, maplesyrup: 2, chickadee: 1 },
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]
// ---- 19 쉬어 가는 목장 (목표 2종류: 푸틴 컵 3 + 하키 퍽 3): 한 층 5x5
const layout19 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { poutine: 7, chickadee: 7, maplesyrup: 4, moose: 3 })

// ---- 20 보스 (대왕 통나무 비버 1 + 푸틴 컵 2 + 하키 퍽 2): 대왕판(상대 1.7) + 둘레 대형 북극곰(1.2배) + 바깥 고리·2층 고리.
const BOSS = { x: -0.8, z: -1.0 }
const layout20 = [
  { id: 'logbeaver', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.5 },
  ...dropAt(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.7, n: 8, y: Y0 }), [[0.4, 0.2]]).map((c) => ({ id: 'polarbear', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.2 })),
  ...bigOf(
    pinned(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.5, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.5, n: 8, start: Math.PI / 8, y: 1.05 + Y0 }),
      ],
      [[-1.9, -1.7, Y0], [-1.9, 0.5, Y0], [-0.5, 1.55, Y0], [1.7, -1.6, Y0], [1.7, -0.2, Y0]],
      'poutine',
      { chickadee: 10, maplesyrup: 2, polarbear: 1 },
      3,
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    'moose',
    1.15,
  ),
]




// ---- fx(얼음 바닥) ----
// Z(x0, x1, z0, z1, friction, y?): 얼음판 한 장 (x0~x1, z0~z1 범위, 월드 좌표). 출구 칸막이는 x ≥ 0.9, z ≥ 0.9 쪽 모서리라 얼음은 왼쪽·뒤쪽에 둔다.
const Z = (x0, x1, z0, z1, friction, y) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, friction, ...(y ? { y } : {}) })
const ICE = (...zones) => ({ type: 'ice', zones })
const fx3 = ICE(Z(-2.9, -0.3, -0.9, 1.6, 0.15)) // 약 19%: 출구 쪽 띠 (밀어 넣기 도움, 조작 없이는 아무 일도 없다)
const fx5 = ICE(Z(-2.9, -0.3, -2.9, -0.6, 0.15), Z(-2.9, -0.3, 0.4, 2.0, 0.15)) // 약 29%
const fx6 = ICE(Z(-2.9, -0.3, -2.9, -0.6, 0.14), Z(0.3, 2.9, -2.9, -1.0, 0.14)) // 약 30%
const fx7 = ICE(Z(-2.9, -0.3, -1.2, 1.4, 0.12), Z(0.5, 2.9, -2.9, -1.4, 0.12)) // 약 29%
const fx9 = ICE(Z(-2.9, -0.3, -2.9, 2.0, 0.12)) // 약 36%: 가운데 큰 판
const fx10 = ICE(Z(-2.9, -0.3, -1.8, 2.0, 0.12), Z(0.3, 2.9, -2.9, -1.4, 0.12)) // 약 39%
const BIG = (f) => ICE(Z(-2.9, -0.3, -2.9, 2.4, f), Z(0.3, 2.9, -2.9, -1.6, f)) // 약 48%
const fx11 = BIG(0.1)
const fx12 = BIG(0.1)
const fx13 = BIG(0.1) // 연못(원통) 아래도 깔려 있다
const fx14 = BIG(0.1)
const RINK = (f) => ICE(Z(-2.9, -0.3, -2.9, 2.9, f), Z(-0.3, 2.9, -2.9, -0.3, f)) // 약 70%: 스케이트장 (출구 앞 1.2 는 비움. 기획서 90% 는 출구 거리 규칙 때문에 70%)
const fx15 = RINK(0.1)
const wide = (f) => ICE(Z(-2.9, -0.6, -2.9, 2.9, f), Z(0.2, 2.9, -2.9, -0.6, f), Z(-0.6, 0.2, -2.9, -0.6, f)) // 약 64%: 출구 앞(1.5)은 얼음 없음
const fx16 = ICE(Z(-2.9, -0.6, -2.9, 2.9, 0.08), Z(0.2, 2.9, -2.9, -0.6, 0.08)) // 약 58%
const fx17 = ICE(Z(-2.75, 0.3, -2.65, -0.4, 0.08, 0.8), Z(-2.9, -0.6, 0.2, 2.9, 0.08)) // 선반 위(왼쪽) + 앞 바닥 왼쪽: 약 55% (바닥 기준 환산)
const fx18 = ICE(Z(-2.75, 0.3, -2.65, -0.4, 0.08, 0.8), Z(-2.9, -0.6, 0.2, 2.9, 0.08), Z(0.2, 2.9, -2.9, -2.7, 0.08)) // 선반 위 + 앞 바닥 왼쪽
const fx19 = ICE(Z(-2.9, -0.6, -2.9, 2.9, 0.1)) // 쉬어 가는 호수: 약 40%, 마찰 0.10 (살짝 덜 미끄럽게)
const fx20 = wide(0.08) // 보스: 약 64%

// 얼음 위 인형은 판 두께만큼 올려 놓는다 (판 속에 박혀 생성되지 않게). finishStages 가 늘린 채움 인형도 포함해 마지막에 한 번에 처리
const liftOnIce = (st) => (st.fx && st.fx.type === 'ice' ? { ...st, layout: st.layout.map((c) => (onIce(st.fx.zones, c.x, c.z, c.y) ? { ...c, y: c.y + ICE_THICK } : c)) } : st)

// ---- 스테이지 목록 ----
// kg = 기준 집게 힘(실제 gripScale = kg x 0.92). 앞쪽은 후하게, 뒤로 갈수록 약하게, 보스가 가장 약함
const m = (product, count) => ({ type: 'collect', product, count })
const g = (product, count) => ({ product, count })
const D = [
  { name: { ko: '숲속 오두막', en: 'Forest Cabin' }, quest: m('poutine', 3), avgTries: 3, kg: 1.25, layout: deconflict(layout1) },
  { name: { ko: '메이플 숲길', en: 'Maple Woods Trail' }, quest: m('chickadee', 4), avgTries: 4, kg: 1.2, layout: deconflict(layout2) },
  { name: { ko: '첫 얼음', en: 'First Ice' }, quest: m('poutine', 2), avgTries: 5, kg: 1.3, layout: deconflict(layout3), fx: fx3 },
  { name: { ko: '눈 언덕길', en: 'Snowy Hillside' }, quest: m('poutine', 4), avgTries: 10, kg: 1.1, layout: deconflict(layout4), props: slope4.props, hubTop: 6.0, settle: 600 },
  { name: { ko: '얼음 마당', en: 'Frozen Yard' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 9, kg: 1.2, layout: dropAt(deconflict(layout5), [[-1.07, 0]], 0.1), fx: fx5 },
  { name: { ko: '하키 연못', en: 'Hockey Pond' }, quest: m('maplesyrup', 3), avgTries: 13, kg: 1.3, productScale: { maplesyrup: 1.15 }, layout: deconflict(layout6), fx: fx6 },
  { name: { ko: '무스 숲길', en: 'Moose Trail' }, quest: m('moose', 3), avgTries: 14, kg: 1.2, layout: deconflict(layout7), fx: fx7 },
  { name: { ko: '눈 담장', en: 'Snow Fence' }, quest: m('maplesyrup', 4), avgTries: 12, kg: 0.95, layout: deconflict(layout8), props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '얼음 언덕', en: 'Icy Hill' }, quest: m('poutine', 3), avgTries: 17, kg: 1.2, layout: dropAt(deconflict(layout9), [[0.51, 0.51], [-0.51, -0.51]], 0.1), fx: fx9, settle: 240 },
  { name: { ko: '쌍둥이 연못', en: 'Twin Ponds' }, goals: [g('maplesyrup', 3), g('chickadee', 3)], avgTries: 16, kg: 0.9, layout: deconflict(layout10), fx: fx10, hubTop: 5.2, settle: 240 },
  { name: { ko: '북극곰 설원', en: 'Polar Bear Snowfield' }, quest: m('polarbear', 3), avgTries: 20, kg: 0.92, layout: dropAt(deconflict(layout11), [[0, 1.07], [-2.14, 2.14]], 0.1), fx: fx11, settle: 240 },
  { name: { ko: '안개 낀 숲길', en: 'Foggy Trail' }, quest: m('moose', 5), avgTries: 22, kg: 0.9, layout: dropAt(deconflict(layout12), [[2.14, 0]], 0.1), fx: fx12, props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '호수 오두막', en: 'Lakeside Cabin' }, goals: [g('poutine', 4), g('polarbear', 3)], avgTries: 20, kg: 0.88, layout: deconflict(layout13), fx: fx13, props: props13, hubTop: 5.4, settle: 600 },
  { name: { ko: '푸틴 광장', en: 'Poutine Plaza' }, quest: m('maplesyrup', 5), avgTries: 25, kg: 0.86, layout: deconflict(layout14), fx: fx14, settle: 240 },
  { name: { ko: '호수 스케이트장', en: 'Lake Rink' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 22, kg: 0.88, layout: deconflict(layout15), fx: fx15, hubTop: 5.6, settle: 240 },
  { name: { ko: '눈 덮인 숲길', en: 'Snowy Forest Path' }, goals: [g('poutine', 3), g('moose', 3), g('maplesyrup', 2)], avgTries: 27, kg: 1.0, layout: deconflict(layout16), fx: fx16, props: props8, hubTop: 5.2, settle: 240 },
  { name: { ko: '통나무 선반', en: 'Log Shelf' }, quest: m('chickadee', 5), avgTries: 26, kg: 0.82, layout: dropAt(deconflict(layout17), [[-1.6, -1.6], [-0.53, -1.6]], 0.1), fx: fx17, props: props17, hubTop: 5.8, settle: 600 },
  { name: { ko: '큰 호수 광장', en: 'Grand Lake Plaza' }, goals: [g('polarbear', 3), g('moose', 3), g('poutine', 3)], avgTries: 30, kg: 1.0, layout: deconflict(layout18), fx: fx18, props: props18, hubTop: 5.8, settle: 600 },
  { name: { ko: '쉬어 가는 호수', en: 'Resting Lake' }, goals: [g('poutine', 3), g('chickadee', 3)], avgTries: 19, kg: 1.2, layout: deconflict(layout19), fx: fx19, hubTop: 5.2, settle: 240 },
  { name: { ko: '보스: 대왕 통나무 비버', en: 'Boss: Giant Log Beaver' }, boss: true, goals: [g('logbeaver', 1), g('poutine', 2), g('chickadee', 2)], avgTries: 81, kg: 0.7, layout: bossPile(dropAt(layout20, [[0.59, -0.43], [-1.37, 0.39]], 0.1), 'logbeaver', 1.25, ['chickadee', 'poutine', 'chickadee'], { n: 3, r: 1.1 }), fx: fx20, hubTop: 6.1, settle: 800 },
]

// 얼음 구조물(props)을 fx.zones 에서 만들어 기존 props(경사·담장·연못·선반)에 더한다. 얼음판은 맨 앞 (그림은 재질별로 합쳐 그린다)
const withIce = (d) => (d.fx && d.fx.type === 'ice' ? { ...d, props: [...iceProps(d.fx.zones), ...(d.props || [])] } : d)

export const STAGES_CANADA = finishStages(
  'ca',
  D.map(({ kg, ...d }) => withIce({ ...d, gripScale: Math.round(kg * GRIP_K * 1000) / 1000 })),
).map(liftOnIce)
