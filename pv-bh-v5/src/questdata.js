// 퀘스트·업적 '정의 값' (보상·목표·요일 표). 이 파일은 rules.js 외에는 아무것도 불러오지 않는다 —
// tools/sync-server-shared.mjs 가 그대로 읽어 서버(server/functions/shared/quests.js)와 같은 값을 쓰게 한다.
// 진행 계산·저장·화면은 quests.js. 무작위 없음.
import { rw } from './rules.js?v=27'

// ---- 일일 퀘스트 정의 { id: {kind, target, reward} } ----
// 2026-11-18: 전부 raw 20~30 에 몰려 있어 rw()(×0.4, 5단위 반올림) 를 거치면 전부 10으로 뭉개지던
// 평탄화 버그를 고침(깐깐한 기획자 감사 지적) — 체감 난이도·소모 코인에 비례해 4단계 스프레드를 둠:
//  쉬움(10, d_drop5 그대로) < 보통(15) < 어려움(20) < 가장 어려움(25, 3판 클리어)
const D = { // 옛 보상 수치 (rw() 로 절반 적용 → DAILY_DEFS)
  d_drop5: { kind: 'drop', target: 5, reward: 20 }, // 슬롯 1 (고정) → rw 10
  d_dolls5: { kind: 'dolls', target: 5, reward: 40 }, // → rw 15
  d_dolls6: { kind: 'dolls', target: 6, reward: 40 }, // → rw 15
  d_dolls8: { kind: 'dolls', target: 8, reward: 40 }, // → rw 15
  d_grade1_3: { kind: 'grade1', target: 3, reward: 40 }, // 일반(★) 3개 → rw 15
  d_grade2_1: { kind: 'grade2', target: 1, reward: 50 }, // 레어(★★) 이상 1개 → rw 20
  d_grade3_1: { kind: 'grade3', target: 1, reward: 50 }, // 에픽(★★★) 이상 1개 → rw 20
  d_kinds3: { kind: 'kinds', target: 3, reward: 50 }, // 서로 다른 3종 → rw 20
  d_clear1: { kind: 'clear', target: 1, reward: 50 }, // → rw 20
  d_clear2: { kind: 'clear', target: 2, reward: 55 }, // → rw 20
  d_clear3: { kind: 'clear', target: 3, reward: 65 }, // 가장 많은 판·코인 소모 → rw 25
  d_clear_nc1: { kind: 'clearNoCont', target: 1, reward: 55 }, // 스테이지 1개 클리어. 이어하기는 폐지돼 조건은 'clear'와 같다(오늘 퀘스트 저장이 깨지지 않게 id·kind 는 그대로) → rw 20
  d_grab2: { kind: 'grab2', target: 2, reward: 40 }, // 집게 한 번에 2개 → rw 15
}
export const DAILY_DEFS = Object.fromEntries(Object.entries(D).map(([id, d]) => [id, { ...d, reward: rw(d.reward) }]))
export const DAILY_BONUS = rw(20) // 3개를 모두 받으면 (옛 +20, 하루 최대 옛 100 → 50)

// 요일 고정 표: 인덱스 = 요일 (0 일 ~ 6 토). [슬롯1, 슬롯2, 슬롯3]
// 일요일 슬롯 3: APP_FLOW 3-1 단순화안(스테이지 3개 클리어)으로 확정
export const DAILY_BY_WEEKDAY = [
  ['d_drop5', 'd_grade3_1', 'd_clear3'], // 일
  ['d_drop5', 'd_dolls5', 'd_clear1'], // 월
  ['d_drop5', 'd_grade1_3', 'd_clear2'], // 화
  ['d_drop5', 'd_grade2_1', 'd_grab2'], // 수
  ['d_drop5', 'd_dolls6', 'd_clear1'], // 목
  ['d_drop5', 'd_kinds3', 'd_clear_nc1'], // 금
  ['d_drop5', 'd_dolls8', 'd_clear2'], // 토
]

// ---- 업적 정의: 분류별 단계 [목표, 옛 보상]. 보상은 rw() 적용 (enabled 는 quests.js 가 열린 나라 기준으로 계산) ----
// 신규 나라(2026-10 업데이트): 나라 하나당 stages·stars·dex·countries 에 1단계씩 뒤에 붙는다 (나라당 보상 합 300, 기획서 6-2).
// 열린 나라 합계로 도달 가능한 단계만 보이므로(quests.js reachable) 나라가 하나씩 나와도 그때그때 맞게 드러난다. 새 나라 id 는 이 목록 뒤에만 더한다.
export const ACHIEVEMENT_NEW_COUNTRIES = ['australia', 'newzealand', 'canada', 'singapore', 'mexico']
// 기존 마지막 단계(목표 base) 뒤로 나라마다 step 씩 늘어나는 단계 [목표, 옛 보상] 목록
const perNewCountry = (base, step, reward) => ACHIEVEMENT_NEW_COUNTRIES.map((_, i) => [base + step * (i + 1), reward])
export const ACHIEVEMENT_RAW = [
  { key: 'dolls', tiers: [[10, 30], [50, 80], [200, 200], [500, 400]] },
  { key: 'stages', tiers: [[1, 20], [9, 80], [25, 150], [45, 300], [70, 450], [100, 700], ...perNewCountry(100, 20, 250)] }, // 스테이지 20개씩
  { key: 'dex', tiers: [[3, 30], [6, 60], [15, 120], [30, 250], ...perNewCountry(30, 6, 100)] }, // 인형 6종씩
  { key: 'stars', tiers: [[10, 40], [30, 100], [81, 200], [135, 300], [200, 400], [300, 600], ...perNewCountry(300, 60, 200)] }, // 별 60개씩
  { key: 'countries', tiers: [[1, 100], [3, 200], [5, 300], ...perNewCountry(5, 1, 200)] },
  { key: 'drops', tiers: [[50, 25], [200, 40], [500, 75], [1000, 150], [3000, 250]] },
].map((a) => ({ key: a.key, tiers: a.tiers.map(([target, reward]) => ({ target, reward: rw(reward) })) }))
