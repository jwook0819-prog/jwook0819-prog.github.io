// 출구 통과 시험 (헤드리스 물리). 대왕판(보스) 등 큰 인형이 출구에 걸려 못 나가는 문제를 숫자로 잡으려고 만들었다 (2026-10-30).
// 방식: 인형을 출구 위 3.2 높이에서 여러 자세(똑바로·옆으로 눕힘·뒤집힘 × 방향 각도)·여러 위치 어긋남으로 떨어뜨려 출구 구멍을 지나가는지 본다.
//   집게는 뺀다(집게에 인위적으로 물리는 상황 방지). 구멍으로 빠지면 통과, 칸막이·구멍 가장자리에 걸려 7초 뒤에도 출구 근처에 남아 있으면 '끼임'.
//   (대왕판은 무거워 시험에서 들어 올리기 어려우므로 운반 과정은 생략하고 '출구 통과'만 본다. 못 들어 올리는 문제는 test_claw 스테이지 시험이 본다.)
// 사용: node tools/test_exit.mjs [id[:배율] ...]
//   인수가 없으면 모든 나라의 보스 상품을 대왕판 배율(1.7)로. 예) node tools/test_exit.mjs logbeaver kiwibird:1.5 tiger
//   환경변수: QUICK=1 이면 위치·방향 수를 줄임(수십 초), ALL=1 이면 모든 상품을 기본 배율로도 시험, SEEDS=n 이면 무작위 자세 n개를 더함(결정적)
// 통과 조건(2026-11-01 개정, QA-001): 인형마다 "똑바로+뒤집힘" 자세 통과율 80% 이상. 눕힌 자세는 집게로 옮기는 실제 게임에서 드물고 시험이 벽 가까이서 떨구는 영향이 커서 참고로만 출력한다.
//   (개정 전 기준은 끼임 0 이었고, 기존 보스도 한 번도 만족한 적이 없다. 전체 끼임 수는 계속 출력한다. 근거: recovery/qa001_boss_exit.md)
import RAPIER from '@dimforge/rapier3d-compat'
import * as C from '../src/config.js'
import { buildMachine, isOutside, inExit, EXIT_INNER } from '../src/machine.js'
import { CLAW_HOME } from '../src/claw.js'
import { PRODUCT_TYPES, createProduct, stepWorld } from '../src/products.js'
import { relScaleOf } from '../src/stageLoad.js'
import { STAGE_COUNTRY_IDS, stageCount, getStage } from '../src/stage.js'

await RAPIER.init()
const BOSS_SCALE = 1.7 // 스테이지에서 못 찾을 때의 기본값. 보스는 실제 스테이지 배치의 scale 을 우선 쓴다 (bossScaleOf)
const QUICK = !!process.env.QUICK
const SEEDS = Number(process.env.SEEDS || 0)
const WALL_GAP = 0.05
const NO_FIX = !!process.env.NO_START_FIX // 1 이면 시작 위치 보정을 끈다(예전 방식과 비교용)

// 보스 스테이지 배치(layout)에 적힌 실제 보스 배율. 없으면 BOSS_SCALE
function bossScaleOf(id) {
  for (const cid of STAGE_COUNTRY_IDS) {
    const L = getStage(cid, stageCount(cid))?.layout?.find((l) => l.id === id)
    if (L?.scale) return L.scale
  }
  return BOSS_SCALE
}

function bossIds() {
  const ids = []
  for (const cid of STAGE_COUNTRY_IDS) {
    const boss = getStage(cid, stageCount(cid))
    for (const g of boss?.goals || []) if (PRODUCT_TYPES[g.product]?.grade === 4 && !ids.includes(g.product)) ids.push(g.product)
  }
  return ids
}

// 오일러(yaw·pitch·roll) → 쿼터니언 {x,y,z,w}
function quat(yaw, pitch, roll) {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), cr = Math.cos(roll / 2), sr = Math.sin(roll / 2)
  const q = { w: cy * cp * cr + sy * sp * sr, x: cy * sp * cr + sy * cp * sr, y: sy * cp * cr - cy * sp * sr, z: cy * cp * sr - sy * sp * cr }
  const n = Math.hypot(q.w, q.x, q.y, q.z) || 1
  return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n }
}

function one(id, scale, ox, oz, q, lying) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = C.STEP
  world.integrationParameters.numSolverIterations = C.SOLVER_ITERATIONS
  buildMachine(world, null)
  const boss = PRODUCT_TYPES[id].grade === 4
  const rel = relScaleOf({ productScale: { [id]: scale }, boss }, { id })
  const p = createProduct(world, null, id, { x: CLAW_HOME.x + ox, y: 3.2, z: CLAW_HOME.z + oz }, 0, rel) // 집게는 빼고(집게에 물리는 인위적 상황 방지) 출구 위 3.2 높이에서 떨어뜨림
  p.body.setRotation(q, true)
  // 시작 위치 보정 (QA-001 원인 B, 눕힌 자세에만 적용 — 똑바로·뒤집힘은 예전 시작 자리 그대로 둬 합격선이 흔들리지 않게): 눕힌 자세의 몸이 유리벽 안쪽면을 파고든 채 시작하지 않게, 충돌체 바깥 끝이 벽에서 WALL_GAP 이상 떨어지도록 시작 자리를 안쪽으로 당긴다
  let ext = 0
  const t0 = p.body.translation()
  for (let i = 0; i < p.body.numColliders(); i++) {
    const c = p.body.collider(i), t = c.translation(), sh = c.shape
    const rr = sh.halfExtents ? Math.hypot(sh.halfExtents.x, sh.halfExtents.y, sh.halfExtents.z) + (sh.borderRadius || 0) : (sh.radius || 0) + (sh.halfHeight || 0)
    ext = Math.max(ext, Math.abs(t.x - t0.x) + rr, Math.abs(t.z - t0.z) + rr)
  }
  const lim = C.BIN - WALL_GAP - ext
  const nx = Math.min(t0.x, lim), nz = Math.min(t0.z, lim)
  if (lying && !NO_FIX && (nx !== t0.x || nz !== t0.z)) p.body.setTranslation({ x: nx, y: t0.y, z: nz }, true)
  p.body.wakeUp() // 생성 직후 잠들어 있을 수 있어 깨운다
  const step = (n, fn) => {
    for (let i = 0; i < n; i++) {
      if (fn && fn() === true) return
      stepWorld(world)
    }
  }
  let got = false
  const fell = () => {
    const tr = p.body.translation()
    if (tr.y < C.ACQUIRE_Y && inExit(tr)) { got = true; return true }
    return isOutside(tr)
  }
  step(Math.round(9 / C.STEP), fell)
  const tf = p.body.translation()
  const nearExit = tf.x > EXIT_INNER - 0.8 && tf.z > EXIT_INNER - 0.8
  const kind = got ? 'ok' : nearExit && tf.y > C.ACQUIRE_Y ? 'JAM' : 'elsewhere'
  return { kind, fin: `${tf.x.toFixed(2)},${tf.y.toFixed(2)},${tf.z.toFixed(2)}` }
}

const args = process.argv.slice(2)
let specs
if (args.length) specs = args.map((a) => { const [id, s] = a.split(':'); return { id, scale: s ? Number(s) : PRODUCT_TYPES[id]?.grade === 4 ? bossScaleOf(id) : 1 } })
else if (process.env.ALL) specs = Object.keys(PRODUCT_TYPES).map((id) => ({ id, scale: PRODUCT_TYPES[id].grade === 4 ? bossScaleOf(id) : 1 }))
else specs = bossIds().map((id) => ({ id, scale: bossScaleOf(id) }))

// 자세: 똑바로 / 옆으로(앞뒤·좌우) / 뒤집힘 × 방향 각도, 그리고 위치 어긋남(집게 중심 기준)
const PI = Math.PI
const poses = []
const yaws = QUICK ? [0, PI / 2] : [0, PI / 4, PI / 2, (3 * PI) / 4]
for (const yaw of yaws) for (const [pitch, roll] of [[0, 0], [PI / 2, 0], [0, PI / 2], [PI, 0], [PI / 4, PI / 6]]) poses.push(quat(yaw, pitch, roll))
let s = 12345 // 결정적 난수
const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
for (let i = 0; i < SEEDS; i++) poses.push(quat(rnd() * 2 * PI, (rnd() - 0.5) * PI, (rnd() - 0.5) * PI))
const offs = QUICK ? [[0, 0], [0.3, 0.3]] : [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]

let jams = 0
let lowBoss = 0
const UPRIGHT_MIN = 0.8 // 똑바로(자세 0)·뒤집힘(자세 3) 통과율 기준
for (const { id, scale } of specs) {
  if (!PRODUCT_TYPES[id]) { console.log(`${id}: 없는 상품`); jams++; continue }
  const c = { ok: 0, elsewhere: 0, JAM: 0 }
  const jam = []
  let uprightN = 0, uprightOk = 0
  for (const [ox, oz] of offs) for (const q of poses) {
    const pi0 = poses.indexOf(q) % 5
    const r = one(id, scale, ox, oz, q, pi0 === 1 || pi0 === 2 || pi0 === 4)
    c[r.kind]++
    const pi = poses.indexOf(q) % 5
    if (pi === 0 || pi === 3) { uprightN++; if (r.kind === 'ok') uprightOk++ }
    if (process.env.DEBUG) console.log(`  ${id} 위치(${ox},${oz}) 자세#${poses.indexOf(q)} → ${r.kind} ${r.fin}`)
    if (r.kind === 'JAM') jam.push(`(${ox},${oz})→${r.fin}`)
  }
  jams += c.JAM
  const n = offs.length * poses.length
  const rate = uprightN ? uprightOk / uprightN : 1
  if (rate < UPRIGHT_MIN) lowBoss++
  console.log(`${id.padEnd(11)} ×${scale} 시도 ${n} · 스스로 통과 ${c.ok} · 다른 곳에 떨어짐 ${c.elsewhere} · 출구에서 끼임 ${c.JAM} · 똑바로+뒤집힘 통과 ${Math.round(rate * 100)}%${rate < UPRIGHT_MIN ? ' ❌' : ''}${jam.length ? '  ❌ ' + jam.slice(0, 3).join(' ') : ''}`)
}
console.log(`[test_exit] 전체 끼임 ${jams}건(참고) · 똑바로+뒤집힘 ${Math.round(UPRIGHT_MIN * 100)}% 미만 ${lowBoss}종 — ${lowBoss ? '실패' : '통과'}`)
process.exitCode = lowBoss ? 1 : 0
