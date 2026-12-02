// QA-008 첫 구매 합산 2배 기록 / QA-009 같은 상품 연속 구매 내역 누락 시험 (node:test)
// iap.js 를 실제로 불러 웹 mock 결제(모의 팝업 자동 승인)로 재현한다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'
import { addLogEntry, seedFromLog } from '../src/purchaseFlow.js'

const mem = {}
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v) },
  removeItem: (k) => { delete mem[k] },
}
// 웹 mock 팝업: 버튼 중 '결제' 를 바로 누른다
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.document = {
  addEventListener: () => {},
  hidden: false,
  createElement: () => {
    const el = { style: {}, children: [], remove() {}, append(...c) { this.children.push(...c) } }
    return el
  },
  body: { append(box) { const row = box.children[1]; const ok = row && row.children.find((b) => b.textContent === '결제'); if (ok) queueMicrotask(() => ok.onclick()) } },
}
installViteEnv()
const store = await import('../src/storage.js')
const iap = await import('../src/iap.js')

function fresh() {
  for (const k of Object.keys(mem)) delete mem[k]
  store.update((g) => { g.coins = 0; g.paid = []; g.supporter = { sup: 0, supN: 0, buy: 0, buyN: 0, seeded: false, seen: false } })
  store.save()
}

test('QA-008 첫 코인팩 ₩1,200 구매: 합산 1200, 구매 횟수 1', async () => {
  fresh()
  const r = await iap.buy('coin_pack_s')
  assert.equal(r.ok, true)
  const s = iap.getSupport()
  assert.equal(s.total, 1200)
  assert.equal(s.buyN, 1)
})
test('QA-008 첫 ₩5,900 도 한 번만 합산 / 둘째 구매는 그 위에 더해짐', async () => {
  fresh()
  await iap.buy('coin_pack_m')
  assert.equal(iap.getSupport().total, 5900)
  await iap.buy('coin_pack_s')
  assert.equal(iap.getSupport().total, 7100)
  assert.equal(iap.getSupport().buyN, 2)
})
test('QA-008 후원은 지급 없이 sup 에만 쌓임', async () => {
  fresh()
  await iap.buy('support_1000')
  const s = iap.getSupport()
  assert.equal(s.total, 1000)
  assert.equal(s.supN, 1)
  assert.equal(s.buyN, 0)
})
test('QA-008 seedFromLog: 후원·알 수 없는 상품 제외', () => {
  const lookup = (id) => ({ a: { price: 100, type: 'consumable' }, s: { price: 1000, type: 'support' } })[id]
  assert.deepEqual(seedFromLog([{ id: 'a' }, { id: 'a' }, { id: 's' }, { id: 'zz' }], lookup), { buy: 200, buyN: 2 })
  assert.deepEqual(seedFromLog(null, lookup), { buy: 0, buyN: 0 })
})
test('QA-009 같은 상품을 연달아 두 번 사면 구매 내역에 둘 다 남고 코인도 둘 다 지급', async () => {
  fresh()
  await iap.buy('coin_pack_s')
  await iap.buy('coin_pack_s')
  assert.equal(iap.getPurchaseLog().length, 2)
  assert.equal(store.get().coins, 600)
  assert.equal(iap.getPaidLots().length, 2)
})
test('QA-009 addLogEntry: 같은 주문번호는 거르고, 서로 다른 GPA 주문번호는 둘 다 남김', () => {
  const W = 90000
  const a = addLogEntry([], { id: 'coin_pack_s', orderId: 'GPA.1111', at: 1000 }, W)
  assert.equal(addLogEntry(a, { id: 'coin_pack_s', orderId: 'GPA.1111', at: 2000 }, W).length, 1) // 같은 주문의 중복 알림
  assert.equal(addLogEntry(a, { id: 'coin_pack_s', orderId: 'GPA.2222', at: 2000 }, W).length, 2) // 실제 두 번째 구매
})
test('QA-009 addLogEntry: GPA 번호 vs RC 토큰(종류 다름)은 90초 안이면 같은 구매', () => {
  const W = 90000
  const a = addLogEntry([], { id: 'coin_pack_s', orderId: 'GPA.1111', at: 1000 }, W)
  assert.equal(addLogEntry(a, { id: 'coin_pack_s', orderId: 'rcToken-abc', at: 5000 }, W).length, 1)
  assert.equal(addLogEntry(a, { id: 'coin_pack_s', orderId: 'rcToken-abc', at: 1000 + 91000 }, W).length, 2)
})
