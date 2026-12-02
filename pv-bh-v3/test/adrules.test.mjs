// adRules.js(전면 광고 2회에 1번 판단) 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countClear, interDue } from '../src/adRules.js'

const POLICY = { interEveryClears: 2, interDailyCap: 20, interSkipAfterRewardMs: 180000 }
const NOW = 1_000_000_000

// 클리어 한 번 → (차례면 광고 + handled 갱신) 을 ads.js 흐름 그대로 흉내
function clearOnce(s, now = NOW) {
  s = countClear(s)
  const due = interDue(s, POLICY, now)
  if (due) s = { ...s, handled: s.clears, interstitials: (s.interstitials || 0) + 1 }
  return [s, due]
}

test('2·4·6번째 클리어에서만 true', () => {
  let s = {}
  const got = []
  for (let i = 0; i < 6; i++) {
    let d
    ;[s, d] = clearOnce(s)
    got.push(d)
  }
  assert.deepEqual(got, [false, true, false, true, false, true])
})

test('같은 클리어에서 두 번 판단해도 한 번만 (handled)', () => {
  let s = countClear(countClear({}))
  assert.equal(interDue(s, POLICY, NOW), true)
  s = { ...s, handled: s.clears }
  assert.equal(interDue(s, POLICY, NOW), false)
})

test('재시작 후에도 카운터 유지 (저장 형태 JSON 왕복)', () => {
  let s = countClear({})
  s = JSON.parse(JSON.stringify(s)) // 앱 껐다 켬
  s = countClear(s)
  assert.equal(s.clears, 2)
  assert.equal(interDue(s, POLICY, NOW), true)
})

test('광고 제거·미로드로 못 보여 줘도 handled 로 소모 — 다음은 4번째', () => {
  let s = countClear(countClear({}))
  assert.equal(interDue(s, POLICY, NOW), true)
  s = { ...s, handled: s.clears } // 광고 제거 구매자/미로드: 보여 주지 않고 처리만 표시
  s = countClear(s)
  assert.equal(interDue(s, POLICY, NOW), false) // 3번째
  s = countClear(s)
  assert.equal(interDue(s, POLICY, NOW), true) // 4번째
})

test('하루 상한 20 이면 false, 보상형 직후 3분 안이면 false', () => {
  const s = { clears: 2, interstitials: 20 }
  assert.equal(interDue(s, POLICY, NOW), false)
  assert.equal(interDue({ clears: 2, interstitials: 0, lastReward: NOW - 1000 }, POLICY, NOW), false)
  assert.equal(interDue({ clears: 2, interstitials: 19, lastReward: NOW - 200000 }, POLICY, NOW), true)
})
