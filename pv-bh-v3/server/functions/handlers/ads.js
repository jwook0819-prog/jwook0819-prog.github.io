import { onRequest } from 'firebase-functions/v2/https'
import { callable, db, refs, writeResult, REGION } from './common.js'
import { GameError, kstDate } from '../lib/base.js'
import { parseSsvQuery, verifySsvSignature, createKeyProvider, fetchVerifierKeys } from '../lib/ssv.js'
import { runAdReward, runClaimAdFree, adStatusResponse, assertDevOnly, isSafeId } from '../lib/adreward.js'

const adRef = (txId) => db.doc(`adRewards/${txId}`)

// 지급 1건을 트랜잭션으로 (SSV·dev 공통). wallet 이 없으면 기록만 남긴다. 상태 문자열과 갱신된 지갑을 돌려준다
async function rewardTx({ uid, txId, placement, now, source }) {
  return db.runTransaction(async (tx) => {
    const r = refs(uid)
    const [w, a] = await Promise.all([tx.get(r.wallet), tx.get(adRef(txId))])
    const out = runAdReward({ wallet: w.exists ? w.data() : null, existing: a.exists ? a.data() : null, uid, txId, placement, now, source })
    if (out.changed) writeResult(tx, uid, { wallet: out.wallet, entries: out.entries })
    if (out.adDoc) tx.set(adRef(txId), out.adDoc)
    return out
  })
}

const keyProvider = createKeyProvider({ fetchKeys: () => fetchVerifierKeys() })

// AdMob 보상형 SSV 콜백 (GET). AdMob 콘솔의 앱 → 광고 단위 → '서버 측 확인' 에 이 함수의 URL 을 등록한다 (README).
//  200 = 처리함(지급·상한·중복·계정 없음 모두 포함 — AdMob 이 재시도하지 않게) / 400 = 모양이 이상함 / 403 = 서명 불일치 / 503 = 키를 못 받음(AdMob 이 재시도)
export const admobSsv = onRequest({ region: REGION, maxInstances: 10 }, async (req, res) => {
  try {
    if (req.method !== 'GET') return void res.status(405).send('GET only')
    const qi = req.url.indexOf('?')
    const raw = qi >= 0 ? req.url.slice(qi + 1) : ''
    const now = Date.now()
    const parsed = parseSsvQuery(raw)
    const keys = await keyProvider.keysFor(parsed.keyId, now)
    if (!verifySsvSignature(parsed, keys)) return void res.status(403).send('bad signature')
    const p = parsed.params
    const txId = p.get('transaction_id')
    const uid = p.get('user_id')
    if (!isSafeId(txId)) return void res.status(400).send('bad transaction_id')
    if (!isSafeId(uid)) return void res.status(200).send('ok') // 콘솔 URL 확인 핑 등 사용자 정보가 없는 서명된 호출
    const out = await rewardTx({ uid, txId, placement: p.get('custom_data') || 'coin', now, source: 'ssv' })
    res.status(200).send(out.status)
  } catch (e) {
    if (e instanceof GameError) {
      const status = e.code === 'invalid-argument' ? 400 : e.code === 'unavailable' ? 503 : 500
      return void res.status(status).send(e.message)
    }
    console.error('admobSsv', e)
    res.status(500).send('error')
  }
})

async function readWallet(uid) {
  const w = await refs(uid).wallet.get()
  if (!w.exists) throw new GameError('failed-precondition', 'no-account')
  return w.data()
}

// 광고 제거 구매자 '시청 없이 보상'. 요청 { placement:'coin' } → adStatusResponse + reward
export const claimAdFreeReward = callable(async ({ uid, data, now }) =>
  db.runTransaction(async (tx) => {
    const r = refs(uid)
    const w = await tx.get(r.wallet)
    if (!w.exists) throw new GameError('failed-precondition', 'no-account')
    const out = runClaimAdFree({ wallet: w.data(), uid, placement: data.placement || 'coin', now })
    writeResult(tx, uid, out)
    return out.response
  }),
)

// 보상형 광고 지급 확인(폴링). 요청 {} → { ok, coins, rev, lastRefill, adSeq(지급 누계), removeAds, ads:{date,coinLeft,totalLeft}, serverTime }
export const adRewardStatus = callable(async ({ uid, now }) => adStatusResponse(await readWallet(uid), now))

// dev 전용: SSV 가 오지 않는 테스트 광고·웹 가짜 광고용 지급. prod 에서는 항상 거부. 요청 { placement } → adStatusResponse + status
export const devAdReward = callable(async ({ uid, data, now }) => {
  assertDevOnly(process.env, process.env.GCLOUD_PROJECT)
  const placement = data.placement || 'coin'
  const w = await readWallet(uid)
  const txId = `dev-${uid}-${kstDate(now)}-${(w.adSeq || 0) + 1}` // 날짜+지급 누계로 결정적 (같은 순번은 한 번만 지급, 상한에 막힌 판은 다음 날 다시)
  const out = await rewardTx({ uid, txId, placement, now, source: 'dev' })
  return adStatusResponse(out.wallet || w, now, { status: out.status })
})
