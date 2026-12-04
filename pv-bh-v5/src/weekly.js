// 주간 퀘스트: 월요일 00시(기기 현지, 게임 시각 gameDay 기준)에 새로 시작. 일일 퀘스트(quests.js)와 같은 시계 방어 규칙.
// 진행은 게임 이벤트(onEvent)로 올라가고, 보상은 [받기]로 직접 수령(코인만). 로컬 모드 전용(서버 모드는 서버가 정산하므로 꺼 둠).
// 이 파일은 storage·clock·config 만 불러온다 (attendance.js·ads.js·quests.js 가 이 파일을 불러도 순환이 안 생기게).
import * as store from './storage.js?v=39'
import { gameDay, gameNow, holdReason } from './clock.js?v=39'
import { SERVER_ON } from './server/config.js?v=39'

// 정의 { id, kind, target, reward }. 보상 합 180 < 일일 7일치(하루 3개 30 + 보너스 10 = 40 → 280). 근거: docs 보고서·COIN_POLICY
export const WEEKLY_DEFS = [
  { id: 'w_attend', kind: 'attend', target: 5, reward: 40 }, // 이번 주 출석 5일 (출석 수령 기준)
  { id: 'w_dolls', kind: 'dolls', target: 30, reward: 30 }, // 인형 30개
  { id: 'w_clear', kind: 'clear', target: 10, reward: 30 }, // 스테이지 10번 클리어
  { id: 'w_drop', kind: 'drop', target: 70, reward: 30 }, // 집게 70번 (하루 평균 10)
  { id: 'w_ads', kind: 'ads', target: 5, reward: 20 }, // 보상형 광고 5회 (하루 상한 10회 안, 상한은 안 바꿈)
  { id: 'w_kinds', kind: 'kinds', target: 7, reward: 30 }, // 서로 다른 인형 7종 (2026-12-04 v39: 도감이 캐릭터 7 + 물풍선 5 = 12종이 됐지만 목표는 그대로 둔다 — 주간 완주 부담을 늘리지 않는다)
]
export const WEEKLY_TOTAL = WEEKLY_DEFS.reduce((a, d) => a + d.reward, 0)

const DAY = 86400000
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
// 'YYYY-MM-DD' 가 속한 주의 월요일 날짜 (문자열 연산이라 시간대와 무관)
export function weekStart(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const ms = Date.UTC(y, m - 1, d)
  const dow = (new Date(ms).getUTCDay() + 6) % 7 // 월 0 ~ 일 6
  return iso(ms - dow * DAY)
}

// 주가 지났으면 새로 시작. 시계를 과거로 되돌리면(이번 주 <= 저장 주) 아무것도 안 한다. 시간 보상 보류(gameDay null) 중에는 주를 넘기지 않는다
export function ensureWeek(day = gameDay()) {
  if (day === null || day === undefined) return false
  const wk = weekStart(day)
  const w = store.get().weekly
  if (w.week && wk <= w.week) return false
  store.update((s) => {
    s.weekly = { week: wk, progress: {}, claimed: {}, kinds: [], days: [] }
  })
  return true
}

// type: 'attend'({day}) · 'drop' · 'acquire'({id}) · 'clear' · 'ad'
export function onEvent(type, p = {}) {
  if (SERVER_ON) return
  ensureWeek()
  store.update((s) => {
    const w = s.weekly
    if (!w.week) return // 아직 한 번도 주를 시작하지 못함(보류 중): 세지 않는다
    const bump = (id, def, by = 1) => {
      if (w.claimed[id]) return
      w.progress[id] = Math.min(def.target, (w.progress[id] || 0) + by)
    }
    for (const def of WEEKLY_DEFS) {
      if (type === 'drop' && def.kind === 'drop') bump(def.id, def)
      else if (type === 'clear' && def.kind === 'clear') bump(def.id, def)
      else if (type === 'ad' && def.kind === 'ads') bump(def.id, def)
      else if (type === 'acquire' && def.kind === 'dolls') bump(def.id, def)
      else if (type === 'acquire' && def.kind === 'kinds') {
        if (!w.kinds.includes(p.id)) {
          w.kinds.push(p.id)
          w.progress[def.id] = Math.min(def.target, w.kinds.length)
        }
      } else if (type === 'attend' && def.kind === 'attend' && p.day && !w.days.includes(p.day) && weekStart(p.day) === w.week) {
        w.days.push(p.day)
        w.progress[def.id] = Math.min(def.target, w.days.length)
      }
    }
  })
}

export function weeklyList() {
  ensureWeek()
  const w = store.get().weekly
  return WEEKLY_DEFS.map((d) => {
    const progress = Math.min(d.target, w.progress[d.id] || 0)
    const claimed = w.claimed[d.id] === true
    return { id: d.id, kind: d.kind, target: d.target, reward: d.reward, progress, claimed, ready: progress >= d.target && !claimed }
  })
}

export function claimWeekly(id) {
  ensureWeek()
  const row = weeklyList().find((r) => r.id === id)
  if (!row || !row.ready) return 0
  store.update((s) => {
    s.weekly.claimed[id] = true
    s.coins += row.reward
  })
  store.save() // 코인 지급과 수령 기록을 바로 저장 (중복 수령 방지)
  return row.reward
}

export const hasClaimableWeekly = () => !SERVER_ON && weeklyList().some((r) => r.ready)

// 다음 월요일 00시(기기 현지)까지 남은 분 (표시용)
export function minutesToWeekReset(nowMs = gameNow() ?? Date.now()) {
  const n = new Date(nowMs)
  const dow = (n.getDay() + 6) % 7
  const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + (7 - dow))
  return Math.max(0, Math.ceil((next - n) / 60000))
}
export { holdReason }
