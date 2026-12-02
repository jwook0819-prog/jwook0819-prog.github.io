// 자동 생성 파일 — game/tools/sync-server-shared.mjs 가 만든다. 직접 고치지 말 것.
// 경제·별 규칙 수치 한 곳 (사용자 확정 2026-10-08). 이 파일은 아무것도 불러오지 않는다(node 테스트에서도 그대로 쓸 수 있게).
// 무작위 없음. 화면·저장 코드는 economy.js 가 다시 내보내는 값을 쓴다.

// ---- 스테이지 수 ----
// 나라당 스테이지 수의 상한(저장 칸 수). 실제 스테이지 수는 stages/<나라>.js 데이터 길이(stage.js stageCount)이고, 마지막 번호가 보스 = 나라 클리어
export const MAX_STAGES = 20

// ---- 도전 비용: 입장은 무료, 입장 후 [코인 넣기]로 한 판마다 코인을 넣는다 ----
export const PRICE_NORMAL = 10 // 일반 스테이지 1판 가격
export const PRICE_BOSS = 20 // 각 나라 10단계(보스) 1판 가격 (나라별 차등 없음)
export const COIN_UNIT = 10 // [코인 넣기] 한 번에 들어가는 코인 (상한 없음)

// ---- 보상 코인 (클리어·별·퀘스트·업적·도감·나라 클리어) ----
// 기존 수치에 REWARD_SCALE 을 곱하고 5 단위로 맞춘다(최소 5). 옛 값: 클리어 20/40, 별 20, 일일 20·30·보너스 20, 도감 100, 나라 300 …
export const REWARD_SCALE = 0.4
export const rw = (n) => Math.max(5, Math.round((n * REWARD_SCALE) / 5) * 5)
export const STAR_REWARD = 6 // 처음 받는 별 1개당 (MONETIZATION 6-1)
export const CLEAR_REWARD = 15 // 일반 스테이지 클리어
export const CLEAR_REWARD_BIG = 30 // 특별·보스 클리어

// ---- 별 = 사용한 판 수 기준 (적을수록 많음) ----
// 임시 기준: 스테이지별 목표 판 수(par)가 정해지기 전까지 쓴다. [별3 이내 판 수, 별2 이내 판 수], 넘으면 별 1
// (스테이지 데이터에 par: [a, b] 가 있으면 그것을 쓴다 — 한국 10단계 재배치(작업 S)에서 정한다)
export const STAR_PAR_NORMAL = [10, 20]
export const STAR_PAR_BOSS = [25, 40]

export const stagePrice = (st) => (st.boss ? PRICE_BOSS : PRICE_NORMAL)
export const stagePar = (st) => st.par || (st.boss ? STAR_PAR_BOSS : STAR_PAR_NORMAL)

// 클리어했을 때 별 개수: plays = 이번 스테이지에서 낸 판 수
export function calcStars(st, plays) {
  const [p3, p2] = stagePar(st)
  return plays <= p3 ? 3 : plays <= p2 ? 2 : 1
}
