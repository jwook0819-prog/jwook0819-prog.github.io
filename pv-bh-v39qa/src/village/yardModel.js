// 마당 소환: 분수에서 모은 인형을 마당으로 소환하는 규칙과 움직임 계산 (순수 파일 — THREE·DOM 없이 시험한다)
//  - 마당에 나올 수 있는 마리 수에는 제한이 없다. 가진(모은) 인형만 소환할 수 있다. 같은 인형은 한 마리.
//  - 소환 = 분수 꼭대기에서 포물선으로 튀어나와 마당에 착지 → 이후 통통 튀며 돌아다닌다. 다시 누르면 분수로 돌아가 사라진다.
export const MAX_YARD = Infinity // 마당 인형 수 제한 없음(털 겹만 동시에 몇 마리까지 — yard3d.js)

// 저장된 목록 정리: 중복 제거, 못 가진 인형 제거, 최대 마리 수까지
export function sanitizeYard(ids, owned, max = MAX_YARD) {
  const out = []
  for (const id of Array.isArray(ids) ? ids : []) if (typeof id === 'string' && !out.includes(id) && owned(id)) out.push(id)
  return out.slice(0, max)
}

// 인형 하나를 눌렀을 때: 이미 나와 있으면 돌려보내고, 아니면 소환(가득 차면 'full')
export function toggleYard(ids, id, max = MAX_YARD) {
  if (ids.includes(id)) return { ids: ids.filter((x) => x !== id), action: 'dismiss' }
  if (ids.length >= max) return { ids: ids.slice(), action: 'full' }
  return { ids: [...ids, id], action: 'summon' }
}

// 분수에서 목표까지 T 초에 날아가 정확히 닿는 초기 속도 (중력 g, 아래로 당긴다)
export function launchVelocity(from, to, T, g) {
  return { vx: (to.x - from.x) / T, vz: (to.z - from.z) / T, vy: (to.y - from.y + 0.5 * g * T * T) / T }
}
export const ballisticAt = (from, v, t, g) => ({ x: from.x + v.vx * t, y: from.y + v.vy * t - 0.5 * g * t * t, z: from.z + v.vz * t })

// 통통: phase 가 π 의 배수일 때 바닥에 닿는다. 높이와 찌그러짐(바닥에 닿을 때 납작, 떠오를 때 길쭉)
export const hopHeight = (phase, amp = 0.38) => Math.abs(Math.sin(phase)) * amp
export function squash(phase) {
  const c = Math.abs(Math.cos(phase)) // 1 = 바닥 근처, 0 = 가장 높은 곳
  const sy = 1 - 0.22 * c * c + 0.08 * (1 - c)
  return { sy, sxz: 1 / Math.sqrt(sy) }
}

// 다음에 걸어갈 곳: 분수 둘레 링 안에서 무작위(rnd 는 0~1). 막힌 곳이면 blocked 를 알려 주면 몇 번 더 뽑는다
export function pickWander(rnd, from, blocked, { rMin = 3.4, rMax = 11, tries = 8 } = {}) {
  for (let i = 0; i < tries; i++) {
    const a = rnd() * Math.PI * 2, r = rMin + rnd() * (rMax - rMin)
    const p = { x: Math.cos(a) * r, z: Math.sin(a) * r }
    if (!blocked(p.x, p.z)) return p
  }
  return { x: from.x, z: from.z }
}

// 많이 모은 인형일수록 마당에서 커진다: 1개 ×1.0 → 2개 ×1.09 → 4개 ×1.26 → 8개 이상 ×1.6 (빛 단계 ×2/×4/×8 과 함께 오른다)
export const countScale = (n) => 1 + 0.6 * Math.min(1, Math.max(0, (Number(n) || 1) - 1) / 7)

// 화면에 보이는 크기: 키·폭이 달라도 마당에서 비슷한 크기로 (너무 크거나 작지 않게)
export const yardScale = (top, dia) => Math.min(1.0 / Math.max(0.2, top), 0.95 / Math.max(0.2, dia), 1.6)
