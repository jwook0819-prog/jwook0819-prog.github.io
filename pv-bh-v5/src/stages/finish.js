// 스테이지 목록 마무리 도우미 (새 스테이지·20개 확장용). 나라 파일의 D(데이터 배열)를 게임이 쓰는 스테이지 객체로 바꾼다.
//   STAGES_X = finishStages('xx', D, { gripScale: [1.25, 0.8] })
// 채우는 값: no(1부터) · id('xx-번호') · gripScale(없으면 앞→뒤 선형: 첫 스테이지 from → 마지막 to, 개수가 10이든 20이든 비율로) ·
//           par([올림(avg×0.7), 올림(avg×1.5)]) · clearReward(특별·보스는 큰 값) · props/hubTop/settle 기본값
// d.gripScale 이 있으면 그 값을 그대로 쓴다. 목표는 d.quest 또는 d.goals (stage.js normalizeQuest 가 정규화)
import { CLEAR_REWARD, CLEAR_REWARD_BIG } from '../rules.js?v=39'

// ---- 후반 스테이지 바닥 채우기 (2026-10-25, 사용자 지시: 초반은 잡기 좋게, 후반은 바닥이 꽉 차게) ----
// 목표가 아닌 종류의 인형을 빈 바닥에 더 깐다. 채우는 정도 f: 앞 20% 는 0 → 마지막 번호에서 1 (보스는 이미 빽빽해 제외).
// 무작위 없음: 칸 순서·종류 순환이 모두 정수 규칙. 기존 인형·구조물·벽·출구 칸막이에서 떨어진 칸만 쓴다.
const FILL_START = 0.2
const FILL_STEP = 0.4 // 채움 후보 격자 간격(촘촘히 훑어 남는 자리를 찾는다)
const FILL_MIN_DIST = 0.8 // 기존 인형·다른 채움과의 최소 거리(xz). 인형 지름 약 0.86 이라 거의 붙는다
const FILL_COMPRESS = 0.18 // 마지막 번호에서 배치를 오므리는 비율 (간격 1.07 → 약 0.92)
const FILL_ADD_MAX = 14 // 마지막 번호에서 더 까는 인형 수 상한
const FILL_BOUND = 2.15 // layout.js WALL_GAP
const FILL_EXIT = 0.6 // 출구 칸막이 둘레(x, z 모두 이 값 이상이면 비움)
const FILL_MAX_DOLLS = 70
const FILL_PROP_MARGIN = 1.3
function inProp(x, z, props) {
  for (const p of props) {
    if (p.kind === 'box') {
      // 집게 발 둘레(0.95) 안에 구조물 윗면이 들어오면 발이 구조물에 먼저 닿아 인형에 못 닿는다 → 여유를 발 둘레+α 로
      const ext = p.rotZ ? Math.max(p.size[0], p.size[1]) : p.size[0] // 기울어진 경사판은 가로 길이를 넉넉히
      if (Math.abs(x - p.pos[0]) <= ext / 2 + FILL_PROP_MARGIN && Math.abs(z - p.pos[2]) <= p.size[2] / 2 + FILL_PROP_MARGIN) return true
    } else if (p.kind === 'cylinder') {
      if (Math.hypot(x - p.pos[0], z - p.pos[2]) <= p.r + FILL_PROP_MARGIN) return true
    }
  }
  return false
}
function fillFloor(d, k, n) {
  const layout = d.layout
  if (!layout || d.boss) return layout
  const f = Math.max(0, Math.min(1, (k / Math.max(1, n - 1) - FILL_START) / (1 - FILL_START)))
  if (f <= 0) return layout
  const targets = new Set(d.goals ? d.goals.map((g) => g.product) : d.quest && d.quest.product ? [d.quest.product] : [])
  const ids = [...new Set(layout.map((c) => c.id))].sort()
  const kinds = ids.filter((id) => !targets.has(id))
  if (!kinds.length) return layout
  const props = (d.props || []).filter((p) => p.look !== 'ice') // 얼음판(캐나다, 두께 0.04)은 집게 발을 막지 않고 바닥 채우기에도 영향이 없다
  // 기존 배치는 간격 1.07~1.25 로 이미 칸이 차 있어 끼워 넣을 빈 곳이 없다 → 구조물 없는 스테이지는 배치 전체를 중심 쪽으로 최대 14% 오므려 인형끼리 붙이고, 비는 가장자리를 채운다
  const cs = props.length === 0 ? 1 - FILL_COMPRESS * f : 1
  const base = cs === 1 ? layout : layout.map((c) => ({ ...c, x: c.x * cs, z: c.z * cs }))
  const cand = []
  for (let j = 0, z = -FILL_BOUND; z <= FILL_BOUND + 1e-6; j++, z += FILL_STEP * 0.866) {
    for (let i = 0, x = -FILL_BOUND + (j % 2 ? FILL_STEP / 2 : 0); x <= FILL_BOUND + 1e-6; i++, x += FILL_STEP) {
      // 출구 칸막이 벽 바로 옆은 발이 벽 윗면에 먼저 닿아 못 잡는다 (x·z 어느 쪽으로 붙어도): 출구 구역을 양쪽으로 0.75 넓혀 비운다
      if ((x >= FILL_EXIT - 0.75 && z >= FILL_EXIT) || (x >= FILL_EXIT && z >= FILL_EXIT - 0.75)) continue
      if (inProp(x, z, props)) continue
      cand.push({ x, z, i, j })
    }
  }
  const placed = base.map((c) => [c.x, c.z])
  const want = Math.min(FILL_MAX_DOLLS - base.length, Math.ceil(f * FILL_ADD_MAX))
  const out = base.slice()
  // 후보 순서: 격자 번호의 정수 규칙으로 흩뿌려 한쪽에 몰리지 않게 (i*3+j*5 mod 7 순)
  const order = cand.map((c, idx) => ({ c, key: ((c.i * 3 + c.j * 5) % 7) * 1000 + idx })).sort((a, b) => a.key - b.key)
  let added = 0
  for (const { c } of order) {
    if (added >= want) break
    if (placed.some(([px, pz]) => Math.hypot(px - c.x, pz - c.z) < FILL_MIN_DIST)) continue
    placed.push([c.x, c.z])
    out.push({ id: kinds[added % kinds.length], x: c.x, z: c.z, y: 0.03 + 0.02 * ((c.i + c.j) % 2), yaw: ((c.i * 7 + c.j * 13) % 12) * (Math.PI / 6) })
    added++
  }
  return out
}

// fill: 후반 바닥 자동 채우기(기본 켜짐). 스테이지 10개를 손으로 다 설계한 붐힐마을처럼
// 배치를 데이터에서 그대로 쓰려면 false 로 끈다 (자동 채움은 출구 금지 구역을 모르고 칸을 고른다)
export function finishStages(prefix, D, { gripScale = [1.25, 0.8], fill = true } = {}) {
  const n = D.length
  const [from, to] = gripScale
  return D.map((d, k) => ({
    ...d,
    layout: fill ? fillFloor(d, k, n) : d.layout,
    no: k + 1,
    id: `${prefix}-${k + 1}`,
    gripScale: d.gripScale ?? Math.round((from + ((to - from) * k) / Math.max(1, n - 1)) * 1000) / 1000,
    par: d.par ?? [Math.ceil(d.avgTries * 0.7), Math.ceil(d.avgTries * 1.5)], // [★★★ 이내, ★★ 이내] 판 수
    clearReward: d.special || d.boss ? CLEAR_REWARD_BIG : CLEAR_REWARD,
    props: d.props || [],
    hubTop: d.hubTop || 4.8,
    settle: d.settle || 120,
  }))
}
