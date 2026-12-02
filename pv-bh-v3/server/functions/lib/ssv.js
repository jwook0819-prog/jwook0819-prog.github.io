// AdMob 보상형 광고 SSV(서버 측 확인) 서명 검증. Node 내장 crypto 만 쓴다. 네트워크는 fetchKeys 주입으로 분리.
//
// 규격 (Google 문서 기준, 직접 확인한 가정은 README 참고):
//  - 콜백은 GET. 쿼리: ad_network, ad_unit, [custom_data], [key_id 앞의 모든 값…], reward_amount, reward_item, timestamp, transaction_id, user_id, 그리고 마지막 두 개가 signature, key_id (이 순서).
//  - 서명 대상 메시지 = 쿼리 문자열에서 '&signature=' 앞부분 (URL 인코딩된 원문 그대로, 디코딩·재정렬 금지).
//  - 서명 = ECDSA P-256 + SHA-256, DER, 웹 안전 base64(패딩 없음). 공개키 = https://www.gstatic.com/admob/reward/verifier-keys.json 의 keys[].pem, key_id 로 선택.
import { verify, createPublicKey } from 'node:crypto'
import { GameError } from './base.js'

export const VERIFIER_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json'
export const KEY_TTL_MS = 24 * 3600 * 1000 // 키 캐시 기간
export const KEY_MIN_REFETCH_MS = 10 * 60 * 1000 // 모르는 key_id 때문에 강제로 다시 받는 최소 간격(남용 방지)

// 원문 쿼리 문자열(앞의 '?' 없이) → { message, signature, keyId, params(URLSearchParams) }. 모양이 다르면 GameError('ssv-bad-query')
export function parseSsvQuery(raw) {
  const q = typeof raw === 'string' ? raw : ''
  const i = q.indexOf('&signature=')
  if (i <= 0) throw new GameError('invalid-argument', 'ssv-bad-query')
  const tail = q.slice(i + 1)
  const m = /^signature=([A-Za-z0-9_\-+/=]+)&key_id=(\d+)$/.exec(tail) // signature, key_id 가 맨 끝 두 개 — 뒤에 서명되지 않은 값이 붙는 것을 막는다
  if (!m) throw new GameError('invalid-argument', 'ssv-bad-query')
  return { message: q.slice(0, i), signature: m[1], keyId: m[2], params: new URLSearchParams(q.slice(0, i)) }
}

// 서명이 맞으면 true. keys = [{ keyId, pem }]
export function verifySsvSignature({ message, signature, keyId }, keys) {
  const k = keys.find((x) => String(x.keyId) === String(keyId))
  if (!k) return false
  try {
    return verify('sha256', Buffer.from(message, 'utf8'), { key: createPublicKey(k.pem), dsaEncoding: 'der' }, Buffer.from(signature, 'base64url'))
  } catch {
    return false
  }
}

// 공개키 캐시. fetchKeys() → [{keyId, pem}]. now 는 호출 때 넘긴다(테스트 결정성).
export function createKeyProvider({ fetchKeys, ttlMs = KEY_TTL_MS, minRefetchMs = KEY_MIN_REFETCH_MS }) {
  let keys = []
  let fetchedAt = -Infinity
  async function refresh(now) {
    keys = await fetchKeys()
    fetchedAt = now
  }
  return {
    // key_id 에 맞는 키 목록(없으면 [])
    async keysFor(keyId, now) {
      if (!keys.length || now - fetchedAt > ttlMs) await refresh(now)
      if (!keys.some((x) => String(x.keyId) === String(keyId)) && now - fetchedAt >= minRefetchMs) await refresh(now) // 구글이 키를 돌렸을 수 있다
      return keys
    },
  }
}

// 실제 키 내려받기 (Node 22 전역 fetch)
export async function fetchVerifierKeys(fetchFn = (...a) => fetch(...a)) {
  const res = await fetchFn(VERIFIER_KEYS_URL)
  if (!res.ok) throw new GameError('unavailable', 'ssv-keys-unavailable')
  const j = await res.json()
  return (j.keys || []).filter((k) => k && k.pem).map((k) => ({ keyId: String(k.keyId), pem: k.pem }))
}
