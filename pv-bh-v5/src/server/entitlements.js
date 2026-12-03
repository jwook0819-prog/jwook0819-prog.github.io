// 서버가 알려 준 '광고 제거 소유'·'오늘 남은 보상형 광고 횟수'·'광고 지급 누계(adSeq)' 의 기기 캐시.
// 서버 모드에서 iap.js hasRemoveAds() 와 ads.js 남은 횟수 표시가 이 값을 쓴다 (정본은 서버, 판정·상한 강제도 서버).
// 저장: 게임 저장과 별개 키 'iapSrv'. 갱신: bootstrap 의 wallet, verifyPurchase·restorePurchases·adRewardStatus·claimAdFreeReward 응답 (모두 같은 모양 {removeAds, adSeq, ads})
import * as store from '../storage.js?v=34'
import { AD_POLICY } from '../adConfig.js?v=34'

const KEY = 'iapSrv'
const load = () => store.loadValue(KEY, null) || {}
const int = (v) => Math.max(0, Math.floor(Number(v)) || 0)

export function applyWalletExtras(r) {
  if (!r || typeof r !== 'object') return
  const next = { ...load() }
  if (typeof r.removeAds === 'boolean') next.removeAds = r.removeAds
  if (Number.isFinite(r.adSeq)) next.adSeq = int(r.adSeq)
  if (r.ads && typeof r.ads === 'object') next.ads = { date: String(r.ads.date || ''), coinLeft: int(r.ads.coinLeft), totalLeft: int(r.ads.totalLeft) }
  store.saveValue(KEY, next)
}

export const srvRemoveAds = () => load().removeAds === true
export const srvAdSeq = () => int(load().adSeq)

const kstToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)

// 오늘(KST) 남은 횟수. 캐시가 어제 이전 것이면(날짜가 바뀜) 가득 찬 것으로 본다 — 실제 상한은 서버가 강제한다. 캐시가 없어도 같다
export function srvAdsLeft() {
  const a = load().ads
  if (!a || !a.date || a.date < kstToday()) return { coinLeft: AD_POLICY.coinDailyCap, totalLeft: AD_POLICY.totalDailyCap }
  return { coinLeft: a.coinLeft, totalLeft: a.totalLeft }
}
