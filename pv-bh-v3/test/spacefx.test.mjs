// spaceFx.js(우주 스테이지 신규 기믹 3종: 부양·매몰·낙하 조각) 단위 시험 (node:test). 순수 함수 + 가짜 바디만 쓴다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/config.js'
import {
  FLOAT_DEFAULTS, isFloatFx, isFloatTarget, floatOffset, floatTargetVy, applyFloat,
  BURIAL_DEFAULTS, isBurialFx, burialStepsPerEvent, isBurialEventStep, applyBurialEvent, stepBurialTimers, pokeBuried,
  DEBRIS_DEFAULTS, isDebrisFx, debrisStepsPerSpawn, isDebrisSpawnStep, canSpawnDebris, debrisSpawnPos, spawnDebrisChunk, stepDebrisChunk, stepDebris,
  STORM_DEFAULTS, isStormFx, stormIntensity, stormTargetVel, applyStorm,
  GRAVITY_CYCLE_DEFAULTS, isGravityCycleActive, gravityCycleFactor,
  EXIT_SUCTION_DEFAULTS, exitSuctionStrength, applyExitSuction,
} from '../src/spaceFx.js'

test('gravityCycle: 판정 — 음수 중력만 대상(지구 등 중력 없음/양수는 대상 아님)', () => {
  assert.equal(isGravityCycleActive(-0.9), true)
  assert.equal(isGravityCycleActive(-9.81), true)
  assert.equal(isGravityCycleActive(undefined), false)
  assert.equal(isGravityCycleActive(null), false)
  assert.equal(isGravityCycleActive(0), false)
})

test('gravityCycle: t=0 은 항상 1배(평소 중력), 반주기 지점은 offFrac, 한 주기 뒤 다시 1배 — 코사인·무작위 없음', () => {
  const { period, offFrac } = GRAVITY_CYCLE_DEFAULTS
  assert.equal(gravityCycleFactor(0, period, offFrac), 1)
  assert.ok(Math.abs(gravityCycleFactor(period / 2, period, offFrac) - offFrac) < 1e-9)
  assert.ok(Math.abs(gravityCycleFactor(period, period, offFrac) - 1) < 1e-9)
  // 범위는 항상 [offFrac, 1] 안
  for (let t = 0; t <= period; t += 0.37) {
    const f = gravityCycleFactor(t, period, offFrac)
    assert.ok(f >= offFrac - 1e-9 && f <= 1 + 1e-9)
  }
})

// ---------- 출구 흡입 ----------
const EXIT = { x: 1.9, z: 1.9 }

test('exitSuctionStrength: 출구 중심에서 최대(1), 반경 밖은 0, 거리에 비례해 선형 감소', () => {
  assert.equal(exitSuctionStrength(0, 1.0), 1)
  assert.ok(Math.abs(exitSuctionStrength(0.5, 1.0) - 0.5) < 1e-9)
  assert.equal(exitSuctionStrength(1.0, 1.0), 0)
  assert.equal(exitSuctionStrength(2.0, 1.0), 0)
})

test('applyExitSuction: 반경 안의 인형만 출구 쪽으로 당기고 아래로 눌림, 집게에 들린·이미 획득한 건 그대로', () => {
  const near = fakeProduct(1.5, 0.3, 1.5) // 출구(1.9,1.9)에서 거리 약 0.57, radius 1.0 안
  const far = fakeProduct(-1.5, 0.3, -1.5) // 멀리 있어 영향 없음
  const acquired = fakeProduct(1.8, 0.3, 1.8, { acquired: true })
  const held = fakeProduct(1.85, 0.3, 1.85)
  const n = applyExitSuction([near, far, acquired, held], EXIT, (p) => p === held)
  assert.equal(n, 1) // near 만 영향받음
  assert.equal(near.log.some((e) => Array.isArray(e) && e[0] === 'setLinvel'), true)
  const call = near.log.find((e) => Array.isArray(e) && e[0] === 'setLinvel')[1]
  assert.ok(call.x > 0) // 출구(+x,+z 방향)로 당겨짐
  assert.ok(call.z > 0)
  assert.ok(call.y < 0) // 아래로도 눌림
  assert.equal(far.log.some((e) => Array.isArray(e) && e[0] === 'setLinvel'), false)
  assert.equal(acquired.log.some((e) => Array.isArray(e) && e[0] === 'setLinvel'), false)
  assert.equal(held.log.some((e) => Array.isArray(e) && e[0] === 'setLinvel'), false)
})



function fakeProduct(x, y, z, extra = {}) {
  const log = []
  let vel = { x: 0, y: 0, z: 0 }
  let addMass = 0
  return {
    typeId: 'rocketkeyring',
    acquired: false,
    log,
    getAddMass: () => addMass,
    body: {
      translation: () => ({ x, y, z }),
      mass: () => 2,
      linvel: () => vel,
      setLinvel: (v) => { vel = v; log.push(['setLinvel', v]) },
      setAdditionalMass: (m) => { addMass = m; log.push(['setAdditionalMass', m]) },
      wakeUp: () => log.push('wake'),
      applyImpulse: (v) => log.push(v),
    },
    ...extra,
  }
}

// ---------- 달: Floater ----------
const FLOAT = { type: 'float', ids: ['rocketkeyring'], period: 4, amplitude: 0.5, k: 3, maxVy: 1.3, phaseStep: 1 }

test('float: 타입 판정·대상 판정', () => {
  assert.equal(isFloatFx(FLOAT), true)
  assert.equal(isFloatFx(null), false)
  assert.equal(isFloatFx({ type: 'wind' }), false)
  assert.equal(isFloatTarget(FLOAT, 'rocketkeyring'), true)
  assert.equal(isFloatTarget(FLOAT, 'astrobear'), false)
  assert.equal(isFloatTarget({ type: 'float' }, 'astrobear'), true) // ids 없으면 전부 대상
})

test('float: 목표 오프셋은 0에서 시작해 amplitude 까지 오르고 다시 0으로(코사인, 무작위 없음)', () => {
  assert.ok(Math.abs(floatOffset(FLOAT, 0)) < 1e-9)
  assert.ok(Math.abs(floatOffset(FLOAT, FLOAT.period / 2) - FLOAT.amplitude) < 1e-9)
  assert.ok(Math.abs(floatOffset(FLOAT, FLOAT.period)) < 1e-9)
  // 같은 입력 = 같은 출력
  assert.equal(floatOffset(FLOAT, 1.3), floatOffset(FLOAT, 1.3))
  // 위상차가 있으면 같은 tSec 에도 다른 값
  assert.notEqual(floatOffset(FLOAT, 0.5, 0), floatOffset(FLOAT, 0.5, 1))
})

test('float: soft target y — 목표보다 낮으면 위로, 상한(maxVy) 넘지 않음', () => {
  const vy = floatTargetVy(FLOAT, 0.1, 0.1, 0) // t=0, target=baseY(오프셋 0)와 같음 → 거의 0
  assert.ok(Math.abs(vy) < 1e-6)
  const vyUp = floatTargetVy(FLOAT, 0.1, 0.1, FLOAT.period / 4) // 목표가 올라가는 중
  assert.ok(vyUp > 0)
  const vyClamped = floatTargetVy({ ...FLOAT, k: 1000 }, 0.1, 0.1, FLOAT.period / 4)
  assert.ok(vyClamped <= FLOAT.maxVy + 1e-9)
})

test('applyFloat: 대상만 속도 조정, 집게에 들린·획득된·바닥 아래는 제외, 수평 속도는 유지', () => {
  const target = fakeProduct(0, 0.3, 0)
  const other = fakeProduct(1, 0.3, 0, { typeId: 'astrobear' })
  const held = fakeProduct(0, 0.3, 0)
  const acq = fakeProduct(0, 0.3, 0, { acquired: true })
  const n = applyFloat([target, other, acq, held], FLOAT, FLOAT.period / 4, (p) => p === held)
  assert.equal(n, 1)
  assert.equal(other.log.length, 0)
  assert.equal(acq.log.length, 0)
  assert.equal(held.log.length, 0)
  const call = target.log.find((v) => Array.isArray(v) && v[0] === 'setLinvel')
  assert.ok(call)
  assert.equal(call[1].x, 0) // 수평 속도 유지(기존 0)
})

test('applyFloat: float 아닌 fx 는 아무것도 안 함', () => {
  const p = fakeProduct(0, 0.3, 0)
  assert.equal(applyFloat([p], { type: 'wind' }, 1), 0)
  assert.equal(p.log.length, 0)
})

// ---------- 화성: Burial ----------
const BURY = { type: 'burial', period: 8, buryCount: 2, maxBuried: 3, releaseContacts: 3, releaseSeconds: 10, contactCooldown: 0.5, pokeRadius: 0.5 }

test('burial: 이벤트 스텝 판정', () => {
  const P = burialStepsPerEvent(BURY)
  assert.equal(P, Math.round(8 / STEP))
  assert.equal(isBurialEventStep(BURY, 0), false)
  assert.equal(isBurialEventStep(BURY, P), true)
  assert.equal(isBurialEventStep(BURY, P - 1), false)
  assert.equal(isBurialFx(BURY), true)
  assert.equal(isBurialFx({ type: 'pad' }), false)
})

test('applyBurialEvent: buryCount 만큼 결정적으로 묻고, maxBuried 를 넘지 않음, 들린/획득 제외', () => {
  const ps = [fakeProduct(0, 0.3, 0), fakeProduct(1, 0.3, 0), fakeProduct(2, 0.3, 0), fakeProduct(3, 0.3, 0, { acquired: true })]
  const buried1 = applyBurialEvent(ps, BURY, 0, null)
  assert.equal(buried1.length, 2)
  assert.equal(ps.filter((p) => p.buried).length, 2)
  const buried2 = applyBurialEvent(ps, BURY, 1, null)
  assert.equal(buried2.length, 1) // maxBuried 3, 이미 2개 묻혀 있어 1개만 더
  assert.equal(ps.filter((p) => p.buried).length, 3)
  const buried3 = applyBurialEvent(ps, BURY, 2, null)
  assert.equal(buried3.length, 0) // room 없음(획득된 건 대상 아님이라 전부 묻힘)
  // 같은 입력 = 같은 선택(무작위 없음)
  const psA = [fakeProduct(0, 0.3, 0), fakeProduct(1, 0.3, 0), fakeProduct(2, 0.3, 0)]
  const psB = [fakeProduct(0, 0.3, 0), fakeProduct(1, 0.3, 0), fakeProduct(2, 0.3, 0)]
  applyBurialEvent(psA, BURY, 5, null)
  applyBurialEvent(psB, BURY, 5, null)
  assert.deepEqual(psA.map((p) => !!p.buried), psB.map((p) => !!p.buried))
})

test('applyBurialEvent: 집게에 들린 인형은 대상에서 제외', () => {
  const held = fakeProduct(0, 0.3, 0)
  const free = fakeProduct(1, 0.3, 0)
  const buried = applyBurialEvent([held, free], { ...BURY, buryCount: 2 }, 0, (p) => p === held)
  assert.equal(buried.length, 1)
  assert.equal(buried[0], free)
})

test('stepBurialTimers: 접촉 횟수를 채우거나 시간이 다 되면 해제', () => {
  const p = fakeProduct(0, 0.3, 0, { buried: true, buryTimer: 0, buryContacts: 0, buryCooldown: 0 })
  for (let i = 0; i < 5; i++) stepBurialTimers([p], BURY, 1) // 5초, 아직 해제 안 됨
  assert.equal(p.buried, true)
  stepBurialTimers([p], BURY, 10) // 총 15초 >= releaseSeconds(10)
  assert.equal(p.buried, false)

  const p2 = fakeProduct(0, 0.3, 0, { buried: true, buryTimer: 0, buryContacts: 3, buryCooldown: 0 })
  const released = stepBurialTimers([p2], BURY, STEP)
  assert.equal(released, 1)
  assert.equal(p2.buried, false)
})

test('pokeBuried: 거리 안에서 쿨다운 끝났을 때만 접촉 집계, 묻히지 않은 건 무시', () => {
  const p = fakeProduct(0, 0.3, 0, { buried: true, buryContacts: 0, buryCooldown: 0 })
  const far = fakeProduct(5, 0.3, 0, { buried: true, buryContacts: 0, buryCooldown: 0 })
  const notBuried = fakeProduct(0, 0.3, 0, { buried: false, buryContacts: 0, buryCooldown: 0 })
  const n = pokeBuried([p, far, notBuried], BURY, { x: 0, z: 0 })
  assert.equal(n, 1)
  assert.equal(p.buryContacts, 1)
  assert.ok(p.buryCooldown > 0)
  // 쿨다운 중이면 다시 접촉해도 집계 안 됨
  const n2 = pokeBuried([p], BURY, { x: 0, z: 0 })
  assert.equal(n2, 0)
  assert.equal(p.buryContacts, 1)
})

// ---------- 토성: Debris ----------
const DEBRIS = { type: 'debris', period: 2, fallSpeed: 1, spawnY: 2, landY: 0, captureRadius: 0.5, capPerDoll: 2, massPerChunk: 0.4, maxActive: 3, meltSeconds: 5, spots: [{ x: 0, z: 0 }, { x: 1, z: 1 }] }

test('debris: 스폰 스텝 판정·상한·위치 순환', () => {
  const P = debrisStepsPerSpawn(DEBRIS)
  assert.equal(P, Math.round(2 / STEP))
  assert.equal(isDebrisSpawnStep(DEBRIS, P), true)
  assert.equal(isDebrisSpawnStep(DEBRIS, 0), false)
  assert.equal(isDebrisFx(DEBRIS), true)
  assert.deepEqual(debrisSpawnPos(DEBRIS, 0), { x: 0, z: 0 })
  assert.deepEqual(debrisSpawnPos(DEBRIS, 1), { x: 1, z: 1 })
  assert.deepEqual(debrisSpawnPos(DEBRIS, 2), { x: 0, z: 0 }) // 순환
  assert.equal(canSpawnDebris([1, 2], DEBRIS), true)
  assert.equal(canSpawnDebris([1, 2, 3], DEBRIS), false)
})

test('spawnDebrisChunk: 초기 상태', () => {
  const c = spawnDebrisChunk(DEBRIS, 0)
  assert.deepEqual(c, { x: 0, z: 0, y: 2, landed: false, meltTimer: 0, targetProduct: null })
})

test('stepDebrisChunk: 떨어지다 바닥에 닿으면 landed, 가까운 인형에 달라붙어 debrisLoad·질량 증가', () => {
  const doll = fakeProduct(0, 0.3, 0)
  const chunk = spawnDebrisChunk(DEBRIS, 0) // x:0,z:0,y:2
  for (let i = 0; i < 10 && !chunk.landed; i++) stepDebrisChunk(DEBRIS, chunk, [doll], 0.3)
  assert.equal(chunk.landed, true)
  assert.equal(doll.debrisLoad, 1)
  assert.equal(doll.getAddMass(), 0.4)
  assert.equal(chunk.targetProduct, doll)
})

test('stepDebrisChunk: capPerDoll 넘으면 그 인형엔 더 안 붙음', () => {
  const doll = fakeProduct(0, 0.3, 0, { debrisLoad: 2 })
  const chunk = spawnDebrisChunk(DEBRIS, 0)
  for (let i = 0; i < 10 && !chunk.landed; i++) stepDebrisChunk(DEBRIS, chunk, [doll], 0.3)
  assert.equal(chunk.landed, true)
  assert.equal(doll.debrisLoad, 2) // 그대로
  assert.equal(chunk.targetProduct, null)
})

test('stepDebris: 녹은 조각은 목록에서 빠지고, 붙어있던 인형의 하중·질량도 되돌림', () => {
  const doll = fakeProduct(0, 0.3, 0)
  let chunks = [spawnDebrisChunk(DEBRIS, 0)]
  for (let i = 0; i < 10; i++) chunks = stepDebris(chunks, DEBRIS, [doll], 0.3) // 랜딩 + 붙음
  assert.equal(chunks.length, 1)
  assert.equal(doll.debrisLoad, 1)
  for (let i = 0; i < 20; i++) chunks = stepDebris(chunks, DEBRIS, [doll], 0.5) // meltSeconds(5) 지나 녹음
  assert.equal(chunks.length, 0)
  assert.equal(doll.debrisLoad, 0)
  assert.equal(doll.getAddMass(), 0)
})

test('DEFAULTS 상수: fx 필드가 없을 때 안전한 값(0 이하 아님)', () => {
  assert.ok(FLOAT_DEFAULTS.period > 0 && FLOAT_DEFAULTS.amplitude > 0)
  assert.ok(BURIAL_DEFAULTS.period > 0 && BURIAL_DEFAULTS.releaseContacts > 0)
  assert.ok(DEBRIS_DEFAULTS.period > 0 && DEBRIS_DEFAULTS.maxActive > 0)
})

// ---------- 목성: Storm Vortex ----------
const STORM = { type: 'storm', period: 4, radius: 1.5, swirl: 1, push: 0.4, k: 2, maxSpeed: 1.8, center: { x: 0, z: 0 } }

test('storm: 타입 판정', () => {
  assert.equal(isStormFx(STORM), true)
  assert.equal(isStormFx(null), false)
  assert.equal(isStormFx({ type: 'wind' }), false)
})

test('storm: 세기는 0에서 시작해 1까지 올랐다 다시 0으로(코사인, 무작위 없음)', () => {
  assert.ok(Math.abs(stormIntensity(STORM, 0)) < 1e-9)
  assert.ok(Math.abs(stormIntensity(STORM, STORM.period / 2) - 1) < 1e-9)
  assert.ok(Math.abs(stormIntensity(STORM, STORM.period)) < 1e-9)
  assert.equal(stormIntensity(STORM, 1.3), stormIntensity(STORM, 1.3)) // 같은 입력 = 같은 출력
})

test('stormTargetVel: 중심에서는 0, 접선 방향(소용돌이)·바깥 방향(원심력) 성분을 함께 가짐', () => {
  assert.deepEqual(stormTargetVel(STORM, 0, 0, STORM.period / 2), { vx: 0, vz: 0 }) // 중심(분모 0 방지)
  const v = stormTargetVel(STORM, 1, 0, STORM.period / 2) // x축 위, 세기 1
  // 접선 방향(반시계) 성분: (0,1) 쪽, 바깥 방향 성분: (1,0) 쪽 → vx 는 push 성분만큼 양수, vz 는 swirl 성분만큼 양수
  assert.ok(v.vz > 0)
  assert.ok(Math.abs(v.vx - STORM.push) < 1e-9)
})

test('applyStorm: 반경 밖·집게에 들린·획득된 인형은 영향 없음, 영향 받은 인형은 속도 상한을 넘지 않음', () => {
  const near = fakeProduct(1, 0.3, 0)
  const far = fakeProduct(10, 0.3, 0)
  const held = fakeProduct(1, 0.3, 0)
  const acq = fakeProduct(1, 0.3, 0, { acquired: true })
  const n = applyStorm([near, far, held, acq], STORM, STORM.period / 2, 1 / 60, (p) => p === held)
  assert.equal(n, 1)
  assert.equal(far.log.length, 0)
  assert.equal(held.log.length, 0)
  assert.equal(acq.log.length, 0)
  const call = near.log.find((v) => Array.isArray(v) && v[0] === 'setLinvel')
  assert.ok(call)
  assert.ok(Math.hypot(call[1].x, call[1].z) <= STORM.maxSpeed + 1e-6)
  assert.equal(call[1].y, 0) // y(수직) 속도는 그대로 유지(수평만 조정)
})

test('applyStorm: storm 아닌 fx 는 아무것도 안 함', () => {
  const p = fakeProduct(1, 0.3, 0)
  assert.equal(applyStorm([p], { type: 'wind' }, 1, 1 / 60), 0)
  assert.equal(p.log.length, 0)
})

test('STORM_DEFAULTS: fx 필드가 없을 때 안전한 값', () => {
  assert.ok(STORM_DEFAULTS.period > 0 && STORM_DEFAULTS.radius > 0 && STORM_DEFAULTS.maxSpeed > 0)
})
