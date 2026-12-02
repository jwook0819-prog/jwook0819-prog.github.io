// 비밀의 섬 첫 입장 설명 팝업 플래그 시험 (node:test)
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
const iap = await import('../src/iap.js')

test('이력 없는 새 저장: 설명 팝업 아직 안 봄, 트로피 없음', () => {
  assert.equal(iap.getSupport().intro, false)
  assert.equal(iap.getSupport().earned.some(Boolean), false)
})
test('markIsleIntroSeen 후 계속 true, 다른 값은 그대로', () => {
  store.update((g) => { g.supporter = { sup: 1000, supN: 1, buy: 0, buyN: 0, seeded: true, seen: true } }) // 옛 저장(intro 없음)
  let s = iap.getSupport()
  assert.equal(s.intro, false)
  iap.markIsleIntroSeen()
  s = iap.getSupport()
  assert.equal(s.intro, true)
  assert.equal(s.seen, true)
  assert.equal(s.total, 1000)
  assert.equal(s.earned[0], true)
})
