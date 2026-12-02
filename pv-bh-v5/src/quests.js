// 퀘스트: 일일 3개(슬롯1 고정 + 슬롯2·3 요일 고정 표) + 3개 완료 보너스, 업적(누적 단계형). docs/APP_FLOW.md 3절. 무작위 없음.
// 진행은 게임 이벤트(onEvent)로 화면을 안 열어도 올라간다. 보상은 [받기]로 직접 수령(코인만).
import * as store from './storage.js?v=21'
import { gameNow } from './clock.js?v=21'
import { PRODUCT_TYPES } from './products.js?v=21'
import { stageCount } from './stage.js?v=21'
import { ownedKinds, COUNTRY_ITEMS } from './collection.js?v=21'
import { clearedCount, COUNTRIES } from './world.js?v=21'
import { spaceTotalStars, spaceClearedStageCount } from './stages/space.js?v=21'

import { DAILY_DEFS, DAILY_BONUS, DAILY_BY_WEEKDAY, ACHIEVEMENT_RAW } from './questdata.js?v=21'
import { SERVER_ON } from './server/config.js?v=21'
import * as sync from './server/sync.js?v=21'
import * as W from './weekly.js?v=21'

// 일일·업적 정의 값은 questdata.js (서버와 공유하는 순수 파일). 여기서는 다시 내보낸다
export { DAILY_DEFS, DAILY_BONUS, DAILY_BY_WEEKDAY }

// 열려 있는(available) 나라 안에서 도달 가능한 단계만 켠다 (인형 수는 반복 플레이로 무한)
const OPEN = COUNTRIES.filter((c) => c.available)
function reachable(key, target) {
  if (key === 'dolls' || key === 'drops') return true
  if (key === 'stages') return target <= OPEN.reduce((a, c) => a + stageCount(c.id), 0)
  if (key === 'dex') return target <= OPEN.reduce((a, c) => a + COUNTRY_ITEMS[c.id].length, 0)
  if (key === 'stars') return target <= OPEN.reduce((a, c) => a + c.stars, 0)
  if (key === 'countries') return target <= OPEN.length
  return false
}

// ---- 업적 정의: tiers = {목표, 보상, enabled(한국에서 달성 가능?)}. 달성 불가 단계는 화면에 안 보인다 ----
export const ACHIEVEMENTS = ACHIEVEMENT_RAW.map((a) => ({
  ...a,
  tiers: a.tiers.map((x) => ({ ...x, enabled: reachable(a.key, x.target) })),
}))

export function achievementValue(key) {
  const s = store.get()
  if (key === 'dolls') return s.stats.dolls
  if (key === 'drops') return s.stats.drops
  if (key === 'stages') return COUNTRIES.reduce((a, c) => a + s.progress[c.id].stars.filter((x) => x > 0).length, 0) + spaceClearedStageCount()
  if (key === 'dex') return ownedKinds()
  if (key === 'stars') return COUNTRIES.reduce((a, c) => a + s.progress[c.id].stars.reduce((x, y) => x + y, 0), 0) + spaceTotalStars()
  if (key === 'countries') return clearedCount()
  return 0
}

// ---- 날짜 ----
// 서버 모드의 하루 기준은 서버와 같은 KST 자정 (기기 시간대와 무관). 로컬 모드는 기기 현지 자정
const KST_MS = 9 * 3600 * 1000
const kstDate = (ms) => new Date(ms + KST_MS).toISOString().slice(0, 10)
export function localDate(now = new Date(gameNow() ?? Date.now())) {
  if (SERVER_ON) return kstDate(now.getTime())
  const p = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}
const weekdayOf = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

// 기기 현지 자정 기준 초기화. 오늘이 저장 날짜보다 "뒤"일 때만 리셋한다.
// 시계를 과거로 되돌리면(오늘 < 저장 날짜) 아무것도 하지 않아, 이미 받은 날의 보상을 다시 받을 수 없다.
// now 를 안 주면 게임 시각(clock.js)을 쓴다: 시간 보상 보류(null) 중이면 날짜를 넘기지 않고 그대로 둔다
export function ensureToday(now) {
  if (now === undefined) {
    const g = gameNow()
    if (g === null) return false
    now = new Date(g)
  }
  const q = store.get().quests
  const today = localDate(now)
  if (q.date && today <= q.date) return false // 같은 날 또는 시계를 되돌림: 유지
  // 서버 모드: 새 날 목록·진행은 서버가 정한다. 처음 한 번도 못 받았을 때만 표시용 빈 목록을 만들고, 날짜가 넘어갔으면 서버에 새로 받는다
  if (SERVER_ON && q.date) {
    sync.refreshQuests()
    return false
  }
  store.update((s) => {
    const qq = s.quests
    qq.date = today
    qq.daily = [...DAILY_BY_WEEKDAY[weekdayOf(today)]]
    qq.progress = [0, 0, 0]
    qq.claimed = [false, false, false, false]
    qq.kinds = []
  })
  return true
}

// 다음 자정까지 남은 분 (표시용)
export function minutesToReset(now = new Date()) {
  if (SERVER_ON) return Math.max(0, Math.ceil((24 * 3600 * 1000 - ((now.getTime() + KST_MS) % (24 * 3600 * 1000))) / 60000)) // 다음 KST 자정까지
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.max(0, Math.ceil((next - now) / 60000))
}

// ---- 게임 이벤트 → 진행 ----
// type: 'drop'(집게 내림) · 'acquire'({id}) · 'grab'({n}: 집게 한 번에 출구에 넣은 수) · 'clear'({continued})
export function onEvent(type, p = {}) {
  W.onEvent(type, p) // 주간 퀘스트도 같은 이벤트로 센다 (서버 모드에서는 꺼짐)
  if (SERVER_ON) {
    // 서버 모드: 진행은 서버가 settle 에서 센다 (응답으로 캐시가 갱신됨). 기기에서는 통계 카운터만
    if (type === 'drop') store.update((s) => s.stats.drops++)
    return
  }
  ensureToday()
  store.update((s) => {
    const q = s.quests
    if (type === 'drop') s.stats.drops++
    if (type === 'acquire' && !q.kinds.includes(p.id)) q.kinds.push(p.id)
    q.daily.forEach((id, i) => {
      const d = DAILY_DEFS[id]
      if (!d || q.claimed[i]) return
      let v = q.progress[i]
      if (d.kind === 'drop' && type === 'drop') v++
      else if (type === 'acquire') {
        const g = PRODUCT_TYPES[p.id].grade
        if (d.kind === 'dolls') v++
        else if (d.kind === 'grade1' && g === 1) v++
        else if (d.kind === 'grade2' && g >= 2) v++
        else if (d.kind === 'grade3' && g >= 3) v++
        else if (d.kind === 'kinds') v = q.kinds.length
      } else if (type === 'grab' && d.kind === 'grab2') v = Math.max(v, p.n || 0)
      else if (type === 'clear') {
        if (d.kind === 'clear') v++
        else if (d.kind === 'clearNoCont' && !p.continued) v++
      }
      q.progress[i] = Math.min(v, d.target)
    })
  })
}

// ---- 화면용 ----
const UNKNOWN_DAILY = { kind: 'unknown', target: Infinity, reward: 0 }
export function dailyList() {
  ensureToday()
  const q = store.get().quests
  return q.daily.map((id, i) => {
    const d = DAILY_DEFS[id] || UNKNOWN_DAILY // 정의에 없는 id(저장 손상·정의 변경)여도 화면이 깨지지 않게 받을 수 없는 칸으로 둔다
    return { slot: i, id, kind: d.kind, target: d.target, reward: d.reward, progress: q.progress[i], claimed: q.claimed[i], ready: q.progress[i] >= d.target && !q.claimed[i] }
  })
}

export function bonusState() {
  const q = store.get().quests
  const all = q.claimed[0] && q.claimed[1] && q.claimed[2]
  return { reward: DAILY_BONUS, got: q.claimed.slice(0, 3).filter(Boolean).length, claimed: q.claimed[3], ready: all && !q.claimed[3] }
}

// 서버 모드의 수령: 서버가 조건을 다시 확인해 지급하고, 응답이 오면 캐시(코인·퀘스트 상태)가 이미 갱신돼 있다. Promise<지급 코인>, 실패하면 ServerError 로 거절
const srvClaim = (name, data) => sync.claim(name, data).then((r) => r.reward || 0)

// 일일 퀘스트 받기 (slot 0~2). 지급한 코인, 못 받으면 0 (서버 모드에서는 Promise)
export function claimDaily(slot) {
  ensureToday()
  const row = dailyList()[slot]
  if (!row || !row.ready) return SERVER_ON ? Promise.resolve(0) : 0
  if (SERVER_ON) return srvClaim('claimQuest', { id: row.id })
  store.update((s) => {
    s.quests.claimed[slot] = true
    s.coins += row.reward
  })
  store.save()
  return row.reward
}

export function claimBonus() {
  if (!bonusState().ready) return SERVER_ON ? Promise.resolve(0) : 0
  if (SERVER_ON) return srvClaim('claimQuestBonus', {})
  store.update((s) => {
    s.quests.claimed[3] = true
    s.coins += DAILY_BONUS
  })
  store.save()
  return DAILY_BONUS
}

// 분류 하나의 지금 상태. 현재 단계 하나만 보인다. 한국에서 달성 가능한 단계를 모두 받았으면 done
export function achievementRow(a) {
  const tier = store.get().quests.achievements[a.key] || 0
  const enabledCount = a.tiers.filter((x) => x.enabled).length
  const value = achievementValue(a.key)
  if (tier >= enabledCount) return { key: a.key, done: true, tier, total: enabledCount }
  const cur = a.tiers[tier]
  return { key: a.key, done: false, tier, total: enabledCount, target: cur.target, reward: cur.reward, value: Math.min(value, cur.target), ready: value >= cur.target }
}
export const achievementRows = () => ACHIEVEMENTS.map(achievementRow)

export function claimAchievement(key) {
  const a = ACHIEVEMENTS.find((x) => x.key === key)
  const row = a && achievementRow(a)
  if (!row || row.done || !row.ready) return SERVER_ON ? Promise.resolve(0) : 0
  if (SERVER_ON) return srvClaim('claimAchievement', { id: key, tier: row.tier })
  store.update((s) => {
    s.quests.achievements[key] = row.tier + 1
    s.coins += row.reward
  })
  store.save()
  return row.reward
}

// 홈 퀘스트 버튼의 빨간 점: 받을 보상이 있는가
export function hasClaimable() {
  ensureToday()
  return dailyList().some((r) => r.ready) || bonusState().ready || achievementRows().some((r) => r.ready) || W.hasClaimableWeekly()
}
