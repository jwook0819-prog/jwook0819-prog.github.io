// 집게 업그레이드 (대규모 업데이트 1차). import 가 wallet.js 하나뿐인 순수 파일이라 node 에서 그대로 시험한다.
//  - 단계 데이터(이름·색·가격·배율)는 이 파일 CLAW_TIERS 한 곳에서만 바꾼다. 화면·게임은 여기 값을 읽는다.
//  - 이름은 도감 인형 강화(브론즈~다이아몬드, dexTier.js)와 겹치지 않는 집게 전용 가안. 색·모양 기호도 금속 등급과 다르게 쓴다.
//  - 효과 = 스테이지 gripScale 에 곱하는 배율(mult). 배율은 tools/sim_grip_upgrade.mjs 로 '평균 판 수 약 5%/단계 절감'이 되게 정했고, 상한 CLAW_MULT_CAP 을 둔다.
//  - 구매는 코인만, 순서대로만(0→1→2→3), 확률 없음. 저장 필드 s.clawTier(0~3, 옛 저장에는 없어 0).
import { spend } from './wallet.js?v=24'

export const CLAW_TIERS = [
  { key: 'base', name: { ko: '기본 집게', en: 'Basic Claw' }, price: 0, mult: 1, pct: 0, fingers: 3, color: '#8e97a8', chrome: '#cfd5df', sleeve: '#f6f9ff', gem: '#e3e7ee', badge: 'dot' },
  { key: 'uncommon', name: { ko: '고급 집게', en: 'Uncommon Claw' }, price: 1500, mult: 1.3, carryEnd: 0.35, pct: 15, fingers: 3, color: '#12b358', chrome: '#18c264', sleeve: '#b4f5cf', gem: '#38ff9c', badge: 'chev1' },
  { key: 'rare', name: { ko: '희귀 집게', en: 'Rare Claw' }, price: 4000, mult: 1.5, carryEnd: 0.5, pct: 25, fingers: 3, color: '#1463ff', chrome: '#2477ff', sleeve: '#b9d6ff', gem: '#54d0ff', badge: 'chev2' },
  { key: 'epic', name: { ko: '영웅 집게', en: 'Epic Claw' }, price: 10000, mult: 1.6, carryEnd: 1.0, pct: 40, fingers: 3, color: '#8f2bff', chrome: '#a042ff', sleeve: '#e0c2ff', gem: '#f070ff', badge: 'chev3' },
  { key: 'legend', name: { ko: '전설 집게', en: 'Legendary Claw' }, desc: { ko: '3발·4발 중 골라 쓸 수 있어요', en: 'Choose 3 or 4 prongs' }, price: 50000, mult: 1.4, carryEnd: 1.0, fric: 1.4, pct: 55, fingers: 4, fingerOptions: [3, 4],
    // 발 개수별 보정: 4발은 위 값(발이 많아 쥐는 힘 배율을 낮춤), 3발은 영웅 3발 기준 배율(1.6)에 전설의 운반 힘 유지·마찰 특전을 더한 값. 외형은 어느 쪽이든 금색
    byFingers: { 3: { mult: 1.6, carryEnd: 1.0, fric: 1.4 }, 4: { mult: 1.4, carryEnd: 1.0, fric: 1.4 } }, color: '#ffae00', chrome: '#ffc21a', sleeve: '#fff0a8', gem: '#fff3b0', badge: 'crown' },
]
export const CLAW_TIER_MAX = CLAW_TIERS.length - 1
// 2026-11-06 대표 지시(단계마다 체감되게): 단계 특전 = 쥐는 힘 배율(mult) + 운반 중 쥐는 힘 유지(carryEnd, 기본 0.25) + 발 마찰(fric, 전설). 측정: tools/sim_grip_upgrade.mjs (한국·뉴질랜드 8·13번 160판, 같은 조준) 성공 횟수 기본 35 → 고급 44 · 희귀 약 50(1.5/0.5, 1.6/0.5 는 60) · 영웅 71 · 전설 104. 안내 pct 는 이보다 낮게(보수적) 적는다
export const CLAW_MULT_CAP = 1.6 // 어떤 단계·데이터로도 이 배율을 넘지 않는다. 4발 집게(4단계)는 발이 4개라 그 자체로 3단계(1.6)보다 잘 잡혀서, 쥐는 힘 배율을 0.4 로 낮춰 보정한다(시뮬레이션: 3발 1.6 대비 0.4+4발 평균 판 수 약 35% 적음, 0.3 은 한국 일부에서 더 나빠짐)

const int = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0)

// 저장값 → 0~CLAW_TIER_MAX 정수 (깨진 값은 0)
export const clampTier = (n) => Math.min(CLAW_TIER_MAX, int(n))
export const tierOf = (s) => clampTier(s && s.clawTier)
export const tierInfo = (tier) => CLAW_TIERS[clampTier(tier)]
// 스테이지 gripScale 에 곱하는 업그레이드 배율 (상한 적용)
// 발 개수별 보정이 있는 단계(전설)는 fingers(3|4)에 맞는 값, 나머지는 단계 값 그대로
export const variantOf = (tier, fingers) => {
  const t = CLAW_TIERS[clampTier(tier)]
  return t.byFingers ? { ...t, ...(t.byFingers[fingers === 3 ? 3 : 4] || t.byFingers[t.fingers]) } : t
}
export const clawMult = (tier, fingers) => Math.min(CLAW_MULT_CAP, variantOf(tier, fingers).mult)
// 게임이 claw.setGripScale 에 넣는 최종 값
export const effectiveGripScale = (stageGripScale, tier, fingers) => (Number.isFinite(stageGripScale) ? stageGripScale : 1) * clawMult(tier, fingers)
export const nextTierInfo = (tier) => (clampTier(tier) < CLAW_TIER_MAX ? CLAW_TIERS[clampTier(tier) + 1] : null)

// 구매 판정(순수): { ok, reason: 'max'|'coins'|null, to, price, need }
export function planBuy(tier, coins) {
  const cur = clampTier(tier)
  const next = nextTierInfo(cur)
  if (!next) return { ok: false, reason: 'max', to: cur, price: 0, need: 0 }
  const have = int(coins)
  if (have < next.price) return { ok: false, reason: 'coins', to: cur, price: next.price, need: next.price - have }
  return { ok: true, reason: null, to: cur + 1, price: next.price, need: 0 }
}

// 다음 단계를 산다: 코인을 쓰고(무료 먼저 → 오래된 유료, wallet.spend) 단계를 올린다. 실패하면 아무것도 바꾸지 않는다
export function buyNext(s) {
  const p = planBuy(tierOf(s), s.coins)
  if (!p.ok) return p
  if (!spend(s, p.price)) return { ...p, ok: false, reason: 'coins' }
  s.clawTier = p.to
  s.clawUse = -1 // 새로 산 단계를 바로 쓴다(자동)
  return p
}

// ---------- 플레이 화면 발 개수 선택 (2026-11-06, 2026-11-08 정정) ----------
// 전설 집게는 하나다: 외형은 항상 금색, 힘은 항상 전설 특전이고 발 개수(3|4)만 고른다. 전설을 가진 사람만 고를 수 있다. 저장 필드 s.clawFingers (3 | 4, 기본 4)
export const clampFingers = (n) => (n === 3 ? 3 : 4)
// ---------- 사용할 집게 단계 선택 (캐릭터 페이지, 2026-11-08) ----------
// 가진 단계(0~clawTier) 중 쓸 단계를 고른다. 저장 필드 s.clawUse: -1 = 자동(가진 최고 단계, 기본·옛 저장), 0~clawTier = 그 단계. 가진 단계보다 높은 값은 가진 최고 단계로 보정한다.
export const clampUse = (n) => (Number.isInteger(n) && n >= 0 ? Math.min(CLAW_TIER_MAX, n) : -1)
export const useTier = (s) => {
  const own = tierOf(s)
  const u = clampUse(s && s.clawUse)
  return u < 0 || u > own ? own : u
}
// 고르기: 가진 단계만(못 가진 단계는 거부). 가진 최고 단계를 고르면 자동(-1)으로 저장해 이후 업그레이드를 따라간다
export function setUse(s, tier) {
  const own = tierOf(s)
  if (!Number.isInteger(tier) || tier < 0 || tier > own) return { ok: false }
  s.clawUse = tier === own ? -1 : tier
  return { ok: true, tier }
}
// 전설(4단계)을 '쓰고' 있는 사람만 3발/4발을 고른다 (전설을 가졌어도 낮은 단계를 쓰기로 했으면 고정). 3발이어도 외형·특전은 전설 그대로, 발 개수에 맞는 보정값(byFingers)만 바뀐다
export const canChooseFingers = (s) => useTier(s) >= CLAW_TIER_MAX
export const fingersOf = (s) => (canChooseFingers(s) ? clampFingers(s && s.clawFingers) : tierInfo(useTier(s)).fingers || 3)
// 실제로 쓰는 집게 단계 (외형·특전 단계). 발 개수와 상관없이 사용 단계 그대로 (전설 3발도 전설)
export const activeTier = (s) => useTier(s)

// 단계 특전 → claw.setPerk 인자 (0단계는 빈 값 = 기존과 완전히 같다)
export const perkOf = (tier, fingers) => {
  const t = variantOf(tier, fingers)
  return { carryEnd: t.carryEnd, assist: 0, fric: t.fric }
}
// 게임이 스테이지 입장·발 개수 전환 때 부른다: 쥐는 힘 배율과 단계 특전을 한 번에 건다
export function applyTierToClaw(claw, stageGripScale, tier, fingers) {
  claw.setGripScale(effectiveGripScale(stageGripScale, tier, fingers))
  claw.setPerk(perkOf(tier, fingers))
}
