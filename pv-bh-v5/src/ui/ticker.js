// 1초 타이머 하나를 여럿이 나눠 쓴다 (코인 시간 충전 계산 + 화면의 남은 시간 표시 갱신)
import { applyRefill } from '../economy.js?v=20'
import { pollClockSync } from '../clockSync.js?v=20'

const fns = new Set()
let id = 0

export function onTick(fn) {
  fns.add(fn)
  return () => fns.delete(fn)
}

export function startTicker() {
  if (id) return
  const tick = () => {
    // 한 작업이 예외를 던져도 나머지 작업이 멈추지 않게 각각 감싼다
    const safe = (f) => {
      try {
        f()
      } catch (e) {
        console.error('[틱] 작업 실패', e)
      }
    }
    safe(applyRefill)
    safe(pollClockSync) // 기기 시계가 크게 바뀐 걸 감지했거나 신뢰 시각이 오래 없으면 재확인 (실패는 조용히 무시)
    for (const f of [...fns]) safe(f)
  }
  id = setInterval(tick, 1000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick() // 앱으로 돌아올 때 바로 계산
  })
}
