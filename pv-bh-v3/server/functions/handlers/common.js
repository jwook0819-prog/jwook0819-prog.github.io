// Firebase 연결부: 인증 확인·Firestore 읽기/쓰기·GameError → HttpsError 변환. 비즈니스 규칙은 lib/ 에 있다.
import { initializeApp, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { GameError, isTestUnlimited } from '../lib/base.js'

if (!getApps().length) initializeApp()
export const db = getFirestore()

export const REGION = 'asia-northeast3' // 서울

// 문서 위치 (설계: PRELAUNCH_REVIEW 3-2)
export const refs = (uid) => ({
  wallet: db.doc(`wallets/${uid}`),
  save: db.doc(`saves/${uid}`),
  ledger: (id) => db.doc(`wallets/${uid}/ledger/${id}`), // 추가 전용 (같은 id 는 같은 이벤트라 덮어써도 내용이 같다)
})
export const sessionRef = (sid) => db.doc(`sessions/${sid}`)
export const configRef = () => db.doc('config/app')

export const testUnlimited = () => isTestUnlimited(process.env, process.env.GCLOUD_PROJECT)

// 요청에서 uid 를 꺼낸다 (익명 로그인도 uid 가 있다). 인증이 없으면 거부
export function requireUid(request) {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'login-required')
  return uid
}

// 순수 로직이 던진 GameError 를 클라이언트가 읽을 수 있는 HttpsError 로 (message = 오류 이름, details = 부가 정보)
export function toHttpsError(e) {
  if (e instanceof HttpsError) return e
  if (e instanceof GameError) return new HttpsError(e.code, e.message, e.details)
  console.error('unexpected', e)
  return new HttpsError('internal', 'internal')
}

// 모든 함수 공통 래퍼: 인증 → 핸들러 → 오류 변환. 서버 시각은 항상 Date.now()
export function callable(handler) {
  return onCall({ region: REGION, maxInstances: 20 /* enforceAppCheck: 출시 전 App Check 모니터링 단계에서 켠다 */ }, async (request) => {
    try {
      const uid = requireUid(request)
      return await handler({ uid, data: request.data || {}, now: Date.now() })
    } catch (e) {
      throw toHttpsError(e)
    }
  })
}

// 순수 로직 결과를 트랜잭션에 쓴다: wallet / save / session / ledger 항목. 필요한 것만 넘긴다
export function writeResult(tx, uid, { wallet, save, session, entries }) {
  const r = refs(uid)
  if (wallet) tx.set(r.wallet, wallet)
  if (save) tx.set(r.save, save)
  if (session) tx.set(sessionRef(session.sid), { ...session, uid })
  for (const e of entries || []) {
    const { id, ...rest } = e
    tx.set(r.ledger(id), rest)
  }
}
