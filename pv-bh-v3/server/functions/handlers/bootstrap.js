import { callable, db, refs, sessionRef, configRef, writeResult, testUnlimited } from './common.js'
import { runBootstrap } from '../lib/bootstrap.js'

// 요청 { clientVersion: '0.2.0' } → 응답은 README 참고
export const bootstrap = callable(async ({ uid, data, now }) => {
  const clientVersion = typeof data.clientVersion === 'string' ? data.clientVersion : '0.0.0'
  return db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, s, c] = await Promise.all([tx.get(r.wallet), tx.get(r.save), tx.get(configRef())])
    const out = runBootstrap({ walletDoc: w.exists ? w.data() : null, saveDoc: s.exists ? s.data() : null, configDoc: c.exists ? c.data() : null, clientVersion, now, testUnlimited: testUnlimited() })
    if (out.changed) {
      writeResult(tx, uid, out)
      if (out.closeSid) tx.set(sessionRef(out.closeSid), { status: 'abandoned', abandonedAt: now }, { merge: true })
    }
    return out.response
  })
})
