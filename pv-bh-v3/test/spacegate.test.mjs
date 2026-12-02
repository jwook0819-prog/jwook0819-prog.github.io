// 비밀 스테이지 포탈 개방 조건 시험 (node:test): (8개국 × 20스테이지 모두 클리어) 또는 (후원 트로피 4개) 중 하나면 열린다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'

const mem = {}
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v) }, removeItem: (k) => { delete mem[k] } }
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.document = { addEventListener: () => {}, hidden: false }
installViteEnv()
const store = await import('../src/storage.js')
const { spaceGateProgress, isSpaceGateOpen } = await import('../src/spaceGate.js')

test('새 저장: 0/160, 닫힘', () => {
  const g = spaceGateProgress()
  assert.equal(g.total, 160)
  assert.equal(g.cleared, 0)
  assert.equal(g.open, false)
  assert.equal(g.countries.length, 8)
})
test('트로피 3개(결제 부족) + 진행도 부족: 닫힘', () => {
  store.update((s) => { s.supporter = { sup: 50000, supN: 2, buy: 0, buyN: 0, seeded: true, seen: true, intro: true } })
  assert.equal(isSpaceGateOpen(), false)
})
test('트로피 4개면 진행도가 0이어도 열림 (결제로 열기)', () => {
  store.update((s) => { s.supporter = { sup: 100000, supN: 4, buy: 0, buyN: 0, seeded: true, seen: true, intro: true } })
  const g = spaceGateProgress()
  assert.equal(g.cleared, 0)
  assert.equal(g.open, true)
  assert.equal(g.byTrophy, true)
})
test('7개국 완전 클리어 + 마지막 나라 19개, 트로피 없음: 닫힘', () => {
  store.update((s) => {
    s.supporter = { sup: 0, supN: 0, buy: 0, buyN: 0, seeded: true, seen: true, intro: true }
    for (const c of store.COUNTRY_IDS) s.progress[c].stars = Array(20).fill(1)
    s.progress.canada.stars[19] = 0
  })
  const g = spaceGateProgress()
  assert.equal(g.cleared, 159)
  assert.equal(g.open, false)
})
test('160개 모두 클리어(별 1개 이상): 열림, 후원 없이도', () => {
  store.update((s) => {
    s.supporter = { sup: 0, supN: 0, buy: 0, buyN: 0, seeded: true, seen: true, intro: true }
    s.progress.canada.stars[19] = 1
  })
  const g = spaceGateProgress()
  assert.equal(g.cleared, 160)
  assert.equal(g.open, true)
  assert.equal(g.byClear, true)
  assert.equal(g.byTrophy, false)
  assert.ok(g.countries.every((c) => c.cleared === 20))
})
