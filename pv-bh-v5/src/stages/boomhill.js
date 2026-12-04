// 넥슨 붐힐마을 10개 스테이지 데이터 (한 판 더! 붐힐마을 인형뽑기)
// 인형: 캐릭터 7종(다오·배찌·디지니·마리드·케피·우니·로두마니) + 물풍선 5종(클래식·버블·별빛·황금·해적)
//
// 2026-12-04 v38 전면 정비: 붐힐마을이 유일한 세계(10스테이지)가 되면서 예전의 1층 단일 목표 배치를
// 본편 스테이지 규칙(korea.js·layout.js·finish.js)에 맞춰 다시 짰다.
//   1번 튜토리얼(1층 가볍게) → 2~5번 2층·칸막이 벽·경사판·선반 + 2~3개 목표 →
//   6~9번 단차·원형 받침·2단 선반 + 3종 복합 목표 → 10번 대왕 해적 로두마니 보스
//
// 2026-12-04 v39 (사용자 지시): "다양한 물풍선 인형도 섞고, 처음부터 모든 캐릭터 인형이 나오는게 아니라
// 세계지도의 마을마다 메인 캐릭터가 있도록 해. 그리고 기존 게임에 사용했던 기믹을 각 마을에 배치해.
// 첫 마을말고 다음 마을부터 기믹 배치해."
//   → 세계지도 5개 마을이 스테이지 2개씩을 맡고, 마을마다 메인 캐릭터와 등장 인형 풀·기믹이 다르다.
//     1마을 붐힐 광장(1~2, 다오·배찌, 기믹 없음) → 2마을 아케이드 거리(3~4, 디지니·마리드, 리듬 바닥)
//     → 3마을 크레이지파크(5~6, 케피, 깡충 패드) → 4마을 버블 항구(7~8, 우니, 산들바람)
//     → 5마을 해적의 만(9~10, 로두마니, 얼음 바닥)
//   기믹은 본편에서 이미 쓰던 것을 그대로 옮겼다: 리듬 진동 바닥(src/rhythm.js, 브라질),
//   깡충 패드·산들바람·얼음 바닥(src/fx.js, 호주·뉴질랜드·캐나다). 새 기믹 코드는 없다.
// 배치는 layout.js 의 결정적 함수로만 만든다(무작위 없음). 트레이 인형은 모두 정면(yaw 0).
import { gridLayer, ringLayer, pinned, assign, exitZone, withScale, makeSlope, bossPile, inExitKeepout } from './layout.js?v=39'
import { finishStages } from './finish.js?v=39'
import { onIce, iceProps, ICE_THICK } from '../fx.js?v=39'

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

// ================= 1마을 · 붐힐 광장 (스테이지 1~2) =================
// 메인 캐릭터: 다오 & 배찌. 등장 인형: 다오·배찌 + 물풍선(클래식·버블)뿐. 기믹 없음(기본 플레이).

// ---- 1 붐힐 광장 첫 걸음 (튜토리얼): 1.25 간격 4x4 한 층 12개, 목표 다오 2 ----
// 구조물 없이 집게 움직임만 익히는 감 잡기 스테이지. 다오가 앞뒤로 흩어져 있다
const layout1 = faceFront(
  pinned(
    gridLayer({ x0: -1.875, z0: -1.875, nx: 4, nz: 4, s: 1.25, y: Y0, skip: SK }),
    [[-1.875, -1.875], [1.875, -1.875], [-1.875, 0.625]],
    'dao',
    { bazzi: 4, wb_classic: 3, wb_bubble: 2 },
  ),
)

// ---- 2 배찌의 낮잠 공원: 1층 17 + 2층 6, 목표 배찌 3 ----
// 아래 인형 사이에 얹힌 2층 배찌가 낮잠 자리를 만든다. 위층부터 집어 내려와야 한다
const layout2 = faceFront([
  ...pinned(
    gridLayer({ x0: G0, z0: G0, nx: 5, nz: 5, y: Y0, skip: SK }),
    [[-G, G], [0, -G], [G, -2 * G]],
    'bazzi',
    { dao: 6, wb_classic: 4, wb_bubble: 4 },
    2,
  ),
  ...pinned(layer2(), [[-1.605, -1.605]], 'bazzi', { dao: 2, wb_classic: 2, wb_bubble: 1 }, 1),
])

// ================= 2마을 · 아케이드 거리 (스테이지 3~4) =================
// 메인 캐릭터: 디지니 & 마리드. 등장 인형: 디지니·마리드(+다오·배찌 소량) + 물풍선(클래식·버블·별빛)
// 기믹: 리듬 진동 바닥 (브라질에서 쓰던 rhythm). 후반(4번)이 조금 더 빠르고 세다.
const RHYTHM3 = { period: 2.0, strength: 0.34, dir: 'exit' }
const RHYTHM4 = { period: 1.9, strength: 0.4, dir: 'exit' }

// ---- 3 아케이드 거리 입구: 칸막이 벽 + 2층, 목표 디지니 2 + 마리드 1 ----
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
    { dao: 1, bazzi: 1, wb_classic: 3, wb_bubble: 3, wb_star: 2 },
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
    { wb_star: 1, wb_bubble: 1 },
    1,
  ),
])
const props3 = [{ kind: 'box', pos: [WALL3.x, WALL3.h / 2, WALL3.z], size: [WALL3.len, WALL3.h, WALL3.thick] }]

// ---- 4 디지니의 꽃밭 무대: 12° 경사판, 목표 디지니 2 + 마리드 2 ----
// 경사 위에 인형이 가득하다. 리듬 박자에 물풍선이 아래로 굴러 내려오면 잡기 쉬워진다
const slope4 = makeSlope(12)
const layout4 = faceFront(
  pinned(
    slopeCells(slope4),
    [[-2.0, -2 * G], [-1.0, G], [0, -G], [-2.0, G], [-1.0, -2 * G]],
    'marid',
    { dizni: 5, dao: 1, bazzi: 1, wb_classic: 2, wb_bubble: 1, wb_star: 1 },
    0,
  ),
)

// ================= 3마을 · 크레이지파크 (스테이지 5~6) =================
// 메인 캐릭터: 케피. 등장 인형: 케피(+앞 마을의 디지니·마리드 소량) + 물풍선(별빛·황금)
// 기믹: 깡충 패드 (호주에서 쓰던 fx pad). 패드 위 인형이 박자마다 화살표 쪽으로 톡 튄다.
const PAD = (period, lift, pads, fwd = 0.25) => ({ type: 'pad', period, lift, fwd, pads })

// ---- 5 크레이지파크 트램펄린: 뒤쪽 선반(0.6) + 앞바닥 세 줄, 목표 케피 2 + 마리드 1 ----
// 선반 위에는 케피가 앉아 있고, 앞바닥의 큰 케피를 뽑아야 한다. 바닥 패드가 인형을 톡톡 띄운다
const SHELF5 = { z: -1.9, w: 4.6, d: 1.0, h: 0.6 }
const layout5 = withScale(
  faceFront([
    // 선반 위: 캐릭터와 물풍선이 섞여 앉는다 (집게가 위에서 바로 내려오는 자리)
    ...assign(rowOn(SHELF5.z, SHELF5.h, { x0: -1.7, nx: 4 }), { kephi: 1, marid: 1, wb_gold: 1, wb_star: 1 }),
    // 선반 바로 앞 줄은 캐릭터만: 키가 작은 물풍선은 선반에 발이 먼저 닿아 못 잡는다
    ...pinned(gridLayer({ x0: G0, z0: -0.5, nx: 5, nz: 1, y: Y0, skip: SK }), [[-2 * G, -0.5], [0, -0.5]], 'kephi', { dizni: 2, marid: 1 }, 1),
    // 앞바닥 두 줄: 물풍선이 굴러다니는 자리
    ...assign(gridLayer({ x0: G0, z0: 0.6, nx: 3, nz: 1, y: Y0, skip: SK }), { kephi: 1, wb_star: 1, wb_gold: 1 }),
    ...assign(gridLayer({ x0: G0, z0: 1.9, nx: 3, nz: 1, y: Y0, skip: SK }), { marid: 1, wb_star: 1, wb_gold: 1 }),
  ]),
  { kephi: 1.2 },
)
const props5 = [shelf(0, SHELF5.z, SHELF5.w, SHELF5.d, SHELF5.h)]
// 패드는 출구에서 떨어진 앞바닥 왼쪽에 둔다(출구 칸막이 여유 1.2 이상, 화살표는 출구 반대 = 잡기 방해)
const fx5 = PAD(2.8, 1.15, [{ x: -1.45, z: 1.15, r: 0.85, dir: 'away' }])

// ---- 6 케피의 장난감 창고: 2단 계단 + 큰 디지니 방해물, 목표 케피 2 + 디지니 1 + 마리드 1 ----
// 계단 0.55 / 1.1 위와 바닥에 목표가 나뉘어 있다. 큰 디지니가 앞줄을 막는다
const STEPS6 = [
  { z: 0.0, h: 0.55, depth: 1.2 },
  { z: -1.2, h: 1.1, depth: 1.2 },
]
const layout6 = withScale(
  faceFront([
    // 맨 위 계단: 캐릭터 + 물풍선
    ...assign(rowOn(STEPS6[1].z, STEPS6[1].h), { kephi: 2, dizni: 1, marid: 1, wb_star: 1 }),
    // 가운데 계단
    ...assign(rowOn(STEPS6[0].z, STEPS6[0].h, { x0: G0, nx: 3 }), { kephi: 1, dizni: 1, marid: 1 }),
    // 앞바닥 두 줄: 낮은 줄은 캐릭터, 맨 앞줄은 물풍선
    ...assign(gridLayer({ x0: G0, z0: 1.1, nx: 3, nz: 1, y: Y0, skip: SK }), { dizni: 1, marid: 1, kephi: 1 }),
    ...assign(gridLayer({ x0: G0, z0: 2.15, nx: 3, nz: 1, y: Y0, skip: SK }), { wb_gold: 1, wb_star: 1 }),
    // 가운데 계단 위에 얹은 한 겹 (아래 인형 어깨에 걸린다)
    ...assign(
      stackOn(
        [
          [-1.605, STEPS6[0].z],
          [-0.535, STEPS6[0].z],
        ],
        STEPS6[0].h,
        1.5,
      ),
      { marid: 1, dizni: 1 },
    ),
  ]),
  { dizni: 1.25 },
)
const props6 = STEPS6.map((s) => shelf(0, s.z, 5.8, s.depth, s.h))
const fx6 = PAD(2.6, 1.2, [{ x: -1.5, z: 1.55, r: 0.82, dir: 'away' }])

// ================= 4마을 · 버블 항구 (스테이지 7~8) =================
// 메인 캐릭터: 우니. 등장 인형: 우니(+앞 마을의 케피·마리드 소량) + 물풍선(클래식·버블·별빛·황금)
// 기믹: 바닷바람 돌풍 (뉴질랜드에서 쓰던 fx wind). 풍향 자루가 부풀면 집게가 밀린다.
const WIND = (period, gust, strength, dir, drop) => ({ type: 'wind', period, gust, strength, dir, ...(drop !== undefined ? { drop } : {}) })
const fx7 = WIND(6.0, 1.0, 0.3, 135) // 옆에서 부는 바닷바람
const fx8 = WIND(5.5, 1.2, 0.4, 315, 0.5) // 하강 중에는 절반 세기

// ---- 7 버블 항구 부두: 원형 받침(분수대) + 둘레 고리, 목표 우니 2 + 마리드 1 ----
// 가운데 원통 위에는 물풍선이 잔뜩, 둘레 고리를 따라 캐릭터가 감싼다
const POND7 = { x: -0.35, z: -0.35, r: 1.2, h: 0.55 }
const layout7 = withScale(
  faceFront([
    // 위층: 원형 받침 위는 물풍선 자리 (둘레 구조물이 없어 집게가 바로 내려온다)
    ...assign(
      [{ x: POND7.x, z: POND7.z, y: POND7.h + Y0 }, ...ringLayer({ cx: POND7.x, cz: POND7.z, r: 0.82, n: 5, y: POND7.h + Y0, skip: SK })],
      { wb_classic: 2, wb_bubble: 2, wb_star: 1, wb_gold: 1 },
    ),
    // 둘레 두 겹: 분수대를 감싸는 고리와 바깥 고리 (받침 옆자리는 키 큰 캐릭터)
    ...assign(ringLayer({ cx: POND7.x, cz: POND7.z, r: 1.7, n: 8, y: Y0, skip: SK }), { uni: 4, kephi: 2, marid: 2 }),
    ...assign(ringLayer({ cx: POND7.x, cz: POND7.z, r: 2.05, n: 8, start: Math.PI / 8, y: Y0, skip: SK }), { uni: 2, kephi: 3, marid: 3 }),
  ]),
  // 우니를 1.2배로 키우면 출구 금지 구역을 넘는 칸이 생긴다 → 그 칸만 기본 크기로 둔다
  { uni: 1.2 },
  (c) => !inExitKeepout(c.x, c.z, 1.2),
)
const props7 = [{ kind: 'cylinder', pos: [POND7.x, POND7.h / 2, POND7.z], r: POND7.r, h: POND7.h }]

// ---- 8 버블 아레나: 높은 선반(0.95) + 낮은 단(0.45), 목표 우니 2 + 케피 2 ----
// 높이 다른 두 단이라 집게를 어느 깊이로 내릴지 골라야 한다. 맨 앞줄은 물풍선이 굴러다닌다
const SHELF8 = { z: -2.0, w: 4.6, d: 0.95, h: 0.95 }
const STEP8 = { z: -0.9, w: 4.6, d: 0.95, h: 0.45 }
const layout8 = withScale(
  faceFront([
    // 높은 선반 위: 캐릭터 + 물풍선
    ...assign(rowOn(SHELF8.z, SHELF8.h, { x0: -1.7, nx: 4 }), { uni: 1, kephi: 1, wb_star: 1, wb_gold: 1 }),
    // 낮은 단 위: 캐릭터 (뒤 선반이 0.5 더 높아 물풍선은 발이 막힌다)
    ...assign(rowOn(STEP8.z, STEP8.h, { x0: -1.7, nx: 4 }), { uni: 2, marid: 1, kephi: 1 }),
    // 앞바닥: 첫 줄은 캐릭터, 맨 앞줄은 캐릭터와 물풍선
    ...assign(gridLayer({ x0: G0, z0: 0.4, nx: 3, nz: 1, y: Y0, skip: SK }), { uni: 1, marid: 1 }),
    ...assign(gridLayer({ x0: G0, z0: 1.7, nx: 3, nz: 1, y: Y0, skip: SK }), { kephi: 1, wb_gold: 1 }),
    // 낮은 단 위에 얹은 한 겹 (아래 인형 어깨에 걸린다)
    ...assign(stackOn([[-1.165, STEP8.z]], STEP8.h, 1.4), { wb_bubble: 1 }),
  ]),
  { kephi: 1.2 },
)
const props8 = [shelf(0, SHELF8.z, SHELF8.w, SHELF8.d, SHELF8.h), shelf(0, STEP8.z, STEP8.w, STEP8.d, STEP8.h)]

// ================= 5마을 · 해적의 만 (스테이지 9~10) =================
// 메인 캐릭터: 로두마니. 등장 인형: 로두마니 + 해적 물풍선·황금 물풍선 + 전 캐릭터 혼합
// 기믹: 얼음 바닥 (캐나다에서 쓰던 fx ice). 반짝이는 얼음 위 인형은 쭉 미끄러진다.
// Z(x0, x1, z0, z1, friction): 얼음판 한 장 (출구 칸막이는 x ≥ 0.9, z ≥ 0.9 모서리라 얼음은 왼쪽·뒤쪽에 둔다)
const Z = (x0, x1, z0, z1, friction, y) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, friction, ...(y ? { y } : {}) })
const ICE = (...zones) => ({ type: 'ice', zones })
const fx9 = ICE(Z(-2.9, -0.5, 0.8, 2.2, 0.13)) // 앞바닥 왼쪽 (출구 칸막이 여유 1.4)
const fx10 = ICE(Z(-2.9, -0.6, -2.9, 2.9, 0.09), Z(0.2, 2.9, -2.9, -0.6, 0.09)) // 보스: 바닥 절반 이상

// ---- 9 해적의 만 상륙: 3단 계단 + 큰 다오 방해물, 목표 해적 물풍선 2 + 로두마니 1 ----
// 해적단이 쌓아 올린 세 단. 맨 꼭대기에 해적 물풍선이 몰려 있다
const STEPS9 = [
  { z: 0.15, h: 0.6, depth: 1.1 },
  { z: -0.9, h: 1.2, depth: 1.1 },
  { z: -2.4, h: 1.8, depth: 1.0 },
]
const layout9 = withScale(
  faceFront([
    // 맨 위 단: 해적 물풍선과 황금 물풍선 (뚜껑 없는 자리라 집게가 바로 내려온다)
    ...assign(rowOn(-2.15, STEPS9[2].h), { wb_pirate: 3, wb_gold: 2 }),
    // 가운데 단: 로두마니와 캐릭터
    ...assign(rowOn(STEPS9[1].z, STEPS9[1].h), { lodumani: 2, dizni: 1, marid: 2 }),
    // 낮은 단
    ...assign(rowOn(STEPS9[0].z, STEPS9[0].h, { x0: G0, nx: 3 }), { dizni: 1, marid: 1, kephi: 1 }),
    // 바닥 앞줄 (높은 단 뒤바람을 피해 캐릭터)
    ...assign(gridLayer({ x0: G0, z0: 1.9, nx: 3, nz: 1, y: Y0, skip: SK }), { dao: 1, uni: 1 }),
    // 중간 단 위에 얹은 한 겹
    ...assign(
      stackOn(
        [
          [-1.6, STEPS9[0].z],
          [-0.5, STEPS9[0].z],
        ],
        STEPS9[0].h,
        1.4,
      ),
      { kephi: 1, marid: 1 },
    ),
  ]),
  { dao: 1.2 },
)
const props9 = STEPS9.map((s) => shelf(0, s.z, 5.8, s.depth, s.h))

// ---- 10 대왕 해적 로두마니 (보스): 로두마니 1 + 해적 물풍선 2 + 황금 물풍선 2 ----
// 가운데 대왕판 위에 부하 인형이 올라타고, 둘레는 큰 방해물이 두 겹으로 감싼다
const BOSS = { x: -0.4, z: -0.9 }
const layout10 = withScale(
  faceFront([
    { id: 'lodumani', x: BOSS.x, z: BOSS.z, y: Y0, scale: 1.35 },
    // 보스 바로 뒤: 캐릭터 방해물
    ...assign(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 1.55, n: 8, y: Y0, skip: SK }), { kephi: 2, marid: 2, uni: 2, dizni: 2 }),
    // 둘레 바닥: 캐릭터가 보스를 감싼다
    ...assign(
      gridLayer({
        x0: G0,
        z0: G0,
        nx: 5,
        nz: 5,
        y: Y0,
        skip: (x, z) => SK(x, z) || Math.hypot(x - BOSS.x, z - BOSS.z) < 2.3,
      }),
      { dao: 1, bazzi: 1, dizni: 2, marid: 2, wb_gold: 2 },
    ),
    // 보스보다 높은 곳에 뿌려 두는 해적 물풍선: 떠 있다가 보스 어깨에 걸린다 (목표)
    ...assign(ringLayer({ cx: BOSS.x, cz: BOSS.z, r: 2.0, n: 8, start: 0.6, y: 1.85, skip: SK }), { wb_pirate: 3, wb_gold: 1 }),
  ]),
  { kephi: 1.2, marid: 1.15 },
)
// 보스 위에 부하 인형을 얹어 한 번에 못 뽑게 한다 (목표가 아닌 종류만)
const layout10b = bossPile(layout10, 'lodumani', 1.3, ['dizni', 'wb_star', 'uni'], { n: 3, r: 1.0 })

const STAGES_RAW = [
  {
    name: { ko: '붐힐 광장 첫 걸음', en: 'Boomhill Plaza First Steps' },
    region: 'plaza',
    quest: { type: 'collect', product: 'dao', count: 2 },
    avgTries: 4,
    layout: layout1,
  },
  {
    name: { ko: '배찌의 낮잠 공원', en: "Bazzi's Nap Park" },
    region: 'plaza',
    quest: { type: 'collect', product: 'bazzi', count: 3 },
    avgTries: 6,
    layout: layout2,
    hubTop: 5.4,
  },
  {
    name: { ko: '아케이드 거리 입구', en: 'Arcade Street Gate' },
    region: 'arcade',
    goals: [{ product: 'dizni', count: 2 }, { product: 'marid', count: 1 }],
    avgTries: 8,
    layout: layout3,
    props: props3,
    rhythm: RHYTHM3,
    hubTop: 5.4,
  },
  {
    name: { ko: '디지니의 꽃밭 무대', en: "Dizni's Flower Stage" },
    region: 'arcade',
    goals: [{ product: 'dizni', count: 2 }, { product: 'marid', count: 2 }],
    avgTries: 11,
    layout: layout4,
    props: slope4.props,
    rhythm: RHYTHM4,
    hubTop: 6.0,
    settle: 300,
  },
  {
    name: { ko: '크레이지파크 트램펄린', en: 'Crazy Park Trampoline' },
    region: 'crazy',
    goals: [{ product: 'kephi', count: 2 }, { product: 'marid', count: 1 }],
    avgTries: 14,
    layout: layout5,
    props: props5,
    fx: fx5,
    hubTop: 5.6,
  },
  {
    name: { ko: '케피의 장난감 창고', en: "Kephi's Toy Depot" },
    region: 'crazy',
    goals: [{ product: 'kephi', count: 2 }, { product: 'dizni', count: 1 }, { product: 'marid', count: 1 }],
    avgTries: 17,
    layout: layout6,
    props: props6,
    fx: fx6,
    hubTop: 5.8,
  },
  {
    name: { ko: '버블 항구 부두', en: 'Bubble Harbor Pier' },
    region: 'harbor',
    goals: [{ product: 'uni', count: 2 }, { product: 'marid', count: 1 }],
    avgTries: 20,
    layout: layout7,
    props: props7,
    fx: fx7,
    hubTop: 5.8,
  },
  {
    name: { ko: '버블 아레나', en: 'Bubble Arena' },
    region: 'harbor',
    goals: [{ product: 'uni', count: 2 }, { product: 'kephi', count: 2 }],
    avgTries: 24,
    layout: layout8,
    props: props8,
    fx: fx8,
    hubTop: 6.0,
  },
  {
    name: { ko: '해적의 만 상륙', en: 'Pirate Cove Landing' },
    region: 'pirate',
    goals: [{ product: 'wb_pirate', count: 2 }, { product: 'lodumani', count: 1 }],
    avgTries: 28,
    layout: layout9,
    props: props9,
    fx: fx9,
    hubTop: 6.4,
    settle: 400,
  },
  {
    name: { ko: '대왕 해적 로두마니', en: 'Boss Lodumani' },
    region: 'pirate',
    boss: true,
    goals: [{ product: 'lodumani', count: 1 }, { product: 'wb_pirate', count: 2 }, { product: 'wb_gold', count: 2 }],
    avgTries: 40,
    layout: layout10b,
    fx: fx10,
    hubTop: 6.6,
    settle: 600,
  },
]

// fill: false — 10개 스테이지를 전부 손으로 설계했으므로 후반 바닥 자동 채우기를 끈다
// (자동 채움은 출구 금지 구역과 yaw 0 규칙을 모른다)
const STAGES_FINISHED = finishStages('boomhill', STAGES_RAW, { gripScale: [1.4, 0.95], fill: false })

// 얼음 구조물(props)을 fx.zones 에서 만들어 기존 props(계단·선반·분수대)에 더한다. 얼음판은 맨 앞 (그림은 재질별로 합쳐 그린다)
const withIce = (st) => (st.fx && st.fx.type === 'ice' ? { ...st, props: [...iceProps(st.fx.zones), ...(st.props || [])] } : st)
// 얼음 위 인형은 판 두께만큼 올려 놓는다 (판 속에 박혀 생성되지 않게)
const liftOnIce = (st) => (st.fx && st.fx.type === 'ice' ? { ...st, layout: st.layout.map((c) => (onIce(st.fx.zones, c.x, c.z, c.y) ? { ...c, y: c.y + ICE_THICK } : c)) } : st)

export const STAGES_BOOMHILL = STAGES_FINISHED.map(withIce).map(liftOnIce)
