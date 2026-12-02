// 뽑기 1회의 자동 동작 순서 (게임과 헤드리스 테스트가 같은 코드를 쓴다)
// 내리기(최저 높이까지 인형을 꾹 누르며, 더 못 누르면 멈춤) → 닫기 → 잡고 기다림 → 올리기 → 출구 위로 이동(끝에서 감속) → 잡기 전 벌림 수준으로 벌림 → 열린 채 기다림 → 끝
// 쥐는 힘: 잡은 지점~출구 거리(가까우면 약, 멀면 강) × 시간 곡선(닫힘 100% → 상승 끝 GRIP_ASCEND_END → 운반 끝 GRIP_CARRY_END) × 스테이지 gripScale
// 끝나면 집게는 출구 위에 그대로 머문다 (다음 판도 여기서 시작). 무작위 요소 없음.
import {
  STEP,
  HUB_BOTTOM,
  SPEED,
  DESCEND_SPEED,
  ASCEND_SPEED,
  PRESS_SPEED,
  CLAW_OPEN_ANGLE,
  CLAW_RELEASE_ANGLE,
  CLAW_CLOSE_TARGET,
  CLOSE_TIME,
  CLOSE_FAST_TIME,
  CLOSE_PAUSE_TIME,
  CLOSE_STUTTER_K,
  HOLD_TIME,
  RELEASE_TIME,
  RELEASE_DELAY,
  SLIP_RESCUE_TIME,
  CARRY_SPEED,
  CARRY_ACCEL_TIME,
  CARRY_DECEL_DIST,
  CARRY_END_SPEED,
  SWAY_CARRY_END_DIST,
  DROP_WAIT,
  CLAW_PRESS_SLOW,
  CLAW_PRESS_MIN_SPEED,
  CLAW_STALL_FORCE,
  CLAW_STALL_TIME,
  CLAW_PUSH_CAP_START,
  CLAW_PUSH_CAP_END,
  GRIP_PRESS_DEPTH,
  GRIP_PRESS_TIME,
  SPLAY_START,
  SPLAY_END,
  SPLAY_STOP,
  SPLAY_MIN_SPEED,
  SPLAY_SCALE_4_DESCEND,
  SPLAY_SCALE_4_PRESS,
  GRIP_MIN_BODY_DEPTH,
  GRIP_BODY_MIN_SPEED,
  GRIP_MAX_PRESS_TIME,
  GRIP_TIP_EXTRA_DEPTH,
  GRIP_TIP_EXTRA_TIME,
  CLAW_SPREAD_STOP,
  CLAW_NEAR_SPEED,
  CLAW_RELIEF,
  CLAW_RELIEF_SPEED,
  GRIP_NEAR,
  GRIP_NEAR_DIST,
  GRIP_FAR,
  GRIP_FAR_DIST,
  GRIP_ASCEND_END,
  GRIP_CARRY_DROP_FRAC,
} from './config.js?v=23'
import { CLAW_HOME } from './claw.js?v=23'

export function createGrabSequence(claw) {
  // onStutter: 닫다가 멈칫하는 순간 (화면 떨림·진동 연출용), onAscended: 다 올라갔을 때
  const seq = { phase: 'idle', t: 0, stopReason: '', stopY: 0, gripDist: 1, onAscended: null, onStutter: null }
  let stallT = 0 // 하강 중 "더 못 누름" 상태가 이어진 시간
  let touchY = null // 첫 접촉 때 허브 높이
  let touchT = 0 // 첫 접촉 뒤 누른 시간
  let hubSeen = false // 허브·플런저가 인형에 닿았는지 (안 닿고 발 끝만 닿았으면 더 내려간다)
  let carryD0 = 1 // 운반 시작 때 출구까지 거리 (힘 곡선 진행 비율용)

  // 닫는 비율 (0 = 벌림, 1 = 다 닫음) — 빠르게 K 까지(감속 곡선) → 멈칫 → 마저 조임. 시간만의 함수라 매번 같다
  const FINISH_TIME = Math.max(0.01, CLOSE_TIME - CLOSE_FAST_TIME - CLOSE_PAUSE_TIME)
  function closeRatio(t) {
    if (t < CLOSE_FAST_TIME) {
      const u = t / CLOSE_FAST_TIME
      return CLOSE_STUTTER_K * (1 - (1 - u) * (1 - u))
    }
    if (t < CLOSE_FAST_TIME + CLOSE_PAUSE_TIME) return CLOSE_STUTTER_K
    const u = Math.min((t - CLOSE_FAST_TIME - CLOSE_PAUSE_TIME) / FINISH_TIME, 1)
    return CLOSE_STUTTER_K + (1 - CLOSE_STUTTER_K) * u
  }

  function set(phase) {
    seq.phase = phase
    seq.t = 0
  }

  // 목표 지점으로 수평 이동. 도착하면 true
  function moveToward(target, step) {
    const { hub } = claw
    const dx = target.x - hub.x
    const dz = target.z - hub.z
    const d = Math.hypot(dx, dz)
    if (d <= step) {
      hub.x = target.x
      hub.z = target.z
      return true
    }
    hub.x += (dx / d) * step
    hub.z += (dz / d) * step
    return false
  }

  // 출구로 옮기는 속도: 출발 후 CARRY_ACCEL_TIME 동안 올리고, 도착 전 CARRY_DECEL_DIST 부터 부드럽게(이징) 줄인다 (최저 CARRY_END_SPEED). 거의 서듯이 도착해야 인형이 안 떨어지고 흔들림도 가라앉는다
  const homeDist = () => Math.hypot(CLAW_HOME.x - claw.hub.x, CLAW_HOME.z - claw.hub.z)
  function carrySpeed() {
    const up = Math.min(1, seq.t / CARRY_ACCEL_TIME)
    const u = Math.min(1, homeDist() / CARRY_DECEL_DIST)
    const down = Math.sin((u * Math.PI) / 2) // 1 → 0 으로 부드럽게
    return Math.max(CARRY_END_SPEED, CARRY_SPEED * Math.min(up, down))
  }

  seq.start = () => {
    claw.setTarget(CLAW_OPEN_ANGLE, true)
    stallT = 0
    touchY = null
    touchT = 0
    hubSeen = false
    claw.setGripPower(1)
    claw.endTipAssist()
    claw.setSlip(false)
    claw.restoreStuck()
    claw.setSwayMode('drop') // 내려가는 동안은 흔들림이 거의 그대로 남는다 (타이밍으로 흔들어 잡기). 조이스틱 입력은 받지 않는다
    set('descend')
  }

  // 물리 한 단계(STEP)마다 호출. world.step() 전에 부른다
  seq.update = (dt = STEP) => {
    const { hub } = claw
    seq.t += dt
    switch (seq.phase) {
      case 'descend': {
        // 닿았다고 멈추지 않는다: 최저 높이까지 계속 내려가며 인형을 누른다. 반력이 커지면 느려지고, 더 못 누르면(CLAW_STALL_*) 멈춘다
        const sn = claw.sense()
        stallT = sn.push >= CLAW_STALL_FORCE || (sn.spread > CLAW_SPREAD_STOP && sn.pressed.size > 0) ? stallT + dt : 0
        // 눌러 잡기: 첫 접촉(상품) 높이를 기억하고, GRIP_PRESS_DEPTH 만큼 더 내려가거나 GRIP_PRESS_TIME 이 지나야 닫는다
        if (sn.pressed.size > 0) {
          if (touchY === null) touchY = hub.y
          touchT += dt
        }
        // 발 끝만 닿은 경우(허브·플런저는 아직 안 닿음)는 눌러 내려가는 깊이·시간을 GRIP_TIP_EXTRA_* 만큼 더 준다 (발 끝이 다른 인형을 건드려도 조금 더 내려간 뒤 잡는다)
        if (sn.hubTouch) hubSeen = true
        const needDepth = GRIP_PRESS_DEPTH + (hubSeen ? 0 : GRIP_TIP_EXTRA_DEPTH) + claw.perkDepth()
        const needTime = GRIP_PRESS_TIME + (hubSeen ? 0 : GRIP_TIP_EXTRA_TIME)
        // 벽 쪽 발이 인형에 밀려 벌림 한계를 넘기 시작하면(유리벽에 파고들 위험) 추가 깊이는 포기하고 기본 깊이 규칙으로 닫는다
        const wallPush = !hubSeen && sn.wallSpread > CLAW_SPREAD_STOP * 0.3
        // 발 끝이 닿았다고 닫지 않는다: 몸통이 첫 접촉 뒤 GRIP_MIN_BODY_DEPTH 이상 내려가야 시간·"더 못 누름" 조건이 통한다 (안 내려가는 채로 GRIP_MAX_PRESS_TIME 지나면 그 자리에서 닫음)
        const bodyDown = touchY !== null && (touchY - hub.y >= GRIP_MIN_BODY_DEPTH || touchT >= GRIP_MAX_PRESS_TIME)
        const pressed = touchY !== null && (touchY - hub.y >= (wallPush ? GRIP_PRESS_DEPTH : needDepth) || (bodyDown && touchT >= (wallPush ? GRIP_PRESS_TIME : needTime)))
        const why = sn.floor ? 'floor' : pressed ? 'product' : stallT >= CLAW_STALL_TIME && touchT >= GRIP_PRESS_TIME && bodyDown ? 'product' : hub.y <= HUB_BOTTOM ? 'bottom' : null
        if (why) {
          seq.stopReason = why
          seq.stopY = hub.y
          // 잡은 지점~출구 수평 거리 → 쥐는 힘 거리 배율 (가까우면 약, 멀면 강)
          seq.gripDist = GRIP_NEAR + (GRIP_FAR - GRIP_NEAR) * Math.max(0, Math.min(1, (homeDist() - GRIP_NEAR_DIST) / (GRIP_FAR_DIST - GRIP_NEAR_DIST)))
          claw.setGripDist(seq.gripDist)
          claw.setGripPower(1)
          claw.setSwayMode('calm') // 닫기·올리기 동안은 빨리 가라앉힌다 (잡은 인형이 떨어지지 않게)
          set('close')
          break
        }
        const slow = Math.max(0, Math.min(1, (sn.push - CLAW_PRESS_SLOW) / (CLAW_STALL_FORCE - CLAW_PRESS_SLOW)))
        // 힘 상한: 인형 더미를 누르는 총 반력이 CLAW_PUSH_CAP_START 를 넘으면 내려가는 속도를 줄여 CLAW_PUSH_CAP_END 에서 멈춘다 (키네마틱 허브가 끝없이 눌러 발이 인형 속으로 파고드는 것 방지. 힘이 풀리면 다시 내려감)
        let cap = Math.max(0, Math.min(1, (sn.force - CLAW_PUSH_CAP_START) / (CLAW_PUSH_CAP_END - CLAW_PUSH_CAP_START)))
        if (touchY !== null && touchY - hub.y < GRIP_MIN_BODY_DEPTH) cap = Math.min(cap, 1 - GRIP_BODY_MIN_SPEED) // 몸통이 아직 덜 내려갔으면 완전히 멈추지 않고 천천히라도 계속 내려간다
        // 발이 인형에 밀려 벌림 각도보다 더 벌어지면 감속(SPLAY_START~SPLAY_END → SPLAY_MIN_SPEED 배), SPLAY_STOP 에서 정지
        const ex = (Math.max(...claw.angles()) - CLAW_OPEN_ANGLE) * (claw.getFingerCount() === 4 ? (touchY === null ? SPLAY_SCALE_4_DESCEND : SPLAY_SCALE_4_PRESS) : 1)
        // 인형이 가까이 오지도 않았는데 발이 벌어진 것은 흔들림·회전 관성 때문이다: 감속하지 않는다 (조이스틱·회전 버튼을 흔들며 내려도 하강 속도가 같게)
        const touching = touchY !== null || sn.pressed.size > 0 || sn.hubTouch || sn.near
        const ramp = (a, b) => Math.max(0, Math.min(1, (ex - a) / (b - a)))
        const splayMul = !touching ? 1 : (1 - (1 - SPLAY_MIN_SPEED) * ramp(SPLAY_START, SPLAY_END)) * (1 - ramp(SPLAY_END, SPLAY_STOP))
        hub.y = Math.max(HUB_BOTTOM, hub.y - (sn.near ? SPEED * CLAW_NEAR_SPEED : touchY !== null ? PRESS_SPEED : DESCEND_SPEED) * splayMul *(1 - (1 - CLAW_PRESS_MIN_SPEED) * slow) * (1 - cap) * dt)
        break
      }
      case 'close': {
        claw.sense()
        // 인형을 눌러 멈췄다면 닫는 동안 살짝(CLAW_RELIEF) 물러나 눌린 압력을 푼다 (발이 인형에 밀려 벽 쪽으로 벌어지지 않게)
        if ((seq.stopReason === 'product' || seq.stopReason === 'floor') && hub.y < seq.stopY + CLAW_RELIEF) hub.y = Math.min(seq.stopY + CLAW_RELIEF, hub.y + CLAW_RELIEF_SPEED * dt)
        const k = closeRatio(seq.t)
        claw.setTarget(CLAW_OPEN_ANGLE + (CLAW_CLOSE_TARGET - CLAW_OPEN_ANGLE) * k)
        if (seq.onStutter && seq.t >= CLOSE_FAST_TIME && seq.t - dt < CLOSE_FAST_TIME) seq.onStutter()
        if (seq.t >= CLOSE_TIME) set('hold')
        break
      }
      case 'hold':
        claw.sense()
        if (seq.t >= HOLD_TIME) {
          claw.latchTipAssist() // 끝부분만 물려도 상승 초반에 살짝 들리게 도울 인형을 정한다 (GRIP_TIP_ASSIST_*)
          set('ascend')
        }
        break
      case 'ascend': {
        claw.sense()
        hub.y = Math.min(claw.getHubTop(), hub.y + ASCEND_SPEED * dt)
        claw.tipAssist(hub.y - seq.stopY)
        const prog = Math.min(1, (hub.y - seq.stopY) / Math.max(1e-6, claw.getHubTop() - seq.stopY))
        claw.setGripPower(1 + (GRIP_ASCEND_END - 1) * prog) // 100% → 상승 끝 GRIP_ASCEND_END
        if (hub.y >= claw.getHubTop()) {
          claw.endTipAssist()
          if (seq.onAscended) seq.onAscended()
          carryD0 = Math.max(0.5, homeDist())
          claw.setSwayMode('carry') // 출구로 옮기는 동안은 살짝만 흔들린다 (갑자기 서면 인형이 떨어지지 않게 속도도 부드럽게 올리고 줄인다)
          set('carry')
        }
        break
      }
      case 'carry': {
        claw.sense()
        const d = homeDist()
        claw.setGripPower(GRIP_ASCEND_END + (claw.carryEnd() - GRIP_ASCEND_END) * Math.min(1, Math.max(0, (1 - d / carryD0) / GRIP_CARRY_DROP_FRAC))) // 운반 시작 직후 GRIP_CARRY_END 까지 바로 풀고 유지
        if (d < SWAY_CARRY_END_DIST) claw.setSwayMode('carryEnd') // 출구 도착 전 구간: 흔들림을 강하게 잡는다
        if (moveToward(CLAW_HOME, carrySpeed() * dt)) set('release')
        break
      }
      case 'release': {
        // 쥔 각도 → 잡기 전 벌림 각도(CLAW_RELEASE_ANGLE)로 RELEASE_TIME 동안 연다
        claw.setSlip(true) // 출구에 서서 놓는 동안만 집게-인형 마찰 0 (놓기가 끝나면 dropWait 끝에서 원복)
        claw.sense()
        const k = Math.min(Math.max(0, seq.t - RELEASE_DELAY) / RELEASE_TIME, 1)
        claw.setTarget(CLAW_CLOSE_TARGET + (CLAW_RELEASE_ANGLE - CLAW_CLOSE_TARGET) * k, true)
        if (k >= 1) set('dropWait')
        break
      }
      case 'dropWait':
        // 열린 채로 기다린다 (상품이 떨어질 시간)
        claw.sense()
        if (seq.t >= SLIP_RESCUE_TIME) claw.freeStuck() // 그래도 끼어 있는 인형은 집게와 충돌을 끈다 (구제)
        if (seq.t >= DROP_WAIT) {
          claw.setSlip(false)
          claw.setTarget(CLAW_OPEN_ANGLE, true) // 평소 벌린 각도로 되돌림
          claw.setSwayMode('move') // 다음 판 조이스틱 조작은 평소 감쇠로 (운반 중 강한 감쇠가 남지 않게)
          set('done')
        }
        break
    }
    return seq.phase
  }

  return seq
}
