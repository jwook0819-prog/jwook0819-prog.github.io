// fx.js(스테이지 기믹 틀: 깡충 패드) 단위 시험 (node:test). 순수 함수 + 가짜 바디만 쓴다 (물리 엔진 없음)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/config.js'
import { EXIT_POS } from '../src/machine.js'
import {
  FX_WARN, FX_PULSE, HOP_MAX_H, hopHeight, maxLiftFor, fxSteps, fxWarnSteps, isFxStep, isFxWarnStep,
  padDir, hasFx, fxZones, applyZones, applyFx, fxView, fxPadView, PAD_MAX_Y,
} from '../src/fx.js'

const FX = { type: 'pad', period: 2.4, lift: 1.3, fwd: 0.3, pads: [{ x: -1.2, z: 0.8, r: 0.7, dir: 90 }] }

function fakeProduct(x, y, z, extra = {}) {
  const log = []
  return {
    acquired: false,
    log,
    body: {
      translation: () => ({ x, y, z }),
      mass: () => 2,
      wakeUp: () => log.push('wake'),
      applyImpulse: (v) => log.push(v),
    },
    ...extra,
  }
}

test('박자 스텝: 주기/STEP, 0 은 박자 아님', () => {
  const P = fxSteps(FX)
  assert.equal(P, Math.round(2.4 / STEP))
  assert.equal(isFxStep(FX, 0), false)
  assert.equal(isFxStep(FX, P - 1), false)
  assert.equal(isFxStep(FX, P), true)
  assert.equal(isFxStep(FX, 2 * P), true)
})

test('예고 스텝: 박자 0.4초 전에 한 번', () => {
  const P = fxSteps(FX), W = fxWarnSteps()
  assert.equal(W, Math.round(FX_WARN / STEP))
  assert.equal(isFxWarnStep(FX, P - W), true)
  assert.equal(isFxWarnStep(FX, P - W + 1), false)
  assert.equal(isFxWarnStep(FX, 0), false)
  // 주기가 예고보다 짧거나 같으면 예고 없음
  assert.equal(isFxWarnStep({ ...FX, period: FX_WARN }, 1), false)
})

test('튀는 높이: lift 와 상한 변환이 서로 맞음', () => {
  assert.ok(Math.abs(hopHeight(1.0) - 0.051) < 0.002)
  assert.ok(Math.abs(hopHeight(maxLiftFor()) - HOP_MAX_H) < 1e-9)
  assert.ok(hopHeight(1.5) > hopHeight(1.0))
})

test('패드 방향: 각도·exit·away·출구 위 null', () => {
  const d0 = padDir({ x: 0, z: 0, dir: 0 })
  assert.ok(Math.abs(d0.dx - 1) < 1e-9 && Math.abs(d0.dz) < 1e-9)
  const d90 = padDir({ x: 0, z: 0, dir: 90 })
  assert.ok(Math.abs(d90.dx) < 1e-9 && Math.abs(d90.dz - 1) < 1e-9)
  const p = { x: -1, z: -1 }
  const e = padDir({ ...p, dir: 'exit' })
  const a = padDir({ ...p, dir: 'away' })
  assert.ok(Math.abs(Math.hypot(e.dx, e.dz) - 1) < 1e-9)
  assert.ok(Math.abs(e.dx + a.dx) < 1e-9 && Math.abs(e.dz + a.dz) < 1e-9)
  assert.equal(padDir({ x: EXIT_POS.x, z: EXIT_POS.z, dir: 'exit' }), null)
})

test('hasFx·fxZones: 알 수 없는 type 은 빈 목록', () => {
  assert.equal(hasFx(FX), true)
  assert.equal(hasFx(null), false)
  assert.equal(hasFx({ type: 'nope' }), false)
  assert.deepEqual(fxZones({ type: 'nope' }), [])
  const z = fxZones(FX)
  assert.equal(z.length, 1)
  assert.equal(z[0].maxY, PAD_MAX_Y)
  assert.equal(z[0].vy, 1.3)
  assert.ok(Math.abs(z[0].vh - 0.39) < 1e-9)
})

test('패드별 lift·fwd 가 있으면 우선, fwd 0 은 수직만', () => {
  const z = fxZones({ ...FX, pads: [{ x: 0, z: 0, r: 1, dir: 0, lift: 1.0, fwd: 0 }, { x: 3, z: 0, r: 1, dir: 0 }] })
  assert.equal(z[0].vy, 1.0)
  assert.equal(z[0].vh, 0)
  assert.equal(z[1].vy, 1.3)
})

test('applyFx: 패드 안 인형에만 임펄스(질량 비례), 밖은 그대로', () => {
  const inside = fakeProduct(-1.2, 0.3, 0.8)
  const outside = fakeProduct(1.5, 0.3, -1.0)
  const n = applyFx([inside, outside], FX, null)
  assert.equal(n, 1)
  assert.equal(outside.log.length, 0)
  const imp = inside.log.find((v) => typeof v === 'object')
  assert.ok(Math.abs(imp.y - 1.3 * 2) < 1e-9)
  assert.ok(Math.abs(imp.z - 0.39 * 2) < 1e-9) // dir 90 = +z
  assert.ok(Math.abs(imp.x) < 1e-9)
})

test('applyFx: 획득됨·바닥 아래·집게에 물린·높이 초과 인형은 제외', () => {
  const acq = fakeProduct(-1.2, 0.3, 0.8, { acquired: true })
  const fell = fakeProduct(-1.2, -0.5, 0.8)
  const held = fakeProduct(-1.2, 0.3, 0.8)
  const high = fakeProduct(-1.2, PAD_MAX_Y + 0.1, 0.8)
  const n = applyFx([acq, fell, held, high], FX, (p) => p === held)
  assert.equal(n, 0)
  for (const p of [acq, fell, held, high]) assert.equal(p.log.length, 0)
})

test('겹친 패드는 앞쪽 하나만 적용', () => {
  const zones = [
    { x: 0, z: 0, r: 1, maxY: 0.5, vy: 1, vh: 0, dx: 0, dz: 0 },
    { x: 0.3, z: 0, r: 1, maxY: 0.5, vy: 2, vh: 0, dx: 0, dz: 0 },
  ]
  const p = fakeProduct(0.1, 0.2, 0)
  assert.equal(applyZones([p], zones, null), 1)
  assert.equal(p.log.filter((v) => typeof v === 'object').length, 1)
  assert.equal(p.log.find((v) => typeof v === 'object').y, 2) // 질량 2 × vy 1
})

test('같은 입력 두 번 = 같은 임펄스 (무작위 없음)', () => {
  const run = () => {
    const p = fakeProduct(-1.1, 0.25, 0.9)
    applyFx([p], FX, null)
    return JSON.stringify(p.log)
  }
  assert.equal(run(), run())
})

test('fxView: 정지 중 0, 박자 직후 pulse, 박자 직전 warn', () => {
  const P = fxSteps(FX)
  assert.deepEqual(fxView(FX, P, false), { pulse: 0, warn: 0 })
  assert.deepEqual(fxView(null, P, true), { pulse: 0, warn: 0 })
  assert.equal(fxView(FX, P, true).pulse, 1)
  assert.equal(fxView(FX, P + Math.ceil(FX_PULSE / STEP) + 1, true).pulse, 0)
  assert.equal(fxView(FX, 0, true).pulse, 0) // 시작 직후는 박자 아님
  const W = fxWarnSteps()
  assert.ok(fxView(FX, P - 1, true).warn > 0.9)
  assert.equal(fxView(FX, P - W - 2, true).warn, 0)
})

test('fxPadView: 화면용 패드 목록 (수직 전용은 still)', () => {
  const v = fxPadView({ ...FX, pads: [{ x: 1, z: 2, r: 0.5, dir: 0 }, { x: 0, z: 0, r: 0.5, dir: 0, fwd: 0 }] })
  assert.equal(v.length, 2)
  assert.equal(v[0].still, false)
  assert.ok(Math.abs(v[0].ang) < 1e-9)
  assert.equal(v[1].still, true)
  assert.deepEqual(fxPadView(null), [])
})

// ---------- wind (뉴질랜드 산들바람) ----------
import {
  WIND_WARN, WIND_RAMP, windDir, windEnv, windPhaseMul, windVelocity, windStepDelta, fxWindView, fxWarnSecs,
} from '../src/fx.js'
const WIND = { type: 'wind', period: 5, gust: 1.2, dir: 90, strength: 0.4 }

test('wind 박자: 돌풍 시작 = period 배수, 예고 = 0.6초 전 (pad 는 0.4 그대로)', () => {
  const P = fxSteps(WIND), W = fxWarnSteps(WIND)
  assert.equal(P, Math.round(5 / STEP))
  assert.equal(W, Math.round(WIND_WARN / STEP))
  assert.equal(fxWarnSecs(WIND), 0.6)
  assert.equal(fxWarnSecs({ ...WIND, warn: 0.8 }), 0.8)
  assert.equal(fxWarnSecs(FX), FX_WARN)
  assert.equal(isFxStep(WIND, P), true)
  assert.equal(isFxStep(WIND, P - 1), false)
  assert.equal(isFxWarnStep(WIND, P - W), true)
  assert.equal(isFxWarnStep(WIND, P - W + 1), false)
  assert.equal(fxWarnSteps(), Math.round(FX_WARN / STEP)) // 인자 없이도 기존 값
})

test('windEnv: 첫 박자 전 0, 돌풍 중 올라갔다 1, 끝나면 0', () => {
  const P = fxSteps(WIND)
  assert.equal(windEnv(WIND, 0), 0)
  assert.equal(windEnv(WIND, P - 1), 0)
  assert.ok(windEnv(WIND, P) > 0 && windEnv(WIND, P) < 1)
  assert.equal(windEnv(WIND, P + Math.ceil(WIND_RAMP / STEP) + 1), 1)
  assert.equal(windEnv(WIND, P + Math.round(WIND.gust / STEP)), 0)
  assert.equal(windEnv(WIND, 2 * P + 5) > 0, true) // 두 번째 돌풍
  assert.equal(windEnv(WIND, 2 * P - 3), 0)
})

test('풍속 합성: 단계 배율(이동 1·하강 drop·그 밖 0), 풍향·세기', () => {
  const P = fxSteps(WIND)
  const n = P + Math.ceil(WIND_RAMP / STEP) + 2 // env = 1
  const mv = windVelocity(WIND, n, 'move')
  assert.ok(Math.abs(mv.vx) < 1e-9 && Math.abs(mv.vz - 0.4) < 1e-9) // dir 90 = +z
  assert.deepEqual(windVelocity(WIND, n, 'descend'), mv) // drop 기본 1
  const half = windVelocity({ ...WIND, drop: 0.5 }, n, 'descend')
  assert.ok(Math.abs(half.vz - 0.2) < 1e-9)
  assert.deepEqual(windVelocity({ ...WIND, drop: 0 }, n, 'descend'), { vx: 0, vz: 0 })
  for (const ph of ['carry', 'ascend', 'grip', null, undefined]) assert.deepEqual(windVelocity(WIND, n, ph), { vx: 0, vz: 0 }) // 잡은 인형 보호(F3)
  assert.deepEqual(windVelocity(WIND, P - 1, 'move'), { vx: 0, vz: 0 }) // 돌풍 밖
  assert.deepEqual(windVelocity(FX, n, 'move'), { vx: 0, vz: 0 }) // pad 는 영향 없음
  assert.deepEqual(windVelocity(null, n, 'move'), { vx: 0, vz: 0 })
  const d = windStepDelta({ ...WIND, dir: 0 }, n, 'move')
  assert.ok(Math.abs(d.dx - 0.4 * STEP) < 1e-12 && Math.abs(d.dz) < 1e-9)
  assert.equal(windPhaseMul(WIND, 'move'), 1)
  assert.ok(Math.abs(windDir({ dir: 180 }).dx + 1) < 1e-9)
})

test('wind 공존: hasFx·fxZones·applyFx·fxView·fxPadView', () => {
  assert.equal(hasFx(WIND), true)
  assert.deepEqual(fxZones(WIND), [])
  const p = fakeProduct(0, 0.2, 0)
  assert.equal(applyFx([p], WIND, null), 0)
  assert.equal(p.log.length, 0)
  assert.deepEqual(fxPadView(WIND), [])
  const P = fxSteps(WIND)
  assert.deepEqual(fxView(WIND, P, false), { pulse: 0, warn: 0 })
  assert.ok(fxView(WIND, P + 10, true).pulse > 0.9)
  assert.ok(fxView(WIND, P - 1, true).warn > 0.9)
})

test('fxWindView: wind 아니면 null, 예고·돌풍·정지', () => {
  const P = fxSteps(WIND)
  assert.equal(fxWindView(FX, P, true), null)
  assert.equal(fxWindView(null, P, true), null)
  const idle = fxWindView(WIND, P + 10, false)
  assert.equal(idle.gust, 0); assert.equal(idle.warn, 0)
  assert.ok(Math.abs(idle.ang - Math.PI / 2) < 1e-9)
  const w = fxWindView(WIND, P - 1, true)
  assert.equal(w.gust, 0); assert.ok(w.warn > 0.9)
  assert.equal(fxWindView(WIND, P + 20, true).warn, 0)
  assert.equal(fxWindView(WIND, P + 20, true).gust, 1)
})

test('pad 회귀: 예고 길이·박자·뷰가 wind 추가 전과 같음', () => {
  const P = fxSteps(FX)
  assert.equal(fxWarnSteps(FX), Math.round(FX_WARN / STEP))
  assert.equal(isFxWarnStep(FX, P - Math.round(FX_WARN / STEP)), true)
  assert.equal(fxView(FX, P, true).pulse, 1)
  assert.equal(fxView(FX, P, true).warn, 0)
})
// ---------- ice (캐나다 얼음 바닥) ----------
import { iceProps, onIce, ICE_THICK } from '../src/fx.js'
const ICE = { type: 'ice', zones: [{ x: -1, z: 0, w: 2, d: 3, friction: 0.12 }, { x: 1, z: -2, w: 1, d: 1, friction: 0.08, y: 0.8 }] }

test('ice: 박자·예고 함수는 안전하게 빠지고 구역 임펄스·패드·뷰는 비어 있다', () => {
  assert.equal(hasFx(ICE), true)
  for (const n of [0, 1, 60, 3600]) { assert.equal(isFxStep(ICE, n), false); assert.equal(isFxWarnStep(ICE, n), false) }
  assert.deepEqual(fxZones(ICE), [])
  const p = fakeProduct(-1, 0.04, 0)
  assert.equal(applyFx([p], ICE, null), 0)
  assert.equal(p.log.length, 0)
  assert.deepEqual(fxPadView(ICE), [])
  assert.deepEqual(fxView(ICE, 100, true), { pulse: 0, warn: 0 })
})
test('ice: 구조물 변환(마찰·두께·높이)과 판 위 판정', () => {
  const pr = iceProps(ICE.zones)
  assert.equal(pr.length, 2)
  assert.deepEqual(pr[0].size, [2, ICE_THICK, 3])
  assert.equal(pr[0].friction, 0.12)
  assert.equal(pr[0].look, 'ice')
  assert.ok(Math.abs(pr[0].pos[1] - ICE_THICK / 2) < 1e-12)
  assert.ok(Math.abs(pr[1].pos[1] - (0.8 + ICE_THICK / 2)) < 1e-12)
  assert.equal(onIce(ICE.zones, -1, 0, 0.03), true)
  assert.equal(onIce(ICE.zones, 0.5, 0, 0.03), false)
  assert.equal(onIce(ICE.zones, 1, -2, 0.83), true) // 선반 위 판
  assert.equal(onIce(ICE.zones, 1, -2, 0.03), false) // 바닥 높이의 인형은 선반 위 판이 아님
})
