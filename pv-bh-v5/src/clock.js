// 지급 계산용 '게임 시각'. 시간 충전·출석·일일 퀘스트·광고 일일 횟수는 기기 시계(Date.now) 대신 gameNow()/gameDay() 를 쓴다.
// 서버가 없어 완벽한 방어는 불가능하다: 믿을 수 있는 시각(공지 파일 응답의 Date 헤더)을 받으면 그것을 기준으로 삼고,
// 못 받으면 '마지막으로 확인한 시각(floor)+72시간'까지만 기기 시계를 믿는다. 처벌 없이 보류만 하고 이유를 알린다.
// 정상 시계·온라인 사용자는 항상 기기 시각을 그대로 받는다(지금과 같은 동작). 설계 근거: C:/claude-work/_clock/research_clock.md 9-1장
//
// 이 파일은 시각·단조 시계·저장소를 주입받는다(createClock) → node 시험 가능. 앱은 맨 아래 기본 인스턴스를 쓴다.

// ---- 조정 상수 (여기만 고치면 된다) ----
export const SKEW_OK = 30 * 60 * 1000 // 이 안의 어긋남은 기기 시각을 그대로 쓴다
export const OFFLINE_WINDOW = 72 * 3600 * 1000 // 신뢰 시각 없이 기기 시각을 믿는 한도(마지막 확인 시각 기준)
export const RECOVER_AHEAD = 5 * 24 * 3600 * 1000 // 이보다 먼 미래로 저장된 값만 복구
export const DRIFT_MAX = 60 * 1000 // 세션 신뢰 시각 유지 조건: 기기 시계 증가와 단조 시계 증가의 차이
export const RESUME_HIDDEN_MS = 10 * 60 * 1000 // 이만큼 숨었다 돌아오면 재확인
export const MIN_VALID = Date.UTC(2026, 0, 1) // 이보다 과거인 서버 시각은 거부
export const REJECT_BEHIND_FLOOR = 60 * 1000 // floor 보다 이만큼 넘게 과거인 서버 시각은 거부
export const LOWER_BOUND_MAX_AHEAD = 400 * 24 * 3600 * 1000 // 기기 시각보다 이만큼 넘게 미래인 하한 값은 무시(서버 이상 대비)
export const SAVE_EVERY = 60 * 1000 // floor 저장 간격
export const KEY = 'omg_clock_v1' // 게임 저장(omg_save)·앱 안 데이터 초기화와 무관한 별도 키

const pad = (n) => String(n).padStart(2, '0')
// 기기 현지 날짜 'YYYY-MM-DD' (지금 출석·퀘스트의 하루 경계와 같다)
export function localDay(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function createClock(env = {}) {
  const now = env.now || (() => Date.now())
  const perf = env.perf || (() => (typeof performance !== 'undefined' ? performance.now() : 0))
  const storage = () => env.storage || (typeof localStorage !== 'undefined' ? localStorage : null)

  let savedFloor = 0
  let st = load()
  let session = null // { T0, dev0, perf0 }
  // 확인 중(pending): 확인된 시각(floor)이 이미 있는 채로 앱을 켰거나 세션이 깨진 뒤, 첫 확인 시도가 끝날 때까지.
  // 이 동안은 SKEW_OK 만 허용(기기 시계가 floor+30분보다 앞서면 보류). 시도가 끝나면(성공: 서버 시각 규칙, 실패·타임아웃: 72시간 규칙) 풀린다.
  // floor 가 없는 첫 설치는 firstDev 기준 72시간 규칙 그대로
  let pending = st.floor > 0
  let wantSync = false
  let onSession = null

  function load() {
    const d = now()
    let v = {}
    try {
      v = JSON.parse(storage()?.getItem(KEY) || '{}') || {}
    } catch {
      v = {}
    }
    const num = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
    const o = { floor: num(v.floor), firstDev: num(v.firstDev), rcMax: num(v.rcMax), lastSync: num(v.lastSync), off: v.off === true }
    if (!o.firstDev) {
      o.firstDev = d
      persist(o)
    }
    return o
  }
  function persist(o = st) {
    try {
      storage()?.setItem(KEY, JSON.stringify(o))
    } catch { /* 저장 실패는 무시 */ }
    savedFloor = o.floor
  }
  function raiseFloor(ms, force = false) {
    if (ms > st.floor) st.floor = Math.floor(ms)
    if (force || st.floor - savedFloor >= SAVE_EVERY) persist()
  }

  // 유효한 세션이면 지금의 신뢰 시각 추정(ms), 아니면 null (깨졌으면 세션을 버리고 재확인을 요청)
  function sessionEst(dev) {
    if (!session) return null
    const dPerf = perf() - session.perf0
    const dDev = dev - session.dev0
    const est = session.T0 + dPerf
    if (Math.abs(dDev - dPerf) > DRIFT_MAX) {
      raiseFloor(est, true) // 단조 시계로 센 값은 실제보다 클 수 없는 하한이다
      session = null
      pending = true
      wantSync = true
      return null
    }
    raiseFloor(est)
    return est
  }

  // null = 지금은 시간 보상 보류
  function gameNow() {
    const dev = now()
    if (st.off) return dev
    const est = sessionEst(dev)
    if (est !== null) return Math.abs(dev - est) <= SKEW_OK ? dev : Math.round(est)
    const base = st.floor || st.firstDev
    if (dev < base - SKEW_OK) return null // 기기 시계가 확인된 시각보다 뒤
    if (dev > base + (pending ? SKEW_OK : OFFLINE_WINDOW)) return null // 확인 없이 너무 앞 (재확인 중에는 더 엄격)
    return dev
  }

  const gameDay = () => {
    const n = gameNow()
    return n === null ? null : localDay(n)
  }

  // 보류 이유: null(보류 아님·잠깐 확인 중) | 'net'(인터넷 연결 필요) | 'clock'(기기 시간 확인 필요)
  function holdReason() {
    if (gameNow() !== null) return null
    const dev = now()
    const base = st.floor || st.firstDev
    if (dev < base - SKEW_OK) return 'clock'
    return pending ? null : 'net'
  }

  // 믿을 수 있는 서버 시각을 받았다 (devAt/perfAt = 응답을 받은 순간의 기기 시계·단조 시계). 받아들였으면 true
  function submitServerTime(dateMs, devAt = now(), perfAt = perf()) {
    if (!Number.isFinite(dateMs) || dateMs < MIN_VALID) return false
    if (dateMs < st.floor - REJECT_BEHIND_FLOOR) return false
    session = { T0: dateMs, dev0: devAt, perf0: perfAt }
    pending = false
    wantSync = false
    st.lastSync = dateMs
    raiseFloor(dateMs, true)
    if (onSession) onSession(dateMs)
    return true
  }

  // 하한으로만 쓰는 시각(RevenueCat requestDate, 캐시된 공지 파일의 Expires). 실제 시각은 이보다 늦다
  function submitLowerBound(ms, kind = 'rc') {
    if (!Number.isFinite(ms) || ms < MIN_VALID) return false
    if (ms > now() + LOWER_BOUND_MAX_AHEAD) return false
    if (kind === 'rc' && ms > st.rcMax) st.rcMax = ms
    raiseFloor(ms, ms > st.floor)
    return true
  }

  return {
    gameNow,
    gameDay,
    holdReason,
    submitServerTime,
    submitLowerBound,
    // 재확인 요청이 있었는지 (한 번 읽으면 꺼진다)
    takeSyncRequest() {
      const w = wantSync
      wantSync = false
      return w
    },
    // 확인 시도가 끝났다(성공이든 실패든): 재확인 중 상태를 푼다
    endSync() {
      pending = false
    },
    setOff(v) {
      v = v === true
      if (st.off !== v) {
        st.off = v
        persist()
      }
    },
    onSession(fn) {
      onSession = fn
    },
    // 앱이 오래 숨었다 돌아옴: 세션을 믿지 않고 재확인
    requestResync() {
      wantSync = true
    },
    snapshot: () => ({ ...st, hasSession: !!session, pending }),
  }
}

// ---- 앱 기본 인스턴스 ----
const clock = createClock()
export const gameNow = clock.gameNow
export const gameDay = clock.gameDay
export const holdReason = clock.holdReason
export const submitServerTime = clock.submitServerTime
export const submitLowerBound = clock.submitLowerBound
export const takeSyncRequest = clock.takeSyncRequest
export const endSync = clock.endSync
export const setOff = clock.setOff
export const onSession = clock.onSession
export const requestResync = clock.requestResync
export const clockSnapshot = clock.snapshot
