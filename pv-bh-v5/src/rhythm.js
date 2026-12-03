// 리듬 진동 바닥 (브라질 기믹): 바닥이 고정된 박자로 흔들려 인형이 조금씩 출구 쪽으로 밀린다.
// 바닥 콜라이더는 움직이지 않는다(sleep·결정성·집게 접촉 안정). 대신 박자마다 상자 안 인형에 약한 수평 임펄스(질량 x strength)를 준다.
// 박자는 '물리 스텝 수'로 센다(프레임 시간 아님) → 같은 조작 = 같은 결과. 무작위 없음. 순수 물리 + 계산만 있는 파일이라 node 테스트도 그대로 쓴다.
// 스테이지 데이터: rhythm: { period(초, 1.4~2.4), strength(속도 변화 m/s), dir('exit' = 출구 중심 쪽 | 각도(도): 0=+x, 90=+z) }
import { STEP } from './config.js?v=35'
import { EXIT_POS } from './machine.js?v=35'

export const BEAT_WARN = 0.3 // 박자 직전 예고 신호 길이 (초)
export const BEAT_PULSE = 0.15 // 박자 순간 들썩임·번쩍임 길이 (초)
const LIFT = 0.1 // 살짝 위로 섞는 성분 (strength 의 비율): 바닥에서 미끄러지게

export const beatSteps = (r) => Math.max(1, Math.round(r.period / STEP))
// n = 플레이 시작부터 센 스텝 수. 박자 스텝이면 true (n=0 은 박자 아님)
export const isBeatStep = (r, n) => n > 0 && n % beatSteps(r) === 0

// 모든 인형(획득된 것·출구 통로로 떨어진 것·isHeld 가 true 인 집게에 물린 것 제외)에 임펄스를 준다. sleep 중이어도 깨운다
export function applyBeat(products, r, isHeld) {
  const ang = typeof r.dir === 'number' ? (r.dir * Math.PI) / 180 : null
  for (const p of products) {
    if (p.acquired) continue
    const b = p.body
    const t = b.translation()
    if (t.y < -0.05) continue
    if (isHeld && isHeld(p, t)) continue
    let dx, dz
    if (ang !== null) {
      dx = Math.cos(ang)
      dz = Math.sin(ang)
    } else {
      dx = EXIT_POS.x - t.x
      dz = EXIT_POS.z - t.z
      const d = Math.hypot(dx, dz)
      if (d < 0.05) continue
      dx /= d
      dz /= d
    }
    const j = b.mass() * r.strength
    b.wakeUp()
    b.applyImpulse({ x: dx * j, y: LIFT * j, z: dz * j }, true)
  }
}

// 화면 연출용: 0~1 세기. pulse = 박자 직후 0.15초, warn = 박자 직전 0.3초 (running 이 아니면 둘 다 0)
export function beatView(r, n, running) {
  if (!r || !running) return { pulse: 0, warn: 0 }
  const P = beatSteps(r)
  const m = n % P
  const since = n > 0 ? m * STEP : Infinity
  const until = (P - m) * STEP
  return {
    pulse: since < BEAT_PULSE ? 1 - since / BEAT_PULSE : 0,
    warn: until <= BEAT_WARN ? 1 - until / BEAT_WARN : 0,
  }
}
