// 공지 파일(notice.json) 가져오기. 공지 표시(noticeClient)와 시계 확인(clockSync)이 같은 요청을 나눠 쓴다(성공·실패 모두 120초간 공유).
// 요청은 앱을 켤 때와 10분 이상 숨었다 돌아올 때(그리고 세션이 깨졌거나 신뢰 시각이 5분 넘게 없을 때) 나간다. 요청 모양은 예전 공지 확인과 같다: 식별값·쿠키·추가 헤더 없음, 4초 제한, 실패는 null.
// 안드로이드 앱: CapacitorHttp(네이티브 요청, CORS 제한 없음)로 받아 응답 Date 헤더(서버 시각)를 읽는다.
// 웹/그 외: 기존 fetch. JS 가 Date 를 못 읽으므로 Expires - max-age 를 '하한'으로만 쓴다.
import { NOTICE_JSON_URL } from './supportConfig.js'

const TIMEOUT_MS = 4000
const REUSE_MS = 120 * 1000 // 방금 받은 응답은 이 시간 동안 다시 쓴다(요청 수를 늘리지 않음)

// 개발 서버에서만 ?notice=<주소> 로 시험용 파일을 가리킬 수 있다 (릴리스 빌드에는 없음)
export const noticeUrl = () => (import.meta.env.DEV && new URLSearchParams(location.search).get('notice')) || NOTICE_JSON_URL

const isNative = () => !!(typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())

// 헤더 맵(대소문자 무시) 또는 Headers → 이름으로 값
export function headerOf(headers, name) {
  if (!headers) return ''
  if (typeof headers.get === 'function') return headers.get(name) || ''
  const low = name.toLowerCase()
  for (const k of Object.keys(headers)) if (k.toLowerCase() === low) return String(headers[k])
  return ''
}

// Date 헤더 → ms (없거나 이상하면 NaN)
export const parseDateHeader = (v) => (v ? Date.parse(v) : NaN)

// Expires - max-age(≤3600초일 때만) = 응답이 만들어진 시각의 하한. 못 구하면 NaN
export function lowerFromCache(headers) {
  const exp = Date.parse(headerOf(headers, 'expires'))
  const m = /max-age=(\d+)/i.exec(headerOf(headers, 'cache-control'))
  if (!Number.isFinite(exp) || !m) return NaN
  const age = Number(m[1])
  if (!(age > 0 && age <= 3600)) return NaN
  return exp - age * 1000
}

const listeners = []
export const onNoticeRaw = (fn) => listeners.push(fn)

async function request(url) {
  if (isNative()) {
    const { CapacitorHttp } = await import('@capacitor/core')
    const res = await CapacitorHttp.get({ url, connectTimeout: TIMEOUT_MS, readTimeout: TIMEOUT_MS })
    const devAt = Date.now()
    const perfAt = typeof performance !== 'undefined' ? performance.now() : 0
    if (!res || res.status < 200 || res.status >= 300) return null
    let data = res.data
    if (typeof data === 'string') {
      try { data = JSON.parse(data) } catch { data = null }
    }
    return { data, dateMs: parseDateHeader(headerOf(res.headers, 'date')), lowerMs: NaN, devAt, perfAt }
  }
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac.signal })
    const devAt = Date.now()
    const perfAt = typeof performance !== 'undefined' ? performance.now() : 0
    if (!res.ok) return null
    const data = await res.json()
    return { data, dateMs: NaN, lowerMs: lowerFromCache(res.headers), devAt, perfAt }
  } finally {
    clearTimeout(timer)
  }
}

let inflight = null
let last = null // { at, raw } (raw 가 null 이면 실패한 결과도 그대로 공유)

// 성공하면 { data, dateMs, lowerMs, devAt, perfAt }, 실패·오프라인이면 null. 같은 시각에 여러 곳에서 불러도 요청은 하나
export function fetchNoticeRaw({ reuse = true } = {}) {
  if (inflight) return inflight
  if (reuse && last && Date.now() - last.at < REUSE_MS && last.at <= Date.now()) return Promise.resolve(last.raw)
  const url = noticeUrl()
  if (!url) return Promise.resolve(null)
  inflight = (async () => {
    try {
      const raw = await Promise.race([request(url), new Promise((r) => setTimeout(() => r(null), TIMEOUT_MS + 1500))])
      last = { at: Date.now(), raw }
      if (raw) {
        for (const fn of listeners) {
          try { fn(raw) } catch { /* 무시 */ }
        }
      }
      return raw
    } catch {
      last = { at: Date.now(), raw: null }
      return null
    } finally {
      inflight = null
    }
  })()
  return inflight
}
