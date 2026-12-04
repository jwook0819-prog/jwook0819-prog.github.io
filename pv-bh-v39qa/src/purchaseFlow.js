// 결제 흐름의 판단 로직 (순수 함수, import 없음 → 노드 단위 시험 가능). iap.js 가 호출한다. 시험: test/purchaseflow.test.mjs
// RevenueCat 오류 코드 (PURCHASES_ERROR_CODE 의 문자열 값)
export const E_CANCELLED = '1'
export const E_ALREADY = '6'
export const E_NETWORK = new Set(['10', '35']) // NETWORK_ERROR, OFFLINE_CONNECTION_ERROR
export const E_PENDING = '20'

// 'id:요금제' 형태에서 앞부분(앱 상품 ID)만 (productMatch.js baseId 와 같은 규칙. import 를 피하려고 복제)
const baseOf = (s) => {
  if (typeof s !== 'string') return ''
  const i = s.indexOf(':')
  return i < 0 ? s : s.slice(0, i)
}

// F1: 구매 호출이 예외를 던졌을 때 분류. keepIntent=true 면 결제 의도(intent)를 지우지 않는다.
// 결제는 됐는데 RevenueCat 후처리(영수증 업로드 등)만 실패한 경우 intent 가 있어야 나중에 고객 정보 갱신 때 코인 복구가 돈다.
// 사용자가 직접 취소한 경우에만 확실히 결제가 없으므로 지울 수 있다.
export function classifyPurchaseError(code, userCancelled, type) {
  const c = code == null ? '' : String(code)
  if (c === E_CANCELLED || userCancelled === true) return { reason: 'cancelled', keepIntent: false }
  if (c === E_PENDING) return { reason: 'pending', keepIntent: true }
  if (c === E_ALREADY) return type === 'consumable' ? { reason: 'sync', keepIntent: true } : { reason: 'owned', keepIntent: false }
  if (E_NETWORK.has(c)) return { reason: 'offline', keepIntent: true }
  return { reason: 'error', keepIntent: true }
}

// F4: 이미 intent 가 있으면 가장 오래된 시각을 유지(이전 미완료 구매의 복구 창을 닫지 않는다). 없을 때만 지금.
export function mergeIntent(oldAt, now) {
  return Number.isFinite(oldAt) && oldAt > 0 && oldAt <= now ? oldAt : now
}
// F4: 사용자 취소 때 intent 를 지울지 — 이번 시도가 새로 만든 intent 일 때만
export const shouldClearOnCancel = (createdNow) => createdNow === true

// F2: 구매 결과의 거래 목록에서 방금 산 상품의 '아직 기록 안 된 가장 최근 거래'의 ID(거래 ID·구매 토큰) 목록.
// byIdFn(productIdentifier) → 앱 상품 객체({ id })|undefined (없으면 정확 일치 + 'id:요금제' 접두 허용).
export function pickUnrecordedTx(transactions, productId, knownTx, minAtMs, byIdFn) {
  if (!Array.isArray(transactions) || !productId) return []
  const known = new Set(Array.isArray(knownTx) ? knownTx : [])
  let best = null
  let bestAt = -Infinity
  for (const t of transactions) {
    if (!t || typeof t !== 'object') continue
    const pid = t.productIdentifier
    const matched = typeof byIdFn === 'function' ? (byIdFn(pid) || {}).id === productId : pid === productId || baseOf(pid) === productId
    if (!matched) continue
    const ids = [t.transactionIdentifier, t.purchaseToken].filter((x) => typeof x === 'string' && x)
    if (!ids.length || ids.some((x) => known.has(x))) continue
    const at = Date.parse(t.purchaseDate)
    if (!Number.isFinite(at)) continue // 시각을 모르면 같은 구매인지 알 수 없다
    if (Number.isFinite(minAtMs) && at < minAtMs) continue
    if (at > bestAt) {
      bestAt = at
      best = ids
    }
  }
  return best ? best.slice() : []
}

// QA-009: 주문번호의 '종류'. 구글 플레이 주문번호는 GPA. 로 시작, 그 밖(RevenueCat 구매 토큰·mock·local)은 other.
// 같은 구매를 GPA 주문번호와 RevenueCat 거래 번호(종류가 다른 두 번호)로 따로 기록할 때만 한 구매로 본다.
const orderKind = (o) => (/^GPA./i.test(String(o || '')) ? 'gpa' : 'other')

// F3: 구매 내역에 항목 추가(새 배열 반환).
// 같은 주문번호는 같은 구매(알림 중복)라 추가하지 않는다. 같은 상품이 windowMs 안에 있어도 주문번호가 서로 다르면 별개 구매로 둘 다 남긴다
// (예외: 같은 상품·windowMs 이내인데 주문번호 종류가 다르면 GPA 주문번호 vs RC 거래 번호로 보고 한 구매로 본다).
export function addLogEntry(log, entry, windowMs, max = 100) {
  const cur = Array.isArray(log) ? log : []
  if (!entry || !entry.id || !entry.orderId) return cur.slice()
  if (cur.some((e) => e.orderId === entry.orderId)) return cur.slice()
  const k = orderKind(entry.orderId)
  if (cur.some((e) => e.id === entry.id && Math.abs((e.at || 0) - entry.at) <= windowMs && orderKind(e.orderId) !== k)) return cur.slice()
  const out = cur.concat([entry])
  return out.length > max ? out.slice(-max) : out
}

// QA-008: 후원자 섬 합산을 기존 구매 내역(log)으로 한 번 채울 때의 합계. 후원(support) 상품은 제외.
// lookup(id) → { price, type } | undefined
export function seedFromLog(log, lookup) {
  let buy = 0
  let buyN = 0
  for (const e of Array.isArray(log) ? log : []) {
    const p = e && lookup(e.id)
    if (p && p.price > 0 && p.type !== 'support') { buy += p.price; buyN += 1 }
  }
  return { buy, buyN }
}
