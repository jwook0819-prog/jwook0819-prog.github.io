import { onSchedule } from 'firebase-functions/v2/scheduler'
import { callable, db, refs, writeResult, REGION } from './common.js'
import { GameError } from '../lib/base.js'
import { createPlayAdapter } from '../lib/play.js'
import { runVerifyPurchase, validateVerifyInput, tokenDocId, planRefunds, nextVoidedCursor, applyRefundToWallet, markVoided, findProduct } from '../lib/purchase.js'
import { assertDevOnly, isSafeId } from '../lib/adreward.js'

const purchaseRef = (docId) => db.doc(`purchases/${docId}`)
const DAY_MS = 86400000
const MAX_RESTORE_TOKENS = 5

let play = null
const getPlay = () => (play ||= createPlayAdapter())

// 결제 1건 검증·지급. opts.playOverride / opts.dev 는 dev 전용 함수(devMockPurchase)만 쓴다 (구글 호출·소모 없이 같은 지급 로직 통과)
async function verifyOne(uid, data, now, opts = {}) {
  const input = validateVerifyInput(data)
  const docId = tokenDocId(input.purchaseToken)
  const pre = await purchaseRef(docId).get()
  const owners = pre.exists ? pre.data().owners || [pre.data().uid] : []
  // 내가 이미 지급받은 토큰의 재요청이면 구글 조회가 필요 없다. 그 밖에는 반드시 구글에 직접 물어본다
  const playRes = opts.playOverride || (owners.includes(uid) ? null : await getPlay().getProduct({ productId: input.productId, token: input.purchaseToken }))
  const res = await db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, p] = await Promise.all([tx.get(r.wallet), tx.get(purchaseRef(docId))])
    if (!w.exists) throw new GameError('failed-precondition', 'no-account')
    const out = runVerifyPurchase({ wallet: w.data(), purchaseDoc: p.exists ? p.data() : null, uid, input, play: playRes, now })
    if (out.changed) writeResult(tx, uid, { wallet: out.wallet, entries: out.entries })
    if (out.purchase) tx.set(purchaseRef(docId), out.purchase)
    return out
  })
  // 지급이 커밋된 뒤에 구글에 소모(consume)/확인(acknowledge). 실패해도 지급은 유지 — finalized:false 로 알리면 클라이언트가 finish() 로 마무리한다
  let finalized = true
  if (res.finalize && !opts.dev) {
    try {
      const fn = res.finalize === 'consume' ? 'consume' : 'acknowledge'
      await getPlay()[fn]({ productId: input.productId, token: input.purchaseToken })
      await purchaseRef(docId).set({ finalized: true, finalizedAt: now }, { merge: true })
    } catch (e) {
      console.error('finalize failed', input.productId, e && e.message)
      finalized = false
    }
  }
  return { ...res.response, finalized }
}

// 요청 { productId, purchaseToken, orderId } → { ok, already, restored?, productId, granted, coins, removeAds, rev, lastRefill, orderId, finalized, serverTime }
export const verifyPurchase = callable(async ({ uid, data, now }) => verifyOne(uid, data, now))

// 요청 { tokens: [{productId, purchaseToken, orderId}] } (광고 제거 '구매 복원'; 소모성 토큰은 무시) → { ok, removeAds, coins, rev, results:[{productId, ok, error?}] }
export const restorePurchases = callable(async ({ uid, data, now }) => {
  const list = (Array.isArray(data.tokens) ? data.tokens : []).slice(0, MAX_RESTORE_TOKENS)
  const results = []
  for (const t of list) {
    const pid = t && typeof t.productId === 'string' ? t.productId : ''
    const product = findProduct(pid)
    if (!product || product.type !== 'non-consumable') {
      results.push({ productId: pid, ok: false, error: 'not-restorable' })
      continue
    }
    try {
      await verifyOne(uid, t, now)
      results.push({ productId: pid, ok: true })
    } catch (e) {
      if (!(e instanceof GameError)) throw e
      results.push({ productId: pid, ok: false, error: e.message })
    }
  }
  const w = await refs(uid).wallet.get()
  if (!w.exists) throw new GameError('failed-precondition', 'no-account')
  const d = w.data()
  return { ok: true, removeAds: d.removeAds === true, coins: d.coins, rev: d.rev, lastRefill: d.lastRefill, serverTime: now, results }
})

// dev 전용: 웹(가짜 결제)에서 서버 코인·광고 제거를 시험하는 길. prod 에서는 항상 거부 (TEST_UNLIMITED 와 같은 프로젝트 가드)
// 요청 { productId, nonce } — nonce 는 클라이언트가 만든 영숫자 문자열(같은 nonce 는 같은 결제로 취급)
export const devMockPurchase = callable(async ({ uid, data, now }) => {
  assertDevOnly(process.env, process.env.GCLOUD_PROJECT)
  if (!isSafeId(data.nonce)) throw new GameError('invalid-argument', 'bad-purchase-input')
  const token = `devmock-${uid}-${data.nonce}`
  const play = { purchaseState: 0, consumptionState: 0, acknowledgementState: 1, orderId: `DEVMOCK.${data.nonce}`, purchaseTimeMillis: now, purchaseType: 0 }
  return verifyOne(uid, { productId: data.productId, purchaseToken: token, orderId: play.orderId }, now, { playOverride: play, dev: true })
})

// 환불 1건 회수: 소모성은 결제한 uid 의 코인 차감(마이너스 허용, 잠금), 비소모성은 소유자 지갑의 removeAds 해제. purchases 문서를 voided 로 표시
async function refundOne({ docId, voidedTimeMillis }, now) {
  await db.runTransaction(async (tx) => {
    const pRef = purchaseRef(docId)
    const p = await tx.get(pRef)
    if (!p.exists || p.data().status === 'voided') return
    const purchase = p.data()
    const uids = purchase.kind === 'consumable' ? [purchase.uid] : purchase.owners || [purchase.uid]
    const snaps = await Promise.all(uids.map((u) => tx.get(refs(u).wallet)))
    uids.forEach((u, i) => {
      if (!snaps[i].exists) return
      const out = applyRefundToWallet({ wallet: snaps[i].data(), uid: u, purchase, docId, now })
      if (out.changed) writeResult(tx, u, { wallet: out.wallet, entries: out.entries })
    })
    tx.set(pRef, markVoided(purchase, now, voidedTimeMillis))
  })
}

// 하루 1회(KST 04:00) 환불·취소 회수. 구글 voided 목록은 최대 30일 전까지 조회되므로 하루 1회면 놓치지 않는다. 커서는 config/voidedCursor
export const refundSweep = onSchedule({ schedule: 'every day 04:00', timeZone: 'Asia/Seoul', region: REGION, maxInstances: 1 }, async () => {
  const now = Date.now()
  const curRef = db.doc('config/voidedCursor')
  const cur = (await curRef.get()).data() || {}
  const start = Math.max(Number(cur.nextStartMs) || 0, now - 29 * DAY_MS)
  const list = await getPlay().listVoided({ startTimeMillis: start })
  const docs = new Map()
  for (const v of list) {
    const id = tokenDocId(v.purchaseToken)
    const s = await purchaseRef(id).get()
    if (s.exists) docs.set(id, s.data())
  }
  let failed = 0
  for (const item of planRefunds(list, (id) => docs.get(id) || null)) {
    try {
      await refundOne(item, now)
    } catch (e) {
      failed++
      console.error('refund failed', item.docId, e && e.message)
    }
  }
  if (!failed) await curRef.set({ nextStartMs: nextVoidedCursor(list, start), at: now }) // 실패가 있으면 커서를 올리지 않아 다음 날 다시 시도(멱등)
})
