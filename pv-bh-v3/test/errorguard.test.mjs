import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canAutoReload, pushReload } from '../src/reloadGuard.js'
import { matchProductIds, baseId } from '../src/productMatch.js'

test('새로고침: 처음·1번은 허용, 30초 안 2번이면 막음, 30초 지나면 다시 허용', () => {
  assert.equal(canAutoReload([], 1000), true)
  assert.equal(canAutoReload([1000], 5000), true)
  assert.equal(canAutoReload([1000, 5000], 9000), false)
  assert.equal(canAutoReload([1000, 5000], 40000), true)
})
test('새로고침: 이상한 기록은 무시', () => {
  assert.equal(canAutoReload(null, 1000), true)
  assert.equal(canAutoReload(['a', NaN, undefined, 99999], 1000), true) // 미래 시각 무시
  assert.deepEqual(pushReload('x', 5), [5])
  assert.deepEqual(pushReload([1, 100000], 100010), [100000, 100010])
})

const A = ['coin_pack_s', 'remove_ads']
test('상품 매칭: 정확 일치', () => {
  const a = { identifier: 'coin_pack_s' }
  assert.equal(matchProductIds(A, [a]).get('coin_pack_s'), a)
})
test('상품 매칭: 접두어(:) 일치, 원본 객체 그대로', () => {
  const a = { identifier: 'coin_pack_s:buy', priceString: '₩1,200' }
  const m = matchProductIds(A, [a])
  assert.equal(m.get('coin_pack_s'), a)
  assert.equal(m.size, 1)
})
test('상품 매칭: 없음 / 비슷한 이름은 불일치', () => {
  assert.equal(matchProductIds(A, []).size, 0)
  assert.equal(matchProductIds(A, [{ identifier: 'coin_pack_sx:buy' }, { identifier: 'coin_pack_s_big' }]).size, 0)
})
test('상품 매칭: 둘 다 있으면 정확 일치 우선(순서 무관)', () => {
  const pre = { identifier: 'coin_pack_s:buy' }
  const ex = { identifier: 'coin_pack_s' }
  assert.equal(matchProductIds(A, [pre, ex]).get('coin_pack_s'), ex)
  assert.equal(matchProductIds(A, [ex, pre]).get('coin_pack_s'), ex)
})
test('상품 매칭: 이상한 입력', () => {
  assert.equal(matchProductIds(A, null).size, 0)
  assert.equal(matchProductIds(null, []).size, 0)
  assert.equal(matchProductIds(A, [null, 5, {}, { identifier: 7 }, { identifier: '' }]).size, 0)
  assert.equal(baseId(undefined), '')
  assert.equal(baseId('a:b:c'), 'a')
})

import { createFrameRunner } from '../src/errorGuard.js'
test('프레임 루프: 예외가 나도 다음 프레임이 예약되고, 오류 로그는 제한된다', () => {
  let scheduled = 0
  const logs = []
  let boom = true
  const run = createFrameRunner({ schedule: () => scheduled++, body: () => { if (boom) throw new Error('x') }, log: (...a) => logs.push(a), logMax: 3 })
  for (let i = 0; i < 100; i++) run(i)
  assert.equal(scheduled, 100) // 매 프레임 예약됨 (멈추지 않음)
  assert.equal(logs.length, 4) // 3번 + "생략" 안내 1번
  boom = false
  run(101)
  boom = true
  run(102)
  assert.equal(logs.length, 5) // 성공 뒤에는 다시 기록
})
