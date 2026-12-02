// 코인 경제: 가격·투입 단위·보상 수치는 rules.js(여기서 다시 내보냄), 이 파일은 시간 충전과 [코인 넣기]·환불. 무작위 없음. 시각은 기기 시계(Date.now) 기준.
import * as store from './storage.js?v=16'
import { COIN_UNIT } from './rules.js?v=16'
import { isUnlimited } from './testMode.js?v=16'
import { spend } from './wallet.js?v=16'
import { gameNow } from './clock.js?v=16'
export * from './rules.js?v=16'

export const REFILL_PER_HOUR = 5 // 시간당 무료 충전 (전 나라 공통)
export const REFILL_CAP = 40 // 8시간치. 코인이 이 값 미만일 때만 충전되고, 이 값까지만 채워진다
export const REFILL_SEC = 3600 / REFILL_PER_HOUR // 코인 1개 충전 간격(초) = 720

// 경과 시간만큼 코인을 채운다. 앱을 켤 때·홈·1초 타이머에서 호출 (바뀐 게 있을 때만 저장 예약)
// 서버 모드에서 이 계산은 '표시용 낙관 값'이다: 실제 충전은 서버가 bootstrap·입장·내리기·정산·수령 때 서버 시각으로 계산하고,
// 응답의 coins·lastRefill 이 오면 기기 값을 서버 값으로 덮어쓴다 (기기 시계를 앞당겨도 서버 잔액이 모자라면 내리기가 거절된다)
// now = 게임 시각(clock.js gameNow: 정상이면 기기 시각 그대로). null 이면 시간 보상 보류 → 아무것도 바꾸지 않는다
export function applyRefill(now = gameNow()) {
  if (now === null) return 0
  const s = store.get()
  const stepMs = REFILL_SEC * 1000
  if (s.coins >= REFILL_CAP) {
    // 꽉 찬 동안은 기준 시각을 현재로 당겨 둔다 (코인을 쓰는 순간부터 다시 세기 시작)
    // 시계가 뒤로 가도(now < lastRefill) 기준을 뒤로 옮기지 않는다: 되돌렸다 다시 앞으로 밀어 반복 충전하는 것을 막는다
    if (now - s.lastRefill > 1000) s.lastRefill = now
    return 0
  }
  if (now < s.lastRefill) {
    // 시계를 되돌렸다: 충전 없이 기준 시각도 그대로 둔다 (시계가 원래대로 돌아오면 정상 충전, 반복 지급 방지)
    return 0
  }
  const n = Math.floor((now - s.lastRefill) / stepMs)
  if (n <= 0) return 0
  const gain = Math.min(n, REFILL_CAP - s.coins)
  store.update((x) => {
    x.coins += gain
    x.lastRefill = x.coins >= REFILL_CAP ? now : x.lastRefill + n * stepMs
  })
  return gain
}

// 다음 코인 1개가 충전될 때까지 남은 초 (꽉 찼으면 null)
export function secondsToNext(now = gameNow()) {
  const s = store.get()
  if (s.coins >= REFILL_CAP || now === null) return null // 꽉 참 또는 시간 보상 보류(화면은 holdReason 으로 안내)
  const left = REFILL_SEC - (now - s.lastRefill) / 1000
  return Math.max(0, Math.min(REFILL_SEC, Math.ceil(left)))
}

// 코인이 target 이 될 때까지 걸리는 초 (이미 넘으면 0, 충전 상한보다 크면 null)
export function secondsUntil(target, now = gameNow()) {
  const s = store.get()
  if (s.coins >= target) return 0
  if (target > REFILL_CAP || now === null) return null
  return (target - s.coins - 1) * REFILL_SEC + secondsToNext(now)
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60)
  const r = sec % 60
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`
}

// 한 시간이 넘으면 "1시간 30분" 식으로 (코인이 많이 모자랄 때)
export function fmtLong(sec, t) {
  if (sec < 3600) return fmtTime(sec)
  return t('timeHM', { h: Math.floor(sec / 3600), m: Math.ceil((sec % 3600) / 60) })
}

// ---- [코인 넣기] / 환불 (저장의 inserted = 기계에 넣은 코인. 앱이 꺼져도 사라지지 않게 저장에 둔다) ----
export const inserted = () => store.get().inserted
// 지갑에서 amount(기본 COIN_UNIT) 만큼 기계에 넣는다. 지갑이 모자라면 false
// 묶음 투입: 1판 가격(price) 기준 [1회 = 1×] [4회 = 3×(+1 보너스)] [7회 = 5×(+2 보너스)]. 보스(가격 20)는 20/60/100 코인
export const INSERT_OPTIONS = [
  { plays: 1, pay: 1, bonus: 0 },
  { plays: 4, pay: 3, bonus: 1 },
  { plays: 7, pay: 5, bonus: 2 },
]
// amount = 지갑에서 내는 코인, credit = 기계에 들어가는 코인 가치(보너스 포함, 기본 amount)
export function insertCoin(amount = COIN_UNIT, credit = amount) {
  if (isUnlimited()) {
    // 테스트 빌드: 지갑과 무관하게 항상 넣을 수 있고 지갑은 줄지 않는다
    store.update((s) => {
      s.inserted += credit
    })
    return true
  }
  if (store.get().coins < amount) return false
  let ok = false
  store.update((s) => {
    // 무료 코인 먼저, 모자라면 오래된 유료 코인(구매 건) 순으로 쓴다 (wallet.js). 기계에 넣은 코인은 전부 '사용'으로 본다
    if (spend(s, amount)) {
      s.inserted += credit
      ok = true
    }
  })
  return ok
}
// 남은 투입 횟수는 코인으로 돌려주지 않는다. 나가기·클리어 모두 그 스테이지에 남은 횟수로 저장 (재입장 때 이어서)
export function stashInserted(cid, no, price) {
  store.update((s) => {
    const left = Math.floor(s.inserted / price)
    if (left > 0) s.stageLeft[cid][no] = left
    else delete s.stageLeft[cid][no]
    s.inserted = 0
    s.insertedFor = ''
  })
}
export function dropInserted(cid, no) {
  store.update((s) => {
    s.inserted = 0
    s.insertedFor = ''
    if (cid) delete s.stageLeft[cid][no]
  })
}
// 입장: 저장해 둔 남은 횟수를 투입 상태로 되살린다
export function restoreLeft(cid, no, price) {
  store.update((s) => {
    const left = s.stageLeft[cid][no] || 0
    s.inserted = left * price
    s.insertedFor = `${cid}:${no}`
    delete s.stageLeft[cid][no]
  })
}
// ---- 우주 히든 스테이지 전용(나라의 stashInserted/restoreLeft/dropInserted 와 같은 역할, storage.js space.left 에 따로 저장) ----
// insertedFor 는 'sp|행성|번호' 형태로 구분해 둔다(나라 쪽 'cid:no' 와 겹치지 않게 다른 구분자 사용 — reconcileInserted 가 접두사로 분기)
export function spaceStashInserted(planetId, no, price) {
  store.update((s) => {
    const left = Math.floor(s.inserted / price)
    const k = `${planetId}:${no}`
    if (left > 0) s.space.left[k] = left
    else delete s.space.left[k]
    s.inserted = 0
    s.insertedFor = ''
  })
}
export function spaceDropInserted(planetId, no) {
  store.update((s) => {
    s.inserted = 0
    s.insertedFor = ''
    delete s.space.left[`${planetId}:${no}`]
  })
}
export function spaceRestoreLeft(planetId, no, price) {
  store.update((s) => {
    const k = `${planetId}:${no}`
    const left = s.space.left[k] || 0
    s.inserted = left * price
    s.insertedFor = `sp|${planetId}|${no}`
    delete s.space.left[k]
  })
}
// 앱 시작: 기계에 넣은 채 꺼졌다면 그 스테이지의 남은 횟수로 옮긴다 (옛 저장처럼 스테이지 정보가 없으면 옛 방식대로 지갑으로)
// priceOf(cid, no) = 나라 스테이지 가격, spacePriceOf(planetId, no) = 우주 스테이지 가격(둘 다 없거나 스테이지가 사라졌으면 0 → 환불)
export function reconcileInserted(priceOf, spacePriceOf) {
  const s = store.get()
  if (!(s.inserted > 0)) return
  const tag = String(s.insertedFor)
  if (tag.startsWith('sp|')) {
    const [, planetId, n] = tag.split('|')
    const no = Number(n)
    const price = spacePriceOf ? spacePriceOf(planetId, no) : 0
    if (price > 0) spaceStashInserted(planetId, no, price)
    else refundInserted()
    return
  }
  const [cid, n] = tag.split(':')
  const no = Number(n)
  const price = s.stageLeft[cid] && no ? priceOf(cid, no) : 0
  if (price > 0) stashInserted(cid, no, price)
  else refundInserted()
}
// 남은 투입 코인을 지갑으로 돌려준다. 돌려준 코인 수
export function refundInserted() {
  const n = store.get().inserted
  if (isUnlimited()) {
    // 테스트 빌드: 넣을 때 지갑에서 빼지 않았으므로 돌려주지도 않는다 (투입분만 비운다). 환불 안내 문구도 안 뜨게 0
    if (n > 0) store.update((s) => (s.inserted = 0))
    return 0
  }
  if (n > 0) {
    // 돌려받은 코인은 무료로 들어간다(출처를 기록하지 않음, 설계 6-4)
    store.update((s) => {
      s.coins += s.inserted
      s.inserted = 0
    })
  }
  return n
}
// 한 판(내리기) 값을 낸다. 모자라면 false
export function payPlay(price) {
  if (store.get().inserted < price) return false
  store.update((s) => {
    s.inserted -= price
    s.stats.plays++
  })
  return true
}
