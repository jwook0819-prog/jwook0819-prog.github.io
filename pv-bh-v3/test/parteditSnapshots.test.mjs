import test from 'node:test'
import assert from 'node:assert/strict'
import { createSnapshot, loadSnapshot, renameSnapshot, deleteSnapshot } from '../src/dev/parteditSnapshots.js'

test('중간저장은 현재 인형과 전체 변경값을 독립 복사해 보관한다', () => {
  const overrides = { mongle: { 0: [[0, 1, 2], [1, 1, 1], '#ffffff', {}] } }
  const snapshots = createSnapshot([], '첫 시안', 'mongle', overrides, 1000)
  overrides.mongle[0][0][0] = 99
  assert.equal(snapshots.length, 1)
  assert.equal(snapshots[0].name, '첫 시안')
  assert.equal(snapshots[0].dollId, 'mongle')
  assert.equal(snapshots[0].overrides.mongle[0][0][0], 0)
})

test('불러오기는 저장본을 독립 복사해 돌려준다', () => {
  const snapshots = createSnapshot([], 'A', 'rabbit', { rabbit: { 2: ['saved'] } }, 1000)
  const loaded = loadSnapshot(snapshots, snapshots[0].id)
  loaded.overrides.rabbit[2][0] = 'changed'
  assert.equal(loaded.dollId, 'rabbit')
  assert.equal(snapshots[0].overrides.rabbit[2][0], 'saved')
})

test('중간저장 이름변경과 삭제', () => {
  let snapshots = createSnapshot([], 'A', 'mongle', {}, 1000)
  const id = snapshots[0].id
  snapshots = renameSnapshot(snapshots, id, '확정 전')
  assert.equal(snapshots[0].name, '확정 전')
  snapshots = deleteSnapshot(snapshots, id)
  assert.deepEqual(snapshots, [])
})
