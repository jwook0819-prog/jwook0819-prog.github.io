// 뉴질랜드 20스테이지 데이터 (STAGE_RULES.md 형식). 20번이 보스(대왕 키위새). 인형 6종: 뭉치양·키위 열매(달걀형 통째)·꼬마펭귄(작고 매끈)·투아타라(웅크린 몸+꼬리 고리)·카카포(무겁고 둥긂)·키위새(긴 부리).
// 기믹: 산들바람 — 1·2·4·8번을 뺀 모든 스테이지 (src/fx.js wind, 기획서 4-2). fx: { type:'wind', period, gust, dir(도: 0=+x, 90=+z, 출구는 45), strength, drop? }
//   바람은 인형이 아니라 집게에만 작용한다(이동 단계, 16번부터는 하강 중 절반 = drop 0.5). 쥐기·상승·운반 중에는 없다. 3번은 출구 쪽 순풍(돕는 방향), 11번부터 출구 반대쪽(225°)이 섞인다.
//   돌풍 간격은 4초 아래로 내리지 않는다(이동 제한 15초와 겹침). 기획서 15번 '두 방향 교대'는 엔진이 한 스테이지에 풍향 하나만 지원해 한 방향으로 대신했다.
// 배치는 layout.js 의 결정적 함수만 쓴다(무작위 없음). 쉬운 스테이지는 1번 하나뿐.
import { bossPile, gridLayer, ringLayer, assign, pinned, exitZone, makeSlope } from './layout.js?v=21'
import { finishStages } from './finish.js?v=21'

export const NEWZEALAND_NAME = { ko: '뉴질랜드', en: 'New Zealand' }

const Y0 = 0.03
const EX = exitZone(0.6)
const L2 = 0.72 + Y0
const G = 1.07
const G0 = -2 * G
const GRIP_K = 0.92 // 나라 집게 힘 배율: 스테이지별 기준값 kg × 0.92 (바람 체감 보정으로 호주 0.9 보다 조금 후하게)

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
// 투아타라(길쭉)는 가장 가까운 이웃이 x 쪽이면 몸 방향을 z 축으로, z 쪽이면 x 축으로 돌려 옆 인형과 덜 겹치게 한다
function deconflict(layout) {
  const kept = layout.filter((d) => !layout.some((e) => e !== d && e.y < d.y - 0.3 && Math.hypot(e.x - d.x, e.z - d.z) < 0.74))
  return kept.map((d) => {
    if (d.id !== 'tuatara') return d
    let nb = null
    for (const e of kept) if (e !== d && Math.abs(e.y - d.y) < 0.3 && (!nb || Math.hypot(e.x - d.x, e.z - d.z) < Math.hypot(nb.x - d.x, nb.z - d.z))) nb = e
    if (!nb || Math.hypot(nb.x - d.x, nb.z - d.z) > 1.3) return d
    return { ...d, yaw: Math.abs(nb.x - d.x) >= Math.abs(nb.z - d.z) ? 0 : Math.PI / 2 }
  })
}

// ---- 1 양 목장 아침 (쉬움): 1.25 간격 4x4, 출구 쪽 비움 = 12. 뭉치양 5 + 키위 열매 4 + 꼬마펭귄 3. 뭉치양 3개
const layout1 = pinned(
  gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }),
  [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [-1.875, 0.625]],
  'sheep',
  { kiwifruit: 4, penguin: 3 },
)

// ---- 2 키위 과수원: 5x5 = 21. 키위 열매 5 가 근·중·원에 분산, 4개 모으기
const layout2 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, G], [0, -G], [-G, -G], [G, -2 * G], [2 * G, -2 * G]],
  'kiwifruit',
  { sheep: 8, penguin: 4, tuatara: 3 },
  2,
)

// ---- 3 첫 산들바람 (순풍): 벌집 4x4 = 14. 뭉치양 4(패드 위 1) + 키위 열매 4 + 꼬마펭귄 4 + 투아타라 2. 뭉치양 3개
const layout3 = dropAt(
  pinned(
    gridLayer({ x0: -2.05, z0: -2.05, nx: 4, nz: 4, s: 1.14, y: Y0, hex: true, skip: EX }),
    [[-2.0, -0.9], [-0.9, 0.2], [0.2, -2.0], [1.3, -0.9]],
    'sheep',
    { kiwifruit: 4, penguin: 4, tuatara: 2 },
    1,
  ),
  [[0.23, 0.23], [1.37, 0.23]],
)

// ---- 4 언덕길 (10° 경사): 경사 위 15칸. 뭉치양 6 중 4개 (푹신한 털뭉치라 경사에서 잘 안 구르고 잡기 쉬움)
const slope4 = makeSlope(10)
const layout4 = pinned(
  slope4.cells,
  [[-2, -2 * G], [-1, -2 * G], [-2, 0], [-1, G], [0, -G], [0, 2 * G]],
  'sheep',
  { kiwifruit: 4, penguin: 3, tuatara: 2 },
)

// ---- 5 바람개비 마당 (특별): 5x5 = 21 — 아무 인형 5개.
const layout5 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { sheep: 5, kiwifruit: 5, penguin: 4, tuatara: 4, kakapo: 3 })

// ---- 6 펭귄 해안: 중앙 1 + 안쪽 고리 6 + 바깥 고리 12 (출구 쪽 비움). 꼬마펭귄 4, 4개 모으기
// 7-6 은 출구 근처 배치 금지 구역(layout.js EXIT_KEEPOUT) 안의 양 2마리(1.18,0 · 2.03,0.41)를 구역 밖 빈자리로 옮겼다 (개수·종류 그대로, 대표 지시 2026-11-06)
const moveSheep = (layout) => layout.map((c) => {
  if (c.id !== 'sheep') return c
  if (Math.hypot(c.x - 1.18, c.z) < 0.05) return { ...c, x: 1.0, z: -0.3 }
  if (Math.hypot(c.x - 2.03, c.z - 0.41) < 0.05) return { ...c, x: -2.05, z: -0.5 }
  return c
})
const layout6 = moveSheep(pinned(
  [
    ...gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: Y0 }),
    ...ringLayer({ cx: 0, cz: 0, r: 1.2, n: 6, y: Y0, skip: EX }),
    ...ringLayer({ cx: 0, cz: 0, r: 2.1, n: 12, start: 0.2, y: Y0, skip: EX }),
  ],
  [[0, 0], [-1.2, 0], [0, -2.1], [-2.0, 0.6], [-1.5, -1.5]],
  'penguin',
  { sheep: 4, kiwifruit: 4, tuatara: 3 },
  1,
))

// ---- 7 투아타라 숲길: 1층 4x4(1.25 간격) 12 + 2층 3x3 8. 투아타라 5 = 1층 3 + 2층 2, 4개 모으기
const layout7 = [
  ...pinned(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX }), [[-1.875, -1.875, 0], [0.625, -0.625, 0], [-0.625, 0.625, 0]], 'tuatara', { sheep: 5, kiwifruit: 3, penguin: 2 }, 1),
  ...pinned(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX }), [[-1.25, -1.25], [0, 0]], 'tuatara', { sheep: 3, penguin: 2, kakapo: 2 }, 1),
]

// ---- 8 양털 울타리: 세로 담장(x=-0.6)이 뒤쪽을 가르고 인형은 담장 양쪽과 위층에 있다. 꼬마펭귄 4개
const WALL8 = { x: -0.6, z: -1.1, len: 2.4, thick: 0.2, h: 1.17 }
const layout8 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [1.07, -2.14], [0, 1.07]],
    'penguin',
    { sheep: 4, kiwifruit: 4, tuatara: 3 },
    3,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { sheep: 1, penguin: 1, kiwifruit: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 2, y: L2 }), { sheep: 1, penguin: 1 }),
]
const props8 = [{ kind: 'box', pos: [WALL8.x, WALL8.h / 2, WALL8.z], size: [WALL8.thick, WALL8.h, WALL8.len] }]

// ---- 9 바람개비 언덕: 1층 5x5(앞줄 비움) + 2층 체크무늬 7. 뭉치양 5 = 1층 4 + 2층 1, 4개 모으기
const layout9 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || z >= 2 }),
    [[-2 * G, -G, 0], [0, -2 * G, 0], [-G, 0, 0], [2 * G, -G, 0]],
    'sheep',
    { tuatara: 5, penguin: 4, kiwifruit: 3 },
    2,
  ),
  ...pinned(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), [[1.6, -1.6]], 'sheep', { tuatara: 3, penguin: 2, kiwifruit: 2 }, 1),
]

// ---- 10 쌍둥이 목장 (첫 복수 목표 꼬마펭귄 3 + 키위 열매 3): 1층 5x5 가득(21)
const layout10 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { penguin: 7, kiwifruit: 7, sheep: 4, tuatara: 3 })

// ---- 11 카카포 숲: 5x5 = 21. 카카포 4(★3 첫 등장) + 나머지. 3개 모으기
const layout11 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-G, -G], [G, -2 * G], [-2 * G, G], [0, 0]],
  'kakapo',
  { sheep: 6, kiwifruit: 4, penguin: 4, tuatara: 3 },
  2,
)

// ---- 12 안개 숲길: 세로 담장 + 5x5. 투아타라 5 중 5개 모으기
const layout12 = [
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    [[-2.14, 0], [1.07, -1.07], [2.14, -2.14], [-1.07, 1.07], [0, 1.07], [1.07, -2.14]],
    'tuatara',
    { sheep: 4, kiwifruit: 4, penguin: 3, kakapo: 1 },
    2,
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { sheep: 1, penguin: 1, kiwifruit: 1 }),
]

// ---- 13 호수 목장 (목표 2종류: 뭉치양 4 + 카카포 3): 가운데 원통 연못 둘레
const POND = { x: -0.3, z: -0.3, r: 0.7, h: 0.7 }
const farPond = (d) => (x, z) => EX(x, z) || Math.hypot(x - POND.x, z - POND.z) < d
const layout13 = dropAt(
  [
    ...assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: farPond(1.55) }), { sheep: 7, kakapo: 5, penguin: 3, kiwifruit: 3, tuatara: 2 }),
    ...assign(gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: farPond(1.9), keep: (i, j) => (i + j) % 2 === 0 }), { sheep: 2, kakapo: 1, penguin: 1 }),
  ],
  [[1.07, -1.07], [-1.07, 1.07]],
)
const props13 = [{ kind: 'cylinder', pos: [POND.x, POND.h / 2, POND.z], r: POND.r, h: POND.h }]

// ---- 14 펭귄 광장: 5x5 가득 (꼬마펭귄 5개). 꼬마펭귄 8
const layout14 = pinned(
  gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }),
  [[-2.14, -2.14], [0, -2.14], [-1.07, 0], [-2.14, 1.07], [1.07, -1.07], [0, 1.07], [-1.07, -2.14], [1.07, -2.14]],
  'penguin',
  { sheep: 5, kiwifruit: 4, tuatara: 3, kakapo: 1 },
  1,
)

// ---- 15 바람의 언덕 (특별): 세 층. 아무 인형이나 6개.
const layout15 = [
  ...assign(gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: EX, keep: (i, j) => !(i >= 1 && i <= 2 && j >= 1 && j <= 2) }), { sheep: 3, kiwifruit: 3, penguin: 3, tuatara: 2, kakapo: 1 }),
  ...assign(gridLayer({ x0: -1.25, z0: -1.25, nx: 3, nz: 3, s: 1.25, y: L2, skip: EX, keep: (i, j) => (i + j) % 2 === 0 }), { sheep: 1, penguin: 1, tuatara: 1, kakapo: 1 }),
  ...assign(gridLayer({ x0: 0, z0: 0, nx: 1, nz: 1, y: 2 * L2 - Y0 + 0.3 }), { sheep: 1 }),
]

// ---- 16 초록 언덕길 (목표 3종류: 뭉치양 3 + 투아타라 3 + 꼬마펭귄 2): 세로 담장
const layout16 = [
  ...assign(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: (x, z) => EX(x, z) || (Math.abs(x - WALL8.x) < 1.2 && z < WALL8.z + WALL8.len / 2 + 0.2) }),
    { sheep: 5, tuatara: 5, penguin: 4, kiwifruit: 3, kakapo: 2 },
  ),
  ...assign(gridLayer({ x0: -1.6, z0: 1.07, nx: 3, nz: 1, y: L2, skip: EX }), { tuatara: 1, penguin: 1, sheep: 1 }),
  ...assign(gridLayer({ x0: -2.14, z0: -2.14, nx: 1, nz: 1, y: L2 }), { penguin: 1 }),
]

// ---- 17 키위 선반 (키위 열매 5): 넓은 한 단 + 앞 바닥 줄
const SHELF17 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout17 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF17.h + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { kiwifruit: 12, sheep: 3, penguin: 2, tuatara: 1 },
)
const props17 = [{ kind: 'box', pos: [SHELF17.x, SHELF17.h / 2, SHELF17.z], size: [SHELF17.w, SHELF17.h, SHELF17.d] }]

// ---- 18 큰 호수 광장 (목표 3종류: 카카포 3 + 투아타라 3 + 뭉치양 3): 넓은 한 단 + 위 2층 + 앞 바닥 두 줄.
const SHELF18 = { x: -0.6, z: -1.45, w: 4.4, d: 2.5, h: 0.8 }
const layout18 = assign(
  [
    ...gridLayer({ x0: -2.14, z0: -2.14, nx: 4, nz: 2, y: SHELF18.h + Y0 }),
    ...gridLayer({ x0: -1.6, z0: -1.6, nx: 3, nz: 1, y: SHELF18.h + 0.72 + Y0 }),
    ...gridLayer({ x0: G0, z0: 1.0, nx: 5, nz: 2, y: Y0, skip: EX }),
  ],
  { kakapo: 5, tuatara: 5, sheep: 6, penguin: 2, kiwifruit: 1 },
)
const props18 = [{ kind: 'box', pos: [SHELF18.x, SHELF18.h / 2, SHELF18.z], size: [SHELF18.w, SHELF18.h, SHELF18.d] }]
// ---- 19 쉬어 가는 목장 (목표 2종류: 뭉치양 3 + 키위 열매 3): 한 층 5x5
const layout19 = assign(gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: EX }), { sheep: 7, kiwifruit: 7, penguin: 4, tuatara: 3 })

// ---- 20 보스 (대왕 키위새 1 + 뭉치양 2 + 키위 열매 2): 대왕판(상대 1.7) + 둘레 대형 카카포(1.2배) + 바깥 고리·2층 고리.
const BOSS = { x: -0.8, z: -1.0 }
const layout20 = [
  { id: 'kiwibird', x: BOSS.x, z: BOSS.z, y: Y0, yaw: Math.PI / 4, scale: 1.6 },
  ...dropAt(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.7, n: 8, y: Y0 }), [[0.4, 0.2]]).map((c) => ({ id: 'kakapo', x: c.x, z: c.z, y: c.y, yaw: c.yaw, scale: 1.2 })),
  ...bigOf(
    pinned(
      [
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.5, n: 12, start: 0.2, y: Y0, skip: EX }),
        ...ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.5, n: 8, start: Math.PI / 8, y: 1.05 + Y0 }),
      ],
      [[-1.9, -1.7, Y0], [-1.9, 0.5, Y0], [-0.5, 1.55, Y0], [1.7, -1.6, Y0], [1.7, -0.2, Y0]],
      'sheep',
      { kiwifruit: 10, penguin: 2, kakapo: 1 },
      3,
    ),
    [[0.4, -1.9], [-1.9, 0.4]],
    'tuatara',
    1.15,
  ),
]


// ---- fx(산들바람) ----
// W(period, gust, strength, dir, drop?): 돌풍 간격·지속(초), 풍속(m/s), 풍향(도). 출구 방향 45°, 출구 반대 225°, 옆 135°/315°
const W = (period, gust, strength, dir, drop) => ({ type: 'wind', period, gust, strength, dir, ...(drop !== undefined ? { drop } : {}) })
const fx3 = W(7.0, 1.0, 0.25, 45) // 순풍 (출구 쪽)
const fx5 = W(6.5, 1.0, 0.3, 45)
const fx6 = W(6.5, 1.0, 0.3, 135)
const fx7 = W(6.5, 1.0, 0.3, 315)
const fx9 = W(6.0, 1.2, 0.35, 135)
const fx10 = W(6.0, 1.2, 0.35, 315)
const fx11 = W(5.5, 1.2, 0.4, 135)
const fx12 = W(5.5, 1.2, 0.4, 225) // 출구 반대 (첫 등장)
const fx13 = W(5.5, 1.2, 0.4, 315)
const fx14 = W(5.5, 1.2, 0.4, 225)
const fx15 = W(5.0, 1.4, 0.45, 225) // 특별: 바람이 주인공
const fx16 = W(4.5, 1.4, 0.45, 135, 0.5) // 16번부터 하강 중 절반 세기
const fx17 = W(4.5, 1.4, 0.45, 315, 0.5)
const fx18 = W(4.0, 1.4, 0.5, 225, 0.5)
const fx19 = W(4.5, 1.2, 0.4, 135, 0.5) // 쉬어 가는 강
const fx20 = W(4.0, 1.5, 0.5, 225, 0.5)

// ---- 스테이지 목록 ----
// kg = 기준 집게 힘(실제 gripScale = kg x 0.92). 앞쪽은 후하게, 뒤로 갈수록 약하게, 보스가 가장 약함
const m = (product, count) => ({ type: 'collect', product, count })
const g = (product, count) => ({ product, count })
const D = [
  { name: { ko: '양 목장 아침', en: 'Sheep Farm Morning' }, quest: m('sheep', 3), avgTries: 3, kg: 1.25, layout: deconflict(layout1) },
  { name: { ko: '키위 과수원', en: 'Kiwifruit Orchard' }, quest: m('kiwifruit', 4), avgTries: 6, kg: 1.2, layout: deconflict(layout2) },
  { name: { ko: '첫 산들바람', en: 'First Breeze' }, quest: m('sheep', 3), avgTries: 5, kg: 1.15, layout: deconflict(layout3), fx: fx3 },
  { name: { ko: '언덕길', en: 'Hillside Path' }, quest: m('sheep', 4), avgTries: 10, kg: 1.1, layout: deconflict(layout4), props: slope4.props, hubTop: 6.0, settle: 600 },
  { name: { ko: '바람개비 마당', en: 'Pinwheel Yard' }, special: true, quest: { type: 'count', count: 5 }, avgTries: 9, kg: 1.2, layout: dropAt(deconflict(layout5), [[-1.07, 0], [2.14, 0]], 0.1), fx: fx5 },
  { name: { ko: '펭귄 해안', en: 'Penguin Cove' }, quest: m('penguin', 4), avgTries: 13, kg: 1.1, layout: deconflict(layout6), fx: fx6 },
  { name: { ko: '투아타라 숲길', en: 'Tuatara Trail' }, quest: m('tuatara', 4), avgTries: 14, kg: 0.95, layout: deconflict(layout7), fx: fx7 },
  { name: { ko: '양털 울타리', en: 'Wool Fence' }, quest: m('penguin', 4), avgTries: 12, kg: 0.95, layout: deconflict(layout8), props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '바람개비 언덕', en: 'Pinwheel Hill' }, quest: m('sheep', 4), avgTries: 17, kg: 0.92, layout: dropAt(deconflict(layout9), [[0.51, 0.51], [-0.51, -0.51]], 0.1), fx: fx9, settle: 240 },
  { name: { ko: '쌍둥이 목장', en: 'Twin Pasture' }, goals: [g('penguin', 3), g('kiwifruit', 3)], avgTries: 19, kg: 1.0, layout: deconflict(layout10), fx: fx10, hubTop: 5.2, settle: 240 },
  { name: { ko: '카카포 숲', en: 'Kākāpō Forest' }, quest: m('kakapo', 3), avgTries: 20, kg: 0.92, layout: dropAt(deconflict(layout11), [[0, 1.07], [-2.14, 2.14]], 0.1), fx: fx11, settle: 240 },
  { name: { ko: '안개 숲길', en: 'Misty Trail' }, quest: m('tuatara', 5), avgTries: 21, kg: 0.9, layout: dropAt(deconflict(layout12), [[2.14, 0]], 0.1), fx: fx12, props: props8, hubTop: 5.2, settle: 600 },
  { name: { ko: '호수 목장', en: 'Lakeside Pasture' }, goals: [g('sheep', 4), g('kakapo', 3)], avgTries: 20, kg: 0.88, layout: deconflict(layout13), fx: fx13, props: props13, hubTop: 5.4, settle: 600 },
  { name: { ko: '펭귄 광장', en: 'Penguin Plaza' }, quest: m('penguin', 5), avgTries: 24, kg: 0.86, layout: deconflict(layout14), fx: fx14, settle: 240 },
  { name: { ko: '바람의 언덕', en: 'Windy Hill' }, special: true, quest: { type: 'count', count: 6 }, avgTries: 22, kg: 0.88, layout: deconflict(layout15), fx: fx15, hubTop: 5.6, settle: 240 },
  { name: { ko: '초록 언덕길', en: 'Green Hill Trail' }, goals: [g('sheep', 3), g('tuatara', 3), g('penguin', 2)], avgTries: 26, kg: 0.84, layout: deconflict(layout16), fx: fx16, props: props8, hubTop: 5.2, settle: 240 },
  { name: { ko: '키위 선반', en: 'Kiwifruit Shelf' }, quest: m('kiwifruit', 5), avgTries: 25, kg: 0.82, layout: dropAt(deconflict(layout17), [[-1.6, -1.6], [-0.53, -1.6]], 0.1), fx: fx17, props: props17, hubTop: 5.8, settle: 600 },
  { name: { ko: '큰 호수 광장', en: 'Grand Lake Plaza' }, goals: [g('kakapo', 3), g('tuatara', 3), g('sheep', 3)], avgTries: 29, kg: 0.8, layout: deconflict(layout18), fx: fx18, props: props18, hubTop: 5.8, settle: 600 },
  { name: { ko: '쉬어 가는 목장', en: 'Rest Pasture' }, goals: [g('sheep', 3), g('kiwifruit', 3)], avgTries: 24, kg: 0.9, layout: deconflict(layout19), fx: fx19, hubTop: 5.2, settle: 240 },
  { name: { ko: '보스: 대왕 키위새', en: 'Boss: Giant Kiwi Bird' }, boss: true, goals: [g('kiwibird', 1), g('sheep', 2), g('kiwifruit', 2)], avgTries: 76, kg: 0.62, layout: bossPile(dropAt(layout20, [[0.59, -0.43], [-1.37, 0.39]], 0.1), 'kiwibird', 1.25, ['kiwifruit', 'sheep', 'kiwifruit'], { n: 3, r: 1.1 }), fx: fx20, hubTop: 6.1, settle: 800 },
]

export const STAGES_NEWZEALAND = finishStages(
  'nz',
  D.map(({ kg, ...d }) => ({ ...d, gripScale: Math.round(kg * GRIP_K * 1000) / 1000 })),
)
