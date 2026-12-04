// 넥슨 붐힐마을 10개 스테이지 데이터 (한 판 더! 붐힐마을 인형뽑기)
// 다오·배찌·디지니·마리드·케피·우니·로두마니
//
// 2026-12-04 v38 전면 정비: 붐힐마을이 유일한 세계(10스테이지·7종)가 되면서 예전의 1층 단일 목표 배치를
// 본편 스테이지 규칙(korea.js·layout.js·finish.js)에 맞춰 다시 짰다.
//   1번 튜토리얼(1층 가볍게) → 2~5번 2층·칸막이 벽·경사판·선반 + 2~3개 목표 →
//   6~9번 단차·원형 받침·2단 선반 + 3종 복합 목표(3~4개) → 10번 대왕 해적 로두마니 보스
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 트레이 인형은 모두 정면(yaw 0).
import { gridLayer, ringLayer, pinned, assign, exitZone, withScale, makeSlope, bossPile, inExitKeepout } from './layout.js?v=38'
import { finishStages } from './finish.js?v=38'

export const BOOMHILL_NAME = { ko: '붐힐마을', en: 'Boomhill' }

const Y0 = 0.03 // 바닥층 인형 원점 높이
const L2 = 0.75 // 2층(아래 인형 위에 얹히는 층) 높이 — korea.js 와 같은 값
const EXZ = 0.6 // 출구 칸막이 둘레: 이 값 이상인 칸(x, z 모두)은 비운다
const EX = exitZone(EXZ)
// 붐힐은 새로 짜는 스테이지라 출구 근처 배치 금지 구역(check_stages EXIT_KEEPOUT)에 예외가 없다.
// 모든 층의 칸이 이 검사를 함께 지난다.
const SK = (x, z) => EX(x, z) || inExitKeepout(x, z)
const G = 1.07 // 기본 격자 간격
const G0 = -2 * G // 5칸 격자 시작 (-2.14)

// 2026-12-03: 붐힐 인형은 넥슨 공식 GLB라 앞면이 +Z(플레이어 카메라)다.
// 격자·원형 배치의 무작위 yaw(30° 간격)를 그대로 쓰면 절반은 뒷통수를 보여 트레이가 어색하다.
// 트레이에 진열된 인형은 모두 정면을 보게 스폰 yaw 를 0 으로 둔다(집게에 잡히면 물리 회전을 그대로 따른다).
const faceFront = (cells) => cells.map((c) => ({ ...c, yaw: 0 }))

// 2층 칸: 아래층 5x5 격자 사이(반 칸 어긋난 자리)에 얹어 쌓는다.
// keep 으로 체크무늬만 남겨 아래 인형과 엇갈리게 두면 서로 파고들지 않고 어깨에 걸린다
const layer2 = (opts = {}) =>
  gridLayer({ x0: G0 + G / 2, z0: G0 + G / 2, nx: 4, nz: 4, y: L2, skip: SK, keep: (i, j) => (i + j) % 2 === 0, ...opts })
// 지정한 자리에만 2층 칸을 만든다. base = 아래 인형이 서 있는 면의 높이(바닥 0, 단차·선반은 그 윗면)
// 아래 줄과 반 칸(0.535) 어긋난 자리에 얹어야 어깨에 걸려 쌓인다
const stackOn = (pts, base = 0, lift = 1.1) => pts.filter(([x, z]) => !SK(x, z)).map(([x, z]) => ({ x, z, y: base + lift }))

// 경사판 위 칸에서 출구 금지 구역에 걸리는 칸만 걷어낸다 (경사판 자체는 그대로 두고 인형만 안 놓는다)
const slopeCells = (slope) => slope.cells.filter((c) => !SK(c.x, c.z))

// 단차·선반: 가로로 긴 상자 구조물과 그 위에 놓는 한 줄
const shelf = (x, z, w, d, h) => ({ kind: 'box', pos: [x, h / 2, z], size: [w, h, d] })
const rowOn = (z, top, { x0 = G0, nx = 5, s = G } = {}) =>
  gridLayer({ x0, z0: z, nx, nz: 1, s, y: top + Y0, skip: SK })

// ---- 1 붐힐 광장 첫 걸음 (튜토리얼): 1.25 간격 4x4 한 층 12개, 목표 다오 2 ----
// 구조물 없이 집게 움직임만 익히는 감 잡기 스테이지. 다오가 앞뒤로 흩어져 있다
const layout1 = faceFront(
  pinned(
    gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: SK }),
    [[-1.875, -1.875], [1.875, -1.875], [-1.875, 0.625]],
    'dao',
    { bazzi: 5, dizni: 4 },
  ),
)

// ---- 2 배찌의 낮잠 공원: 1층 17 + 2층 6, 목표 배찌 3 ----
// 아래 인형 사이에 얹힌 2층 배찌가 낮잠 자리를 만든다. 위층부터 집어 내려와야 한다
const layout2 = faceFront([
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: SK }),
    [[-G, G], [0, -G], [G, -2 * G]],
    'bazzi',
    { dao: 7, dizni: 4, marid: 3 },
    2,
  ),
  ...pinned(layer2(), [[-1.605, -1.605]], 'bazzi', { dao: 2, dizni: 2, marid: 1 }, 1),
])

// ---- 3 디지니의 꽃밭: 칸막이 벽 + 2층, 목표 디지니 2 + 마리드 2 ----
// 벽(z=-0.3)이 꽃밭을 앞뒤로 가른다. 벽 뒤 깊은 줄에 목표가 숨어 있어 벽 너머로 집어야 한다
const WALL3 = { x: -1.1, z: -0.3, len: 3.6, thick: 0.2, h: 1.17 }
const layout3 = faceFront([
  ...pinned(
    gridLayer({
      x0: G0,
      z0: G0,
      nx: 5,
      nz: 5,
      y: Y0,
      skip: (x, z) => SK(x, z) || (Math.abs(z - WALL3.z) < 0.85 && x < WALL3.x + WALL3.len / 2 + 0.3),
    }),
    [[-2 * G, -2 * G], [-G, -2 * G], [0, -2 * G], [-2 * G, G]],
    'dizni',
    { dao: 4, bazzi: 3, kephi: 2 },
    1,
  ),
  ...pinned(
    stackOn([
      [-1.605, -1.605],
      [-0.535, -1.605],
      [0.535, -1.605],
    ]),
    [[-1.605, -1.605], [-0.535, -1.605], [0.535, -1.605]],
    'marid',
    { dao: 1, kephi: 1 },
    1,
  ),
])
const props3 = [{ kind: 'box', pos: [WALL3.x, WALL3.h / 2, WALL3.z], size: [WALL3.len, WALL3.h, WALL3.thick] }]

// ---- 4 케피의 간식 창고: 12° 경사판, 목표 케피 2 + 우니 2 ----
// 경사 위에 인형이 가득하다. 무거운 케피가 아래로 굴러 내려오면 잡기 쉬워진다
const slope4 = makeSlope(12)
const layout4 = faceFront(
  pinned(
    slopeCells(slope4),
    [[-2.0, -2 * G], [-1.0, G], [0, -G], [-2.0, G], [-1.0, -2 * G]],
    'kephi',
    { uni: 5, dao: 3, bazzi: 2 },
    0,
  ),
)

// ---- 5 마리드의 리본 가게: 뒤쪽 선반(0.6) + 앞바닥 두 줄, 목표 케피 2 + 마리드 1 ----
// 선반 위에는 마리드가 앉아 있고, 앞바닥의 큰 케피를 뽑아야 한다
const SHELF5 = { z: -1.9, w: 4.6, d: 1.0, h: 0.6 }
const layout5 = withScale(
  faceFront(
    pinned(
      [
        ...rowOn(SHELF5.z, SHELF5.h, { x0: -1.7, nx: 4 }),
        ...gridLayer({ x0: G0, z0: -0.5, nx: 5, nz: 1, y: Y0, skip: SK }),
        ...gridLayer({ x0: G0, z0: 0.6, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...gridLayer({ x0: G0, z0: 1.9, nx: 3, nz: 1, y: Y0, skip: SK }),
      ],
      [[-0.63, SHELF5.z, SHELF5.h], [-2 * G, -0.5], [0, -0.5]],
      'marid',
      { kephi: 4, dizni: 4, dao: 3, uni: 3 },
      1,
    ),
  ),
  { kephi: 1.2 },
)
const props5 = [shelf(0, SHELF5.z, SHELF5.w, SHELF5.d, SHELF5.h)]

// ---- 6 아기 우니의 장난감: 2단 계단 + 큰 디지니 방해물, 목표 우니 2 + 다오 1 + 배찌 1 ----
// 계단 0.55 / 1.1 위와 바닥에 목표가 나뉘어 있다. 큰 디지니가 앞줄을 막는다
const STEPS6 = [
  { z: 0.0, h: 0.55, depth: 1.2 },
  { z: -1.2, h: 1.1, depth: 1.2 },
]
const layout6 = withScale(
  faceFront([
    ...pinned(
      [
        ...rowOn(STEPS6[0].z, STEPS6[0].h, { x0: G0, nx: 3 }),
        ...rowOn(STEPS6[1].z, STEPS6[1].h),
        ...gridLayer({ x0: G0, z0: 1.1, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...gridLayer({ x0: G0, z0: 2.15, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...stackOn(
          [
            [-1.605, STEPS6[0].z],
            [-0.535, STEPS6[0].z],
          ],
          STEPS6[0].h,
        ),
      ],
      [[-2 * G, -1.2, STEPS6[1].h], [-G, -1.2, STEPS6[1].h], [-2 * G, 2.15], [0, STEPS6[0].z, STEPS6[0].h]],
      'uni',
      { dao: 4, bazzi: 4, dizni: 3 },
      1,
    ),
  ]),
  { dizni: 1.25 },
)
const props6 = STEPS6.map((s) => shelf(0, s.z, 5.8, s.depth, s.h))

// ---- 7 크레이지파크 물풍선: 원형 받침(분수대) + 둘레 고리, 목표 다오 1 + 배찌 1 + 케피 1 ----
// 가운데 원통 위에 인형이 올라가 있고, 둘레 고리를 따라 바깥 인형이 감싼다
const POND7 = { x: -0.35, z: -0.35, r: 1.2, h: 0.55 }
const layout7 = withScale(
  faceFront([
    // 위층: 분수대 위에 목표 세 종류가 한 마리씩 (잡기 어려운 자리)
    ...assign(
      [{ x: POND7.x, z: POND7.z, y: POND7.h + Y0 }, ...ringLayer({ cx: POND7.x, cz: POND7.z, r: 0.82, n: 5, y: POND7.h + Y0, skip: SK })],
      { dao: 1, bazzi: 1, kephi: 1, marid: 1, dizni: 1, uni: 1 },
    ),
    // 둘레 두 겹: 분수대를 감싸는 고리와 바깥 고리
    ...assign(ringLayer({ cx: POND7.x, cz: POND7.z, r: 1.7, n: 8, y: Y0, skip: SK }), { dao: 1, bazzi: 1, kephi: 1, marid: 2, uni: 2 }),
    ...assign(ringLayer({ cx: POND7.x, cz: POND7.z, r: 2.05, n: 8, start: Math.PI / 8, y: Y0, skip: SK }), { dao: 1, dizni: 2, marid: 1, uni: 1 }),
  ]),
  { uni: 1.2 },
)
const props7 = [{ kind: 'cylinder', pos: [POND7.x, POND7.h / 2, POND7.z], r: POND7.r, h: POND7.h }]

// ---- 8 버블 아레나: 높은 선반(0.95) + 낮은 단(0.45), 목표 디지니 2 + 마리드 1 + 유니 1 ----
// 높이 다른 두 단이라 집게를 어느 깊이로 내릴지 골라야 한다
const SHELF8 = { z: -2.0, w: 4.6, d: 0.95, h: 0.95 }
const STEP8 = { z: -0.9, w: 4.6, d: 0.95, h: 0.45 }
const layout8 = withScale(
  faceFront([
    ...pinned(
      [
        ...rowOn(SHELF8.z, SHELF8.h, { x0: -1.7, nx: 4 }),
        ...rowOn(STEP8.z, STEP8.h, { x0: -1.7, nx: 4 }),
        ...gridLayer({ x0: G0, z0: 0.4, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...gridLayer({ x0: G0, z0: 1.7, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...stackOn([[-1.165, STEP8.z]], STEP8.h, 1.4),
      ],
      [[-1.7, SHELF8.z, SHELF8.h], [0.6, SHELF8.z, SHELF8.h], [-1.7, STEP8.z, STEP8.h], [-2 * G, 1.7]],
      'dizni',
      { marid: 4, uni: 4, dao: 3, kephi: 2 },
      1,
    ),
  ]),
  { kephi: 1.2 },
)
const props8 = [shelf(0, SHELF8.z, SHELF8.w, SHELF8.d, SHELF8.h), shelf(0, STEP8.z, STEP8.w, STEP8.d, STEP8.h)]

// ---- 9 해적단의 기습: 3단 계단 + 큰 다오 방해물, 목표 케피 2 + 우니 1 + 배찌 1 ----
// 해적단이 쌓아 올린 세 단. 맨 꼭대기에 목표가 몰려 있다
const STEPS9 = [
  { z: 0.15, h: 0.6, depth: 1.1 },
  { z: -0.9, h: 1.2, depth: 1.1 },
  { z: -2.4, h: 1.8, depth: 1.0 },
]
const layout9 = withScale(
  faceFront([
    ...pinned(
      [
        ...rowOn(-2.15, STEPS9[2].h),
        ...rowOn(STEPS9[1].z, STEPS9[1].h),
        ...rowOn(STEPS9[0].z, STEPS9[0].h, { x0: G0, nx: 3 }),
        ...gridLayer({ x0: G0, z0: 1.9, nx: 3, nz: 1, y: Y0, skip: SK }),
        ...stackOn(
          [
            [-1.6, STEPS9[0].z],
            [-0.5, STEPS9[0].z],
          ],
          STEPS9[0].h,
          1.4,
        ),
      ],
      [[-2 * G, -2.15, STEPS9[2].h], [-G, -2.15, STEPS9[2].h], [0, -2.15, STEPS9[2].h], [-2 * G, -1.1, STEPS9[1].h], [0, 1.9]],
      'kephi',
      { uni: 4, bazzi: 4, dao: 3, dizni: 2 },
      1,
    ),
  ]),
  { dao: 1.2 },
)
const props9 = STEPS9.map((s) => shelf(0, s.z, 5.8, s.depth, s.h))

// ---- 10 대왕 해적 로두마니 (보스): 로두마니 1 + 다오 2 + 배찌 2 ----
// 가운데 대왕판 위에 부하 인형이 올라타고, 둘레는 큰 방해물이 두 겹으로 감싼다
const BOSS = { x: -0.4, z: -0.9 }
const layout10 = withScale(
  faceFront([
    { id: 'lodumani', x: BOSS.x, z: BOSS.z, y: Y0, scale: 1.35 },
    ...assign(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.55, n: 8, y: Y0, skip: SK }), { kephi: 3, marid: 3, uni: 2 }),
    ...assign(
      gridLayer({
        x0: G0,
        z0: G0,
        nx: 5,
        nz: 5,
        y: Y0,
        skip: (x, z) => SK(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.3,
      }),
      { dao: 5, bazzi: 5, dizni: 4, marid: 2 },
    ),
    ...assign(
      ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: 0.6, y: 1.55, skip: SK }),
      { dao: 1, bazzi: 1, dizni: 1, marid: 1 },
    ),
  ]),
  { kephi: 1.2, marid: 1.15 },
)
// 보스 위에 부하 인형을 얹어 한 번에 못 뽑게 한다 (목표가 아닌 종류만)
const layout10b = bossPile(layout10, 'lodumani', 1.3, ['dizni', 'uni', 'marid'], { n: 3, r: 1.0 })

const STAGES_RAW = [
  {
    name: { ko: '붐힐 광장 첫 걸음', en: 'Boomhill Square' },
    quest: { type: 'collect', product: 'dao', count: 2 },
    avgTries: 4,
    layout: layout1,
  },
  {
    name: { ko: '배찌의 낮잠 공원', en: "Bazzi's Nap Park" },
    quest: { type: 'collect', product: 'bazzi', count: 3 },
    avgTries: 6,
    layout: layout2,
    hubTop: 5.4,
  },
  {
    name: { ko: '디지니의 꽃밭', en: "Dizni's Flower Bed" },
    goals: [{ product: 'dizni', count: 2 }, { product: 'marid', count: 2 }],
    avgTries: 8,
    layout: layout3,
    props: props3,
    hubTop: 5.4,
  },
  {
    name: { ko: '케피의 간식 창고', en: "Kephi's Snack Storage" },
    goals: [{ product: 'kephi', count: 2 }, { product: 'uni', count: 2 }],
    avgTries: 11,
    layout: layout4,
    props: slope4.props,
    hubTop: 6.0,
    settle: 300,
  },
  {
    name: { ko: '마리드의 리본 가게', en: "Marid's Ribbon Shop" },
    goals: [{ product: 'kephi', count: 2 }, { product: 'marid', count: 1 }],
    avgTries: 14,
    layout: layout5,
    props: props5,
    hubTop: 5.6,
  },
  {
    name: { ko: '아기 우니의 장난감', en: "Baby Uni's Toy Box" },
    goals: [{ product: 'uni', count: 2 }, { product: 'dao', count: 1 }, { product: 'bazzi', count: 1 }],
    avgTries: 17,
    layout: layout6,
    props: props6,
    hubTop: 5.8,
  },
  {
    name: { ko: '크레이지파크 물풍선', en: 'Crazy Park Balloons' },
    goals: [{ product: 'dao', count: 1 }, { product: 'bazzi', count: 1 }, { product: 'kephi', count: 1 }],
    avgTries: 20,
    layout: layout7,
    props: props7,
    hubTop: 5.8,
  },
  {
    name: { ko: '버블 아레나', en: 'Bubble Arena' },
    goals: [{ product: 'dizni', count: 2 }, { product: 'marid', count: 1 }, { product: 'uni', count: 1 }],
    avgTries: 24,
    layout: layout8,
    props: props8,
    hubTop: 6.0,
  },
  {
    name: { ko: '해적단의 기습', en: 'Pirates Ambush' },
    goals: [{ product: 'kephi', count: 2 }, { product: 'uni', count: 1 }, { product: 'bazzi', count: 1 }],
    avgTries: 28,
    layout: layout9,
    props: props9,
    hubTop: 6.4,
    settle: 400,
  },
  {
    name: { ko: '대왕 해적 로두마니', en: 'Boss Lodumani' },
    boss: true,
    goals: [{ product: 'lodumani', count: 1 }, { product: 'dao', count: 2 }, { product: 'bazzi', count: 2 }],
    avgTries: 40,
    layout: layout10b,
    hubTop: 6.6,
    settle: 600,
  },
]

// fill: false — 10개 스테이지를 전부 손으로 설계했으므로 후반 바닥 자동 채우기를 끈다
// (자동 채움은 출구 금지 구역과 yaw 0 규칙을 모른다)
export const STAGES_BOOMHILL = finishStages('boomhill', STAGES_RAW, { gripScale: [1.4, 0.95], fill: false })
