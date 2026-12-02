// 광고(AdMob) 연결: 초기화(UMP 동의 포함) · 보상형(코인 받기) · 전면(스테이지 종료 N회마다) · 선택적 배너.
// 광고 ID·정책 수치는 adConfig.js. 네이티브 앱이 아니면(PC·아이폰 Safari 테스트) 가짜 팝업으로 모킹해서 흐름이 깨지지 않게 한다.
// 규칙: 보상은 광고를 끝까지 봤을 때만. 로드/표시 실패 시 보상 없음. 하루 상한은 기기 현지 날짜 기준 (docs/MONETIZATION.md).
import * as store from './storage.js?v=23'
import { gameDay } from './clock.js?v=23'
import { onEvent as weeklyEvent } from './weekly.js?v=23'
import { AD_IDS, AD_POLICY, IS_TESTING, TEST_DEVICES } from './adConfig.js?v=23'
import { hasRemoveAds } from './iap.js?v=23'
import { countClear, interDue } from './adRules.js?v=23'
import { ageReady, npaNow } from './age.js?v=23'
import { SERVER_ON } from './server/config.js?v=23'
import * as api from './server/api.js?v=23'
import { srv } from './server/state.js?v=23'
import { initServer, applyClaim } from './server/sync.js?v=23'
import { applyWalletExtras, srvAdsLeft } from './server/entitlements.js?v=23'
import { getUid, getIdToken } from './server/auth.js?v=23'
import { noteAdSkipped } from './usageStore.js?v=23'

// 서버 모드(SERVER_ON): 코인 받기 광고의 지급·일일 상한은 서버가 정한다.
//  - 보상형 광고 요청에 ssv:{userId:uid, customData:'coin'} 를 실어 AdMob 이 서버(admobSsv)에 서명된 콜백을 보내게 한다. 서버가 검증 후 코인을 지급한다.
//  - 클라이언트는 시청 완료 뒤 adRewardStatus 를 짧게 폴링해 지급(adSeq 증가)을 확인하고 서버 잔액을 캐시에 반영한다.
//  - 광고 제거 구매자는 시청 없이 claimAdFreeReward. 웹 가짜 광고(서버 모드)와 테스트 광고 SSV 미도착 시에는 dev 전용 devAdReward(prod 서버는 거부).
// 로컬 모드(설정값 없음)는 아래 기존 코드 그대로(기기 일일 상한, 기기에서 지급).
const POLL_MS = 1500
const POLL_MAX_MS = 15000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())
const log = (...a) => false && console.log('[광고]', ...a)

// ---- 저장 (게임 저장과 별개 키 'omg.ads') ----
// 게임 시각의 기기 현지 날짜 (정상이면 기기 날짜 그대로). null = 시간 보상 보류 → 날짜 관련 초기화를 하지 않는다
function today() {
  return gameDay()
}
function state() {
  const s = store.loadValue('ads', null) || {}
  if (!s.first) s.first = Date.now()
  // 기기 시계를 과거로 되돌려도 횟수가 초기화되지 않게, 저장된 날짜보다 '이후'일 때만 새 날로 본다 (ISO 형식이라 문자열 비교 가능)
  const td = today()
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(s.date || '')
  if (td === null ? !okDate : !okDate || td > s.date) {
    s.date = td === null ? '' : td
    s.coinAds = 0
    s.totalAds = 0
    s.interstitials = 0
  }
  // 시계 이상 기록만 남긴다 (날짜가 뒤로 가도 횟수는 되돌리지 않음. 미래 날짜 복구는 서버 시각 도입 때): 오늘이 저장 날짜보다 이전이면 그 시각을 기록
  const clockBackAt = td !== null && td < s.date ? Date.now() : s.clockBackAt || 0
  // 화이트리스트 객체라 새 필드는 여기에 넣어야 저장 때 사라지지 않는다
  return {
    first: s.first,
    date: s.date,
    clockBackAt,
    coinAds: s.coinAds || 0,
    totalAds: s.totalAds || 0,
    lastReward: s.lastReward || 0,
    clears: s.clears || 0, // 스테이지 클리어 누적 횟수 (전면 광고 2회에 1번 판단용, 날짜가 바뀌어도 유지)
    handled: s.handled || 0, // 전면 광고 판단을 이미 끝낸 클리어 횟수 (같은 클리어에서 두 번 시도하지 않게)
    interstitials: s.interstitials || 0,
    lastInter: s.lastInter || 0,
  }
}
const save = (s) => store.saveValue('ads', s)

// ---- 실패 원인 기록: localStorage 'omg.ads.lastError' 에 최근 1건 {stage, code, msg, at} ----
let lastCode = null // 가장 최근 실패의 코드 (화면에서 테스트 중에만 보여 준다)
function errCode(e) {
  if (e == null) return 'unknown'
  const c = e.errorCode ?? e.code ?? (e.data && e.data.code)
  if (c != null && c !== '') return c
  // 광고 ID(ca-app-pub-…)의 숫자를 오류 코드로 오인하지 않도록 지우고 찾는다
  const txt = String(e.message || e).replace(/ca-app-pub-\d+[~/]?\d*/gi, '')
  const m = /code\W{0,3}(\d+)/i.exec(txt) || /(\d+)/.exec(txt)
  return m ? Number(m[1]) : txt.trim().slice(0, 40) || 'unknown'
}
function recordError(stage, e) {
  lastCode = errCode(e)
  try {
    localStorage.setItem('omg.ads.lastError', JSON.stringify({ stage, code: lastCode, msg: String((e && e.message) || e || '').slice(0, 200), at: new Date().toISOString() }))
  } catch {
    // 저장 실패는 무시
  }
}
// 실패 안내 문구 뒤에 붙일 코드 ((오류 N) 는 IS_TESTING 일 때만 — 출시 빌드에는 코드를 노출하지 않는다)
export function adErrorCode(r) {
  // 임시(2026-11-12): 아이폰 광고가 안 나오는 원인을 알아내기 위해 iOS 에서도 코드를 보여 준다(원인 확인 뒤 제거)
  const ios = typeof window !== 'undefined' && !!(window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios')
  return (IS_TESTING || ios) && r && r.code != null ? r.code : null
}

// ---- 네이티브 플러그인 (웹에서는 불러오지 않는다) ----
let AdMob = null
let enums = null
let ready = false
let initPromise = null
let bannerOn = false

// 앱 시작 시 한 번 호출. 연령 판정(age.js) → AdMob 초기화(1회) → UMP 동의 → 전면·보상형 미리 불러오기. 실패해도 게임은 계속된다.
// 연령 판정이 끝나기 전에는 SDK 초기화도 광고 요청도 하지 않는다. 8.2.1 의 initialize() 는 재호출 시 설정을 덮어쓰고 SDK 를 다시 초기화하므로
// initPromise 로 앱 실행당 1회만 부른다 (연령은 앱 데이터 삭제 전엔 바뀌지 않는다).
// 실패(예외·동의 안 됨)로 끝나면 initPromise 를 비워 다음 호출 때 다시 시도한다. 단 SDK initialize 는 한 번 성공하면 다시 부르지 않는다(sdkInit).
let sdkInit = false
export function initAds() {
  if (initPromise) return initPromise
  initPromise = (async () => {
    if (!isNative()) return log('웹 환경: 광고 모킹 사용')
    try {
      const group = await ageReady()
      const adult = group === 'adult'
      if (!AdMob) {
        const mod = await import('@capacitor-community/admob')
        AdMob = mod.AdMob
        enums = mod
      }
      const mod = enums
      if (!sdkInit) {
        await AdMob.initialize({
          initializeForTesting: IS_TESTING,
          testingDevices: TEST_DEVICES,
          tagForChildDirectedTreatment: !adult, // child·unknown: true / adult: false
          tagForUnderAgeOfConsent: !adult,
          maxAdContentRating: adult ? mod.MaxAdContentRating.ParentalGuidance : mod.MaxAdContentRating.General,
        })
        sdkInit = true
      }
      // 한국에서는 AdMob 콘솔 메시지 대상을 'GDPR 국가'로 두어 동의 양식이 뜨지 않게 한다 (개발_AdMob아동설정.md 6장 8번)
      // 동의 정보 요청이 실패해도(예: iOS 'request consent info failed') 광고 요청은 시도한다. 한국 전용 출시라 동의 양식이 필요 없고,
      // 여기서 멈추면 광고 서버가 주는 진짜 오류를 볼 수 없다. 실패 사실은 기록해 둔다. EU 등으로 출시를 넓힐 때는 이 우회를 다시 검토할 것.
      let info = { canRequestAds: true }
      try {
        info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: !adult })
        if (info.status === mod.AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) info = await AdMob.showConsentForm()
      } catch (ce) {
        console.warn('[광고] 동의 정보 요청 실패 → 광고 요청은 계속 시도', ce)
        recordError('consent', ce)
        info = { canRequestAds: true }
      }
      ready = info.canRequestAds !== false
      if (ready) {
        preloadRewarded()
        preloadInterstitial()
        if (AD_POLICY.bannerEnabled) showBanner()
      } else {
        recordError('consent', { code: 'consent', message: 'canRequestAds=false' })
        initPromise = null // 동의 상태가 바뀌면 다음 호출 때 다시 확인
      }
    } catch (e) {
      console.warn('[광고] 초기화 실패', e)
      recordError('init', e)
      initPromise = null // 영구 실패로 굳지 않게
    }
  })()
  return initPromise
}

// 설정 화면의 '개인정보 옵션'용 (필요한 지역에서만 열림)
export async function openPrivacyOptions() {
  if (!AdMob) return
  try {
    await AdMob.showPrivacyOptionsForm()
  } catch (e) {
    console.warn('[광고] 개인정보 옵션 실패', e)
  }
}

// 설정에서 '맞춤형 광고'를 바꾸면 이미 받아 둔 광고(이전 npa 값)를 버리고 다음 요청부터 새 값으로 다시 불러온다 (initialize 재호출 없음)
export function refreshAdPersonalization() {
  if (!ready || !AdMob) return
  rewardedLoaded = false
  interLoaded = false
  preloadRewarded()
  preloadInterstitial()
}

let rewardedLoaded = false
let rewardedUid = '' // 지금 불러 둔 보상형 광고에 실은 SSV user_id
let interLoaded = false
async function preloadRewarded() {
  try {
    const opts = { adId: AD_IDS.rewarded, isTesting: IS_TESTING, npa: npaNow() }
    if (SERVER_ON) {
      if (!getUid()) return // 아직 로그인 전: 보여 줄 때 uid 를 실어 새로 불러온다
      opts.ssv = { userId: getUid(), customData: 'coin' }
    }
    await AdMob.prepareRewardVideoAd(opts)
    rewardedUid = SERVER_ON ? getUid() : ''
    rewardedLoaded = true
  } catch (e) {
    rewardedLoaded = false
    recordError('rewarded-load', e)
    log('보상형 로드 실패', e)
  }
}
async function preloadInterstitial() {
  try {
    await AdMob.prepareInterstitial({ adId: AD_IDS.interstitial, isTesting: IS_TESTING, npa: npaNow() })
    interLoaded = true
  } catch (e) {
    interLoaded = false
    recordError('inter-load', e)
    log('전면 로드 실패', e)
  }
}

// ---- 웹용 가짜 광고 팝업 ----
function mockAd(label, seconds, rewardLabel) {
  return new Promise((resolve) => {
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(20,10,40,.88);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 18px sans-serif;text-align:center'
    const msg = document.createElement('div')
    const btn = document.createElement('button')
    btn.style.cssText = 'padding:10px 24px;border:0;border-radius:12px;font:700 16px sans-serif;background:#ffd34d;color:#3a2200'
    box.append(msg, btn)
    document.body.append(box)
    let left = seconds
    let t = null
    const done = (ok) => {
      clearInterval(t)
      box.remove()
      resolve(ok)
    }
    const render = () => {
      msg.textContent = `${label} (테스트 광고) ${left > 0 ? left + '초' : ''}`
      btn.textContent = left > 0 ? '닫기 (보상 없음)' : rewardLabel || '닫기'
      btn.onclick = () => done(left <= 0)
    }
    render()
    t = setInterval(() => {
      left--
      render()
      if (left <= 0) clearInterval(t)
    }, 1000)
  })
}

// ---- 보상형 ----
// 오늘 코인 광고를 더 볼 수 있는지
export function canWatchForCoins() {
  if (SERVER_ON) return coinAdsLeft() > 0
  const s = state()
  return s.coinAds < AD_POLICY.coinDailyCap && s.totalAds < AD_POLICY.totalDailyCap
}
// 서버 모드의 남은 횟수는 서버가 마지막으로 알려 준 값(표시용 캐시; 실제 상한은 서버가 강제)
export const coinAdsLeft = () => {
  if (SERVER_ON) {
    const a = srvAdsLeft()
    return Math.max(0, Math.min(a.coinLeft, a.totalLeft))
  }
  return Math.max(0, Math.min(AD_POLICY.coinDailyCap - state().coinAds, AD_POLICY.totalDailyCap - state().totalAds))
}

let coinAdBusy = false
// 상점 무료 코인 카드용 쿨다운: 마지막 보상 뒤 남은 초 (0 = 바로 가능). 시계를 되돌려도 최대 쿨다운 길이까지만 기다린다
export function coinAdCooldownSec() {
  if (SERVER_ON) return 0
  const last = state().lastReward
  if (!last) return 0
  const left = last + AD_POLICY.coinCooldownMs - Date.now()
  return left <= 0 ? 0 : Math.ceil(Math.min(left, AD_POLICY.coinCooldownMs) / 1000)
}

// '광고 보고 코인 받기' 한 번. 화면 코드는 이것만 부른다 (지급 위치가 모드마다 다르기 때문).
// 반환 { ok:true, coins } | { ok:false, reason: 'cap'(오늘 다 봄) | 'fail'(광고 없음·중간에 닫음) | 'offline' | 'pending'(시청은 했고 서버 확인 대기: 코인은 곧 들어옴) }
export async function watchForCoins() {
  if (!SERVER_ON) {
    if (coinAdBusy) return { ok: false, reason: 'busy' } // 시청 중 중복 호출(더블 탭) 방지
    if (!canWatchForCoins()) return { ok: false, reason: 'cap' }
    coinAdBusy = true
    try {
      lastCode = null
      shownNoReward = false
      if (!(await showRewarded('coin'))) return { ok: false, reason: shownNoReward ? 'skipped' : 'fail', code: lastCode }
      store.update((s) => (s.coins += AD_POLICY.coinReward)) // 광고 완료 후 여기서 딱 1회만 지급
      store.save() // 디바운스 사이에 앱이 꺼져도 횟수만 소모되고 코인이 사라지지 않게 즉시 저장
      return { ok: true, coins: AD_POLICY.coinReward }
    } finally {
      coinAdBusy = false
    }
  }
  try {
    return await watchOnServer()
  } catch (e) {
    const code = e && e.code
    if (code === 'ad-cap') return { ok: false, reason: 'cap' }
    return { ok: false, reason: code === 'offline' ? 'offline' : 'fail' }
  }
}

async function watchOnServer() {
  if (!srv.ready) {
    await initServer()
    if (!srv.ready) return { ok: false, reason: 'offline' }
  }
  if (coinAdsLeft() <= 0) return { ok: false, reason: 'cap' }
  const before = await api.adRewardStatus()
  applyWalletExtras(before)
  if (before.ads && Math.min(before.ads.coinLeft, before.ads.totalLeft) <= 0) return { ok: false, reason: 'cap' }
  await initAds()
  let watched = false
  if (!isNative()) watched = await mockAd('보상형 광고', 2, `+${AD_POLICY.coinReward} 코인 받기`)
  else if (ready && AdMob) watched = await showNativeRewarded()
  if (!watched) return { ok: false, reason: 'fail' }
  // 웹 가짜 광고는 SSV 가 오지 않으니 dev 전용 함수로 (prod 서버는 'dev-only' 거부 → 실패)
  const dev = async () => {
    const r = await api.devAdReward('coin')
    if (r.status === 'capped') throw Object.assign(new Error('ad-cap'), { code: 'ad-cap' })
    return r.status === 'credited' ? r : null
  }
  let st = !isNative() ? await dev() : await pollReward(before.adSeq)
  if (!st && isNative() && IS_TESTING) st = await dev().catch(() => null) // 구글 테스트 광고는 SSV 콜백이 안 올 수 있다 (prod 서버는 거부)
  if (!st) {
    setTimeout(() => api.adRewardStatus().then((r) => (applyClaim(r), applyWalletExtras(r))).catch(() => {}), 30000) // 늦게 도착한 보상 반영
    return { ok: false, reason: 'pending' }
  }
  applyClaim(st)
  applyWalletExtras(st)
  return { ok: true, coins: AD_POLICY.coinReward }
}

// 서버가 SSV 를 받아 지급(adSeq 증가)할 때까지 기다린다. 시간 안에 안 오면 null
async function pollReward(seq0) {
  const t0 = Date.now()
  while (Date.now() - t0 < POLL_MAX_MS) {
    await sleep(POLL_MS)
    const r = await api.adRewardStatus().catch(() => null)
    if (r && r.adSeq > seq0) return r
  }
  return null
}

// 보상형 광고 표시. 끝까지 봤으면 true (이때만 호출한 쪽이 보상을 준다). 상한은 여기서 세고 막는다.
export async function showRewarded(placement = 'coin') {
  const s = state()
  if (s.totalAds >= AD_POLICY.totalDailyCap || (placement === 'coin' && s.coinAds >= AD_POLICY.coinDailyCap)) return false
  let ok = false
  // 광고 제거 구매자도 보상형 광고는 시청해야 지급 (광고정책서 v1 · 2026-10-19 사용자 결정, 10/18 '즉시 지급 유지' 폐지)
  await initAds()
  if (!isNative()) ok = await mockAd('보상형 광고', 2, `+${AD_POLICY.coinReward} 코인 받기`)
  else if (ready && AdMob) ok = await showNativeRewarded()
  else if (lastCode == null) recordError('not-ready', { code: 'not-ready', message: 'AdMob 초기화가 끝나지 않았어요' })
  if (ok) {
    const n = state()
    n.totalAds++
    if (placement === 'coin') n.coinAds++
    n.lastReward = Date.now()
    save(n)
    weeklyEvent('ad') // 주간 퀘스트 '보상형 광고 시청' (상한은 위에서 이미 지켜진 횟수만 센다)
  }
  return ok
}

async function showNativeRewarded() {
  if (SERVER_ON && rewardedLoaded && rewardedUid !== getUid()) rewardedLoaded = false // 계정이 바뀌었다 → 새 uid 로 다시 불러온다
  if (SERVER_ON && !getUid()) await getIdToken().catch(() => {}) // 로그인 전이면 먼저 uid 를 만든다
  if (!rewardedLoaded) await preloadRewarded()
  if (!rewardedLoaded) return false
  rewardedLoaded = false
  let rewarded = false
  // 플러그인의 showRewardVideoAd() 는 보상을 받았을 때만 resolve 된다 (끝까지 안 보고 닫으면 영원히 끝나지 않는다).
  // 그래서 그 Promise 를 기다리지 않고 '닫힘/표시 실패' 이벤트로 끝낸다. 안 그러면 한 번 중간에 닫은 뒤로 코인 광고가 계속 막힌다.
  let finish
  const closed = new Promise((r) => (finish = r))
  const E = enums.RewardAdPluginEvents
  const handles = []
  let timer = null
  try {
    handles.push(await AdMob.addListener(E.Rewarded, () => (rewarded = true)))
    handles.push(await AdMob.addListener(E.Dismissed, () => finish()))
    handles.push(
      await AdMob.addListener(E.FailedToShow, (e) => {
        recordError('rewarded-show', e)
        finish()
      }),
    )
    AdMob.showRewardVideoAd().catch((e) => {
      recordError('rewarded-show', e)
      finish()
    })
    timer = setTimeout(finish, 5 * 60 * 1000) // 안전장치: 이벤트가 하나도 안 오면 5분 뒤 포기
    await closed
  } catch (e) {
    recordError('rewarded-show', e)
    log('보상형 표시 실패', e)
  } finally {
    clearTimeout(timer)
    handles.forEach((h) => h.remove())
    preloadRewarded()
  }
  if (!rewarded && lastCode == null) shownNoReward = true
  return rewarded
}
let shownNoReward = false // 광고는 떴지만 끝까지 보지 않아 보상이 없었다 (실패 안내 문구를 다르게 쓴다)

// ---- 전면 ----
// 스테이지 클리어를 셀 때 호출 (결과 정산 시)
export function noteStageClear() {
  save(countClear(state()))
}

// 결과 화면의 [다음 스테이지]/[나가기]를 누를 때 호출. 클리어 누적 횟수가 2의 배수(2·4·6…)가 된 클리어에서만 광고를 보여 주고, 끝나면(또는 건너뛰면) resolve.
// 한 클리어 횟수당 판단은 1회(handled): 광고가 안 떠도(미로드·광고 제거) 같은 횟수로 다시 시도하지 않는다.
export async function maybeShowInterstitial() {
  try {
    const adFree = hasRemoveAds() // 광고 제거 구매자: 전면 광고 영구 제거
    const s = state()
    if (!interDue(s, AD_POLICY)) return
    s.handled = s.clears
    save(s)
    if (adFree) {
      // 광고가 나올 차례였지만 광고 제거라 넘김 = 광고 제거 '사용 개시'(환불 판정용 기록, usage.js). 위 조건을 모두 통과한 경우만 기록한다
      noteAdSkipped()
      return
    }
    await initAds()
    let shown = false
    if (!isNative()) {
      await mockAd('전면 광고', 2, '닫기')
      shown = true
    } else if (ready && AdMob && (interLoaded || (await preloadInterstitial(), interLoaded))) {
      interLoaded = false
      try {
        await AdMob.showInterstitial()
        shown = true
      } catch (e) {
        recordError('inter-show', e)
        log('전면 표시 실패', e)
      }
      preloadInterstitial()
    }
    if (shown) {
      const n = state()
      n.interstitials++
      n.lastInter = Date.now()
      save(n)
    }
  } catch (e) {
    console.warn('[광고] 전면 처리 실패', e)
  }
}

// ---- 배너 (기본 꺼짐: adConfig.AD_POLICY.bannerEnabled) ----
export async function showBanner() {
  if (!isNative() || !ready || bannerOn || hasRemoveAds()) return // 광고 제거 구매자는 배너도 없음
  try {
    await AdMob.showBanner({ adId: AD_IDS.banner, isTesting: IS_TESTING, npa: npaNow(), adSize: enums.BannerAdSize.ADAPTIVE_BANNER, position: enums.BannerAdPosition.BOTTOM_CENTER, margin: 0 })
    bannerOn = true
  } catch (e) {
    console.warn('[광고] 배너 실패', e)
  }
}
export async function hideBanner() {
  if (!bannerOn || !AdMob) return
  bannerOn = false
  try {
    await AdMob.removeBanner()
  } catch {
    // 무시
  }
}
