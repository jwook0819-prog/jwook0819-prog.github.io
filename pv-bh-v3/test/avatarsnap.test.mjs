// 그림 찍기 큐·실패 대체 단위 시험 (가짜 엔진, node 에서 실행)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAvatarSnap } from '../src/visual/avatarSnapCore.js'
import { defaultAvatar, finishMake } from '../src/avatar/avatar.js'

const mk = (hair = 2) => { const s = { coins: 0, paid: [], avatar: defaultAvatar() }; finishMake(s, { body: 'f', skin: 3, hair, hairColor: 'hc_pink' }); return s.avatar }
const now = (run) => { queueMicrotask(run); return 1 }

test('요청은 한 번에 하나씩 순서대로 처리된다(동시 렌더 없음)', async () => {
  let active = 0, maxActive = 0
  const order = []
  const engine = { available: () => true, reset() {}, shootState() { active++; maxActive = Math.max(maxActive, active); active--; return 'png' } }
  const snap = createAvatarSnap(null, { engine, schedule: now, silhouette: () => 'sil' })
  const done = []
  for (let i = 1; i <= 4; i++) snap.request(mk(i), 'front', (u) => { order.push(i); done.push(u) }, 64)
  await new Promise((r) => setTimeout(r, 30))
  assert.deepEqual(order, [1, 2, 3, 4])
  assert.equal(maxActive, 1)
  assert.deepEqual(done, ['png', 'png', 'png', 'png'])
})

test('첫 시도 실패 시 렌더러를 새로 만들고 1회 재시도한다', async () => {
  let calls = 0, resets = 0
  const engine = { available: () => true, reset() { resets++ }, shootState() { return ++calls === 1 ? null : 'ok' } }
  const snap = createAvatarSnap(null, { engine, schedule: now, silhouette: () => 'sil' })
  const r = await new Promise((res) => snap.request(mk(), 'front', res, 64))
  assert.equal(r, 'ok')
  assert.equal(resets, 1)
  assert.equal(calls, 2)
})

test('두 번 다 실패하면 실루엣으로 대체하고 캐시하지 않는다(이모지 대체 없음)', async () => {
  let calls = 0
  const engine = { available: () => true, reset() {}, shootState() { calls++; throw new Error('gl') } }
  const snap = createAvatarSnap(null, { engine, schedule: now, silhouette: () => 'sil' })
  const f = await new Promise((res) => snap.request(mk(), 'front', res, 64))
  assert.equal(f, 'sil')
  assert.equal(calls, 2)
  assert.equal(snap.peek(mk(), 'front', 64), null)
  const h = await new Promise((res) => snap.request(mk(), 'home', res))
  assert.deepEqual(h, { a: 'sil', b: 'sil' })
})

test('아이템 그림은 실패해도 실루엣 대신 null', async () => {
  const engine = { available: () => true, reset() {}, shootState() { return null } }
  const snap = createAvatarSnap(null, { engine, schedule: now, silhouette: () => 'sil' })
  const r = await new Promise((res) => snap.request(mk(), 'item:hat:head', res, 96))
  assert.equal(r, null)
})

test('성공한 그림은 캐시된다', async () => {
  let calls = 0
  const engine = { available: () => true, reset() {}, shootState() { calls++; return 'png' } }
  const snap = createAvatarSnap(null, { engine, schedule: now, silhouette: () => 'sil' })
  await new Promise((res) => snap.request(mk(), 'front', res, 64))
  await new Promise((res) => snap.request(mk(), 'front', res, 64))
  assert.equal(calls, 1)
})
