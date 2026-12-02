// 상점 가격·열린 나라 판정·추천 팝업 숨김·조사 헬퍼 시험 (순수 파일만 불러온다)
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { IAP_PRODUCTS, UNLOCK_COUNTRIES, ENT_UNLOCK, UNLOCK_ENT_LIST, UNLOCK_ALL_ID, LEGACY_UNLOCK_ALL_ENTS, UNLOCK_COIN_PRICE, UNLOCK_NEAR_SKIP_DISCOUNT } = await import('../src/iapConfig.js')
const { openedByProgress, unlockCountryOfProduct, nudgeHidden } = await import('../src/shopRules.js')
const { josa, hasBatchim } = await import('../src/ui/josa.js')

test('나라 해금은 Play 상품이 아니라 코인으로만 산다(2026-11-29 전환): 일본·프랑스·미국 500 / 브라질~캐나다 800', () => {
  assert.ok(!IAP_PRODUCTS.some((p) => UNLOCK_COUNTRIES.includes(unlockCountryOfProduct(p.id)))) // Play 상품 목록에 나라 해금이 하나도 없어야 함
  assert.deepEqual(UNLOCK_COUNTRIES.map((c) => UNLOCK_COIN_PRICE[c]), [500, 500, 500, 800, 800, 800, 800])
  assert.equal(UNLOCK_NEAR_SKIP_DISCOUNT, 0.6)
})
test('unlock_all 은 판매 중지(sellable:false)지만 목록·권한 4개를 보존', () => {
  const all = IAP_PRODUCTS.find((p) => p.id === UNLOCK_ALL_ID)
  assert.ok(all && all.sellable === false)
  assert.deepEqual(all.entitles, LEGACY_UNLOCK_ALL_ENTS)
  const laterCountries = ['australia', 'newzealand', 'canada']
  assert.deepEqual(UNLOCK_ENT_LIST.filter((e) => !laterCountries.some((c) => ENT_UNLOCK[c] === e)), LEGACY_UNLOCK_ALL_ENTS)
})
test('다른 상품 가격 그대로', () => {
  const pr = (id) => IAP_PRODUCTS.find((p) => p.id === id).price
  assert.deepEqual(['coin_pack_s', 'coin_pack_m', 'coin_pack_l', 'remove_ads', 'premium_pass', 'attendance_plus_owner'].map(pr), [1200, 5900, 12000, 9900, 12900, 3000])
})
test('진행으로 열림: 한국 항상, 그 뒤는 앞 나라 클리어 시', () => {
  const cleared = new Set([0])
  const f = (i) => openedByProgress(i, (k) => cleared.has(k))
  assert.equal(f(0), true)
  assert.equal(f(1), true) // 한국 클리어 → 일본
  assert.equal(f(2), false)
  cleared.clear() // 데이터 초기화
  assert.equal(f(1), false)
  assert.equal(f(-1), false)
})
test('해금 상품 id → 나라', () => {
  assert.equal(unlockCountryOfProduct('unlock_japan'), 'japan')
  assert.equal(unlockCountryOfProduct('unlock_all'), undefined)
  assert.equal(unlockCountryOfProduct('remove_ads'), undefined)
})
test('추천 팝업: 닫은 뒤 7일 숨김, 8일째 다시', () => {
  assert.equal(nudgeHidden('', '2026-10-21'), false)
  assert.equal(nudgeHidden('2026-10-21', '2026-10-21'), true)
  assert.equal(nudgeHidden('2026-10-21', '2026-10-27'), true)
  assert.equal(nudgeHidden('2026-10-21', '2026-10-28'), false)
  assert.equal(nudgeHidden('2026-10-30', '2026-10-21'), false) // 시계 되돌림
  assert.equal(nudgeHidden('2026-12-28', '2027-01-03'), true) // 해 넘김
})
test('조사 헬퍼', () => {
  const eul = (w) => w + josa(w, 'eul')
  assert.equal(eul('프리미엄 패스'), '프리미엄 패스를')
  assert.equal(eul('광고 제거'), '광고 제거를')
  assert.equal(eul('출석 플러스'), '출석 플러스를')
  assert.equal(eul('300코인'), '300코인을')
  assert.equal(eul('일본 해금권'), '일본 해금권을')
  assert.equal('일본' + josa('일본', 'iga'), '일본이')
  assert.equal('프랑스' + josa('프랑스', 'iga'), '프랑스가')
  assert.equal('브라질' + josa('브라질', 'iga'), '브라질이')
  assert.equal(hasBatchim('코인 3'), true)
  assert.equal(hasBatchim(''), false)
})

test('개발자 후원 상품: 1천·5천·1만·10만 원, 코인 없음, 해금권·코인 상품과 섞이지 않음', async () => {
  const { IAP_PRODUCTS: P, SUPPORT_AMOUNTS, TROPHY_TIERS } = await import('../src/iapConfig.js')
  assert.deepEqual(SUPPORT_AMOUNTS, [1000, 5000, 10000, 100000])
  assert.deepEqual(TROPHY_TIERS, [1000, 5000, 10000, 100000])
  const sup = P.filter((p) => p.type === 'support')
  assert.deepEqual(sup.map((p) => p.id), ['support_1000', 'support_5000', 'support_10000', 'support_100000'])
  assert.ok(sup.every((p) => p.price === Number(p.id.slice(8)) && !p.coins && !p.entitles))
  assert.equal(P.filter((p) => p.type === 'consumable').length, 6) // 코인 팩 6종(2026-11-06 큰 팩 3종 추가)
})

test('코인 팩 6종: 큰 팩일수록 코인당 가격이 내려가고 ID 는 겹치지 않는다', () => {
  const packs = IAP_PRODUCTS.filter((p) => p.type === 'consumable')
  assert.deepEqual(packs.map((p) => p.id), ['coin_pack_s', 'coin_pack_m', 'coin_pack_l', 'coin_pack_xl', 'coin_pack_xxl', 'coin_pack_max'])
  assert.deepEqual(packs.map((p) => p.coins), [300, 1700, 3800, 9000, 20000, 50000])
  assert.deepEqual(packs.map((p) => p.price), [1200, 5900, 12000, 27000, 59000, 140000])
  const per = packs.map((p) => p.price / p.coins)
  for (let i = 1; i < per.length; i++) assert.ok(per[i] < per[i - 1], `${packs[i].id} 코인당 가격이 앞 팩보다 낮아야 함`)
  assert.equal(new Set(packs.map((p) => p.id)).size, packs.length)
  assert.ok(packs.every((p) => /^[a-z0-9_.]+$/.test(p.id))) // Play 콘솔 제품 ID 규칙
})
test('큰 결제 주의 문구 기준·코인 부족 팝업 목록', async () => {
  const { BIG_PACK_PRICE, NOCOIN_PACK_IDS } = await import('../src/iapConfig.js')
  assert.deepEqual(IAP_PRODUCTS.filter((p) => p.type === 'consumable' && p.price >= BIG_PACK_PRICE).map((p) => p.id), ['coin_pack_xxl', 'coin_pack_max'])
  assert.deepEqual(NOCOIN_PACK_IDS, ['coin_pack_s', 'coin_pack_m', 'coin_pack_l'])
})
