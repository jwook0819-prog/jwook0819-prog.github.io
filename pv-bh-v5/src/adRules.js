// 전면 광고 노출 판단 (순수 함수 — 저장·플러그인과 무관해서 단위 시험 가능)
// 규칙: 스테이지 클리어를 센 횟수(clears)가 every 의 배수가 되는 클리어마다 한 번. 같은 횟수에서 두 번 시도하지 않는다(handled).

// 클리어 1회 기록 → 새 상태
export function countClear(s) {
  return { ...s, clears: (s.clears || 0) + 1 }
}

// 지금 전면 광고 '차례'인가 (광고 제거·로드 여부와 무관한 순수 조건)
export function interDue(s, policy, now = Date.now()) {
  const clears = s.clears || 0
  if (clears <= 0 || clears % policy.interEveryClears !== 0) return false
  if ((s.handled || 0) === clears) return false // 이 클리어 횟수는 이미 처리함
  if ((s.interstitials || 0) >= policy.interDailyCap) return false
  if (now - (s.lastReward || 0) < policy.interSkipAfterRewardMs) return false
  return true
}
