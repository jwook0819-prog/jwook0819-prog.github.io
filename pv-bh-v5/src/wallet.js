// 유료·무료 코인 지갑 (B안 "합계 유지형"). 설계: docs/COIN_SPLIT_DESIGN.md
//  - s.coins = 합계(예전과 같음). s.paid = 구매 건별 lot 배열. 무료 코인 = coins - sum(lot.left) (저장하지 않는 파생값)
//  - 코인을 쓰면(coins 가 줄면) 무료가 먼저 줄고, 합계가 유료 잔량 합보다 작아지면 오래된 lot 부터 깎인다 (무료 먼저 → 오래된 유료)
//  - 불변식  I1 모든 lot: bought ≥ 1 정수, 0 ≤ left ≤ bought 정수 / I2 sum(left) ≤ coins / I3 free ≥ 0 / I4 lot 은 at 오름차순
// import 가 없는 순수 함수 파일이다(node 에서 그대로 시험). 저장 객체 s 를 받아 직접 고친다. localStorage·({ DEV: false, MODE: 'production', BASE_URL: './' }) 를 쓰지 않는다.

// 비상 스위치: false 로 바꾸면 addPaid 가 lot 을 만들지 않고 coins 만 올린다(= 분리 도입 전 동작). 코인 숫자가 합계 그대로라 이 상수 하나로 철회할 수 있다.
export const PAID_TRACKING = true
export const COINS_MAX = 9999999 // 무료 증가의 상한(구매 지급에는 적용하지 않음)
export const LOT_MAX_BOUGHT = 100000 // lot 한 건의 구매 코인 상한(검증용)
export const MAX_LOTS = 100 // lot 보관 상한
export const LOT_KEEP_DAYS = 90 // 다 쓴 lot 의 보관 기간
const MAX_KEYS = 4
const MAX_KEY_LEN = 256
const DAY_MS = 86400000
const KST_MS = 9 * 3600 * 1000

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const isPosInt = (n) => Number.isInteger(n) && n > 0

// ---- 읽기 ----
export const totalCoins = (s) => s.coins
export function paidLeft(s) {
  let sum = 0
  if (Array.isArray(s.paid)) for (const l of s.paid) sum += l.left
  return sum
}
export const freeCoins = (s) => Math.max(0, s.coins - paidLeft(s))

// ---- 증가 ----
// 무료 코인을 더한다. 양의 정수가 아니면 무시. 실제 더해진 수를 돌려준다. reason 은 시험·로그용(저장 안 함)
export function addFree(s, n, reason) { // eslint-disable-line no-unused-vars
  if (!isPosInt(n)) return 0
  const room = Math.max(0, COINS_MAX - s.coins)
  const add = Math.min(n, room)
  s.coins += add
  return add
}

function sortLots(s) {
  // 안정 정렬(같은 at 이면 들어온 순서 유지)
  s.paid = s.paid.map((l, i) => [l, i]).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]).map((x) => x[0])
}

const cleanKeys = (keys) => (Array.isArray(keys) ? keys.filter((k) => typeof k === 'string' && k && k.length <= MAX_KEY_LEN).slice(0, MAX_KEYS) : [])
const idsOf = (l) => [l.orderId, ...(Array.isArray(l.keys) ? l.keys : [])]

// 구매 코인을 lot 으로 더한다. info = { orderId, productId, bought, at, atSrc, keys, src }, opts = { tracking, now }
// 반환 { added, dup, invalid }. 같은 orderId·keys 가 하나라도 겹치면 dup(아무것도 바꾸지 않음). 검증 실패면 invalid(아무것도 바꾸지 않음)
export function addPaid(s, info, opts = {}) {
  const tracking = opts.tracking === undefined ? PAID_TRACKING : opts.tracking
  const i = isObj(info) ? info : {}
  const bought = i.bought
  if (!Number.isInteger(bought) || bought < 1 || bought > LOT_MAX_BOUGHT) return { added: false, dup: false, invalid: true }
  const orderId = typeof i.orderId === 'string' ? i.orderId : ''
  if (!tracking) {
    s.coins += bought // 결제는 이미 끝났으므로 상한과 무관하게 지급
    return { added: true, dup: false, invalid: false }
  }
  if (!orderId) return { added: false, dup: false, invalid: true }
  if (!Array.isArray(s.paid)) s.paid = []
  const keys = cleanKeys(i.keys)
  const mine = [orderId, ...keys]
  for (const l of s.paid) {
    const theirs = idsOf(l)
    if (mine.some((k) => theirs.includes(k))) return { added: false, dup: true, invalid: false }
  }
  const now = Number.isFinite(opts.now) ? opts.now : Date.now()
  const hasAt = Number.isFinite(i.at)
  s.paid.push({
    orderId,
    productId: typeof i.productId === 'string' ? i.productId : '',
    at: hasAt ? i.at : now,
    atSrc: hasAt && i.atSrc === 'store' ? 'store' : 'device',
    bought,
    left: bought,
    keys,
    src: typeof i.src === 'string' ? i.src : '',
  })
  sortLots(s)
  s.coins += bought
  pruneLots(s, now)
  return { added: true, dup: false, invalid: false }
}

// ---- 같은 구매 알아보기 ----
// 구매 결과(Google 주문번호)와 고객 정보(RevenueCat 거래 번호)처럼 경로마다 거래 ID 가 달라도 '같은 상품 · 거의 같은 스토어 구매 시각'이면 같은 구매로 본다.
// 스토어 시각(atSrc 'store')인 lot 만 비교한다(기기 시계는 비교 대상이 아님). 있으면 그 lot, 없으면 null
export const SAME_PURCHASE_MS = 10000
export function findSamePurchase(s, productId, at, windowMs = SAME_PURCHASE_MS) {
  if (!Array.isArray(s.paid) || !Number.isFinite(at)) return null
  return s.paid.find((l) => l.productId === productId && l.atSrc === 'store' && Number.isFinite(l.at) && Math.abs(l.at - at) <= windowMs) || null
}
// lot 에 다른 경로가 본 거래 ID 를 덧붙인다(이후엔 ID 만으로도 중복을 알아본다). 최대 개수 안에서만
export function addLotKeys(l, keys) {
  if (!isObj(l)) return
  const have = Array.isArray(l.keys) ? l.keys : []
  const out = [...have]
  for (const k of Array.isArray(keys) ? keys : []) if (!out.includes(k) && k !== l.orderId) out.push(k)
  l.keys = cleanKeys(out)
}

// ---- 사용 ----
// n 코인을 쓴다. 무료 먼저, 모자란 만큼 오래된 lot 부터. 실패(양의 정수 아님·잔액 부족)면 null(상태 불변)
export function spend(s, n) {
  if (!isPosInt(n) || n > s.coins) return null
  const free = freeCoins(s)
  const fromFree = Math.min(n, free)
  let rem = n - fromFree
  const used = []
  if (rem > 0 && Array.isArray(s.paid)) {
    for (const l of s.paid) {
      if (rem <= 0) break
      if (l.left <= 0) continue
      const take = Math.min(l.left, rem)
      l.left -= take
      rem -= take
      used.push({ orderId: l.orderId, n: take })
    }
  }
  s.coins -= n
  return { free: fromFree, paid: used, total: n }
}

// 불변식 복구: lot 모양 보정, 정렬, 합계보다 큰 유료 잔량은 오래된 lot 부터 깎는다. 깎인 코인 수를 돌려준다
export function reconcile(s) {
  if (!Array.isArray(s.paid)) s.paid = []
  if (!s.paid.length) return 0
  let sorted = true
  for (let i = 0; i < s.paid.length; i++) {
    const l = s.paid[i]
    if (!(Number.isInteger(l.left) && l.left >= 0)) l.left = Math.max(0, Math.floor(Number(l.left)) || 0)
    if (Number.isInteger(l.bought) && l.left > l.bought) l.left = l.bought
    if (i > 0 && l.at < s.paid[i - 1].at) sorted = false
  }
  if (!sorted) sortLots(s)
  let over = paidLeft(s) - (Number.isFinite(s.coins) ? s.coins : 0)
  let cut = 0
  if (over > 0) {
    for (const l of s.paid) {
      if (over <= 0) break
      const d = Math.min(l.left, over)
      l.left -= d
      over -= d
      cut += d
    }
  }
  return cut
}

// ---- 보관 정책 (설계 3-6) ----
// left>0 인 lot 은 절대 지우지 않는다. 다 쓴 lot 중 90일 지난 것은 지우고, 100개를 넘으면 다 쓴 lot 을 오래된 순으로 지운다. 지운 수를 돌려준다
export function pruneLots(s, now = Date.now()) {
  if (!Array.isArray(s.paid)) return 0
  const before = s.paid.length
  s.paid = s.paid.filter((l) => !(l.left === 0 && now - l.at > LOT_KEEP_DAYS * DAY_MS))
  let extra = s.paid.length - MAX_LOTS
  if (extra > 0) {
    const out = []
    for (const l of s.paid) {
      if (extra > 0 && l.left === 0) extra--
      else out.push(l)
    }
    s.paid = out
  }
  return before - s.paid.length
}

// ---- 저장 검증 (storage.js sanitize 가 부른다) ----
// 지갑 부분: paid 정리 + coins 정리. coinStart = 손상 시 시작 코인(config.js COIN_START)
export function sanitizeWallet(s, coinStart = 0, now = Date.now()) {
  const raw = Array.isArray(s.paid) ? s.paid : []
  const seen = new Set()
  const lots = []
  for (const l of raw) {
    if (!isObj(l)) continue
    if (typeof l.orderId !== 'string' || !l.orderId) continue
    const bought = Math.floor(l.bought)
    if (!Number.isFinite(bought) || bought < 1) continue
    if (seen.has(l.orderId)) continue
    seen.add(l.orderId)
    const left = Math.min(bought, Math.max(0, Math.floor(l.left) || 0))
    lots.push({
      orderId: l.orderId,
      productId: typeof l.productId === 'string' ? l.productId : '',
      at: Number.isFinite(l.at) ? l.at : 0,
      atSrc: l.atSrc === 'store' ? 'store' : 'device',
      bought,
      left,
      keys: cleanKeys(l.keys),
      src: typeof l.src === 'string' ? l.src : '',
    })
  }
  s.paid = lots
  sortLots(s)
  pruneLots(s, now)
  const sum = paidLeft(s)
  s.coins = Number.isFinite(s.coins) ? Math.min(COINS_MAX, Math.max(0, Math.floor(s.coins))) : coinStart + sum
  reconcile(s)
  return s
}

// v4 → v5: paid 배열을 추가한다. 기존 coins 는 그대로 = 전부 무료. 이미 paid 배열이 있으면 보존(여러 번 적용해도 같음)
export function migrateV4toV5(o) {
  return { ...o, paid: Array.isArray(o.paid) ? o.paid : [], version: 5 }
}

// ---- 화면·환불 계산 ----
// KST(UTC+9) 달력일 번호
export const kstDay = (ms) => Math.floor((ms + KST_MS) / DAY_MS)

// 화면용 요약. 7일 기준 = 달력일(구매일 다음 날부터 7일째 끝까지, KST).
// state: 'used'(모두 사용) | 'within7' | 'after7'. daysLeft = 마감일까지 남은 일수(D-n, 마감 당일 0), deadline = { month, day }(KST)
export function lotView(lot, now = Date.now()) {
  const buyDay = kstDay(lot.at)
  const endDay = buyDay + 7
  const daysLeft = endDay - kstDay(now)
  const end = new Date(endDay * DAY_MS)
  const within = daysLeft >= 0
  return {
    orderId: lot.orderId,
    productId: lot.productId,
    bought: lot.bought,
    left: lot.left,
    state: lot.left <= 0 ? 'used' : within ? 'within7' : 'after7',
    within7: within,
    daysLeft: within ? daysLeft : 0,
    deadline: { month: end.getUTCMonth() + 1, day: end.getUTCDate() },
  }
}

const idiv = (a, b) => (a - (a % b)) / b // 정수 나눗셈(부동소수 오차 없이 버림)

// 환불 참고액(원). price = 결제액(원). 7일 이내: floor(P×L÷B), 7일 지남: floor(P×L×9÷(B×10)). 정수 곱을 먼저 하고 마지막에 한 번만 버린다. 화면에는 노출하지 않는다
export function refundQuote(lot, price, now = Date.now()) {
  const P = Math.floor(price)
  const L = lot.left
  const B = lot.bought
  if (!(L > 0) || !(B > 0) || !(P > 0)) return { window: 'none', won: 0 }
  if (lotView(lot, now).within7) return { window: 'within7', won: idiv(P * L, B) }
  return { window: 'after7', won: idiv(P * L * 9, B * 10) }
}
