// 공유하기 선물 규칙 시험 (node:test): 하루 한 번만 지급, 링크는 플랫폼에 따라 다름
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
const share = await import('../src/share.js')

test('선물 코인은 300', () => assert.equal(share.SHARE_REWARD, 300))
test('웹에서는 구글 플레이·앱스토어 링크 둘 다 전달', () => {
  const l = share.downloadLinks()
  assert.equal(l.length, 2)
  assert.ok(l[0].includes('play.google.com') && l[0].includes('com.onemoregrab.clawgame'))
  assert.ok(l[1].includes('apps.apple.com'))
})
test('캐릭터가 없으면 hasCharacter false → 공유 요청은 nochar', async () => {
  assert.equal(share.hasCharacter(), false)
  const r = await share.shareBlob({})
  assert.equal(r.ok, false)
  assert.equal(r.reason, 'nochar')
  assert.equal(r.reward, 0)
})
test('코인은 공유 확인 전에는 늘지 않는다', async () => {
  const before = store.get().coins
  await share.shareBlob({})
  assert.equal(store.get().coins, before)
})

test('꾸미기 옵션: 기본값·잘못된 저장값은 기본으로 복구', () => {
  const o = share.loadOpts()
  assert.equal(o.theme, 'sunset')
  assert.equal(o.info, true)
  store.saveValue('shareCardOpts', { theme: 'nope', sticker: 'x', phrase: 99, info: false })
  const o2 = share.loadOpts()
  assert.equal(o2.theme, 'sunset')
  assert.equal(o2.sticker, 'stars')
  assert.equal(o2.phrase, undefined)
  assert.equal(o2.info, false)
  assert.ok(share.THEMES.length >= 5 && share.STICKERS.length >= 5)
})
