// 우주 히든 스테이지 전용 신규 기믹 3종 (docs/planning/SPACE_STAGE_PLAN.md 3-6절).
// 달 "저중력 부양(Floater)" · 화성 "모래 폭풍 매몰(Sandstorm Burial)" · 토성 "고리 조각 낙하(Ring Debris Drop)".
// 사용자 지시(2026-11-15 2차 수정): "아예 새로 개발하자 있던걸 쓰지 말고" — src/fx.js 의 wind/ice/pad 타입을
// 재사용하거나 색만 바꿔 재탕하지 않는다. 이 파일은 그 세 기믹과 완전히 분리된 새 상태머신/로직이다
// (공통 배관으로 fx.js 의 isFxStep 류를 빌려 쓸 수도 있었지만, 플레이어가 체감하는 동작 자체를 다르게 하기 위해
// 아래처럼 별도 함수로 새로 짰다 — 수직 사인파 추격 / 매몰·접촉 상태머신 / 낙하-적재 두 가지는 wind·ice·pad 어디에도 없다).
// 순수 함수 위주(무작위 없음, 같은 입력 = 같은 출력)라 node:test 로 바로 시험할 수 있다 (test/spacefx.test.mjs 참고).
// 상태는 product 객체에 새 필드(_floatBaseY·_floatPhase·buried·buryTimer·buryContacts·buryCooldown·debrisLoad)를
// 직접 얹어 쓴다 — products.js 의 { typeId, body, scale, acquired, home } 를 건드리지 않고 덧붙이는 것이라
// 이 필드를 쓰지 않는 다른 나라 스테이지에는 영향이 없다.
import { STEP } from './config.js?v=39'

// ---------- 우주맵 전체 공통 — 출구 근처 흡입(2026-11-16 사용자 지시: "이런 인형들이 출구에서 안 들어가, 우주맵은
// 출구근처에 빨아들이는 기능 넣어야 할듯" — 집게가 출구 쪽으로 데려가도 모서리에 걸리거나 튕겨서 구멍 밖으로 빠지는
// 문제. 출구 중심 반경 안에서는 들려있지 않은(집게가 안 잡은) 인형을 구멍 쪽으로 살짝 당기고 아래로도 살짝 눌러준다.
// 코사인/무작위 없음(거리 비례 세기만 사용) ----------
// 2026-11-17 사용자 지시: "우주맵 출구에서 빨아들이는게 제대로 안되는것 같은데 빨아들이는 모션 + 실제 효과가 잘
// 나오게 해" — 1차로 반경·세기를 키웠지만(1.35) 실기기 재현(우주선이 출구 바로 옆에 서 있는데도 안 빨려듦)
// 결과 계산해보니 진짜 원인을 발견: 출구 구멍(EXIT_SIZE=2.0, 정사각형)의 안쪽 모서리(파일 쪽과 맞닿는 꼭짓점)는
// 중심(EXIT_POS)에서 대각선 거리로 약 1.41(EXIT_SIZE/2 * √2) 떨어져 있는데 반경 1.35 로는 그 모서리에 닿지도
// 못했다 — 인형이 출구 바로 턱 밑(구멍 안쪽 모서리)에 서 있어도 흡입 판정 자체가 전혀 안 걸렸던 것.
// 반경을 구멍 전체(모서리까지)+파일 쪽 여유분까지 넉넉히 덮도록 2.0으로 키운다.
export const EXIT_SUCTION_DEFAULTS = { radius: 2.0, pull: 1.8, downPull: 1.0 }
// 세기 0~1: 출구 중심에서 0, radius 가장자리에서 1 (선형) — 가까울수록 더 세게 당긴다는 뜻으로 뒤집어 쓴다(1-dist/radius)
export function exitSuctionStrength(dist, radius = EXIT_SUCTION_DEFAULTS.radius) {
  if (dist >= radius) return 0
  return 1 - dist / radius
}
// 전체 스텝: 출구 반경 안의, 집게에 안 들려 있고 아직 안 얻은 인형만 구멍 중심 쪽으로 수평 당김 + 살짝 아래로.
// 반환 = 영향받은 인형 수
export function applyExitSuction(products, exitPos, isHeld, opts = {}) {
  const radius = opts.radius ?? EXIT_SUCTION_DEFAULTS.radius
  const pull = opts.pull ?? EXIT_SUCTION_DEFAULTS.pull
  const downPull = opts.downPull ?? EXIT_SUCTION_DEFAULTS.downPull
  let n = 0
  for (const p of products) {
    if (p.acquired) continue
    const b = p.body
    const t = b.translation()
    const dx = exitPos.x - t.x
    const dz = exitPos.z - t.z
    const dist = Math.hypot(dx, dz)
    const k = exitSuctionStrength(dist, radius)
    if (k <= 0) continue
    if (isHeld && isHeld(p, t)) continue
    const ux = dist > 1e-6 ? dx / dist : 0
    const uz = dist > 1e-6 ? dz / dist : 0
    const lv = b.linvel()
    b.wakeUp()
    b.setLinvel({ x: lv.x + ux * pull * k * STEP, y: lv.y - downPull * k * STEP, z: lv.z + uz * pull * k * STEP }, true)
    n++
  }
  return n
}

// ---------- 우주 전체 공통 — 중력 켜짐/꺼짐 주기 (2026-11-16 사용자 지시: "중력이 계속 켜져 있으면 클리어 못해, 걸렸다
// 풀렸다 하는게 맞을것 같다" — 행성별 기믹(부양·매몰·소용돌이·낙하)과는 별도로, 우주맵 전체(4행성 전부)에 공통 적용되는
// 중력 주기. 코사인(무작위 없음): t=0(집게 동작 시작 순간)은 항상 그 행성 평소 중력 그대로 시작해서 바로 이상하게
// 안 느껴지게 하고, 주기의 절반 지점에서 거의 꺼진 상태(offFrac)까지 약해졌다가 다시 올라온다 ----------
export const GRAVITY_CYCLE_DEFAULTS = { period: 7, offFrac: 0.1 }
export const isGravityCycleActive = (g) => typeof g === 'number' && g < 0 // 스테이지 데이터에 gravity(음수)가 있으면 우주 스테이지
// 세기 1(평소 중력)~offFrac(거의 꺼짐)~1 을 오가는 배수. tSec=0 이면 항상 1(평소 중력)에서 시작
export function gravityCycleFactor(tSec, period = GRAVITY_CYCLE_DEFAULTS.period, offFrac = GRAVITY_CYCLE_DEFAULTS.offFrac) {
  const s = 0.5 + 0.5 * Math.cos((2 * Math.PI * tSec) / period) // 1 → 0 → 1
  return offFrac + (1 - offFrac) * s
}

// =====================================================================
// 밸런스 조정 포인트 — 사용자가 플레이해 보고 숫자만 바꾸면 된다 (코드 구조는 그대로 둬도 됨).
// 실제 사용 값은 stages/space.js SPACE_PLANETS 에 있다(이 DEFAULTS 는 필드가 없을 때의 안전값).
// =====================================================================

// ---------- 달 — 저중력 부양 (Floater) ----------
// floatFx: { type:'float', ids:[typeId,...]?, period(초, 왕복 전체), amplitude(최대 상승 높이 m),
//            k(목표 y 추격 게인 1/s, 크면 뻣뻣하게 빨리 따라붙음), maxVy(수직 속도 상한 m/s, 폭주 방지),
//            phaseStep(대상 인형마다 시작 위상을 이만큼(초)씩 밀어 전부 동시에 뜨지 않게 함) }
// ↙ 조정: period ↓ = 더 빨리 왕복(타이밍 빡빡해짐) · amplitude ↑ = 더 높이 뜸 · k ↑ = 더 빠르게/뻣뻣하게 목표를 따라붙음
export const FLOAT_DEFAULTS = {
  period: 4.2,
  amplitude: 0.5,
  k: 3.0,
  maxVy: 1.3,
  phaseStep: 0.9,
}
export const isFloatFx = (fx) => !!fx && fx.type === 'float'
// 이 typeId 가 부양 대상인가 (ids 미지정이면 전부 대상)
export const isFloatTarget = (fx, typeId) => !Array.isArray(fx.ids) || fx.ids.includes(typeId)
// 목표 높이 오프셋(바닥 기준 0~amplitude): 0에서 시작해 부드럽게 올라갔다 다시 0으로 내려온다(코사인, 무작위 없음)
export function floatOffset(fx, tSec, phaseIndex = 0) {
  const period = fx.period ?? FLOAT_DEFAULTS.period
  const amp = fx.amplitude ?? FLOAT_DEFAULTS.amplitude
  const phaseStep = fx.phaseStep ?? FLOAT_DEFAULTS.phaseStep
  const t = tSec + phaseIndex * phaseStep
  return amp * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / period))
}
// soft target y constraint: 목표 높이와 현재 높이 차이 × k 를 수직 속도 명령으로 (상한 clamp)
export function floatTargetVy(fx, baseY, curY, tSec, phaseIndex = 0) {
  const k = fx.k ?? FLOAT_DEFAULTS.k
  const maxVy = fx.maxVy ?? FLOAT_DEFAULTS.maxVy
  const targetY = baseY + floatOffset(fx, tSec, phaseIndex)
  return Math.max(-maxVy, Math.min(maxVy, (targetY - curY) * k))
}
// 전체 스텝: 대상 인형의 수직 속도만 목표로 미세 조정(수평 속도는 유지). 집게에 들린 동안은 건너뜀(F3 처럼 잡은 인형 보호)
// 반환 = 적용한 인형 수
export function applyFloat(products, fx, tSec, isHeld) {
  if (!isFloatFx(fx)) return 0
  let n = 0, idx = 0
  for (const p of products) {
    if (!isFloatTarget(fx, p.typeId)) continue
    const myIdx = idx++
    if (p.acquired) continue
    const b = p.body
    const t = b.translation()
    if (t.y < -0.05) continue
    if (isHeld && isHeld(p, t)) continue
    if (p._floatBaseY == null) p._floatBaseY = t.y // 최초 관측 높이를 기준점으로 삼는다
    if (p._floatPhase == null) p._floatPhase = myIdx
    const vy = floatTargetVy(fx, p._floatBaseY, t.y, tSec, p._floatPhase)
    const lv = b.linvel()
    b.wakeUp()
    b.setLinvel({ x: lv.x, y: vy, z: lv.z }, true)
    n++
  }
  return n
}

// ---------- 화성 — 모래 폭풍 매몰 (Sandstorm Burial) ----------
// buryFx: { type:'burial', period(초, 모래바람 간격), buryCount(한 번에 새로 매몰되는 수),
//           maxBuried(동시 매몰 상한, 난이도 안전장치), releaseContacts(해제에 필요한 집게 접촉 횟수),
//           releaseSeconds(접촉 없이도 자동 해제되는 시간), contactCooldown(접촉 중복 집계 방지 간격 초),
//           pokeRadius(집게가 '건드렸다'고 보는 거리 m) }
// ↙ 조정: period ↓ = 더 자주 매몰 · buryCount/maxBuried ↑ = 더 많이 묻힘 · releaseContacts ↑ = 더 여러 번 건드려야 풀림
export const BURIAL_DEFAULTS = {
  period: 9,
  buryCount: 2,
  maxBuried: 4,
  releaseContacts: 3,
  releaseSeconds: 16,
  contactCooldown: 0.5,
  pokeRadius: 0.5,
}
export const isBurialFx = (fx) => !!fx && fx.type === 'burial'
export const burialStepsPerEvent = (fx) => Math.max(1, Math.round((fx.period ?? BURIAL_DEFAULTS.period) / STEP))
// n = 모래바람 이벤트 카운터(스텝 수). 주기의 배수 스텝이면 true (0은 이벤트 아님)
export const isBurialEventStep = (fx, n) => n > 0 && n % burialStepsPerEvent(fx) === 0

// 매몰 이벤트: 아직 안 묻히고·획득 안 되고·집게에 들려있지 않은 인형 중 eventNo(이벤트 회차, 0부터)로
// 결정적으로 순환 선택한 buryCount 개를 묻는다(maxBuried 를 넘지 않게). 반환 = 새로 묻힌 인형 목록
export function applyBurialEvent(products, fx, eventNo, isHeld) {
  const buryCount = fx.buryCount ?? BURIAL_DEFAULTS.buryCount
  const maxBuried = fx.maxBuried ?? BURIAL_DEFAULTS.maxBuried
  const already = products.filter((p) => p.buried).length
  const room = Math.max(0, maxBuried - already)
  const need = Math.min(buryCount, room)
  if (need <= 0) return []
  const eligible = products.filter((p) => {
    if (p.acquired || p.buried) return false
    const t = p.body.translation()
    return !(isHeld && isHeld(p, t))
  })
  if (!eligible.length) return []
  const start = (eventNo * buryCount) % eligible.length
  const buried = []
  for (let i = 0; i < need && i < eligible.length; i++) {
    const p = eligible[(start + i) % eligible.length]
    p.buried = true
    p.buryTimer = 0
    p.buryContacts = 0
    p.buryCooldown = 0
    buried.push(p)
  }
  return buried
}

// 매몰 중 타이머 진행 + 해제 판정 (매 스텝 호출). 접촉 횟수를 채우거나 시간이 다 되면 해제. 반환 = 해제된 수
export function stepBurialTimers(products, fx, dt = STEP) {
  const relContacts = fx.releaseContacts ?? BURIAL_DEFAULTS.releaseContacts
  const relSeconds = fx.releaseSeconds ?? BURIAL_DEFAULTS.releaseSeconds
  let released = 0
  for (const p of products) {
    if (!p.buried) continue
    p.buryTimer = (p.buryTimer || 0) + dt
    if (p.buryCooldown > 0) p.buryCooldown -= dt
    if (p.buryContacts >= relContacts || p.buryTimer >= relSeconds) {
      p.buried = false
      released++
    }
  }
  return released
}

// 집게 접촉("톡톡") 등록: 집게 허브가 묻힌 인형의 pokeRadius 안에 있고 쿨다운이 끝났으면 접촉 1회 추가.
// 반환 = 이번 호출에서 새로 접촉 처리된 인형 수
export function pokeBuried(products, fx, hub) {
  const r = fx.pokeRadius ?? BURIAL_DEFAULTS.pokeRadius
  const cooldown = fx.contactCooldown ?? BURIAL_DEFAULTS.contactCooldown
  let n = 0
  for (const p of products) {
    if (!p.buried || p.buryCooldown > 0) continue
    const t = p.body.translation()
    if (Math.hypot(t.x - hub.x, t.z - hub.z) > r) continue
    p.buryContacts = (p.buryContacts || 0) + 1
    p.buryCooldown = cooldown
    n++
  }
  return n
}

// ---------- 목성 — 강한 난기류 소용돌이 (Storm Vortex) ----------
// 목성은 고체 표면이 없는 거대 가스 행성이라 바람을 막는 게 전혀 없다(실제로 대적점은 300년 넘게 유지되는 지구보다
// 큰 역방향 소용돌이이며 풍속 400km/h대). 그 특징을 "기계 안 중심축을 기준으로 일정 반경 안의 인형을 접선 방향으로
// 빙빙 돌리면서(소용돌이) 동시에 바깥으로 밀어내는(원심력)" 물리로 표현한다 — 달의 수직 왕복, 화성의 매몹 상태머신,
// 토성의 낙하-적재 어느 것과도 조작 축이 다르다(이건 수평 2D 회전+방사 운동). 세기는 사인파로 서서히 강해졌다 약해진다
// (무작위 없음, "강풍이 몰아쳤다가 잦아드는" 체감을 준다).
// stormFx: { type:'storm', period(초, 강풍이 세졌다 약해지는 전체 주기), radius(중심에서 영향 반경 m),
//            swirl(접선 방향 목표 속력 m/s, 세기 1일 때), push(바깥으로 밀어내는 목표 속력 m/s, 세기 1일 때),
//            k(목표 속도 추격 게인 1/s), maxSpeed(수평 속도 상한 m/s, 폭주 방지), center:{x,z}(소용돌이 중심, 기본 0,0) }
// ↙ 조정: period ↓ = 더 빨리 세졌다 약해짐 · swirl/push ↑ = 더 세게 돌리고 밀어냄 · radius ↑ = 더 넓은 범위가 영향받음
export const STORM_DEFAULTS = {
  period: 5,
  radius: 1.8,
  swirl: 1.0,
  push: 0.4,
  k: 2.2,
  maxSpeed: 1.8,
  center: { x: 0, z: 0 },
}
export const isStormFx = (fx) => !!fx && fx.type === 'storm'
// 세기 0~1: 0에서 시작해 1까지 올랐다 다시 0으로(코사인, 무작위 없음) — 달의 floatOffset 과 같은 모양의 곡선이지만
// 적용 대상이 수평 회전+방사 속도라 완전히 다른 체감을 만든다
export function stormIntensity(fx, tSec) {
  const period = fx.period ?? STORM_DEFAULTS.period
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * tSec) / period)
}
// 위치 (x,z) 에서 목표 수평 속도 {vx, vz}: 중심 기준 접선 방향(시계 반대로 소용돌이) × swirl + 바깥 방향 × push, 세기로 스케일
export function stormTargetVel(fx, x, z, tSec) {
  const center = fx.center ?? STORM_DEFAULTS.center
  const swirl = fx.swirl ?? STORM_DEFAULTS.swirl
  const push = fx.push ?? STORM_DEFAULTS.push
  const dx = x - center.x, dz = z - center.z
  const r = Math.hypot(dx, dz)
  if (r < 1e-6) return { vx: 0, vz: 0 }
  const tx = -dz / r, tz = dx / r // 접선(반시계) 단위벡터
  const rx = dx / r, rz = dz / r // 바깥(방사) 단위벡터
  const I = stormIntensity(fx, tSec)
  return { vx: (tx * swirl + rx * push) * I, vz: (tz * swirl + rz * push) * I }
}
// 전체 스텝: 영향 반경 안의 인형만, 수평 속도를 목표로 부드럽게(soft) 추격(달의 floatTargetVy 와 같은 패턴). 수직 속도는 그대로 둔다.
// 집게에 들린 동안은 건너뜀. 반환 = 적용한 인형 수
export function applyStorm(products, fx, tSec, dt, isHeld) {
  if (!isStormFx(fx)) return 0
  const center = fx.center ?? STORM_DEFAULTS.center
  const radius = fx.radius ?? STORM_DEFAULTS.radius
  const k = fx.k ?? STORM_DEFAULTS.k
  const maxSpeed = fx.maxSpeed ?? STORM_DEFAULTS.maxSpeed
  let n = 0
  for (const p of products) {
    if (p.acquired) continue
    const b = p.body
    const t = b.translation()
    if (t.y < -0.05) continue
    const dist = Math.hypot(t.x - center.x, t.z - center.z)
    if (dist > radius) continue
    if (isHeld && isHeld(p, t)) continue
    const target = stormTargetVel(fx, t.x, t.z, tSec)
    const lv = b.linvel()
    let vx = lv.x + (target.vx - lv.x) * Math.min(1, k * dt)
    let vz = lv.z + (target.vz - lv.z) * Math.min(1, k * dt)
    const sp = Math.hypot(vx, vz)
    if (sp > maxSpeed) { vx = (vx / sp) * maxSpeed; vz = (vz / sp) * maxSpeed }
    b.wakeUp()
    b.setLinvel({ x: vx, y: lv.y, z: vz }, true)
    n++
  }
  return n
}

// ---------- 토성 — 고리 조각 낙하 (Ring Debris Drop) ----------
// debrisFx: { type:'debris', period(초, 조각 낙하 간격), fallSpeed(낙하 속도 m/s), spawnY(낙하 시작 높이),
//             landY(바닥에 닿는 높이), captureRadius(인형 위에 떨어졌다고 보는 거리 m),
//             capPerDoll(인형 하나가 버틸 수 있는 조각 수 상한), massPerChunk(조각 1개가 더하는 추가 질량 kg),
//             maxActive(동시에 존재하는 조각 총수 상한, 난이도 안전장치), meltSeconds(쌓인 조각이 녹아 없어지는 시간),
//             spots:[{x,z},...] (조각이 떨어질 자리 목록, 순환 사용 — 무작위 없음) }
// ↙ 조정: period ↓ = 더 자주 떨어짐 · capPerDoll/massPerChunk ↑ = 더 무거워져 들기 어려움 · maxActive/meltSeconds = 안전장치
export const DEBRIS_DEFAULTS = {
  period: 2.6,
  fallSpeed: 1.6,
  spawnY: 3.2,
  landY: 0.03,
  captureRadius: 0.55,
  capPerDoll: 3,
  massPerChunk: 0.35,
  maxActive: 10,
  meltSeconds: 20,
}
export const isDebrisFx = (fx) => !!fx && fx.type === 'debris'
export const debrisStepsPerSpawn = (fx) => Math.max(1, Math.round((fx.period ?? DEBRIS_DEFAULTS.period) / STEP))
export const isDebrisSpawnStep = (fx, n) => n > 0 && n % debrisStepsPerSpawn(fx) === 0
export const canSpawnDebris = (chunks, fx) => chunks.length < (fx.maxActive ?? DEBRIS_DEFAULTS.maxActive)

// 조각 낙하 위치: spots 목록을 스폰 횟수(spawnNo, 0부터)로 순서대로 순환 사용(무작위 없음)
export function debrisSpawnPos(fx, spawnNo) {
  const spots = fx.spots && fx.spots.length ? fx.spots : [{ x: 0, z: 0 }]
  return spots[spawnNo % spots.length]
}
// 새 조각 객체: { x, z, y, landed, meltTimer, targetProduct }
export function spawnDebrisChunk(fx, spawnNo) {
  const pos = debrisSpawnPos(fx, spawnNo)
  return { x: pos.x, z: pos.z, y: fx.spawnY ?? DEBRIS_DEFAULTS.spawnY, landed: false, meltTimer: 0, targetProduct: null }
}
// 조각 1개를 dt 만큼 전진. 바닥에 닿으면 landed=true 로 바뀌고, 근처(captureRadius 안, 아직 capPerDoll 안 찬)
// 가장 가까운 인형에 달라붙어 debrisLoad 를 1 올리고 그만큼 추가 질량을 더한다(실제로 더 무거워져 들기 어려워짐)
export function stepDebrisChunk(fx, chunk, products, dt = STEP) {
  if (chunk.landed) {
    chunk.meltTimer += dt
    return
  }
  const speed = fx.fallSpeed ?? DEBRIS_DEFAULTS.fallSpeed
  const landY = fx.landY ?? DEBRIS_DEFAULTS.landY
  chunk.y = Math.max(landY, chunk.y - speed * dt)
  if (chunk.y > landY) return
  chunk.landed = true
  const cap = fx.capPerDoll ?? DEBRIS_DEFAULTS.capPerDoll
  const r = fx.captureRadius ?? DEBRIS_DEFAULTS.captureRadius
  const massPerChunk = fx.massPerChunk ?? DEBRIS_DEFAULTS.massPerChunk
  let best = null, bestD = Infinity
  for (const p of products) {
    if (p.acquired) continue
    if ((p.debrisLoad || 0) >= cap) continue
    const t = p.body.translation()
    const d = Math.hypot(t.x - chunk.x, t.z - chunk.z)
    if (d <= r && d < bestD) { bestD = d; best = p }
  }
  if (best) {
    best.debrisLoad = (best.debrisLoad || 0) + 1
    chunk.targetProduct = best
    best.body.setAdditionalMass?.(best.debrisLoad * massPerChunk, true)
  }
}
// 조각 목록 전체를 dt 만큼 진행 + 녹아 없어진 조각 제거(그 조각이 올라탔던 인형의 하중도 같이 내림, 질량도 되돌림).
// 반환 = 녹은 조각이 제거된 새 목록(남은 조각만)
export function stepDebris(chunks, fx, products, dt = STEP) {
  for (const c of chunks) stepDebrisChunk(fx, c, products, dt)
  const melt = fx.meltSeconds ?? DEBRIS_DEFAULTS.meltSeconds
  const massPerChunk = fx.massPerChunk ?? DEBRIS_DEFAULTS.massPerChunk
  const kept = []
  for (const c of chunks) {
    if (c.landed && c.meltTimer >= melt) {
      const tp = c.targetProduct
      if (tp) {
        tp.debrisLoad = Math.max(0, (tp.debrisLoad || 0) - 1)
        tp.body.setAdditionalMass?.(tp.debrisLoad * massPerChunk, true)
      }
      continue
    }
    kept.push(c)
  }
  return kept
}
