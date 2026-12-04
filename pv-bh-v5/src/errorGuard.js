// WebGL 컨텍스트 손실 · 전역 오류 처리.
//  - webglcontextlost: 모든 캔버스(본 화면·썸네일·도감 뷰어)를 캡처 단계에서 한 번에 받는다. preventDefault 후 안내 → 새로고침
//    (저장은 localStorage 에 있어 코인·진행 유지, 투입한 판은 시작 때 reconcileInserted 가 처리). 30초 안에 2번 넘게 반복되면 새로고침 대신 안내만 하고 복구를 기다린다.
//  - 오류: 항상 콘솔에만 남긴다. 화면 오류는 부팅이 끝나기 전의 동기 오류(error 이벤트)일 때만 onBootFatal 로 알린다. 부팅 후에는 게임을 건드리지 않는다.
import { canAutoReload, pushReload } from './reloadGuard.js?v=39'

// 프레임 루프 보호: 다음 프레임 예약을 먼저 하고 본문은 try/catch 로 감싼다 (한 번의 예외로 화면이 영구 정지하지 않게).
// 연속 오류는 처음 logMax 번만 기록하고 한 번 더 "생략" 안내 후 조용히 (성공 프레임이 나오면 다시 센다)
export function createFrameRunner({ schedule, body, onError, logMax = 5, log = console.error }) {
  let errCount = 0
  return function run(now) {
    schedule()
    try {
      body(now)
      errCount = 0
    } catch (e) {
      try {
        onError?.(now)
      } catch {}
      if (errCount < logMax) log('[화면] 프레임 오류 (루프는 계속)', e)
      else if (errCount === logMax) log('[화면] 프레임 오류가 계속됩니다 (이후 기록 생략)')
      errCount++
    }
  }
}

const KEY = 'omg.glreload'

function readHistory() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
function writeHistory(h) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(h))
  } catch {}
}

export function installErrorGuards({ t, isBooted, onBootFatal }) {
  let box = null
  const show = (text) => {
    if (!box) {
      box = document.createElement('div')
      box.setAttribute('role', 'alert')
      box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;max-width:80vw;padding:14px 18px;border-radius:14px;background:rgba(40,30,50,.92);color:#fff;font:600 15px/1.4 sans-serif;text-align:center;word-break:keep-all'
      document.body.appendChild(box)
    }
    box.textContent = text
  }
  const hide = () => {
    if (box) box.remove()
    box = null
  }

  window.addEventListener(
    'webglcontextlost',
    (e) => {
      // 2026-12-03: 캐릭터 그림용 보조 캔버스(화면 밖, data-snap-canvas)가 끊긴 것은 게임 화면 손실이 아니다.
      // 이것까지 새로고침으로 처리하면 스테이지 플레이 도중 앱이 다시 뜨며 홈으로 돌아간다.
      const tgt = e && e.target
      if (tgt && tgt.dataset && tgt.dataset.snapCanvas) return
      e.preventDefault() // 막지 않으면 브라우저가 복구를 포기한다
      console.warn('[화면] WebGL 컨텍스트 손실')
      const now = Date.now()
      const hist = readHistory()
      if (canAutoReload(hist, now)) {
        writeHistory(pushReload(hist, now))
        show(t('glReloading'))
        setTimeout(() => location.reload(), 600)
      } else {
        show(t('glLost')) // 반복 손실: 새로고침하지 않고 복구를 기다린다
      }
    },
    true,
  )
  window.addEventListener('webglcontextrestored', () => hide(), true)

  window.addEventListener('error', (e) => {
    if (/ResizeObserver/.test(String((e && e.message) || ''))) return // 브라우저가 가끔 내는 무해한 알림(게임에 영향 없음)
    console.error('[오류]', e && (e.error || e.message))
    if (!isBooted()) onBootFatal() // 로딩이 끝나기 전의 오류만 화면에 알린다
  })
  window.addEventListener('unhandledrejection', (e) => {
    console.error('[오류] 처리되지 않은 약속 실패', e && e.reason) // 화면은 건드리지 않는다
  })
}
