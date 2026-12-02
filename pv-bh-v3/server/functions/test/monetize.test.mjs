// 결제 검증·환불 회수·광고 SSV·서버 일일 상한 시험 (순수 로직 + 가짜 어댑터).  실행: node --test test/monetize.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { SHARED } from '../lib/base.js'
import { runBootstrap } from '../lib/bootstrap.js'
import { applyRefill, publicWallet, adsLeft } from '../lib/wallet.js'
import { credit } from '../lib/wallet.js'
import { runVerifyPurchase, tokenDocId, planRefunds, nextVoidedCursor, applyRefundToWallet, markVoided, MAX_OWNERS } from '../lib/purchase.js'
import { createPlayAdapter } from '../lib/play.js'
import { parseSsvQuery, verifySsvSignature, createKeyProvider } from '../lib/ssv.js'
import { runAdReward, runClaimAdFree, assertDevOnly } from '../lib/adreward.js'

const T0 = Date.parse('2026-10-16T03:00:00Z') // KST 12:00
const throws = (fn, message) => assert.throws(fn, (e) => e.name === 'GameError' && (message === undefined || e.message === message), `expected GameError ${message}`)
const newAccount = (now = T0) => runBootstrap({ walletDoc: null, saveDoc: null, configDoc: null, clientVersion: '1.0.0', now }).wallet
const PLAY_OK = { purchaseState: 0, consumptionState: 0, acknowledgementState: 0, orderId: 'GPA.3300-1111-2222-33333', purchaseTimeMillis: T0 - 1000, purchaseType: null }
const verify = (o) => runVerifyPurchase({ now: T0, uid: 'uidA', purchaseDoc: null, play: PLAY_OK, ...o })
const input = (productId, purchaseToken = 'tok-1.AbC_d-ef') => ({ productId, purchaseToken, orderId: 'GPA.client' })

// ---------------- 결제 ----------------
test('소모성: 구글 구매 완료 → 코인 1회 지급 + ledger + 주문번호 기록 + consume 필요', () => {
  const wallet = newAccount()
  const before = wallet.coins
  const out = verify({ wallet, input: input('coin_pack_s') })
  assert.equal(out.wallet.coins, before + 300)
  assert.equal(out.wallet.rev, wallet.rev + 1)
  assert.equal(out.finalize, 'consume')
  assert.equal(out.entries.length, 1)
  assert.deepEqual([out.entries[0].type, out.entries[0].delta, out.entries[0].id], ['purchase', 300, 'iap:tok-1.AbC_d-ef'])
  assert.equal(out.purchase.uid, 'uidA')
  assert.equal(out.purchase.orderId, 'GPA.3300-1111-2222-33333')
  assert.equal(out.purchase.productId, 'coin_pack_s')
  assert.equal(out.purchase.finalized, false)
  assert.equal(out.response.granted, 300)
  assert.equal(wallet.coins, before, '입력 지갑은 바뀌지 않는다')
})

test('팩별 지급량은 shared(iapConfig) 값', () => {
  for (const p of SHARED.IAP.filter((x) => x.type === 'consumable')) {
    const out = verify({ wallet: newAccount(), input: input(p.id) })
    assert.equal(out.response.granted, p.coins)
  }
})

test('같은 토큰을 같은 계정이 다시 보내면 지급 없이 성공(already), 미완료면 finalize 재시도', () => {
  const wallet = newAccount()
  const first = verify({ wallet, input: input('coin_pack_m') })
  const again = verify({ wallet: first.wallet, purchaseDoc: first.purchase, play: null, input: input('coin_pack_m') })
  assert.equal(again.changed, false)
  assert.equal(again.response.already, true)
  assert.equal(again.response.granted, 0)
  assert.equal(again.wallet.coins, first.wallet.coins)
  assert.equal(again.entries.length, 0)
  assert.equal(again.finalize, 'consume') // 아직 finalized:false
  const done = verify({ wallet: first.wallet, purchaseDoc: { ...first.purchase, finalized: true }, play: null, input: input('coin_pack_m') })
  assert.equal(done.finalize, null)
})

test('소모성: 다른 계정이 이미 지급된 토큰을 보내면 거절', () => {
  const a = verify({ wallet: newAccount(), input: input('coin_pack_s') })
  throws(() => verify({ wallet: newAccount(), uid: 'uidB', purchaseDoc: a.purchase, input: input('coin_pack_s') }), 'purchase-token-used')
})

test('토큰에 기록된 상품과 요청 상품이 다르면 거절', () => {
  const a = verify({ wallet: newAccount(), input: input('coin_pack_s') })
  throws(() => verify({ wallet: a.wallet, purchaseDoc: a.purchase, input: input('coin_pack_l') }), 'bad-purchase-input')
})

test('PENDING·취소·이미 소비된 토큰·조회 실패는 지급하지 않는다', () => {
  const wallet = newAccount()
  throws(() => verify({ wallet, play: { ...PLAY_OK, purchaseState: 2 }, input: input('coin_pack_s') }), 'purchase-pending')
  throws(() => verify({ wallet, play: { ...PLAY_OK, purchaseState: 1 }, input: input('coin_pack_s') }), 'purchase-canceled')
  throws(() => verify({ wallet, play: { ...PLAY_OK, purchaseState: 7 }, input: input('coin_pack_s') }), 'purchase-invalid')
  throws(() => verify({ wallet, play: { ...PLAY_OK, consumptionState: 1 }, input: input('coin_pack_s') }), 'purchase-consumed')
  throws(() => verify({ wallet, play: null, input: input('coin_pack_s') }), 'play-unavailable')
  throws(() => verify({ wallet, input: { productId: 'nope', purchaseToken: 'x', orderId: '' } }), 'unknown-product')
})

test('입력 검증: 상품·토큰 빠짐은 거절 (validate 는 runVerifyPurchase 전에 handler 가 호출)', async () => {
  const { validateVerifyInput } = await import('../lib/purchase.js')
  throws(() => validateVerifyInput({ productId: 'coin_pack_s' }), 'bad-purchase-input')
  throws(() => validateVerifyInput({ purchaseToken: 'x' }), 'bad-purchase-input')
  throws(() => validateVerifyInput(null), 'bad-purchase-input')
  throws(() => validateVerifyInput({ productId: 'zzz', purchaseToken: 'x' }), 'unknown-product')
  assert.deepEqual(validateVerifyInput({ productId: 'coin_pack_s', purchaseToken: 't', orderId: 7 }), { productId: 'coin_pack_s', purchaseToken: 't', orderId: '' })
})

test('비소모성 remove_ads: 소유 플래그 + 주문번호 기록 + acknowledge 필요, 코인 지급 없음', () => {
  const wallet = newAccount()
  const out = verify({ wallet, input: input('remove_ads', 'tok-ads') })
  assert.equal(out.wallet.removeAds, true)
  assert.equal(out.wallet.coins, wallet.coins)
  assert.equal(out.entries.length, 0)
  assert.equal(out.finalize, 'acknowledge')
  assert.equal(out.purchase.kind, 'non-consumable')
  assert.equal(out.purchase.orderId, PLAY_OK.orderId)
  assert.equal(out.response.removeAds, true)
  assert.equal(publicWallet(out.wallet, T0).removeAds, true)
  const acked = verify({ wallet, play: { ...PLAY_OK, acknowledgementState: 1 }, input: input('remove_ads', 'tok-ads2') })
  assert.equal(acked.finalize, null)
  assert.equal(acked.purchase.finalized, true)
})

test('remove_ads 복원: 같은 구글 계정의 새 게스트 uid 가 소유를 얻는다 (구글 구매 상태 확인, 소유자 상한)', () => {
  const a = verify({ wallet: newAccount(), input: input('remove_ads', 'tok-ads') })
  const b = verify({ wallet: newAccount(), uid: 'uidB', purchaseDoc: a.purchase, input: input('remove_ads', 'tok-ads') })
  assert.equal(b.wallet.removeAds, true)
  assert.equal(b.response.restored, true)
  assert.deepEqual(b.purchase.owners, ['uidA', 'uidB'])
  // 구글이 이미 취소된 구매라고 하면 복원 불가
  throws(() => verify({ wallet: newAccount(), uid: 'uidC', purchaseDoc: a.purchase, play: { ...PLAY_OK, purchaseState: 1 }, input: input('remove_ads', 'tok-ads') }), 'purchase-canceled')
  // 소유자 상한
  let doc = a.purchase
  for (let i = 1; i < MAX_OWNERS; i++) doc = verify({ wallet: newAccount(), uid: `u${i}`, purchaseDoc: doc, input: input('remove_ads', 'tok-ads') }).purchase
  throws(() => verify({ wallet: newAccount(), uid: 'uidZ', purchaseDoc: doc, input: input('remove_ads', 'tok-ads') }), 'purchase-token-used')
  // 소유자가 플래그가 꺼진 채 다시 보내면(예: 환불 후 재구매 전 오류) 플래그만 맞춘다
  const off = { ...a.wallet, removeAds: false }
  const fix = verify({ wallet: off, purchaseDoc: a.purchase, play: null, input: input('remove_ads', 'tok-ads') })
  assert.equal(fix.wallet.removeAds, true)
  assert.equal(fix.response.already, true)
})

test('tokenDocId: 안전한 토큰은 그대로, 위험한 문자는 해시 (결정적)', () => {
  assert.equal(tokenDocId('abc.DEF_123-x'), 'abc.DEF_123-x')
  const h = tokenDocId('a/b')
  assert.match(h, /^h_[0-9a-f]{64}$/)
  assert.equal(tokenDocId('a/b'), h)
  assert.match(tokenDocId('..'), /^h_/)
  assert.match(tokenDocId('__x__'), /^h_/)
})

// ---------------- 환불 회수 ----------------
test('환불: 소모성은 코인 차감(마이너스 허용)+잠금+충전 정지, 코인이 다시 0 이상이 되면 잠금 해제', () => {
  const wallet = newAccount()
  const g = verify({ wallet, input: input('coin_pack_s') }) // +300
  const spent = { ...g.wallet, coins: 20 } // 280 코인을 이미 씀
  const list = [{ purchaseToken: 'tok-1.AbC_d-ef', voidedTimeMillis: T0 + 5 }, { purchaseToken: 'unknown', voidedTimeMillis: T0 + 9 }]
  const plan = planRefunds(list, (id) => (id === 'tok-1.AbC_d-ef' ? g.purchase : null))
  assert.equal(plan.length, 1)
  assert.equal(nextVoidedCursor(list, 0), T0 + 10)
  const out = applyRefundToWallet({ wallet: spent, uid: 'uidA', purchase: g.purchase, docId: plan[0].docId, now: T0 + 100 })
  assert.equal(out.changed, true)
  assert.equal(out.wallet.coins, -280)
  assert.equal(out.wallet.locked, true)
  assert.deepEqual([out.entries[0].type, out.entries[0].delta, out.entries[0].balance], ['refund', -300, -280])
  // 시간이 지나도 무료 충전으로 빚을 메우지 않는다
  const w2 = structuredClone(out.wallet)
  assert.equal(applyRefill(w2, out.wallet.lastRefill + 10 * 3600 * 1000), 0)
  assert.equal(w2.coins, -280)
  // 보상으로 0 이상이 되면 잠금 해제
  const e = []
  credit(w2, e, { id: 'x', type: 'quest_reward', amount: 300, now: T0, ref: {} })
  assert.equal(w2.locked, false)
  // 다른 uid 지갑에는 소모성 회수가 적용되지 않는다. 이미 회수한 건은 계획에서 빠진다
  assert.equal(applyRefundToWallet({ wallet: newAccount(), uid: 'uidB', purchase: g.purchase, docId: 'd', now: T0 }).changed, false)
  assert.equal(planRefunds(list, () => markVoided(g.purchase, T0, 1)).length, 0)
})

test('환불: remove_ads 는 소유자 지갑의 removeAds 해제', () => {
  const g = verify({ wallet: newAccount(), input: input('remove_ads', 'tok-ads') })
  const out = applyRefundToWallet({ wallet: g.wallet, uid: 'uidA', purchase: g.purchase, docId: 'd', now: T0 + 1 })
  assert.equal(out.wallet.removeAds, false)
  assert.equal(out.entries.length, 0)
  assert.equal(applyRefundToWallet({ wallet: out.wallet, uid: 'uidA', purchase: g.purchase, docId: 'd', now: T0 + 2 }).changed, false)
  // 이미 voided 인 문서의 토큰으로 다시 지급 요청 → 거절
  throws(() => verify({ wallet: out.wallet, purchaseDoc: markVoided(g.purchase, T0, 1), play: null, input: input('remove_ads', 'tok-ads') }), 'purchase-voided')
})

// ---------------- 구글 플레이 어댑터 (가짜 fetch) ----------------
function fakeFetch(responses) {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization, body: init.body })
    const r = responses.shift()
    return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => (r.body === undefined ? '' : JSON.stringify(r.body)) }
  }
  return { fn, calls }
}
const mkPlay = (responses) => {
  const f = fakeFetch(responses)
  return { play: createPlayAdapter({ getAccessToken: async () => 'AT', fetchFn: f.fn }), calls: f.calls }
}

test('플레이 어댑터: 조회 URL·정규화, consume/acknowledge, voided 쪽 넘기기, 오류 분류', async () => {
  const { play, calls } = mkPlay([
    { status: 200, body: { purchaseState: 0, consumptionState: 0, acknowledgementState: 1, orderId: 'GPA.1', purchaseTimeMillis: '1700000000000', purchaseType: 0 } },
    { status: 200, body: {} },
    { status: 204 },
    { status: 200, body: { voidedPurchases: [{ purchaseToken: 't1', orderId: 'GPA.1', voidedTimeMillis: '55' }], tokenPagination: { nextPageToken: 'P2' } } },
    { status: 200, body: { voidedPurchases: [{ purchaseToken: 't2', voidedTimeMillis: '66' }] } },
    { status: 404 },
    { status: 503 },
    { status: 403 },
  ])
  const p = await play.getProduct({ productId: 'coin_pack_s', token: 'a/b' })
  assert.deepEqual(p, { purchaseState: 0, consumptionState: 0, acknowledgementState: 1, orderId: 'GPA.1', purchaseTimeMillis: 1700000000000, purchaseType: 0 })
  assert.equal(calls[0].url, 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.onemoregrab.clawgame/purchases/products/coin_pack_s/tokens/a%2Fb')
  assert.equal(calls[0].auth, 'Bearer AT')
  await play.consume({ productId: 'coin_pack_s', token: 't' })
  assert.equal(calls[1].method, 'POST')
  assert.match(calls[1].url, /tokens\/t:consume$/)
  await play.acknowledge({ productId: 'remove_ads', token: 't' })
  assert.match(calls[2].url, /tokens\/t:acknowledge$/)
  const v = await play.listVoided({ startTimeMillis: 1000 })
  assert.deepEqual(v.map((x) => x.purchaseToken), ['t1', 't2'])
  assert.match(calls[3].url, /voidedpurchases\?startTime=1000&type=0&maxResults=1000$/)
  assert.match(calls[4].url, /&token=P2$/)
  await assert.rejects(play.getProduct({ productId: 'x', token: 't' }), (e) => e.message === 'play-token-invalid')
  await assert.rejects(play.getProduct({ productId: 'x', token: 't' }), (e) => e.message === 'play-unavailable')
  await assert.rejects(play.getProduct({ productId: 'x', token: 't' }), (e) => e.message === 'play-auth')
})

test('플레이 어댑터: 네트워크 예외는 play-unavailable', async () => {
  const play = createPlayAdapter({ getAccessToken: async () => 'AT', fetchFn: async () => { throw new Error('boom') } })
  await assert.rejects(play.getProduct({ productId: 'x', token: 't' }), (e) => e.message === 'play-unavailable')
})

// ---------------- AdMob SSV 서명 ----------------
const kp = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const PEM = kp.publicKey.export({ type: 'spki', format: 'pem' })
const KEYS = [{ keyId: '3335741209', pem: PEM }]
function ssvQuery(over = {}, keyId = '3335741209', privateKey = kp.privateKey) {
  const base = { ad_network: '5450213213286189855', ad_unit: '1234567890', custom_data: 'coin', reward_amount: '30', reward_item: 'coin', timestamp: '1760583600000', transaction_id: 'TX1', user_id: 'uidA', ...over }
  const message = new URLSearchParams(base).toString()
  const sig = sign('sha256', Buffer.from(message), { key: privateKey, dsaEncoding: 'der' }).toString('base64url') // 웹 안전 base64
  return { message, raw: `${message}&signature=${sig}&key_id=${keyId}` }
}

test('SSV: 올바른 서명은 통과, 값이 바뀌거나 다른 키로 서명하면 실패', () => {
  const { raw } = ssvQuery()
  const parsed = parseSsvQuery(raw)
  assert.equal(parsed.params.get('user_id'), 'uidA')
  assert.equal(parsed.params.get('transaction_id'), 'TX1')
  assert.equal(verifySsvSignature(parsed, KEYS), true)
  const tampered = parseSsvQuery(raw.replace('user_id=uidA', 'user_id=uidB'))
  assert.equal(verifySsvSignature(tampered, KEYS), false)
  const other = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  assert.equal(verifySsvSignature(parseSsvQuery(ssvQuery({}, '3335741209', other.privateKey).raw), KEYS), false)
  assert.equal(verifySsvSignature(parseSsvQuery(ssvQuery({}, '999').raw), KEYS), false, '모르는 key_id')
  assert.equal(verifySsvSignature({ message: 'x', signature: '!!!', keyId: '3335741209' }, KEYS), false)
})

test('SSV: 퍼센트 인코딩된 원문 그대로를 서명 대상으로 쓴다', () => {
  const { raw } = ssvQuery({ custom_data: 'a b&c' })
  assert.match(raw, /custom_data=a\+b%26c/)
  assert.equal(verifySsvSignature(parseSsvQuery(raw), KEYS), true)
})

test('SSV: 쿼리 모양이 다르면(서명 뒤에 값이 더 붙음, 서명 없음) 거절', () => {
  const { raw } = ssvQuery()
  throws(() => parseSsvQuery(raw + '&user_id=evil'), 'ssv-bad-query')
  throws(() => parseSsvQuery('ad_network=1&user_id=x'), 'ssv-bad-query')
  throws(() => parseSsvQuery(''), 'ssv-bad-query')
  throws(() => parseSsvQuery('signature=abc&key_id=1'), 'ssv-bad-query')
})

test('SSV 키 캐시: 24시간 캐시, 모르는 key_id 는 최소 간격을 두고 한 번만 다시 받는다', async () => {
  let n = 0
  const p = createKeyProvider({ fetchKeys: async () => (n++, KEYS) })
  await p.keysFor('3335741209', 1000)
  await p.keysFor('3335741209', 2000)
  assert.equal(n, 1)
  await p.keysFor('unknown', 3000) // 최소 간격(10분) 전이라 강제 재조회 안 함
  assert.equal(n, 1)
  await p.keysFor('unknown', 1000 + 11 * 60 * 1000)
  assert.equal(n, 2)
  await p.keysFor('3335741209', 1000 + 25 * 3600 * 1000) // 24시간 지남
  assert.equal(n, 3)
})

// ---------------- 광고 보상 지급·일일 상한 ----------------
const reward = (o) => runAdReward({ placement: 'coin', now: T0, uid: 'uidA', existing: null, ...o })

test('SSV 지급: 코인 +AD.coinReward, ledger, 카운터·adSeq 증가, 같은 transaction_id 는 한 번만', () => {
  const wallet = newAccount()
  const a = reward({ wallet, txId: 'TX1' })
  assert.equal(a.status, 'credited')
  assert.equal(a.wallet.coins, wallet.coins + SHARED.AD.coinReward)
  assert.equal(a.wallet.adSeq, 1)
  assert.equal(a.wallet.daily.adCoin, 1)
  assert.equal(a.wallet.daily.adTotal, 1)
  assert.deepEqual([a.entries[0].type, a.entries[0].id, a.entries[0].delta], ['ad_reward', 'ad:TX1', SHARED.AD.coinReward])
  assert.equal(a.adDoc.status, 'credited')
  // 재전송(AdMob 재시도): 기존 문서가 있으면 아무것도 바뀌지 않는다
  const b = reward({ wallet: a.wallet, txId: 'TX1', existing: a.adDoc })
  assert.equal(b.changed, false)
  assert.equal(b.status, 'credited')
  assert.equal(b.adDoc, null)
  assert.equal(b.wallet.coins, a.wallet.coins)
  assert.equal(adsLeft(a.wallet, T0).coinLeft, SHARED.AD.coinDailyCap - 1)
})

test('SSV: 계정 없음·모르는 자리는 지급하지 않고 기록만', () => {
  assert.equal(reward({ wallet: null, txId: 'T' }).status, 'no-account')
  const b = reward({ wallet: newAccount(), txId: 'T', placement: 'weird' })
  assert.equal(b.status, 'bad-placement')
  assert.equal(b.changed, false)
})

test('일일 상한: coin 상한(15) 후 거절, 합계 상한(20)도 별도로 막는다', () => {
  let w = newAccount()
  for (let i = 1; i <= SHARED.AD.coinDailyCap; i++) {
    const r = reward({ wallet: w, txId: `T${i}` })
    assert.equal(r.status, 'credited', `${i}번째`)
    w = r.wallet
  }
  const over = reward({ wallet: w, txId: 'TOVER' })
  assert.equal(over.status, 'capped')
  assert.equal(over.adDoc.reason, 'cap-placement')
  assert.equal(over.wallet.coins, w.coins)
  assert.equal(adsLeft(w, T0).coinLeft, 0)
  const total = newAccount()
  total.dailyDate = '2026-10-16'
  total.daily = { adTotal: SHARED.AD.totalDailyCap, adCoin: 0 }
  const t = reward({ wallet: total, txId: 'TT' })
  assert.equal(t.status, 'capped')
  assert.equal(t.adDoc.reason, 'cap-total')
})

test('일일 상한 KST 경계: 23:59:59 는 같은 날, 00:00:00 은 새 날(카운터 리셋)', () => {
  let w = newAccount(Date.parse('2026-10-16T01:00:00Z'))
  for (let i = 1; i <= SHARED.AD.coinDailyCap; i++) w = reward({ wallet: w, txId: `A${i}`, now: Date.parse('2026-10-16T01:00:00Z') }).wallet
  const lastSecond = Date.parse('2026-10-16T14:59:59Z') // KST 10-16 23:59:59
  assert.equal(reward({ wallet: w, txId: 'B1', now: lastSecond }).status, 'capped')
  assert.equal(adsLeft(w, lastSecond).coinLeft, 0)
  const midnight = Date.parse('2026-10-16T15:00:00Z') // KST 10-17 00:00:00
  assert.equal(adsLeft(w, midnight).coinLeft, SHARED.AD.coinDailyCap) // 저장된 카운터는 어제 것 → 표시는 풀
  const next = reward({ wallet: w, txId: 'B2', now: midnight })
  assert.equal(next.status, 'credited')
  assert.equal(next.wallet.daily.adCoin, 1)
  assert.equal(next.wallet.dailyDate, '2026-10-17')
  assert.equal(next.wallet.adSeq, SHARED.AD.coinDailyCap + 1, 'adSeq 는 날짜와 무관하게 누적')
})

test('광고 제거 구매자 시청 없이 보상: 소유 없으면 거절, 있으면 같은 상한 안에서만', () => {
  const wallet = newAccount()
  throws(() => runClaimAdFree({ wallet, uid: 'uidA', placement: 'coin', now: T0 }), 'not-ad-free')
  throws(() => runClaimAdFree({ wallet: { ...wallet, removeAds: true }, uid: 'uidA', placement: 'x', now: T0 }), 'bad-placement')
  let w = { ...wallet, removeAds: true }
  const ids = new Set()
  for (let i = 1; i <= SHARED.AD.coinDailyCap; i++) {
    const r = runClaimAdFree({ wallet: w, uid: 'uidA', placement: 'coin', now: T0 })
    assert.equal(r.response.reward, SHARED.AD.coinReward)
    assert.equal(r.wallet.coins, w.coins + SHARED.AD.coinReward)
    assert.equal(r.entries[0].type, 'ad_reward')
    ids.add(r.entries[0].id)
    w = r.wallet
  }
  assert.equal(ids.size, SHARED.AD.coinDailyCap, '원장 id 중복 없음')
  throws(() => runClaimAdFree({ wallet: w, uid: 'uidA', placement: 'coin', now: T0 }), 'ad-cap')
  // 시청으로 쓴 횟수와 합산: SSV 로 이미 15번 받았으면 시청 없이도 거절
  assert.equal(runClaimAdFree({ wallet: w, uid: 'uidA', placement: 'coin', now: Date.parse('2026-10-16T15:00:00Z') }).wallet.daily.adCoin, 1)
})

test('dev 전용 함수 가드: prod/미설정/다른 프로젝트는 거부, dev 프로젝트+TEST_UNLIMITED 만 통과', () => {
  throws(() => assertDevOnly({ TEST_UNLIMITED: 'true' }, 'omg-prod'), 'dev-only')
  throws(() => assertDevOnly({ TEST_UNLIMITED: 'true' }, 'something-else'), 'dev-only')
  throws(() => assertDevOnly({}, 'omg-dev'), 'dev-only')
  throws(() => assertDevOnly({ TEST_UNLIMITED: 'true' }, ''), 'dev-only')
  assertDevOnly({ TEST_UNLIMITED: 'true' }, 'omg-dev')
  assertDevOnly({ TEST_UNLIMITED: 'true' }, 'demo-omg')
})
