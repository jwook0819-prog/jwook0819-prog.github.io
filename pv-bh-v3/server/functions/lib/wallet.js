// 지갑: 코인 증감(ledger 기록 포함)·시간 충전·일일 리셋. 순수 함수(입력을 바꾸지 않고 새 값을 돌려준다). Firebase 의존 없음.
//
// 코인이 바뀌는 모든 길은 credit()/debit() 하나를 통한다 → 반드시 ledger 항목이 같이 만들어진다.
// 새 코인 경로(보상 수령·결제·광고·관리자 조정)를 추가할 때도 이 두 함수를 쓰고, entries 를 트랜잭션에서 wallets/{uid}/ledger/{id} 에 쓴다.
import { SHARED, GameError, SCHEMA_VERSION, kstDate } from './base.js'

export const REFILL_SEC = 3600 / SHARED.REFILL_PER_HOUR // 코인 1개 충전 간격(초) = 720

export function newWallet(now) {
  return {
    schemaVersion: SCHEMA_VERSION,
    coins: 0,
    startGranted: false, // 시작 코인 지급 완료 (서버 플래그, 1회)
    lastRefill: now, // 시간 충전 기준 시각(ms, 서버 시각)
    dailyDate: '', // 마지막 일일 리셋의 KST 날짜
    daily: {}, // 일일 카운터 자리 (광고 시청 수 등 다음 작업이 채운다)
    activeSid: null, // 활성 세션 (계정당 1개)
    removeAds: false, // 광고 제거 소유 (verifyPurchase 만 켠다, 환불 회수 때 끈다)
    adSeq: 0, // 보상형 광고 지급 누계 (클라이언트가 지급 도착을 확인하는 용도, 하루 리셋과 무관)
    rev: 0, // 변경될 때마다 +1 (클라이언트 캐시 교체용)
    createdAt: now,
    updatedAt: now,
  }
}

// 원장 항목 한 줄. id 는 결정적(같은 이벤트 재처리 시 같은 문서에 덮어써져 중복 기록이 생기지 않음)
export function ledgerEntry({ id, type, delta, balance, now, ref = {} }) {
  return { id, type, delta, balance, at: now, ref }
}

// w 를 직접 바꾼다 (호출하는 쪽이 복제본을 넘긴다). entries 에 원장 항목 추가
export function credit(w, entries, { id, type, amount, now, ref }) {
  if (!Number.isInteger(amount) || amount < 0) throw new GameError('invalid-argument', 'bad-amount')
  if (amount === 0) return
  w.coins += amount
  if (w.locked && w.coins >= 0) w.locked = false // 환불 회수로 마이너스가 됐던 잠금은 잔액이 0 이상으로 돌아오면 풀린다
  entries.push(ledgerEntry({ id, type, delta: amount, balance: w.coins, now, ref }))
}

// 환불 회수 전용: 잔액이 모자라도 차감한다(마이너스 허용). 마이너스가 되면 locked=true — 시간 충전은 잔액이 0 이상이 될 때까지 멈춘다.
export function clawback(w, entries, { id, type, amount, now, ref }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new GameError('invalid-argument', 'bad-amount')
  w.coins -= amount
  if (w.coins < 0) w.locked = true
  entries.push(ledgerEntry({ id, type, delta: -amount, balance: w.coins, now, ref }))
}

export function debit(w, entries, { id, type, amount, now, ref }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new GameError('invalid-argument', 'bad-amount')
  if (w.coins < amount) throw new GameError('failed-precondition', 'insufficient-coins', { price: amount, coins: w.coins, nextRefillSec: secondsToNext(w, now) })
  w.coins -= amount
  entries.push(ledgerEntry({ id, type, delta: -amount, balance: w.coins, now, ref }))
}

// 시간 충전 (클라이언트 economy.js applyRefill 과 같은 규칙: 코인이 CAP 미만일 때만, CAP 까지만. 꽉 차 있는 동안은 기준 시각을 현재로 당긴다).
// w 를 직접 바꾸고 채운 코인 수를 돌려준다. 충전은 ledger 에 남기지 않는다(시간 경과로 생기는 값이라 기록하면 양만 늘어남)
export function applyRefill(w, now) {
  const stepMs = REFILL_SEC * 1000
  if (w.coins < 0) {
    w.lastRefill = now // 환불 회수로 마이너스: 무료 충전으로 빚을 메우지 못하게 멈춘다
    return 0
  }
  if (w.coins >= SHARED.REFILL_CAP) {
    if (now - w.lastRefill > 1000 || now < w.lastRefill) w.lastRefill = now
    return 0
  }
  if (now < w.lastRefill) {
    w.lastRefill = now
    return 0
  }
  const n = Math.floor((now - w.lastRefill) / stepMs)
  if (n <= 0) return 0
  const gain = Math.min(n, SHARED.REFILL_CAP - w.coins)
  w.coins += gain
  w.lastRefill = w.coins >= SHARED.REFILL_CAP ? now : w.lastRefill + n * stepMs
  return gain
}

// 다음 코인 1개가 충전되기까지 남은 초 (꽉 찼으면 null)
export function secondsToNext(w, now) {
  if (w.coins >= SHARED.REFILL_CAP) return null
  const left = REFILL_SEC - (now - w.lastRefill) / 1000
  return Math.max(0, Math.min(REFILL_SEC, Math.ceil(left)))
}

// KST 날짜가 바뀌었으면 일일 필드를 비운다. 바뀌었으면 true
export function applyDailyReset(w, now) {
  const today = kstDate(now)
  if (w.dailyDate === today) return false
  w.dailyDate = today
  w.daily = {}
  return true
}

// 클라이언트에 내려 주는 지갑 모양
export function publicWallet(w, now) {
  return {
    coins: w.coins,
    lastRefill: w.lastRefill,
    nextRefillSec: secondsToNext(w, now),
    refillCap: SHARED.REFILL_CAP,
    refillPerHour: SHARED.REFILL_PER_HOUR,
    dailyDate: w.dailyDate,
    daily: w.daily,
    removeAds: w.removeAds === true,
    adSeq: w.adSeq || 0,
    ads: adsLeft(w, now),
  }
}

// 오늘(KST) 남은 보상형 광고 횟수. 저장된 일일 카운터가 오늘 것이 아니면 0회 사용으로 본다 (w 는 바꾸지 않음)
export function adsLeft(w, now) {
  const fresh = w.dailyDate === kstDate(now)
  const d = fresh && w.daily ? w.daily : {}
  const coinUsed = Number(d.adCoin) || 0
  const totalUsed = Number(d.adTotal) || 0
  const total = Math.max(0, SHARED.AD.totalDailyCap - totalUsed)
  return { date: kstDate(now), coinLeft: Math.max(0, Math.min(SHARED.AD.coinDailyCap - coinUsed, total)), totalLeft: total }
}
