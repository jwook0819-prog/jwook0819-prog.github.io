// 비공개 테스트 빌드용 FPS 오버레이 (설정 > 도움말·정보 > '버전' 글자를 5번 연속 탭하면 켜지고, 다시 5번 탭하면 꺼진다).
// 출시 빌드(IS_TESTING=false)에서는 호출하는 쪽에서 분기가 걸려 번들에서 빠진다.
// 0.5초마다 한 번만 글자를 갱신한다 (프레임마다 DOM 을 건드리지 않음)

export function createPerfOverlay(getExtra) {
  let el = null
  let frames = 0
  let t0 = 0
  let sum = 0
  let worst = 0
  return {
    get on() {
      return !!el
    },
    toggle() {
      if (el) {
        el.remove()
        el = null
        return false
      }
      el = document.createElement('div')
      Object.assign(el.style, {
        position: 'fixed',
        right: '6px',
        bottom: 'calc(6px + env(safe-area-inset-bottom, 0px))',
        zIndex: '9999',
        padding: '3px 7px',
        borderRadius: '5px',
        background: 'rgba(0,0,0,0.65)',
        color: '#9f9',
        font: '11px/1.35 monospace',
        whiteSpace: 'pre',
        pointerEvents: 'none',
      })
      document.body.appendChild(el)
      frames = 0
      t0 = performance.now()
      sum = 0
      worst = 0
      return true
    },
    // 프레임마다 호출 (ms = 프레임 간격). 꺼져 있으면 아무것도 안 한다
    push(ms, now) {
      if (!el) return
      frames++
      sum += ms
      if (ms > worst) worst = ms
      const dt = now - t0
      if (dt < 500) return
      const fps = (frames * 1000) / dt
      const x = getExtra()
      el.textContent =
        `${fps.toFixed(0)} fps · 평균 ${(sum / frames).toFixed(1)}ms · 최악 ${worst.toFixed(0)}ms\n` +
        `품질 ${x.quality}${x.manual ? '(수동)' : '(자동)'} 단계 ${x.level} · 블룸 ${x.bloom ? '켬' : '끔'}\n` +
        `비율 ${x.pixelRatio.toFixed(2)} · 캔버스 ${x.w}x${x.h} (${((x.w * x.h) / 1e6).toFixed(1)}MP)\n` +
        `물리 스텝 최대 ${x.maxSteps}/프레임 · 그리기 ${x.calls} · 삼각형 ${x.tris}`
      frames = 0
      sum = 0
      worst = 0
      t0 = now
      x.resetSteps()
    },
  }
}
