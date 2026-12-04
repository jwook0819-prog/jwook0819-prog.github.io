// 비공개 테스트 빌드용 화면 크기 진단 오버레이 (설정 > 도움말·정보 > '버전' 글자를 5번 연속 탭하면 FPS 오버레이와 함께 켜지고 꺼진다. 2026-10-29)
// 실기기에서 화면 위·아래 가장자리가 깜빡일 때, 웹뷰 크기(innerHeight)·안전 영역 값이 실제로 계속 바뀌는지 숫자로 보려고 만들었다.
// 어느 화면에서나 쓸 수 있게 게임 루프와 무관하게 0.25초마다 DOM 글자만 갱신한다 (꺼져 있으면 이벤트만 세고 아무것도 안 그린다)

export function createViewportDiag() {
  let el = null
  let timer = 0
  let probe = null
  // 5초 창 안에서 값이 바뀐 횟수 (깜빡임이면 계속 올라간다)
  const events = { resize: [], vvresize: [], vvscroll: [] }
  const heights = [] // [시각, innerHeight]
  let lastH = -1

  const now = () => performance.now()
  const trim = (arr, t) => {
    while (arr.length && t - (Array.isArray(arr[0]) ? arr[0][0] : arr[0]) > 5000) arr.shift()
  }
  const onResize = () => events.resize.push(now())
  const onVvResize = () => events.vvresize.push(now())
  const onVvScroll = () => events.vvscroll.push(now())
  window.addEventListener('resize', onResize)
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onVvResize)
    window.visualViewport.addEventListener('scroll', onVvScroll)
  }

  function ua() {
    const u = navigator.userAgent
    const chrome = (/Chrome\/([\d.]+)/.exec(u) || [])[1] || '?'
    const android = (/Android ([\d.]+)/.exec(u) || [])[1] || '?'
    const model = (/;\s*([^;)]+?)\s+Build/.exec(u) || /;\s*([^;)]+)\)/.exec(u) || [])[1] || '?'
    return { chrome, android, model }
  }

  function readEnv() {
    if (!probe) {
      probe = document.createElement('div')
      probe.setAttribute('style', 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)')
      document.body.appendChild(probe)
    }
    const cs = getComputedStyle(probe)
    return [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((v) => parseFloat(v) || 0)
  }

  function varPx(name) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    return v ? parseFloat(v) || 0 : '-'
  }

  function render() {
    const t = now()
    for (const k of Object.keys(events)) trim(events[k], t)
    const h = window.innerHeight
    if (h !== lastH) {
      heights.push([t, h])
      lastH = h
    }
    trim(heights, t)
    const vv = window.visualViewport
    const e = readEnv()
    const u = ua()
    const distinct = new Set(heights.map((x) => x[1]))
    el.textContent =
      `${u.model} · Android ${u.android} · WebView ${u.chrome}\n` +
      `inner ${window.innerWidth}x${window.innerHeight} · screen ${screen.width}x${screen.height} · dpr ${window.devicePixelRatio}\n` +
      `vv ${vv ? `${vv.width.toFixed(0)}x${vv.height.toFixed(0)} s${vv.scale.toFixed(2)} off(${vv.offsetLeft.toFixed(0)},${vv.offsetTop.toFixed(0)})` : '없음'}\n` +
      `env 위${e[0]} 오${e[1]} 아${e[2]} 왼${e[3]} · 주입 위${varPx('--safe-area-inset-top')} 아${varPx('--safe-area-inset-bottom')}\n` +
      `5초간 resize ${events.resize.length} · vv.resize ${events.vvresize.length} · vv.scroll ${events.vvscroll.length}\n` +
      `5초간 높이 변경 ${heights.length - 1}회 (값 ${[...distinct].join('/')})`
  }

  return {
    get on() {
      return !!el
    },
    toggle() {
      if (el) {
        clearInterval(timer)
        el.remove()
        el = null
        return false
      }
      el = document.createElement('div')
      // inset 단축 속성은 구형 웹뷰에서 안 먹으므로 top/left 를 따로 쓴다
      Object.assign(el.style, {
        position: 'fixed',
        top: '40px',
        left: '4px',
        zIndex: '9999',
        padding: '3px 7px',
        borderRadius: '5px',
        background: 'rgba(0,0,0,0.7)',
        color: '#8ff',
        font: '10px/1.35 monospace',
        whiteSpace: 'pre',
        pointerEvents: 'none',
      })
      document.body.appendChild(el)
      events.resize.length = events.vvresize.length = events.vvscroll.length = 0
      heights.length = 0
      lastH = -1
      render()
      timer = setInterval(render, 250)
      return true
    },
  }
}
