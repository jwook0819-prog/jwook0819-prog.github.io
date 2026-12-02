// 네트워크 한 겹: fetch + 시간 제한. 네트워크 오류·시간 초과·게이트웨이 오류는 모두 code 'offline' 으로 표준화한다.
import { REQUEST_TIMEOUT_MS } from './config.js?v=18'

export class ServerError extends Error {
  // code: 'offline' | 서버 오류 이름(insufficient-coins 등) | 'auth-failed' | 'auth-invalid' | 'bad-response'
  constructor(code, { status = '', details = null } = {}) {
    super(code)
    this.name = 'ServerError'
    this.code = code
    this.status = status // 'FAILED_PRECONDITION' 같은 gRPC 상태 이름 (있을 때)
    this.details = details
  }
}

// body: { json } 또는 { form } . 반환: { status, json } (JSON 이 아니면 json=null)
export async function post(url, body, headers = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  let status = 0
  let text = ''
  try {
    const isForm = body.form !== undefined
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': isForm ? 'application/x-www-form-urlencoded' : 'application/json', ...headers },
      body: isForm ? body.form : JSON.stringify(body.json),
      signal: ctl.signal,
    })
    status = res.status
    text = await res.text()
  } catch {
    throw new ServerError('offline')
  } finally {
    clearTimeout(timer)
  }
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    // JSON 이 아닌 응답 (게이트웨이 오류 페이지 등)
  }
  return { status, json }
}