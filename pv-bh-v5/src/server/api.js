// 서버 함수 호출 (Firebase callable 의 HTTP 규약): POST <base>/<name>, Authorization: Bearer <idToken>, body {"data":...}
//  성공 {"result":...} / 실패 {"error":{message,status,details}} (message = 서버 오류 이름). 네트워크 문제는 모두 ServerError('offline').
import { FUNCTIONS_BASE } from './config.js?v=15'
import { getIdToken } from './auth.js?v=15'
import { post, ServerError } from './http.js?v=15'

// 나중에 App Check 를 붙일 자리: { 'X-Firebase-AppCheck': token } 을 돌려주면 모든 호출에 실린다
async function appCheckHeaders() {
  return {}
}

let offline = false // 마지막 호출이 연결 실패였는가
export const isOffline = () => offline

async function call(name, data, retried = false) {
  let token
  try {
    token = await getIdToken()
  } catch (e) {
    if (e.code === 'offline') offline = true
    throw e
  }
  const headers = { Authorization: `Bearer ${token}`, ...(await appCheckHeaders()) }
  let res
  try {
    res = await post(`${FUNCTIONS_BASE}/${name}`, { json: { data } }, headers)
  } catch (e) {
    if (e.code === 'offline') offline = true
    throw e
  }
  const { status, json } = res
  if (json && json.error) {
    const err = json.error
    if (err.status === 'UNAUTHENTICATED' && !retried) {
      await getIdToken(true) // 토큰이 어긋났다 → 한 번만 새로 받아 다시
      return call(name, data, true)
    }
    offline = false
    throw new ServerError(String(err.message || err.status || 'error'), { status: err.status || '', details: err.details || null })
  }
  if (status >= 200 && status < 300 && json && 'result' in json) {
    offline = false
    return json.result
  }
  if (!json || status >= 500) {
    offline = true
    throw new ServerError('offline') // 게이트웨이 오류 등: 멱등 호출이라 나중에 다시 하면 된다
  }
  throw new ServerError('bad-response', { status: String(status) })
}

export const bootstrap = (clientVersion) => call('bootstrap', { clientVersion })
export const startSession = (cid, no) => call('startSession', { cid, no })
export const drop = (sid, seq) => call('drop', { sid, seq })
// grab: 이번 입장에서 집게 한 번에 출구에 넣은 최대 수 (일일 퀘스트 grab2 용, 서버는 획득 수 이내로만 인정)
export const settle = (sid, acquired, exit, grab = 0) => call('settle', { sid, acquired, exit: !!exit, ...(grab > 0 ? { grab } : {}) })

// 보상 수령 (서버가 저장된 값으로 조건을 다시 계산해 1회 지급). name = claimQuest | claimQuestBonus | claimAchievement | claimDexSet | claimCountry | questState
// 응답: { ok, already, reward, coins, rev, lastRefill, serverTime, save }
export const claim = (name, data = {}) => call(name, data)

// 결제 (서버가 구글 플레이에 직접 확인). 응답 { ok, already, productId, granted, coins, removeAds, rev, lastRefill, orderId, finalized, serverTime }
//  finalized=true 면 서버가 구글에 consume/acknowledge 까지 마친 것 → 플러그인 finish() 를 부르지 않는다
export const verifyPurchase = (productId, purchaseToken, orderId = '') => call('verifyPurchase', { productId, purchaseToken, orderId })
// 광고 제거 복원: tokens = [{productId, purchaseToken, orderId}] (소모성은 서버가 무시). 응답 { ok, removeAds, coins, rev, lastRefill, results }
export const restorePurchases = (tokens = []) => call('restorePurchases', { tokens })
// dev 프로젝트 전용(prod 는 'dev-only' 로 거부): 웹 가짜 결제·테스트 광고로 서버 코인을 시험
export const devMockPurchase = (productId, nonce) => call('devMockPurchase', { productId, nonce })
export const devAdReward = (placement = 'coin') => call('devAdReward', { placement })

// 보상형 광고: 지급 상태 확인(폴링) · 광고 제거 구매자 시청 없이 보상.
// 응답 { ok, coins, rev, lastRefill, adSeq(서버가 지급한 누계), removeAds, ads:{date,coinLeft,totalLeft}, serverTime, reward? }
export const adRewardStatus = () => call('adRewardStatus', {})
export const claimAdFreeReward = (placement = 'coin') => call('claimAdFreeReward', { placement })