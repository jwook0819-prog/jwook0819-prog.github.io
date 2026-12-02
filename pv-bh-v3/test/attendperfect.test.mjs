// 한 달 달력 출석 시험: 매일 보상 / 7일 블록 개근 200 / 블록 중 결석 100 / 월말 개근 300 / 결석 있으면 300 없음 / 29~31일 / 월 경계 초기화 / 옛 저장 이관 / 출석 플러스 ×2 / 시계 되돌리기
// 2026-11-16 사용자 지시: 출석 하루 보상을 100코인 균일로 인상(기존 40/40/50/50/60/60 단계식 폐지), 7일 개근 보상 150→200. 월 개근 300·출석 플러스 ×2 는 그대로.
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
const A = await import('../src/attendance.js')
const realNow = Date.now
let now = realNow()
Date.now = () => now
const clock = await import('../src/clock.js')
// 시험 전용 먼 날짜(현지 정오)로 옮기고 '서버 시각을 확인한 상태'로 만든다 (시간 보상 보류에 걸리지 않게). 시험은 날짜가 앞으로만 가는 순서로 쓴다
const at = (y, m, d) => { now = new Date(y, m - 1, d, 12).getTime(); clock.submitServerTime(now, now) }
const fresh = () => store.update((s) => { s.coins = 0; s.attendance = { month: '', days: [], last: '', total: 0, plusDay: '', nudgeDay: '', lastBase: 0 } })
const claim = (y, m, list) => list.map((d) => { at(y, m, d); return A.claimAttendance() })
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

test('31일 달 전부 개근: 매일 100, 7·14·21·28일 200, 29·30일 100, 31일 100+월 300', () => {
  fresh()
  const rs = claim(2031, 1, range(1, 31))
  assert.deepEqual(rs.slice(0, 7).map((r) => r.coins), [100, 100, 100, 100, 100, 100, 200])
  for (const d of [7, 14, 21, 28]) { assert.equal(rs[d - 1].coins, 200); assert.equal(rs[d - 1].weekly, true) }
  assert.deepEqual(rs.slice(28, 30).map((r) => r.coins), [100, 100]) // 29·30일: 주간 200 없음
  assert.equal(rs[30].coins, 100 + 300)
  assert.equal(rs[30].month, true)
  assert.equal(store.get().coins, 800 * 4 + 100 + 100 + 400)
  const v = A.attendanceView()
  assert.equal(v.count, 31); assert.equal(v.missed, 0); assert.equal(v.monthGift, 'got')
})

test('블록 중 결석: 7번째 날은 100만, 200은 놓침 / 월 300도 없음 / 새 달이 되면 초기화', () => {
  // 1월 기록이 있는 상태에서 2월(28일) 시작 → 월 경계 초기화
  at(2031, 2, 1); assert.equal(A.attendanceView().count, 0) // 보기만 해도 이전 달 기록은 안 보임
  const r1 = claim(2031, 2, [1])
  assert.equal(store.get().attendance.month, '2031-02')
  assert.deepEqual(store.get().attendance.days, [1])
  assert.equal(r1[0].coins, 100)
  const before = store.get().coins
  claim(2031, 2, [2, 4, 5, 6]) // 3일 결석
  const r7 = claim(2031, 2, [7])[0]
  assert.equal(r7.coins, 100); assert.equal(r7.weekly, false)
  let v = A.attendanceView()
  assert.equal(v.missed, 1)
  assert.equal(v.cells[6].gift, 'missed')
  assert.equal(v.cells[2].state, 'missed')
  assert.equal(store.get().coins - before, 100 + 100 + 100 + 100 + 100)
  const rs = claim(2031, 2, range(8, 28)) // 8~28일 매일: 14·21일 200
  assert.equal(rs[6].coins, 200); assert.equal(rs[13].coins, 200)
  assert.equal(rs[20].coins, 200) // 28일: 주간 200 있음, 월 300은 없음
  assert.equal(rs[20].month, false)
  v = A.attendanceView()
  assert.equal(v.monthGift, 'missed'); assert.equal(v.cells[27].kind, 'month')
})

test('말일 개근 직전에는 활성(대기), 30일 달 말일 100+300, 28일 달이 아닌 29~31일 칸 수', () => {
  fresh()
  claim(2031, 4, range(1, 29))
  at(2031, 4, 30)
  const v = A.attendanceView()
  assert.equal(v.dim, 30); assert.equal(v.monthGift, 'wait'); assert.equal(v.perfect, true); assert.equal(v.reward, 100 + 300)
  assert.equal(A.claimAttendance().coins, 400)
})

test('결석이 있으면 말일 300 없음 (31일 달: 31일 100만)', () => {
  fresh()
  claim(2031, 5, range(1, 14).concat(range(16, 30)))
  const r = claim(2031, 5, [31])[0]
  assert.equal(r.coins, 100); assert.equal(r.month, false)
})

test('윤년 2월 29일 달: 말일 29일은 100+300, 22~28 블록 뒤 29일 하루만 짧은 주', () => {
  fresh()
  const rs = claim(2032, 2, range(1, 29))
  assert.equal(rs[27].coins, 200)
  assert.equal(rs[28].coins, 100 + 300)
})

test('같은 날 두 번은 한 번뿐, 시계를 되돌려도 안 받아진다', () => {
  fresh()
  at(2032, 3, 10); assert.ok(A.claimAttendance())
  assert.equal(A.claimAttendance(), null)
  at(2032, 3, 5); assert.equal(A.claimAttendance(), null)
  assert.equal(store.get().coins, 100)
  assert.deepEqual(store.get().attendance.days, [10])
})

test('옛 저장(연속식·누적식) 이관: 이번 달 기록이 없으면 빈 달력, 폭탄·중복 지급 없음', () => {
  fresh()
  at(2032, 4, 10)
  // 지난달에 받은 옛 기록: 이번 달은 빈 달력에서 시작
  store.update((s) => { s.attendance.last = '2032-03-30' })
  let v = A.attendanceView()
  assert.equal(v.count, 0); assert.equal(v.can, true)
  assert.equal(A.claimAttendance().coins, 100) // 10일 = 둘째 주 3번째 칸
  assert.deepEqual(store.get().attendance.days, [10])
  // 옛 저장에서 이번 달에 이미 받은 날(어제·오늘)은 받은 날로 인정, 오늘 또 받을 수는 없음
  fresh()
  at(2032, 4, 12)
  store.update((s) => { s.attendance.last = '2032-04-12' })
  v = A.attendanceView()
  assert.equal(v.can, false); assert.deepEqual(v.cells.filter((c) => c.state === 'got').map((c) => c.d), [12])
  assert.equal(A.claimAttendance(), null)
  assert.equal(store.get().coins, 0)
})

test('옛 세이브(next·streak·perfect·brokenSeen 있음, 달력 항목 없음)도 열리고 새 구조로 채워진다', async () => {
  fresh()
  store.save()
  const key = Object.keys(mem).find((k) => /^omg_save(_test)?$/.test(k))
  const old = JSON.parse(mem[key])
  for (const k of ['month', 'days', 'lastBase']) delete old.attendance[k]
  Object.assign(old.attendance, { next: 5, streak: 4, perfect: true, brokenSeen: '2030-01-01', last: '2032-01-05' })
  mem[key] = JSON.stringify(old)
  const store2 = await import('../src/storage.js?old')
  const a2 = store2.get().attendance
  assert.equal(a2.month, ''); assert.deepEqual(a2.days, []); assert.equal(a2.lastBase, 0)
  for (const k of ['next', 'streak', 'perfect', 'brokenSeen']) assert.equal(a2[k], undefined)
  assert.equal(a2.last, '2032-01-05')
})

test('출석 플러스: 보상 ×2 (주간 400), 오늘 받은 뒤 구매하면 차액만 한 번', () => {
  fresh()
  store.saveValue('iap', { attendancePlus: true })
  const rs = claim(2032, 5, range(1, 7))
  assert.deepEqual(rs.map((r) => r.coins), [200, 200, 200, 200, 200, 200, 400])
  assert.equal(A.attendanceView().weekBonus, 400)
  store.saveValue('iap', { attendancePlus: false })
  // 플러스 없이 8일(100) 받은 뒤 플러스 → 차액 100, 두 번째는 0
  at(2032, 5, 8); assert.equal(A.claimAttendance().coins, 100)
  const c = store.get().coins
  store.saveValue('iap', { attendancePlus: true })
  assert.equal(A.topUpAttendancePlus(), 100); assert.equal(A.topUpAttendancePlus(), 0)
  assert.equal(store.get().coins, c + 100)
  store.saveValue('iap', { attendancePlus: false })
})

test('플러스 차액: 주간 200 받은 날은 200, 월 개근 날은 300 포함', () => {
  fresh()
  claim(2032, 6, range(1, 7))
  const c = store.get().coins
  store.saveValue('iap', { attendancePlus: true })
  assert.equal(A.topUpAttendancePlus(), 200)
  assert.equal(store.get().coins, c + 200)
  store.saveValue('iap', { attendancePlus: false })
})

test('29~31일은 주간 200이 없고 마지막 짧은 주도 매일 100', () => {
  fresh()
  const rs = claim(2032, 7, range(1, 31))
  assert.deepEqual([rs[28].coins, rs[29].coins, rs[30].coins], [100, 100, 400])
  assert.equal(A.attendanceView().cells[28].kind, null)
})

test.after(() => { Date.now = realNow })
