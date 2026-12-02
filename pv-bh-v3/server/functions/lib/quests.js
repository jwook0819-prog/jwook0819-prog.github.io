// 퀘스트·업적·도감 진행 + 보상 수령(claim). 순수 함수. Firebase 의존 없음.
//
// 서버가 세는 것 (settle 이 save 를 갱신한다 — 클라이언트 quests.js onEvent 와 같은 규칙):
//  - drop      : 이번 입장에서 서버가 결제 처리한 판 수 (session.plays)
//  - acquire   : settle 에 실린 획득 목록 (검증 통과분) → 인형 수·등급·서로 다른 종류, 도감 개수·조각
//  - clear     : 서버가 다시 계산한 클리어 (clear / clearNoCont 둘 다. 이어하기는 지금 클라이언트에 없다)
//  - grab2     : 집게 한 번에 2개 — 서버가 못 센다. 클라이언트가 보고한 값을 '획득 수 이내'로 제한해서만 인정 (보상 15코인, 수요일 한정)
// 일일 목록·리셋은 KST 날짜(서버 시각) 기준, 요일 고정 표. 무작위 없음.
import { GameError, kstDate, MAX_ACQUIRE_PER_DROP } from './base.js'
import QD from '../shared/quests.js'
import { COUNTRY_IDS, countryDef } from './gamedata.js'
import { ACHIEVEMENT_KEYS, publicSave } from './save.js'
import { applyRefill, credit } from './wallet.js'

export const DAILY_DEFS = QD.DAILY_DEFS
export const ACHIEVEMENTS = QD.ACHIEVEMENTS
const weekdayOf = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay() // KST 날짜 문자열의 요일 (0 일 ~ 6 토)

// ---- 새 날이면 일일 퀘스트를 오늘 것으로 (KST 자정). 바뀌었으면 true. save 를 직접 바꾼다 ----
export function ensureQuestsToday(save, now) {
  const q = save.quests
  const today = kstDate(now)
  if (q.date && today <= q.date) return false // 같은 날 (서버 시계는 되돌아가지 않지만 방어)
  q.date = today
  q.daily = [...QD.DAILY_BY_WEEKDAY[weekdayOf(today)]]
  q.progress = [0, 0, 0]
  q.claimed = [false, false, false, false]
  q.kinds = []
  return true
}

// ---- 이벤트 → 진행 (클라이언트 quests.js onEvent 와 같은 규칙) ----
function step(q, type, p = {}) {
  q.daily.forEach((id, i) => {
    const d = DAILY_DEFS[id]
    if (!d || q.claimed[i]) return
    let v = q.progress[i]
    if (d.kind === 'drop' && type === 'drop') v += p.n || 0
    else if (type === 'acquire') {
      const g = QD.PRODUCT_GRADE[p.id] || 1
      if (d.kind === 'dolls') v++
      else if (d.kind === 'grade1' && g === 1) v++
      else if (d.kind === 'grade2' && g >= 2) v++
      else if (d.kind === 'grade3' && g >= 3) v++
      else if (d.kind === 'kinds') v = q.kinds.length
    } else if (type === 'grab' && d.kind === 'grab2') v = Math.max(v, p.n || 0)
    else if (type === 'clear') {
      if (d.kind === 'clear' || d.kind === 'clearNoCont') v++
    }
    q.progress[i] = Math.min(v, d.target)
  })
}

// 도감: 처음이면 등록, 이후엔 개수 +1 과 조각 (클라이언트 collection.js record 와 같은 규칙)
function recordDex(save, id) {
  const grade = QD.PRODUCT_GRADE[id] || 1
  const c = save.dex[id]
  if (!c || !(c.count > 0)) save.dex[id] = { count: 1, shards: 0 }
  else {
    c.count++
    c.shards += QD.SHARDS_BY_GRADE[grade] || 1
  }
}

// settle 이 부른다: 판 수·획득 목록·클리어를 save 에 반영. grab = 클라이언트가 보고한 '집게 한 번에 넣은 최대 수'
export function recordProgress(save, { drops, acquired, cleared, grab }, now) {
  ensureQuestsToday(save, now)
  const q = save.quests
  if (drops > 0) step(q, 'drop', { n: drops })
  for (const id of acquired) {
    if (!q.kinds.includes(id)) q.kinds.push(id)
    recordDex(save, id)
    step(q, 'acquire', { id })
  }
  const g = Math.min(Math.floor(Number(grab)) || 0, acquired.length, MAX_ACQUIRE_PER_DROP)
  if (g > 0) step(q, 'grab', { n: g })
  if (cleared) step(q, 'clear')
}

// ---- 업적 값 ----
export function achievementValue(save, key) {
  if (key === 'dolls') return save.stats.dolls
  if (key === 'stages') return COUNTRY_IDS.reduce((a, c) => a + save.stars[c].filter((x) => x > 0).length, 0)
  if (key === 'dex') return Object.values(save.dex).filter((c) => c.count > 0).length
  if (key === 'stars') return COUNTRY_IDS.reduce((a, c) => a + save.stars[c].reduce((x, y) => x + y, 0), 0)
  if (key === 'countries') return COUNTRY_IDS.filter((c) => save.countries[c].cleared).length
  return 0
}

export const dexSetComplete = (save, cid) => QD.COUNTRY_ITEMS[cid].every((id) => (save.dex[id]?.count || 0) > 0)

// ---------------------------------------------------------------------------
// 수령(claim). 모두 같은 틀: 복제 → 시간 충전·새 날 처리 → 조건을 서버 save 값으로 다시 계산 → 1회 지급(수령 플래그 + ledger) → 응답.
// 이미 받은 것은 오류 없이 { already: true, reward: 0 } (재전송·이중 탭에 안전). 조건 미달은 failed-precondition 'not-ready'.
// ---------------------------------------------------------------------------
function prep(walletIn, saveIn, now) {
  const wallet = structuredClone(walletIn)
  const save = structuredClone(saveIn)
  applyRefill(wallet, now)
  ensureQuestsToday(save, now)
  return { wallet, save, entries: [] }
}

function finish({ wallet, save, entries }, now, reward, already) {
  wallet.rev += 1
  wallet.updatedAt = now
  save.rev = wallet.rev
  save.updatedAt = now
  return {
    wallet,
    save,
    entries,
    response: { ok: true, already, reward, coins: wallet.coins, rev: wallet.rev, lastRefill: wallet.lastRefill, serverTime: now, save: publicSave(save) },
  }
}

const notReady = (extra = {}) => new GameError('failed-precondition', 'not-ready', extra)

// 요청 { id: 'd_dolls5' } — 오늘 목록에 있는 일일 퀘스트
export function runClaimQuest({ wallet: w, save: s, data, now }) {
  const ctx = prep(w, s, now)
  const q = ctx.save.quests
  const id = data.id
  const idx = typeof id === 'string' ? q.daily.indexOf(id) : -1
  if (idx < 0) throw new GameError('failed-precondition', 'quest-not-today', { id: String(id).slice(0, 40), date: q.date })
  if (q.claimed[idx]) return finish(ctx, now, 0, true)
  const d = DAILY_DEFS[id]
  if (q.progress[idx] < d.target) throw notReady({ progress: q.progress[idx], target: d.target })
  q.claimed[idx] = true
  credit(ctx.wallet, ctx.entries, { id: `quest:${q.date}:${idx}`, type: 'quest_reward', amount: d.reward, now, ref: { id, date: q.date } })
  return finish(ctx, now, d.reward, false)
}

// 요청 {} — 오늘 일일 퀘스트 3개를 모두 받았을 때의 완료 보너스
export function runClaimQuestBonus({ wallet: w, save: s, now }) {
  const ctx = prep(w, s, now)
  const q = ctx.save.quests
  if (q.claimed[3]) return finish(ctx, now, 0, true)
  if (!(q.claimed[0] && q.claimed[1] && q.claimed[2])) throw notReady({ got: q.claimed.slice(0, 3).filter(Boolean).length })
  q.claimed[3] = true
  credit(ctx.wallet, ctx.entries, { id: `quest:${q.date}:bonus`, type: 'quest_bonus', amount: QD.DAILY_BONUS, now, ref: { date: q.date } })
  return finish(ctx, now, QD.DAILY_BONUS, false)
}

// 요청 { id: 'dolls', tier: 0 } — tier = 받으려는 단계 번호(0부터). 이미 받은 단계는 already, 건너뛰기는 거절
export function runClaimAchievement({ wallet: w, save: s, data, now }) {
  const ctx = prep(w, s, now)
  const q = ctx.save.quests
  const key = data.id
  const a = typeof key === 'string' ? ACHIEVEMENTS.find((x) => x.key === key) : null
  if (!a || !ACHIEVEMENT_KEYS.includes(key)) throw new GameError('invalid-argument', 'unknown-achievement', { id: String(key).slice(0, 40) })
  const tier = data.tier
  const enabledCount = a.tiers.filter((x) => x.enabled).length
  if (!Number.isInteger(tier) || tier < 0 || tier >= enabledCount) throw new GameError('invalid-argument', 'bad-tier', { tier, max: enabledCount })
  const cur = q.achievements[key]
  if (tier < cur) return finish(ctx, now, 0, true)
  if (tier > cur) throw new GameError('failed-precondition', 'tier-order', { tier, current: cur })
  const def = a.tiers[tier]
  const value = achievementValue(ctx.save, key)
  if (value < def.target) throw notReady({ value, target: def.target })
  q.achievements[key] = tier + 1
  credit(ctx.wallet, ctx.entries, { id: `ach:${key}:${tier}`, type: 'achievement', amount: def.reward, now, ref: { id: key, tier, target: def.target } })
  return finish(ctx, now, def.reward, false)
}

// 요청 { cid } — 나라 도감 6종 완성 보상
export function runClaimDexSet({ wallet: w, save: s, data, now }) {
  const ctx = prep(w, s, now)
  const cid = data.cid
  const def = typeof cid === 'string' ? countryDef(cid) : null
  if (!def) throw new GameError('invalid-argument', 'unknown-country', { cid: String(cid).slice(0, 40) })
  if (ctx.save.dexClaimed[cid]) return finish(ctx, now, 0, true)
  if (!dexSetComplete(ctx.save, cid)) throw notReady({ cid })
  ctx.save.dexClaimed[cid] = true
  credit(ctx.wallet, ctx.entries, { id: `dexset:${cid}`, type: 'dex_set', amount: def.setReward, now, ref: { cid } })
  return finish(ctx, now, def.setReward, false)
}

// 요청 { cid } — 나라 클리어(보스 첫 클리어) 보상. 보스를 클리어하지 않았으면 거절
export function runClaimCountry({ wallet: w, save: s, data, now }) {
  const ctx = prep(w, s, now)
  const cid = data.cid
  const def = typeof cid === 'string' ? countryDef(cid) : null
  if (!def) throw new GameError('invalid-argument', 'unknown-country', { cid: String(cid).slice(0, 40) })
  const c = ctx.save.countries[cid]
  if (!c.cleared) throw new GameError('failed-precondition', 'not-cleared', { cid })
  if (c.rewarded) return finish(ctx, now, 0, true)
  c.rewarded = true
  credit(ctx.wallet, ctx.entries, { id: `country:${cid}`, type: 'country_clear', amount: def.clearReward, now, ref: { cid } })
  return finish(ctx, now, def.clearReward, false)
}

// 요청 {} — 읽기 겸 새 날 처리·시간 충전만 (코인 지급 없음). 자정이 지난 뒤 화면을 새로 맞출 때
export function runQuestState({ wallet: w, save: s, now }) {
  return finish(prep(w, s, now), now, 0, false)
}
