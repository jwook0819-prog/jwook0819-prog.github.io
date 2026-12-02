// 서버 공통: 오류 타입·서버 전용 상수·시간·버전 비교·테스트 무제한 판정. Firebase 의존 없음.
import SHARED from '../shared/constants.js'

export { SHARED }

// 코드는 Firebase HttpsError 코드와 같은 문자열 (handlers 가 그대로 변환한다)
export class GameError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'GameError'
    this.code = code // 'invalid-argument' | 'failed-precondition' | 'permission-denied' | 'resource-exhausted' | 'not-found'
    this.details = details
  }
}

// ---- 서버 전용 규칙 값 (클라이언트와 공유하는 값은 shared/ 에서 온다) ----
export const MIN_DROP_INTERVAL_MS = 2500 // 직전 drop 과의 최소 간격 (집게 한 번 내려갔다 올라오는 데 걸리는 시간보다 충분히 짧게)
export const MAX_ACQUIRE_PER_DROP = 8 // 한 판(내리기)으로 얻을 수 있는 인형 수 상한 (굴러서 늦게 들어오는 것 포함해 넉넉히)
export const SESSION_TTL_MS = 24 * 3600 * 1000 // 정산이 안 온 세션은 이 시간이 지나면 만료
export const MAX_ACQUIRED_LIST = 500 // settle 요청 배열 길이 상한 (악성 입력 방어)
export const KST_OFFSET_MS = 9 * 3600 * 1000
export const SCHEMA_VERSION = 1

// 서버 시각(ms) → KST 날짜 'YYYY-MM-DD' (일일 리셋 기준: KST 자정)
export function kstDate(ms) {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10)
}

// '1.2.3' 형식 비교: a<b → -1, 같으면 0, a>b → 1. 숫자가 아닌 조각은 0 취급
export function compareVersion(a, b) {
  const pa = String(a ?? '0').split('.').map((x) => parseInt(x, 10) || 0)
  const pb = String(b ?? '0').split('.').map((x) => parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d < 0 ? -1 : 1
  }
  return 0
}

// 코인 무제한(테스트 서버) 허용 프로젝트. 이 목록에 없는 프로젝트(= prod 포함)에서는 TEST_UNLIMITED 환경 변수가 있어도 무시한다.
// 실제 dev 프로젝트 ID 가 omg-dev 가 아니면 여기에 추가한다. 'demo-' 로 시작하는 ID 는 에뮬레이터 전용이라 허용.
export const DEV_PROJECT_IDS = ['omg-dev']
export function isTestUnlimited(env = {}, projectId = '') {
  if (String(env.TEST_UNLIMITED) !== 'true') return false
  if (!projectId) return false
  return DEV_PROJECT_IDS.includes(projectId) || projectId.startsWith('demo-')
}

export const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
