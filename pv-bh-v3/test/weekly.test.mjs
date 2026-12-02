// 주간 퀘스트 시험: 월요일 초기화 / 주 경계 / 중복 수령 / 시계 되돌리기 / 옛 저장 / 시계 보류 / 출석·광고 연결 / 보상 합계
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installViteEnv } from './_envhook.mjs'

const mem = {}
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v) },
  removeItem: (k) => { delete mem[k] },
}
installViteEnv()
const store = await import('../src/storage.js')
const W = await import('../src/weekly.js')
const A = await import('../src/attendance.js')
const DAY = 86400000
const realNow = Date.now
let now = realNow()
Date.now = () => now
const clock = await import('../src/clock.js')
// 시험용 월요일 정오(현지)를 기준으로 날짜를 옮긴다. 서버 시각을 확인한 상태로 맞춰 보류를 피한다
const d0 = new Date(realNow() + 60 * DAY)
d0.setHours(12, 0, 0, 0)
d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7)) // 그 주 월요일
const MON = d0.getTime()
const at = (n) => { now = MON + n * DAY; clock.submitServerTime(now, now) } // n=0 월요일, 6 일요일, 7 다음 월요일
const reset = () => store.update((s) => { s.coins = 0; s.weekly = { week: '', progress: {}, claimed: {}, kinds: [], days: [] }; s.attendance = { month: '', days: [], last: '', total: 0, plusDay: '', nudgeDay: '', lastBase: 0 } })
const row = (id) => W.weeklyList().find((r) => r.id === id)

test('보상 합계는 일일 7일치(280)보다 작다', () => {
  const daily7 = 7 * (3 * 10 + 10)
  assert.ok(W.WEEKLY_TOTAL < daily7, `${W.WEEKLY_TOTAL} < ${daily7}`)
  assert.equal(W.WEEKLY_DEFS.length, 6)
})

test('weekStart: 일요일은 지난 월요일, 월요일은 자기 자신', () => {
  assert.equal(W.weekStart('2026-11-09'), '2026-11-09') // 월
  assert.equal(W.weekStart('2026-11-15'), '2026-11-09') // 일
  assert.equal(W.weekStart('2026-11-16'), '2026-11-16') // 다음 월
  assert.equal(W.weekStart('2026-03-01'), '2026-02-23') // 달 경계
})

test('옛 저장(weekly 없음)·깨진 weekly 를 열어도 안전한 기본값', async () => {
  const base = JSON.parse(JSON.stringify(store.get()))
  delete base.weekly
  mem.omg_save = JSON.stringify(base)
  let n = 0
  const fresh = async () => (await import(`../src/storage.js?old=${++n}`)).load().weekly // 새 모듈 = 저장을 처음부터 다시 읽음
  let w = await fresh()
  assert.deepEqual(w, { week: '', progress: {}, claimed: {}, kinds: [], days: [] })
  base.weekly = { week: 'x', progress: { w_drop: -5, w_ads: 'a' }, claimed: { w_drop: 'yes' }, kinds: [1, 'a', 'a'], days: ['2026-11-09', 'zz'] }
  mem.omg_save = JSON.stringify(base)
  w = await fresh()
  assert.equal(w.week, '')
  assert.deepEqual(w.progress, { w_drop: 0, w_ads: 0 })
  assert.deepEqual(w.claimed, { w_drop: false })
  assert.deepEqual(w.kinds, ['a'])
  assert.deepEqual(w.days, ['2026-11-09'])
  assert.equal(store.SAVE_VERSION, 5) // 저장 버전은 올리지 않는다
})

test('진행: 집게·인형·종류·클리어·광고가 올라가고 목표에서 멈춘다', () => {
  reset(); at(0)
  for (let i = 0; i < 80; i++) W.onEvent('drop')
  assert.equal(row('w_drop').progress, 70)
  assert.ok(row('w_drop').ready)
  W.onEvent('acquire', { id: 'a' }); W.onEvent('acquire', { id: 'a' }); W.onEvent('acquire', { id: 'b' })
  assert.equal(row('w_dolls').progress, 3)
  assert.equal(row('w_kinds').progress, 2)
  W.onEvent('clear'); W.onEvent('ad')
  assert.equal(row('w_clear').progress, 1)
  assert.equal(row('w_ads').progress, 1)
})

test('받기: 코인 지급, 두 번째는 0 (중복 수령 방지)', () => {
  reset(); at(0)
  for (let i = 0; i < 70; i++) W.onEvent('drop')
  assert.equal(W.claimWeekly('w_drop'), 30)
  assert.equal(W.claimWeekly('w_drop'), 0)
  assert.equal(store.get().coins, 30)
  assert.equal(W.claimWeekly('w_dolls'), 0) // 미완료
  assert.equal(W.claimWeekly('nope'), 0)
})

test('같은 주(일요일 밤까지)는 유지, 월요일 00시가 되면 새로 시작', () => {
  reset(); at(0)
  for (let i = 0; i < 70; i++) W.onEvent('drop')
  W.claimWeekly('w_drop')
  at(6)
  assert.equal(row('w_drop').claimed, true)
  assert.equal(row('w_drop').progress, 70)
  at(7)
  assert.equal(row('w_drop').claimed, false)
  assert.equal(row('w_drop').progress, 0)
  assert.equal(store.get().weekly.kinds.length, 0)
  for (let i = 0; i < 70; i++) W.onEvent('drop')
  assert.equal(W.claimWeekly('w_drop'), 30) // 새 주에는 다시 받을 수 있다
})

test('시계를 과거로 되돌려도 초기화·재수령이 안 된다', () => {
  reset(); at(8)
  for (let i = 0; i < 70; i++) W.onEvent('drop')
  assert.equal(W.claimWeekly('w_drop'), 30)
  at(1) // 지난주로 되돌림
  assert.equal(W.ensureWeek(), false)
  assert.equal(W.claimWeekly('w_drop'), 0)
  assert.equal(row('w_drop').claimed, true)
  at(8)
})

test('시계 보류(gameDay null)에서는 주를 넘기지 않는다', () => {
  reset(); at(14)
  W.onEvent('clear')
  const wk = store.get().weekly.week
  // 서버 시각을 확인하지 않은 채 먼 미래로 → 보류
  now = MON + 40 * DAY
  clock.setOff && void 0
  assert.equal(clock.gameDay(), null)
  assert.equal(W.ensureWeek(), false)
  assert.equal(store.get().weekly.week, wk)
  assert.equal(row('w_clear').progress, 1)
})

test('출석: 같은 날 두 번은 1일, 이번 주 다른 날 합산, 월요일에 초기화', () => {
  reset(); at(70)
  assert.ok(A.claimAttendance())
  assert.equal(A.claimAttendance(), null)
  assert.equal(row('w_attend').progress, 1)
  at(71); A.claimAttendance()
  at(72); A.claimAttendance()
  assert.equal(row('w_attend').progress, 3)
  at(73); A.claimAttendance(); at(74); A.claimAttendance()
  assert.ok(row('w_attend').ready)
  assert.equal(W.claimWeekly('w_attend'), 40)
  at(77); A.claimAttendance()
  assert.equal(row('w_attend').progress, 1)
  assert.equal(row('w_attend').claimed, false)
})

test('다음 월요일까지 남은 분', () => {
  assert.equal(W.minutesToWeekReset(MON), 7 * 1440 - 12 * 60)
  assert.equal(W.minutesToWeekReset(MON + 6 * DAY), 1440 - 12 * 60)
})
