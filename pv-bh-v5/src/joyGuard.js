// 조이스틱 고정 방지 (QA-024). 화면 밖 스와이프·알림센터·전화 등으로 pointerup/cancel 을 놓치면
// 조이스틱이 눌린 채 남고 화면 드래그까지 잠기던 문제를 막는 상태 기계. DOM 에 의존하지 않아 단위 시험이 가능하다.
//
// 쓰는 쪽(game.js)의 약속:
//  - 조이스틱에서 pointerdown → press(id, type, now)  (이미 눌린 상태면 새 터치가 기존 것을 대체한다)
//  - 해제 이벤트 → release(id)  (id 를 주면 그 포인터가 주인일 때만, 안 주면 무조건)
//  - document 의 touchstart/touchmove/touchend/touchcancel(capture) → touchEvent(e.touches.length, 조이스틱 위의 터치가 남았는지)
//    true 가 돌아오면 쓰는 쪽이 releaseJoy 를 부른다
//  - 매 프레임 → watchdog(now)  true 면 releaseJoy
//
// iOS 에서는 pointerId 와 Touch.identifier 가 달라 id 로 맞출 수 없으므로, "남은 터치 중 시작점이 조이스틱인 것이 있는가" 로 판단한다.

export const JOY_WATCHDOG_GRACE_MS = 300 // pointerdown 이 touchstart 보다 먼저 와서 생기는 짧은 어긋남은 봐 준다

export function createJoyGuard() {
  let pointer = null
  let type = ''
  let pressedAt = 0
  let touchCount = 0
  let touchSeen = false // 이 기기에서 터치 이벤트가 한 번이라도 왔는가 (안 오는 환경에서 와치독이 오작동하지 않게)
  return {
    get pointer() {
      return pointer
    },
    get locked() {
      return pointer !== null
    },
    owns: (id) => pointer !== null && id === pointer,
    // 새 포인터가 조이스틱을 잡는다. 이미 다른 포인터가 잡고 있었으면 true (쓰는 쪽이 이전 상태를 정리하도록 알림)
    press(id, pointerType, now) {
      const replaced = pointer !== null
      pointer = id
      type = pointerType || ''
      pressedAt = now
      return replaced
    },
    // id 를 주면 주인일 때만 해제. 해제됐으면 true
    release(id) {
      if (id !== undefined && id !== null && id !== pointer) return false
      const was = pointer !== null
      pointer = null
      type = ''
      return was
    },
    // 화면 전체 터치 이벤트: touches = 지금 화면에 닿은 손가락 수, joyHeld = 그중 조이스틱에서 시작한 터치가 있는가
    // 조이스틱이 눌려 있다고 믿는데(터치 포인터) 조이스틱 터치가 하나도 없으면 true (놓친 해제)
    touchEvent(touches, joyHeld) {
      touchCount = touches
      touchSeen = true
      return pointer !== null && type !== 'mouse' && !joyHeld
    },
    // 프레임마다: 터치 포인터로 잠겼는데 실제 터치가 0 이면 true
    watchdog(now) {
      if (pointer === null || type === 'mouse' || !touchSeen) return false
      return touchCount === 0 && now - pressedAt > JOY_WATCHDOG_GRACE_MS
    },
    // 마우스는 버튼을 뗀 채 움직이면 해제 (창 밖에서 뗀 경우)
    mouseMoveWithoutButton: (pointerType, buttons) => pointerType === 'mouse' && buttons === 0,
  }
}

// TouchList 에서 조이스틱 요소 안에서 시작한 터치가 있는가
export function joyTouchHeld(touches, contains) {
  for (let i = 0; i < touches.length; i++) if (contains(touches[i].target)) return true
  return false
}
