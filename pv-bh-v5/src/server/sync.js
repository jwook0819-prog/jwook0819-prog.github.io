// 서버 응답 → 기기 캐시(storage.js) 반영 + 정산 재시도 큐 + 앱 시작 연결(initServer).
// 서버 모드에서 코인·별·나라 클리어·유지 개수·이어 센 판 수는 서버 값이 정본이고, 기기 저장은 '마지막으로 본 값'을 보여 주는 캐시다.
import * as store from '../storage.js?v=15'
import { COUNTRY_IDS, STAGES_PER_COUNTRY } from '../storage.js?v=15'
import { isUnlimited } from '../testMode.js?v=15'
import { FB_PROJECT_ID } from './config.js?v=15'
import * as api from './api.js?v=15'
import { srv } from './state.js?v=15'
import { applyWalletExtras } from './entitlements.js?v=15'
import { ServerError } from './http.js?v=15'

const clone = (o) => JSON.parse(JSON.stringify(o))
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)

// 서버 잔액을 표시용 지갑에 반영. 지갑 표시 = 서버 잔액 - 기계에 넣어 둔(아직 서버가 안 받은) 코인.
// rev 가 지금까지 본 것보다 작은 응답(오래된·재생 응답)은 무시한다
function setServerCoins(coins, rev, force = false, lastRefill = NaN) {
  if (!Number.isFinite(coins)) return
  if (Number.isFinite(rev)) {
    if (!force && rev < srv.rev) return
    srv.rev = rev
  }
  if (isUnlimited() && !force) return // 테스트 서버 무제한: 지갑 표시는 고정, 서버도 차감하지 않는다
  store.update((s) => {
    s.coins = Math.max(0, Math.floor(coins) - (force ? 0 : s.inserted))
    if (Number.isFinite(lastRefill)) s.lastRefill = lastRefill // 시간 충전 기준은 서버 값 (기기 쪽 충전 표시는 낙관적 계산일 뿐)
  })
}

// ---- 퀘스트·도감·보상 수령 상태 (서버 값이 정본, 기기는 캐시) ----
function applyQuests(q) {
  if (!isObj(q)) return
  store.update((s) => {
    const mine = s.quests
    mine.date = typeof q.date === 'string' ? q.date : mine.date
    if (Array.isArray(q.daily)) mine.daily = q.daily.map(String)
    if (Array.isArray(q.progress)) mine.progress = [0, 1, 2].map((i) => Math.max(0, Math.floor(q.progress[i]) || 0))
    if (Array.isArray(q.claimed)) mine.claimed = [0, 1, 2, 3].map((i) => q.claimed[i] === true)
    if (Array.isArray(q.kinds)) mine.kinds = q.kinds.map(String)
    if (isObj(q.achievements)) for (const k of Object.keys(mine.achievements)) mine.achievements[k] = Math.max(0, Math.floor(q.achievements[k]) || 0)
  })
}
function applyDex(dex) {
  if (!isObj(dex)) return
  store.update((s) => {
    for (const [id, c] of Object.entries(dex)) {
      const count = isObj(c) ? Math.floor(c.count) || 0 : 0
      if (count <= 0) continue
      const shards = Math.max(0, Math.floor(c.shards) || 0)
      const mine = s.collection[id]
      if (mine && mine.count > 0) {
        mine.count = count // NEW·seen 표시는 기기 값 유지
        mine.shards = shards
      } else s.collection[id] = { count, shards, enhance: 0, seen: true, new: false }
    }
  })
}
// 수령 응답·정산 응답의 저장 일부: 퀘스트·도감·세트/나라 보상 수령 여부
function applyClaimSave(sv) {
  if (!isObj(sv)) return
  applyQuests(sv.quests)
  applyDex(sv.dex)
  store.update((s) => {
    for (const cid of COUNTRY_IDS) {
      if (isObj(sv.dexClaimed)) s.dexClaimed[cid] = sv.dexClaimed[cid] === true
      const c = sv.countries && sv.countries[cid]
      if (isObj(c) && s.countries[cid]) s.countries[cid].rewarded = c.cleared === true && c.rewarded === true
    }
  })
}

// ---- 앱 시작 응답 ----
export function applyBootstrap(r) {
  const w = r.wallet
  const sv = r.save
  srv.rev = Number.isFinite(r.rev) ? r.rev : srv.rev
  store.update((s) => {
    if (w) {
      s.coins = Math.max(0, Math.floor(w.coins) || 0)
      s.inserted = 0
      if (Number.isFinite(w.lastRefill)) s.lastRefill = w.lastRefill
    }
    if (!sv) return
    for (const cid of COUNTRY_IDS) {
      const st = sv.stars && sv.stars[cid]
      if (Array.isArray(st)) s.progress[cid].stars = Array.from({ length: STAGES_PER_COUNTRY }, (_, i) => Math.max(0, Math.min(3, Math.floor(st[i]) || 0)))
      const c = sv.countries && sv.countries[cid]
      if (isObj(c)) {
        const mine = s.countries[cid]
        mine.cleared = c.cleared === true
        mine.clearedAt = Number(c.clearedAt) || 0
        mine.rewarded = mine.cleared && c.rewarded === true // 나라 보상 수령은 서버 값이 정본
        mine.stamp = mine.cleared && mine.stamp // 여권 도장 연출을 봤는지는 화면 표시용이라 기기 값 (새 기기에서는 연출을 한 번 더 본다)
      }
      if (sv.stageKept && isObj(sv.stageKept[cid])) s.stageKept[cid] = clone(sv.stageKept[cid])
      if (sv.stagePlays && isObj(sv.stagePlays[cid])) s.stagePlays[cid] = clone(sv.stagePlays[cid])
    }
    if (isObj(sv.stats)) {
      s.stats.plays = Math.max(s.stats.plays, Number(sv.stats.plays) || 0)
      s.stats.dolls = Math.max(s.stats.dolls, Number(sv.stats.dolls) || 0)
    }
  })
  applyWalletExtras(w) // 광고 제거 소유·오늘 남은 광고 횟수
  applyQuests(sv.quests)
  applyDex(sv.dex)
  store.update((s) => {
    for (const cid of COUNTRY_IDS) if (isObj(sv.dexClaimed)) s.dexClaimed[cid] = sv.dexClaimed[cid] === true
  })
}

// ---- 입장 응답: 서버가 알려 준 유지 개수·이어 센 판 수로 캐시를 맞춘다 ----
export function applyStartSession(r) {
  setServerCoins(r.coins, r.rev, false, r.lastRefill)
  store.update((s) => {
    const hasKept = isObj(r.kept) && Object.keys(r.kept).length > 0
    if (hasKept) {
      s.stageKept[r.cid][r.no] = clone(r.kept)
      s.stagePlays[r.cid][r.no] = r.basePlays || 0
    } else {
      delete s.stageKept[r.cid][r.no]
      delete s.stagePlays[r.cid][r.no]
    }
  })
}

// ---- 내리기(판 결제) 응답. payPlay 로 투입 코인을 줄인 뒤에 부른다 ----
export function applyDrop(r) {
  setServerCoins(r.coins, r.rev, false, r.lastRefill)
}

// ---- 정산 응답 ----
export function applySettle(r) {
  setServerCoins(r.coins, r.rev, false, r.lastRefill)
  if (!r.replay) {
    // 재생 응답은 오래된 값일 수 있어 진행 상태는 건드리지 않는다
    applyQuests(r.quests)
    applyDex(r.dex)
  }
  store.update((s) => {
    const k = s.progress[r.cid]
    if (Number.isFinite(r.stars) && r.stars > k.stars[r.no - 1]) k.stars[r.no - 1] = r.stars
    if (r.cleared) {
      delete s.stageKept[r.cid][r.no]
      delete s.stagePlays[r.cid][r.no]
    } else if (isObj(r.kept) && Object.keys(r.kept).length) {
      s.stageKept[r.cid][r.no] = clone(r.kept)
      s.stagePlays[r.cid][r.no] = r.plays || 0
    } else {
      delete s.stageKept[r.cid][r.no]
      delete s.stagePlays[r.cid][r.no]
    }
  })
}

// ---------------------------------------------------------------------------
// 정산 재시도 큐 (localStorage): { open, queue }
//  - open  : 지금 진행 중인 세션이 뽑은 목록. 인형을 뽑을 때마다 기록 → 정산 없이 앱이 꺼져도 다음 실행 때 '나가기' 정산으로 보낸다
//  - queue : 보내지 못한 정산 [{sid, cid, no, acquired, exit}]. 서버가 세션 ID 로 멱등 처리하므로 다시 보내도 중복되지 않는다
// 정산은 bootstrap(활성 세션 정리)·다음 입장(이전 세션 교체)보다 먼저 보내야 한다.
// ---------------------------------------------------------------------------
const QKEY = `omg.settleq.${FB_PROJECT_ID}`
function readQ() {
  try {
    const o = JSON.parse(localStorage.getItem(QKEY))
    if (isObj(o)) return { open: isObj(o.open) ? o.open : null, queue: Array.isArray(o.queue) ? o.queue : [] }
  } catch {
    // 없거나 깨짐
  }
  return { open: null, queue: [] }
}
function writeQ(q) {
  try {
    localStorage.setItem(QKEY, JSON.stringify(q))
  } catch {
    // 저장 실패는 무시
  }
}

// 진행 중 세션 기록 (rec = {sid,cid,no,acquired:[...]}), 끝나면 null
export function trackOpen(rec) {
  const q = readQ()
  q.open = rec ? { sid: rec.sid, cid: rec.cid, no: rec.no, acquired: rec.acquired.slice(), grab: rec.grab || 0 } : null
  writeQ(q)
}

// 정산을 큐에 넣는다 (진행 중 기록은 닫는다)
export function queueSettle(item) {
  const q = readQ()
  if (q.open && q.open.sid === item.sid) q.open = null
  if (!q.queue.some((x) => x.sid === item.sid)) q.queue.push({ sid: item.sid, cid: item.cid, no: item.no, acquired: item.acquired.slice(), exit: !!item.exit, grab: item.grab || 0 })
  writeQ(q)
}

let flushing = null
// 큐를 순서대로 보낸다. 연결이 안 되면 멈추고 남겨 둔다. 서버가 거절한 항목(세션 교체·만료 등)은 버린다. 남은 개수를 돌려준다
export function flushQueue() {
  if (flushing) return flushing
  flushing = (async () => {
    const q0 = readQ()
    if (q0.open) {
      queueSettle({ ...q0.open, exit: true })
    }
    for (;;) {
      const q = readQ()
      if (!q.queue.length) return 0
      const it = q.queue[0]
      try {
        const r = await api.settle(it.sid, it.acquired, it.exit, it.grab)
        applySettle(r)
      } catch (e) {
        if (e.code === 'offline') return q.queue.length
        console.warn('정산 재전송을 서버가 거절해 버립니다:', it.sid, e.code)
      }
      const q2 = readQ()
      q2.queue = q2.queue.filter((x) => x.sid !== it.sid)
      writeQ(q2)
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

// ---------------------------------------------------------------------------
// 앱 시작 연결: 밀린 정산 전송 → bootstrap → 캐시 반영. 실패하면 srv.ready=false (캐시로 표시만, 코인 행동은 막는다)
// 오류를 던지지 않는다. 동시에 여러 번 불러도 한 번만 실행.
// ---------------------------------------------------------------------------
let starting = null
let clientVer = '0.0.0'
export function initServer(clientVersion) {
  clientVer = clientVersion || clientVer
  if (starting) return starting
  starting = (async () => {
    try {
      const left = await flushQueue()
      if (left > 0) return srv // 아직 연결이 안 됨: bootstrap 이 활성 세션을 지우기 전에 정산부터 보내야 한다
      const r = await api.bootstrap(clientVersion)
      srv.blocked = r.blocked || null
      srv.notice = r.config ? r.config.notice : null
      srv.testUnlimited = r.testUnlimited === true
      if (r.wallet || r.save) applyBootstrap(r)
      srv.ready = !r.blocked && !!r.wallet
      if (srv.ready) claimPendingCountries() // 나라 클리어 보상을 못 받은 채 끝난 경우 자동 수령 (기다리지 않음)
    } catch (e) {
      srv.ready = false
      console.warn('서버 시작 연결 실패:', e.code || e)
    }
    return srv
  })().finally(() => {
    starting = null
  })
  return starting
}
// ---------------------------------------------------------------------------
// 보상 수령 (퀘스트·업적·도감 세트·나라 클리어): 서버가 저장된 값으로 조건을 다시 계산해 1회 지급한다.
// name = claimQuest | claimQuestBonus | claimAchievement | claimDexSet | claimCountry. 응답 { reward, already, coins, ... } 를 캐시에 반영해 돌려준다.
// 연결이 안 되면 ServerError('offline'), 점검 중이면 'blocked'. 못 보낸 정산이 있으면 먼저 보낸다(진행 값이 서버에 있어야 하므로).
// ---------------------------------------------------------------------------
export function applyClaim(r) {
  setServerCoins(r.coins, r.rev, false, r.lastRefill)
  applyClaimSave(r.save)
}

export async function claim(name, data = {}) {
  if (!srv.ready) {
    await initServer(clientVer)
    if (!srv.ready) throw new ServerError(srv.blocked ? 'blocked' : 'offline')
  }
  if ((await flushQueue()) > 0) throw new ServerError('offline')
  let r
  try {
    r = await api.claim(name, data)
  } catch (e) {
    if (e.code === 'not-ready' || e.code === 'quest-not-today' || e.code === 'tier-order') refreshState().catch(() => {}) // 기기 표시가 서버와 어긋났다: 서버 상태로 맞춘다
    throw e
  }
  applyClaim(r)
  return r
}

// 서버 상태(새 날 처리·충전 포함)를 받아 캐시를 맞춘다. 코인 지급 없음
export async function refreshState() {
  applyClaim(await api.claim('questState'))
}

let lastRefresh = 0
// 자정이 지난 뒤 퀘스트 목록을 새로 받는다 (최대 60초에 한 번, 연결이 안 되면 조용히 포기)
export function refreshQuests() {
  const now = Date.now()
  if (!srv.ready || now - lastRefresh < 60000) return
  lastRefresh = now
  refreshState().catch(() => {})
}

let claimingCountries = false
// 보스를 클리어했는데 나라 보상을 못 받은 나라가 있으면 수령 (연출 중 연결이 끊긴 경우 등)
export async function claimPendingCountries() {
  if (claimingCountries) return
  claimingCountries = true
  try {
    for (const cid of COUNTRY_IDS) {
      const c = store.get().countries[cid]
      if (c && c.cleared && !c.rewarded) await claim('claimCountry', { cid }).catch(() => null)
    }
  } finally {
    claimingCountries = false
  }
}