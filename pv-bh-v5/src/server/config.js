// 서버(Firebase) 연결 설정. 값은 빌드 모드별 .env 파일에서 온다 (game\.env.production / .env.testmode — 예시는 .env.*.example).
// 값이 비어 있으면 SERVER_ON=false → 앱은 지금처럼 기기 저장(localStorage)만 쓰는 '로컬 모드'로 동작한다.
//  - 출시 빌드(production)는 prod 프로젝트, 테스트 빌드(testmode)는 dev 프로젝트에만 붙인다 (섞지 말 것).
const env = ({ DEV: false, MODE: 'production', BASE_URL: './' })

export const FB_API_KEY = String(env.VITE_FB_API_KEY || '').trim()
export const FB_PROJECT_ID = String(env.VITE_FB_PROJECT_ID || '').trim()
export const FB_REGION = String(env.VITE_FB_REGION || 'asia-northeast3').trim()

// 에뮬레이터·시험용 주소 덮어쓰기 (비우면 실제 Firebase 주소)
//  VITE_FB_FUNCTIONS_URL 예: http://127.0.0.1:5001/demo-omg/asia-northeast3   VITE_FB_AUTH_HOST 예: http://127.0.0.1:9099
const functionsOverride = String(env.VITE_FB_FUNCTIONS_URL || '').trim().replace(/\/+$/, '')
const authHost = String(env.VITE_FB_AUTH_HOST || '').trim().replace(/\/+$/, '')

export const SERVER_ON = !!(FB_API_KEY && FB_PROJECT_ID)

export const FUNCTIONS_BASE = functionsOverride || `https://${FB_REGION}-${FB_PROJECT_ID}.cloudfunctions.net`
export const SIGNUP_URL = `${authHost || 'https://identitytoolkit.googleapis.com'}${authHost ? '/identitytoolkit.googleapis.com' : ''}/v1/accounts:signUp?key=${encodeURIComponent(FB_API_KEY)}`
export const TOKEN_URL = `${authHost || 'https://securetoken.googleapis.com'}${authHost ? '/securetoken.googleapis.com' : ''}/v1/token?key=${encodeURIComponent(FB_API_KEY)}`

export const REQUEST_TIMEOUT_MS = 8000