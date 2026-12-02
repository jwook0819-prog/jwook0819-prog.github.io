import test from 'node:test'
import assert from 'node:assert/strict'
import { choosePickedPart } from '../src/dev/parteditPicking.js'

test('겹친 클릭 판정에서는 큰 몸통보다 작은 세부 부품을 우선한다', () => {
  const hits = [
    { distance: 1, object: { userData: { partIndex: 0, pickRadius: 0.34 } } },
    { distance: 1.05, object: { userData: { partIndex: 9, pickRadius: 0.06 } } },
  ]
  assert.equal(choosePickedPart(hits), 9)
})

test('크기가 비슷하면 카메라에서 가까운 부품을 선택한다', () => {
  const hits = [
    { distance: 1.3, object: { userData: { partIndex: 3, pickRadius: 0.1 } } },
    { distance: 1.1, object: { userData: { partIndex: 4, pickRadius: 0.11 } } },
  ]
  assert.equal(choosePickedPart(hits), 4)
})
