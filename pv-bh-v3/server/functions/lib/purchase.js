// 인앱결제 서버 검증·환불 회수의 순수 로직. Firebase·네트워크 의존 없음(구글 플레이 조회 결과는 호출하는 쪽이 넘겨 준다).
// 설계: PRELAUNCH_REVIEW 4-4·4-5절.
//  - purchases/{문서ID} 에 구매 토큰을 1회만 기록 → 같은 토큰으로 두 번 지급되지 않는다 (소모성은 다른 uid 가 쓴 토큰이면 거절).
//  - 소모성(coin_pack_*)은 코인 지급 + ledger, 비소모성(remove_ads)은 wallet.removeAds=true.
//  - 게스트 결제 복구(4-5): orderId(GPA.…)·uid·상품·시각을 purchases 문서에 남긴다 → CS 가 주문번호로 uid 를 찾을 수 있다.
import { createHash } from 'node:crypto'
import { SHARED, GameError } from './base.js'
import { credit, clawback } from './wallet.js'

// 안드로이드 패키지 이름 (android/app/build.gradle 의 applicationId 와 같아야 한다)
export const PLAY_PACKAGE = 'com.onemoregrab.clawgame'

// purchases.products 의 purchaseState
export const PLAY_STATE = { PURCHASED: 0, CANCELED: 1, PENDING: 2 }

// 같은 remove_ads 토큰을 소유로 인정하는 계정 수 상한 (같은 구글 계정으로 재설치해 새 게스트 uid 가 생기는 '구매 복원' 용)
export const MAX_OWNERS = 3

export const findProduct = (id) => SHARED.IAP.find((p) => p.id === id) || null

// 구매 토큰 → Firestore 문서 ID. 안전한 문자(영숫자 . _ -)면 토큰 그대로, 아니면 해시. 결정적.
export function tokenDocId(token) {
  const t = String(token)
  if (/^[A-Za-z0-9._-]{1,1000}$/.test(t) && t !== '.' && t !== '..' && !/^__.*__$/.test(t)) return t
  return 'h_' + createHash('sha256').update(t).digest('hex')
}

// 요청 검증. 통과하면 정리된 입력을 돌려준다
export function validateVerifyInput(data) {
  const d = data && typeof data === 'object' ? data : {}
  const productId = typeof d.productId === 'string' ? d.productId : ''
  const purchaseToken = typeof d.purchaseToken === 'string' ? d.purchaseToken : ''
  const orderId = typeof d.orderId === 'string' ? d.orderId.slice(0, 64) : ''
  if (!productId || !purchaseToken || purchaseToken.length > 4000) throw new GameError('invalid-argument', 'bad-purchase-input')
  if (!findProduct(productId)) throw new GameError('invalid-argument', 'unknown-product')
  return { productId, purchaseToken, orderId }
}

// 구글 플레이 조회 결과로 '지급 가능한 구매인가'를 판정한다. 아니면 GameError
function assertPurchased(play) {
  if (!play) throw new GameError('unavailable', 'play-unavailable')
  if (play.purchaseState === PLAY_STATE.PENDING) throw new GameError('failed-precondition', 'purchase-pending')
  if (play.purchaseState === PLAY_STATE.CANCELED) throw new GameError('failed-precondition', 'purchase-canceled')
  if (play.purchaseState !== PLAY_STATE.PURCHASED) throw new GameError('failed-precondition', 'purchase-invalid')
}

const touch = (w, now) => {
  w.rev = (w.rev || 0) + 1
  w.updatedAt = now
}

function publicResult(w, extra) {
  return { ok: true, coins: w.coins, removeAds: w.removeAds === true, rev: w.rev, lastRefill: w.lastRefill, ...extra }
}

// 결제 검증 1건.
//  wallet      : 내 지갑 문서 (바꾸지 않고 복제본을 돌려줌)
//  purchaseDoc : purchases/{docId} 현재 값 또는 null
//  play        : 구글 플레이 조회 정규화 결과 { purchaseState, consumptionState, acknowledgementState, orderId, purchaseTimeMillis, purchaseType }
//                (이미 내가 지급받은 토큰의 반복 요청이면 조회가 필요 없어 null 이어도 된다)
// 돌려줌: { changed, wallet, purchase(쓸 문서), entries, finalize: 'consume'|'acknowledge'|null, response }
export function runVerifyPurchase({ wallet, purchaseDoc, uid, input, play, now }) {
  const { productId, purchaseToken, orderId } = input
  const product = findProduct(productId)
  if (!product) throw new GameError('invalid-argument', 'unknown-product')
  const docId = tokenDocId(purchaseToken)
  const w = structuredClone(wallet)
  const entries = []
  const consumable = product.type === 'consumable'

  if (purchaseDoc) {
    if (purchaseDoc.productId !== productId) throw new GameError('invalid-argument', 'bad-purchase-input')
    if (purchaseDoc.status === 'voided') throw new GameError('failed-precondition', 'purchase-voided')
    const owners = Array.isArray(purchaseDoc.owners) ? purchaseDoc.owners : [purchaseDoc.uid]
    const finalizeKind = purchaseDoc.finalized ? null : consumable ? 'consume' : 'acknowledge'
    if (owners.includes(uid)) {
      // 내가 이미 지급받은 토큰: 재전송·재설치 후 다시 알려 주기 → 지급 없이 성공(멱등). 비소모성이면 소유 플래그만 확실히 맞춘다
      let changed = false
      if (!consumable && w.removeAds !== true) {
        w.removeAds = true
        touch(w, now)
        changed = true
      }
      return { changed, wallet: w, purchase: null, entries, finalize: finalizeKind, response: publicResult(w, { already: true, productId, granted: 0, orderId: purchaseDoc.orderId || '', serverTime: now }) }
    }
    // 다른 uid 가 이미 쓴 토큰
    if (consumable) throw new GameError('permission-denied', 'purchase-token-used')
    // 비소모성(광고 제거): 같은 구글 계정으로 재설치해 새 게스트가 된 경우의 '구매 복원'. 구글에 아직 구매 상태인지 확인하고 소유자에 추가 (상한 MAX_OWNERS)
    assertPurchased(play)
    if (owners.length >= MAX_OWNERS) throw new GameError('permission-denied', 'purchase-token-used')
    w.removeAds = true
    touch(w, now)
    return {
      changed: true,
      wallet: w,
      purchase: { ...purchaseDoc, owners: [...owners, uid], updatedAt: now },
      entries,
      finalize: finalizeKind,
      response: publicResult(w, { already: false, restored: true, productId, granted: 0, orderId: purchaseDoc.orderId || '', serverTime: now }),
    }
  }

  // 새 토큰: 구글이 '구매 완료' 라고 해야만 지급
  assertPurchased(play)
  if (consumable && play.consumptionState === 1) throw new GameError('failed-precondition', 'purchase-consumed') // 우리 기록 없이 이미 소비된 토큰(옛 로컬 모드 구매 등) → 서버 지급 불가
  let granted = 0
  if (consumable) {
    granted = product.coins
    credit(w, entries, { id: `iap:${docId}`, type: 'purchase', amount: granted, now, ref: { productId, orderId: play.orderId || orderId } })
  } else {
    w.removeAds = true
  }
  touch(w, now)
  const acked = !consumable && play.acknowledgementState === 1
  const purchase = {
    uid,
    owners: [uid],
    productId,
    kind: product.type,
    coins: granted,
    orderId: play.orderId || orderId || '', // CS 복구용 주문번호 (GPA.…)
    clientOrderId: orderId,
    purchaseTimeMillis: Number(play.purchaseTimeMillis) || 0,
    purchaseType: play.purchaseType ?? null, // 0 = 테스트(라이선스 테스터)
    status: 'granted',
    finalized: acked, // 소모(consume)/확인(acknowledge) 을 구글에 마쳤는가
    createdAt: now,
    updatedAt: now,
  }
  return {
    changed: true,
    wallet: w,
    purchase,
    entries,
    finalize: acked ? null : consumable ? 'consume' : 'acknowledge',
    response: publicResult(w, { already: false, productId, granted, orderId: purchase.orderId, serverTime: now }),
  }
}

// ---- 환불 회수 (Voided Purchases) ----

// 구글 voided 목록에서 우리가 지급한 건만 추린다. lookup(docId) → purchases 문서 또는 null. 이미 회수한 건·모르는 토큰은 제외
export function planRefunds(voidedList, lookup) {
  const out = []
  for (const v of voidedList || []) {
    if (!v || typeof v.purchaseToken !== 'string') continue
    const docId = tokenDocId(v.purchaseToken)
    const doc = lookup(docId)
    if (!doc || doc.status === 'voided') continue
    out.push({ docId, doc, voidedTimeMillis: Number(v.voidedTimeMillis) || 0 })
  }
  return out
}

// 다음 조회 시작 시각: 지금까지 본 voidedTimeMillis 의 최댓값 + 1 (없으면 이전 값 유지)
export function nextVoidedCursor(voidedList, prev = 0) {
  let m = prev
  for (const v of voidedList || []) m = Math.max(m, (Number(v.voidedTimeMillis) || 0) + 1)
  return m
}

// 환불 1건을 지갑 하나에 적용. 소모성은 결제한 uid 의 지갑만(코인 차감, 마이너스 허용), 비소모성은 소유자 모든 지갑의 removeAds 를 끈다.
export function applyRefundToWallet({ wallet, uid, purchase, docId, now }) {
  const w = structuredClone(wallet)
  const entries = []
  if (purchase.kind === 'consumable') {
    if (uid !== purchase.uid || !(purchase.coins > 0)) return { changed: false, wallet: w, entries }
    clawback(w, entries, { id: `refund:${docId}`, type: 'refund', amount: purchase.coins, now, ref: { productId: purchase.productId, orderId: purchase.orderId } })
  } else {
    if (w.removeAds !== true) return { changed: false, wallet: w, entries }
    w.removeAds = false
  }
  touch(w, now)
  return { changed: true, wallet: w, entries }
}

export const markVoided = (purchase, now, voidedTimeMillis) => ({ ...purchase, status: 'voided', voidedAt: now, voidedTimeMillis })
