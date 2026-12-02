// 상점 프리미엄 패스 소개 팝업 규칙 시험: 같은 날 숨김 / 자정 뒤 재노출 / 패스 보유 시 미노출 / 광고 제거만 / 세션당 1회 / 시계 보류 / 옛 세이브
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'

const mem = {}
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v) },
  removeItem: (k) => { delete mem[k] },
}
installViteEnv()
const store = await import('../src/storage.js')
const P = await import('../src/passPromo.js')
const iap = await import('../src/iap.js')
const cfg = await import('../src/iapConfig.js')
const DAY = 86400000
const realNow = Date.now
const T0 = realNow() + 70 * DAY
let now = T0
Date.now = () => now
const clock = await import('../src/clock.js')
const setDay = (n) => { now = T0 + n * DAY; clock.submitServerTime(now, now) }
const setOwn = (ads, plus) => {
  // iap.js 는 'omg.iap' 키를 읽는다
  mem['omg.iap'] = JSON.stringify({ removeAds: ads, attendancePlus: plus, checkedAt: Date.now(), tx: [], intent: {} })
}
const reset = () => { P._resetPassPromoSession(); store.update((s) => { s.passPromoHideDay = '' }) }

test('처음엔 뜨고, 띄운 뒤 같은 실행에서는 다시 안 뜬다(세션당 1회)', () => {
  setDay(0); reset()
  assert.equal(P.shouldShowPassPromo(), true)
  P.markPassPromoShown()
  assert.equal(P.shouldShowPassPromo(), false)
  P._resetPassPromoSession() // 앱 재시작
  assert.equal(P.shouldShowPassPromo(), true)
})

test('오늘 다시 보지 않기: 같은 날은 숨김, 자정이 지나면 다시 뜬다', () => {
  setDay(1); reset()
  P.hidePassPromoToday()
  assert.equal(P.shouldShowPassPromo(), false)
  P._resetPassPromoSession() // 앱을 다시 켜도 같은 날이면 숨김
  assert.equal(P.shouldShowPassPromo(), false)
  setDay(2)
  assert.equal(P.shouldShowPassPromo(), true)
})

test('구매 중·다른 팝업 중에는 안 뜬다', () => {
  setDay(3); reset()
  assert.equal(P.shouldShowPassPromo({ busy: true }), false)
  assert.equal(P.shouldShowPassPromo({ blocked: true }), false)
})

test('패스 보유자는 안 뜨고, 광고 제거만 가진 사람은 출석 플러스 업그레이드로 뜬다', () => {
  setDay(4); reset()
  setOwn(false, false)
  assert.equal(P.promoProductId(), cfg.PREMIUM_PASS_ID)
  setOwn(true, true)
  assert.equal(iap.ownership(), 'both')
  assert.equal(P.shouldShowPassPromo(), false)
  setOwn(true, false)
  assert.equal(P.shouldShowPassPromo(), true)
  assert.equal(P.promoProductId(), cfg.ATTEND_PLUS_OWNER_ID)
  setOwn(false, false)
})

test('시계 보류(gameDay=null)에서는 안 뜨고 기록도 안 한다', () => {
  setDay(5); reset()
  now = T0 + 5 * DAY - 3 * DAY // 확인된 시각보다 과거로 되감김
  assert.equal(clock.gameDay(), null)
  assert.equal(P.shouldShowPassPromo(), false)
  P.hidePassPromoToday()
  assert.equal(store.get().passPromoHideDay, '')
})

test('옛 세이브(필드 없음·깨진 값)도 안전하게 열린다', () => {
  setDay(6)
  const raw = JSON.parse(mem['omg_save'] || 'null')
  assert.ok(raw, '저장 키 확인')
  delete raw.passPromoHideDay
  mem['omg_save'] = JSON.stringify(raw)
  store.load && store.load()
  assert.equal(store.get().passPromoHideDay, '')
  raw.passPromoHideDay = 12345
  mem['omg_save'] = JSON.stringify(raw)
  store.load && store.load()
  assert.equal(store.get().passPromoHideDay, '')
})
