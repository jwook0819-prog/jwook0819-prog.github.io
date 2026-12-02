// 세션: startSession(입장)·drop(내리기 = 판 결제). 순수 함수. Firebase 의존 없음.
import { GameError, MIN_DROP_INTERVAL_MS, SESSION_TTL_MS } from './base.js'
import { getStageDef } from './gamedata.js'
import { isStageUnlocked } from './save.js'
import { applyRefill, debit } from './wallet.js'

// 세션 문서가 지금 쓸 수 있는 상태인지. 아니면 오류
export function assertActive(session, wallet, now) {
  if (!session) throw new GameError('not-found', 'session-not-found')
  if (session.status !== 'active') throw new GameError('failed-precondition', 'session-closed', { status: session.status })
  if (wallet.activeSid !== session.sid) throw new GameError('failed-precondition', 'session-replaced')
  if (now - session.createdAt > SESSION_TTL_MS) throw new GameError('failed-precondition', 'session-expired')
}

// 입장. 활성 세션은 계정당 1개 → 이전 세션은 closeSid 로 돌려줘 'replaced' 로 닫게 한다.
// sid: 새 세션 ID (handlers 가 Firestore 자동 ID 로 만들어 넘긴다)
export function runStartSession({ wallet: walletIn, save, cid, no, now, sid, testUnlimited = false }) {
  const def = getStageDef(cid, no)
  if (!testUnlimited && !isStageUnlocked(save, cid, no)) throw new GameError('failed-precondition', 'stage-locked', { cid, no })
  if (typeof sid !== 'string' || !sid) throw new GameError('invalid-argument', 'bad-sid')
  const wallet = structuredClone(walletIn)
  const closeSid = wallet.activeSid && wallet.activeSid !== sid ? wallet.activeSid : null

  const kept = structuredClone(save.stageKept[cid][no] || {})
  const hasKept = Object.keys(kept).length > 0
  const basePlays = hasKept ? save.stagePlays[cid][no] || 0 : 0 // 유지된 개수가 있을 때만 판 수를 이어 센다
  const session = {
    sid,
    cid,
    no,
    status: 'active', // active → settled | replaced | abandoned
    createdAt: now,
    price: def.price,
    kept,
    basePlays,
    plays: 0, // 이번 입장에서 낸 판 수 (drop 이 올린다)
    lastSeq: 0,
    lastDropAt: 0,
    lastDrop: null, // 마지막 drop 응답 (같은 seq 재요청에 그대로 돌려준다)
    result: null, // settle 응답 (멱등)
  }
  applyRefill(wallet, now) // 시간 충전을 먼저 반영해 응답 잔액이 클라이언트 표시와 어긋나지 않게
  wallet.activeSid = sid
  wallet.rev += 1
  wallet.updatedAt = now
  return {
    wallet,
    session,
    closeSid,
    response: { sid, cid, no, price: def.price, kept, basePlays, rev: wallet.rev, coins: wallet.coins, lastRefill: wallet.lastRefill, serverTime: now },
  }
}

// 내리기 = 한 판 결제. seq 는 1부터 1씩 증가 (같은 seq 재요청 = 멱등 재생)
export function runDrop({ wallet: walletIn, session: sessionIn, seq, now, testUnlimited = false }) {
  assertActive(sessionIn, walletIn, now)
  if (!Number.isInteger(seq) || seq < 1) throw new GameError('invalid-argument', 'bad-seq')
  if (seq === sessionIn.lastSeq && sessionIn.lastDrop) {
    return { replay: true, wallet: walletIn, session: sessionIn, entries: [], response: { ...sessionIn.lastDrop, replay: true, serverTime: now } }
  }
  if (seq !== sessionIn.lastSeq + 1) throw new GameError('invalid-argument', 'bad-seq', { expected: sessionIn.lastSeq + 1 })
  if (sessionIn.lastDropAt > 0 && now - sessionIn.lastDropAt < MIN_DROP_INTERVAL_MS) {
    throw new GameError('resource-exhausted', 'drop-too-fast', { retryAfterMs: MIN_DROP_INTERVAL_MS - (now - sessionIn.lastDropAt) })
  }
  const wallet = structuredClone(walletIn)
  const session = structuredClone(sessionIn)
  const entries = []
  applyRefill(wallet, now) // 쓰기 전에 충전 먼저 (CAP 이상에서 쓰면 그 순간부터 다시 세기 시작)
  const price = session.price
  if (!testUnlimited) {
    debit(wallet, entries, { id: `${session.sid}:drop:${seq}`, type: 'drop', amount: price, now, ref: { sid: session.sid, cid: session.cid, no: session.no, seq } })
  }
  session.plays += 1
  session.lastSeq = seq
  session.lastDropAt = now
  wallet.rev += 1
  wallet.updatedAt = now
  const response = { seq, plays: session.plays, totalPlays: session.basePlays + session.plays, charged: testUnlimited ? 0 : price, coins: wallet.coins, rev: wallet.rev, lastRefill: wallet.lastRefill, serverTime: now }
  session.lastDrop = { seq, plays: response.plays, totalPlays: response.totalPlays, charged: response.charged, coins: response.coins, rev: response.rev, lastRefill: response.lastRefill }
  return { replay: false, wallet, session, entries, response }
}
