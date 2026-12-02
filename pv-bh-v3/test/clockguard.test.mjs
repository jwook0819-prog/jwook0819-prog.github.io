// 시간 보상 보호(clock.js 9-1장) 시험: 가짜 시각·단조 시계·저장소를 주입해 QA 시험 항목 1~12 를 자동으로 확인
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
const C = await import('../src/clock.js')
const { createClock, DRIFT_MAX, KEY, localDay } = C
const { recoverFutureRecords } = await import('../src/clockRecover.js')
const nf = await import('../src/noticeFetch.js')
const store = await import('../src/storage.js')
const eco = await import('../src/economy.js')
const att = await import('../src/attendance.js')
const sync = await import('../src/clockSync.js')

const MIN = 60 * 1000
const H = 3600 * 1000
const D = 24 * H
const T0 = Date.UTC(2026, 10, 24, 3, 0, 0) // 서버 시각 예시 (2026-11-24 12:00 KST)

// 가짜 환경: dev = 기기 시계(조작 가능), perf = 단조 시계(절전 중 멈춤)
function mk(devStart = T0, mem2 = {}) {
  const f = { dev: devStart, perf: 1000 }
  const storage = { getItem: (k) => (k in mem2 ? mem2[k] : null), setItem: (k, v) => { mem2[k] = String(v) } }
  const clock = createClock({ now: () => f.dev, perf: () => f.perf, storage })
  return {
    f, mem2, clock,
    tick(ms) { f.dev += ms; f.perf += ms }, // 실제 시간 경과
    setDev(ms) { f.dev = ms }, // 기기 시계만 조작
    sleep(ms) { f.dev += ms }, // 절전: 단조 시계는 안 흐름
    online(server = f.dev) { return clock.submitServerTime(server, f.dev, f.perf) }, // 서버 시각 수신
  }
}
const reload = (e, dev) => createClock({ now: () => dev, perf: () => 1, storage: { getItem: (k) => e.mem2[k] ?? null, setItem: () => {} } })

test('1. 정상 시계 온라인: 기기 시각 그대로 (한 글자도 다르지 않음)', () => {
  const e = mk()
  assert.equal(e.clock.gameNow(), e.f.dev) // 첫 실행, 확인 전
  e.online()
  for (let i = 0; i < 30; i++) {
    e.tick(7 * MIN)
    assert.equal(e.clock.gameNow(), e.f.dev)
  }
  assert.equal(e.clock.gameDay(), localDay(e.f.dev))
  assert.equal(e.clock.holdReason(), null)
})

test('1b. 시계를 30분 이내로 빠르게/느리게 맞춰 써도 기기 시각 그대로 (H2)', () => {
  const e = mk()
  e.online(e.f.dev - 20 * MIN)
  assert.equal(e.clock.gameNow(), e.f.dev)
  const e2 = mk()
  e2.online(e2.f.dev + 25 * MIN)
  assert.equal(e2.clock.gameNow(), e2.f.dev)
})

test('2. 온라인 + 시계 +1일 / +8시간: 확인 전엔 보류, 확인 뒤엔 실제 시각 (추가 지급 없음)', () => {
  for (const jump of [D, 8 * H]) {
    const e = mk()
    e.online()
    e.tick(5 * MIN)
    const trueNow = e.f.dev
    e.setDev(e.f.dev + jump)
    assert.equal(e.clock.gameNow(), null) // 세션이 깨짐 → 재확인 중 앞선 시계는 보류
    assert.equal(e.clock.takeSyncRequest(), true)
    e.online(trueNow + 1000) // 재확인 성공: 서버는 실제 시각을 준다
    assert.ok(Math.abs(e.clock.gameNow() - (trueNow + 1000)) < 5)
    assert.equal(e.clock.gameDay(), localDay(trueNow + 1000))
    e.tick(10 * MIN) // 이후에도 기기 시계가 앞선 채로 계속 실제 시각
    assert.ok(e.clock.gameNow() < trueNow + 30 * MIN)
  }
})

test('2b. 온라인 + 시계를 크게 뒤로: 실제 시각으로 계산 (H3)', () => {
  const e = mk()
  e.online()
  e.setDev(e.f.dev - 3 * D)
  assert.equal(e.clock.gameNow(), null) // 깨진 직후엔 확인 대기
  e.online(T0 + 1000)
  assert.ok(e.clock.gameNow() >= T0)
})

test('3. 비행기 모드 + 하루씩 3번 앞으로: 3일치 지급, 4일째 보류, 복귀 후 당겨 받은 만큼 대기', () => {
  const e = mk(T0)
  e.clock.submitLowerBound(T0, 'exp') // 마지막으로 확인한 시각 = T0, 이후 오프라인
  for (let d = 1; d <= 3; d++) {
    e.setDev(T0 + d * D)
    assert.equal(e.clock.gameNow(), T0 + d * D, `${d}일째`)
  }
  e.setDev(T0 + 3 * D + 1)
  assert.equal(e.clock.gameNow(), null)
  assert.equal(e.clock.holdReason(), 'net')
  e.online(T0 + 5 * MIN) // 온라인 복귀: 실제 시각
  assert.ok(e.clock.gameNow() < T0 + D)
  assert.ok(e.clock.gameDay() <= localDay(T0 + 3 * D)) // 오늘 <= 마지막 수령일 → 출석을 받을 수 없다
})

test('4/5. 충전 앞 -> 뒤 -> 앞, 꽉 찬 상태에서 뒤로 -> 사용 -> 원래 시각: 추가 충전 없음', () => {
  store.update((s) => { s.coins = 0; s.lastRefill = T0 })
  assert.equal(eco.applyRefill(T0 + 8 * H), 40)
  store.update((s) => { s.coins = 0 })
  for (let i = 0; i < 3; i++) {
    assert.equal(eco.applyRefill(T0), 0)
    assert.equal(eco.applyRefill(T0 + 8 * H), 0)
  }
  store.update((s) => { s.coins = 40; s.lastRefill = T0 })
  eco.applyRefill(T0 + 8 * H)
  eco.applyRefill(T0)
  store.update((s) => { s.coins = 0 })
  assert.equal(eco.applyRefill(T0 + 8 * H), 0)
})

test('economy: gameNow 가 null 이면 충전하지 않고 기준도 그대로, 표시용 남은 시간은 null', () => {
  store.update((s) => { s.coins = 5; s.lastRefill = T0 })
  assert.equal(eco.applyRefill(null), 0)
  assert.equal(store.get().lastRefill, T0)
  assert.equal(eco.secondsToNext(null), null)
  assert.equal(eco.secondsUntil(20, null), null)
})

test('6. 미래(2030) 기록 복구: 5일 넘게 미래만 되돌리고 가까운 미래는 그대로', () => {
  const rec = {
    lastRefill: Date.UTC(2030, 0, 1),
    attendance: { last: '2030-01-01', plusDay: '2030-01-01', nudgeDay: '2030-01-01' },
    questsDate: '2030-01-01',
    adsDate: '2030-01-01',
  }
  const changed = recoverFutureRecords(rec, T0)
  assert.equal(changed.length, 6)
  assert.equal(rec.lastRefill, T0)
  assert.equal(rec.attendance.last, localDay(T0 - D)) // 오늘 바로 받을 수 있게
  assert.equal(rec.attendance.plusDay, '')
  assert.equal(rec.questsDate, '')
  assert.equal(rec.adsDate, '')
  const near = { lastRefill: T0 + 3 * D, attendance: { last: localDay(T0 + 3 * D), plusDay: '', nudgeDay: '' }, questsDate: localDay(T0 + 3 * D), adsDate: localDay(T0 + 3 * D) }
  assert.deepEqual(recoverFutureRecords(near, T0), [])
  assert.equal(near.lastRefill, T0 + 3 * D)
})

test('6b. recoverNow: 저장·광고 키를 복구하고 코인은 건드리지 않는다, 오늘 출석 가능', () => {
  const now = Date.now()
  store.update((s) => {
    s.coins = 123
    s.lastRefill = Date.UTC(2030, 0, 1)
    s.attendance.last = '2030-01-01'
    s.attendance.plusDay = '2030-01-01'
    s.quests.date = '2030-01-01'
  })
  mem['omg.ads'] = JSON.stringify({ first: 1, date: '2030-01-01', coinAds: 10, totalAds: 12 })
  const changed = sync.recoverNow(now)
  assert.equal(changed.length, 5)
  const s = store.get()
  assert.equal(s.coins, 123)
  assert.equal(s.lastRefill, now)
  assert.equal(att.canClaimAttendance(), true)
  assert.equal(JSON.parse(mem['omg.ads']).date, '')
})

test('H1 출석: 정상 시계에서는 하루 1회, 같은 날 두 번째는 받을 수 없다', () => {
  store.update((s) => { s.attendance.last = ''; s.attendance.plusDay = ''; s.attendance.month = ''; s.attendance.days = []; s.coins = 0 })
  const r = att.claimAttendance()
  assert.ok(r && r.coins >= 40)
  assert.equal(att.claimAttendance(), null)
  assert.equal(att.attendanceView().hold, null)
  assert.equal(att.todayStr(), localDay(Date.now()))
})

test('7. 8시간 절전 후 복귀: 확인 전엔 앞선 시계 보류, 확인되면 정상, 오프라인이면 기기 시각 (멈추지 않음)', () => {
  const setup = () => {
    const e = mk()
    e.online()
    e.tick(10 * MIN)
    e.sleep(8 * H) // 기기 시계만 8시간 흐름 (실제로 8시간 지남)
    return e
  }
  const e = setup()
  assert.equal(e.clock.gameNow(), null) // 잠깐 확인 대기
  assert.equal(e.clock.holdReason(), null) // 안내 문구는 띄우지 않는다
  assert.equal(e.clock.takeSyncRequest(), true)
  const e2 = setup()
  assert.equal(e2.clock.gameNow(), null)
  e2.online(e2.f.dev)
  assert.equal(e2.clock.gameNow(), e2.f.dev)
  const e3 = setup()
  assert.equal(e3.clock.gameNow(), null)
  e3.clock.endSync() // 확인 실패(오프라인)
  assert.equal(e3.clock.gameNow(), e3.f.dev)
})

test('8. 시간대 변경은 에포크 시각에 영향 없음 (gameNow 는 UTC ms)', () => {
  const e = mk()
  e.online()
  const a = e.clock.gameNow()
  const old = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  const b = e.clock.gameNow()
  if (old === undefined) delete process.env.TZ
  else process.env.TZ = old
  assert.equal(a, b)
})

test('9. 공지·RevenueCat 모두 막힘: 72시간 안 정상, 이후 보류(이유 net), 시계가 뒤면 이유 clock', () => {
  const e = mk()
  e.clock.submitLowerBound(T0 + 1000, 'rc')
  e.setDev(T0 + 1000 + 71 * H)
  assert.equal(e.clock.gameNow(), e.f.dev)
  e.setDev(T0 + 1000 + 73 * H)
  assert.equal(e.clock.gameNow(), null)
  assert.equal(e.clock.holdReason(), 'net')
  e.setDev(T0 + 1000 - 31 * MIN)
  assert.equal(e.clock.gameNow(), null)
  assert.equal(e.clock.holdReason(), 'clock')
  e.setDev(T0 + 1000 - 29 * MIN)
  assert.equal(e.clock.gameNow(), e.f.dev)
})

test('10. 첫 실행부터 오프라인: 첫 실행 기기 시각 기준 72시간, 재시작해도 유지', () => {
  const e = mk()
  const first = e.f.dev
  e.setDev(first + 71 * H)
  assert.equal(e.clock.gameNow(), e.f.dev)
  e.setDev(first + 73 * H)
  assert.equal(e.clock.gameNow(), null)
  e.setDev(first - 40 * MIN)
  assert.equal(e.clock.holdReason(), 'clock')
  assert.equal(reload(e, first + 73 * H).gameNow(), null)
})

test('11. 원격 끄기(guard:false): 기기 시각 그대로, 저장되어 다음 실행에도 유지, 필드가 없어지면 복귀', () => {
  const e = mk()
  e.clock.submitLowerBound(T0, 'exp')
  e.setDev(T0 + 30 * D)
  assert.equal(e.clock.gameNow(), null)
  e.clock.setOff(true)
  assert.equal(e.clock.gameNow(), e.f.dev)
  assert.equal(reload(e, e.f.dev).gameNow(), e.f.dev)
  sync.feedClock({ data: { notices: [], clock: { guard: false } }, dateMs: NaN, lowerMs: NaN, devAt: 0, perfAt: 0 })
  assert.equal(C.clockSnapshot().off, true)
  sync.feedClock({ data: { notices: [] }, dateMs: NaN, lowerMs: NaN, devAt: 0, perfAt: 0 })
  assert.equal(C.clockSnapshot().off, false)
})

test('12. 앱 안 데이터 초기화(storage.reset)에도 omg_clock_v1 은 유지된다', () => {
  mem[KEY] = JSON.stringify({ floor: 5, firstDev: 5, rcMax: 0, lastSync: 0 })
  store.reset()
  assert.equal(JSON.parse(mem[KEY]).floor, 5)
})

test('서버 시각 거부 조건: 숫자 아님·2026 이전·floor 보다 1분 넘게 과거·터무니없는 미래 하한', () => {
  const e = mk()
  assert.equal(e.online(NaN), false)
  assert.equal(e.online(Date.UTC(2025, 5, 1)), false)
  assert.equal(e.online(T0), true)
  assert.equal(e.online(T0 - 2 * MIN), false)
  assert.equal(e.online(T0 - 30 * 1000), true)
  assert.equal(e.clock.submitLowerBound(e.f.dev + 800 * D, 'rc'), false)
})

test('하한은 내려가지 않고 floor 가 저장된다 (rcMax 별도 기록)', () => {
  const e = mk()
  e.clock.submitLowerBound(T0 + H, 'rc')
  e.clock.submitLowerBound(T0, 'rc')
  const snap = e.clock.snapshot()
  assert.equal(snap.floor, T0 + H)
  assert.equal(snap.rcMax, T0 + H)
  assert.equal(JSON.parse(e.mem2[KEY]).floor, T0 + H)
})

test('세션 유지 조건: 기기·단조 시계 차이가 DRIFT_MAX 이내면 유지', () => {
  const e = mk()
  e.online()
  e.tick(10 * MIN)
  e.f.dev += DRIFT_MAX - 1000
  assert.notEqual(e.clock.gameNow(), null)
  assert.equal(e.clock.takeSyncRequest(), false)
  e.f.dev += 3000
  e.clock.gameNow()
  assert.equal(e.clock.takeSyncRequest(), true)
})

test('noticeFetch: 헤더 찾기·Date 파싱·Expires 하한', () => {
  assert.equal(nf.headerOf({ DATE: 'x', 'Content-Type': 'y' }, 'date'), 'x')
  assert.equal(nf.headerOf(new Headers({ Expires: 'z' }), 'expires'), 'z')
  assert.equal(nf.parseDateHeader('Tue, 24 Nov 2026 03:00:00 GMT'), T0)
  assert.ok(Number.isNaN(nf.parseDateHeader('')))
  const exp = new Date(T0 + 600 * 1000).toUTCString()
  assert.equal(nf.lowerFromCache(new Headers({ expires: exp, 'cache-control': 'max-age=600' })), T0)
  assert.ok(Number.isNaN(nf.lowerFromCache(new Headers({ expires: exp, 'cache-control': 'max-age=86400' }))))
  assert.ok(Number.isNaN(nf.lowerFromCache(new Headers({}))))
})

test('quests: 명시한 날짜는 그대로 쓰고 기본값은 게임 시각', async () => {
  const Q = await import('../src/quests.js')
  store.update((s) => { s.quests.date = '2026-01-01' })
  Q.ensureToday(new Date(2026, 5, 1))
  assert.equal(store.get().quests.date, '2026-06-01')
  assert.equal(Q.localDate(new Date(2026, 5, 2)), '2026-06-02')
  assert.equal(Q.localDate(), localDay(Date.now()))
})

// ---- QA 지적 수정 시험 ----
test('QA1. floor 가 있는 채로 켠 직후: 확인 전엔 +30분까지만, 성공하면 서버 규칙, 실패하면 72시간 규칙', () => {
  const e = mk()
  e.online() // floor = T0 가 저장됨
  const reloadAt = (dev) => createClock({ now: () => dev, perf: () => 1, storage: { getItem: (k) => e.mem2[k] ?? null, setItem: () => {} } })
  // 정상 시계(재시작이 30분 안): 영향 없음
  assert.equal(reloadAt(T0 + 10 * MIN).gameNow(), T0 + 10 * MIN)
  // 기기 시계 +24h: 첫 확인 전에는 보류
  const a = reloadAt(T0 + D)
  assert.equal(a.gameNow(), null)
  assert.equal(a.holdReason(), null) // 잠깐 확인 중이라 안내는 띄우지 않는다
  // 확인 실패(타임아웃 포함) -> 72시간 규칙
  a.endSync()
  assert.equal(a.gameNow(), T0 + D)
  // 확인 성공 -> 서버 규칙(실제 시각 T0+1분)
  const b = reloadAt(T0 + D)
  assert.equal(b.gameNow(), null)
  assert.equal(b.submitServerTime(T0 + MIN, T0 + D, 1), true)
  b.endSync()
  assert.equal(b.gameNow(), T0 + MIN)
  // 확인 실패 후에도 72시간을 넘는 시계는 보류
  const c = reloadAt(T0 + 4 * D)
  c.endSync()
  assert.equal(c.gameNow(), null)
  // floor 가 없는 첫 설치는 확인 중 상태가 아니다 (firstDev 기준 72시간)
  const f = mk()
  f.setDev(f.f.dev + 2 * D)
  assert.equal(f.clock.gameNow(), f.f.dev)
})

test('QA3. 공지 요청 실패는 시계 확인과 공지 확인이 하나로 공유한다 (요청 1회)', async () => {
  let calls = 0
  globalThis.fetch = async () => { calls++; throw new Error('offline') }
  const first = await nf.fetchNoticeRaw({ reuse: false }) // 시계 확인
  const second = await nf.fetchNoticeRaw() // 공지 확인
  assert.equal(first, null)
  assert.equal(second, null)
  assert.equal(calls, 1)
  // 동시에 불러도 요청은 하나
  await new Promise((r) => setTimeout(r, 0))
  const [x, y] = await Promise.all([nf.fetchNoticeRaw({ reuse: false }), nf.fetchNoticeRaw()])
  assert.equal(x, y)
  assert.equal(calls, 2)
})

test('QA4. 안내 문구는 짧다 (한국어 14자, 영어 24자 이내)와 긴 문구 키가 있다', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../src/ui/i18n.js', import.meta.url), 'utf8')
  const vals = [...src.matchAll(/^\s*(clockNet|clockFix|clockNetLong|clockFixLong): '([^']*)'/gm)].map((m) => [m[1], m[2]])
  assert.equal(vals.length, 8)
  for (const [k, v] of vals) {
    const ko = /[가-힣]/.test(v)
    if (k.endsWith('Long')) assert.ok(v.length > 14)
    else assert.ok(v.length <= (ko ? 14 : 24), `${k} ${v}`)
  }
})

test('사소. floor 는 정수로 저장된다', () => {
  const e = mk()
  e.clock.submitLowerBound(T0 + 0.5, 'rc')
  e.clock.submitServerTime(T0 + 1000.7, e.f.dev, e.f.perf)
  assert.ok(Number.isInteger(e.clock.snapshot().floor))
  assert.ok(Number.isInteger(JSON.parse(e.mem2[KEY]).floor))
})

test('홈 재시도: 확인 시도가 끝나면 구독자에게 한 번 알리고, 구독 해제하면 알리지 않는다', async () => {
  globalThis.fetch = async () => { throw new Error('offline') }
  let n = 0
  const off = sync.onSyncDone(() => n++)
  sync.syncClock(true)
  await new Promise((r) => setTimeout(r, 50))
  assert.equal(n, 1) // 실패해도 시도가 끝나 보류가 풀렸으면(기본 시계는 정상) 한 번
  off()
  sync.syncClock(true)
  await new Promise((r) => setTimeout(r, 50))
  assert.equal(n, 1)
})
