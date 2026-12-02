// 상점 규칙 중 순수 계산만 모은 파일(브라우저·저장 의존 없음, node 단위 시험 대상).
import { UNLOCK_COUNTRIES, ENT_UNLOCK } from './iapConfig.js?v=11'

// 진행(앞 나라 클리어)으로 열리는 나라인가. index = 나라 순서(0=한국), clearedAt(i) = i번째 나라를 클리어했는가.
// 구매 권한·테스트 빌드 전체 열림은 보지 않는다(그건 world.js isUnlocked 가 합친다).
export const openedByProgress = (index, clearedAt) => index === 0 || (index > 0 && !!clearedAt(index - 1))

// 해금 상품 id → 나라 id. 해금 상품이 아니거나 ENT_UNLOCK 에 권한이 없으면 undefined
export const unlockCountryOfProduct = (id) => UNLOCK_COUNTRIES.find((c) => ENT_UNLOCK[c] && ENT_UNLOCK[c] === id)

// 출석 플러스 추천 팝업: 닫은 날(dismissDay, 'YYYY-MM-DD', 없으면 '')부터 NUDGE_HIDE_DAYS 일 동안 숨긴다.
// 시계를 과거로 돌려 날짜 차가 음수가 되면 숨김을 풀어 보여 준다(단순 안전값).
export const NUDGE_HIDE_DAYS = 7
const dayNum = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : NaN
}
export function nudgeHidden(dismissDay, today, days = NUDGE_HIDE_DAYS) {
  const a = dayNum(dismissDay)
  const b = dayNum(today)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  const diff = b - a
  return diff >= 0 && diff < days
}
