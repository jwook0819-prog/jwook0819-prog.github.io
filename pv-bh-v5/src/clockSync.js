// 시계 확인 연결부: 공지 파일 응답의 서버 시각(Date)을 clock.js 에 넘기고, 미래 기록 복구(R4)·원격 끄기(R6)를 처리한다.
// 새 네트워크 요청은 없다(공지 파일 요청을 나눠 씀, noticeFetch.js). 실패는 모두 조용히 무시.
import * as store from './storage.js?v=32'
import * as clock from './clock.js?v=32'
import { fetchNoticeRaw, onNoticeRaw } from './noticeFetch.js?v=32'
import { recoverFutureRecords } from './clockRecover.js?v=32'

const MIN_GAP_MS = 10 * 1000 // 재확인 요청 사이 최소 간격
const RETRY_NO_SESSION_MS = 5 * 60 * 1000 // 신뢰 시각이 없는 동안 재시도 간격

// 서버 시각 T 를 새로 받은 직후: 5일 넘게 미래로 저장된 기록을 오늘 기준으로 되돌린다 (코인·진행·구매는 그대로)
export function recoverNow(T) {
  try {
    if (clock.clockSnapshot().off) return []
    const s = store.get()
    const ads = store.loadValue('ads', null)
    const rec = {
      lastRefill: s.lastRefill,
      attendance: { last: s.attendance.last, plusDay: s.attendance.plusDay, nudgeDay: s.attendance.nudgeDay },
      questsDate: s.quests.date,
      adsDate: ads && typeof ads === 'object' ? ads.date : '',
    }
    const changed = recoverFutureRecords(rec, T)
    if (!changed.length) return changed
    store.update((x) => {
      x.lastRefill = rec.lastRefill
      x.attendance.last = rec.attendance.last
      x.attendance.plusDay = rec.attendance.plusDay
      x.attendance.nudgeDay = rec.attendance.nudgeDay
      x.quests.date = rec.questsDate
    })
    if (changed.includes('ads.date')) store.saveValue('ads', { ...ads, date: '' })
    store.save()
    return changed
  } catch {
    return []
  }
}

// 응답 하나를 시계에 반영
export function feedClock(raw) {
  try {
    if (raw.data && typeof raw.data === 'object') clock.setOff(raw.data.clock && raw.data.clock.guard === false)
    if (Number.isFinite(raw.dateMs)) clock.submitServerTime(raw.dateMs, raw.devAt, raw.perfAt)
    else if (Number.isFinite(raw.lowerMs)) clock.submitLowerBound(raw.lowerMs, 'exp')
  } catch { /* 무시 */ }
}

// 확인 시도가 끝나 시간 보상이 가능해졌을 때(보류가 풀린 순간 포함) 알린다. 홈이 출석 자동 팝업 판단을 한 번 더 하는 데 쓴다
const doneListeners = new Set()
export function onSyncDone(fn) {
  doneListeners.add(fn)
  return () => doneListeners.delete(fn)
}
function emitDone() {
  if (clock.gameNow() === null) return // 아직 보류
  for (const fn of [...doneListeners]) {
    try { fn() } catch { /* 무시 */ }
  }
}

let inflight = false
let lastTry = 0
export function syncClock(force = false) {
  if (inflight) return
  const t = Date.now()
  if (!force && t - lastTry < MIN_GAP_MS) return
  inflight = true
  lastTry = t
  fetchNoticeRaw({ reuse: false })
    .catch(() => null)
    .finally(() => {
      inflight = false
      clock.endSync()
      emitDone()
    })
}

// 1초 타이머에서 부른다: 재확인 요청이 있거나 신뢰 시각이 오래 없으면 확인
export function pollClockSync() {
  if (clock.takeSyncRequest()) {
    if (Date.now() - lastTry < MIN_GAP_MS) clock.requestResync() // 너무 이르면 다음에
    else syncClock(true)
    return
  }
  if (!clock.clockSnapshot().hasSession && Date.now() - lastTry > RETRY_NO_SESSION_MS) syncClock(true)
}

export function initClockSync() {
  onNoticeRaw(feedClock)
  clock.onSession(recoverNow)
  syncClock(true)
  let hiddenDev = 0
  let hiddenPerf = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenDev = Date.now()
      hiddenPerf = performance.now()
      return
    }
    if (!hiddenDev) return
    const away = Math.max(Date.now() - hiddenDev, performance.now() - hiddenPerf)
    hiddenDev = 0
    if (away >= clock.RESUME_HIDDEN_MS) clock.requestResync() // 오래 숨었다 돌아옴: 절전 오차 제거를 위해 재확인
  })
}
