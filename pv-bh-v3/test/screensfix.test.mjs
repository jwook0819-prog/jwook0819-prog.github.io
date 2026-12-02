// 2026-10-31 QA 낮음 항목 시험: 초기화 후 백업 삭제 · 알 수 없는 퀘스트 id 방어 · 초기화 후 나라 잠김 · 출석 7칸 · 틱 방어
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
const quests = await import('../src/quests.js')
const world = await import('../src/world.js')

test('초기화하면 백업 저장본도 함께 지워진다', () => {
  store.update((s) => { s.coins = 777 })
  store.save()
  store.update((s) => { s.coins = 888 })
  store.save() // 이제 백업에 이전 저장본이 있다
  assert.ok(Object.keys(mem).some((k) => k.endsWith('_bak')))
  store.reset()
  const bakKey = Object.keys(mem).find((k) => k.endsWith('_bak'))
  assert.equal(bakKey, undefined)
  assert.notEqual(store.get().coins, 888)
})

test('알 수 없는 일일 퀘스트 id 가 있어도 dailyList·onEvent 가 던지지 않는다', () => {
  quests.ensureToday(new Date())
  store.update((s) => { s.quests.daily = ['no_such_quest', ...s.quests.daily.slice(1)] })
  let rows
  assert.doesNotThrow(() => { rows = quests.dailyList() })
  assert.equal(rows[0].ready, false)
  assert.doesNotThrow(() => quests.onEvent('drop'))
  assert.equal(quests.claimDaily(0), 0)
})

test('초기화 후 직전 나라가 잠기면 currentCountry 는 한국이고 잠긴 나라는 isUnlocked 가 거짓', () => {
  store.update((s) => { s.countries.korea.cleared = true })
  assert.equal(world.isUnlocked('japan'), true)
  store.reset()
  assert.equal(world.isUnlocked('japan'), false)
  assert.equal(world.currentCountry(), 'korea')
})
