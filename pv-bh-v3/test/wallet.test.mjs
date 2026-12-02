// wallet.js 단위 시험 (node:test). 실행: npm run test:unit  (= node --test test/)
// 설계: docs/COIN_SPLIT_DESIGN.md 8-3 의 1~34번. wallet.js 는 import 가 없는 순수 함수라 브라우저 없이 돈다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PAID_TRACKING, COINS_MAX, LOT_MAX_BOUGHT, totalCoins, paidLeft, freeCoins, addFree, addPaid, spend, reconcile, pruneLots, sanitizeWallet, migrateV4toV5, lotView, refundQuote,
} from '../src/wallet.js'

const DAY = 86400000
// 2026-10-20 14:30 KST (= 05:30 UTC)
const T0 = Date.UTC(2026, 9, 20, 5, 30)
const kst = (m, d, hh = 0, mm = 0, ss = 0, ms = 0) => Date.UTC(2026, m - 1, d, hh - 9, mm, ss, ms) // KST 시각 -> epoch ms

const mk = (coins = 0, paid = []) => ({ coins, paid })
const lot = (orderId, at, bought, left = bought, extra = {}) => ({ orderId, productId: 'coin_pack_s', at, atSrc: 'store', bought, left, keys: [orderId], src: 'rc', ...extra })
const buy = (s, orderId, bought, at = T0, extra = {}) => addPaid(s, { orderId, productId: 'coin_pack_s', bought, at, atSrc: 'store', keys: [orderId], src: 'rc', ...extra }, { now: T0 })

test('0. 기본값: PAID_TRACKING 은 켜져 있다', () => {
  assert.equal(PAID_TRACKING, true)
})

// ---------------- wallet.js ----------------
test('1. 빈 지갑 addFree(10)', () => {
  const s = mk()
  assert.equal(addFree(s, 10), 10)
  assert.equal(totalCoins(s), 10)
  assert.equal(paidLeft(s), 0)
  assert.equal(freeCoins(s), 10)
})

test('2. addFree 에 0·음수·소수·NaN·문자열 -> 변화 없음', () => {
  const s = mk(5)
  for (const bad of [0, -3, 1.5, NaN, '7', null, undefined, Infinity]) assert.equal(addFree(s, bad), 0)
  assert.equal(s.coins, 5)
})

test('3. addPaid 1건 -> coins += bought, paidLeft = bought, free 불변', () => {
  const s = mk(50)
  const r = buy(s, 'A', 300)
  assert.deepEqual(r, { added: true, dup: false, invalid: false })
  assert.equal(s.coins, 350)
  assert.equal(paidLeft(s), 300)
  assert.equal(freeCoins(s), 50)
  assert.equal(s.paid.length, 1)
  assert.equal(s.paid[0].left, 300)
})

test('4. addPaid 같은 orderId 두 번 -> 두 번째 dup, coins 불변', () => {
  const s = mk(0)
  buy(s, 'A', 300)
  const r = buy(s, 'A', 300)
  assert.equal(r.dup, true)
  assert.equal(r.added, false)
  assert.equal(s.coins, 300)
  assert.equal(s.paid.length, 1)
})

test('5. addPaid 의 keys 가 하나만 겹쳐도 dup', () => {
  const s = mk(0)
  addPaid(s, { orderId: 'A', productId: 'p', bought: 300, at: T0, keys: ['A', 'TOKEN-1'] }, { now: T0 })
  const r = addPaid(s, { orderId: 'B', productId: 'p', bought: 300, at: T0, keys: ['B', 'TOKEN-1'] }, { now: T0 })
  assert.equal(r.dup, true)
  assert.equal(s.coins, 300)
  // orderId 가 기존 lot 의 keys 와 겹치는 경우도 dup
  const r2 = addPaid(s, { orderId: 'TOKEN-1', productId: 'p', bought: 300, at: T0, keys: [] }, { now: T0 })
  assert.equal(r2.dup, true)
})

test('5b. addPaid 검증: bought 범위·orderId 비어 있음 -> invalid, 상태 불변', () => {
  const s = mk(10)
  for (const bought of [0, -1, 1.5, NaN, LOT_MAX_BOUGHT + 1, '300']) assert.equal(buy(s, 'X', bought).invalid, true)
  assert.equal(buy(s, '', 300).invalid, true)
  assert.equal(s.coins, 10)
  assert.equal(s.paid.length, 0)
})

test('5c. PAID_TRACKING 꺼짐(opts.tracking=false): lot 없이 coins 만 증가', () => {
  const s = mk(10)
  const r = addPaid(s, { orderId: 'A', productId: 'p', bought: 300, at: T0 }, { tracking: false })
  assert.equal(r.added, true)
  assert.equal(s.coins, 310)
  assert.equal(s.paid.length, 0)
})

test('6. spend 무료로 충분 -> 유료 불변', () => {
  const s = mk(100)
  buy(s, 'A', 300)
  const r = spend(s, 80)
  assert.deepEqual(r, { free: 80, paid: [], total: 80 })
  assert.equal(s.paid[0].left, 300)
  assert.equal(s.coins, 320)
})

test('7. spend 무료 + 유료 걸침 -> 오래된 lot 부터', () => {
  const s = mk(50)
  buy(s, 'A', 300)
  const r = spend(s, 120)
  assert.deepEqual(r, { free: 50, paid: [{ orderId: 'A', n: 70 }], total: 120 })
  assert.equal(s.paid[0].left, 230)
  assert.equal(s.coins, 230)
  assert.equal(freeCoins(s), 0)
})

test('8. spend 두 lot 걸침 (오래된 것 소진 후 다음 lot)', () => {
  const s = mk(0)
  buy(s, 'NEW', 500, T0)
  buy(s, 'OLD', 300, T0 - DAY) // 나중에 들어왔지만 더 오래된 구매
  assert.deepEqual(s.paid.map((l) => l.orderId), ['OLD', 'NEW'])
  const r = spend(s, 400)
  assert.deepEqual(r.paid, [{ orderId: 'OLD', n: 300 }, { orderId: 'NEW', n: 100 }])
  assert.equal(s.paid[0].left, 0)
  assert.equal(s.paid[1].left, 400)
  assert.equal(s.coins, 400)
})

test('9. spend 합계 초과 -> null, 상태 불변', () => {
  const s = mk(10)
  buy(s, 'A', 300)
  const snap = JSON.stringify(s)
  assert.equal(spend(s, 311), null)
  assert.equal(JSON.stringify(s), snap)
})

test('10. spend 정확히 합계 전부 -> coins 0, 모든 lot left 0', () => {
  const s = mk(10)
  buy(s, 'A', 300)
  buy(s, 'B', 100, T0 + 1)
  assert.ok(spend(s, 410))
  assert.equal(s.coins, 0)
  assert.ok(s.paid.every((l) => l.left === 0))
})

test('11. spend 0·음수·소수 -> null', () => {
  const s = mk(100)
  for (const bad of [0, -5, 2.5, NaN, '10', undefined]) assert.equal(spend(s, bad), null)
  assert.equal(s.coins, 100)
})

test('12. reconcile: coins 직접 감소 시 lot 이 깎임 (설계 6-3 의 11번)', () => {
  const s = mk(120)
  buy(s, 'A', 300) // 합계 420
  s.coins -= 150 // 270 < 300
  assert.equal(reconcile(s), 30)
  assert.equal(s.paid[0].left, 270)
  assert.equal(freeCoins(s), 0)
})

test('13. reconcile: 무료 범위 안의 감소면 lot 불변', () => {
  const s = mk(120)
  buy(s, 'A', 300)
  s.coins -= 100
  assert.equal(reconcile(s), 0)
  assert.equal(s.paid[0].left, 300)
  assert.equal(freeCoins(s), 20)
})

test('14. coins 직접 증가(무료) 시 lot 불변', () => {
  const s = mk(0)
  buy(s, 'A', 300)
  s.coins += 77
  reconcile(s)
  assert.equal(s.paid[0].left, 300)
  assert.equal(freeCoins(s), 77)
})

test('15. sanitizeWallet: 깨진 입력 걸러냄·보정', () => {
  const bad = (paid) => sanitizeWallet({ coins: 1000, paid }, 300, T0)
  assert.deepEqual(bad('x').paid, []) // 배열 아님
  assert.deepEqual(bad(null).paid, [])
  const s = bad([
    'str', null, 7, [], // 객체 아닌 요소
    { orderId: 'a', bought: 0, left: 0, at: T0 },
    { orderId: 'b', bought: -5, left: 1, at: T0 },
    { orderId: 'c', bought: NaN, left: 1, at: T0 },
    { orderId: '', bought: 10, left: 10, at: T0 },
    { orderId: 5, bought: 10, left: 10, at: T0 },
    { orderId: 'd', bought: 10, left: 99, at: T0 }, // left > bought
    { orderId: 'e', bought: 10, left: -4, at: T0 }, // left 음수
    { orderId: 'f', bought: 10.9, left: 5.7, at: 'x', productId: 12 }, // 소수·at 비유한·productId 비문자열
  ])
  const by = Object.fromEntries(s.paid.map((l) => [l.orderId, l]))
  assert.deepEqual(Object.keys(by).sort(), ['d', 'e', 'f'])
  assert.equal(by.d.left, 10)
  assert.equal(by.e.left, 0)
  assert.equal(by.f.bought, 10)
  assert.equal(by.f.left, 5)
  assert.equal(by.f.at, 0)
  assert.equal(by.f.productId, '')
})

test('16. sanitizeWallet: orderId 중복은 앞의 것만', () => {
  const s = sanitizeWallet({ coins: 1000, paid: [lot('A', T0, 300, 300), lot('A', T0 + 5, 500, 500), lot('B', T0, 100, 100)] }, 300, T0)
  assert.deepEqual(s.paid.map((l) => [l.orderId, l.bought]), [['A', 300], ['B', 100]])
})

test('17. sanitizeWallet: at 역순 입력 -> 오름차순', () => {
  const s = sanitizeWallet({ coins: 1000, paid: [lot('C', T0, 10), lot('A', T0 - 2 * DAY, 10), lot('B', T0 - DAY, 10)] }, 300, T0)
  assert.deepEqual(s.paid.map((l) => l.orderId), ['A', 'B', 'C'])
})

test('18. sanitizeWallet: coins 비유한 -> COIN_START + sum(left)', () => {
  for (const c of [NaN, undefined, 'x', Infinity]) {
    const s = sanitizeWallet({ coins: c, paid: [lot('A', T0, 300, 120)] }, 300, T0)
    assert.equal(s.coins, 420)
  }
  assert.equal(sanitizeWallet({ coins: NaN, paid: [] }, 300, T0).coins, 300)
  // 유한하면 내림·0 이상·상한, 그리고 합계보다 큰 유료 잔량은 깎임
  assert.equal(sanitizeWallet({ coins: -5, paid: [] }, 300, T0).coins, 0)
  assert.equal(sanitizeWallet({ coins: 12.9, paid: [] }, 300, T0).coins, 12)
  assert.equal(sanitizeWallet({ coins: COINS_MAX + 50, paid: [] }, 300, T0).coins, COINS_MAX)
  const c = sanitizeWallet({ coins: 100, paid: [lot('A', T0, 300, 300)] }, 300, T0)
  assert.equal(c.paid[0].left, 100)
})

test('19. migrateV4toV5: coins 보존, paid [], version 5, 두 번 적용해도 같음', () => {
  const o = { version: 4, coins: 250, other: { a: 1 } }
  const m = migrateV4toV5(o)
  assert.deepEqual(m, { version: 5, coins: 250, other: { a: 1 }, paid: [] })
  assert.deepEqual(migrateV4toV5(m), m)
  assert.equal(o.version, 4) // 원본 불변
})

test('20. pruneLots: 100개 초과 시 left==0 만 오래된 순으로 삭제, left>0 보존', () => {
  const paid = []
  for (let i = 0; i < 105; i++) paid.push(lot('L' + i, T0 - (105 - i) * 1000, 10, i < 10 ? 0 : 10)) // 앞 10개가 다 쓴 lot, 모두 90일 이내
  const s = { coins: 5000, paid }
  assert.equal(pruneLots(s, T0), 5)
  assert.equal(s.paid.length, 100)
  assert.deepEqual(s.paid.slice(0, 5).map((l) => l.orderId), ['L5', 'L6', 'L7', 'L8', 'L9']) // 오래된 0잔량 5개(L0~L4)가 삭제됨
  assert.equal(s.paid.filter((l) => l.left > 0).length, 95)
  // left>0 만 105개면 하나도 지우지 않는다
  const s2 = { coins: 5000, paid: Array.from({ length: 105 }, (_, i) => lot('M' + i, T0 - i, 10, 10)) }
  assert.equal(pruneLots(s2, T0), 0)
  assert.equal(s2.paid.length, 105)
})

test('21. pruneLots: 90일 지난 left==0 삭제 (left>0 은 보존)', () => {
  const s = {
    coins: 100,
    paid: [lot('OLD0', T0 - 91 * DAY, 10, 0), lot('NEW0', T0 - 89 * DAY, 10, 0), lot('OLD1', T0 - 200 * DAY, 10, 10)],
  }
  assert.equal(pruneLots(s, T0), 1)
  assert.deepEqual(s.paid.map((l) => l.orderId), ['NEW0', 'OLD1'])
})

test('22. addFree 는 COINS_MAX 에서 멈추고, addPaid 는 상한을 넘어도 지급', () => {
  const s = mk(COINS_MAX - 3)
  assert.equal(addFree(s, 10), 3)
  assert.equal(s.coins, COINS_MAX)
  assert.equal(addFree(s, 1), 0)
  buy(s, 'A', 300)
  assert.equal(s.coins, COINS_MAX + 300)
  assert.equal(paidLeft(s), 300)
})

test('23. lot 100개에서 spend 정상 동작 (상한 확인)', () => {
  const s = mk(0)
  for (let i = 0; i < 100; i++) buy(s, 'K' + i, 100, T0 + i)
  assert.equal(s.paid.length, 100)
  assert.equal(s.coins, 10000)
  const r = spend(s, 1050)
  assert.equal(r.paid.length, 11)
  assert.equal(s.paid[10].left, 50)
  assert.equal(s.paid[0].left, 0)
  assert.equal(paidLeft(s), 8950)
  // 101번째 구매: 다 쓴 lot 이 있으므로 정리되어 100개 유지
  buy(s, 'K100', 100, T0 + 100)
  assert.equal(s.paid.length, 100)
  assert.ok(s.paid.some((l) => l.orderId === 'K100'))
})

// ---------------- refundQuote (설계 6-3 의 1~11번 = 24~34번) ----------------
const P = { s: 1200, m: 5900, l: 12000 }
const q = (l, price, now) => refundQuote(l, price, now)

test('24. (6-3 #1) 소 팩 미사용, 3일 뒤 -> 1,200', () => {
  assert.deepEqual(q(lot('A', T0, 300, 300), P.s, T0 + 3 * DAY), { window: 'within7', won: 1200 })
})
test('25. (#2) 소 팩 100 사용, 3일 뒤 -> 800', () => {
  assert.deepEqual(q(lot('A', T0, 300, 200), P.s, T0 + 3 * DAY), { window: 'within7', won: 800 })
})
test('26. (#3) 중 팩 미사용, 7일째 23:59 -> 이내 전액 5,900', () => {
  const l = lot('A', T0, 1700, 1700)
  assert.deepEqual(q(l, P.m, kst(10, 27, 23, 59)), { window: 'within7', won: 5900 })
  assert.deepEqual(q(l, P.m, kst(10, 27, 23, 59, 59, 999)), { window: 'within7', won: 5900 })
})
test('27. (#4) 중 팩 미사용, 8일째 00:00 -> 5,310', () => {
  const l = lot('A', T0, 1700, 1700)
  assert.deepEqual(q(l, P.m, kst(10, 28, 0, 0, 0, 0)), { window: 'after7', won: 5310 })
})
test('28. (#5) 중 팩 부분 사용(1,000), 10일 뒤 -> 3,123', () => {
  assert.deepEqual(q(lot('A', T0, 1700, 1000), P.m, T0 + 10 * DAY), { window: 'after7', won: 3123 })
})
test('29. (#6) 대 팩 부분 사용(1,234), 5일 뒤 -> 3,896', () => {
  assert.deepEqual(q(lot('A', T0, 3800, 1234), P.l, T0 + 5 * DAY), { window: 'within7', won: 3896 })
})
test('30. (#7) 대 팩 전부 사용 -> 0', () => {
  assert.deepEqual(q(lot('A', T0, 3800, 0), P.l, T0 + DAY), { window: 'none', won: 0 })
  assert.deepEqual(q(lot('A', T0, 3800, 0), P.l, T0 + 30 * DAY), { window: 'none', won: 0 })
})
test('31. (#8) 두 건 섞임: 무료 50 -> 소 팩 200 사용 -> 360 + 5,900 = 6,260', () => {
  const now = T0
  const s = mk()
  addFree(s, 50)
  addPaid(s, { orderId: 'S', productId: 'coin_pack_s', bought: 300, at: now - 12 * DAY, keys: ['S'] }, { now })
  addPaid(s, { orderId: 'M', productId: 'coin_pack_m', bought: 1700, at: now - 2 * DAY, keys: ['M'] }, { now })
  spend(s, 250)
  const [ls, lm] = s.paid
  assert.equal(ls.left, 100)
  assert.equal(lm.left, 1700)
  const a = q(ls, P.s, now)
  const b = q(lm, P.m, now)
  assert.equal(a.won, 360)
  assert.equal(b.won, 5900)
  assert.equal(a.won + b.won, 6260)
})
test('32. (#9) 8번에서 450 사용 -> 소 0, 중 1,600 -> 5,552', () => {
  const now = T0
  const s = mk()
  addFree(s, 50)
  addPaid(s, { orderId: 'S', productId: 'coin_pack_s', bought: 300, at: now - 12 * DAY, keys: ['S'] }, { now })
  addPaid(s, { orderId: 'M', productId: 'coin_pack_m', bought: 1700, at: now - 2 * DAY, keys: ['M'] }, { now })
  spend(s, 450)
  const [ls, lm] = s.paid
  assert.equal(ls.left, 0)
  assert.equal(lm.left, 1600)
  assert.equal(q(ls, P.s, now).won, 0)
  assert.equal(q(lm, P.m, now).won, 5552)
})
test('33. (#10) 무료 120 보유 중 소 팩 구매(합계 420), 100 사용 -> 유료 그대로 1,200', () => {
  const s = mk(120)
  buy(s, 'A', 300, T0)
  spend(s, 100)
  assert.equal(s.coins, 320)
  assert.equal(freeCoins(s), 20)
  assert.equal(s.paid[0].left, 300)
  assert.equal(q(s.paid[0], P.s, T0 + 3 * DAY).won, 1200)
})
test('34. (#11) 150 사용 -> 합계 270 < 300 -> L=270 -> 1,080', () => {
  const s = mk(120)
  buy(s, 'A', 300, T0)
  spend(s, 150)
  assert.equal(s.coins, 270)
  assert.equal(s.paid[0].left, 270)
  assert.equal(q(s.paid[0], P.s, T0 + 3 * DAY).won, 1080)
})

// ---------------- 추가: 7일 경계·정수 연산·lotView ----------------
test('35. 7일 경계(달력일, KST): 구매 당일·+7일 23:59:59.999 이내, +8일 00:00:00.000 지남', () => {
  const at = kst(10, 20, 14, 30)
  const l = lot('A', at, 300, 300)
  assert.equal(lotView(l, kst(10, 20, 23, 59)).state, 'within7')
  assert.equal(lotView(l, kst(10, 27, 23, 59, 59, 999)).state, 'within7')
  assert.equal(lotView(l, kst(10, 28, 0, 0, 0, 0)).state, 'after7')
  // 168시간(10/27 14:30)을 넘겨도 달력일 기준이라 아직 이내
  assert.equal(lotView(l, kst(10, 27, 20, 0)).state, 'within7')
  // 구매가 KST 자정 직후여도 KST 날짜로 센다 (UTC 로는 전날)
  const late = lot('B', kst(10, 20, 0, 5), 300, 300)
  assert.equal(lotView(late, kst(10, 27, 23, 59)).state, 'within7')
  assert.equal(lotView(late, kst(10, 28, 0, 0)).state, 'after7')
})

test('36. lotView: D-일수·마감일·모두 사용', () => {
  const l = lot('A', kst(10, 20, 14, 30), 300, 300)
  let v = lotView(l, kst(10, 24, 9, 0))
  assert.equal(v.daysLeft, 3)
  assert.deepEqual(v.deadline, { month: 10, day: 27 })
  v = lotView(l, kst(10, 27, 12, 0))
  assert.equal(v.daysLeft, 0)
  assert.equal(lotView({ ...l, left: 0 }, kst(10, 21)).state, 'used')
})

test('37. refundQuote: 소수점 버림·정수 연산(P×L×9 먼저 곱함)·잘못된 입력', () => {
  // 5900×1000×9÷(1700×10) = 3123.52...
  assert.equal(q(lot('A', T0, 1700, 1000), 5900, T0 + 20 * DAY).won, 3123)
  // 12,000×3,800×9 = 410,400,000 ÷ 38,000 = 10,800
  assert.equal(q(lot('A', T0, 3800, 3800), 12000, T0 + 20 * DAY).won, 10800)
  assert.equal(q(lot('A', T0, 300, 300), 0, T0).won, 0)
  assert.equal(q(lot('A', T0, 300, 300), NaN, T0).won, 0)
})

// ---------------- 같은 구매 알아보기 (결제 2배 지급 방지, 2026-10-23) ----------------
import { findSamePurchase, addLotKeys, SAME_PURCHASE_MS } from '../src/wallet.js'

test('41. findSamePurchase: 같은 상품·10초 안이면 같은 구매', () => {
  const s = mk(300, [lot('GPA.1', T0, 300)])
  assert.equal(findSamePurchase(s, 'coin_pack_s', T0 + 3000)?.orderId, 'GPA.1')
  assert.equal(findSamePurchase(s, 'coin_pack_s', T0 - SAME_PURCHASE_MS)?.orderId, 'GPA.1')
})
test('42. findSamePurchase: 10초 밖·다른 상품·기기 시계 lot·잘못된 입력은 아님', () => {
  const s = mk(300, [lot('GPA.1', T0, 300), lot('GPA.2', T0 + 600000, 300, 300, { atSrc: 'device' })])
  assert.equal(findSamePurchase(s, 'coin_pack_s', T0 + SAME_PURCHASE_MS + 1), null)
  assert.equal(findSamePurchase(s, 'coin_pack_m', T0), null)
  assert.equal(findSamePurchase(s, 'coin_pack_s', T0 + 600000), null) // device lot 은 비교 안 함
  assert.equal(findSamePurchase(s, 'coin_pack_s', NaN), null)
  assert.equal(findSamePurchase({ coins: 0 }, 'coin_pack_s', T0), null)
})
test('43. 구매를 연달아 두 번(시각이 충분히 다름)이면 둘 다 지급', () => {
  const s = mk(0)
  buy(s, 'GPA.1', 300, T0)
  assert.equal(findSamePurchase(s, 'coin_pack_s', T0 + 60000), null) // 1분 뒤 구매는 같은 구매가 아님
})
test('44. addLotKeys: 새 ID 만 덧붙이고 중복·orderId·개수 상한을 지킨다', () => {
  const l = lot('GPA.1', T0, 300)
  addLotKeys(l, ['GPA.1', 'RC.9', 'RC.9', 'tok1', 'tok2', 'tok3'])
  assert.deepEqual(l.keys, ['GPA.1', 'RC.9', 'tok1', 'tok2']) // 최대 4개
  addLotKeys(null, ['x'])
  // 덧붙인 ID 로도 다음에는 중복으로 알아본다
  const s = mk(300, [l])
  assert.equal(addPaid(s, { orderId: 'RC.9', productId: 'coin_pack_s', bought: 300, at: T0, atSrc: 'store', keys: ['RC.9'], src: 'recover' }, { now: T0 }).dup, true)
  assert.equal(s.coins, 300)
})
