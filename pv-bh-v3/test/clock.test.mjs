// 기기 시계 조작 방어 시험: 시간 충전 되돌림 반복, 광고 일일 날짜 뒤로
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
const eco = await import('../src/economy.js')
const H = 3600 * 1000
const T0 = 1_800_000_000_000

function setup(coins, lastRefill) {
  store.update((s) => { s.coins = coins; s.paid = []; s.lastRefill = lastRefill })
}

test('정상 경과 충전은 그대로 (1시간 = 5코인, 기준 시각 전진)', () => {
  setup(0, T0)
  assert.equal(eco.applyRefill(T0 + H), 5)
  assert.equal(store.get().coins, 5)
  assert.equal(store.get().lastRefill, T0 + H)
})

test('8시간 뒤엔 40에서 멈춘다', () => {
  setup(0, T0)
  assert.equal(eco.applyRefill(T0 + 20 * H), 40)
  assert.equal(store.get().coins, 40)
})

test('시계 +8h -> -8h -> +8h 반복해도 추가 지급이 없다', () => {
  setup(0, T0)
  assert.equal(eco.applyRefill(T0 + 8 * H), 40) // 첫 번째는 정상처럼 보이는 지급 (실제 경과와 구분 불가)
  store.update((s) => { s.coins = 0 }) // 다 씀
  for (let i = 0; i < 5; i++) {
    assert.equal(eco.applyRefill(T0), 0) // 시계를 원래대로
    assert.equal(store.get().lastRefill, T0 + 8 * H) // 기준은 뒤로 가지 않음
    assert.equal(eco.applyRefill(T0 + 8 * H), 0) // 다시 앞으로: 추가 지급 없음
    assert.equal(store.get().coins, 0)
  }
})

test('꽉 찬 상태에서 시계를 되돌려도 기준이 뒤로 가지 않아 반복 충전이 안 된다', () => {
  setup(40, T0)
  eco.applyRefill(T0 + 8 * H) // 꽉 참: 기준이 앞으로
  assert.equal(store.get().lastRefill, T0 + 8 * H)
  eco.applyRefill(T0) // 되돌림
  assert.equal(store.get().lastRefill, T0 + 8 * H)
  store.update((s) => { s.coins = 0 })
  assert.equal(eco.applyRefill(T0 + 8 * H), 0)
  assert.equal(store.get().coins, 0)
})

test('정직한 사용자: 시계를 고치고 나면 기준 시각부터 정상 충전, 코인은 잃지 않는다', () => {
  setup(10, T0)
  eco.applyRefill(T0 - 3 * H) // 잘못 맞춘 시계
  assert.equal(store.get().coins, 10)
  assert.equal(store.get().lastRefill, T0)
  assert.equal(eco.applyRefill(T0 + 2 * H), 10) // 원래 시계로 돌아오면 이어서 충전
  assert.equal(store.get().coins, 20)
})

test('광고 일일 횟수: 날짜가 뒤로 가도 카운터가 늘어나거나 줄지 않고 기록만 남는다', async () => {
  const ads = await import('../src/ads.js')
  mem['omg.ads'] = JSON.stringify({ first: 1, date: '2999-01-01', coinAds: 10, totalAds: 12 })
  const before = ads.coinAdsLeft()
  assert.equal(before, 0)
  assert.equal(ads.canWatchForCoins(), false)
  const saved = JSON.parse(mem['omg.ads'])
  assert.equal(saved.coinAds, 10) // 읽기만으로는 바뀌지 않음
  assert.equal(ads.coinAdsLeft(), 0)
})
