// 보상 서버화 시험: 퀘스트·업적·도감 세트·나라 보상 수령, 진행 집계, KST 날짜 경계, runStars.  실행: node --test test/claims.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MIN_DROP_INTERVAL_MS } from '../lib/base.js'
import { runBootstrap } from '../lib/bootstrap.js'
import { runStartSession, runDrop } from '../lib/session.js'
import { runSettle } from '../lib/settle.js'
import { getStageDef, starsFor } from '../lib/gamedata.js'
import { REFILL_SEC } from '../lib/wallet.js'
import { runClaimQuest, runClaimQuestBonus, runClaimAchievement, runClaimDexSet, runClaimCountry, runQuestState, DAILY_DEFS } from '../lib/quests.js'
import QD from '../shared/quests.js'

const T0 = Date.parse('2026-10-16T03:00:00Z') // KST 금요일 12:00 → ['d_drop5','d_kinds3','d_clear_nc1']
const STEP = MIN_DROP_INTERVAL_MS + 500
const throws = (fn, message) => assert.throws(fn, (e) => e.name === 'GameError' && (message === undefined || e.message === message), `expected GameError ${message}`)

function account(now = T0) {
  const b = runBootstrap({ walletDoc: null, saveDoc: null, configDoc: null, clientVersion: '1.0.0', now })
  return { wallet: b.wallet, save: b.save, entries: [...b.entries] }
}
function questList(def) {
  if (def.quest.type === 'collect') return Array(def.quest.count).fill(def.quest.product)
  const ids = Object.keys(def.counts)
  const out = []
  for (let i = 0; out.length < def.quest.count; i = (i + 1) % ids.length) out.push(ids[i])
  return out
}
// 입장 → drops 판 → 정산. 상태 { wallet, save, entries, now } 를 이어서 돌려준다
function session(st, cid, no, { drops = 1, acquired = [], exit = false, grab, sid = `s${Math.random().toString(36).slice(2)}` } = {}) {
  const s = runStartSession({ wallet: st.wallet, save: st.save, cid, no, now: st.now, sid })
  let wallet = s.wallet
  let sess = s.session
  let t = st.now
  for (let i = 1; i <= drops; i++) {
    t += STEP
    const d = runDrop({ wallet, session: sess, seq: i, now: t })
    wallet = d.wallet
    sess = d.session
    st.entries.push(...d.entries)
  }
  const r = runSettle({ wallet, save: st.save, session: sess, acquired, exit, grab, now: t + 10 })
  st.entries.push(...r.entries)
  return { st: { wallet: r.wallet, save: r.save, entries: st.entries, now: t + 20 }, res: r.response }
}
const fresh = () => ({ ...account(), now: T0 + 1000 })
const claim = (fn, st, data, now = st.now) => {
  const out = fn({ wallet: st.wallet, save: st.save, data, now })
  st.entries.push(...out.entries)
  return { st: { wallet: out.wallet, save: out.save, entries: st.entries, now }, res: out.response }
}

test('settle 이 판 수·획득·도감을 세고 일일 퀘스트 진행을 올린다', () => {
  const def = getStageDef('korea', 1)
  const ids = Object.keys(def.counts)
  const three = ids.slice(0, 3)
  const { st, res } = session(fresh(), 'korea', 1, { drops: 5, acquired: three, exit: true })
  assert.equal(res.cleared, false)
  const q = st.save.quests
  assert.equal(q.date, '2026-10-16')
  assert.deepEqual(q.daily, ['d_drop5', 'd_kinds3', 'd_clear_nc1'])
  assert.deepEqual(q.progress, [5, 3, 0]) // 5판 · 서로 다른 3종 · 클리어 없음
  assert.deepEqual(q.kinds, three)
  for (const id of three) assert.equal(st.save.dex[id].count, 1)
  // 같은 상품을 한 번 더 뽑으면 개수 +1, 조각은 등급 값 만큼
  const again = session(st, 'korea', 1, { drops: 1, acquired: [three[0]], exit: true })
  assert.equal(again.st.save.dex[three[0]].count, 2)
  assert.equal(again.st.save.dex[three[0]].shards, QD.SHARDS_BY_GRADE[QD.PRODUCT_GRADE[three[0]]])
})

test('일일 퀘스트: 1회 지급 + ledger, 중복·미달·오늘 목록 밖은 거절', () => {
  const def = getStageDef('korea', 1)
  const three = Object.keys(def.counts).slice(0, 3)
  let { st } = session(fresh(), 'korea', 1, { drops: 5, acquired: three, exit: true })
  const before = st.wallet.coins
  const c1 = claim(runClaimQuest, st, { id: 'd_drop5' })
  assert.equal(c1.res.reward, DAILY_DEFS.d_drop5.reward)
  assert.equal(c1.res.already, false)
  assert.equal(c1.st.wallet.coins, before + DAILY_DEFS.d_drop5.reward)
  assert.equal(c1.st.save.quests.claimed[0], true)
  const led = c1.st.entries.at(-1)
  assert.equal(led.type, 'quest_reward')
  assert.equal(led.delta, DAILY_DEFS.d_drop5.reward)
  assert.equal(led.balance, c1.st.wallet.coins)
  // 중복: 오류 없이 already, 코인·ledger 변화 없음
  const n = c1.st.entries.length
  const c2 = claim(runClaimQuest, c1.st, { id: 'd_drop5' })
  assert.equal(c2.res.already, true)
  assert.equal(c2.res.reward, 0)
  assert.equal(c2.st.wallet.coins, c1.st.wallet.coins)
  assert.equal(c2.st.entries.length, n)
  // 미달 / 오늘 목록 밖 / 이상한 값
  throws(() => runClaimQuest({ wallet: c2.st.wallet, save: c2.st.save, data: { id: 'd_clear_nc1' }, now: st.now }), 'not-ready')
  throws(() => runClaimQuest({ wallet: c2.st.wallet, save: c2.st.save, data: { id: 'd_dolls5' }, now: st.now }), 'quest-not-today')
  throws(() => runClaimQuest({ wallet: c2.st.wallet, save: c2.st.save, data: {}, now: st.now }), 'quest-not-today')
  // 진행 충족 (kinds 3) → 받을 수 있다
  const c3 = claim(runClaimQuest, c2.st, { id: 'd_kinds3' })
  assert.equal(c3.res.reward, DAILY_DEFS.d_kinds3.reward)
})

test('일일 완료 보너스: 3개를 받기 전 거절, 받은 뒤 1회 지급', () => {
  const st = fresh()
  st.save.quests.progress = [5, 3, 1]
  throws(() => runClaimQuestBonus({ wallet: st.wallet, save: st.save, data: {}, now: st.now }), 'not-ready')
  let cur = st
  for (const id of ['d_drop5', 'd_kinds3', 'd_clear_nc1']) cur = claim(runClaimQuest, cur, { id }).st
  const b = claim(runClaimQuestBonus, cur, {})
  assert.equal(b.res.reward, QD.DAILY_BONUS)
  assert.equal(b.st.entries.at(-1).type, 'quest_bonus')
  const b2 = claim(runClaimQuestBonus, b.st, {})
  assert.equal(b2.res.already, true)
  assert.equal(b2.st.wallet.coins, b.st.wallet.coins)
})

test('KST 자정 경계: 일일 퀘스트는 서버 날짜로 새 날 목록이 되고 업적 단계는 유지된다', () => {
  const st = fresh()
  st.save.quests.progress = [5, 0, 0]
  st.save.quests.achievements.dolls = 2
  const before = { wallet: st.wallet, save: st.save, now: Date.parse('2026-10-16T14:59:59Z') } // KST 23:59:59 금
  const same = runQuestState({ ...before, data: {} })
  assert.equal(same.save.quests.date, '2026-10-16')
  assert.deepEqual(same.save.quests.progress, [5, 0, 0])
  const next = runQuestState({ wallet: st.wallet, save: st.save, data: {}, now: Date.parse('2026-10-16T15:00:00Z') }) // KST 00:00 토
  const q = next.save.quests
  assert.equal(q.date, '2026-10-17')
  assert.deepEqual(q.daily, ['d_drop5', 'd_dolls8', 'd_clear2']) // 토요일 표
  assert.deepEqual(q.progress, [0, 0, 0])
  assert.deepEqual(q.claimed, [false, false, false, false])
  assert.equal(q.achievements.dolls, 2)
  // 전날 진행으로는 새 날 같은 id 를 받을 수 없다
  throws(() => runClaimQuest({ wallet: next.wallet, save: next.save, data: { id: 'd_drop5' }, now: Date.parse('2026-10-16T15:00:01Z') }), 'not-ready')
  // 일요일 표도 확인
  const sun = runQuestState({ wallet: st.wallet, save: st.save, data: {}, now: Date.parse('2026-10-17T15:00:00Z') })
  assert.deepEqual(sun.save.quests.daily, ['d_drop5', 'd_grade3_1', 'd_clear3'])
  // 시계가 과거로 가도 되돌려 리셋하지 않는다
  const back = runQuestState({ wallet: next.wallet, save: next.save, data: {}, now: Date.parse('2026-10-10T00:00:00Z') })
  assert.equal(back.save.quests.date, '2026-10-17')
})

test('settle 은 새 날이면 먼저 일일 퀘스트를 리셋하고 센다', () => {
  const def = getStageDef('korea', 1)
  const st = fresh()
  st.save.quests.progress = [5, 3, 1]
  st.now = Date.parse('2026-10-17T00:30:00Z') // KST 토 09:30
  const { st: after } = session(st, 'korea', 1, { drops: 2, acquired: [Object.keys(def.counts)[0]], exit: true })
  assert.equal(after.save.quests.date, '2026-10-17')
  assert.equal(after.save.quests.progress[0], 2) // d_drop5: 새 날 2판
})

test('업적: 단계별 1회, 순서·미달·잘못된 값 거절', () => {
  const st = fresh()
  st.save.stats.dolls = 60
  const a0 = claim(runClaimAchievement, st, { id: 'dolls', tier: 0 })
  assert.equal(a0.res.reward, QD.ACHIEVEMENTS.find((a) => a.key === 'dolls').tiers[0].reward)
  assert.equal(a0.st.save.quests.achievements.dolls, 1)
  assert.equal(a0.st.entries.at(-1).type, 'achievement')
  const again = claim(runClaimAchievement, a0.st, { id: 'dolls', tier: 0 })
  assert.equal(again.res.already, true)
  assert.equal(again.st.wallet.coins, a0.st.wallet.coins)
  throws(() => runClaimAchievement({ wallet: a0.st.wallet, save: a0.st.save, data: { id: 'dolls', tier: 2 }, now: st.now }), 'tier-order')
  const a1 = claim(runClaimAchievement, a0.st, { id: 'dolls', tier: 1 })
  assert.equal(a1.st.save.quests.achievements.dolls, 2)
  throws(() => runClaimAchievement({ wallet: a1.st.wallet, save: a1.st.save, data: { id: 'dolls', tier: 2 }, now: st.now }), 'not-ready') // 60 < 200
  throws(() => runClaimAchievement({ wallet: a1.st.wallet, save: a1.st.save, data: { id: 'dolls', tier: 9 }, now: st.now }), 'bad-tier')
  throws(() => runClaimAchievement({ wallet: a1.st.wallet, save: a1.st.save, data: { id: 'nope', tier: 0 }, now: st.now }), 'unknown-achievement')
  throws(() => runClaimAchievement({ wallet: a1.st.wallet, save: a1.st.save, data: { id: 'stars', tier: 0 }, now: st.now }), 'not-ready') // 별 0
  // 별·스테이지·도감 값은 서버 save 에서 계산
  a1.st.save.stars.korea[0] = 3
  a1.st.save.stars.korea[1] = 3
  a1.st.save.stars.japan[0] = 3
  const s0 = claim(runClaimAchievement, a1.st, { id: 'stages', tier: 0 })
  assert.equal(s0.res.reward, QD.ACHIEVEMENTS.find((a) => a.key === 'stages').tiers[0].reward)
})

test('도감 세트: 6종이 모두 있어야 1회 지급', () => {
  const st = fresh()
  const items = QD.COUNTRY_ITEMS.korea
  throws(() => runClaimDexSet({ wallet: st.wallet, save: st.save, data: { cid: 'korea' }, now: st.now }), 'not-ready')
  for (const id of items.slice(0, 5)) st.save.dex[id] = { count: 1, shards: 0 }
  throws(() => runClaimDexSet({ wallet: st.wallet, save: st.save, data: { cid: 'korea' }, now: st.now }), 'not-ready')
  st.save.dex[items[5]] = { count: 1, shards: 0 }
  const c = claim(runClaimDexSet, st, { cid: 'korea' })
  assert.equal(c.res.reward, 40) // 한국 setReward
  assert.equal(c.st.save.dexClaimed.korea, true)
  assert.equal(c.st.entries.at(-1).type, 'dex_set')
  const c2 = claim(runClaimDexSet, c.st, { cid: 'korea' })
  assert.equal(c2.res.already, true)
  assert.equal(c2.st.wallet.coins, c.st.wallet.coins)
  throws(() => runClaimDexSet({ wallet: st.wallet, save: st.save, data: { cid: 'moon' }, now: st.now }), 'unknown-country')
  throws(() => runClaimDexSet({ wallet: st.wallet, save: st.save, data: { cid: 'japan' }, now: st.now }), 'not-ready') // 다른 나라 세트는 별개
})

test('나라 보상: 보스 클리어 전 거절, 클리어 후 1회', () => {
  const def = getStageDef('korea', 10)
  const st = fresh()
  for (let i = 0; i < 9; i++) st.save.stars.korea[i] = 1
  st.wallet.coins = 1000
  throws(() => runClaimCountry({ wallet: st.wallet, save: st.save, data: { cid: 'korea' }, now: st.now }), 'not-cleared')
  const { st: cleared, res } = session(st, 'korea', 10, { drops: 1, acquired: questList(def) })
  assert.equal(res.countryCleared, true)
  assert.equal(cleared.save.countries.korea.rewarded, false)
  const before = cleared.wallet.coins
  const c = claim(runClaimCountry, cleared, { cid: 'korea' })
  assert.equal(c.res.reward, 120)
  assert.equal(c.st.wallet.coins, before + 120)
  assert.equal(c.st.save.countries.korea.rewarded, true)
  assert.equal(c.st.entries.at(-1).type, 'country_clear')
  const c2 = claim(runClaimCountry, c.st, { cid: 'korea' })
  assert.equal(c2.res.already, true)
  assert.equal(c2.st.wallet.coins, c.st.wallet.coins)
  throws(() => runClaimCountry({ wallet: c.st.wallet, save: c.st.save, data: { cid: 'japan' }, now: st.now }), 'not-cleared')
  throws(() => runClaimCountry({ wallet: c.st.wallet, save: c.st.save, data: { cid: 'x' }, now: st.now }), 'unknown-country')
  // 보스 클리어는 클리어 퀘스트·나라 업적 값에도 반영된다
  assert.equal(c.st.save.quests.progress[2], 1) // d_clear_nc1 (금요일)
  // 마지막 원장 잔액 = 지갑 잔액
  assert.equal(c.st.entries.at(-1).balance, c.st.wallet.coins)
})

test('settle: runStars 는 이번 판 별, stars 는 최고 기록', () => {
  const def = getStageDef('korea', 1)
  const st = fresh()
  st.wallet.coins = 1000
  const first = session(st, 'korea', 1, { drops: 1, acquired: questList(def) })
  assert.equal(first.res.runStars, starsFor(def, 1))
  assert.equal(first.res.stars, first.res.runStars)
  // 나쁜 판(par 밖)으로 다시 클리어: 이번 별은 낮고 기록은 유지
  const many = def.par[1] + 3
  const second = session(first.st, 'korea', 1, { drops: many, acquired: questList(def) })
  assert.equal(second.res.runStars, starsFor(def, many))
  assert.ok(second.res.runStars < first.res.runStars)
  assert.equal(second.res.stars, first.res.stars)
  assert.equal(second.res.clearReward, 0) // 반복 클리어 보상 없음
  // 나가기(미클리어)는 0
  const left = session(second.st, 'korea', 2, { drops: 1, acquired: [], exit: true })
  assert.equal(left.res.runStars, 0)
})

test('시간 충전은 입장 응답에서도 서버 시각으로 계산되어 내려간다', () => {
  const st = fresh()
  st.wallet.coins = 10
  st.wallet.lastRefill = T0
  const s = runStartSession({ wallet: st.wallet, save: st.save, cid: 'korea', no: 1, now: T0 + 2 * REFILL_SEC * 1000 + 5, sid: 'RF' })
  assert.equal(s.response.coins, 12)
  assert.ok(s.response.lastRefill > T0)
  // claim 응답도 충전 반영 + 저장된 지갑이 같은 값
  const c = runQuestState({ wallet: st.wallet, save: st.save, data: {}, now: T0 + 3 * REFILL_SEC * 1000 + 5 })
  assert.equal(c.response.coins, 13)
  assert.equal(c.wallet.coins, 13)
})

test('grab2 는 클라이언트 보고값을 획득 수 이내로만 인정한다', () => {
  const def = getStageDef('korea', 1)
  const ids = Object.keys(def.counts)
  const st = fresh()
  st.save.quests.daily = ['d_drop5', 'd_grab2', 'd_clear_nc1']
  const { st: a } = session(st, 'korea', 1, { drops: 1, acquired: [ids[0]], exit: true, grab: 99 })
  assert.equal(a.save.quests.progress[1], 1) // 획득 1개뿐이라 최대 1
  const { st: b } = session({ ...a, now: a.now }, 'korea', 1, { drops: 1, acquired: [ids[0], ids[1]], exit: true, grab: 2 })
  assert.equal(b.save.quests.progress[1], 2)
})

test('입력 객체를 바꾸지 않는다 (claim)', () => {
  const st = fresh()
  st.save.quests.progress = [5, 3, 1]
  st.save.stats.dolls = 10
  const frozen = JSON.stringify([st.wallet, st.save])
  runClaimQuest({ wallet: st.wallet, save: st.save, data: { id: 'd_drop5' }, now: st.now })
  runClaimAchievement({ wallet: st.wallet, save: st.save, data: { id: 'dolls', tier: 0 }, now: st.now })
  assert.equal(JSON.stringify([st.wallet, st.save]), frozen)
})
