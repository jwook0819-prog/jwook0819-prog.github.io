// 보상형 광고 보상의 순수 로직: SSV 지급(runAdReward), 광고 제거 구매자 '시청 없이 보상'(runClaimAdFree), 서버 일일 상한(KST).
// 코인은 wallet.credit() 로만 늘린다(ledger). 상한·보상 수치는 shared(adConfig.js 에서 생성)의 AD.
import { SHARED, GameError, isTestUnlimited } from './base.js'
import { credit, applyDailyReset, adsLeft } from './wallet.js'
import { kstDate } from './base.js'

// 광고 자리(placement)별 보상·상한. 지금은 'coin'(코인 받기) 하나. 합계 상한(totalDailyCap)은 모든 자리가 공유한다
export const PLACEMENTS = {
  coin: { reward: SHARED.AD.coinReward, counter: 'adCoin', cap: SHARED.AD.coinDailyCap },
}
export const TOTAL_COUNTER = 'adTotal'

export const isSafeId = (s) => typeof s === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(s) && s !== '.' && s !== '..'

// dev 전용 함수 가드: TEST_UNLIMITED 판정과 같은 규칙(허용된 dev 프로젝트에서만 true). prod 에서는 항상 거부
export function assertDevOnly(env, projectId) {
  if (!isTestUnlimited(env, projectId)) throw new GameError('permission-denied', 'dev-only')
}

const touch = (w, now) => {
  w.rev = (w.rev || 0) + 1
  w.updatedAt = now
}

// w(복제본)에 일일 리셋을 반영하고 상한을 본다. 통과하면 null, 막히면 이유
function capReason(w, placement, now) {
  applyDailyReset(w, now)
  const p = PLACEMENTS[placement]
  const total = Number(w.daily[TOTAL_COUNTER]) || 0
  const used = Number(w.daily[p.counter]) || 0
  if (total >= SHARED.AD.totalDailyCap) return 'cap-total'
  if (used >= p.cap) return 'cap-placement'
  return null
}

function applyReward(w, entries, { txId, placement, now, source }) {
  const p = PLACEMENTS[placement]
  credit(w, entries, { id: `ad:${txId}`, type: 'ad_reward', amount: p.reward, now, ref: { placement, source } })
  w.daily[p.counter] = (Number(w.daily[p.counter]) || 0) + 1
  w.daily[TOTAL_COUNTER] = (Number(w.daily[TOTAL_COUNTER]) || 0) + 1
  w.adSeq = (w.adSeq || 0) + 1
  touch(w, now)
  return p.reward
}

// 광고 지급 상태 응답 (클라이언트가 폴링)
export function adStatusResponse(w, now, extra = {}) {
  return { ok: true, coins: w.coins, rev: w.rev, lastRefill: w.lastRefill, adSeq: w.adSeq || 0, removeAds: w.removeAds === true, ads: adsLeft(w, now), serverTime: now, ...extra }
}

// SSV(또는 dev) 지급 1건. 같은 txId 는 한 번만(adRewards/{txId}). wallet 이 null 이면 계정 없음.
// 항상 adDoc(기록할 문서)을 돌려준다 — 거절된 건도 기록해 AdMob 재시도에도 같은 결과.
export function runAdReward({ wallet, existing, uid, txId, placement, now, source = 'ssv' }) {
  if (existing) return { changed: false, status: existing.status, wallet: wallet ? structuredClone(wallet) : null, adDoc: null, entries: [] }
  const base = { uid, placement, source, at: now, date: kstDate(now) }
  if (!wallet) return { changed: false, status: 'no-account', wallet: null, adDoc: { ...base, status: 'no-account', amount: 0 }, entries: [] }
  if (!PLACEMENTS[placement]) return { changed: false, status: 'bad-placement', wallet: structuredClone(wallet), adDoc: { ...base, status: 'bad-placement', amount: 0 }, entries: [] }
  const w = structuredClone(wallet)
  const entries = []
  const reason = capReason(w, placement, now)
  if (reason) {
    // 날짜가 바뀌어 일일 필드가 리셋됐다면 그 변경도 저장해 둔다
    touch(w, now)
    return { changed: true, status: 'capped', wallet: w, adDoc: { ...base, status: 'capped', reason, amount: 0 }, entries }
  }
  const amount = applyReward(w, entries, { txId, placement, now, source })
  return { changed: true, status: 'credited', wallet: w, adDoc: { ...base, status: 'credited', amount }, entries }
}

// 광고 제거 구매자: 시청 없이 보상. 서버의 removeAds 소유가 있어야 하고, 같은 일일 상한 안에서만
export function runClaimAdFree({ wallet, uid, placement, now }) {
  if (!PLACEMENTS[placement]) throw new GameError('invalid-argument', 'bad-placement')
  if (wallet.removeAds !== true) throw new GameError('permission-denied', 'not-ad-free')
  const w = structuredClone(wallet)
  const entries = []
  const reason = capReason(w, placement, now)
  if (reason) throw new GameError('resource-exhausted', 'ad-cap', { reason, ads: adsLeft(w, now) })
  const n = (Number(w.daily[TOTAL_COUNTER]) || 0) + 1
  const txId = `adfree-${kstDate(now)}-${n}` // 하루 몇 번째인가로 결정적 (같은 번호가 다시 지급될 수 없다: 카운터가 올라간다)
  const amount = applyReward(w, entries, { txId, placement, now, source: 'adfree' })
  return { changed: true, wallet: w, entries, response: adStatusResponse(w, now, { reward: amount }) }
}
