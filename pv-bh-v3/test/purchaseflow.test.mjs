// purchaseFlow.js 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyPurchaseError, mergeIntent, shouldClearOnCancel, pickUnrecordedTx, addLogEntry } from '../src/purchaseFlow.js'

test('F1 취소: 코드 1 / userCancelled 플래그 -> intent 삭제', () => {
  assert.deepEqual(classifyPurchaseError('1', false, 'consumable'), { reason: 'cancelled', keepIntent: false })
  assert.deepEqual(classifyPurchaseError('', true, 'consumable'), { reason: 'cancelled', keepIntent: false })
  assert.deepEqual(classifyPurchaseError(undefined, true, 'non-consumable'), { reason: 'cancelled', keepIntent: false })
})
test('F1 보류·네트워크·알 수 없음 -> intent 유지', () => {
  assert.deepEqual(classifyPurchaseError('20', false, 'consumable'), { reason: 'pending', keepIntent: true })
  assert.deepEqual(classifyPurchaseError('10', false, 'consumable'), { reason: 'offline', keepIntent: true })
  assert.deepEqual(classifyPurchaseError('35', false, 'consumable'), { reason: 'offline', keepIntent: true })
  assert.deepEqual(classifyPurchaseError('99', false, 'consumable'), { reason: 'error', keepIntent: true })
  assert.deepEqual(classifyPurchaseError(null, false, 'consumable'), { reason: 'error', keepIntent: true })
  assert.deepEqual(classifyPurchaseError(10, false, 'consumable'), { reason: 'offline', keepIntent: true })
})
test('F1 이미 보유: 소모성은 sync(유지), 비소모성은 owned', () => {
  assert.deepEqual(classifyPurchaseError('6', false, 'consumable'), { reason: 'sync', keepIntent: true })
  assert.deepEqual(classifyPurchaseError('6', false, 'non-consumable'), { reason: 'owned', keepIntent: false })
})

test('F4 mergeIntent: 오래된 시각 유지', () => {
  assert.equal(mergeIntent(1000, 5000), 1000)
  assert.equal(mergeIntent(undefined, 5000), 5000)
  assert.equal(mergeIntent(NaN, 5000), 5000)
  assert.equal(mergeIntent(9000, 5000), 5000) // 미래 값(시계 이상)은 무시
})
test('F4 shouldClearOnCancel', () => {
  assert.equal(shouldClearOnCancel(true), true)
  assert.equal(shouldClearOnCancel(false), false)
  assert.equal(shouldClearOnCancel(undefined), false)
})

const T = (id, pid, date, token) => ({ transactionIdentifier: id, productIdentifier: pid, purchaseDate: date, purchaseToken: token })
const D = (n) => new Date(Date.UTC(2026, 9, 23, 0, 0, n)).toISOString()
const MIN = Date.UTC(2026, 9, 23, 0, 0, 0)

test('F2 최신 미기록 거래 선택', () => {
  const txs = [T('a', 'coin_pack_s', D(10)), T('b', 'coin_pack_s', D(30), 'tokb'), T('c', 'coin_pack_s', D(20))]
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_s', [], MIN), ['b', 'tokb'])
})
test('F2 이미 기록된 건 제외', () => {
  const txs = [T('a', 'coin_pack_s', D(10)), T('b', 'coin_pack_s', D(30))]
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_s', ['b'], MIN), ['a'])
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_s', ['a', 'b'], MIN), [])
})
test('F2 다른 상품 제외, 접두 허용, byIdFn', () => {
  const txs = [T('a', 'coin_pack_m', D(30)), T('b', 'coin_pack_s:buy', D(10))]
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_s', [], MIN), ['b'])
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_l', [], MIN), [])
  assert.deepEqual(pickUnrecordedTx(txs, 'coin_pack_m', [], MIN, (pid) => (pid === 'coin_pack_m' ? { id: 'coin_pack_m' } : undefined)), ['a'])
})
test('F2 시각 창 밖/NaN/빈 입력', () => {
  assert.deepEqual(pickUnrecordedTx([T('a', 'x', D(-100))], 'x', [], MIN), [])
  assert.deepEqual(pickUnrecordedTx([T('a', 'x', 'bad')], 'x', [], MIN), [])
  assert.deepEqual(pickUnrecordedTx([T('a', 'x', 'bad'), T('b', 'x', D(5))], 'x', [], MIN), ['b'])
  assert.deepEqual(pickUnrecordedTx([], 'x', [], MIN), [])
  assert.deepEqual(pickUnrecordedTx(null, 'x', [], MIN), [])
  assert.deepEqual(pickUnrecordedTx([null, {}], 'x', undefined, MIN), [])
})

test('F3 addLogEntry: 같은 상품 90초 안/밖, 다른 상품, 같은 orderId', () => {
  const W = 90000
  const base = [{ id: 'coin_pack_s', orderId: 'GPA.1', at: 1000000 }]
  assert.equal(addLogEntry(base, { id: 'coin_pack_s', orderId: 'rc-1', at: 1000000 + 60000 }, W).length, 1)
  assert.equal(addLogEntry(base, { id: 'coin_pack_s', orderId: 'rc-1', at: 1000000 + 91000 }, W).length, 2)
  assert.equal(addLogEntry(base, { id: 'coin_pack_m', orderId: 'rc-2', at: 1000000 + 1000 }, W).length, 2)
  assert.equal(addLogEntry(base, { id: 'coin_pack_m', orderId: 'GPA.1', at: 9999999 }, W).length, 1)
  assert.equal(addLogEntry(null, { id: 'a', orderId: 'o', at: 1 }, W).length, 1)
})
test('F3 addLogEntry: 원본 불변 + 상한 유지', () => {
  const log = Array.from({ length: 5 }, (_, i) => ({ id: 'p' + i, orderId: 'o' + i, at: i * 1e6 }))
  const out = addLogEntry(log, { id: 'q', orderId: 'oq', at: 9e9 }, 90000, 5)
  assert.equal(log.length, 5)
  assert.equal(out.length, 5)
  assert.equal(out[4].orderId, 'oq')
  assert.equal(out[0].orderId, 'o1')
})
