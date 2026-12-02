// 인앱결제: 코인 팩(소모성) · 광고 제거(비소모성). 상품 정의는 iapConfig.js.
// 안드로이드 네이티브: RevenueCat(@revenuecat/purchases-capacitor)가 구글 플레이 영수증을 서버에서 확인한다(익명 App User ID).
// 웹(PC·아이폰 Safari) 등 비네이티브: 기존대로 가짜 결제 팝업(mockPay) 후 즉시 지급. 네이티브에서는 mock 이 절대 실행되지 않는다(아래 가드 2곳).
// 저장: 게임 저장(omg_save)과 별개 키 'omg.iap' = { removeAds, checkedAt, tx: [처리한 거래 ID·구매 토큰 최근 200개], intent: { 상품id: 구매 시작 시각 } }
//   → 게임 저장 스키마는 바꾸지 않는다. removeAds/checkedAt 은 오프라인일 때 쓰는 '마지막으로 확인된 값' 캐시.
//
// RevenueCat 의 구글 플레이 소모성/비소모성 처리(문서 기준 판단, 실기기·실계정으로는 확인하지 못함 — 불확실):
//  - SDK 기본값(PurchasesAreCompletedBy = REVENUECAT)이면 SDK 가 구매를 RevenueCat 서버로 보내 구글에 확인시킨 뒤, 일회성 상품은 acknowledge/consume 을 직접 처리한다.
//    그래서 이 코드는 별도의 consume/acknowledge 호출을 하지 않는다.
//  - 어떤 일회성 상품이 '소모성'으로 처리되는지는 RevenueCat/Play 콘솔 설정에 달려 있다. 소모성 코인 팩(coin_pack_*)은 소모되어 다시 살 수 있어야 하고,
//    remove_ads 는 소모되면 안 된다(소모되면 다시 구매 가능해지고 복원이 안 됨). 대시보드에서 상품 유형이 올바른지 시험 구매로 꼭 확인할 것 (docs\REVENUECAT_SETUP.md).
//  - 소모성 지급은 기기 쪽 코드가 한다(RevenueCat 는 코인 개념이 없음). 그래서 localStorage 의 처리 완료 목록(tx)으로 중복 지급을 막는다.
import * as store from './storage.js?v=8'
import { submitLowerBound } from './clock.js?v=8'
import { addPaid, findSamePurchase, addLotKeys, spend } from './wallet.js?v=8'
import { IAP_PRODUCTS, TROPHY_TIERS, storeIdOf, REMOVE_ADS_ID, ENT_REMOVE_ADS, ENT_ATTEND_PLUS, ENT_UNLOCK, UNLOCK_ENT_LIST, UNLOCK_COIN_PRICE, UNLOCK_NEAR_SKIP_DISCOUNT } from './iapConfig.js?v=8'
import { unlockCountryOfProduct } from './shopRules.js?v=8'
import { matchProductIds, baseId } from './productMatch.js?v=8'
import { classifyPurchaseError, mergeIntent, shouldClearOnCancel, pickUnrecordedTx, addLogEntry, seedFromLog } from './purchaseFlow.js?v=8'
import { SERVER_ON } from './server/config.js?v=8'
import * as api from './server/api.js?v=8'
import { srv } from './server/state.js?v=8'
import { initServer, applyClaim } from './server/sync.js?v=8'
import { applyWalletExtras, srvRemoveAds } from './server/entitlements.js?v=8'

// 서버 모드(SERVER_ON): 결제는 서버가 구글 플레이에 직접 확인한 뒤에만 코인·광고 제거를 준다(verifyPurchase). 기기 쪽 grant()/omg.iap 은 쓰지 않는다.
// 이번 RevenueCat 교체는 로컬 모드 경로만 바꿨다. 서버 모드의 네이티브 구매는 RevenueCat 구매 결과의 purchaseToken 을 서버로 보내는 식으로만 이어 두었고
// (아직 시험 안 함), RevenueCat 가 이미 consume/acknowledge 를 하므로 서버를 켤 때 서버 쪽 마무리(finalize)와 겹치지 않는지 다시 점검해야 한다.

// 결제 성공 뒤에 호출되는 훅 (예: 구글 계정 연결 권유 팝업). fn({ productId }) — 서버 모드에서 사용
const completeHooks = []
export const onPurchaseComplete = (fn) => completeHooks.push(fn)
const fireComplete = (productId) => completeHooks.forEach((fn) => {
  try {
    fn({ productId })
  } catch (e) {
    console.warn('[결제] 후처리 훅 오류', e)
  }
})

const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())
const log = (...a) => false && console.log('[결제]', ...a)
const byId = (id) => IAP_PRODUCTS.find((p) => p.id === id)
const byStoreId = (id) => IAP_PRODUCTS.find((p) => storeIdOf(p.id) === id)
const byTxId = (id) => byId(id) || byStoreId(id) || byId(baseId(id)) || byStoreId(baseId(id)) // 거래 내역의 상품 ID 가 'id:요금제' 형태여도 인식(정확 일치 우선). 거래 ID 멱등 처리는 그대로
const MAX_TX = 200
const isIOS = () => typeof window !== 'undefined' && !!(window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios')
// RevenueCat 공개 SDK 키(비밀 아님). env 가 없어도 빌드가 결제를 잃지 않게 기본값을 둔다 (iOS appl_, Android goog_)
const RC_ANDROID_KEY = import.meta.env.VITE_RC_ANDROID_KEY || 'goog_OYnenhiWRmaeURdOwlKAfTaViFW'
const RC_IOS_KEY = import.meta.env.VITE_RC_IOS_KEY || 'appl_SFbGDyuilhgvwCmdRQpqrNxuBJh'
const getRcKey = () => (isIOS() ? RC_IOS_KEY : RC_ANDROID_KEY)
// RevenueCat 대시보드의 entitlement 이름: 'remove_ads'(광고 제거) · 'attendance_plus'(출석 보상 2배). 프리미엄 패스는 둘 다에 연결한다.
const INTENT_TTL = 3 * 24 * 3600 * 1000 // 결제 보류가 승인될 때까지 기다려 주는 기간

function state() {
  const s = store.loadValue('iap', null) || {}
  return {
    removeAds: s.removeAds === true,
    attendancePlus: s.attendancePlus === true,
    unlocks: s.unlocks && typeof s.unlocks === 'object' ? s.unlocks : {}, // 국가 해금권 { entitlement 이름: true }
    checkedAt: typeof s.checkedAt === 'number' ? s.checkedAt : 0,
    tx: Array.isArray(s.tx) ? s.tx : [],
    intent: s.intent && typeof s.intent === 'object' ? s.intent : {},
    log: Array.isArray(s.log) ? s.log : [], // 구매 내역 [{ id: 상품id, orderId, at }] 최근 100건
  }
}
const save = (s) => store.saveValue('iap', s)

// 구매 내역 기록 (같은 주문번호는 한 번만)
const MAX_LOG = 100
const LOG_SAME_MS = 90000
function logPurchase(productId, orderId, at) {
  if (!productId || !orderId) return
  const s = state()
  // 같은 구매를 GPA 주문번호와 RevenueCat 거래 번호로 따로 기록해 2건으로 보이던 문제: 같은 상품이 90초 안에 있고 주문번호 종류가 다르면 한 구매로 본다.
  // 종류가 같은 서로 다른 주문번호(실제 두 번 구매)는 둘 다 남긴다(QA-009)
  const next = addLogEntry(s.log, { id: productId, orderId: String(orderId), at: Number.isFinite(at) ? at : Date.now() }, LOG_SAME_MS, MAX_LOG)
  if (next.length === s.log.length && next.every((e, i) => e === s.log[i])) return
  s.log = next
  save(s)
}
// 구매·후원 합산(후원자의 섬 트로피·집계). 구매 성공 때마다 금액을 쌓는다. 앱 삭제·기기 변경 시 사라진다(소모성 상품은 복원 불가)
function ensureSeeded() {
  // 이 기능이 생기기 전의 구매는 구매 내역(log)으로 한 번만 채운다
  if (store.get().supporter.seeded) return
  const log = state().log
  store.update((g) => {
    const sp = g.supporter
    sp.seeded = true
    const t = seedFromLog(log, byId)
    sp.buy += t.buy
    sp.buyN += t.buyN
  })
  store.save()
}
function addSpent(price, isSupport) {
  ensureSeeded()
  store.update((g) => {
    const sp = g.supporter
    if (isSupport) { sp.sup += price; sp.supN += 1 } else { sp.buy += price; sp.buyN += 1 }
  })
  store.save()
}
// 현황: total = 합산 금액, earned = 트로피 4개 각각 받았는지, any = 후원을 한 번이라도 했는지(섬이 열리는 조건)
export function getSupport() {
  ensureSeeded()
  const sp = store.get().supporter
  const total = sp.sup + sp.buy
  return { total, sup: sp.sup, supN: sp.supN, buy: sp.buy, buyN: sp.buyN, earned: TROPHY_TIERS.map((n) => total >= n), any: sp.supN > 0, seen: sp.seen, intro: sp.intro === true }
}
export function markIsleIntroSeen() {
  store.update((g) => { g.supporter.intro = true })
  store.save()
}
export function markSupportSeen() {
  store.update((g) => { g.supporter.seen = true })
  store.save()
}
// 최근 순 구매 내역
export const getPurchaseLog = () => state().log.slice().sort((a, b) => b.at - a.at)

export const hasRemoveAds = () => (SERVER_ON ? srvRemoveAds() : state().removeAds)
export const hasAttendancePlus = () => (SERVER_ON ? false : state().attendancePlus) // 서버 모드는 로컬 출석이 꺼져 있어 해당 없음

// 출석 플러스가 꺼져 있다가 켜지는 순간 호출되는 훅 (attendance.js 가 그날 차액을 지급). 구매·복원·보류 승인 어느 경로든 한 번만 불린다.
const plusHooks = []
export const onAttendancePlusOn = (fn) => plusHooks.push(fn)
const firePlusOn = () => plusHooks.forEach((fn) => {
  try {
    fn()
  } catch (e) {
    console.warn('[결제] 출석 플러스 훅 오류', e)
  }
})

// 구매 상태에 따른 상점 노출 구분: none(둘 다 없음) | ads(광고 제거만) | plus(출석 플러스만, 드묾) | both
export function ownership() {
  const a = hasRemoveAds()
  const p = hasAttendancePlus()
  return a && p ? 'both' : a ? 'ads' : p ? 'plus' : 'none'
}
// 국가 해금권 보유 여부 (한국은 상품이 없어 false). 환불로 entitlement 가 사라지면 다음 확인 때 false 가 된다(저장 진행도는 그대로)
export const hasCountryUnlock = (cid) => !!ENT_UNLOCK[cid] && state().unlocks[ENT_UNLOCK[cid]] === true
const ownsEnt = (e) => (e === ENT_REMOVE_ADS ? hasRemoveAds() : e === ENT_ATTEND_PLUS ? hasAttendancePlus() : UNLOCK_ENT_LIST.includes(e) ? state().unlocks[e] === true : false)
// 진행(앞 나라 클리어)으로 이미 열린 나라인지 판정하는 함수. world.js 가 iap.js 를 불러오므로(순환 방지) iap.js 는 world.js 를 못 불러온다 → 상점이 world.js 의 판정을 여기에 넣어 준다.
let progressOpen = () => false
export const setProgressOpenCheck = (fn) => {
  progressOpen = typeof fn === 'function' ? fn : () => false
}
// 네이티브인데 RevenueCat 키가 없으면 결제 비활성(상점에 '준비 중')
export const isIapUnavailable = () => isNative() && !SERVER_ON && !getRcKey()

// ---- 국가 해금을 코인으로 사기(2026-11-29: 실결제 해금권 판매 중지, 코인 전용으로 전환) ----
// skip = 목표 나라의 세계지도 순서 - 진행(또는 이미 산 해금)으로 열린 가장 먼 나라의 순서. 1이면 한 칸만 앞이라 할인, 그 외 기본가.
const round100 = (n) => Math.round(n / 100) * 100
export function unlockCoinPrice(cid, skip) {
  const base = UNLOCK_COIN_PRICE[cid]
  if (!base) return 0
  return skip === 1 ? round100(base * UNLOCK_NEAR_SKIP_DISCOUNT) : base
}
// 판정(순수 조회, 저장을 바꾸지 않음): { ok, reason: 'unknown'|'owned'|'progressOpen'|'server'|'coins'|null, price, need }
// 서버 모드에서는 코인 잔액을 서버가 관리해 로컬 차감이 동기화로 되돌려지므로 막는다(캐릭터 꾸미기 구매와 같은 가드, avatar.js 참고)
export function planCountryUnlock(cid, skip) {
  if (!ENT_UNLOCK[cid] || !UNLOCK_COIN_PRICE[cid]) return { ok: false, reason: 'unknown', price: 0, need: 0 }
  if (hasCountryUnlock(cid)) return { ok: false, reason: 'owned', price: 0, need: 0 }
  if (progressOpen(cid)) return { ok: false, reason: 'progressOpen', price: 0, need: 0 }
  if (SERVER_ON) return { ok: false, reason: 'server', price: 0, need: 0 }
  const price = unlockCoinPrice(cid, skip)
  const have = Math.max(0, Math.floor(store.get().coins) || 0)
  if (have < price) return { ok: false, reason: 'coins', price, need: price - have }
  return { ok: true, reason: null, price, need: 0 }
}
// 코인으로 나라를 산다: 메인 저장(s.coins)에서 코인을 차감하고, 성공하면 별도 'iap' 저장의 해금 권한 플래그를 켠다(hasCountryUnlock 이 읽는 바로 그 값).
// 두 저장을 건드리는 순서라 코인 차감 뒤 플래그 쓰기 전에 앱이 죽으면 코인만 잃는 잔여 위험이 있다(이 파일의 다른 소모성 지급과 같은 수준의 잔여 위험, grant() 주석 참고).
export function buyCountryUnlockWithCoins(cid, skip) {
  const p = planCountryUnlock(cid, skip)
  if (!p.ok) return p
  let spent = false
  store.update((s) => { spent = !!spend(s, p.price) })
  if (!spent) return { ...p, ok: false, reason: 'coins' }
  store.save()
  const s = state()
  s.unlocks[ENT_UNLOCK[cid]] = true
  s.checkedAt = Date.now()
  save(s)
  return p
}

// ---- 서버 검증 (서버 모드) ----
const verifying = new Set() // 같은 구매 토큰을 동시에 두 번 보내지 않게
// 구매 1건을 서버에 확인. 성공하면 서버 응답(코인·광고 제거)을 캐시에 반영. 반환 { ok, finalized } | { ok:false, reason, code }
async function serverGrant(productId, token, orderId) {
  if (verifying.has(token)) return { ok: false, reason: 'busy' }
  verifying.add(token)
  try {
    if (!srv.ready) {
      await initServer()
      if (!srv.ready) return { ok: false, reason: 'offline' }
    }
    const r = await api.verifyPurchase(productId, token, orderId || '')
    applyClaim(r) // 코인 잔액(rev 순서 보장)
    applyWalletExtras(r) // 광고 제거 소유
    fireComplete(productId)
    return { ok: true, finalized: r.finalized === true }
  } catch (e) {
    const code = e && e.code ? e.code : 'error'
    return { ok: false, reason: code === 'offline' || code === 'play-unavailable' ? 'offline' : 'rejected', code }
  } finally {
    verifying.delete(token)
  }
}

// 거래를 한 번만 처리한다. ids = 거래 ID·구매 토큰 등 같은 구매를 가리키는 값들. 하나라도 이미 처리했으면 false (지급 안 함).
// 비소모성: 기록(처리 목록 + 결제 의도 삭제)을 저장한 뒤 권한을 켠다.
// 소모성(코인 팩): 멱등 순서 — ① 코인 + 구매 lot(wallet.addPaid)을 게임 저장에 쓰고 즉시 저장 ② 그다음 처리 목록(tx)·결제 의도 삭제.
//   ①과 ② 사이에 앱이 죽어도 다음 실행의 복구 경로가 다시 grant 를 부르지만 lot 의 keys 가 겹쳐 dup → 코인 추가 없이 tx 만 기록한다(손실도 중복도 없음).
// at = 스토어가 알려 준 구매 시각(ms). 없으면 기기 시계(lot.atSrc 로 구분). src = 'rc'(구매 결과) | 'recover'(누락 지급 복구) | 'mock'(웹 가짜 결제)
function grant(id, ids, at, src) {
  const p = byId(id)
  if (!p) return false
  const s = state()
  const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean)
  if (list.some((x) => s.tx.includes(x))) return false
  const hasAt = Number.isFinite(at)
  const when = hasAt ? at : Date.now()
  let plusNew = false
  if (p.type === 'consumable') {
    // 누락 복구 경로는 같은 상품·같은 구매 시각의 lot 이 이미 있으면 같은 구매로 보고 지급하지 않는다(구매 결과와 고객 정보의 거래 ID 가 서로 달라도 코인이 두 번 들어가지 않게)
    if (src === 'recover' && hasAt) {
      let same = false
      store.update((g) => {
        const l = findSamePurchase(g, id, when)
        if (l) {
          addLotKeys(l, list.map(String))
          same = true
        }
      })
      if (same) {
        store.save()
        const s3 = state()
        s3.tx.push(...list)
        if (s3.tx.length > MAX_TX) s3.tx = s3.tx.slice(-MAX_TX)
        delete s3.intent[id]
        save(s3)
        return false
      }
    }
    const orderId = list.length ? String(list[0]) : 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    let r
    store.update((g) => {
      r = addPaid(g, { orderId, productId: id, bought: p.coins, at: when, atSrc: hasAt ? 'store' : 'device', keys: list.map(String), src: src || (hasAt ? 'rc' : 'mock') })
      if (r.invalid) g.coins += p.coins // 검증에 걸려도 결제된 코인은 지급한다(lot 없이)
    })
    store.save() // ① lot 이 디스크에 있어야 ②가 중복 판정의 근거가 된다
    const s2 = state()
    s2.tx.push(...list)
    if (s2.tx.length > MAX_TX) s2.tx = s2.tx.slice(-MAX_TX)
    delete s2.intent[id]
    save(s2)
    logPurchase(id, list[0], when)
    store.save()
    return !(r && r.dup)
  }
  s.tx.push(...list)
  if (s.tx.length > MAX_TX) s.tx = s.tx.slice(-MAX_TX)
  delete s.intent[id]
  {
    const ents = p.entitles || [ENT_REMOVE_ADS]
    if (ents.includes(ENT_REMOVE_ADS)) s.removeAds = true
    for (const e of ents) if (UNLOCK_ENT_LIST.includes(e)) s.unlocks[e] = true
    if (ents.includes(ENT_ATTEND_PLUS)) {
      plusNew = !s.attendancePlus
      s.attendancePlus = true
    }
    s.checkedAt = Date.now()
    save(s)
  }
  logPurchase(id, list[0], when)
  store.save()
  if (plusNew) firePlusOn()
  return true
}

// 구매 코인 lot 읽기 전용 복사본 (구매 내역·문의 메일용). keys(중복 방어용 거래 ID)는 빼고 준다
export const getPaidLots = () => (store.get().paid || []).map((l) => ({ orderId: l.orderId, productId: l.productId, at: l.at, atSrc: l.atSrc, bought: l.bought, left: l.left, src: l.src }))
// 데이터 초기화로 사라진 유료 코인 기록 (storage.reset 이 남김): [{ orderId, productId, left, at, lostAt }]
export function getLostLots() {
  const v = store.loadValue('lotsLost', [])
  return Array.isArray(v) ? v.filter((x) => x && typeof x.orderId === 'string') : []
}

// 권한 소유 값을 갱신(권한 확인 결과). 값이 undefined 면 그대로 둔다. checked = 마지막으로 서버에서 확인한 시각 갱신
function setFlags({ removeAds, attendancePlus, unlocks }, checked) {
  const s = state()
  if (unlocks !== undefined) s.unlocks = unlocks // 전체 교체: 환불된 해금권은 사라진다
  const plusNew = attendancePlus === true && !s.attendancePlus
  if (removeAds !== undefined) s.removeAds = removeAds === true
  if (attendancePlus !== undefined) s.attendancePlus = attendancePlus === true
  if (checked) s.checkedAt = Date.now()
  save(s)
  store.save()
  if (plusNew) firePlusOn()
}

// ---- 네이티브 (RevenueCat) ----
let RC = null // { Purchases }
let initPromise = null
let rcReady = false
// 진단용(2026-11-12): 아이폰에서 '결제 준비 중'이 왜 뜨는지 화면에서 바로 보이게 마지막 실패 이유를 남긴다
const iapDiag = { cfg: '', prod: '', req: 0, got: 0 }
const shortErr = (e) => String((e && (e.code != null ? e.code + ':' : '') + (e.message || e)) || e).replace(/\s+/g, ' ').slice(0, 80)
export function getIapDiag() {
  return `rc=${rcReady ? 'ok' : 'NO'} 상품=${iapDiag.got}/${iapDiag.req}${iapDiag.cfg ? ' cfg:' + iapDiag.cfg : ''}${iapDiag.prod ? ' get:' + iapDiag.prod : ''}`
}
const storeProducts = new Map() // 상품 id → PurchasesStoreProduct (현지 통화 가격 포함)
const buying = new Set()

// 결제 의도 기록. 이미 있으면 가장 오래된 시각을 유지한다(이전 미완료 구매의 복구 창을 닫지 않게). 새로 만들었으면 true
function markIntent(id) {
  const s = state()
  const created = !(id in s.intent)
  s.intent[id] = mergeIntent(s.intent[id], Date.now())
  save(s)
  return created
}
function clearIntent(id) {
  const s = state()
  if (id in s.intent) {
    delete s.intent[id]
    save(s)
  }
}

// 고객 정보 반영: 광고 제거 권한 + (구매 직후 앱이 꺼지는 등으로) 지급이 누락된 소모성 구매 복구.
// 복구는 '이 기기에서 결제를 시작한 기록(intent)'이 있는 상품만 한다 → 재설치 때 과거 소모성 내역이 다시 지급되는 일을 막는다.
function applyInfo(info) {
  if (!info) return
  try {
    // 시간 보상 보호: RevenueCat 서버 시각(requestDate)은 캐시일 수 있어 '하한'으로만 넘긴다 (결제 로직과 무관, 실패는 무시)
    submitLowerBound(Number.isFinite(info.requestDateMillis) ? info.requestDateMillis : Date.parse(info.requestDate), 'rc')
  } catch { /* 무시 */ }
  try {
    const act = (info.entitlements && info.entitlements.active) || {}
    if (!SERVER_ON) setFlags({ removeAds: !!act[ENT_REMOVE_ADS], attendancePlus: !!act[ENT_ATTEND_PLUS], unlocks: Object.fromEntries(UNLOCK_ENT_LIST.filter((e) => act[e]).map((e) => [e, true])) }, true)
  } catch (e) {
    log('권한 반영 실패', e)
  }
  try {
    // 구매 내역: RevenueCat 이 아는 일회성 거래(재설치·복원 포함)를 기록한다
    for (const t of (info.nonSubscriptionTransactions) || []) {
      const bp = byTxId(t.productIdentifier)
      if (bp) logPurchase(bp.id, t.transactionIdentifier || t.purchaseToken, Date.parse(t.purchaseDate))
    }
  } catch (e) {
    log('구매 내역 기록 실패', e)
  }
  if (SERVER_ON) return
  try {
    const s = state()
    const now = Date.now()
    for (const [id, t0] of Object.entries(s.intent)) {
      if (now - t0 > INTENT_TTL) clearIntent(id)
    }
    const txs = Array.isArray(info.nonSubscriptionTransactions) ? info.nonSubscriptionTransactions : []
    for (const t of txs) {
      const p = byTxId(t.productIdentifier)
      if (!p || p.type !== 'consumable') continue
      if (buying.has(p.id)) continue // 이 상품을 지금 결제 중이면 구매 결과 쪽이 지급한다(여기서 먼저 지급하면 같은 구매가 두 번 들어간다)
      const t0 = state().intent[p.id]
      if (!t0) continue
      const when = Date.parse(t.purchaseDate)
      if (!Number.isFinite(when) || when < t0 - 60000) continue
      grant(p.id, [t.transactionIdentifier, t.purchaseToken], when, 'recover')
    }
  } catch (e) {
    log('누락 지급 복구 실패', e)
  }
}

async function loadStoreProducts() {
  try {
    const mod = RC
    const { products } = await mod.Purchases.getProducts({ productIdentifiers: IAP_PRODUCTS.map((p) => storeIdOf(p.id)), type: mod.PRODUCT_CATEGORY.NON_SUBSCRIPTION })
    // 응답 ID 가 'coin_pack_s:buy' 처럼 와도 앱 상품 ID 로 매칭(정확 일치 우선). 저장하는 값은 응답 원본 객체 그대로 → 구매 호출에 그대로 쓴다
    const matched = matchProductIds(IAP_PRODUCTS.map((p) => storeIdOf(p.id)), products)
    for (const p of IAP_PRODUCTS) { const sp = matched.get(storeIdOf(p.id)); if (sp) storeProducts.set(p.id, sp) }
    iapDiag.req = IAP_PRODUCTS.length
    iapDiag.got = storeProducts.size
    iapDiag.prod = ''
    // 진단(임시): 한 개도 못 받았으면 RevenueCat 오퍼링 조회로 '왜 못 가져오는지' 설정 오류 문구를 받아 둔다
    if (storeProducts.size === 0) {
      try {
        const off = await mod.Purchases.getOfferings()
        const pk = off && off.current && off.current.availablePackages ? off.current.availablePackages.length : 0
        iapDiag.prod = `offerings 패키지=${pk}`
      } catch (e2) {
        iapDiag.prod = 'offerings:' + String((e2 && (e2.code != null ? e2.code + ':' : '') + (e2.message || e2)) || e2).replace(/\s+/g, ' ').slice(0, 220)
      }
    }
  } catch (e) {
    iapDiag.req = IAP_PRODUCTS.length
    iapDiag.prod = shortErr(e)
    log('상품 정보 불러오기 실패(기본 가격 표시)', e) // 가격은 iapConfig 기본값 사용
  }
}

async function refreshCustomer() {
  try {
    const { customerInfo } = await RC.Purchases.getCustomerInfo()
    applyInfo(customerInfo)
    return true
  } catch (e) {
    log('구매 상태 확인 실패(오프라인이면 마지막 캐시 사용)', e)
    return false
  }
}

export function initIap() {
  if (initPromise) return initPromise
  initPromise = (async () => {
    if (!isNative()) return log('웹 환경: 결제 모킹 사용')
    const key = getRcKey()
    if (!key) return console.warn('[결제] RevenueCat 키 없음 → 결제 비활성')
    try {
      RC = await import('@revenuecat/purchases-capacitor')
      await RC.Purchases.configure({ apiKey: key }) // appUserID 생략 = 익명 ID 자동
      rcReady = true
      await RC.Purchases.addCustomerInfoUpdateListener((info) => applyInfo(info))
      await Promise.all([loadStoreProducts(), refreshCustomer()])
    } catch (e) {
      iapDiag.cfg = shortErr(e)
      console.warn('[결제] 초기화 실패', e)
      if (!rcReady) initPromise = null // configure 실패면 다음 시도(구매·복원) 때 다시 configure
    }
  })()
  return initPromise
}

// 문의 메일용 이용자번호: RevenueCat 익명 앱 사용자 ID 의 앞 8자(대문자). 웹·결제 키 없음·실패면 '-'.
// 전체 ID 는 밖으로 내보내지 않는다(메일에는 앞 8자만). 익명 ID 는 '$RCAnonymousID:' + 영숫자라서 접두어를 떼고 자른다.
let userIdShort = ''
export async function getAppUserId() {
  if (userIdShort) return userIdShort
  try {
    if (!isNative() || !getRcKey()) return '-'
    await Promise.race([initIap(), new Promise((r) => setTimeout(r, 2000))]) // 초기화가 느려도 문의 버튼이 오래 멈추지 않게
    if (!rcReady || !RC) return '-'
    const res = await RC.Purchases.getAppUserID()
    const id = String((res && res.appUserID) || '').replace(/^\$RCAnonymousID:/, '').replace(/[^0-9A-Za-z]/g, '').slice(0, 8).toUpperCase()
    if (!id) return '-'
    userIdShort = id
    return id
  } catch {
    return '-'
  }
}

// 서버 모드: RevenueCat 이 아는 광고 제거 구매 토큰들을 서버에 알려 소유를 복원 (재설치·새 게스트). 서버의 removeAds 값을 돌려준다
async function restoreOnServer(info) {
  const tokens = []
  try {
    for (const t of (info && info.nonSubscriptionTransactions) || []) {
      if (t.productIdentifier === REMOVE_ADS_ID && t.purchaseToken) tokens.push({ productId: t.productIdentifier, purchaseToken: t.purchaseToken, orderId: t.transactionIdentifier || '' })
    }
  } catch (e) {
    log('복원 토큰 수집 실패', e)
  }
  if (!srv.ready) {
    await initServer()
    if (!srv.ready) return { ok: false }
  }
  try {
    const r = await api.restorePurchases(tokens)
    applyClaim(r)
    applyWalletExtras(r)
    if (r.removeAds) fireComplete(REMOVE_ADS_ID)
    return { ok: true }
  } catch (e) {
    console.warn('[결제] 서버 복원 실패', e)
    return { ok: false }
  }
}

// 표시용 상품 목록. price = 스토어(현지 통화) 가격 문자열이 있으면 그것, 없으면 설정 가격(원)을 '₩1,200' 형태로
export function getProducts() {
  const unavailable = isIapUnavailable()
  return IAP_PRODUCTS.map((p) => {
    let priceText = '₩' + p.price.toLocaleString('en-US')
    let fromStore = false
    const sp = storeProducts.get(p.id)
    if (sp && sp.priceString) {
      priceText = sp.priceString
      fromStore = true
    }
    return { id: p.id, type: p.type, coins: p.coins || 0, price: p.price, priceText, fromStore, unavailable, sellable: p.sellable !== false, owned: p.type === 'non-consumable' && (p.entitles || []).every(ownsEnt) }
  })
}

// 웹용 가짜 결제 확인 팝업 (ads.js mockAd 와 같은 방식). 네이티브에서는 절대 뜨지 않는다.
function mockPay(p) {
  if (isNative()) return Promise.resolve(false) // 가드: 안드로이드 출시본에서 mock 금지
  return new Promise((resolve) => {
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(20,10,40,.88);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 18px sans-serif;text-align:center'
    const msg = document.createElement('div')
    msg.textContent = `${p.id} (테스트 결제) ₩${p.price.toLocaleString('en-US')}`
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:12px'
    const mk = (label, bg, ok) => {
      const b = document.createElement('button')
      b.textContent = label
      b.style.cssText = `padding:10px 24px;border:0;border-radius:12px;font:700 16px sans-serif;background:${bg};color:#3a2200`
      b.onclick = () => {
        box.remove()
        resolve(ok)
      }
      return b
    }
    row.append(mk('취소', '#ddd', false), mk('결제', '#ffd34d', true))
    box.append(msg, row)
    document.body.append(box)
  })
}

async function mockPayOnServer(id) {
  if (isNative()) return { ok: false, reason: 'unavailable' } // 가드: 네이티브에서 dev 가짜 결제 금지
  try {
    if (!srv.ready) {
      await initServer()
      if (!srv.ready) return { ok: false, reason: 'offline' }
    }
    const r = await api.devMockPurchase(id, Date.now().toString(36) + Math.random().toString(36).slice(2, 8)) // 시험용이라 임의 nonce 허용(서버 로직은 결정적)
    applyClaim(r)
    applyWalletExtras(r)
    fireComplete(id)
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: e && e.code === 'offline' ? 'offline' : 'error' }
  }
}

// 네이티브 구매 (RevenueCat)
async function buyNative(p) {
  await initIap()
  if (!getRcKey() || !rcReady) return { ok: false, reason: 'unavailable' }
  if (buying.has(p.id)) return { ok: false, reason: 'busy' }
  buying.add(p.id)
  try {
    if (!storeProducts.has(p.id)) await loadStoreProducts()
    const product = storeProducts.get(p.id)
    if (!product) return { ok: false, reason: 'unavailable' }
    // 구매 직후 앱이 꺼져도 다음 실행에 복구할 수 있게 먼저 남긴다. createdNow = 이번 시도가 새로 만든 intent 인지(취소 때 이것만 지운다)
    const createdNow = p.type === 'consumable' ? markIntent(p.id) : false
    let r
    try {
      r = await RC.Purchases.purchaseStoreProduct({ product })
    } catch (e) {
      const code = e && e.code != null ? String(e.code) : ''
      // 결제는 됐는데 RevenueCat 후처리만 실패한 경우를 위해, 사용자 취소가 아니면 intent 를 TTL 까지 남긴다(나중에 고객 정보 갱신 때 복구 경로가 지급)
      const c = classifyPurchaseError(code, e && e.userCancelled, p.type === 'support' ? 'consumable' : p.type)
      if (!c.keepIntent && shouldClearOnCancel(createdNow)) clearIntent(p.id)
      if (c.reason === 'sync') {
        buying.delete(p.id) // 복구 경로(applyInfo)가 이 상품을 건너뛰지 않게 결제 중 표시를 먼저 푼다
        await refreshCustomer() // 이미 구매가 있으나 코인이 안 들어온 경우: 고객 정보로 누락 복구
      } else if (c.reason === 'owned') {
        await refreshCustomer() // 이미 가진 비소모성: 권한 다시 확인
      } else if (c.reason === 'error') {
        console.warn('[결제] 구매 실패', e)
      }
      return { ok: false, reason: c.reason }
    }
    const tx = r.transaction || {}
    if (p.type === 'support') return { ok: true } // 후원: 코인은 없다(합산은 buy() 가 기록)
    if (p.type === 'non-consumable') {
      applyInfo(r.customerInfo) // entitlement 기준
      // 권한 연결이 빠졌어도 방금 구매는 인정(다음 확인 때 서버 값으로 정정). 프리미엄 패스는 두 권한 모두
      const ents = p.entitles || [ENT_REMOVE_ADS]
      const miss = {}
      if (ents.includes(ENT_REMOVE_ADS) && !state().removeAds) miss.removeAds = true
      if (ents.includes(ENT_ATTEND_PLUS) && !state().attendancePlus) miss.attendancePlus = true
      if (miss.removeAds || miss.attendancePlus) setFlags(miss, false)
      const un = ents.filter((e) => UNLOCK_ENT_LIST.includes(e) && !state().unlocks[e])
      if (un.length) setFlags({ unlocks: { ...state().unlocks, ...Object.fromEntries(un.map((e) => [e, true])) } }, false)
      const pd = Date.parse(tx.purchaseDate)
      logPurchase(p.id, tx.transactionIdentifier || tx.purchaseToken, Number.isFinite(pd) ? pd : Date.now()) // 스토어 구매 시각이 있으면 그것(구매 내역 중복 판정이 시각에 의존)
      return { ok: true }
    }
    if (SERVER_ON) {
      const res = tx.purchaseToken ? await serverGrant(p.id, tx.purchaseToken, tx.transactionIdentifier) : { ok: false, reason: 'error' }
      return res.ok ? { ok: true } : { ok: false, reason: res.reason === 'offline' ? 'offline' : 'error' }
    }
    // 같은 구매의 RevenueCat 거래 ID 도 함께 기록해, 복구 경로가 같은 거래를 봐도 처리 목록(tx)으로 즉시 걸러지게 한다(시각 일치에만 의존하지 않음)
    const mine = [tx.transactionIdentifier, tx.purchaseToken].filter(Boolean)
    const t0 = state().intent[p.id]
    const extra = pickUnrecordedTx(r.customerInfo && r.customerInfo.nonSubscriptionTransactions, p.id, [...state().tx, ...mine], Number.isFinite(t0) ? t0 - 60000 : NaN, byTxId)
    grant(p.id, [...new Set([...mine, ...extra])], Date.parse(tx.purchaseDate), 'rc') // 이미 처리된 거래면 false(중복 지급 안 함) — 어느 쪽이든 구매 자체는 성공
    return { ok: true }
  } finally {
    buying.delete(p.id)
  }
}

// 구매. 성공하면 지급까지 끝난 상태로 { ok: true }. 실패 시 { ok: false, reason }
// reason: unknown | owned | progressOpen | cancelled | pending | offline | unavailable | busy | error
async function buyInner(id) {
  const p = byId(id)
  if (!p || p.sellable === false) return { ok: false, reason: 'unknown' } // 판매 중지 상품(전체 해금권)은 결제 시작 불가
  if (p.type === 'non-consumable') {
    const ents = p.entitles || []
    if (ents.every(ownsEnt)) return { ok: false, reason: 'owned' }
    // 진행으로 이미 열린 나라의 해금권은 결제 전에 막는다(사도 얻는 것이 없음). 데이터 초기화로 진행 기록이 사라지면 다시 살 수 있다
    const uc = unlockCountryOfProduct(p.id)
    if (uc && progressOpen(uc)) return { ok: false, reason: 'progressOpen' }
    if (p.requires && !ownsEnt(p.requires)) return { ok: false, reason: 'needAds' } // 업그레이드 상품은 광고 제거 구매자 전용
    // 광고 제거만 가진 사람이 프리미엄 패스를 사면 광고 제거 몫을 이중 결제하게 되므로 막고 업그레이드 상품으로 안내
    if (!p.requires && ents.includes(ENT_REMOVE_ADS) && ents.length > 1 && ents.some(ownsEnt)) return { ok: false, reason: 'haveAds' }
  }
  if (isNative()) {
    try {
      return await buyNative(p)
    } catch (e) {
      console.warn('[결제] 구매 오류', e)
      return { ok: false, reason: 'error' }
    }
  }
  // 비네이티브(웹·아이폰): 가짜 결제
  if (!(await mockPay(p))) return { ok: false, reason: 'cancelled' }
  if (p.type === 'support') return { ok: true } // 후원은 가짜 결제도 지급 없음
  if (SERVER_ON) return mockPayOnServer(id) // 웹 서버 모드(dev 프로젝트 시험): dev 전용 함수로 서버 코인 지급. prod 서버는 거부한다
  grant(id, 'mock-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), undefined, 'mock')
  return { ok: true }
}

// 구매. 성공하면 합산 금액(후원자의 섬 트로피)에도 쌓는다
export async function buy(id) {
  // QA-008: 이번 구매가 구매 내역에 쓰이기 전에 먼저 기존 내역으로 합산을 채운다(안 그러면 방금 기록이 시드와 addSpent 에 두 번 더해진다)
  ensureSeeded()
  const r = await buyInner(id)
  if (r && r.ok) {
    const p = byId(id)
    if (p) addSpent(p.price, p.type === 'support')
  }
  return r
}

// 구매 복원 (광고 제거 재설치 등). 복원 후 광고 제거 소유 여부 반환
export async function restore() {
  await initIap()
  if (!isNative()) {
    if (SERVER_ON) return { ok: (await restoreOnServer(null)).ok, removeAds: hasRemoveAds() } // 웹: 서버가 아는 소유만 새로 받기
    return { ok: true, removeAds: hasRemoveAds() }
  }
  if (!rcReady) return { ok: false, removeAds: hasRemoveAds() }
  try {
    const { customerInfo } = await RC.Purchases.restorePurchases()
    applyInfo(customerInfo)
    if (SERVER_ON) {
      const r = await restoreOnServer(customerInfo)
      return { ok: r.ok, removeAds: hasRemoveAds() }
    }
    return { ok: true, removeAds: hasRemoveAds() }
  } catch (e) {
    console.warn('[결제] 복원 실패', e)
    return { ok: false, removeAds: hasRemoveAds() }
  }
}
