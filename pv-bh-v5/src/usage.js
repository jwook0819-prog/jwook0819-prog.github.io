// 권리형 상품의 '사용 개시' 기록과 판정 (순수 함수, 브라우저·저장 의존 없음, node 단위 시험 대상).
// 기준(환불정책 제2조·제5조②): 해금권 = 그 나라 스테이지에 처음 입장한 때 / 광고 제거·프리미엄 패스 = 구매 후 전면 광고가 나올 차례를 광고 없이 처음 넘긴 때.
//   출석 플러스(업그레이드 포함)는 사용 개시 개념이 없다(7일 안 환불, 받은 코인 회수 안 함).
// 저장 모양(storage.js usage): { enter: { 나라id: { first, last } }, adSkip: { first, last } }  (ms, 0 = 기록 없음)
//   first = 처음, last = 가장 최근. 환불 뒤 다시 산 경우를 위해 last 도 둔다(구매 시각 이후 기록인지는 first→last 순으로 본다).
import { UNLOCK_COUNTRIES, ENT_UNLOCK, UNLOCK_ALL_ID, LEGACY_UNLOCK_ALL_ENTS, REMOVE_ADS_ID, PREMIUM_PASS_ID } from './iapConfig.js?v=11'

const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const stamp = (rec, now) => {
  const r = rec && typeof rec === 'object' ? rec : {}
  const first = num(r.first)
  return { first: first || now, last: now }
}

// 나라 첫 스테이지 입장을 기록한다. 새 usage 객체를 돌려준다(원본 불변).
export function recordEnter(usage, cid, now = Date.now()) {
  const u = usage || {}
  return { ...u, enter: { ...(u.enter || {}), [cid]: stamp((u.enter || {})[cid], now) } }
}
// 광고 제거 상태에서 전면 광고가 나올 차례를 넘긴 것을 기록한다.
export function recordAdSkip(usage, now = Date.now()) {
  const u = usage || {}
  return { ...u, adSkip: stamp(u.adSkip, now) }
}

// 기록 한 칸에서 '구매 시각 이후의 사용 시작 시각'을 고른다. 없으면 0
function startedAfter(rec, boughtAt) {
  if (!rec || typeof rec !== 'object') return 0
  const first = num(rec.first)
  const last = num(rec.last)
  if (first && first >= boughtAt) return first
  if (last && last >= boughtAt) return last
  return 0
}

// 이 상품 종류의 사용 개시 기준: 'country'(해금권) | 'ads'(광고 제거·패스) | 'none'(출석 플러스·코인 팩 등)
export function useKind(productId) {
  if (productId === REMOVE_ADS_ID || productId === PREMIUM_PASS_ID) return 'ads'
  if (productId === UNLOCK_ALL_ID || UNLOCK_COUNTRIES.some((c) => ENT_UNLOCK[c] === productId)) return 'country'
  return 'none'
}

// 구매 시각(boughtAt) 이후의 사용 시작 시각(ms). 사용 전·기록 없음·사용 개시 개념 없는 상품은 0
export function usedAtFor(productId, boughtAt, usage) {
  const u = usage || {}
  const k = useKind(productId)
  if (k === 'ads') return startedAfter(u.adSkip, boughtAt)
  if (k === 'country') {
    const countries = productId === UNLOCK_ALL_ID ? UNLOCK_COUNTRIES.filter((c) => LEGACY_UNLOCK_ALL_ENTS.includes(ENT_UNLOCK[c])) : UNLOCK_COUNTRIES.filter((c) => ENT_UNLOCK[c] === productId)
    const times = countries.map((c) => startedAfter((u.enter || {})[c], boughtAt)).filter((x) => x > 0)
    return times.length ? Math.min(...times) : 0
  }
  return 0
}

// 저장 불러올 때 정리 (숫자가 아니면 0)
export function cleanUsage(usage, countryIds) {
  const u = usage && typeof usage === 'object' ? usage : {}
  const pair = (r) => ({ first: num(r && r.first), last: num(r && r.last) })
  const enter = {}
  for (const cid of countryIds) enter[cid] = pair((u.enter || {})[cid])
  return { enter, adSkip: pair(u.adSkip) }
}
