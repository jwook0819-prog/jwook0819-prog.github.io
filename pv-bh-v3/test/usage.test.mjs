// usage.js(사용 개시 기록·판정)와 refundCheck.js(권리형 사용 여부) 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordEnter, recordAdSkip, usedAtFor, useKind, cleanUsage } from '../src/usage.js'
import { checkRefund } from '../src/refundCheck.js'

const DAY = 86400000
const T0 = Date.UTC(2026, 10, 25, 3, 0, 0) // 구매 시각 (KST 12시)
const IDS = ['korea', 'japan', 'france', 'usa', 'brazil']

test('상품별 사용 개시 종류', () => {
  assert.equal(useKind('unlock_japan'), 'country')
  assert.equal(useKind('unlock_all'), 'country')
  assert.equal(useKind('remove_ads'), 'ads')
  assert.equal(useKind('premium_pass'), 'ads')
  assert.equal(useKind('attendance_plus_owner'), 'none')
  assert.equal(useKind('coin_pack_s'), 'none')
})

test('기록 만들기: first 는 유지, last 는 갱신 (원본 불변)', () => {
  const a = recordEnter(undefined, 'japan', 1000)
  assert.deepEqual(a.enter.japan, { first: 1000, last: 1000 })
  const b = recordEnter(a, 'japan', 5000)
  assert.deepEqual(b.enter.japan, { first: 1000, last: 5000 })
  assert.deepEqual(a.enter.japan, { first: 1000, last: 1000 })
  const c = recordAdSkip(b, 7000)
  assert.deepEqual(c.adSkip, { first: 7000, last: 7000 })
  assert.deepEqual(c.enter.japan, { first: 1000, last: 5000 })
})

test('해금권: 구매 뒤 그 나라 입장이 있으면 사용, 다른 나라 입장은 무관', () => {
  const u = recordEnter(recordEnter(undefined, 'france', T0 + 1000), 'korea', T0 + 2000)
  assert.equal(usedAtFor('unlock_france', T0, u), T0 + 1000)
  assert.equal(usedAtFor('unlock_japan', T0, u), 0)
})

test('구매 시각 이전 기록은 무시 (기록이 없으면 사용 전)', () => {
  const u = recordEnter(undefined, 'japan', T0 - 5000)
  assert.equal(usedAtFor('unlock_japan', T0, u), 0)
  assert.equal(usedAtFor('unlock_japan', T0, undefined), 0)
  assert.equal(usedAtFor('unlock_japan', T0, {}), 0)
  assert.equal(usedAtFor('remove_ads', T0, null), 0)
})

test('환불 뒤 재구매: first 는 이전, last 가 새 구매 이후면 사용', () => {
  let u = recordEnter(undefined, 'japan', T0 - DAY)
  u = recordEnter(u, 'japan', T0 + 3000)
  assert.equal(usedAtFor('unlock_japan', T0, u), T0 + 3000)
})

test('광고 제거와 패스: 광고 생략 기록이 구매 뒤에 있으면 사용', () => {
  const u = recordAdSkip(undefined, T0 + 9000)
  assert.equal(usedAtFor('remove_ads', T0, u), T0 + 9000)
  assert.equal(usedAtFor('premium_pass', T0, u), T0 + 9000)
  assert.equal(usedAtFor('attendance_plus_owner', T0, u), 0)
  assert.equal(usedAtFor('unlock_japan', T0, u), 0)
})

test('전체 해금권(판매 중지) 은 4개 나라 중 어느 나라 입장이든 사용', () => {
  const u = recordEnter(undefined, 'brazil', T0 + 10)
  assert.equal(usedAtFor('unlock_all', T0, u), T0 + 10)
  assert.equal(usedAtFor('unlock_all', T0, recordEnter(undefined, 'korea', T0 + 10)), 0)
})

test('cleanUsage: 깨진 값은 0, 모든 나라 칸을 채움', () => {
  const c = cleanUsage({ enter: { japan: { first: 'x', last: -4 } }, adSkip: null }, IDS)
  assert.deepEqual(c.enter.japan, { first: 0, last: 0 })
  assert.deepEqual(c.adSkip, { first: 0, last: 0 })
  assert.deepEqual(Object.keys(c.enter), IDS)
  assert.deepEqual(cleanUsage(undefined, IDS).enter.korea, { first: 0, last: 0 })
  assert.deepEqual(cleanUsage({ adSkip: { first: 5.9, last: 8 } }, IDS).adSkip, { first: 5, last: 8 })
})

// ---- refundCheck ----
const rightEntry = (id, at = T0) => ({ id, at, orderId: 'GPA.1' })
const chk = (id, o = {}) => checkRefund({ entry: rightEntry(id), coin: false, reason: 'change', now: T0 + DAY, ...o })

test('권리형 사용 전 + 7일 안 -> 접수 가능', () => {
  for (const id of ['unlock_japan', 'remove_ads', 'premium_pass']) {
    const r = chk(id, { usedAt: 0 })
    assert.equal(r.ok, true)
    assert.equal(r.code, 'rfRightWithin7')
  }
})

test('권리형 사용 시작 -> 단순 변심은 앱에서 접수 불가 (rfRightUsed)', () => {
  for (const reason of ['change', 'etc']) {
    const r = chk('remove_ads', { usedAt: T0 + 5, reason })
    assert.equal(r.ok, false)
    assert.equal(r.code, 'rfRightUsed')
  }
})

test('사용했어도 결제 오류·미성년자 사유는 사람이 확인하도록 통과', () => {
  for (const reason of ['error', 'minor']) {
    const r = chk('unlock_japan', { usedAt: T0 + 5, reason })
    assert.equal(r.ok, true)
    assert.equal(r.kind, 'review')
  }
})

test('기록이 없으면(usedAt 생략) 사용 전으로 본다', () => {
  assert.equal(chk('unlock_usa').code, 'rfRightWithin7')
})

test('7일 경계: 구매일 다음 날부터 7일째까지 가능, 8일째는 불가 (달력일 KST)', () => {
  assert.equal(chk('remove_ads', { now: T0 + 7 * DAY }).ok, true)
  const r8 = chk('remove_ads', { now: T0 + 8 * DAY })
  assert.equal(r8.ok, false)
  assert.equal(r8.code, 'rfRightAfter7')
  // 7일이 지났으면 사용 여부와 상관없이 기존 7일 지남 문구
  assert.equal(chk('remove_ads', { now: T0 + 8 * DAY, usedAt: T0 + 5 }).code, 'rfRightAfter7')
})

test('출석 플러스는 사용 개시 개념 없음: 받은 보상과 무관하게 7일 안 환불', () => {
  // usedAtFor 가 0 이므로 사용 시각이 들어오지 않는다
  const u = recordAdSkip(recordEnter(undefined, 'japan', T0 + 1), T0 + 2)
  const usedAt = usedAtFor('attendance_plus_owner', T0, u)
  assert.equal(usedAt, 0)
  const r = chk('attendance_plus_owner', { usedAt })
  assert.equal(r.ok, true)
  assert.equal(r.code, 'rfRightWithin7')
  assert.equal(chk('attendance_plus_owner', { now: T0 + 8 * DAY }).ok, false)
})

test('패스: 광고 제거 사용 기준만 적용 (출석 플러스 보상 수령은 제한 사유 아님)', () => {
  const none = usedAtFor('premium_pass', T0, recordEnter(undefined, 'japan', T0 + 1))
  assert.equal(chk('premium_pass', { usedAt: none }).ok, true)
  const ad = usedAtFor('premium_pass', T0, recordAdSkip(undefined, T0 + 1))
  assert.equal(chk('premium_pass', { usedAt: ad }).code, 'rfRightUsed')
})

test('코인 팩 판정은 그대로 (usedAt 무시)', () => {
  const lot = { orderId: 'GPA.1', productId: 'coin_pack_s', at: T0, bought: 300, left: 300 }
  const r = checkRefund({ entry: rightEntry('coin_pack_s'), lot, coin: true, reason: 'change', usedAt: T0 + 1, now: T0 + DAY })
  assert.equal(r.code, 'rfCoinWithin7')
  const used = checkRefund({ entry: rightEntry('coin_pack_s'), lot: { ...lot, left: 0 }, coin: true, reason: 'change', now: T0 + DAY })
  assert.equal(used.code, 'rfUsed')
  assert.equal(checkRefund({ entry: null, reason: 'change' }).code, 'rfNoOrder')
})

test("'상품 설명과 다르거나 결함' 사유는 사용 여부와 무관하게 사람이 확인하도록 통과 (환불정책 제5조⑤)", () => {
  const r = chk('remove_ads', { reason: 'defect', usedAt: T0 + 1000 })
  assert.equal(r.ok, true)
  assert.equal(r.kind, 'review')
})
