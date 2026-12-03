// 스테이지 기믹 틀 "구역 임펄스" (2026-10-26, 신규 나라 공통 기반 B1). 브라질 리듬 바닥(src/rhythm.js)과는 별개의 모듈이다 (rhythm.js 는 건드리지 않는다).
// 박자(물리 스텝 수)마다 '구역' 안의 인형에 임펄스를 준다. 구역을 만드는 방법만 type 별로 다르고, 구역 안 인형 선별·임펄스 적용은 공통이다.
//   → 나중에 싱가포르 '두리안 향'(구역 원점이 움직이는 인형 위치)은 FX_BUILDERS 에 type 하나를 더하면 같은 applyZones 를 쓴다.
// 순수 물리 + 계산만 있는 파일이라 node 시험도 그대로 된다. 무작위 없음: 같은 조작 = 같은 결과.
//
// 스테이지 데이터 (이번에 구현한 type 은 'pad' 하나):
//   fx: { type: 'pad', period(초), lift, fwd, pads: [{ x, z, r, dir, lift?, fwd? }] }
//     period  박자 간격(초). 물리 스텝 수로 센다 = round(period / STEP). 0.5 이상 (번쩍임 초당 3회 제한)
//     lift    톡 튀는 세기. 수직 속도 변화(m/s)와 같다 → 튀는 높이 = lift² / (2×9.81)  (1.0 ≈ 0.05, 1.5 ≈ 0.11). 튀는 높이 0.2 이하 (lift ≤ 1.98)
//     fwd     화살표 쪽 수평 속도 = lift × fwd (m/s). 0 이면 수직만 (보스 아래 큰 패드 등)
//     pads    패드 목록. x, z = 상자 안 중심(월드 좌표, 출구는 +x +z 모서리), r = 반지름, dir = 화살표 방향
//             dir: 각도(도, 0 = +x, 90 = +z) | 'exit' (패드 중심에서 출구 중심 쪽) | 'away' (출구 반대쪽)
//             패드마다 lift·fwd 를 따로 줄 수 있다 (없으면 fx.lift·fx.fwd)
//     패드 원 안(중심 거리 ≤ r, 인형 중심 높이 ≤ PAD_MAX_Y)의 인형이 대상. 겹친 패드는 목록 앞쪽 패드 하나만 적용(겹침은 check_stages 가 경고).
//
//   fx: { type: 'wind', period(초), gust(초), dir(도), strength(m/s), warn?(초), drop? }   ← 뉴질랜드 산들바람 (아래 'wind' 구간 참고)
//     period    돌풍 시작 간격(초). period ≥ gust + 0.5 (돌풍 사이 쉬는 틈). 4초 이상 권장(기획서: 이동 제한 15초와 겹침)
//     gust      돌풍 길이(초)
//     dir       풍향 각도(도, 0 = +x, 90 = +z). 바람이 불어 가는 쪽
//     strength  돌풍 최대 풍속(m/s) = 집게에 더해지는 속도. 0.6 이하
//     warn      풍향 자루 예고 길이(초). 없으면 0.6
//     drop      하강 중 풍속 배율 0~1 (없으면 1. 0 = 하강 중엔 안 불어 피할 수 있음, 0.5 = 절반)
//   집게의 '이동'·'하강' 단계에만 작용하고 쥐기·상승·운반 중엔 없다. 인형·바닥·카메라·기계는 흔들지 않는다. 구역(zone)이 없어 applyFx 는 아무것도 안 한다.
import { STEP } from './config.js?v=32'
import { EXIT_POS } from './machine.js?v=32'

export const FX_WARN = 0.4 // 박자 직전 예고(패드가 점점 밝아지는) 길이 (초)
export const FX_PULSE = 0.15 // 박자 순간 번쩍임 길이 (초)
export const PAD_MAX_Y = 0.5 // 이 높이 위의 인형(더미 윗부분)은 패드가 건드리지 않는다
export const HOP_MAX_H = 0.2 // 튀는 높이 상한 (출구 칸막이 높이 1.1 보다 훨씬 낮게)
export const MIN_PERIOD = 0.5 // 번쩍임이 초당 3회를 넘지 않도록 (1/3초 + 여유)
export const GRAVITY = 9.81
export const HOP_VY_K = 1.0 // 수직 속도 변화(m/s) = lift × 이 값 (실측: 튀는 높이 lift 1.0 → 약 0.05)
export const HOP_FWD_K = 1.0 // 수평 속도 변화(m/s) = lift × fwd × 이 값

// 속도 → 최고점 높이 (감쇠 전, 바닥에서 위로 쏜 경우). g = 중력 크기(기본 지구 GRAVITY) — 우주 스테이지처럼
// world.gravity 가 다르면 그 스테이지의 실제 중력 크기를 넘겨야 같은 lift 에서 맞는 높이가 나온다
export const hopHeight = (lift, g = GRAVITY) => (lift * HOP_VY_K) ** 2 / (2 * g)
export const maxLiftFor = (h = HOP_MAX_H, g = GRAVITY) => Math.sqrt(2 * g * h) / HOP_VY_K

// 예고 길이(초): type 별. pad = FX_WARN(0.4), wind = fx.warn ?? WIND_WARN(0.6)
export const fxWarnSecs = (fx) => (fx && fx.type === 'wind' ? fx.warn ?? WIND_WARN : FX_WARN)
export const fxSteps = (fx) => Math.max(1, Math.round(fx.period / STEP))
export const fxWarnSteps = (fx) => Math.max(1, Math.round(fxWarnSecs(fx) / STEP))
// n = 박자 카운터(0 부터, 코인 넣은 때부터 센 스텝 수). 박자 스텝이면 true (n = 0 은 박자 아님). wind 에서는 '돌풍이 시작되는 스텝'
export const isFxStep = (fx, n) => n > 0 && n % fxSteps(fx) === 0
// 예고 시작 스텝(박자 직전 예고 길이만큼 앞) 이면 true — 예고음 재생용
export const isFxWarnStep = (fx, n) => {
  const P = fxSteps(fx), W = fxWarnSteps(fx)
  return W < P && n > 0 && P - (n % P) === W
}

// ---------- 산들바람 'wind' (뉴질랜드): 바람은 인형이 아니라 집게(허브)에 작용한다 ----------
// 돌풍은 박자 스텝(n = period 의 배수)에 시작해 gust 초 동안 분다 (n < period 인 처음 한 박자 동안은 불지 않음).
// 세기는 앞뒤 WIND_RAMP 초씩 부드럽게 올라갔다 내려간다(0~1 env). 풍속 = strength(m/s) × env × (단계 배율).
// 단계 배율: 'move'(조작으로 움직이는 대기 단계) = 1, 'descend'(하강) = fx.drop(0~1, 기본 1), 그 밖(쥐기·상승·운반·복귀) = 0 → 잡은 인형 보호(F3)
export const WIND_WARN = 0.6 // 풍향 자루 예고 길이 (초)
export const WIND_RAMP = 0.15 // 돌풍 세기가 0→1, 1→0 으로 오가는 시간 (초)
export const WIND_MIN_GAP = 0.5 // 돌풍이 끝난 뒤 다음 돌풍까지 최소 쉬는 시간 (period ≥ gust + 이 값)
export const WIND_MAX_STRENGTH = 0.6 // 풍속 상한 (m/s). 집게 이동 속도(MOVE_SPEED)보다 확실히 낮아 조이스틱으로 버틸 수 있다

// 풍향 단위벡터 {dx, dz} (dir: 도, 0 = +x, 90 = +z, 바람이 불어 가는 쪽)
export function windDir(fx) {
  const a = ((fx.dir ?? 0) * Math.PI) / 180
  return { dx: Math.cos(a), dz: Math.sin(a) }
}
// 돌풍 세기 0~1 (박자 카운터 n 기준)
export function windEnv(fx, n) {
  const P = fxSteps(fx)
  if (!(n >= P)) return 0
  const t = (n % P) * STEP
  if (t >= fx.gust) return 0
  return Math.max(0, Math.min(1, (t + STEP) / WIND_RAMP, (fx.gust - t) / WIND_RAMP))
}
// 집게 단계 → 풍속 배율. hubPhase: 'move' | 'descend' | 그 밖(null 포함) = 0
export const windPhaseMul = (fx, hubPhase) => (hubPhase === 'move' ? 1 : hubPhase === 'descend' ? Math.max(0, Math.min(1, fx.drop ?? 1)) : 0)
// 풍속 합성 순수함수: 집게에 더할 속도 {vx, vz} (m/s). wind 가 아니거나 해당 단계가 아니면 0
export function windVelocity(fx, n, hubPhase) {
  if (!fx || fx.type !== 'wind') return { vx: 0, vz: 0 }
  const s = fx.strength * windEnv(fx, n) * windPhaseMul(fx, hubPhase)
  if (!(s > 0)) return { vx: 0, vz: 0 }
  const d = windDir(fx)
  return { vx: d.dx * s, vz: d.dz * s }
}
// 이동 속도에 바람을 더한 위치 변화량 {dx, dz} (m). 조작 이동 + 바람 (클램프는 호출 쪽이 기존 clampToMoveLimit 으로)
export const windStepDelta = (fx, n, hubPhase, dt = STEP) => {
  const v = windVelocity(fx, n, hubPhase)
  return { dx: v.vx * dt, dz: v.vz * dt }
}
// 화면 연출용 값: { gust 0~1(돌풍 세기), warn 0~1(예고), dx, dz(풍향), ang(라디안) } — wind 가 아니면 null. running 이 아니면 gust·warn 0 (풍향만 유지)
export function fxWindView(fx, n, running) {
  if (!fx || fx.type !== 'wind') return null
  const d = windDir(fx)
  const out = { gust: 0, warn: 0, dx: d.dx, dz: d.dz, ang: Math.atan2(d.dz, d.dx) }
  if (!running) return out
  const P = fxSteps(fx)
  const until = (P - (n % P)) * STEP
  out.gust = windEnv(fx, n)
  out.warn = out.gust === 0 && until <= fxWarnSecs(fx) ? 1 - until / fxWarnSecs(fx) : 0
  return out
}

// ---------- 얼음 바닥 'ice' (캐나다): 상시, 박자·예고 없음 ----------
//   fx: { type: 'ice', zones: [{ x, z, w, d, friction, y? }] }   x, z = 얼음판 중심(월드), w = x 길이, d = z 길이, y = 판 바닥 높이(선반 위 등, 없으면 바닥 0), friction = 얼음 마찰(인형 마찰과 작은 쪽이 이김, 0.08~0.15)
//   물리는 zones 에서 만든 얇은 상자 구조물(buildProps 가 friction 을 받는다, 기본값 0.6 은 그대로)이 맡는다. period 가 없어 isFxStep·isFxWarnStep 은 항상 false(NaN 비교로 빠진다), fxView 는 0.
export const ICE_THICK = 0.04 // 얼음판 두께(m). 인형은 이 위에 올라앉는다
export const ICE_EDGE_MIN = 1.2 // 얼음판 가장자리 ~ 출구 칸막이 최소 거리 (조작 없이 얼음 때문에 출구로 흘러들지 않게)
export const ICE_FRICTION_MIN = 0.05 // 이보다 낮으면 정착 중에도 끝없이 미끄러진다
export const ICE_FRICTION_MAX = 0.2
// 얼음판 목록 → 구조물(props) 형식. 보이는 모양은 propsVisual.js 가 look:'ice' 로 그린다
export const iceProps = (zones) => zones.map((z) => ({ kind: 'box', pos: [z.x, (z.y || 0) + ICE_THICK / 2, z.z], size: [z.w, ICE_THICK, z.d], friction: z.friction, look: 'ice' }))
// (x, z) 의 인형이 얼음판 위인가 (인형 높이 보정용). y = 인형을 놓은 높이: 판의 바닥 높이(zone.y, 없으면 0)에서 0.3 안이면 그 판 위
export const onIce = (zones, x, z, y = 0) => zones.some((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2 && Math.abs(y - (q.y || 0)) < 0.3)

// 패드 화살표 방향 단위벡터 {dx, dz} (출구 중심에 거의 겹치면 null)
export function padDir(pad) {
  if (typeof pad.dir === 'number') {
    const a = (pad.dir * Math.PI) / 180
    return { dx: Math.cos(a), dz: Math.sin(a) }
  }
  let dx = EXIT_POS.x - pad.x, dz = EXIT_POS.z - pad.z
  if (pad.dir === 'away') { dx = -dx; dz = -dz }
  const d = Math.hypot(dx, dz)
  return d < 0.05 ? null : { dx: dx / d, dz: dz / d }
}

// 구역 목록. 구역 = { x, z, r, maxY, vy(수직 속도 변화), vh(수평 속도 변화), dx, dz(수평 방향) }
export const FX_BUILDERS = {
  pad(fx) {
    return fx.pads.map((p) => {
      const lift = p.lift ?? fx.lift
      const fwd = p.fwd ?? fx.fwd ?? 0
      const dir = padDir(p)
      return { x: p.x, z: p.z, r: p.r, maxY: PAD_MAX_Y, vy: lift * HOP_VY_K, vh: dir ? lift * fwd * HOP_FWD_K : 0, dx: dir ? dir.dx : 0, dz: dir ? dir.dz : 0 }
    })
  },
  wind: () => [], // 바람은 인형 구역이 아니라 집게에 작용 (windVelocity). 구역 임펄스는 없음
  ice: () => [], // 얼음 바닥(캐나다): 힘을 주지 않는다. 마찰 낮은 얇은 구조물(stage.props, look:'ice')이 물리를 맡고 fx 는 표식·검사·안내용 (아래 'ice' 구간)
}
export const hasFx = (fx) => !!fx && !!FX_BUILDERS[fx.type]
export const fxZones = (fx, products) => (hasFx(fx) ? FX_BUILDERS[fx.type](fx, products) : [])

// 구역 안 인형에 임펄스 (질량 비례 → 보스도 같이 튄다). 대상 제외: 획득된 것·바닥 아래·집게에 물려 올라가는 것(isHeld(p, t) 가 true).
// sleep 중인 인형도 깨운다. 반환 = 임펄스를 준 인형 수. 속도 상한·반발은 건드리지 않는다 (stepWorld 규칙 그대로)
export function applyZones(products, zones, isHeld) {
  let n = 0
  for (const p of products) {
    if (p.acquired) continue
    const b = p.body
    const t = b.translation()
    if (t.y < -0.05) continue
    if (isHeld && isHeld(p, t)) continue
    for (const z of zones) {
      if (t.y > z.maxY || Math.hypot(t.x - z.x, t.z - z.z) > z.r) continue
      const m = b.mass()
      b.wakeUp()
      b.applyImpulse({ x: z.dx * z.vh * m, y: z.vy * m, z: z.dz * z.vh * m }, true)
      n++
      break // 겹친 구역은 앞쪽 하나만
    }
  }
  return n
}
export const applyFx = (products, fx, isHeld) => applyZones(products, fxZones(fx, products), isHeld)

// 화면 연출용 0~1 세기. pulse = 박자 직후 FX_PULSE 초, warn = 박자 직전 FX_WARN 초 (running 이 아니면 둘 다 0)
export function fxView(fx, n, running) {
  if (!hasFx(fx) || !running) return { pulse: 0, warn: 0 }
  if (fx.type === 'ice') return { pulse: 0, warn: 0 } // 얼음 바닥: 박자·예고 없음
  if (fx.type === 'wind') {
    const w = fxWindView(fx, n, true) // wind: pulse = 돌풍 세기, warn = 예고
    return { pulse: w.gust, warn: w.warn }
  }
  const P = fxSteps(fx)
  const m = n % P
  const since = n > 0 ? m * STEP : Infinity
  const until = (P - m) * STEP
  return {
    pulse: since < FX_PULSE ? 1 - since / FX_PULSE : 0,
    warn: until <= FX_WARN ? 1 - until / FX_WARN : 0,
  }
}

// 화면에 그릴 패드 목록 [{ x, z, r, ang(라디안, 0 = +x, +z 방향이 +) , still(수평 이동 없는 수직 전용 패드) }]
export function fxPadView(fx) {
  if (!hasFx(fx) || fx.type !== 'pad') return []
  return fx.pads.map((p) => {
    const d = padDir(p)
    const fwd = p.fwd ?? fx.fwd ?? 0
    return { x: p.x, z: p.z, r: p.r, ang: d ? Math.atan2(d.dz, d.dx) : 0, still: !d || !(fwd > 0) }
  })
}
