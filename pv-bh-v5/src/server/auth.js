// 익명(게스트) 로그인: Firebase JS SDK 없이 REST 로. refreshToken·uid 만 기기에 저장한다 (앱 데이터를 지우면 새 게스트 — 의도된 동작).
//  - 가입  : POST identitytoolkit accounts:signUp {returnSecureToken:true}
//  - 갱신  : POST securetoken token (grant_type=refresh_token). 만료 5분 전에 미리 갱신
import { FB_PROJECT_ID, SIGNUP_URL, TOKEN_URL } from './config.js?v=11'
import { post, ServerError } from './http.js?v=11'

const KEY = `omg.auth.${FB_PROJECT_ID}` // 프로젝트별 키: dev/prod 계정이 섞이지 않게
const MARGIN_MS = 5 * 60 * 1000
const INVALID = ['TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_REFRESH_TOKEN', 'MISSING_REFRESH_TOKEN']

function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY))
    if (o && typeof o.uid === 'string' && typeof o.refreshToken === 'string' && o.uid && o.refreshToken) return o
  } catch {
    // 없거나 깨짐 → 새 게스트
  }
  return null
}

let saved = load() // { uid, refreshToken }
let idToken = ''
let expiresAt = 0
let inflight = null

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    // 저장 실패는 무시 (이번 실행 동안은 토큰 메모리로 동작)
  }
}

function take(id, refresh, uid, expiresIn) {
  idToken = id
  expiresAt = Date.now() + (Number(expiresIn) > 0 ? Number(expiresIn) : 3600) * 1000
  saved = { uid, refreshToken: refresh }
  persist()
}

async function signUp() {
  const { status, json } = await post(SIGNUP_URL, { json: { returnSecureToken: true } })
  if (json && json.idToken && json.refreshToken && json.localId) return take(json.idToken, json.refreshToken, json.localId, json.expiresIn)
  if (status >= 500 || !json) throw new ServerError('offline')
  throw new ServerError('auth-failed', { status: json.error && json.error.message })
}

async function refresh() {
  const { status, json } = await post(TOKEN_URL, { form: `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved.refreshToken)}` })
  if (json && json.id_token && json.refresh_token) return take(json.id_token, json.refresh_token, json.user_id || saved.uid, json.expires_in)
  if (status >= 500 || !json) throw new ServerError('offline')
  const msg = String((json.error && json.error.message) || '')
  if (INVALID.some((k) => msg.startsWith(k))) throw new ServerError('auth-invalid', { status: msg })
  throw new ServerError('auth-failed', { status: msg })
}

// 계정 코드 표시용 (uid 앞 8자리). 아직 로그인 전이면 ''
export const getUid = () => (saved ? saved.uid : '')

// 유효한 idToken. force=true 면 만료와 무관하게 새로 받는다 (서버가 unauthenticated 를 돌려줬을 때)
export async function getIdToken(force = false) {
  if (!force && idToken && Date.now() < expiresAt - MARGIN_MS) return idToken
  if (!inflight) {
    inflight = (async () => {
      if (saved) {
        try {
          await refresh()
          return
        } catch (e) {
          if (e.code !== 'auth-invalid') throw e
          saved = null // 계정이 사라졌다 → 새 게스트 (서버가 지운 경우만)
        }
      }
      await signUp()
    })().finally(() => {
      inflight = null
    })
  }
  await inflight
  return idToken
}