// 퀘스트·업적 '정의 값' (보상·목표·요일 표). 이 파일은 rules.js 외에는 아무것도 불러오지 않는다 —
// tools/sync-server-shared.mjs 가 그대로 읽어 서버(server/functions/shared/quests.js)와 같은 값을 쓰게 한다.
// 진행 계산·저장·화면은 quests.js. 무작위 없음.
import { rw } from './rules.js?v=39'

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
// 2026-12-04 v38: 붐힐마을 단독 세계(10스테이지 · 도감 7종 · 별 30개 · 나라 1곳)에 맞춰 전면 재설정했다.
//   예전 표는 본편 20스테이지 × 8나라 기준(스테이지 25~200, 도감 15~60, 별 81~600)이라 지금 세계에서는
//   첫 단계 몇 개만 열리고 나머지는 영영 달성할 수 없었다(quests.js reachable 이 열린 나라 합계로 단계를 켠다).
//   단계는 "끝까지 모으면 마지막 단계가 열린다" 로 잡았다:
//     스테이지 1·3·6·10개(10개 세계의 10%·30%·60%·100%) / 도감 3·6·9·12종(12종의 4분의 1~전부)
//     별 5·12·21·30개(30개 만점) / 나라 1곳(보스 클리어)
//   2026-12-04 v39: 물풍선 인형 5종이 들어와 도감이 7종 → 12종이 됐다 (2/4/6/7 → 3/6/9/12).
//   인형 누적(dolls)·집게 누적(drops)은 반복 플레이로 무한히 오르므로 값을 그대로 둔다.
//   나라가 다시 늘어나면 이 표의 목표를 그 세계 크기에 맞춰 올린다 — 목표가 세계보다 크면 그 단계는 화면에 나오지 않는다.
export const ACHIEVEMENT_RAW = [
  { key: 'dolls', tiers: [[10, 30], [50, 80], [200, 200], [500, 400]] }, // 인형 누적 10 / 50 / 200 / 500
  { key: 'stages', tiers: [[1, 20], [3, 60], [6, 120], [10, 250]] }, // 서로 다른 스테이지 1 / 3 / 6 / 10개 클리어
  { key: 'dex', tiers: [[3, 30], [6, 60], [9, 120], [12, 200]] }, // 도감 3 / 6 / 9 / 12종
  { key: 'stars', tiers: [[5, 40], [12, 100], [21, 200], [30, 300]] }, // 별 5 / 12 / 21 / 30개
  { key: 'countries', tiers: [[1, 100]] }, // 나라 1곳(붐힐마을) 클리어 = 대왕 해적 로두마니 격파
  { key: 'drops', tiers: [[50, 25], [200, 40], [500, 75], [1000, 150], [3000, 250]] }, // 집게 누적 50 ~ 3000
].map((a) => ({ key: a.key, tiers: a.tiers.map(([target, reward]) => ({ target, reward: rw(reward) })) }))
