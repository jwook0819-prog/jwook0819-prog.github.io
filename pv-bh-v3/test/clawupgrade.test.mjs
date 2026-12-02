// 집게 업그레이드 단위 시험 (node:test). 실행: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLAW_TIERS, CLAW_TIER_MAX, CLAW_MULT_CAP, clampTier, tierOf, clawMult, effectiveGripScale, nextTierInfo, planBuy, buyNext } from '../src/clawUpgrade.js'
import { TIERS as DEX_TIERS } from '../src/dexTier.js'
import { addPaid, paidLeft, freeCoins } from '../src/wallet.js'
import { PRODUCT_TYPES } from '../src/products.js'

test('가격표: 0단계 무료, 1,500 / 4,000 / 10,000 / 50,000 (2026-11-27 절반으로 인하, 합계 65,500)', () => {
  assert.deepEqual(CLAW_TIERS.map((x) => x.price), [0, 1500, 4000, 10000, 50000])
  assert.equal(CLAW_TIER_MAX, 4)
})

test('이름·색·기호: 한국어·영어 모두 있고, 도감 강화 등급 이름과 겹치지 않는다', () => {
  const banned = [...DEX_TIERS.map((t) => t.key), '브론즈', '실버', '골드', '플래티넘', '다이아몬드']
  for (const t of CLAW_TIERS) {
    assert.ok(t.name.ko && t.name.en)
    assert.ok(/^#[0-9a-f]{6}$/i.test(t.color) && /^#[0-9a-f]{6}$/i.test(t.chrome) && /^#[0-9a-f]{6}$/i.test(t.sleeve))
    for (const b of banned) assert.ok(!t.name.ko.toLowerCase().includes(b) && !t.name.en.toLowerCase().includes(b), `${t.name.ko} 가 ${b} 와 겹침`)
  }
  assert.equal(new Set(CLAW_TIERS.map((x) => x.badge)).size, CLAW_TIERS.length) // 단계마다 기호가 다름
  assert.equal(new Set(CLAW_TIERS.map((x) => x.color)).size, CLAW_TIERS.length)
})

test('배율: 0단계는 정확히 1(기존 물리 그대로), 단계마다 올라가고 상한 이하', () => {
  assert.equal(clawMult(0), 1)
  for (let i = 1; i < CLAW_TIER_MAX; i++) assert.ok(clawMult(i) > clawMult(i - 1)) // 3발 단계(0~3)만 단조 증가
  for (let i = 0; i < CLAW_TIERS.length; i++) assert.ok(clawMult(i) <= CLAW_MULT_CAP && CLAW_TIERS[i].mult <= CLAW_MULT_CAP, '데이터 배율이 상한을 넘음')
  assert.equal(effectiveGripScale(1.4, 0), 1.4) // 0단계: 스테이지 값 그대로
  assert.equal(effectiveGripScale(undefined, 0), 1)
  assert.ok(Math.abs(effectiveGripScale(1.2, 2) - 1.2 * clawMult(2)) < 1e-12)
  assert.equal(effectiveGripScale(NaN, 4), clawMult(4))
})

test('깨진 단계 값은 0~3 정수로 보정', () => {
  for (const [v, want] of [[undefined, 0], [null, 0], [-4, 0], [1.9, 1], [2, 2], [99, 4], ['2', 0], [NaN, 0], [Infinity, 0]]) assert.equal(clampTier(v), want, String(v))
  assert.equal(tierOf({}), 0)
  assert.equal(tierOf({ clawTier: 2 }), 2)
  assert.equal(clawMult(77), clawMult(4))
})

test('구매 판정: 순서대로 한 단계씩, 코인 부족, 최고 단계', () => {
  assert.deepEqual(planBuy(0, 1499), { ok: false, reason: 'coins', to: 0, price: 1500, need: 1 })
  assert.deepEqual(planBuy(0, 1500), { ok: true, reason: null, to: 1, price: 1500, need: 0 })
  assert.equal(planBuy(0, 999999).to, 1) // 코인이 많아도 한 번에 한 단계 (건너뛰기 없음)
  assert.equal(planBuy(1, 4000).price, 4000)
  assert.equal(planBuy(3, 49999).ok, false)
  assert.equal(planBuy(3, 50000).price, 50000)
  assert.equal(planBuy(4, 999999).reason, 'max')
  assert.equal(nextTierInfo(4), null)
  assert.equal(planBuy(0, NaN).ok, false)
})

test('buyNext: 코인 차감·단계 상승, 실패하면 상태 불변, 유료/무료 코인 순서', () => {
  const s = { coins: 6000, paid: [], clawTier: 0 }
  assert.equal(buyNext(s).ok, true)
  assert.deepEqual([s.coins, s.clawTier], [4500, 1])
  assert.equal(buyNext(s).ok, true) // 4,000
  assert.deepEqual([s.coins, s.clawTier], [500, 2])
  const before = JSON.stringify(s)
  assert.equal(buyNext(s).ok, false) // 10,000 부족
  assert.equal(JSON.stringify(s), before)
  s.coins = 100000
  assert.equal(buyNext(s).ok, true)
  assert.deepEqual([s.coins, s.clawTier], [90000, 3])
  assert.equal(buyNext(s).ok, true) // 50,000 = 4발 집게
  assert.deepEqual([s.coins, s.clawTier], [40000, 4])
  assert.equal(buyNext(s).reason, 'max')
  assert.deepEqual([s.coins, s.clawTier], [40000, 4])
  // 무료 코인 먼저, 부족분은 유료 lot 에서
  const w = { coins: 1400, paid: [], clawTier: 0 }
  addPaid(w, { orderId: 'o1', productId: 'coin_pack_s', bought: 300, at: 1 })
  assert.equal(w.coins, 1700)
  assert.equal(freeCoins(w), 1400)
  buyNext(w)
  assert.equal(w.coins, 200)
  assert.equal(paidLeft(w), 200)
  assert.equal(freeCoins(w), 0)
})

test('기존 물리값 보존: PRODUCT_TYPES.top 존재 · 0단계 배율 1', () => {
  assert.ok(Object.values(PRODUCT_TYPES).every((p) => Number.isFinite(p.top)))
  assert.equal(CLAW_TIERS[0].mult, 1)
  assert.equal(CLAW_TIERS[0].pct, 0)
})

test('옛 저장 호환: clawTier 가 없는 저장도 읽혀 0 단계', async () => {
  const mem = new Map()
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
  globalThis.document = { addEventListener() {}, visibilityState: 'visible' }
  globalThis.window = { addEventListener() {} }
  const { installViteEnv } = await import('./_envhook.mjs')
  installViteEnv()
  const store = await import('../src/storage.js?claw')
  // 최신 버전 저장에서 clawTier 키만 뺀 모양 (v5 옛 저장)
  store.reset()
  const old = JSON.parse(mem.get('omg_save'))
  delete old.clawTier
  mem.set('omg_save', JSON.stringify(old))
  const s2 = await import('../src/storage.js?claw2')
  assert.equal(tierOf(s2.load()), 0)
  // 깨진 값
  const bad = { ...old, clawTier: 'x' }
  mem.set('omg_save', JSON.stringify(bad))
  const s3 = await import('../src/storage.js?claw3')
  assert.equal(s3.load().clawTier, 0)
  const big = { ...old, clawTier: 42 }
  mem.set('omg_save', JSON.stringify(big))
  const s4 = await import('../src/storage.js?claw4')
  assert.equal(s4.load().clawTier, 4)
})

test('4발 집게(최종 단계): 발 4개, 나머지 단계는 3개, 이름은 전설, 순서 구매', () => {
  assert.deepEqual(CLAW_TIERS.map((x) => x.fingers), [3, 3, 3, 3, 4])
  assert.deepEqual(CLAW_TIERS.map((x) => x.name.ko.split(' ')[0]), ['기본', '고급', '희귀', '영웅', '전설'])
  assert.deepEqual(CLAW_TIERS.map((x) => x.name.en.split(' ')[0]), ['Basic', 'Uncommon', 'Rare', 'Epic', 'Legendary'])
  assert.equal(CLAW_TIERS[4].price, 50000)
  assert.equal(planBuy(3, 49999).ok, false)
  assert.equal(planBuy(3, 50000).to, 4)
  assert.ok(clawMult(4) > 0 && clawMult(4) <= CLAW_MULT_CAP) // 4발 단계 배율은 상한 이하
})

// ---------- 플레이 화면 발 개수 선택 (전설 보유자만) ----------
import { clampFingers, canChooseFingers, fingersOf, activeTier } from '../src/clawUpgrade.js'

test('발 개수 선택: 전설(4단계)이 없으면 선택 불가, 자기 단계 그대로', () => {
  for (const tier of [0, 1, 2, 3]) {
    const s = { clawTier: tier, clawFingers: 4 }
    assert.equal(canChooseFingers(s), false)
    assert.equal(fingersOf(s), 3)
    assert.equal(activeTier(s), tier) // clawFingers 가 4 여도 영향 없음
  }
  assert.equal(activeTier({ clawTier: 3, clawFingers: 3 }), 3)
  assert.equal(fingersOf({ clawTier: 3, clawFingers: 4 }), 3) // 전설 미보유자는 선택 무시
})

test('발 개수 선택: 전설 보유 + 4발(기본)·3발 모두 금색 전설 외형·전설 특전, 발 개수별 보정값만 다름', () => {
  const four = { clawTier: 4 } // clawFingers 없음 = 기본 4 (옛 저장과 같은 동작)
  assert.equal(canChooseFingers(four), true)
  assert.equal(fingersOf(four), 4)
  assert.equal(activeTier(four), 4)
  assert.equal(clawMult(activeTier(four), fingersOf(four)), 1.4)
  assert.equal(CLAW_TIERS[activeTier(four)].key, 'legend')
  const three = { clawTier: 4, clawFingers: 3 }
  assert.equal(fingersOf(three), 3)
  assert.equal(activeTier(three), 4) // 3발이어도 전설 단계 (영웅 아님)
  assert.equal(tierInfo3(activeTier(three)).key, 'legend') // 외형은 항상 금색
  assert.equal(tierInfo3(activeTier(three)).color, '#ffae00')
  assert.equal(clawMult(4, 3), 1.6) // 3발 보정 = 영웅 3발 기준 배율
  assert.equal(effectiveGripScale(1, activeTier(three), fingersOf(three)), 1.6)
  // 전설 특전(운반 힘 유지 1.0·마찰 1.4)은 3발·4발 모두 그대로, 영웅(마찰 없음)과 다름
  assert.deepEqual(perkOf(4, 3), { carryEnd: 1.0, assist: 0, fric: 1.4 })
  assert.deepEqual(perkOf(4, 4), { carryEnd: 1.0, assist: 0, fric: 1.4 })
  assert.equal(perkOf(3, 3).fric, undefined)
  // 다른 단계는 발 개수 인자와 상관없이 단계 값 그대로
  assert.equal(clawMult(3, 4), 1.6)
  assert.deepEqual(CLAW_TIERS[4].fingerOptions, [3, 4])
  // 전설을 쓰되 3발을 고르고, 낮은 단계를 쓰기로 바꾸면 선택 무시·그 단계 값
  const low = { clawTier: 4, clawFingers: 3, clawUse: 2 }
  assert.equal(canChooseFingers(low), false)
  assert.equal(activeTier(low), 2)
  assert.equal(fingersOf(low), 3)
  assert.equal(clampFingers(5), 4)
  assert.equal(clampFingers('3'), 4)
})
const tierInfo3 = (t) => CLAW_TIERS[t]

test('발 개수 선택 저장: 기본 4, 3 저장 유지, 깨진 값은 4', async () => {
  const mem = new Map()
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
  globalThis.document = { addEventListener() {}, visibilityState: 'visible' }
  globalThis.window = { addEventListener() {} }
  const { installViteEnv } = await import('./_envhook.mjs')
  installViteEnv()
  const a = await import('../src/storage.js?fing1')
  a.reset()
  assert.equal(a.load().clawFingers, 4)
  a.update((s) => { s.clawTier = 4; s.clawFingers = 3 })
  a.save()
  const b = await import('../src/storage.js?fing2') // 앱 재시작 = 다시 읽기
  assert.equal(b.load().clawFingers, 3)
  const saved = JSON.parse(mem.get('omg_save'))
  delete saved.clawFingers
  mem.set('omg_save', JSON.stringify(saved))
  const c = await import('../src/storage.js?fing3')
  assert.equal(c.load().clawFingers, 4) // 옛 저장
  mem.set('omg_save', JSON.stringify({ ...saved, clawFingers: 'x' }))
  const d = await import('../src/storage.js?fing4')
  assert.equal(d.load().clawFingers, 4)
})

// ---------- 단계 특전(운반 중 쥐는 힘 유지·마찰) (2026-11-06) ----------
import { perkOf, applyTierToClaw } from '../src/clawUpgrade.js'

test('단계 특전: 0단계는 빈 값(기존과 같음), 단계가 오를수록 운반 힘 유지가 커지고, 전설만 발 마찰 보너스', () => {
  const p0 = perkOf(0)
  assert.equal(p0.carryEnd, undefined)
  assert.equal(p0.fric, undefined)
  const ends = [1, 2, 3, 4].map((t) => perkOf(t).carryEnd)
  for (let i = 1; i < ends.length; i++) assert.ok(ends[i] >= ends[i - 1])
  assert.ok(ends[0] > 0.25) // 기본 운반 끝 힘(0.25)보다 큼
  assert.ok(perkOf(4).fric > 1 && perkOf(3).fric === undefined)
  // 안내 퍼센트: 단계마다 올라가고 0단계는 0, 100 미만
  const pcts = CLAW_TIERS.map((x) => x.pct)
  assert.equal(pcts[0], 0)
  for (let i = 1; i < pcts.length; i++) assert.ok(pcts[i] > pcts[i - 1] && pcts[i] < 100)
})

test('전설 3발·4발: 전설 특전 + 발 개수별 배율 (applyTierToClaw)', () => {
  const log = []
  const claw = { setGripScale: (v) => log.push(['g', v]), setPerk: (p) => log.push(['p', p]) }
  const s3 = { clawTier: 4, clawFingers: 3 }
  applyTierToClaw(claw, 1, activeTier(s3), fingersOf(s3))
  assert.deepEqual(log[0], ['g', 1.6])
  assert.equal(log[1][1].carryEnd, perkOf(4).carryEnd)
  assert.equal(log[1][1].fric, perkOf(4).fric) // 전설 마찰 특전은 3발에도
  log.length = 0
  const s4 = { clawTier: 4, clawFingers: 4 }
  applyTierToClaw(claw, 1, activeTier(s4), fingersOf(s4))
  assert.deepEqual(log[0], ['g', 1.4])
  assert.equal(log[1][1].fric, perkOf(4).fric)
  log.length = 0
  applyTierToClaw(claw, 1.2, 0)
  assert.deepEqual(log[0], ['g', 1.2]) // 0단계: 스테이지 값 그대로
})
