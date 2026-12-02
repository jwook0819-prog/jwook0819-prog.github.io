// 일일 출석: 실제 한 달 달력(기기 현지 날짜 기준, 1일~말일). 매달 1일에 새 달로 초기화(이전 달 기록은 비움).
// 결석해도 달력은 이어지고 빠진 날은 '결석' 칸으로 남는다. 하루 1회 수령, 기본 보상은 그 주(1~7·8~14·15~21·22~28·29~31일) 안의 위치로 40·40·50·50·60·60.
// 주간 보상: 7일 블록(1~7·8~14·15~21·22~28일)을 모두 출석하면 블록의 7번째 날(7·14·21·28일)에 150코인(결석이 있으면 60만 받고 150은 '놓침'). 29~31일은 주간 보상 없음.
// 월 보상: 한 달 결석 0일로 말일에 출석하면 말일에 300코인을 더 받는다. 주간·월 보상 지급 여부는 받은 날 번호(days)로 계산한다.
// 시계를 과거로 되돌려도 중복 수령이 안 되게, 저장된 마지막 수령 날짜보다 '이후' 날짜일 때만 받을 수 있다 (ads.js 와 같은 방식, ISO 문자열 비교).
// 정책 수치 근거는 docs/COIN_POLICY.md. 서버 모드(SERVER_ON)에서는 서버가 잔액을 정하므로 로컬 출석은 꺼 둔다.
import * as store from './storage.js?v=26'
import { SERVER_ON } from './server/config.js?v=26'
import { hasAttendancePlus, onAttendancePlusOn, ownership } from './iap.js?v=26'
import { nudgeHidden } from './shopRules.js?v=26'
import { gameDay, holdReason } from './clock.js?v=26'
import { onEvent as weeklyEvent } from './weekly.js?v=26'

export const ATTEND_REWARDS = [100, 100, 100, 100, 100, 100] // 2026-11-16 사용자 지시: 출석 하루 보상 100코인으로 인상(기존 40/40/50/50/60/60 단계식 폐지)
export const ATTEND_WEEK_BONUS = 200 // 7일 개근 보상(2026-11-16: 150→200)
export const ATTEND_MONTH_BONUS = 300 // 한 달 개근 시 말일에 더해 지급
export const ATTEND_PLUS_MULT = 2 // 출석 플러스(프리미엄 패스·업그레이드 상품) 보유 시 배수. 근거 docs/COIN_POLICY.md 6장
const mult = () => (hasAttendancePlus() ? ATTEND_PLUS_MULT : 1)

// 출석의 '오늘' = 게임 시각의 기기 현지 날짜 (정상이면 기기 날짜 그대로). null = 시간 보상 보류(인터넷 연결·기기 시간 확인 필요)
export const todayStr = () => gameDay()
export const attendHold = () => holdReason() // null | 'net' | 'clock'

const monthOf = (ds) => ds.slice(0, 7)
const dayOf = (ds) => Number(ds.slice(8, 10))
export const daysInMonth = (monthKey) => new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0).getDate()
export const isWeekEnd = (d) => d % 7 === 0 && d <= 28 // 7·14·21·28일

// 이번 달에 받은 날 집합: 저장된 월이 같을 때의 days + (옛 저장 이관) 마지막 수령일이 이번 달이면 그 날
function effDays(a, monthKey) {
  const set = new Set(a.month === monthKey ? a.days : [])
  if (a.last !== '' && monthOf(a.last) === monthKey) set.add(dayOf(a.last))
  return set
}

// d일에 받는 코인(배수 전). set = d일 전에 이미 받은 날들
export function dayReward(d, set, dim) {
  let base
  let weekly = false
  if (d <= 28) {
    const pos = (d - 1) % 7
    if (pos < 6) base = ATTEND_REWARDS[pos]
    else if ([1, 2, 3, 4, 5, 6].every((k) => set.has(d - k))) {
      weekly = true
      base = ATTEND_WEEK_BONUS
    } else base = ATTEND_REWARDS[5] // 블록 중 결석이 있으면 60만
  } else base = ATTEND_REWARDS[d - 29] // 29·30·31일: 마지막 짧은 주 40·40·50
  let month = false
  if (d === dim) {
    month = true
    for (let k = 1; k < dim; k++) if (!set.has(k)) month = false
  }
  return { base, weekly, month, coins: base + (month ? ATTEND_MONTH_BONUS : 0) }
}

export function canClaimAttendance() {
  if (SERVER_ON) return false
  const today = todayStr()
  if (today === null) return false
  const last = store.get().attendance.last
  return !last || today > last
}

// 화면용 상태. cells[i] = { d, state: 'got'|'today'|'missed'|'future', kind: null|'week'|'month', gift: null|'got'|'wait'|'missed', amount }
// count = 이번 달 출석 일수, missed = 놓친 날 수, perfect = 지금까지 개근 중
export function attendanceView() {
  const a = store.get().attendance
  const can = canClaimAttendance()
  const hold = attendHold()
  const today = todayStr()
  const key = today !== null ? monthOf(today) : a.month || (a.last ? monthOf(a.last) : monthOf(new Date().toISOString()))
  const dim = daysInMonth(key)
  const set = effDays(a, key)
  // 오늘 날짜(일): 보류 중이면 마지막 수령일(그 달일 때) 또는 0
  const todayDay = today !== null ? dayOf(today) : a.last !== '' && monthOf(a.last) === key ? dayOf(a.last) : 0
  const claimedToday = !can && a.last !== '' && !hold
  let missed = 0
  for (let k = 1; k < todayDay; k++) if (!set.has(k)) missed++
  const perfect = missed === 0
  const m = mult()
  const cells = []
  for (let d = 1; d <= dim; d++) {
    const got = set.has(d)
    const state = got ? 'got' : d === todayDay && can ? 'today' : d < todayDay ? 'missed' : 'future'
    let kind = null
    let gift = null
    let amount = (d <= 28 ? ATTEND_REWARDS[(d - 1) % 7 < 6 ? (d - 1) % 7 : 5] : ATTEND_REWARDS[d - 29]) * m
    if (isWeekEnd(d)) {
      kind = 'week'
      const prior = [1, 2, 3, 4, 5, 6].every((k) => set.has(d - k))
      const lost = [1, 2, 3, 4, 5, 6, 0].some((k) => !set.has(d - k) && d - k < todayDay)
      gift = got ? (prior ? 'got' : 'missed') : lost ? 'missed' : 'wait'
      amount = (gift === 'missed' ? ATTEND_REWARDS[5] : ATTEND_WEEK_BONUS) * m
    }
    if (d === dim) {
      kind = 'month'
      const all = Array.from({ length: dim }, (_, i) => i + 1).every((k) => k === d || set.has(k))
      const lost = !all || missed > 0
      gift = got ? (all ? 'got' : 'missed') : lost ? 'missed' : 'wait'
    }
    cells.push({ d, state, kind, gift, amount })
  }
  const last = cells[dim - 1]
  const reward = can && today !== null ? dayReward(todayDay, set, dim).coins * m : 0
  return { can, claimedToday, hold, key, year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)), dim, todayDay, cells, count: set.size, missed, perfect, monthGift: last.gift, weekBonus: ATTEND_WEEK_BONUS * m, monthBonus: ATTEND_MONTH_BONUS * m, reward, total: a.total, plus: hasAttendancePlus() }
}

// 오늘 출석 보상 받기. 받을 수 없으면 null, 받았으면 { day(일), coins, weekly(주간 150 포함), month(월 개근 300 포함) }
export function claimAttendance() {
  const today = todayStr()
  if (today === null || !canClaimAttendance()) return null
  const key = monthOf(today)
  const d = dayOf(today)
  const a0 = store.get().attendance
  const set = effDays(a0, key)
  const r = dayReward(d, set, daysInMonth(key))
  const coins = r.coins * mult()
  store.update((s) => {
    s.coins += coins
    s.attendance.month = key // 달이 바뀌었으면 위 effDays 가 이전 달 기록을 버린 상태로 시작
    s.attendance.days = [...new Set([...set, d])].sort((x, y) => x - y)
    s.attendance.last = today
    s.attendance.lastBase = r.coins
    s.attendance.plusDay = hasAttendancePlus() ? today : s.attendance.plusDay // 오늘 몫은 이미 플러스로 지급 → 차액 지급 대상 아님
    s.attendance.total++
  })
  store.save() // 코인 지급과 수령 기록을 바로 저장 (앱이 곧 꺼져도 중복 수령 방지)
  weeklyEvent('attend', { day: today }) // 주간 퀘스트 '이번 주 출석'
  return { day: d, coins, weekly: r.weekly, month: r.month }
}


// ---- 출석 플러스 ----
// 오늘 이미 (플러스 없이) 출석을 받은 뒤 플러스를 구매·복원하면 오늘 몫의 차액(기본 보상 × (배수-1))을 즉시 한 번만 지급한다.
// 중복 방지: attendance.plusDay(차액 또는 플러스 보상을 지급한 날짜)가 오늘이면 건너뜀. 오늘 아직 출석 전이면 지급 없음(받을 때 2배로 나감).
let topUpNote = 0 // 방금 지급한 차액(상점 토스트가 한 번 읽고 비움)
export function topUpAttendancePlus() {
  if (SERVER_ON || !hasAttendancePlus()) return 0
  const a = store.get().attendance
  const today = todayStr()
  if (today === null || a.last !== today || a.plusDay === today) return 0
  const extra = a.lastBase * (ATTEND_PLUS_MULT - 1) // 오늘 받은 몫(배수 전 저장값)의 차액. 옛 저장은 0
  store.update((s) => {
    s.coins += extra
    s.attendance.plusDay = today
  })
  store.save()
  topUpNote = extra
  return extra
}
export const takeTopUpNote = () => {
  const n = topUpNote
  topUpNote = 0
  return n
}
onAttendancePlusOn(topUpAttendancePlus) // iap.js 가 플러스가 켜지는 순간 호출

// 출석 팝업 하단 추천 배너: 광고 제거만 가진 사람에게 보이고, ✕(또는 보러 가기)로 닫으면 7일 동안 숨긴다. 구매하면(ownership 이 'ads' 가 아니게 되어) 더 안 뜬다.
// 저장은 기존 attendance.nudgeDay 를 '닫은 날짜'로 쓴다(저장 버전 그대로. 옛 저장의 '마지막으로 보여 준 날'은 최대 7일 숨김으로 이어질 뿐 해가 없다).
export function shouldNudgePlus() {
  const today = todayStr()
  return !SERVER_ON && today !== null && ownership() === 'ads' && !nudgeHidden(store.get().attendance.nudgeDay, today)
}
export function markNudgeDismissed() {
  const today = todayStr()
  if (today === null) return // 시간 보상 보류 중에는 기록하지 않는다
  store.update((s) => {
    s.attendance.nudgeDay = today
  })
  store.save()
}