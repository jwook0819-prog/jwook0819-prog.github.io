// Google Play Developer API (androidpublisher v3) 어댑터. 순수 로직(purchase.js)이 이 어댑터의 '모양'만 알도록 분리했다.
// 인증: 키 파일 없이 Cloud Functions 실행 서비스 계정의 기본 자격(ADC, google-auth-library). 그 서비스 계정을
//       Play Console 의 '사용자 및 권한' 에 초대해 권한을 줘야 한다 (README 참고). 코드·저장소에 비밀값은 없다.
// 어댑터 모양 (테스트는 같은 모양의 가짜를 쓴다):
//   getProduct({productId, token}) → { purchaseState, consumptionState, acknowledgementState, orderId, purchaseTimeMillis, purchaseType }
//   consume({productId, token}) / acknowledge({productId, token}) → void
//   listVoided({startTimeMillis}) → [{ purchaseToken, orderId, voidedTimeMillis, voidedSource, voidedReason }]
// 오류: 토큰이 구글에 없음/잘못됨(400·404·410) → failed-precondition 'play-token-invalid', 일시 장애(5xx·네트워크·429) → unavailable 'play-unavailable',
//       권한 문제(401·403) → internal 'play-auth' (서버 로그에만 자세히)
import { GameError } from './base.js'
import { PLAY_PACKAGE } from './purchase.js'

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications'
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher'

// 기본 토큰 공급자: ADC. 패키지를 불러오는 일은 실제로 쓸 때까지 미룬다(테스트·로컬에서 설치 없이 import 가능)
function adcTokenProvider() {
  let auth = null
  return async () => {
    if (!auth) {
      const { GoogleAuth } = await import('google-auth-library')
      auth = new GoogleAuth({ scopes: [SCOPE] })
    }
    const client = await auth.getClient()
    const t = await client.getAccessToken()
    return typeof t === 'string' ? t : t.token
  }
}

const int = (v, d = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : d
}

export function normalizeProduct(r) {
  return {
    purchaseState: int(r.purchaseState, -1),
    consumptionState: int(r.consumptionState, 0),
    acknowledgementState: int(r.acknowledgementState, 0),
    orderId: typeof r.orderId === 'string' ? r.orderId : '',
    purchaseTimeMillis: int(r.purchaseTimeMillis, 0),
    purchaseType: r.purchaseType === undefined ? null : int(r.purchaseType, null),
  }
}

export function createPlayAdapter({ getAccessToken = adcTokenProvider(), fetchFn = (...a) => fetch(...a), pkg = PLAY_PACKAGE } = {}) {
  async function call(method, url, body) {
    let res
    try {
      const token = await getAccessToken()
      res = await fetchFn(url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
    } catch (e) {
      console.error('play api network error', e && e.message)
      throw new GameError('unavailable', 'play-unavailable')
    }
    if (res.ok) {
      const text = await res.text()
      return text ? JSON.parse(text) : {}
    }
    if ([400, 404, 410].includes(res.status)) throw new GameError('failed-precondition', 'play-token-invalid')
    if (res.status === 401 || res.status === 403) {
      console.error('play api auth/permission error', res.status, await res.text().catch(() => ''))
      throw new GameError('internal', 'play-auth')
    }
    console.error('play api error', res.status)
    throw new GameError('unavailable', 'play-unavailable')
  }
  const tokenUrl = (productId, token) => `${API}/${pkg}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}`
  return {
    async getProduct({ productId, token }) {
      return normalizeProduct(await call('GET', tokenUrl(productId, token)))
    },
    async consume({ productId, token }) {
      await call('POST', tokenUrl(productId, token) + ':consume')
    },
    async acknowledge({ productId, token }) {
      await call('POST', tokenUrl(productId, token) + ':acknowledge', {})
    },
    // 환불·취소된 일회성 구매 목록 (type=0: 일회성 상품만). 최대 10쪽
    async listVoided({ startTimeMillis }) {
      const out = []
      let page = ''
      for (let i = 0; i < 10; i++) {
        const q = `startTime=${Math.floor(startTimeMillis)}&type=0&maxResults=1000${page ? '&token=' + encodeURIComponent(page) : ''}`
        const r = await call('GET', `${API}/${pkg}/purchases/voidedpurchases?${q}`)
        for (const v of r.voidedPurchases || []) {
          out.push({ purchaseToken: v.purchaseToken, orderId: v.orderId || '', voidedTimeMillis: int(v.voidedTimeMillis), voidedSource: int(v.voidedSource, null), voidedReason: int(v.voidedReason, null) })
        }
        page = r.tokenPagination && r.tokenPagination.nextPageToken
        if (!page) break
      }
      return out
    },
  }
}
