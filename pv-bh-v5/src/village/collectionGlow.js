// 컬렉션 룸: 같은 인형을 여러 번 모을수록 인형이 더 빛난다 (순수 파일 — THREE·DOM 없이 시험한다)
//  1개: 그냥 전시 · 2개~: 은은한 하늘빛 바닥 링 · 4개~: 황금빛 후광 + 반짝이 · 8개~: 무지개빛 후광 + 빛기둥 + 많은 반짝이
export const GLOW_STEPS = [2, 4, 8]
export function glowLevel(count) {
  const n = Number.isFinite(count) ? count : 0
  return n >= GLOW_STEPS[2] ? 3 : n >= GLOW_STEPS[1] ? 2 : n >= GLOW_STEPS[0] ? 1 : 0
}
// 단계별 모양 값. color 는 기본색(3단계는 시간에 따라 색이 돈다 = rainbow)
export const GLOW_LOOK = [
  null,
  { color: '#bfe9ff', ring: 0.55, aura: 0, sparks: 0, pillar: 0 },
  { color: '#ffe08a', ring: 0.75, aura: 0.55, sparks: 7, pillar: 0 },
  { color: '#ff9bd6', ring: 0.95, aura: 0.8, sparks: 14, pillar: 0.5, rainbow: true },
]
export const glowLook = (count) => GLOW_LOOK[glowLevel(count)]
// 다음 단계까지 몇 개 더 모으면 되는지 (이미 최고 단계면 0)
export function nextGlowAt(count) {
  const n = Number.isFinite(count) ? count : 0
  for (const s of GLOW_STEPS) if (n < s) return s - n
  return 0
}
