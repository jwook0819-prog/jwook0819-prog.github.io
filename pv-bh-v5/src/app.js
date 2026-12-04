// 앱 골격: 로딩 → 홈 → 스테이지 길(나라별) → 시작 팝업([입장] 무료) → 플레이(game.js: [코인 넣기] → 내리기) → 결과([다음 스테이지]·[나가기])
// 화면 구조·뒤로 가기는 ui/nav.js, 저장은 storage.js, 코인 시간 충전은 economy.js, 화면별 파일은 screens/



import RAPIER from '@dimforge/rapier3d-compat'
const pkg = { version: '0.2.0' };
import * as store from './storage.js?v=38'
import { applyRefill, STAR_REWARD, refundInserted, stashInserted, restoreLeft, reconcileInserted, spaceStashInserted, spaceRestoreLeft } from './economy.js?v=38'
import { initAudio, sfx, setMusicHold } from './audio.js?v=38'
import { getStage, hasStage, isLastStage, stageCount, MAX_STAGES } from './stage.js?v=38'
import { initLang, t, setLang, getLang } from './ui/i18n.js?v=38'
import { installErrorGuards } from './errorGuard.js?v=38'
import { boot } from './ui/boot.js?v=38'
import { createNav } from './ui/nav.js?v=38'
import { startTicker } from './ui/ticker.js?v=38'
import { homeScreen, attendAfterAge } from './screens/home.js?v=38'
import { stageMapScreen } from './screens/stagemap.js?v=38'
import { startPopup } from './screens/startpopup.js?v=38'
import { maybeStartTutorial, stopTutorial } from './tutorial.js?v=38'
import { settingsPopup } from './screens/settings.js?v=38'
import { noticePopup } from './screens/notice.js?v=38'
import { mailboxPopup } from './screens/mailbox.js?v=38'
import { checkNotice } from './noticeClient.js?v=38'
import { initClockSync } from './clockSync.js?v=38'
import { holdReason, setOff as clockOff } from './clock.js?v=38'
import { questsScreen } from './screens/quests.js?v=38'
import { questDetailPopup } from './screens/questdetail.js?v=38'
import { stageGoalPopup } from './screens/stagegoal.js?v=38'
import { dexScreen } from './screens/dex.js?v=38'
import { dexDetailPopup } from './screens/dexdetail.js?v=38'
import { worldScreen } from './screens/world.js?v=38'
import { spaceMapScreen } from './screens/spacemap.js?v=38'
import { spaceStagesScreen } from './screens/spacestages.js?v=38'
import { getSpaceStage, hasSpaceStage, isLastSpaceStage, spaceMarkCleared, spaceNeedsStamp } from './stages/space.js?v=38'
import { supporterIsleScreen, trophyPopup, secretStageModal } from './screens/supporters.js?v=38'
import { shareCardPopup } from './screens/sharecard.js?v=38'
import { villageScreen } from './screens/village.js?v=38'
import { studioScreen } from './screens/studio.js?v=38'
import { villageHomeOn } from './village/flow.js?v=38'
import { runWithStageLoading, setLoadingCountry, preloadLoadingArt } from './ui/stageLoading.js?v=38'
import { shopScreen } from './screens/shop.js?v=38'
import { countryClearPopup } from './screens/countryclear.js?v=38'
import { spaceClearPopup } from './screens/spaceclear.js?v=38'
import * as Q from './quests.js?v=38'
import * as Wk from './weekly.js?v=38'
import * as Dex from './collection.js?v=38'
import * as World from './world.js?v=38'
import { onTick } from './ui/ticker.js?v=38'
import { purchasesPopup } from './screens/purchases.js?v=38'
import { soonPopup, confirmPopup, exitPopup, pausePopup, resetStagePopup } from './screens/popups.js?v=38'
import { shopItemPopup } from './screens/shopItemPopup.js?v=38'
import { noCoinPopup } from './screens/nocoin.js?v=38'
import { fxIntroPopup } from './screens/fxintro.js?v=38'
import { shouldShowIntro } from './fxIntro.js?v=38'
import { attendancePopup } from './screens/attendance.js?v=38'
import { initAds, noteStageClear, maybeShowInterstitial } from './ads.js?v=38'
import { initIap } from './iap.js?v=38'
import { noteStageEnter } from './usageStore.js?v=38'
import { needsGate, setAgeGroup } from './age.js?v=38'
import { showAgeGate } from './screens/agegate.js?v=38'
import { passPromoPopup } from './screens/passpromo.js?v=38'
import { TEST_MODE, mountTestBadge } from './testMode.js?v=38'
import { SERVER_ON } from './server/config.js?v=38'
import { setAvatarOn, setAvatarAll } from './config.js?v=38'
import { finishMake, defaultAvatar, equipItem } from './avatar/avatar.js?v=38'
import { STARTER_IDS, CATALOG } from './avatar/avatarData.js?v=38'
import { charPageScreen } from './screens/charpage.js?v=38'
import { avatarMakeScreen } from './screens/avatarmake.js?v=38'
import { makeOfferPopup } from './screens/makeOffer.js?v=38'
import { noteBoot } from './avatar/makeFlow.js?v=38'
import { srv } from './server/state.js?v=38'
import * as api from './server/api.js?v=38'
import * as sync from './server/sync.js?v=38'
import { createViewportDiag } from './viewportDiag.js?v=38'

const $ = (s) => document.querySelector(s)
const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
let diag = null // 화면 크기 진단 오버레이 (viewportDiag.js, 처음 켤 때 만든다)
window.__ommBoot = 1 // index.html 의 구형 WebView 안내가 '앱 코드가 실행되기 시작했다'를 알아보는 신호 (이 줄까지 못 오면 20초 뒤 안내 화면)
const devParams = false ? new URLSearchParams(location.search) : new URLSearchParams()
if (false && devParams.get('avatarall') === '1') setAvatarAll(true) // 개발 전용: 3D 미완성 아이템도 열기 (?avatarall=1)
if (false && devParams.get('avatar') === '1') setAvatarOn(true) // 개발 전용: 캐릭터 만들기·꾸미기 켜기 (?avatar=1)
if (false && devParams.has('day')) { const off = (Number(devParams.get('day')) - new Date().getDate()) * 86400000; const realNow = Date.now.bind(Date); Date.now = () => realNow() + off; clockOff(true) } // 개발 전용(시간 확인 끄기): 오늘을 이번 달 N일로 옮겨 출석 달력 확인 (?day=30)

// ---------------------------------------------------------------------------
// 로딩 화면: 단계별 진행 막대. 최소 1.2초(깜빡임 방지), 30초 넘으면 실패 안내 + [다시 시도] (느린 폰·소프트웨어 렌더링은 13~20초 걸릴 수 있어 완화, 2026-10-22)
// ---------------------------------------------------------------------------
const LOAD_STEPS = 6
const MIN_LOAD_MS = 1200
const MAX_LOAD_MS = false ? 120000 : 30000 // 개발 서버(소프트웨어 렌더링 스크린샷)에서는 넉넉히
const ld = { root: $('#loading'), fill: $('#ld-fill'), step: $('#ld-step'), tip: $('#ld-tip'), pct: $('#ld-pct'), retry: $('#ld-retry') }
// 로딩 화면·캐릭터 만들기 화면에서는 배경음악을 쉰다 (화면 이름은 nav 가 body.dataset.screen 에 적는다)
const syncMusicHold = () => setMusicHold((ld.root.isConnected && !ld.root.classList.contains('done')) || document.body.dataset.screen === 'avatarmake')
new MutationObserver(syncMusicHold).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] })
syncMusicHold()
const loadT0 = performance.now()
let loadReal = 0 // 실제 진행 (0~1)
let loadShown = 0 // 화면에 보이는 진행 (실제와 시간 기준 중 작은 쪽을 따라간다)
let loadStepT = 0 // 마지막으로 단계가 바뀐 시각(ms, loadT0 기준). 기어가는 보정용
let loadFailed = false
let loadDone = false // 로딩 완료(연령 확인 대기 포함) 뒤에는 타임아웃 무시

function setLoad(stepIndex, labelKey) {
  if (stepIndex / LOAD_STEPS !== loadReal) loadStepT = performance.now() - loadT0
  loadReal = stepIndex / LOAD_STEPS
  ld.step.textContent = t(labelKey)
}
function loadTick() {
  const elapsed = performance.now() - loadT0
  let target = Math.min(loadReal, elapsed / MIN_LOAD_MS)
  // 단계 사이에서 멈춘 듯 보이지 않게, 실제 진행 위로 다음 단계 직전(0.6단계)까지 천천히 기어간다. 완료(1) 전에는 실제 진행을 넘지 않는다
  if (loadReal < 1) target = Math.max(target, loadReal + (0.6 / LOAD_STEPS) * (1 - Math.exp(-(elapsed - loadStepT) / 2500)))
  target = Math.min(target, elapsed / MIN_LOAD_MS)
  if (target < loadShown) target = loadShown // 퍼센트는 줄어들지 않는다
  loadShown += (target - loadShown) * 0.18
  if (target - loadShown < 0.002) loadShown = target
  ld.root.style.setProperty('--ld-p', loadShown) // 디자이너 CSS 연동: 집게 하강 (0~1)
  ld.fill.style.width = `${Math.round(loadShown * 1000) / 10}%`
  if (ld.pct) ld.pct.textContent = `${Math.round(loadShown * 100)}%`
  if (!loadFailed && ld.root.isConnected) requestAnimationFrame(loadTick)
}
requestAnimationFrame(loadTick)

function failLoad() {
  if (loadFailed) return
  loadFailed = true
  ld.step.textContent = t('loadFail')
  ld.retry.textContent = t('loadRetry')
  ld.retry.hidden = false
  ld.retry.onclick = () => location.reload()
}

// ---------------------------------------------------------------------------
// 시작
// ---------------------------------------------------------------------------
async function main() {
  // ① 저장 불러오기 · 마이그레이션 · 시간 충전 계산
  const save = store.load()
  if (TEST_MODE) mountTestBadge() // 테스트 빌드 표시 ('TEST' 배지)
  // 지난번에 기계에 넣은 채로 꺼졌다면 그 스테이지의 남은 횟수로 옮긴다 (서버 모드는 옛 방식대로 지갑으로)
  if (SERVER_ON) refundInserted()
  else reconcileInserted((cid, no) => (hasStage(cid, no) ? getStage(cid, no).price : 0), (planet, no) => (hasSpaceStage(planet, no) ? getSpaceStage(planet, no).price : 0))
  initLang()
  initAudio() // 첫 터치에서 소리를 깨운다 (iOS)
  setTimeout(() => preloadLoadingArt(World.currentCountry()), 2500) // 지금 나라의 로딩 그림을 미리 받아 둔다(스테이지에 처음 들어갈 때 바로 보이게)
  setInterval(() => { try { if (['stagemap', 'world'].includes(document.body.dataset.screen)) preloadLoadingArt(ctx.country) } catch {} }, 4000)
  initClockSync() // 공지 파일 응답의 서버 시각으로 시간 보상 기준을 확인 (기다리지 않음, 실패는 무시)
  startTicker()
  initAds() // 광고 초기화(동의 폼 포함). 기다리지 않는다
  initIap() // 결제 초기화(소유 복원 포함). 기다리지 않는다
  // 서버 모드(Firebase 설정이 있을 때만): 밀린 정산 전송 → bootstrap. 로딩과 함께 진행하고, 실패하면 마지막 기기 캐시로 계속한다
  const srvReady = SERVER_ON ? sync.initServer(pkg.version) : null
  applyRefill()
  Q.ensureToday() // 날짜가 바뀌었으면 오늘의 일일 퀘스트로
  onTick(() => Q.ensureToday()) // 자정을 넘겨 켜 둔 경우도 포함
  const TIPS = ['tip0', 'tip1', 'tip2', 'tip3', 'tip4']
  let tipI = save.stats.plays % TIPS.length // 순서대로 돌아가는 팁 (무작위 없음)
  ld.tip.textContent = t(TIPS[tipI])
  const tipTimer = setInterval(() => {
    if (!ld.root.isConnected || loadFailed) return clearInterval(tipTimer)
    tipI = (tipI + 1) % TIPS.length
    ld.tip.classList.remove('swap')
    void ld.tip.offsetWidth // 애니메이션 다시 시작
    ld.tip.textContent = t(TIPS[tipI])
    ld.tip.classList.add('swap')
  }, 3200) // 로딩이 길어지면 팁이 3.2초마다 바뀐다
  setLoad(1, 'loadSave')
  await frame()

  // ② 글꼴: 간판 텍스처를 캔버스로 그릴 때 Jua 가 있어야 한다
  setLoad(1, 'loadFont')
  await Promise.race([
    Promise.all([document.fonts.load("40px 'Jua'", '한 판 더!1-1'), document.fonts.load("700 16px 'Pretendard'", '몽글곰'), document.fonts.load("400 16px 'Pretendard'", '몽글곰')]).catch(() => null),
    new Promise((r) => setTimeout(r, 3000)),
  ])
  setLoad(2, 'loadPhysics')
  await frame()

  // ③ 물리 엔진(WASM)
  await RAPIER.init()
  setLoad(3, 'loadModels')
  await frame()

  // ④ 3D 기계·인형·썸네일 (game.js 를 불러오면서 단계 보고)
  boot.step = async (name) => {
    if (name === 'thumbs') setLoad(4, 'loadModels')
    await frame()
  }
  const { api: game } = await import('./game.js?v=38')
  setLoad(5, 'loadTheme')
  await frame()

  // ⑤ 홈·스테이지 길 화면 준비 (진열대 인형 그림 미리 풀기)
  await Promise.all([...Object.values(game.thumbs), ...Object.values(game.bigThumbs), ...Object.values(game.heroThumbs)].map((src) => {
    const img = new Image()
    img.src = src
    return img.decode().catch(() => null)
  }))
  setLoad(6, 'loadTheme')
  if (false && devParams.has('hold')) {
    loadReal = Number(devParams.get('hold')) || 0.6 // 개발 전용: 로딩 화면 스크린샷용으로 진행 막대를 중간에서 멈춘다
    return
  }

  // 서버 응답을 잠깐(최대 6초) 기다린다. 늦으면 캐시로 시작하고 응답은 나중에 반영된다
  if (srvReady) await Promise.race([srvReady, new Promise((r) => setTimeout(r, 6000))])
  const app = buildApp(game)
  loadDone = true // 실제 준비는 끝났다: 아래 진행 막대 마무리 대기(느린 기기에서 수 초)는 로딩 시간 제한에 넣지 않는다
  // 진행 막대가 끝까지 찰 때까지 잠깐 기다린 뒤 걷어 낸다 (최대 1.5초 안전 타임아웃)
  await Promise.race([
    new Promise((resolve) => {
      const wait = () => (loadShown >= 0.995 ? resolve() : requestAnimationFrame(wait))
      wait()
    }),
    new Promise((r) => setTimeout(r, 1500)),
  ])
  loadDone = true // 여기부터는 사용자 입력을 기다리므로 로딩 시간 제한을 적용하지 않는다
  // 첫 실행: 로딩이 끝나 홈이 보인 뒤 연령 확인 팝업을 홈 위에 띄운다 (광고 초기화는 판정이 끝나야 진행: ads.js initAds 가 ageReady 를 기다린다). 저장된 판정이 있으면 건너뜀
  const askAge = needsGate() && !(false && devParams.has('noage'))
  if (!askAge && false && devParams.has('noage')) setAgeGroup('unknown', false)
  try {
    app.start()
  } catch (err) {
    console.error('[시작 오류]', err)
  }
  if (srvReady) srvReady.then(() => app.checkBlocked()) // 점검 중·업데이트 필요 안내 (응답이 늦게 와도 뜬다)
  // 집게가 인형을 집어 올리는 연출(약 650ms) 뒤에 걷어 낸다. 모션 줄이기 설정이면 바로 걷는다
  if (!loadFailed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ld.root.classList.add('ld-grab')
    await new Promise((r) => setTimeout(r, 650))
  }
  ld.root.classList.add('done')
  syncMusicHold()
  setTimeout(() => ld.root.remove(), 550) // 페이드 아웃(0.5초) 뒤 제거

  if (askAge) {
    await new Promise((r) => setTimeout(r, 600)) // 로딩 화면이 걷힌 뒤
    await showAgeGate(app.nav)
    app.afterAge() // 팝업이 열려 있어 건너뛴 출석 팝업을 이어서 띄운다
  }
  // 원격 공지: 로딩이 끝나고 홈이 열린 뒤 비동기로 확인(기다리지 않음, 하루 1회, 실패는 조용히 무시)
  checkNotice(app.nav, { force: false && devParams.has('notice') })
}

// ---------------------------------------------------------------------------
// 화면 연결: nav 에 화면 등록, 플레이·정산·팝업 도우미
// ---------------------------------------------------------------------------
function buildApp(game) {
  const nav = createNav($('#screens'))
  if (false) window.__ommNav = nav // 개발 전용: tools/scroll_audit.mjs 가 화면·팝업을 직접 여는 데 쓴다

  // 안드로이드 백버튼: 앱이 바로 꺼지지 않고 화면 스택(nav)을 한 칸씩 되돌린다. 홈에서 누르면 종료 확인 팝업
  let nativeApp = null
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    import('@capacitor/app')
      .then(({ App }) => {
        nativeApp = App
        App.addListener('backButton', () => nav.systemBack())
      })
      .catch((e) => console.warn('백버튼 연결 실패', e))
  }

  // 짧은 알림 (앱 화면용)
  const toastEl = document.createElement('div')
  toastEl.id = 'app-toast'
  document.body.append(toastEl)
  let toastTimer = 0
  const toast = (text) => {
    toastEl.textContent = text
    toastEl.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800)
  }

  // 시간 보상이 보류되면(새로 시작될 때) 세션당 한 번 이유를 알린다
  let holdTold = false
  onTick(() => {
    const r = holdReason()
    if (r && !holdTold) {
      holdTold = true
      toast(t(r === 'clock' ? 'clockFixLong' : 'clockNetLong'))
    }
  })

  let pendingUnlock = 0 // 방금 클리어해서 새로 열린 스테이지 번호 → 스테이지 길이 열리는 연출을 한 번 보여 준다
  let currentPlay = null

  // 결과 정산: 별(최고 기록)·코인 보상·다음 노드 해금을 저장하고, 결과 팝업에 보여 줄 값을 돌려준다
  // (판 수 제한이 없어 실패는 없다. 클리어해도 남은 투입 횟수는 지우지 않는다: 스테이지를 벗어날 때 나가기와 똑같이 그 스테이지에 보관해 다시 들어오면 이어서 쓴다)
  function settle(cid, no, st, { stars }) {
    let reward = 0
    let starReward = 0
    let unlockedNext = false
    store.update((s) => {
      const k = s.progress[cid]
      const prev = k.stars[no - 1]
      starReward = Math.max(0, stars - prev) * STAR_REWARD // 별은 최고 기록만, 처음 받을 때만 보상
      reward = prev === 0 ? st.clearReward : 0 // 클리어 코인 보상은 첫 클리어(별 기록 0)에만. 반복 클리어는 보상 없음
      if (stars > prev) k.stars[no - 1] = stars
      if (prev === 0 && hasStage(cid, no + 1)) unlockedNext = true
      s.coins += reward + starReward
      delete s.stagePlays[cid][no] // 이어 세던 판 수도 함께 비운다
      delete s.stageKept[cid][no] // 클리어하면 이 스테이지의 유지된 개수를 비운다 (다시 도전하면 0부터)
    })
    if (unlockedNext) pendingUnlock = no + 1
    noteStageClear() // 전면 광고 빈도 계산용
    Q.onEvent('clear', { continued: false }) // 일일 퀘스트: 스테이지 클리어
    if (isLastStage(cid, no)) World.markCleared(cid) // 나라 첫 클리어 기록 (여권 도장 연출은 스테이지 길에서)
    const refund = 0
    return {
      unlockedNext,
      hasNext: hasStage(cid, no + 1), // 마지막 스테이지면 [나가기]만
      rewardText: !reward && !starReward ? '' : !starReward ? t('rewardClear', { a: reward }) : !reward ? t('rewardStar', { b: starReward }) : t('rewardLine', { a: reward, b: starReward }),
      refundText: refund ? t('refundLine', { n: refund }) : '',
    }
  }

  // ---- 우주 히든 스테이지 정산 ----
  // 나라 인프라(progress[cid] 등)를 전혀 쓰지 않고 storage.js 의 space 전용 저장만 갱신한다(9절 설계)
  // 2026-11-16: 1차는 행성마다 스테이지 1개뿐이라 "다음"이 항상 "나가기"와 같았다(unlockedNext:false 고정).
  // 이제 행성당 20스테이지가 생겨 나라 스테이지(settle())와 똑같이 별 기록·코인 보상·다음 스테이지 해금을 계산한다.
  function settleSpace(planetId, no, stars) {
    const st = getSpaceStage(planetId, no)
    const prev = store.spaceStars(planetId, no)
    const starReward = Math.max(0, stars - prev) * STAR_REWARD // 별은 최고 기록만, 처음 받을 때만 보상
    const reward = prev === 0 ? st.clearReward : 0 // 클리어 코인 보상은 첫 클리어에만
    store.spaceSetStars(planetId, no, stars)
    store.spaceClearProgress(planetId, no) // 클리어하면 유지된 개수를 비운다(나라 스테이지와 같은 규칙)
    if (reward || starReward) store.update((s) => { s.coins += reward + starReward })
    const unlockedNext = prev === 0 && hasSpaceStage(planetId, no + 1)
    noteStageClear() // 전면 광고 빈도 계산용 (2026-11-16: 이전엔 이 호출이 빠져서 우주만 플레이하면 전면광고 빈도 카운터가 멈춰 있었음)
    Q.onEvent('clear', { continued: false })
    if (isLastSpaceStage(planetId, no)) spaceMarkCleared(planetId) // 행성 보스 첫 클리어 기록 (축하 연출은 스테이지 목록에서, checkSpaceClear)
    return {
      unlockedNext,
      hasNext: hasSpaceStage(planetId, no + 1), // 마지막(보스)이면 [나가기]만
      rewardText: !reward && !starReward ? '' : !starReward ? t('rewardClear', { a: reward }) : !reward ? t('rewardStar', { b: starReward }) : t('rewardLine', { a: reward, b: starReward }),
      refundText: '',
    }
  }

  // ---- 서버 모드 (SERVER_ON 일 때만 쓰인다. 로컬 모드에서는 아래 함수들이 불리지 않는다) ----
  let pendingSession = null // 입장(startSession) 응답: 다음에 만들어질 플레이 화면이 가져간다
  let pendingExit = null // 나가기 정산 전송 중인 Promise (끝나기 전에 다음 입장을 시작하지 않게)
  let entering = false

  // 점검 중·업데이트 필요 안내 시트 (bootstrap 이 blocked 를 돌려줬을 때)
  function checkBlocked() {
    if (!srv.blocked) return
    if (srv.blocked === 'maintenance') ctx.soon(t('srvMaintTitle'), t('srvMaintBody'))
    else ctx.soon(t('srvUpgradeTitle'), t('srvUpgradeBody'))
  }

  // 서버 오류 → 짧은 안내
  function srvToast(e) {
    toast(e && e.code === 'offline' ? t('srvNeedOnline') : e && e.code === 'stage-locked' ? t('stageLocked') : t('srvError'))
  }

  // 스테이지 입장 전 서버 세션 만들기. 성공하면 true (응답은 pendingSession). 실패하면 안내만 하고 false
  async function enterSession(cid, no) {
    if (entering) return false
    entering = true
    try {
      if (pendingExit) await pendingExit
      if (!srv.ready && !srv.blocked) await sync.initServer(pkg.version) // 시작 때 연결이 안 됐다면 다시 시도
      if (srv.blocked) {
        checkBlocked()
        return false
      }
      if (!srv.ready) {
        toast(t('srvNeedOnline'))
        return false
      }
      await sync.flushQueue() // 못 보낸 정산이 있으면 먼저 (새 입장이 이전 세션을 교체하기 전에)
      const s = await api.startSession(cid, no)
      sync.applyStartSession(s)
      pendingSession = s
      return true
    } catch (e) {
      console.warn('입장 실패:', e.code || e)
      srvToast(e)
      return false
    } finally {
      entering = false
    }
  }

  // 클리어하지 않고 나갈 때의 정산 (뽑은 개수·판 수를 서버에 남긴다). 연결이 안 되면 큐에 두고 나중에 다시 보낸다
  function exitSettle(sess, sv, cid, no) {
    return (async () => {
      try {
        const r = await api.settle(sess.sid, sv.acquired, true, sv.grab)
        sync.applySettle(r)
        sync.trackOpen(null)
      } catch (e) {
        if (e.code === 'offline') sync.queueSettle({ sid: sess.sid, cid, no, acquired: sv.acquired, exit: true, grab: sv.grab })
        else {
          console.warn('나가기 정산 실패:', e.code || e)
          sync.trackOpen(null)
        }
      }
    })()
  }

  // 서버 정산 결과 → 결과 팝업용 값 (app.js settle 의 반환 형식). 코인은 서버 응답만 반영한다 (여기서 coins += 하지 않음)
  function serverResultInfo(cid, no, r) {
    const reward = r ? r.clearReward : 0
    const starReward = r ? r.starReward : 0
    const unlockedNext = r ? !!r.unlockedNext : false
    if (unlockedNext) pendingUnlock = no + 1
    noteStageClear()
    Q.onEvent('clear', { continued: false })
    if (isLastStage(cid, no)) World.markCleared(cid)
    const refund = refundInserted()
    return {
      stars: r ? (Number.isFinite(r.runStars) ? r.runStars : r.stars) : undefined, // 결과 팝업에는 이번 판 별 (r.stars 는 최고 기록)
      unlockedNext,
      hasNext: hasStage(cid, no + 1),
      rewardText: !r ? t('srvSettleLater') : !reward && !starReward ? '' : !starReward ? t('rewardClear', { a: reward }) : !reward ? t('rewardStar', { b: starReward }) : t('rewardLine', { a: reward, b: starReward }),
      refundText: refund ? t('refundLine', { n: refund }) : '',
    }
  }

  const ctx = {
    country: World.currentCountry(), // 지금 보고 있는 나라 (스테이지 길·시작 팝업·플레이가 이 나라로 동작). 세계 지도에서 바꾼다
    nav,
    toast,
    version: pkg.version,
    thumbs: () => game.thumbs,
    heroThumbs: () => game.heroThumbs,
    avatarView: () => game.avatarView(), // 캐릭터 그림 찍기용 메인 렌더러
    getStage: (no, cid = ctx.country) => getStage(cid, no),
    getSpaceStage: (no, planetId) => getSpaceStage(planetId, no),
    takeUnlock: () => {
      const n = pendingUnlock
      pendingUnlock = 0
      return n
    },
    soon: (title, text) => nav.push('soon', { title, text }),
    currentQuality: () => game.qualityMode(),
    setQuality: (q) => {
      game.setQuality(q)
      store.update((s) => {
        s.settings.quality = q
        s.settings.qualityManual = q !== 'auto'
      })
    },
    // 버전 글자 5번 탭: FPS 오버레이(플레이 중에만 갱신) + 화면 크기 진단(어느 화면에서나). 비공개 테스트 빌드 전용
    togglePerfHud: () => {
      const on = game.togglePerfHud()
      diag = diag || createViewportDiag()
      if (diag.on !== on) diag.toggle()
      return on
    },
    relabel: () => nav.relabel(),
    pauseGame: (b) => game.setPaused(b),
    resetStage: () => game.resetStage(),
    playsLeft: () => (currentPlay && currentPlay.price ? Math.floor(store.get().inserted / currentPlay.price) : 0), // 지금 기계에 남은 투입 횟수 (나가기 팝업 안내용)
    getViewer: () => game.getViewer(),
    bigThumbs: () => game.bigThumbs,
    // 이 나라 보스를 처음 클리어했는데 여권 도장 연출을 아직 안 봤으면 띄운다 (스테이지 길이 그려진 뒤)
    checkCountryClear: () => {
      const cid = ctx.country
      if (World.needsStamp(cid) && nav.current() === 'stagemap') setTimeout(() => World.needsStamp(cid) && nav.current() === 'stagemap' && nav.push('clear', { country: cid }), 700)
    },
    // 이 행성 보스를 처음 클리어했는데 정복 연출을 아직 안 봤으면 띄운다 — checkCountryClear 와 같은 역할(2026-11-16 QA로 추가)
    checkSpaceClear: (planetId) => {
      if (spaceNeedsStamp(planetId) && nav.current() === 'spacestages') setTimeout(() => spaceNeedsStamp(planetId) && nav.current() === 'spacestages' && nav.push('spaceClear', { planet: planetId }), 700)
    },
    leavePlay: () => {
      if (currentPlay) {
        if (currentPlay.leaving) return // 일시정지 [나가기]를 두 번 눌러 화면이 두 칸 더 빠지지 않게
        currentPlay.leaving = true
      }
      nav.go(-2) // 일시정지 팝업 + 플레이 화면을 한 번에 닫고 스테이지 길로
    },
    exitApp: () => {
      if (nativeApp) nativeApp.exitApp()
      else history.back() // 경계 history 칸을 지나 앱·페이지에서 나간다 (안드로이드 WebView 는 종료)
    },
    // 시작 팝업의 [입장]: 입장은 무료. 시작 팝업 자리에 플레이 화면을 올린다 (코인은 플레이 화면의 [코인 넣기]로 넣는다)
    startStage: async (no) => {
      if (!World.isUnlocked(ctx.country)) {
        // 잠긴 나라(초기화·환불 직후 등)는 열지 않고 지금 열려 있는 나라로 되돌린다
        ctx.country = World.currentCountry()
        nav.back()
        return
      }
      if (SERVER_ON && !(await enterSession(ctx.country, no))) return // 서버 모드: 입장 세션을 먼저 받는다 (실패하면 시작 팝업에 머문다)
      // 물리 세계·인형 모델을 동기로 만들어 잠깐 멈춘 것처럼 보이므로 준비 중 화면을 먼저 그린 뒤 진입한다
      setLoadingCountry(ctx.country) // 나라별 로딩 그림(우주는 예전 화면)
      runWithStageLoading(`STAGE ${no}`, () => nav.replaceTop('play', { no }), (e) => {
        console.error('스테이지 진입 실패', e)
        game.deactivate()
        nav.boot('home')
        nav.push('stagemap')
      })
    },
    // 우주 히든 스테이지 입장(docs/planning/SPACE_STAGE_PLAN.md 9절): 나라 월드맵 경로(startStage)를 전혀 쓰지 않고
    // spacestages 화면 위에 플레이 화면을 쌓는다(나라 쪽 stagemap→start팝업→replaceTop('play') 와 같은 2단 구조).
    // 2026-11-16 버그 수정: 이전엔 nav.replaceTop 으로 spacestages 자체를 지워버려서, leavePlay() 의 go(-2)
    // (일시정지 팝업 + play 2칸을 한 번에 닫는 공용 로직)가 한 칸을 더 넘어가 우주맵(행성 선택)까지 건너뛰었다
    // (스테이지 목록을 완전히 건너뛰어 버림). push 로 바꿔 나라와 같은 깊이를 만들면 나가기·checkSpaceClear 모두
    // 정확히 스테이지 목록으로 돌아온다.
    startSpaceStage: (planet, no) => {
      setLoadingCountry(null) // 나라별 로딩 그림(우주는 예전 화면)
      runWithStageLoading(`STAGE ${no}`, () => nav.push('play', { space: true, planet, no }), (e) => {
        console.error('우주 스테이지 진입 실패', e)
        game.deactivate()
        nav.boot('home')
        nav.push('spacemap')
      })
    },
  }

  // ---- 플레이 화면: index.html 의 게임 화면(HUD·조작·결과)을 그대로 쓴다. 여기서는 켜고 끄기만 한다 ----
  nav.register('play', {
    kind: 'screen',
    create: (params) => {
      const isSpace = !!params.space
      const cid = isSpace ? null : ctx.country
      const planet = params.planet
      const no = params.no
      const st = isSpace ? getSpaceStage(planet, no) : getStage(cid, no)
      const state = { leaving: false }
      currentPlay = state
      let begun = false
      let cleared = false // 이번 입장에서 클리어 결과가 나왔는지 (전면 광고는 클리어 결과 화면에서만)
      let navBusy = false // [다음 스테이지]·[나가기]를 연달아 눌러 화면 이동(history)이 두 번 일어나지 않게(전면 광고를 기다리는 동안 await 가 열려 있다)
      state.price = st.price
      if (!isSpace) {
        noteStageEnter(cid) // 해금권 '사용 개시' 기록(환불 신청서 판정용, usage.js)
        if (!SERVER_ON) restoreLeft(cid, no, st.price) // 이전에 남기고 나간 횟수 이어받기 (없으면 0)
      } else {
        spaceRestoreLeft(planet, no, st.price) // 2026-11-16: 이전엔 나가면 넣어둔 코인을 무조건 전액 환불해 이어지지 않았음 — 나라와 같은 방식으로 이어받기
      }
      // ---- 우주 히든 스테이지(docs/planning/SPACE_STAGE_PLAN.md 9절): 나라 인프라(progress[cid]·stageKept[cid] 등)를 전혀 쓰지 않고
      // storage.js 의 space 전용 저장(store.spaceKept 등)만 쓴다. 결제(insertCoin/payPlay/refundInserted)는 기존 전역 함수를 그대로 재사용한다(서버 모드는 적용하지 않음 — 이 히든 스테이지는 로컬 진행만).
      if (isSpace) {
        const hooks = {
          getKept: () => store.spaceKept(planet, no),
          onAcquire: (id) => {
            store.spaceAcquire(planet, no, id)
            const isNew = Dex.record(id) // 도감: 처음이면 NEW, 중복이면 조각 (나라 도감과 같은 전역 표를 쓴다)
            Q.onEvent('acquire', { id })
            return isNew
          },
          getPlays: () => (Object.keys(store.spaceKept(planet, no)).length ? store.spacePlays(planet, no) : 0),
          onDrop: (plays) => {
            store.spaceSetPlays(planet, no, plays)
            Q.onEvent('drop')
          },
          onGrabEnd: (n) => Q.onEvent('grab', { n }),
          onResult: (res) => {
            cleared = true
            return settleSpace(planet, no, res.stars)
          },
          onNext: async () => {
            if (navBusy) return
            const nextNo = no + 1
            if (!hasSpaceStage(planet, nextNo)) return hooks.onExit() // 마지막(보스)이면 나가기와 동일
            navBusy = true
            await maybeShowInterstitial() // 지구 스테이지와 같은 조건으로 전면 광고 한 번
            setLoadingCountry(null) // 나라별 로딩 그림(우주는 예전 화면)
            runWithStageLoading(`STAGE ${nextNo}`, () => nav.replaceTop('play', { space: true, planet, no: nextNo }), (e) => { // 결과 화면 자리에 다음 스테이지를 새로 올린다
              console.error('다음 우주 스테이지 진입 실패', e)
              game.deactivate()
              nav.boot('home')
              nav.push('spacemap')
            })
          },
          onExit: async () => {
            if (navBusy) return
            navBusy = true
            nav.back() // 우주맵에서 push('spacestages') → replaceTop('play') 이므로 back() 한 번이면 스테이지 목록(spacestages)으로 복귀한다
          },
          onPause: () => nav.push('pause'),
          onReset: () => nav.push('resetstage'),
          onNoCoin: () => nav.push('nocoin', { price: st.price }),
          onQuestInfo: (info) => nav.push('stageGoal', info),
        }
        return {
          show() {
            const first = !begun
            if (first) {
              begun = true
              game.begin(st, hooks)
              // 2026-11-16 사용자 지시: 우주 행성도 나라처럼 기믹 설명 카드를 보여준다(fxIntro.js) — 국가 쪽 play
              // show() 에는 이미 있었는데 우주 쪽엔 빠져 있었다. st.countryId 가 'space_<planet>' 이라 그대로 맞는다
              if (shouldShowIntro(store.get().fxIntroSeen, st.countryId, st)) setTimeout(() => nav.current() === 'play' && nav.push('fxintro', { country: st.countryId, inGame: true }), 350)
            }
            game.activate()
          },
          hide: () => game.deactivate(),
          destroy: () => {
            spaceStashInserted(planet, no, st.price) // 2026-11-16: 이전엔 무조건 refundInserted() 라 나가면 넣어둔 코인이 이어지지 않았음 — 나라와 같은 방식(이 스테이지에 남은 횟수로 보관, 재입장 때 이어서)
          },
          interceptsBack: () => !state.leaving && !game.resultOpen(),
          onBack: () => nav.push('pause'),
        }
      }
      const hooks = {
        // 이 스테이지에서 이전 입장 때 뽑아 둔 인형 { 상품id: 개수 } (입장할 때 한 번 읽는다)
        getKept: () => ({ ...(store.get().stageKept[cid][no] || {}) }),
        onAcquire: (id) => {
          // 뽑는 즉시 저장해 두면 나가기·뒤로가기·앱 종료 어느 길로 벗어나도 유지된다
          store.update((s) => {
            const e = s.stageKept[cid][no] || (s.stageKept[cid][no] = {})
            e[id] = (e[id] || 0) + 1
          })
          const isNew = Dex.record(id) // 도감: 처음이면 NEW, 중복이면 조각
          Q.onEvent('acquire', { id })
          return isNew
        },
        // 이어 세는 판 수: 유지된 개수가 있을 때만 이어받는다 (없으면 0부터)
        getPlays: () => {
          const s = store.get()
          return s.stageKept[cid][no] ? s.stagePlays[cid][no] || 0 : 0
        },
        onDrop: (plays) => {
          store.update((s) => (s.stagePlays[cid][no] = plays)) // 인형을 뽑으면 stageKept 가 생겨 함께 유지된다
          Q.onEvent('drop')
        },
        onGrabEnd: (n) => Q.onEvent('grab', { n }),
        onResult: (res) => {
          cleared = true // onResult 는 클리어 정산에서만 불린다 (실패한 판은 호출 안 됨)
          return settle(cid, no, st, res)
        },
        // [다음 스테이지]: 결과 화면 자리에 다음 스테이지를 새로 올린다 (배치도 새로, 투입 코인 0)
        // (전면 광고는 조건이 맞을 때만 여기서 한 번 — 끝나면 이동)
        onNext: async () => {
          // 방어: 다음 스테이지가 없으면(나라의 마지막) 들어가지 않고 [나가기]와 같은 길(스테이지 길 → 나라 클리어 연출)로 보낸다
          if (!hasStage(cid, no + 1)) return hooks.onExit()
          if (navBusy) return
          navBusy = true
          await maybeShowInterstitial()
          if (SERVER_ON && !(await enterSession(cid, no + 1))) {
            navBusy = false
            return // 실패하면 결과 화면에 머문다 ([나가기]로 나갈 수 있다)
          }
          setLoadingCountry(ctx.country) // 나라별 로딩 그림(우주는 예전 화면)
          runWithStageLoading(`STAGE ${no + 1}`, () => {
            nav.replaceTop('play', { no: no + 1 })
            pendingUnlock = 0 // 이미 다음 스테이지에 들어왔으니 열리는 연출은 필요 없다
          }, (e) => {
            // 진입 실패: HUD 가 숨겨진 채 멈추지 않게 스테이지 길로 되돌린다
            console.error('다음 스테이지 진입 실패', e)
            game.deactivate()
            nav.boot('home')
            nav.push('stagemap')
          })
        },
        onExit: async () => {
          if (navBusy) return
          navBusy = true
          if (cleared) await maybeShowInterstitial() // 실패한 판 뒤에는 전면 광고 없음
          nav.back()
        },
        onPause: () => nav.push('pause'),
        onReset: () => nav.push('resetstage'),
        onNoCoin: () => nav.push('nocoin', { price: st.price }), // 코인 부족 시트
        onQuestInfo: (info) => nav.push('stageGoal', info),
      }

      // ---- 서버 모드: 입장 때 받은 세션으로 유지 개수·판 결제·정산을 서버에 맡긴다 (로컬 모드는 위 hooks 그대로) ----
      let sess = null
      const sv = { seq: 0, acquired: [], done: false, grab: 0 } // seq: 마지막으로 성공한 drop 번호, acquired: 이번 입장에서 뽑은 목록, done: 정산 요청을 이미 보냄
      if (SERVER_ON) {
        if (pendingSession && pendingSession.cid === cid && pendingSession.no === no) {
          sess = pendingSession
          pendingSession = null
        }
        const baseAcquire = hooks.onAcquire
        if (!sess) {
          // 세션 없이 열린 화면(개발용 주소 등): 판 결제를 할 수 없다
          hooks.payDrop = async () => {
            toast(t('srvSessionLost'))
            return null
          }
          hooks.canInsert = () => {
            toast(t('srvSessionLost'))
            return false
          }
        } else {
          hooks.getKept = () => ({ ...(sess.kept || {}) })
          hooks.getPlays = () => sess.basePlays || 0
          hooks.onAcquire = (id) => {
            sv.acquired.push(id)
            sync.trackOpen({ sid: sess.sid, cid, no, acquired: sv.acquired, grab: sv.grab }) // 정산 없이 앱이 꺼져도 다음 실행 때 나가기 정산으로 보낸다
            return baseAcquire(id)
          }
          // 집게 한 번에 출구에 넣은 수의 최대값: 일일 퀘스트 grab2 용으로 정산에 실어 보낸다 (서버는 획득 수 이내로만 인정)
          const baseGrabEnd = hooks.onGrabEnd
          hooks.onGrabEnd = (n) => {
            if (n > sv.grab) {
              sv.grab = n
              sync.trackOpen({ sid: sess.sid, cid, no, acquired: sv.acquired, grab: sv.grab })
            }
            return baseGrabEnd(n)
          }
          hooks.canInsert = () => {
            if (srv.ready) return true
            toast(t('srvNeedOnline'))
            return false
          }
          // [내리기]: 서버가 한 판 값을 받는다. 성공하면 응답, 실패하면 null (그 판은 시작하지 않음)
          hooks.payDrop = async () => {
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                const r = await api.drop(sess.sid, sv.seq + 1)
                sv.seq = r.seq // 같은 seq 재요청은 서버가 재결제 없이 같은 결과를 주므로, 성공 때만 올린다
                return r
              } catch (e) {
                if (attempt === 0 && e.code === 'drop-too-fast') {
                  await new Promise((res) => setTimeout(res, ((e.details && e.details.retryAfterMs) || 500) + 50))
                  continue
                }
                if (attempt === 0 && e.code === 'bad-seq' && e.details && Number.isInteger(e.details.expected)) {
                  sv.seq = e.details.expected - 1
                  continue
                }
                if (e.code === 'insufficient-coins') {
                  const coins = e.details && Number.isFinite(e.details.coins) ? e.details.coins : null
                  store.update((s) => {
                    // 기기 계산과 서버 잔액이 어긋났다: 서버 잔액으로 맞추고 투입분은 비운다
                    s.inserted = 0
                    if (coins !== null) s.coins = Math.max(0, coins)
                  })
                  hooks.onNoCoin()
                } else if (e.code === 'session-not-found' || e.code === 'session-closed' || e.code === 'session-replaced' || e.code === 'session-expired') {
                  toast(t('srvSessionLost'))
                } else srvToast(e)
                return null
              }
            }
            return null
          }
          hooks.afterPay = (r) => sync.applyDrop(r)
          // 클리어 정산: 서버가 (유지 + 이번 획득)으로 다시 판정하고 보상을 계산한다. 응답이 올 때까지 결과 팝업은 '정산 중'
          hooks.onResult = async () => {
            cleared = true
            sv.done = true
            try {
              const r = await api.settle(sess.sid, sv.acquired, false, sv.grab)
              sync.applySettle(r)
              sync.trackOpen(null)
              return serverResultInfo(cid, no, r)
            } catch (e) {
              if (e.code === 'offline') {
                // 연결이 안 됨: 큐에 두고 다음 실행·다음 입장 전에 다시 보낸다 (세션 ID 로 멱등)
                sync.queueSettle({ sid: sess.sid, cid, no, acquired: sv.acquired, exit: false, grab: sv.grab })
                return serverResultInfo(cid, no, null)
              }
              console.warn('서버 클리어 정산 실패:', e.code || e, e.details || '')
              if (e.code === 'not-cleared') {
                // 서버 계산으로는 미달 = 기기 판정과 어긋남. 세션은 살아 있으므로 나가기로 정산하고 보상은 없음
                try {
                  const r2 = await api.settle(sess.sid, sv.acquired, true, sv.grab)
                  sync.applySettle(r2)
                  sync.trackOpen(null)
                } catch (e2) {
                  if (e2.code === 'offline') sync.queueSettle({ sid: sess.sid, cid, no, acquired: sv.acquired, exit: true, grab: sv.grab })
                }
              }
              const refund = refundInserted()
              return { hasNext: false, rewardText: t('srvSettleMismatch'), refundText: refund ? t('refundLine', { n: refund }) : '' }
            }
          }
        }
      }
      return {
        show() {
          const first = !begun
          if (first) {
            begun = true
            game.begin(st, hooks)
          }
          game.activate()
          if (first) maybeStartTutorial(game, cid, no) // 첫 입장 가이드 + 연습 게임 (조건이 맞을 때만, tutorial.js)
          // 나라 기믹 첫 등장 카드: 기믹 스테이지에 처음 들어왔고 이 나라 카드를 아직 안 봤으면 나라당 1회 (fxIntro.js). 보는 동안 플레이는 멈춘다
          if (first && shouldShowIntro(store.get().fxIntroSeen, st.countryId, st)) setTimeout(() => nav.current() === 'play' && nav.push('fxintro', { country: st.countryId, inGame: true }), 350) // 2026-11-16: 우주 스테이지는 cid 가 null 이라 안 뜨던 것 — st.countryId 는 국가·우주 둘 다 맞는 값(space.js 가 'space_<planet>' 로 채움)
        },
        hide: () => game.deactivate(),
        // 어떤 길로 나가든(나가기·뒤로 가기·다음 스테이지) 남은 투입 코인은 지갑으로 돌려준다. 인형 배치는 다시 들어올 때 처음부터지만, 뽑은 개수(stageKept)는 유지된다
        destroy: () => {
          stopTutorial() // 가이드·연습 배지 정리 (연습은 코인·저장에 아무것도 남기지 않았으므로 아래 정산은 그대로)
          if (SERVER_ON) refundInserted()
          else stashInserted(cid, no, st.price) // 남은 횟수는 클리어했든 아니든 이 스테이지에 저장해 두고 재입장 때 이어서 (코인으로 돌려주지는 않는다)
          // 서버 모드: 클리어 정산을 보내지 않은 채 벗어나면(나가기·뒤로가기) 나가기 정산으로 뽑은 개수를 남긴다
          if (sess && !sv.done) {
            sv.done = true
            pendingExit = exitSettle(sess, sv, cid, no)
          }
        },
        interceptsBack: () => !state.leaving && !game.resultOpen(),
        onBack: () => nav.push('pause'),
      }
    },
  })
  // 홈 화면 자리: 테스트 빌드에서는 마을(집 안에서 시작)이 첫 화면이다. nav 이름이 'home' 이라 부팅·오류 복구·팝업 판정이 그대로 동작한다
  nav.register('home', { kind: 'screen', create: villageHomeOn() ? villageScreen(ctx, { asHome: true }) : homeScreen(ctx) })
  nav.register('stagemap', { kind: 'screen', create: stageMapScreen(ctx) })
  nav.register('quests', { kind: 'screen', create: questsScreen(ctx) })
  nav.register('questDetail', { kind: 'popup', create: questDetailPopup(ctx) })
  nav.register('stageGoal', { kind: 'popup', create: stageGoalPopup(ctx) })
  nav.register('dex', { kind: 'screen', create: dexScreen(ctx) })
  nav.register('dexdetail', { kind: 'popup', create: dexDetailPopup(ctx) })
  nav.register('world', { kind: 'screen', create: worldScreen(ctx) })
  nav.register('spacemap', { kind: 'screen', create: spaceMapScreen(ctx) })
  nav.register('spacestages', { kind: 'screen', create: spaceStagesScreen(ctx) })
  nav.register('supporterisle', { kind: 'screen', create: supporterIsleScreen(ctx) })
  nav.register('trophy', { kind: 'popup', create: trophyPopup(ctx) })
  nav.register('sharecard', { kind: 'popup', create: shareCardPopup(ctx) })
  nav.register('village', { kind: 'screen', create: villageScreen(ctx) }) // 마을(데모): 홈의 마을 버튼은 테스트 빌드에서만 보인다
  nav.register('studio', { kind: 'screen', create: studioScreen(ctx) })
  nav.register('secretStageModal', { kind: 'popup', create: secretStageModal(ctx) })
  nav.register('shop', { kind: 'screen', create: shopScreen(ctx) })
  nav.register('clear', { kind: 'popup', create: countryClearPopup(ctx) })
  nav.register('spaceClear', { kind: 'popup', create: spaceClearPopup(ctx) })
  nav.register('start', { kind: 'popup', create: startPopup(ctx) })
  nav.register('settings', { kind: 'popup', create: settingsPopup(ctx) })
  nav.register('soon', { kind: 'popup', create: soonPopup(ctx) })
  nav.register('confirm', { kind: 'popup', create: confirmPopup(ctx) })
  nav.register('shopitem', { kind: 'popup', create: shopItemPopup(ctx) })
  nav.register('exit', { kind: 'popup', create: exitPopup(ctx) })
  nav.register('pause', { kind: 'popup', create: pausePopup(ctx) })
  nav.register('resetstage', { kind: 'popup', create: resetStagePopup(ctx) })
  nav.register('nocoin', { kind: 'popup', create: noCoinPopup(ctx) })
  nav.register('fxintro', { kind: 'popup', create: fxIntroPopup(ctx) })
  nav.register('purchases', { kind: 'popup', create: purchasesPopup(ctx) })
  nav.register('passpromo', { kind: 'popup', create: passPromoPopup(ctx) })
  nav.register('charpage', { kind: 'screen', create: charPageScreen(ctx) })
  nav.register('avatarmake', { kind: 'screen', create: avatarMakeScreen(ctx) })
  nav.register('makeoffer', { kind: 'popup', create: makeOfferPopup(ctx) })
  nav.register('attend', { kind: 'popup', create: attendancePopup(ctx) })
  nav.register('notice', { kind: 'popup', create: noticePopup(ctx) })
  nav.register('mailbox', { kind: 'popup', create: mailboxPopup(ctx) }) // 우편함(크리스마스 선물)
  // 무거운 화면(3D 장면 등)을 처음 여는 순간 멈춘 것처럼 보이지 않게 로딩 화면을 먼저 올린다(스테이지 입장과 같은 나라별 로딩 화면, 짧게)
  const HEAVY = { stagemap: ['스테이지 불러오는 중…', 'Loading stages…'], charpage: ['옷장 여는 중…', 'Opening wardrobe…'], shop: ['상점 여는 중…', 'Opening shop…'], dex: ['도감 여는 중…', 'Opening collection…'], studio: ['공방으로 가는 중…', 'Going to the workshop…'], world: ['세계 지도 여는 중…', 'Opening world map…'], spacemap: ['불러오는 중…', 'Loading…'], supporterisle: ['불러오는 중…', 'Loading…'] }
  const rawPush = nav.push
  nav.push = (name, params) => {
    const lab = HEAVY[name]
    if (!lab || document.querySelector('.sl.on')) return rawPush(name, params)
    setLoadingCountry(ctx.country) // 스테이지 입장 때와 같은 나라별 로딩 화면
    runWithStageLoading(getLang() === 'ko' ? lab[0] : lab[1], () => rawPush(name, params), (e) => { throw e }, { minMs: 380 })
  }

  // 버튼 탭 소리 (코인 넣기·내리기는 자기 소리가 있다)
  document.addEventListener(
    'pointerdown',
    (e) => {
      const b = e.target.closest && e.target.closest('button, .node, .dcard, .isl')
      if (!b || b.disabled || b.classList.contains('disabled') || b.id === 'drop' || b.id === 'insert') return
      sfx.tap()
    },
    true,
  )

  // 앱이 백그라운드로 가면 플레이 중인 판을 일시정지 팝업으로 멈춘다
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return
    const top = nav.top()
    if (top && top.name === 'play' && !game.resultOpen()) nav.push('pause')
  })

  return {
    checkBlocked,
    nav,
    afterAge: () => attendAfterAge(nav),
    start() {
      if (false && devParams.has('avatarmade')) { // 개발 전용: ?avatarmade=성별,피부(0~5),머리(0~3),머리색(hc_*) 로 만들기를 끝낸 저장을 만든다 (캡처용)
        const [b, sk, hr, hc, nm] = devParams.get('avatarmade').split(',')
        store.update((s) => { finishMake(s, { body: b === 'f' ? 'f' : 'm', skin: Number(sk) || 0, hair: Number(hr) || 0, hairColor: hc || undefined, name: nm || undefined }) })
      }
      if (false && devParams.has('own')) store.update((s) => { const a = s.avatar; if (!a.made) return; const ids = devParams.get('own') === 'all' ? CATALOG.filter((x) => x.enabled || devParams.get('avatarall') === '1').map((x) => x.id) : devParams.get('own') === 'starter' ? STARTER_IDS : devParams.get('own').split(','); for (const id of ids) if (!a.owned.includes(id)) a.owned.push(id); for (const id of (devParams.get('wear') || '').split(',')) if (id) equipItem(s, id) }) // 개발 전용: ?own=starter|all|id,id 보유 아이템 지급 + &wear=id,id 착용 (캡처용)
      if (false && devParams.has('avatarreset')) { // 개발 전용: ?avatarreset=1 기존 이용자(튜토리얼 끝, 만들기 미완료) / =new 신규(튜토리얼 전) 흐름 시험
        store.update((s) => { s.avatar = defaultAvatar(); s.tutorialDone = devParams.get('avatarreset') !== 'new'; if (devParams.get('avatarreset') === 'new') s.progress.korea.stars[0] = 0 })
      }
      noteBoot(store.get()) // 신규/기존 맞이 문구 구분: 이번 접속 시작 때의 상태
      nav.boot('home')
      if (false) {
        // 개발 전용 주소 옵션 (스크린샷·확인용, 릴리스 빌드에는 없음): ?go=map | settings | start&no=3 | play&no=1, ?coins=N, ?stars=3,2,1
        if (devParams.get('lang') === 'en' || devParams.get('lang') === 'ko') setLang(devParams.get('lang')) // 개발 전용: 캡처용 언어 지정
        if (devParams.has('country')) ctx.country = devParams.get('country')
        const go = devParams.get('go')
        const no = Math.max(1, Math.min(stageCount(ctx.country), Number(devParams.get('no')) || 1))
        if (devParams.has('coins')) store.update((s) => (s.coins = Number(devParams.get('coins')) || 0))
        if (devParams.has('weekly')) { // 개발 전용: ?weekly=w_drop:70,w_dolls:12&claimed=w_ads 로 주간 퀘스트 진행·수령 상태를 채운다 (캡처용)
          Wk.ensureWeek()
          store.update((s) => {
            for (const p of devParams.get('weekly').split(',')) { const [id, n] = p.split(':'); s.weekly.progress[id] = Number(n) || 0 }
            for (const id of (devParams.get('claimed') || '').split(',')) if (id) s.weekly.claimed[id] = true
          })
        }
        if (devParams.has('support')) store.update((s) => { const a = devParams.get('support').split(',').map((x) => Number(x) || 0); s.supporter = { sup: a[0] || 0, supN: a[0] ? Math.max(1, a[2] || 1) : 0, buy: a[1] || 0, buyN: a[1] ? 1 : 0, seeded: true, seen: devParams.get('seen') === '1', intro: devParams.get('intro') === '1' } }) // 후원자의 섬 확인용: ?support=후원합계,구매합계,후원횟수&seen=1
        if (devParams.has('attend')) { // 출석 달력 확인용: ?attend=이번 달 받은 일(예: 1-3,5,7-9)&day=오늘 일 번호(기본: 받은 날 중 마지막+1) / 오늘 받은 상태는 &claimed=1. 시계는 건드리지 않고 월 키는 기기 현지 월
          const now = new Date(Date.now())
          const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
          const days = []
          for (const part of devParams.get('attend').split(',')) { const [x, y] = part.split('-').map(Number); if (x) for (let k = x; k <= (y || x); k++) days.push(k) }
          const lastDay = Math.max(0, ...days)
          const ds = lastDay ? `${ym}-${String(lastDay).padStart(2, '0')}` : ''
          store.update((s) => (s.attendance = { ...s.attendance, month: ym, days, last: ds, lastBase: 40 }))
        }
        if (devParams.has('stars')) {
          const arr = devParams.get('stars').split(',').map((x) => Number(x) || 0)
          store.update((s) => (s.progress[ctx.country].stars = Array.from({ length: MAX_STAGES }, (_, i) => arr[i] || 0)))
        }
        if (devParams.has('nopromo')) store.update((s) => (s.passPromoHideDay = new Date().toLocaleDateString('sv-SE'))) // 개발 전용: 상점 프리미엄 패스 소개 팝업 숨김(캡처용)
        if (devParams.has('clawuse')) store.update((s) => (s.clawUse = Number(devParams.get('clawuse')))) // 개발 전용: ?clawuse=-1|0~4 쓸 집게 단계
        if (devParams.has('fingers')) store.update((s) => (s.clawFingers = devParams.get('fingers') === '3' ? 3 : 4))
        if (devParams.has('claw')) store.update((s) => (s.clawTier = Math.max(0, Math.min(4, Number(devParams.get("claw")) || 0)))) // 개발 전용: ?claw=0~4 집게 업그레이드 단계 지정(캡처용)
        if (go === 'map' || go === 'start' || go === 'play') nav.push('stagemap')
        if (go === 'start') nav.push('start', { no })
        if (go === 'play') nav.push('play', { no })
        if (go === 'settings') nav.push('settings')
        if (go === 'charpage') nav.push('charpage', { tab: Number(devParams.get('cptab')) || 0, slot: devParams.get('cpslot') || undefined }) // ?go=charpage&cptab=0|1|2(아이템|외형|집게)&cpslot=top
        if (go === 'shop' && devParams.has('tab')) nav.push('shop', { tab: Number(devParams.get('tab')) || 0, sub: Number(devParams.get('sub')) || 0 }) // ?go=shop&tab=2 (0 코인[무료 코인 포함]·1 커스텀·2 패키지)
        else if (go === 'quests' || go === 'dex' || go === 'world' || go === 'shop' || go === 'supporterisle') nav.push(go)
        if (go === 'detail') {
          nav.push('dex')
          nav.push('dexdetail', { id: devParams.get('id') || 'mongle' })
        }
        if (go === 'clear') {
          World.markCleared(ctx.country) // 연출 확인용: 보상·도장을 받은 적 없는 상태면 스테이지 길에서 여권 도장이 뜬다
          nav.push('stagemap')
        }
      }
    },
  }
}

installErrorGuards({ t, isBooted: () => loadDone || loadFailed, onBootFatal: failLoad })
Promise.race([main(), new Promise((_, rej) => setTimeout(() => !loadDone && rej(new Error('timeout')), MAX_LOAD_MS))]).catch((e) => {
  console.error(e)
  failLoad()
})
