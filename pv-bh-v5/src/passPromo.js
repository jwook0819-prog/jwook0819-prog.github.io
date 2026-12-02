// 상점 입장 시 프리미엄 패스 소개 팝업의 노출 규칙 (화면 그리기는 screens/passpromo.js, 결제는 기존 상점 구매 흐름을 그대로 쓴다)
//  - 패스(광고 제거 + 출석 보상 2배)를 이미 가졌으면 안 띄움. 광고 제거만 가진 사람에게는 띄움(이때 상품은 '출석 플러스 업그레이드').
//  - '오늘 다시 보지 않기': 기기 현지 날짜(gameDay)를 저장하고, 날짜가 바뀌면(자정) 다시 뜬다.
//  - [닫기]·뒤로 가기: 같은 앱 실행 중에는 다시 안 뜬다(세션당 1회). 앱을 다시 켜면 이 값이 초기화되어 다시 뜬다.
//  - 시계가 믿을 수 없거나(보류, gameDay=null) 서버 모드면 안 띄움.
import * as store from './storage.js?v=23'
import { ownership } from './iap.js?v=23'
import { gameDay } from './clock.js?v=23'
import { SERVER_ON } from './server/config.js?v=23'
import { PREMIUM_PASS_ID, ATTEND_PLUS_OWNER_ID } from './iapConfig.js?v=23'

let shownThisSession = false // 이번 앱 실행에서 이미 한 번 보여 줬는가 (모듈 변수라 앱을 다시 켜면 false)

// 소개할 상품 id. 없으면 null(이미 패스 보유 등)
export function promoProductId() {
  const own = ownership()
  if (own === 'none') return PREMIUM_PASS_ID
  if (own === 'ads') return ATTEND_PLUS_OWNER_ID // 광고 제거만 가진 사람은 패스를 못 사므로(이중 결제 방지) 업그레이드 상품으로 안내
  return null // both(패스 보유) · plus(출석 플러스만, 드묾)
}

// busy = 구매 중·복원 중, blocked = 연령 확인·튜토리얼 등 다른 안내가 열려 있음
export function shouldShowPassPromo({ busy = false, blocked = false } = {}) {
  if (busy || blocked || shownThisSession || SERVER_ON) return false
  if (!promoProductId()) return false
  const today = gameDay()
  if (today === null) return false // 시계 보류·조작 의심: 띄우지 않는 쪽으로
  return store.get().passPromoHideDay !== today
}

// 팝업을 실제로 띄운 순간 호출 (닫기·뒤로 가기 어느 쪽으로 닫아도 이번 실행에서는 다시 안 뜸)
export function markPassPromoShown() {
  shownThisSession = true
}

// [오늘 다시 보지 않기]
export function hidePassPromoToday() {
  const today = gameDay()
  if (today === null) return // 보류 중에는 기록하지 않는다(어차피 안 뜸)
  store.update((s) => {
    s.passPromoHideDay = today
  })
  store.save()
}

// 시험용: 앱을 다시 켠 것처럼 세션 값 초기화
export function _resetPassPromoSession() {
  shownThisSession = false
}
