// 연령 판정 저장·조회 (설계: docs/경영/연령확인_화면설계_v3.md, docs/경영/개발_AdMob아동설정.md)
//  - 저장: localStorage 'omg_age_v1' = {"ver":1,"group":"adult|child|unknown","at":ms}. 생년월 원본·언어·기준 나이는 저장하지 않는다.
//  - adult = 만 14세 이상, child = 미만, unknown = 응답 안 함·저장 실패·시계 이상 (child 와 같은 아동 처리).
//  - 광고 SDK 초기화는 ageReady() 가 풀린 뒤에만 한다 (ads.js initAds).
//  - '맞춤형 광고' 토글은 adult 전용. 'omg_personalized_v1' = 'off' 일 때만 끔 (기본 켜짐).
export const AGE_KEY = 'omg_age_v1'
export const PERS_KEY = 'omg_personalized_v1'
export const AGE_THRESHOLD = 14 // 화면 문구에는 쓰지 않는다 (판정 전용 변수)
// 기기 시계가 이 범위 밖이면 화면 없이 이번 실행만 unknown (저장 안 함). 릴리스마다 MAX 를 올릴 것
const CLOCK_MIN_YEAR = 2026
const CLOCK_MAX_YEAR = 2035

const GROUPS = ['adult', 'child', 'unknown']
let group = null
let resolveReady
const ready = new Promise((r) => (resolveReady = r))

function readStored() {
  try {
    const o = JSON.parse(localStorage.getItem(AGE_KEY))
    if (o && o.ver === 1 && GROUPS.includes(o.group)) return o.group
  } catch {
    // 없거나 깨짐 → 다시 묻는다
  }
  return null
}

// 판정: 만 나이 = 올해 - 출생연도 - (이번 달 ≤ 출생월 ? 1 : 0). 일을 모르므로 같은 달은 아직 안 지난 것으로 본다(보수적)
export function judge(y, m, now = new Date(), threshold = AGE_THRESHOLD) {
  const age = now.getFullYear() - y - (now.getMonth() + 1 <= m ? 1 : 0)
  return age >= threshold ? 'adult' : 'child'
}
// 미래 달·범위 밖 금지 (이번 달은 허용)
export function validYM(y, m, now = new Date()) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) return false
  const cy = now.getFullYear()
  if (y > cy || y < cy - 100) return false
  return y < cy || m <= now.getMonth() + 1
}

const stored0 = readStored()
if (stored0) {
  group = stored0
  resolveReady(group)
}

export const getAgeGroup = () => group // 아직 모르면 null
export const ageReady = () => ready // 판정이 끝나면 group 으로 풀림
export const isAdult = () => group === 'adult'

// 판정 확정. persist=false 면 이번 실행 메모리에만 (시계 이상). 저장에 실패하면 false 를 돌려주되 판정은 메모리로 쓴다
export function setAgeGroup(g, persist = true) {
  if (group) return true
  if (!GROUPS.includes(g)) g = 'unknown'
  let saved = true
  if (persist) {
    try {
      localStorage.setItem(AGE_KEY, JSON.stringify({ ver: 1, group: g, at: Date.now() }))
    } catch {
      saved = false
    }
  }
  group = g
  resolveReady(g)
  return saved
}

// 화면이 필요한지: 저장된 판정이 없을 때만. 시계 이상이면 화면 없이 이번 실행만 unknown 으로 확정하고 false
export function needsGate() {
  if (group) return false
  const yr = new Date().getFullYear()
  if (!(yr >= CLOCK_MIN_YEAR && yr <= CLOCK_MAX_YEAR)) {
    console.info('[연령] 시계 이상 → unknown(이번 실행만)')
    setAgeGroup('unknown', false)
    return false
  }
  return true
}

// ---- 맞춤형 광고 토글 (adult 전용) ----
export function personalizedOn() {
  try {
    return localStorage.getItem(PERS_KEY) !== 'off'
  } catch {
    return true
  }
}
export function setPersonalized(on) {
  try {
    localStorage.setItem(PERS_KEY, on ? 'on' : 'off')
  } catch {
    // 무시
  }
}
// 광고 요청에 npa 를 붙일지: adult 가 아니거나(아동·미확인) 토글이 꺼져 있으면 true
export const npaNow = () => group !== 'adult' || !personalizedOn()
