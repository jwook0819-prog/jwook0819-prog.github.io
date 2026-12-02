import { HttpsError } from 'firebase-functions/v2/https'
import { callable, db, refs, sessionRef, writeResult, testUnlimited } from './common.js'
import { ensureSave } from '../lib/save.js'
import { runStartSession, runDrop } from '../lib/session.js'
import { runSettle } from '../lib/settle.js'

// 계정 문서가 없으면 bootstrap 을 먼저 부르지 않은 것
function needAccount(w, s) {
  if (!w.exists || !s.exists) throw new HttpsError('failed-precondition', 'no-account')
}
// 세션 문서를 읽고 본인 것인지 확인
async function loadSession(tx, uid, sid) {
  if (typeof sid !== 'string' || !sid || sid.includes('/')) throw new HttpsError('invalid-argument', 'bad-sid')
  const doc = await tx.get(sessionRef(sid))
  if (!doc.exists) throw new HttpsError('not-found', 'session-not-found')
  const session = doc.data()
  if (session.uid !== uid) throw new HttpsError('permission-denied', 'not-your-session')
  return session
}

// 요청 { cid, no } → { sid, cid, no, price, kept, basePlays, rev, coins, serverTime }
export const startSession = callable(async ({ uid, data, now }) => {
  return db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, s] = await Promise.all([tx.get(r.wallet), tx.get(r.save)])
    needAccount(w, s)
    const sid = db.collection('sessions').doc().id // Firestore 자동 ID
    const out = runStartSession({ wallet: w.data(), save: ensureSave(s.data()), cid: data.cid, no: data.no, now, sid, testUnlimited: testUnlimited() })
    writeResult(tx, uid, { wallet: out.wallet, session: out.session })
    if (out.closeSid) tx.set(sessionRef(out.closeSid), { status: 'replaced', replacedAt: now }, { merge: true })
    return out.response
  })
})

// 요청 { sid, seq } → { seq, plays, totalPlays, charged, coins, rev, serverTime, replay? }
export const drop = callable(async ({ uid, data, now }) => {
  return db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, session] = await Promise.all([tx.get(r.wallet), loadSession(tx, uid, data.sid)])
    if (!w.exists) throw new HttpsError('failed-precondition', 'no-account')
    const out = runDrop({ wallet: w.data(), session, seq: data.seq, now, testUnlimited: testUnlimited() })
    if (!out.replay) writeResult(tx, uid, out)
    return out.response
  })
})

// 요청 { sid, acquired: ['mongle', ...], exit: boolean } → README 참고
export const settle = callable(async ({ uid, data, now }) => {
  return db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, s, session] = await Promise.all([tx.get(r.wallet), tx.get(r.save), loadSession(tx, uid, data.sid)])
    needAccount(w, s)
    const out = runSettle({ wallet: w.data(), save: ensureSave(s.data()), session, acquired: data.acquired, exit: data.exit, grab: data.grab, now })
    if (!out.replay) writeResult(tx, uid, out)
    return out.response
  })
})
