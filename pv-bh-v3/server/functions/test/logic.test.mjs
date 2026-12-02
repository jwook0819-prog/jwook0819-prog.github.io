// 서버 순수 로직 시험: node --test test   (Firebase 없이 실행됨)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kstDate, compareVersion, isTestUnlimited, SHARED, MIN_DROP_INTERVAL_MS, MAX_ACQUIRE_PER_DROP, SESSION_TTL_MS } from '../lib/base.js'
import { runBootstrap } from '../lib/bootstrap.js'
import { runStartSession, runDrop } from '../lib/session.js'
import { runSettle } from '../lib/settle.js'
import { getStageDef, COUNTRY_IDS } from '../lib/gamedata.js'
import { newWallet, applyRefill, REFILL_SEC } from '../lib/wallet.js'
import { newSave } from '../lib/save.js'

const T0 = Date.parse('2026-10-16T03:00:00Z') // KST 12:00
const STEP = MIN_DROP_INTERVAL_MS + 500
const throws = (fn, message) => assert.throws(fn, (e) => e.name === 'GameError' && (message === undefined || e.message === message), `expected GameError ${message}`)

// 계정 만들기: bootstrap 결과 { wallet, save }
function account(now = T0) {
  const b = runBootstrap({ walletDoc: null, saveDoc: null, configDoc: null, clientVersion: '1.0.0', now })
  return { wallet: b.wallet, save: b.save, boot: b }
}
// 목표를 채우는 획득 목록 (collect: 그 상품 count 개, count: 배치에서 아무거나 count 개)
function questList(def) {
  if (def.quest.type === 'collect') return Array(def.quest.count).fill(def.quest.product)
  const ids = Object.keys(def.counts)
  const out = []
  for (let i = 0; out.length < def.quest.count; i = (i + 1) % ids.length) out.push(ids[i])
  return out
}
// 입장 → n판 내리기 → 상태 돌려줌
function play(st, cid, no, { drops = 1, now = T0, testUnlimited = false } = {}) {
  const s = runStartSession({ wallet: st.wallet, save: st.save, cid, no, now, sid: `s${Math.random().toString(36).slice(2)}`, testUnlimited })
  let wallet = s.wallet
  let session = s.session
  let t = now
  for (let i = 1; i <= drops; i++) {
    t += STEP
    const d = runDrop({ wallet, session, seq: i, now: t, testUnlimited })
    wallet = d.wallet
    session = d.session
  }
  return { wallet, session, save: st.save, now: t, start: s }
}
const openAll = (save, cid, upTo = 9) => {
  for (let i = 0; i < upTo; i++) save.stars[cid][i] = 1
}

test('KST 날짜 경계: UTC 15:00 에 날짜가 바뀐다', () => {
  assert.equal(kstDate(Date.parse('2026-10-15T14:59:59Z')), '2026-10-15')
  assert.equal(kstDate(Date.parse('2026-10-15T15:00:00Z')), '2026-10-16')
  assert.equal(kstDate(Date.parse('2026-12-31T15:00:00Z')), '2027-01-01')
})

test('버전 비교', () => {
  assert.equal(compareVersion('0.2.0', '0.10.0'), -1)
  assert.equal(compareVersion('1.0', '1.0.0'), 0)
  assert.equal(compareVersion('2.0.1', '2.0.0'), 1)
})

test('공유 규칙 값이 클라이언트와 같다 (판 가격·시작 코인·충전)', () => {
  assert.equal(SHARED.COIN_START, 200)
  assert.equal(SHARED.REFILL_PER_HOUR, 5)
  assert.equal(SHARED.REFILL_CAP, 40)
  assert.equal(getStageDef('korea', 1).price, 10)
  assert.equal(getStageDef('korea', 10).price, 20)
  assert.equal(getStageDef('korea', 10).boss, true)
  assert.deepEqual(COUNTRY_IDS, ['korea', 'japan', 'france', 'usa', 'brazil'])
})

test('bootstrap: 새 계정은 시작 코인 200 을 1회만 받는다', () => {
  const a = account()
  assert.equal(a.wallet.coins, 200)
  assert.equal(a.boot.response.created, true)
  assert.equal(a.boot.response.startGrant, 200)
  assert.equal(a.boot.entries.length, 1)
  assert.equal(a.boot.entries[0].type, 'start_grant')
  // 다시 부르면 추가 지급 없음 (충전 상한 40 이상이라 충전도 없음)
  const b2 = runBootstrap({ walletDoc: a.wallet, saveDoc: a.save, configDoc: null, clientVersion: '1.0.0', now: T0 + 5 * 3600 * 1000 })
  assert.equal(b2.wallet.coins, 200)
  assert.equal(b2.response.startGrant, 0)
  assert.equal(b2.response.created, false)
  assert.equal(b2.entries.length, 0)
})

test('시간 충전: 시간당 5개, 40 까지만, 꽉 차면 안 채움', () => {
  const w = newWallet(T0)
  w.coins = 20
  assert.equal(applyRefill(w, T0 + 3 * REFILL_SEC * 1000 + 1), 3)
  assert.equal(w.coins, 23)
  assert.equal(applyRefill(w, T0 + 100 * 3600 * 1000), 17) // 상한 40
  assert.equal(w.coins, 40)
  assert.equal(applyRefill(w, T0 + 200 * 3600 * 1000), 0)
  // 시계가 과거로 가도 충전 없음
  const w2 = newWallet(T0)
  w2.coins = 10
  assert.equal(applyRefill(w2, T0 - 99999), 0)
  assert.equal(w2.coins, 10)
})

test('충전은 bootstrap 에서 서버 시각으로 적용된다', () => {
  const a = account()
  a.wallet.coins = 10
  a.wallet.lastRefill = T0
  const b = runBootstrap({ walletDoc: a.wallet, saveDoc: a.save, configDoc: null, clientVersion: '1.0.0', now: T0 + 2 * REFILL_SEC * 1000 + 5 })
  assert.equal(b.wallet.coins, 12)
  assert.equal(b.response.gained, 2)
})

test('일일 리셋: KST 자정이 지나야 새 날', () => {
  const now1 = Date.parse('2026-10-15T14:00:00Z') // KST 23:00 (10/15)
  const a = account(now1)
  assert.equal(a.wallet.dailyDate, '2026-10-15')
  a.wallet.daily = { ads: 3 }
  const same = runBootstrap({ walletDoc: a.wallet, saveDoc: a.save, configDoc: null, clientVersion: '1.0.0', now: Date.parse('2026-10-15T14:59:59Z') })
  assert.equal(same.response.dailyReset, false)
  assert.deepEqual(same.wallet.daily, { ads: 3 })
  const next = runBootstrap({ walletDoc: a.wallet, saveDoc: a.save, configDoc: null, clientVersion: '1.0.0', now: Date.parse('2026-10-15T15:00:00Z') })
  assert.equal(next.response.dailyReset, true)
  assert.equal(next.wallet.dailyDate, '2026-10-16')
  assert.deepEqual(next.wallet.daily, {})
})

test('bootstrap: 점검·강제 업데이트면 계정을 만들지 않고 알린다', () => {
  const m = runBootstrap({ walletDoc: null, saveDoc: null, configDoc: { maintenance: true, notice: '점검 중' }, clientVersion: '1.0.0', now: T0 })
  assert.equal(m.response.blocked, 'maintenance')
  assert.equal(m.changed, false)
  assert.equal(m.wallet, null)
  const u = runBootstrap({ walletDoc: null, saveDoc: null, configDoc: { minClientVersion: '2.0.0' }, clientVersion: '1.9.9', now: T0 })
  assert.equal(u.response.blocked, 'upgrade')
  assert.equal(u.response.config.upgradeRequired, true)
  assert.equal(u.changed, false)
})

test('bootstrap: 남은 활성 세션은 정리 대상으로 돌려준다', () => {
  const a = account()
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'old' })
  const b = runBootstrap({ walletDoc: s.wallet, saveDoc: a.save, configDoc: null, clientVersion: '1.0.0', now: T0 + 1000 })
  assert.equal(b.closeSid, 'old')
  assert.equal(b.wallet.activeSid, null)
})

test('startSession: 잠긴 스테이지·나라 거부, 1번 허용, 테스트 무제한이면 전부 열림', () => {
  const a = account()
  throws(() => runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 2, now: T0, sid: 'x' }), 'stage-locked')
  throws(() => runStartSession({ wallet: a.wallet, save: a.save, cid: 'japan', no: 1, now: T0, sid: 'x' }), 'stage-locked')
  throws(() => runStartSession({ wallet: a.wallet, save: a.save, cid: 'nowhere', no: 1, now: T0, sid: 'x' }), 'unknown-country')
  throws(() => runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 11, now: T0, sid: 'x' }), 'unknown-stage')
  throws(() => runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1.5, now: T0, sid: 'x' }), 'unknown-stage')
  const ok = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'x' })
  assert.equal(ok.response.price, 10)
  const free = runStartSession({ wallet: a.wallet, save: a.save, cid: 'brazil', no: 10, now: T0, sid: 'y', testUnlimited: true })
  assert.equal(free.response.price, 20)
  // 앞 나라 클리어하면 다음 나라 1번이 열린다
  a.save.countries.korea.cleared = true
  runStartSession({ wallet: a.wallet, save: a.save, cid: 'japan', no: 1, now: T0, sid: 'z' })
})

test('startSession: 활성 세션은 1개, 이전 세션은 닫힘 대상', () => {
  const a = account()
  const s1 = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'A' })
  assert.equal(s1.closeSid, null)
  const s2 = runStartSession({ wallet: s1.wallet, save: a.save, cid: 'korea', no: 1, now: T0 + 10, sid: 'B' })
  assert.equal(s2.closeSid, 'A')
  assert.equal(s2.wallet.activeSid, 'B')
  // 교체된 세션 A 로는 drop 불가
  throws(() => runDrop({ wallet: s2.wallet, session: s1.session, seq: 1, now: T0 + STEP }), 'session-replaced')
})

test('drop: 판 가격 차감 + ledger 기록, 보스는 20', () => {
  const a = account()
  const p = play(a, 'korea', 1, { drops: 2 })
  assert.equal(p.wallet.coins, 200 - 20)
  assert.equal(p.session.plays, 2)
  const a2 = account()
  openAll(a2.save, 'korea')
  const boss = play(a2, 'korea', 10, { drops: 1 })
  assert.equal(boss.wallet.coins, 200 - 20)
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'L' })
  const d = runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP })
  assert.equal(d.entries.length, 1)
  assert.deepEqual([d.entries[0].type, d.entries[0].delta, d.entries[0].balance], ['drop', -10, 190])
})

test('drop: 같은 seq 재요청은 같은 결과를 돌려주고 두 번 결제하지 않는다 (멱등)', () => {
  const a = account()
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'D' })
  const d1 = runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP })
  const d2 = runDrop({ wallet: d1.wallet, session: d1.session, seq: 1, now: T0 + STEP + 100 })
  assert.equal(d2.replay, true)
  assert.equal(d2.entries.length, 0)
  assert.equal(d2.response.coins, d1.response.coins)
  assert.equal(d2.response.plays, 1)
  assert.equal(d2.wallet.coins, 190)
  // 건너뛰기·되돌리기 거부
  throws(() => runDrop({ wallet: d1.wallet, session: d1.session, seq: 3, now: T0 + 2 * STEP }), 'bad-seq')
  throws(() => runDrop({ wallet: d1.wallet, session: d1.session, seq: 0, now: T0 + 2 * STEP }), 'bad-seq')
})

test('drop: 너무 빠른 연속 요청 거부', () => {
  const a = account()
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'F' })
  const d1 = runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP })
  throws(() => runDrop({ wallet: d1.wallet, session: d1.session, seq: 2, now: T0 + STEP + MIN_DROP_INTERVAL_MS - 1 }), 'drop-too-fast')
  runDrop({ wallet: d1.wallet, session: d1.session, seq: 2, now: T0 + STEP + MIN_DROP_INTERVAL_MS })
})

test('drop: 잔액 부족이면 거부하고 아무것도 바꾸지 않는다', () => {
  const a = account()
  a.wallet.coins = 9
  a.wallet.lastRefill = T0
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'P' })
  assert.throws(
    () => runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP }),
    (e) => e.name === 'GameError' && e.message === 'insufficient-coins' && e.details.price === 10,
  )
  assert.equal(s.wallet.coins, 9)
  assert.equal(s.session.plays, 0)
  // 충전으로 10 이 되면 가능
  const d = runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + REFILL_SEC * 1000 })
  assert.equal(d.wallet.coins, 0)
})

test('drop: 테스트 무제한(dev)에서는 잔액이 줄지 않고 ledger 도 없다', () => {
  const a = account()
  a.wallet.coins = 0
  const p = play(a, 'korea', 1, { drops: 3, testUnlimited: true })
  assert.equal(p.wallet.coins, 0)
  assert.equal(p.session.plays, 3)
})

test('TEST_UNLIMITED 는 dev/에뮬레이터 프로젝트에서만 켜진다 (prod 에서는 무시)', () => {
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'true' }, 'omg-dev'), true)
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'true' }, 'demo-omg'), true)
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'true' }, 'omg-prod'), false)
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'true' }, 'whatever-123'), false)
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'true' }, ''), false)
  assert.equal(isTestUnlimited({}, 'omg-dev'), false)
  assert.equal(isTestUnlimited({ TEST_UNLIMITED: 'false' }, 'omg-dev'), false)
})

test('세션 24시간 만료', () => {
  const a = account()
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'E' })
  throws(() => runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + SESSION_TTL_MS + 1 }), 'session-expired')
})

test('settle 위조 거절: 배치에 없는 상품 / 배치 수 초과 / 낸 판 수 초과', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  const p = play(a, 'korea', 1, { drops: 1 })
  const base = { wallet: p.wallet, save: a.save, session: p.session, now: p.now + 1000, exit: true }
  throws(() => runSettle({ ...base, acquired: ['tiger'] }), 'unknown-product') // 한국 1번 배치에 없는 상품
  throws(() => runSettle({ ...base, acquired: ['not-a-product'] }), 'unknown-product')
  throws(() => runSettle({ ...base, acquired: [123] }), 'unknown-product')
  throws(() => runSettle({ ...base, acquired: 'mongle' }), 'bad-acquired')
  const over = Array(def.counts.mongle + 1).fill('mongle')
  throws(() => runSettle({ ...base, acquired: over }), 'over-layout')
  // 판 수 초과: 1판 × 8 = 8개까지, 그 이상은 배치가 허용해도 거부
  const ids = Object.keys(def.counts)
  const many = []
  for (const id of ids) for (let i = 0; i < def.counts[id]; i++) many.push(id)
  assert.ok(many.length > MAX_ACQUIRE_PER_DROP, '시험 전제: 배치 총수 > 판당 상한')
  throws(() => runSettle({ ...base, acquired: many }), 'over-plays')
  // 0판 이면 아무것도 못 얻음
  const s0 = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'Z0' })
  throws(() => runSettle({ wallet: s0.wallet, save: a.save, session: s0.session, acquired: ['mongle'], exit: true, now: T0 + 1000 }), 'over-plays')
  // 위조 시도가 실패해도 세션은 그대로 쓸 수 있다
  const ok = runSettle({ ...base, acquired: ['mongle'] })
  assert.equal(ok.response.cleared, false)
})

test('settle: 클리어 요청인데 서버 계산으로 미달이면 거부(세션 유지)', () => {
  const a = account()
  const p = play(a, 'korea', 1, { drops: 1 })
  throws(() => runSettle({ wallet: p.wallet, save: a.save, session: p.session, acquired: ['mongle'], exit: false, now: p.now + 10 }), 'not-cleared')
})

test('settle: 첫 클리어는 클리어 보상 + 별 보상, 해금 반영, 세션 종료', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  const p = play(a, 'korea', 1, { drops: 1 })
  const r = runSettle({ wallet: p.wallet, save: a.save, session: p.session, acquired: questList(def), exit: false, now: p.now + 10 })
  assert.equal(r.response.cleared, true)
  assert.equal(r.response.stars, 3) // 1판 ≤ par[0]
  assert.equal(r.response.clearReward, def.clearReward)
  assert.equal(r.response.starReward, 3 * SHARED.STAR_REWARD)
  assert.equal(r.response.unlockedNext, true)
  assert.equal(r.wallet.coins, 190 + def.clearReward + 18)
  assert.equal(r.save.stars.korea[0], 3)
  assert.equal(r.wallet.activeSid, null)
  assert.equal(r.session.status, 'settled')
  assert.deepEqual(r.entries.map((e) => e.type), ['clear_reward', 'star_reward'])
  // 2번이 열렸다
  runStartSession({ wallet: r.wallet, save: r.save, cid: 'korea', no: 2, now: p.now + 100, sid: 'next' })
  assert.equal(r.save.stats.plays, 1)
})

test('settle: 같은 세션 재요청은 멱등(저장된 결과 그대로, 두 번 지급 없음)', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  const p = play(a, 'korea', 1, { drops: 1 })
  const r1 = runSettle({ wallet: p.wallet, save: a.save, session: p.session, acquired: questList(def), exit: false, now: p.now + 10 })
  const r2 = runSettle({ wallet: r1.wallet, save: r1.save, session: r1.session, acquired: questList(def), exit: false, now: p.now + 5000 })
  assert.equal(r2.replay, true)
  assert.equal(r2.entries.length, 0)
  assert.equal(r2.wallet.coins, r1.wallet.coins)
  assert.equal(r2.response.clearReward, r1.response.clearReward)
  assert.equal(r2.response.coins, r1.response.coins)
})

test('settle: 재클리어는 코인 보상 0, 별 보상은 올라간 별만큼 한 번', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  a.save.stars.korea[0] = 1 // 이미 클리어(별 1)
  // 판 수를 par[1] 초과로 → 별 1: 보상 전혀 없음
  const slow = def.par[1] + 1
  a.wallet.coins = 1000
  const p = play(a, 'korea', 1, { drops: slow })
  const coinsAfterPlays = p.wallet.coins
  const r = runSettle({ wallet: p.wallet, save: a.save, session: p.session, acquired: questList(def), exit: false, now: p.now + 10 })
  assert.equal(r.response.stars, 1)
  assert.equal(r.response.clearReward, 0)
  assert.equal(r.response.starReward, 0)
  assert.equal(r.wallet.coins, coinsAfterPlays)
  assert.equal(r.entries.length, 0)
  assert.equal(r.response.unlockedNext, false)
  // 이번엔 1판에 클리어 → 별 1→3: 별 2개분만 지급, 클리어 코인 0
  const p2 = play({ wallet: r.wallet, save: r.save }, 'korea', 1, { drops: 1, now: p.now + 100000 })
  const r2 = runSettle({ wallet: p2.wallet, save: r.save, session: p2.session, acquired: questList(def), exit: false, now: p2.now + 10 })
  assert.equal(r2.response.clearReward, 0)
  assert.equal(r2.response.starReward, 2 * SHARED.STAR_REWARD)
  assert.equal(r2.save.stars.korea[0], 3)
  // 별 3 에서 또 클리어: 보상 0
  const p3 = play({ wallet: r2.wallet, save: r2.save }, 'korea', 1, { drops: 1, now: p2.now + 100000 })
  const r3 = runSettle({ wallet: p3.wallet, save: r2.save, session: p3.session, acquired: questList(def), exit: false, now: p3.now + 10 })
  assert.equal(r3.response.clearReward + r3.response.starReward, 0)
  assert.equal(r3.wallet.coins, p3.wallet.coins)
  // 별은 낮아지지 않는다
  assert.equal(r3.save.stars.korea[0], 3)
})

test('settle: 나가기는 유지 개수·판 수 저장, 다음 입장에서 이어 세고 클리어하면 비움', () => {
  const def = getStageDef('korea', 2) // mongle × 3
  const a = account()
  openAll(a.save, 'korea', 1)
  a.wallet.coins = 1000
  // 1회차: 2판 내리고 mongle 1개 뽑고 나가기
  const p1 = play(a, 'korea', 2, { drops: 2 })
  const e1 = runSettle({ wallet: p1.wallet, save: a.save, session: p1.session, acquired: ['mongle'], exit: true, now: p1.now + 10 })
  assert.equal(e1.response.cleared, false)
  assert.deepEqual(e1.save.stageKept.korea[2], { mongle: 1 })
  assert.equal(e1.save.stagePlays.korea[2], 2)
  assert.equal(e1.entries.length, 0)
  // 2회차: 유지 개수 1 + 판 수 2 를 이어받는다
  const s2 = runStartSession({ wallet: e1.wallet, save: e1.save, cid: 'korea', no: 2, now: p1.now + 1000, sid: 'again' })
  assert.deepEqual(s2.response.kept, { mongle: 1 })
  assert.equal(s2.response.basePlays, 2)
  let t = p1.now + 1000 + STEP
  const d = runDrop({ wallet: s2.wallet, session: s2.session, seq: 1, now: t })
  assert.equal(d.response.totalPlays, 3)
  // 유지 1 + 이번 2 = 3 → 클리어. 별은 이어 센 3판으로 계산
  const r = runSettle({ wallet: d.wallet, save: e1.save, session: d.session, acquired: ['mongle', 'mongle'], exit: false, now: t + 10 })
  assert.equal(r.response.cleared, true)
  assert.equal(r.response.plays, 3)
  assert.equal(r.response.stars, getStageDef('korea', 2).par[0] >= 3 ? 3 : getStageDef('korea', 2).par[1] >= 3 ? 2 : 1)
  assert.equal(r.save.stageKept.korea[2], undefined)
  assert.equal(r.save.stagePlays.korea[2], undefined)
})

test('settle: 유지 개수만으로 목표 달성이면 판 없이도 정산 가능(보상은 정상 1회)', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  a.save.stageKept.korea[1] = { mongle: def.quest.count }
  a.save.stagePlays.korea[1] = 2
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'K' })
  const r = runSettle({ wallet: s.wallet, save: a.save, session: s.session, acquired: [], exit: false, now: T0 + 10 })
  assert.equal(r.response.cleared, true)
  assert.equal(r.response.plays, 2)
  assert.equal(r.response.clearReward, def.clearReward)
  assert.equal(r.wallet.coins, 200 + def.clearReward + r.response.starReward)
})

test('settle: 보스(10번) 첫 클리어는 나라 클리어 표시, 다음 나라가 열린다', () => {
  const def = getStageDef('korea', 10)
  const a = account()
  openAll(a.save, 'korea')
  a.wallet.coins = 1000
  const p = play(a, 'korea', 10, { drops: 1 })
  const r = runSettle({ wallet: p.wallet, save: a.save, session: p.session, acquired: questList(def), exit: false, now: p.now + 10 })
  assert.equal(r.response.cleared, true)
  assert.equal(r.response.countryCleared, true)
  assert.equal(r.response.clearReward, def.clearReward)
  assert.equal(r.response.unlockedNext, false) // 10번 다음 스테이지는 없다
  assert.equal(r.save.countries.korea.cleared, true)
  assert.equal(r.save.countries.korea.rewarded, false) // 나라 보상은 claim 작업에서
  runStartSession({ wallet: r.wallet, save: r.save, cid: 'japan', no: 1, now: p.now + 100, sid: 'jp' })
})

test('모든 코인 증감은 원장에 남고 잔액과 맞는다', () => {
  const def = getStageDef('korea', 1)
  const a = account()
  const ledger = [...a.boot.entries]
  const p = play(a, 'korea', 1, { drops: 1 })
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'LL' })
  const d = runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP })
  ledger.push(...d.entries)
  const r = runSettle({ wallet: d.wallet, save: a.save, session: d.session, acquired: questList(def), exit: false, now: T0 + STEP + 10 })
  ledger.push(...r.entries)
  assert.equal(ledger.reduce((x, e) => x + e.delta, 0), r.wallet.coins)
  assert.equal(ledger.at(-1).balance, r.wallet.coins)
  assert.equal(p.wallet.coins, 190)
})

test('입력 객체를 바꾸지 않는다(순수성)', () => {
  const a = account()
  const frozen = JSON.stringify([a.wallet, a.save])
  const s = runStartSession({ wallet: a.wallet, save: a.save, cid: 'korea', no: 1, now: T0, sid: 'PU' })
  runDrop({ wallet: s.wallet, session: s.session, seq: 1, now: T0 + STEP })
  assert.equal(JSON.stringify([a.wallet, a.save]), frozen)
})
