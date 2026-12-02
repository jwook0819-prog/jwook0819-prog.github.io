// QA-024 조이스틱 고정 방지: 이벤트를 흉내 내 상태 기계(joyGuard.js)를 시험한다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createJoyGuard, joyTouchHeld, JOY_WATCHDOG_GRACE_MS } from '../src/joyGuard.js'

const inJoy = { id: 'joy' }
const other = { id: 'other' }
const contains = (n) => n === inJoy
const touches = (...t) => t.map((target) => ({ target }))

test('눌렀다 떼면 잠금 해제', () => {
  const g = createJoyGuard()
  assert.equal(g.locked, false)
  g.press(1, 'touch', 0)
  assert.equal(g.locked, true)
  assert.equal(g.release(1), true)
  assert.equal(g.locked, false)
})

test('주인이 아닌 포인터의 해제는 무시, id 없는 해제는 무조건', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 0)
  assert.equal(g.release(2), false)
  assert.equal(g.locked, true)
  assert.equal(g.release(), true)
  assert.equal(g.locked, false)
})

test('해제를 놓친 뒤 새 pointerdown 이 오면 교체된다 (예전엔 영구 고정)', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 0)
  // pointerup 을 놓침. 새 손가락:
  assert.equal(g.press(2, 'touch', 1000), true) // 교체됨을 알림
  assert.equal(g.owns(2), true)
  assert.equal(g.owns(1), false)
  assert.equal(g.release(1), false) // 늦게 온 옛 손가락의 해제는 새 것을 풀지 않는다
  assert.equal(g.locked, true)
})

test('touchend: 남은 터치에 조이스틱 터치가 없으면 해제 신호', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 0)
  assert.equal(g.touchEvent(2, joyTouchHeld(touches(inJoy, other), contains)), false) // 다른 손가락만 뗐다
  assert.equal(g.touchEvent(1, joyTouchHeld(touches(other), contains)), true) // 조이스틱 손가락이 사라졌다
  assert.equal(g.touchEvent(0, joyTouchHeld(touches(), contains)), true)
})

test('마우스로 잡은 조이스틱은 터치 이벤트로 풀리지 않는다', () => {
  const g = createJoyGuard()
  g.press(1, 'mouse', 0)
  assert.equal(g.touchEvent(0, false), false)
  assert.equal(g.watchdog(99999), false)
  assert.equal(g.mouseMoveWithoutButton('mouse', 0), true)
  assert.equal(g.mouseMoveWithoutButton('mouse', 1), false)
  assert.equal(g.mouseMoveWithoutButton('touch', 0), false)
})

test('와치독: 터치 0개인데 잠겨 있으면 해제 (짧은 유예 뒤)', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 1000)
  assert.equal(g.watchdog(1000 + 10), false) // 터치 이벤트를 아직 못 본 환경
  g.touchEvent(1, true) // 정상: 조이스틱 터치 1개
  assert.equal(g.watchdog(5000), false)
  g.touchEvent(0, false) // 전부 뗐는데 pointerup 을 놓침
  g.release() // (touchEvent 가 true 를 돌려줬다면 쓰는 쪽이 해제한다 — 여기선 와치독만 시험하려고 다시 잠금)
  g.press(2, 'touch', 6000)
  assert.equal(g.watchdog(6000 + JOY_WATCHDOG_GRACE_MS - 1), false)
  assert.equal(g.watchdog(6000 + JOY_WATCHDOG_GRACE_MS + 1), true)
})

test('와치독: 터치 이벤트가 한 번도 안 오는 환경에서는 오작동하지 않는다', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 0)
  assert.equal(g.watchdog(100000), false)
})

test('와치독: 터치가 남아 있으면 계속 눌린 것으로 본다', () => {
  const g = createJoyGuard()
  g.press(1, 'touch', 0)
  g.touchEvent(1, true)
  assert.equal(g.watchdog(60000), false)
})
