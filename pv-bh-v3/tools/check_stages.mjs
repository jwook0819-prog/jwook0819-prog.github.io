// 스테이지 데이터 검사 도구 (물리·브라우저 없이 수 초, 정적 기하만). 나라별 스테이지 담당자는 데이터를 고칠 때마다 한 번 돌린다.
//   실행: node tools/check_stages.mjs            (5개 나라 전부)
//         node tools/check_stages.mjs usa        (한 나라)   /  node tools/check_stages.mjs usa 3   (그 나라 3번만, 자세히)
//   옵션: --verbose 모든 인형의 접근 값까지 출력 / --table 난이도·경제 표만
//   ERROR 가 하나라도 있으면 종료 코드 1. WARN 은 확인·조정 권장.
// 검사 항목: ⓪ fx(깡충 패드 등 기믹 틀) 배치 규칙 ① 스테이지 수·보스 위치·번호 ② 배치 규칙(벽 여유 0.75·인형 80 이하·구조물 속 금지·집게 대기 높이)
//   ③ 도달 가능 여부: 집게를 인형 바로 위에 둘 수 있는가(이동 범위) + 하강 중 발 3개가 구조물·턱에 먼저 닿아 인형 허리까지 못 내려가지 않는가(= 경사 아래 턱 문제)
//   ④ 크기 배율 범위(0.8~1.3, 보스 2.0)와 출구 통과 지름 ⑤ 목표(collect/count/goals)가 도달 가능한 인형 수로 달성 가능한가 ⑥ 난이도 곡선·코인 경제 표 ⑦ 쉬운 스테이지 수(나라당 2개 이하)
import * as C from '../src/config.js'
const BOSS_DIAM_SLACK = 0.2 // 보스 외접 지름 허용 한도 = EXIT_SIZE + 이 값
import { MAX_STAGES } from '../src/rules.js'
import { EXIT_INNER, EXIT_POS } from '../src/machine.js'
import { EXIT_KEEPOUT, inExitKeepout } from '../src/stages/layout.js'
// 출구 근처 배치 금지 구역을 어기지만 이미 만들어져 있어 예외로 두는 기존 스테이지 번호 (2026-11-06). 새 스테이지는 여기에 넣지 말 것. 뉴질랜드 6번은 고쳐서 목록에서 뺐다
const EXIT_LEGACY = {
  korea: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  japan: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  france: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  usa: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  brazil: [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  australia: [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  newzealand: [2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
  canada: [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20],
}
import { HINGE_Y, clampToMoveLimit, MOVE_LIMIT } from '../src/claw.js'
import { PRODUCT_TYPES, PRODUCT_SIZE, productDiameter } from '../src/products.js'
import { getStage, stageCount, STAGE_COUNTRY_IDS } from '../src/stage.js'
import { relScaleOf, DEFAULT_REL_SCALE } from '../src/stageLoad.js'
import { findOverlaps, OVERLAP_TOL } from '../src/stageOverlap.js'
import { hasFx, padDir, hopHeight, HOP_MAX_H, MIN_PERIOD, FX_BUILDERS, WIND_MIN_GAP, WIND_MAX_STRENGTH, WIND_WARN, ICE_EDGE_MIN, ICE_FRICTION_MIN, ICE_FRICTION_MAX, ICE_THICK } from '../src/fx.js'
import { PRICE_NORMAL, PRICE_BOSS, CLEAR_REWARD, CLEAR_REWARD_BIG, STAR_REWARD } from '../src/rules.js'

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const flags = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')))
const only = args[0] && args[0] !== 'all' ? args[0] : null
const onlyNo = Number(args[1]) || 0
if (only && !STAGE_COUNTRY_IDS.includes(only)) {
  console.error(`나라 id 는 ${STAGE_COUNTRY_IDS.join(' | ')} 중 하나`)
  process.exit(2)
}

// ---------- 기준값 ----------
const WALL_MIN = 0.75 // 인형 중심~벽 최소 거리 (layout.js WALL_GAP = 2.15 와 같은 규칙)
const REACH_ERR = 0.65 // 발이 멈춘 높이가 인형 높이의 이 비율보다 위 → 허리까지 못 내려감 (접근 불가)
const REACH_WARN = 0.45
const OFF_ERR = 0.45 // 집게 중심을 인형 중심에 맞출 수 없는 거리 (이동 범위 밖)
const OFF_WARN = 0.15
const MAX_DOLLS = 80
// 집게가 벌어졌을 때 인접한 발 끝 사이 거리 (config 값에서 계산: 약 1.67). 이보다 넓은 인형은 발 사이로 못 들어간다
const tip = C.FINGER_SHAPE[C.FINGER_SHAPE.length - 1]
const TIP_OUT = C.HINGE_RADIUS + tip[0] * Math.cos(C.CLAW_OPEN_ANGLE) - tip[1] * Math.sin(C.CLAW_OPEN_ANGLE)
const FC = Number(process.env.FINGERS) === 4 ? 4 : C.FINGER_COUNT // FINGERS=4 로 4발 집게 기하 점검
const CLAW_SPAN = TIP_OUT * (FC === 4 ? 2 : Math.sqrt(3))

// 권장 평균 판 수(avgTries) 곡선: 20스테이지 기준 (STAGE_RULES.md 5절). 스테이지 수가 다르면 비율로 늘이고 줄인다
const REC_20 = [4, 5, 7, 8, 10, 11, 12, 14, 15, 17, 17, 19, 21, 23, 24, 26, 28, 30, 33] // 1~19번, 보스(20번)는 REC_BOSS
const REC_BOSS = 55
const recAvg = (no, n, boss) => {
  if (boss) return REC_BOSS
  const t = n > 1 ? (no - 1) / Math.max(1, n - 2) : 0
  const x = Math.min(1, t) * (REC_20.length - 1)
  const lo = Math.floor(x)
  return REC_20[lo] + (REC_20[Math.min(lo + 1, REC_20.length - 1)] - REC_20[lo]) * (x - lo)
}

// ---------- 집게 발 기하 ----------
const SAMPLES = [] // 발 모양을 따라 촘촘히 뽑은 점 (허브 중심 기준 dx, dz, 높이 yRel)
for (let i = 0; i < FC; i++) {
  const a = C.FINGER_YAW + (i * Math.PI * 2) / FC - (Number(process.env.CLAWYAW) || 0) * Math.PI / 180
  const th = C.CLAW_OPEN_ANGLE
  for (let k = 0; k < C.FINGER_SHAPE.length - 1; k++) {
    for (let u = 0; u <= 1.0001; u += 0.25) {
      const d = C.FINGER_SHAPE[k][0] + (C.FINGER_SHAPE[k + 1][0] - C.FINGER_SHAPE[k][0]) * u
      const y = C.FINGER_SHAPE[k][1] + (C.FINGER_SHAPE[k + 1][1] - C.FINGER_SHAPE[k][1]) * u
      const out = C.HINGE_RADIUS + d * Math.cos(th) - y * Math.sin(th)
      SAMPLES.push({ dx: out * Math.cos(a), dz: out * Math.sin(a), yRel: HINGE_Y + d * Math.sin(th) + y * Math.cos(th) })
    }
  }
}
const MIN_Y_REL = Math.min(...SAMPLES.map((s) => s.yRel)) // 발 끝 중심의 허브 기준 높이 (약 -1.87)
const PLUNGER_Y_REL = C.PLUNGER_BOTTOM - 0.08 - 0.05 // 플런저 막대 아랫면 (claw.js plungerBot - 반지름)

// ---------- 정적 장애물: 바닥·출구 칸막이·스테이지 구조물 ----------
function boxTopAt(p, x, z) {
  const [px, py, pz] = p.pos
  const [sx, sy, sz] = p.size
  if (Math.abs(z - pz) > sz / 2) return -Infinity
  const ang = p.rotZ || 0
  const c = Math.cos(ang), s = Math.sin(ang)
  const pts = [[-sx / 2, -sy / 2], [sx / 2, -sy / 2], [sx / 2, sy / 2], [-sx / 2, sy / 2]].map(([lx, ly]) => [px + lx * c - ly * s, py + lx * s + ly * c])
  let top = -Infinity
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 4]
    if (x < Math.min(ax, bx) - 1e-9 || x > Math.max(ax, bx) + 1e-9) continue
    if (Math.abs(bx - ax) < 1e-9) top = Math.max(top, ay, by)
    else top = Math.max(top, ay + ((x - ax) * (by - ay)) / (bx - ax))
  }
  return top
}
function topAt(props, x, z) {
  let top = x >= EXIT_INNER && z >= EXIT_INNER ? -1 : 0 // 바닥 (출구 구멍은 통로 바닥 -1)
  if (x >= EXIT_INNER - 0.1 && x <= EXIT_INNER + 0.05 && z >= EXIT_INNER - 0.1) top = Math.max(top, C.PARTITION_HEIGHT) // 출구 칸막이 두 개
  if (z >= EXIT_INNER - 0.1 && z <= EXIT_INNER + 0.05 && x >= EXIT_INNER - 0.1) top = Math.max(top, C.PARTITION_HEIGHT)
  for (const p of props) {
    if (p.kind === 'box') top = Math.max(top, boxTopAt(p, x, z))
    else if (p.kind === 'cylinder' && Math.hypot(x - p.pos[0], z - p.pos[2]) <= p.r) top = Math.max(top, p.pos[1] + p.h / 2)
  }
  return top
}

// 집게 중심을 (x, z) 에 두고 내렸을 때: 발 3개·플런저 중 가장 먼저 구조물에 닿는 높이 → 그때 발 끝 높이
function landing(props, x, z) {
  const m = clampToMoveLimit(x, z)
  let hub = C.HUB_BOTTOM
  for (const s of SAMPLES) hub = Math.max(hub, topAt(props, m.x + s.dx, m.z + s.dz) + C.FINGER_RADIUS - s.yRel)
  hub = Math.max(hub, topAt(props, m.x, m.z) + 0.05 - PLUNGER_Y_REL)
  return { hubY: hub, tipY: hub + MIN_Y_REL, m }
}

// ---------- fx(스테이지 기믹 틀, src/fx.js) 정적 검사 ----------
const FX_EDGE_MIN = 1.2 // 패드 가장자리 ~ 출구 칸막이 최소 거리
const FX_FACING_MIN = 2.0 // 칸막이를 정면으로 향하는 화살표 패드는 가장자리 ~ 칸막이 이 거리 이상
// 출구 칸막이 = 두 선분: x = EXIT_INNER (z: EXIT_INNER~BIN), z = EXIT_INNER (x: EXIT_INNER~BIN)
const PARTITION = [
  { ax: EXIT_INNER, az: EXIT_INNER, bx: EXIT_INNER, bz: C.BIN },
  { ax: EXIT_INNER, az: EXIT_INNER, bx: C.BIN, bz: EXIT_INNER },
]
const distSeg = (px, pz, s) => {
  const dx = s.bx - s.ax, dz = s.bz - s.az
  const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(px - (s.ax + t * dx), pz - (s.az + t * dz))
}
const distPartition = (px, pz) => Math.min(...PARTITION.map((s) => distSeg(px, pz, s)))
// 패드 중심에서 화살표 방향으로 쏜 반직선이 칸막이에 닿는가
function facesPartition(px, pz, d) {
  if (!d) return false
  const hit = (s) => {
    // 선분 s 와 반직선 (p + t d, t > 0) 교차
    const ex = s.bx - s.ax, ez = s.bz - s.az
    const den = d.dx * ez - d.dz * ex
    if (Math.abs(den) < 1e-9) return false
    const t = ((s.ax - px) * ez - (s.az - pz) * ex) / den
    const u = ((s.ax - px) * d.dz - (s.az - pz) * d.dx) / den
    return t > 0 && u >= 0 && u <= 1
  }
  return PARTITION.some(hit)
}
// wind(산들바람) 정적 검사: 돌풍 사이 쉬는 틈·세기 상한·풍향 범위·예고·하강 배율
function checkWind(fx, E, W) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v)
  if (!num(fx.period) || !num(fx.gust) || !num(fx.dir) || !num(fx.strength)) return E('wind: period·gust·dir·strength 는 모두 숫자여야 함')
  if (!(fx.gust > 0)) E(`wind.gust ${fx.gust} 가 양수가 아님`)
  if (!(fx.period >= fx.gust + WIND_MIN_GAP - 1e-9)) E(`wind.period ${fx.period} < gust ${fx.gust} + ${WIND_MIN_GAP} (돌풍 사이 쉬는 틈 부족)`)
  if (!(fx.period >= MIN_PERIOD)) E(`wind.period ${fx.period} 은 ${MIN_PERIOD}초 이상이어야 함`)
  if (fx.period < 4) W(`wind.period ${fx.period} < 4초 — 기획서: 이동 제한 15초와 겹쳐 4초 아래로 내리지 않는다`)
  if (!(fx.strength > 0) || fx.strength > WIND_MAX_STRENGTH + 1e-9) E(`wind.strength ${fx.strength} 는 0 초과 ${WIND_MAX_STRENGTH} 이하여야 함`)
  if (fx.dir < 0 || fx.dir >= 360) E(`wind.dir ${fx.dir} 은 0 이상 360 미만(도)이어야 함`)
  if (fx.warn !== undefined && !(num(fx.warn) && fx.warn >= 0.4 && fx.warn <= fx.period - fx.gust)) E(`wind.warn ${fx.warn} 은 0.4 이상, period−gust 이하여야 함`)
  if (fx.drop !== undefined && !(num(fx.drop) && fx.drop >= 0 && fx.drop <= 1)) E(`wind.drop ${fx.drop} 은 0~1 이어야 함`)
  if (fx.period - fx.gust < (fx.warn ?? WIND_WARN) - 1e-9) W(`wind 예고(${fx.warn ?? WIND_WARN}초)가 돌풍과 겹침 (쉬는 틈 ${(fx.period - fx.gust).toFixed(2)}초)`)
}
// ice(얼음 바닥) 정적 검사: 판 범위·마찰·출구 거리·겹침·구조물(props)과의 일치·박자 값 없음
// 사각형(x±w/2, z±d/2)과 출구 칸막이 선분 사이 거리 (선분을 촘촘히 찍어 가장 가까운 점을 잰다)
function distRectPartition(q) {
  let best = Infinity
  for (const s of PARTITION) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az)
    for (let i = 0; i <= 200; i++) {
      const px = s.ax + ((s.bx - s.ax) * i) / 200, pz = s.az + ((s.bz - s.az) * i) / 200
      const dx = Math.max(Math.abs(px - q.x) - q.w / 2, 0), dz = Math.max(Math.abs(pz - q.z) - q.d / 2, 0)
      best = Math.min(best, Math.hypot(dx, dz))
    }
    void L
  }
  return best
}
function checkIce(st, E, W) {
  const fx = st.fx
  const zs = fx.zones
  if (!Array.isArray(zs) || !zs.length) return E('ice.zones 가 비어 있음')
  if (fx.period !== undefined) W('ice 는 박자가 없는 상시 기믹인데 period 가 있음 (쓰이지 않음)')
  zs.forEach((q, i) => {
    const tag = `얼음#${i} (${q.x}, ${q.z}, ${q.w}x${q.d})`
    if (![q.x, q.z, q.w, q.d, q.friction].every(Number.isFinite) || !(q.w > 0) || !(q.d > 0)) return E(`${tag} x·z·w·d·friction 값이 이상함`)
    if (q.friction < ICE_FRICTION_MIN - 1e-9 || q.friction > ICE_FRICTION_MAX + 1e-9) E(`${tag} friction ${q.friction} 은 ${ICE_FRICTION_MIN}~${ICE_FRICTION_MAX} 이어야 함`)
    if (Math.abs(q.x) + q.w / 2 > C.BIN + 1e-6 || Math.abs(q.z) + q.d / 2 > C.BIN + 1e-6) E(`${tag} 상자 밖으로 나감 (벽 ${C.BIN})`)
    const edge = distRectPartition(q)
    if (edge < ICE_EDGE_MIN - 1e-6) E(`${tag} 가장자리~출구 칸막이 ${edge.toFixed(2)} < ${ICE_EDGE_MIN} (얼음이 출구에 너무 가까움)`)
    if (st.no >= 16 && edge < 1.4 - 1e-6) W(`${tag} 가장자리~출구 칸막이 ${edge.toFixed(2)} < 1.4 (후반은 출구 앞을 비운다는 기획)`)
    zs.slice(0, i).forEach((r, j) => {
      if ((r.y || 0) !== (q.y || 0)) return
      const ox = Math.min(q.x + q.w / 2, r.x + r.w / 2) - Math.max(q.x - q.w / 2, r.x - r.w / 2)
      const oz = Math.min(q.z + q.d / 2, r.z + r.d / 2) - Math.max(q.z - q.d / 2, r.z - r.d / 2)
      if (ox > 1e-6 && oz > 1e-6) E(`${tag} 가 얼음#${j} 와 겹침`)
    })
    const pr = (st.props || []).filter((p) => p.look === 'ice' && Math.abs(p.pos[0] - q.x) < 1e-6 && Math.abs(p.pos[2] - q.z) < 1e-6 && Math.abs(p.pos[1] - ((q.y || 0) + ICE_THICK / 2)) < 1e-6 && p.friction === q.friction && Math.abs(p.size[0] - q.w) < 1e-6 && Math.abs(p.size[2] - q.d) < 1e-6)
    if (pr.length !== 1) E(`${tag} 에 맞는 얼음 구조물(props look:'ice')이 ${pr.length}개 (1개여야 함)`)
  })
  const iceProps = (st.props || []).filter((p) => p.look === 'ice')
  if (iceProps.length !== zs.length) E(`얼음 구조물 ${iceProps.length}개 ≠ zones ${zs.length}개`)
  const area = zs.filter((q) => !q.y).reduce((a, q) => a + q.w * q.d, 0)
  infoIce.push(`${st.displayId} 얼음 ${zs.length}장 ${(area / (2 * C.BIN) ** 2 * 100).toFixed(0)}%(바닥) 마찰 ${zs[0].friction}`)
}
const infoIce = []
function checkFx(st, E, W) {
  const fx = st.fx
  if (!hasFx(fx)) return E(`fx.type '${fx.type}' 은(는) 구현되지 않음 (구현: ${Object.keys(FX_BUILDERS).join(', ')})`)
  if (fx.type === 'wind') return checkWind(fx, E, W)
  if (fx.type === 'ice') return checkIce(st, E, W)
  if (fx.type !== 'pad') return
  if (!(fx.period >= MIN_PERIOD)) E(`fx.period ${fx.period} 은 ${MIN_PERIOD}초 이상이어야 함 (번쩍임 초당 3회 이하)`)
  if (!(fx.lift > 0)) E(`fx.lift ${fx.lift} 가 양수가 아님`)
  if (!Array.isArray(fx.pads) || !fx.pads.length) return E('fx.pads 가 비어 있음')
  fx.pads.forEach((p, i) => {
    const tag = `패드#${i} (${p.x}, ${p.z}, r ${p.r})`
    if (![p.x, p.z, p.r].every(Number.isFinite) || !(p.r > 0)) return E(`${tag} x·z·r 값이 이상함`)
    if (!(typeof p.dir === 'number' || p.dir === 'exit' || p.dir === 'away')) E(`${tag} dir '${p.dir}' 은 각도(도)·'exit'·'away' 중 하나여야 함`)
    // 상자 안: 원 전체가 벽 안쪽(|x|,|z| ≤ BIN)에 있어야 함
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) + p.r > C.BIN + 1e-6) E(`${tag} 상자 밖으로 나감 (벽 ${C.BIN})`)
    // 출구 구역(칸막이 안쪽) 안에 중심이 있으면 안 됨
    if (p.x >= EXIT_INNER && p.z >= EXIT_INNER) E(`${tag} 중심이 출구 안에 있음`)
    const edge = distPartition(p.x, p.z) - p.r
    if (edge < FX_EDGE_MIN - 1e-6) E(`${tag} 가장자리~출구 칸막이 ${edge.toFixed(2)} < ${FX_EDGE_MIN}`)
    const d = padDir(p)
    if (d && facesPartition(p.x, p.z, d) && edge < FX_FACING_MIN - 1e-6) E(`${tag} 화살표가 칸막이를 정면으로 향하는데 가장자리~칸막이 ${edge.toFixed(2)} < ${FX_FACING_MIN}`)
    const lift = p.lift ?? fx.lift
    const h = hopHeight(lift)
    if (h > HOP_MAX_H + 1e-9) E(`${tag} lift ${lift} → 튀는 높이 ${h.toFixed(3)} > ${HOP_MAX_H}`)
    fx.pads.slice(0, i).forEach((q, j) => {
      const dist = Math.hypot(p.x - q.x, p.z - q.z)
      if (dist < p.r + q.r) W(`${tag} 가 패드#${j} 와 겹침 (중심 거리 ${dist.toFixed(2)} < ${(p.r + q.r).toFixed(2)}) — 겹친 곳은 앞쪽 패드만 적용됨`)
    })
  })
}

// ---------- 스테이지 한 개 검사 ----------
const errs = []
const warns = []
const rows = []
let verboseLines = []

function checkStage(cid, no) {
  const st = getStage(cid, no)
  const id = st.displayId
  const E = (msg) => errs.push(`[${id}] ${msg}`)
  const W = (msg) => warns.push(`[${id}] ${msg}`)
  const props = st.props || []
  const layout = st.layout
  const q = st.quest
  const boss = !!st.boss
  if (!q) E('quest 또는 goals 가 없음')
  if (layout.length > MAX_DOLLS) E(`인형 ${layout.length}개 (최대 ${MAX_DOLLS})`)
  if (!layout.length) E('인형이 없음')
  // 출구 근처 배치 금지 (2026-11-06 대표 지시): 새 스테이지는 위반 시 ERROR. 이미 만들어진 기존 스테이지(EXIT_LEGACY)는 WARN 만
  {
    const inZone = layout.filter((c) => inExitKeepout(c.x, c.z, c.scale ?? 1))
    if (inZone.length) {
      const msg = `출구 근처 배치 금지 구역(출구 정사각형에서 ${EXIT_KEEPOUT} 이내) 안 인형 ${inZone.length}개: ${inZone.slice(0, 4).map((c) => `${c.id}(${c.x.toFixed(2)},${c.z.toFixed(2)})`).join(' ')}`
      if (EXIT_LEGACY[cid]?.includes(no)) W(msg + ' [기존 스테이지: 예외]')
      else E(msg)
    }
  }

  const goalIds = new Set(q ? (q.type === 'collect' ? [q.product] : q.type === 'goals' ? q.goals.map((g) => g.product) : []) : [])
  // 인형별
  let reachableOk = 0
  const okById = {}
  const totalById = {}
  let minNeighbor = Infinity
  let stacked = 0
  let maxTop = 0
  const bad = []
  layout.forEach((L, k) => {
    const type = PRODUCT_TYPES[L.id]
    if (!type) return E(`알 수 없는 상품 id '${L.id}'`)
    totalById[L.id] = (totalById[L.id] || 0) + 1
    const rawRel = L.scale ?? (st.productScale?.[L.id] ?? 1) * (DEFAULT_REL_SCALE[L.id] ?? 1)
    const rel = relScaleOf(st, L)
    if (Math.abs(rel - rawRel) > 1e-6) W(`${L.id}#${k} 크기 ${rawRel} → ${rel.toFixed(2)} 로 보정됨 (허용 0.8~${boss ? 2.0 : 1.3} · 출구 지름 가드)`)
    const abs = rel * PRODUCT_SIZE
    const h = type.top * abs
    maxTop = Math.max(maxTop, L.y + h)
    // 출구 통과 지름 (일반 스테이지만 ERROR. 보스는 날개·팔이 지름 계산에 크게 잡히므로 정보만)
    const diam = productDiameter(L.id) * abs
    if (!boss && diam > C.EXIT_SIZE - 0.1 + 1e-6) E(`${L.id}#${k} 지름 ${diam.toFixed(2)} 가 출구(${C.EXIT_SIZE})를 못 지남`)
    else if (!boss && diam > CLAW_SPAN - 0.1) W(`${L.id}#${k} 지름 ${diam.toFixed(2)} 가 집게 발 사이 ${CLAW_SPAN.toFixed(2)} 에 가까움`)
    // 보스 출구 지름 가드 (guardScale 이 보스를 건너뛰므로 여기서 따로 검사, QA-001): 대왕판(등급 4)의 최대 외접 지름이 출구+BOSS_DIAM_SLACK 이하여야 한다.
    //  외접 지름은 날개·팔 끝을 다 감싸는 원이라 실제 통과폭보다 크게 나오므로 출구(EXIT_SIZE)보다 약간 큰 값까지 허용한다 (tools/test_exit.mjs 로 통과율 확인)
    if (boss && type.grade === 4 && goalIds.has(L.id) && diam > C.EXIT_SIZE + BOSS_DIAM_SLACK + 1e-6) E(`보스 ${L.id}#${k} 외접 지름 ${diam.toFixed(2)} 가 출구(${C.EXIT_SIZE}) + ${BOSS_DIAM_SLACK} 보다 큼 — 보스 배율을 줄일 것`)
    // 벽 여유 (보스 스테이지의 대형 방해물도 같은 중심 규칙)
    const wall = C.BIN - Math.max(Math.abs(L.x), Math.abs(L.z))
    if (wall < WALL_MIN - 1e-6) E(`${L.id}#${k} (${L.x.toFixed(2)}, ${L.z.toFixed(2)}) 벽 여유 ${wall.toFixed(2)} < ${WALL_MIN}`)
    // 이웃 간격
    for (let j = 0; j < k; j++) if (Math.abs(layout[j].y - L.y) < 0.4) minNeighbor = Math.min(minNeighbor, Math.hypot(layout[j].x - L.x, layout[j].z - L.z))
    // 구조물과 받침
    const support = topAt(props, L.x, L.z)
    if (support - L.y > 0.15) E(`${L.id}#${k} (${L.x.toFixed(2)}, ${L.z.toFixed(2)}) 구조물 속에 놓임 (바닥 ${support.toFixed(2)} > y ${L.y.toFixed(2)})`)
    const onPropOrFloor = L.y - support < 0.3
    if (!onPropOrFloor) stacked++
    // 도달 가능성: ① 집게 중심 맞춤 ② 발이 구조물에 막혀 허리 높이까지 못 내려감
    const { tipY, m } = landing(props, L.x, L.z)
    const off = Math.hypot(m.x - L.x, m.z - L.z)
    const need = tipY - L.y // 발 끝이 인형 바닥보다 얼마나 위에서 멈추는가 (구조물 때문에)
    const frac = need / h
    let verdict = 'ok'
    if (off > OFF_ERR) verdict = 'ERR-off'
    else if (onPropOrFloor && frac > REACH_ERR) verdict = 'ERR-reach'
    else if (off > OFF_WARN) verdict = 'warn-off'
    else if (onPropOrFloor && frac > REACH_WARN) verdict = 'warn-reach'
    const tag = `${L.id}#${k} (${L.x.toFixed(2)}, ${L.z.toFixed(2)}, y ${L.y.toFixed(2)})`
    // 목표 상품이 닿지 못하면 ERROR (플레이어가 속는다), 목표가 아닌 인형이면 WARN('죽은 인형': 방해물로는 남지만 새 스테이지는 만들지 말 것)
    const dead = (msg) => (goalIds.has(L.id) ? E(`${msg} [목표 상품]`) : W(`${msg} [목표 아님 · 죽은 인형]`))
    if (verdict === 'ERR-off') {
      dead(`${tag} 집게 중심을 ${off.toFixed(2)} 만큼 못 맞춤 (이동 범위 x ${MOVE_LIMIT.minX.toFixed(2)}~${MOVE_LIMIT.maxX.toFixed(2)}, z ${MOVE_LIMIT.minZ.toFixed(2)}~${MOVE_LIMIT.maxZ.toFixed(2)})`)
      bad.push(k)
    } else if (verdict === 'ERR-reach') {
      dead(`${tag} 접근 불가: 발이 구조물·턱에 먼저 닿아 발 끝이 인형 바닥보다 ${need.toFixed(2)} 위(인형 높이의 ${(frac * 100).toFixed(0)}%)에서 멈춤`)
      bad.push(k)
    } else if (verdict === 'warn-off') W(`${tag} 집게 중심이 ${off.toFixed(2)} 비껴감`)
    else if (verdict === 'warn-reach') W(`${tag} 발이 인형 높이의 ${(frac * 100).toFixed(0)}% 위에서 멈춤 (구조물이 발을 막음)`)
    if (verdict.startsWith('ERR')) return
    okById[L.id] = (okById[L.id] || 0) + 1
    reachableOk++
    if (flags.has('--verbose')) verboseLines.push(`   [${id}] ${tag} 집게(${m.x.toFixed(2)}, ${m.z.toFixed(2)}) 발끝 ${tipY.toFixed(2)} 위 ${(frac * 100).toFixed(0)}% ${verdict}`)
  })
  // 초기 배치 인형 간 겹침 (시각 크기 기준 침투 깊이). 로더(stageLoad.js resolveSpawnY)가 생성 높이를 올려 풀지만, 배치 자체를 고치는 게 좋다
  {
    const ov = findOverlaps(layout, layout.map((L) => relScaleOf(st, L)))
    for (const o of ov) {
      const a = layout[o.i], b = layout[o.j]
      W(`초기 겹침 ${a.id}#${o.i} (${a.x.toFixed(2)}, ${a.z.toFixed(2)}, y ${a.y.toFixed(2)}) ↔ ${b.id}#${o.j} (${b.x.toFixed(2)}, ${b.z.toFixed(2)}, y ${b.y.toFixed(2)}) 침투 ${o.pen.toFixed(2)} (> ${OVERLAP_TOL}) · 로더가 위로 올려 생성`)
    }
  }
  if (maxTop > st.hubTop - 1.9 + 0.05) W(`더미 최고 높이 ${maxTop.toFixed(2)} 가 집게 발끝(대기 ${st.hubTop} - 1.9 = ${(st.hubTop - 1.9).toFixed(2)})보다 높음 (이동 중 닿을 수 있음 — hubTop 을 올리세요)`)

  if (bad.length > layout.length * 0.35) E(`닿을 수 없는 인형이 ${bad.length}/${layout.length} (35% 초과)`)
  // 목표 달성 가능성
  const goalList = q ? (q.type === 'collect' ? [{ product: q.product, count: q.count }] : q.type === 'goals' ? q.goals : []) : []
  for (const g of goalList) {
    if (!PRODUCT_TYPES[g.product]) E(`목표 상품 '${g.product}' 가 없음`)
    else if ((okById[g.product] || 0) < g.count) E(`목표 ${g.product} ${g.count}개인데 도달 가능한 인형은 ${okById[g.product] || 0}개 (배치 ${totalById[g.product] || 0}개)`)
    else if ((okById[g.product] || 0) < g.count + 1 && !boss) W(`목표 ${g.product} ${g.count}개에 여유 인형이 없음 (도달 가능 ${okById[g.product]}개)`)
  }
  if (q && q.type === 'goals') {
    if (q.goals.length < 2 || q.goals.length > 3) W(`goals 종류 ${q.goals.length}개 (권장 2~3종류)`)
    if (new Set(q.goals.map((g) => g.product)).size !== q.goals.length) E('goals 에 같은 상품이 두 번 들어 있음')
  }
  if (q && q.type === 'count' && reachableOk < q.count) E(`목표 ${q.count}개인데 도달 가능한 인형은 ${reachableOk}개`)
  if (st.productScale) for (const k of Object.keys(st.productScale)) if (!totalById[k]) W(`productScale 의 ${k} 는 이 스테이지 배치에 없음`)
  if (!Array.isArray(st.par) || st.par.length !== 2 || !(st.par[0] <= st.par[1])) E(`par ${JSON.stringify(st.par)} 이 [3성 이내, 2성 이내] 형식이 아님`)

  if (st.fx) checkFx(st, E, W)

  const price = boss ? PRICE_BOSS : PRICE_NORMAL
  const easy = !props.length && !stacked && layout.length <= 16 && minNeighbor >= 1.2 && !layout.some((L) => L.scale) && !st.productScale && !boss && !st.special
  rows.push({ no, id, name: st.name.ko, dolls: layout.length, goal: q ? q.count : 0, kinds: goalList.length || (q && q.type === 'count' ? 0 : 1), avg: st.avgTries, par: st.par, price, boss, special: !!st.special, easy, minNeighbor, reach: `${reachableOk}/${layout.length}`, clear: st.clearReward ?? (boss || st.special ? CLEAR_REWARD_BIG : CLEAR_REWARD), type: q ? q.type : '?' })
}

// ---------- 나라 단위 ----------
function checkCountry(cid) {
  const n = stageCount(cid)
  const E = (msg) => errs.push(`[${cid}] ${msg}`)
  const W = (msg) => warns.push(`[${cid}] ${msg}`)
  if (n < 1 || n > MAX_STAGES) E(`스테이지 수 ${n} (1~${MAX_STAGES})`)
  const start = rows.length
  const nos = onlyNo ? [onlyNo] : Array.from({ length: n }, (_, i) => i + 1)
  for (const no of nos) {
    if (no < 1 || no > n) {
      E(`${no}번 스테이지가 없음 (1~${n})`)
      continue
    }
    checkStage(cid, no)
  }
  const mine = rows.slice(start)
  if (onlyNo) return
  // 번호·보스
  for (let no = 1; no <= n; no++) {
    const st = getStage(cid, no)
    if (st.no !== no) E(`${no}번 데이터의 no 가 ${st.no}`)
    if (!!st.boss !== (no === n)) E(`${no}번 boss=${!!st.boss}: 보스는 마지막(${n}번) 하나뿐이어야 함`)
  }
  const easyN = mine.filter((r) => r.easy).length
  if (easyN > 2) E(`'쉬운 스테이지'(구조물 없음·인형 16 이하·전부 간격 1.2 이상) ${easyN}개: ${mine.filter((r) => r.easy).map((r) => r.id).join(', ')} — 나라당 2개 이하`)
  for (let i = 1; i < mine.length; i++) {
    const a = mine[i - 1], b = mine[i]
    if (!b.boss && b.avg + 4 < a.avg) W(`[${b.id}] avgTries ${b.avg} 가 앞 스테이지(${a.avg})보다 4 넘게 낮음`)
  }
  for (const r of mine) {
    const rec = recAvg(r.no, n, r.boss)
    if (r.avg < rec * 0.6 || r.avg > rec * 1.6) warns.push(`[${r.id}] avgTries ${r.avg} (권장 약 ${rec.toFixed(0)})`)
  }
}

const countries = only ? [only] : STAGE_COUNTRY_IDS
for (const cid of countries) checkCountry(cid)

// ---------- 출력 ----------
const pad = (v, n) => String(v).padEnd(n)
const padL = (v, n) => String(v).padStart(n)
for (const cid of countries) {
  const mine = rows.filter((r) => r.id.startsWith(`${STAGE_COUNTRY_IDS.indexOf(cid) + 1}-`))
  if (!mine.length) continue
  console.log(`\n=== ${cid} (${stageCount(cid)}개) ===`)
  console.log(`${pad('번호', 6)}${pad('이름', 18)}${padL('인형', 4)}${padL('목표', 5)}${padL('종', 3)}${padL('avg', 5)}${padL('par', 8)}${padL('1판', 4)}${padL('도달', 7)}${padL('최소간격', 9)}  비고`)
  for (const r of mine) {
    const note = [r.boss ? '보스' : '', r.special ? '특별' : '', r.easy ? '쉬움' : '', r.type === 'goals' ? '복수목표' : r.type === 'count' ? '아무거나' : ''].filter(Boolean).join(' ')
    console.log(`${pad(r.id, 6)}${pad(r.name.slice(0, 14), 18)}${padL(r.dolls, 4)}${padL(r.goal, 5)}${padL(r.kinds, 3)}${padL(r.avg, 5)}${padL(`${r.par[0]}/${r.par[1]}`, 8)}${padL(r.price, 4)}${padL(r.reach, 7)}${padL(Number.isFinite(r.minNeighbor) ? r.minNeighbor.toFixed(2) : '-', 9)}  ${note}`)
  }
  const plays = mine.reduce((a, r) => a + r.avg, 0)
  const cost = mine.reduce((a, r) => a + r.avg * r.price, 0)
  const income = mine.reduce((a, r) => a + r.clear + 3 * STAR_REWARD, 0)
  console.log(`  합계: 평균 ${plays}판 = 약 ${cost} 코인 소비 / 첫 클리어·별3 보상 합 ${income} 코인`)
}
if (flags.has('--verbose')) console.log('\n' + verboseLines.join('\n'))
if (!flags.has('--table')) {
  if (warns.length) console.log(`\nWARN ${warns.length}건\n` + warns.map((w) => '  ' + w).join('\n'))
  if (errs.length) console.log(`\nERROR ${errs.length}건\n` + errs.map((e) => '  ' + e).join('\n'))
}
if (infoIce.length) console.log('\n[얼음] ' + infoIce.join(' / '))
console.log(`\n[check_stages] ${errs.length ? 'ERROR ' + errs.length + '건' : '통과'} (WARN ${warns.length}건) · 집게 이동 범위 x ${MOVE_LIMIT.minX.toFixed(2)}~${MOVE_LIMIT.maxX.toFixed(2)} z ${MOVE_LIMIT.minZ.toFixed(2)}~${MOVE_LIMIT.maxZ.toFixed(2)} · 발 끝 간격 ${CLAW_SPAN.toFixed(2)} · 출구 ${C.EXIT_SIZE} (중심 ${EXIT_POS.x.toFixed(2)})`)
if (errs.length) process.exitCode = 1
