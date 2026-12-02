import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/village/studioModel.js'

const owned = (n) => (id) => (id === 'mongle' ? n : id === 'rabbit' ? 1 : 0)

test('바닥에는 놓을 수 있고 허공에는 못 놓는다', () => {
  const s = M.createEmpty()
  assert.equal(M.placeBlock(s, 1, 0, 1, 'wood').ok, true)
  assert.equal(M.placeBlock(s, 2, 1, 2, 'wood').reason, 'support')
  assert.equal(M.placeBlock(s, 1, 1, 1, 'brick').ok, true) // 블록 위
  assert.equal(M.placeBlock(s, 1, 1, 1, 'brick').reason, 'occupied')
})

test('범위·종류·높이 제한', () => {
  const s = M.createEmpty()
  assert.equal(M.placeBlock(s, -1, 0, 0, 'wood').reason, 'bounds')
  assert.equal(M.placeBlock(s, M.GRID, 0, 0, 'wood').reason, 'bounds')
  assert.equal(M.placeBlock(s, 0, 0, 0, 'lava').reason, 'type')
  for (let y = 0; y < M.MAX_H; y++) assert.equal(M.placeBlock(s, 0, y, 0, 'wood').ok, true)
  assert.equal(M.placeBlock(s, 0, M.MAX_H, 0, 'wood').reason, 'bounds')
  assert.equal(M.nextFreeY(s, 0, 0), -1)
  assert.equal(M.nextFreeY(s, 5, 5), 0)
})

test('인형은 보유 수량만큼만, 지지대(바닥/블록) 위에만', () => {
  const s = M.createEmpty()
  assert.equal(M.placeDoll(s, 0, 0, 0, 'mongle', owned(2)).ok, true)
  assert.equal(M.placeDoll(s, 1, 0, 0, 'mongle', owned(2)).ok, true)
  assert.equal(M.placeDoll(s, 2, 0, 0, 'mongle', owned(2)).reason, 'owned')
  assert.equal(M.placeDoll(s, 3, 0, 0, 'tiger', owned(2)).reason, 'owned') // 없는 인형
  M.placeBlock(s, 4, 0, 4, 'wood')
  assert.equal(M.placeDoll(s, 4, 1, 4, 'rabbit', owned(2)).ok, true)
  assert.equal(M.placeBlock(s, 4, 2, 4, 'wood').reason, 'support') // 인형 위에는 못 쌓는다
  assert.equal(M.placeDoll(s, 6, 1, 6, 'rabbit', owned(2)).reason, 'support')
})

test('지우면 위에 쌓인 것도 함께 무너진다(중력)', () => {
  const s = M.createEmpty()
  M.placeBlock(s, 2, 0, 2, 'wood'); M.placeBlock(s, 2, 1, 2, 'brick'); M.placeDoll(s, 2, 2, 2, 'mongle', owned(1))
  const r = M.removeAt(s, 2, 0, 2)
  assert.equal(r.removed, 3)
  assert.equal(M.blockCount(s), 0)
  assert.equal(M.dollCount(s), 0)
  assert.equal(M.removeAt(s, 2, 0, 2).ok, false)
})

test('인형 회전은 4방향을 돈다', () => {
  const s = M.createEmpty()
  M.placeDoll(s, 0, 0, 0, 'mongle', owned(1))
  for (let i = 0; i < 5; i++) M.rotateDoll(s, 0, 0, 0)
  assert.equal(s.dolls['0,0,0'].rot, 1)
  assert.equal(M.rotateDoll(s, 1, 0, 0).ok, false)
})

test('점수 = 인형 등급 합 + 블록 수/10', () => {
  const s = M.createEmpty()
  for (let i = 0; i < 12; i++) M.placeBlock(s, i % M.GRID, Math.floor(i / M.GRID), 0, 'wood')
  // i=9..11 은 y=1 이고 아래 블록이 있어야 한다 → 일부만 들어감. 개수는 실제 값으로 계산
  const n = M.blockCount(s)
  M.placeDoll(s, 8, 0, 8, 'mongle', owned(2))
  assert.equal(M.score(s, () => 3), 3 + Math.floor(n / 10))
})

test('저장·불러오기와 손상 데이터 정리', () => {
  const mem = new Map()
  const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
  const s = M.createEmpty()
  M.placeBlock(s, 3, 0, 3, 'star'); M.placeDoll(s, 3, 1, 3, 'rabbit', owned(1), 2)
  assert.equal(M.save(s, st), true)
  const back = M.load(st, owned(1))
  assert.deepEqual(back.blocks, s.blocks)
  assert.deepEqual(back.dolls, s.dolls)
  // 허공 블록·범위 밖·알 수 없는 종류·보유 초과 인형은 버린다
  const dirty = { blocks: { '0,3,0': 'wood', '99,0,0': 'wood', '1,0,1': 'lava', '2,0,2': 'wood' }, dolls: { '2,1,2': { id: 'mongle', rot: 1 }, '2,2,2': { id: 'mongle', rot: 0 } } }
  const c = M.sanitize(dirty, owned(1))
  assert.deepEqual(Object.keys(c.blocks), ['2,0,2'])
  assert.deepEqual(Object.keys(c.dolls), ['2,1,2']) // 두 번째는 보유 초과 + 인형 위
  assert.equal(M.load({ getItem: () => '{깨짐', setItem() {} }).blocks && Object.keys(M.load({ getItem: () => '{깨짐' }).blocks).length, 0)
  assert.equal(M.sanitize(null).v, 1)
})

test('블록 총량 상한', () => {
  const s = M.createEmpty()
  let ok = 0
  for (let x = 0; x < M.GRID; x++) for (let z = 0; z < M.GRID; z++) for (let y = 0; y < M.MAX_H; y++) if (M.placeBlock(s, x, y, z, 'wood').ok) ok++
  assert.equal(ok, M.MAX_BLOCKS)
  assert.equal(M.placeBlock(s, 0, 0, 0, 'wood').ok, false)
})
