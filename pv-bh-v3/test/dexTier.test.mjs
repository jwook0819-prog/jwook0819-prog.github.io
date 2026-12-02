// dexTier.js 단위 시험 (node:test). 실행: npm run test:unit
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TIERS, TIER_MAX, tierReached, claimedTiers, planClaim, canClaim, progress, tryClaim } from '../src/dexTier.js'
import { addFree, COINS_MAX } from '../src/wallet.js'

test('티어 표: 기준 5/15/40/100/250, 보상 5/10/20/40/80', () => {
  assert.deepEqual(TIERS.map((x) => x.key), ['bronze', 'silver', 'gold', 'platinum', 'diamond'])
  assert.deepEqual(TIERS.map((x) => x.need), [5, 15, 40, 100, 250])
  assert.deepEqual(TIERS.map((x) => x.reward), [5, 10, 20, 40, 80])
  assert.equal(TIER_MAX, 5)
})

test('경계값: 직전 값은 이전 단계, 기준 값은 다음 단계', () => {
  const cases = [[0, 0], [4, 0], [5, 1], [14, 1], [15, 2], [39, 2], [40, 3], [99, 3], [100, 4], [249, 4], [250, 5], [9999, 5]]
  for (const [shards, tier] of cases) assert.equal(tierReached(shards), tier, `shards ${shards}`)
})

test('비정상 입력: 음수·소수·NaN·문자열·undefined', () => {
  assert.equal(tierReached(-10), 0)
  assert.equal(tierReached(4.99), 0)
  assert.equal(tierReached(5.2), 1)
  assert.equal(tierReached(NaN), 0)
  assert.equal(tierReached(Infinity), 0)
  assert.equal(tierReached(undefined), 0)
  assert.equal(tierReached('100'), 0)
  assert.equal(claimedTiers(-3), 0)
  assert.equal(claimedTiers(2.9), 2)
  assert.equal(claimedTiers(99), 5)
  assert.equal(claimedTiers(NaN), 0)
  assert.equal(claimedTiers(undefined), 0)
})

test('수령 계획: 단계별 보상', () => {
  assert.deepEqual(planClaim(5, 0), { from: 0, to: 1, reward: 5, count: 1 })
  assert.deepEqual(planClaim(15, 1), { from: 1, to: 2, reward: 10, count: 1 })
  assert.equal(planClaim(40, 2).reward, 20)
  assert.equal(planClaim(100, 3).reward, 40)
  assert.equal(planClaim(250, 4).reward, 80)
  assert.equal(planClaim(4, 0).reward, 0)
})

test('다중 단계 한꺼번에: 조각 100 -> 5+10+20+40 = 75', () => {
  const p = planClaim(100, 0)
  assert.equal(p.reward, 75)
  assert.equal(p.to, 4)
  assert.equal(p.count, 4)
  assert.equal(planClaim(250, 0).reward, 155)
  assert.equal(planClaim(250, 2).reward, 20 + 40 + 80)
})

test('이중 수령 방지: 수령 후 enhance=도달이면 더 받을 게 없다', () => {
  const p = planClaim(100, 0)
  assert.equal(planClaim(100, p.to).reward, 0)
  assert.equal(canClaim(100, p.to), false)
  assert.equal(canClaim(100, 0), true)
  // 조각이 더 쌓여 새 단계가 열리면 그 단계만
  assert.equal(planClaim(250, p.to).reward, 80)
})

test('최고 티어 처리: 다음 단계 없음', () => {
  const p = progress(250, 5)
  assert.equal(p.tier, 5)
  assert.equal(p.next, null)
  assert.equal(p.need, null)
  assert.equal(p.claimable, false)
  assert.equal(p.pending, 0)
  const q = progress(250, 0)
  assert.equal(q.claimable, true)
  assert.equal(q.pending, 155)
})

test('진행 정보: 다음 기준과 현재 단계', () => {
  assert.deepEqual({ t: progress(0, 0).tier, n: progress(0, 0).need }, { t: 0, n: 5 })
  assert.deepEqual({ t: progress(7, 1).tier, n: progress(7, 1).need }, { t: 1, n: 15 })
  assert.equal(progress(7, 1).claimable, false)
  assert.equal(progress(7, 0).pending, 5)
})

test('비정상 저장: enhance 가 도달보다 크면 받을 것 없음(음수 보상·되돌림 없음)', () => {
  assert.equal(planClaim(5, 4).reward, 0)
  assert.equal(planClaim(5, 4).to, 4)
  assert.equal(planClaim(0, 5).reward, 0)
  assert.equal(planClaim(-5, -1).reward, 0)
  assert.equal(planClaim(NaN, NaN).reward, 0)
  assert.equal(planClaim(100, 99).reward, 0)
  assert.equal(planClaim(100, 1.9).reward, 10 + 20 + 40)
})

test('코인 지급액 검증: addFree 로 표의 합계가 그대로 들어간다', () => {
  const s = { coins: 200 }
  const p = planClaim(100, 0)
  assert.equal(addFree(s, p.reward, 'dexTier'), 75)
  assert.equal(s.coins, 275)
  // 상한: 남은 자리만큼만
  const full = { coins: COINS_MAX - 3 }
  assert.equal(addFree(full, 75, 'dexTier'), 3)
  assert.equal(full.coins, COINS_MAX)
  const maxed = { coins: COINS_MAX }
  assert.equal(addFree(maxed, 5, 'dexTier'), 0)
})

test('전 단계 합계 = 155', () => {
  assert.equal(TIERS.reduce((a, x) => a + x.reward, 0), 155)
  assert.equal(planClaim(250, 0).reward, 155)
})

test('상한 경계: 전액 가능 / 1 모자람 / 상한에 정확히 닿음 (전부 아니면 무수령)', () => {
  const MAX = COINS_MAX
  // 보상 35 (조각 40, 수령 0 -> 5+10+20)
  const fit = tryClaim(40, 0, MAX - 35, MAX) // 정확히 닿음
  assert.deepEqual(fit, { ok: true, reason: null, reward: 35, to: 3 })
  const ok = tryClaim(40, 0, 200, MAX)
  assert.equal(ok.ok, true)
  const short = tryClaim(40, 0, MAX - 34, MAX) // 1 모자람
  assert.deepEqual(short, { ok: false, reason: 'full', reward: 35, to: 0 })
  const ten = tryClaim(40, 0, MAX - 10, MAX) // 예: 9999989 에서 35
  assert.equal(ten.ok, false)
  assert.equal(ten.to, 0)
  assert.equal(tryClaim(40, 0, MAX, MAX).ok, false)
  assert.equal(tryClaim(4, 0, 0, MAX).reason, 'none')
  assert.equal(tryClaim(40, 3, MAX, MAX).reason, 'none') // 받을 게 없으면 상한이어도 none
  // 정확히 닿는 경우 실제 지급과 일치
  const s = { coins: MAX - 35 }
  assert.equal(addFree(s, fit.reward, 'dexTier'), 35)
  assert.equal(s.coins, MAX)
})
