// 화면 매니저 (화면 스택 + 브라우저 history).
//  - 화면(screen)은 한 번에 하나만 보이고 바뀔 때 페이드. 팝업(popup)은 화면 위에 겹쳐 뜬다 (아래 화면은 그대로 보임).
//  - 스택에 한 칸 쌓을 때마다 history.pushState 를 한 번 한다. 뒤로 가기(브라우저·안드로이드 백버튼·제스처) = popstate → 스택 한 칸 pop.
//    앱의 [뒤로] 버튼도 history.back() 만 부르므로 같은 길을 탄다 (docs/APP_FLOW.md 2-12 뒤로 가기 표).
//  - 맨 아래 "경계" history 칸(d=0)이 있어서, 홈에서 뒤로 가면 곧바로 앱이 닫히지 않고 종료 확인 팝업이 뜬다.
//  - 화면 정의: register(이름, { kind: 'screen'|'popup', create(params) → inst })
//    inst = { el?, show({resumed}), hide(), destroy(), interceptsBack() → true 면 뒤로 가기를 가로챔, onBack() }
//    el 이 없는 화면(플레이: 이미 index.html 에 있는 게임 화면)도 가능.
export function createNav(root) {
  const defs = {}
  const stack = [] // { name, kind, inst, ghost, shown, seen }
  let booted = false

  const depth = () => stack.filter((e) => !e.ghost).length

  function make(name, params, ghost = false) {
    const def = defs[name]
    if (!def) throw new Error(`화면 없음: ${name}`)
    const inst = def.create(params || {})
    if (inst.el) {
      inst.el.classList.add(def.kind === 'popup' ? 'popup' : 'screen')
      root.append(inst.el)
    }
    return { name, kind: def.kind, inst, ghost, shown: false, seen: false }
  }

  function drop(e) {
    if (e.shown) {
      e.shown = false
      e.inst.hide?.()
    }
    e.inst.destroy?.()
    const el = e.inst.el
    if (el) {
      el.classList.remove('show')
      el.classList.add('closing')
      setTimeout(() => el.remove(), 300)
    }
  }

  // 스택 상태에 맞게 보이기·숨기기 (맨 위 화면과 그 위 팝업만 보인다)
  function sync() {
    let topScreen = 0
    stack.forEach((e, i) => {
      if (e.kind === 'screen') topScreen = i
    })
    stack.forEach((e, i) => {
      const visible = i >= topScreen
      if (visible && !e.shown) {
        e.shown = true
        const el = e.inst.el
        if (el) {
          void el.offsetWidth // 처음 그릴 때도 전환(페이드·팝업 애니메이션)이 보이게
          el.classList.add('show')
        }
        e.inst.show?.({ resumed: e.seen })
        e.seen = true
      } else if (!visible && e.shown) {
        e.shown = false
        e.inst.el?.classList.remove('show')
        e.inst.hide?.()
      }
    })
    const top = stack[topScreen]
    document.body.dataset.screen = top ? top.name : ''
  }

  function push(name, params) {
    stack.push(make(name, params))
    history.pushState({ d: depth() }, '')
    sync()
  }

  // 맨 위 칸을 새 화면으로 바꾼다 (history 칸 수는 그대로). 예: 시작 팝업 → 플레이
  function replaceTop(name, params) {
    const old = stack.pop()
    if (old) drop(old)
    stack.push(make(name, params))
    history.replaceState({ d: depth() }, '')
    sync()
  }

  // 시작 화면 설정 (맨 아래 경계 칸 + 첫 화면 칸)
  function boot(name, params) {
    stack.splice(0).forEach(drop)
    history.replaceState({ d: 0 }, '')
    stack.push(make(name, params))
    history.pushState({ d: 1 }, '')
    sync()
    if (!booted) {
      booted = true
      window.addEventListener('popstate', onPop)
    }
  }

  const back = () => history.back()

  function exitOpen() {
    return stack.some((e) => e.ghost)
  }

  function onPop(ev) {
    const d = ev.state && Number.isFinite(ev.state.d) ? ev.state.d : 0
    if (d > 0 && d >= depth()) return // 앞으로 가기 등: 무시
    if (d <= 0) {
      // 경계 칸에 도착 = 홈에서 한 번 더 뒤로. 열린 화면이 있으면 홈까지 정리하고 종료 확인
      while (depth() > 1) drop(stack.splice(stack.findLastIndex((e) => !e.ghost), 1)[0])
      sync()
      if (!exitOpen()) {
        stack.push(make('exit', {}, true))
        sync()
      }
      return
    }
    while (depth() > d) {
      const top = stack[stack.length - 1]
      if (top.inst.interceptsBack?.()) {
        history.pushState({ d: depth() }, '') // 칸을 되돌려 놓고 화면이 정한 동작을 한다 (예: 일시정지 팝업)
        top.inst.onBack?.()
        sync()
        return
      }
      drop(stack.pop())
    }
    sync()
  }

  // 종료 확인 팝업(history 칸이 없는 "유령" 팝업)에서 [취소]
  function cancelExit() {
    const i = stack.findIndex((e) => e.ghost)
    if (i < 0) return
    drop(stack.splice(i, 1)[0])
    history.pushState({ d: depth() }, '')
    sync()
  }

  // 안드로이드 하드웨어 백버튼: history.back() 으로 popstate 길을 태우고, WebView 가 history 를 못 되돌리면(popstate 없음) 같은 동작을 직접 한다
  function systemBack() {
    if (exitOpen()) return cancelExit() // 종료 확인 팝업이 떠 있으면 백버튼 = [취소]
    let fired = false
    const mark = () => (fired = true)
    window.addEventListener('popstate', mark, { once: true })
    history.back()
    setTimeout(() => {
      window.removeEventListener('popstate', mark)
      if (fired) return
      if (exitOpen()) return cancelExit()
      onPop({ state: { d: Math.max(0, depth() - 1) } })
    }, 250)
  }

  return {
    register: (name, def) => (defs[name] = def),
    boot,
    push,
    replaceTop,
    back,
    systemBack,
    cancelExit,
    go: (n) => history.go(n),
    relabel: () => stack.forEach((e) => e.inst.relabel?.()),
    depth,
    top: () => stack[stack.length - 1],
    current: () => (stack.filter((e) => e.kind === 'screen').pop() || {}).name,
  }
}
