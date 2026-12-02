// 도감 조각 티어 (LoL 식 테두리). import 없는 순수 함수 — node 에서 그대로 시험한다.
// 조각은 쓰지 않고 누적 조각 수로 단계가 오른다. 저장의 enhance = 이미 수령한 단계 수(0~5).
export const TIERS = [
  { key: 'bronze', need: 5, reward: 5 },
  { key: 'silver', need: 15, reward: 10 },
  { key: 'gold', need: 40, reward: 20 },
  { key: 'platinum', need: 100, reward: 40 },
  { key: 'diamond', need: 250, reward: 80 },
]
export const TIER_MAX = TIERS.length

const int = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0)

// 누적 조각 -> 도달한 단계 수 (0~5)
export function tierReached(shards) {
  const n = int(shards)
  let r = 0
  for (let i = 0; i < TIERS.length; i++) if (n >= TIERS[i].need) r = i + 1
  return r
}

// 저장된 수령 단계 수 -> 0~5 정수
export const claimedTiers = (enhance) => Math.min(TIER_MAX, int(enhance))

// 수령 계획: 아직 안 받은 단계(claimed..reached)의 보상 합계. 비정상 저장(수령 > 도달)이면 받을 것 없음
export function planClaim(shards, enhance) {
  const reached = tierReached(shards)
  const claimed = claimedTiers(enhance)
  if (claimed >= reached) return { from: claimed, to: claimed, reward: 0, count: 0 }
  let reward = 0
  for (let i = claimed; i < reached; i++) reward += TIERS[i].reward
  return { from: claimed, to: reached, reward, count: reached - claimed }
}

// 수령 시도 판정(순수): 전액을 넣을 여유가 없으면 아무것도 하지 않는다(전부 아니면 무수령)
// 반환 { ok, reason: 'none'|'full'|null, reward, to }
export function tryClaim(shards, enhance, coins, coinsMax) {
  const p = planClaim(shards, enhance)
  if (!p.reward) return { ok: false, reason: 'none', reward: 0, to: p.to }
  const room = Math.max(0, coinsMax - (Number.isFinite(coins) ? coins : 0))
  if (room < p.reward) return { ok: false, reason: 'full', reward: p.reward, to: p.from }
  return { ok: true, reason: null, reward: p.reward, to: p.to }
}

export const canClaim = (shards, enhance) => planClaim(shards, enhance).reward > 0

// 진행 표시: 현재 단계, 다음 단계(없으면 null), 조각 수, 다음 기준
export function progress(shards, enhance) {
  const n = int(shards)
  const tier = tierReached(n)
  const next = tier < TIER_MAX ? TIERS[tier] : null
  const plan = planClaim(n, enhance)
  return { shards: n, tier, next, need: next ? next.need : null, pending: plan.reward, claimable: plan.reward > 0 }
}
