import { STAGES_BOOMHILL, BOOMHILL_NAME } from './stages/boomhill.js?v=23'
// 스테이지 데이터와 퀘스트·별 계산
import { LANG } from './config.js?v=23'
import { questProductName, PRODUCT_TYPES } from './products.js?v=23'
import { STAGES_KOREA, KOREA_NAME } from './stages/korea.js?v=23'
import { STAGES_JAPAN, JAPAN_NAME } from './stages/japan.js?v=23'
import { STAGES_FRANCE, FRANCE_NAME } from './stages/france.js?v=23'
import { STAGES_USA, USA_NAME } from './stages/usa.js?v=23'
import { STAGES_BRAZIL, BRAZIL_NAME } from './stages/brazil.js?v=23'
import { STAGES_AUSTRALIA, AUSTRALIA_NAME } from './stages/australia.js?v=23'
import { STAGES_NEWZEALAND, NEWZEALAND_NAME } from './stages/newzealand.js?v=23'
import { STAGES_CANADA, CANADA_NAME } from './stages/canada.js?v=23'
import { stagePrice, stagePar, MAX_STAGES } from './rules.js?v=23'

// 나라별 스테이지 데이터 (stages/<나라>.js: 메타데이터 + 결정적 배치 layout + 구조물 props + 대기 높이 hubTop). num = 월드투어 순번(표시 번호 "1-3" 의 앞자리)
// 새 나라를 열 때는 stages/<나라>.js 를 만들어 여기 한 줄 더한다. 배치는 stages/layout.js 의 함수로 만든다(무작위 없음)
const BY_COUNTRY = {
  boomhill: { list: STAGES_BOOMHILL, name: BOOMHILL_NAME, num: 1 }, // 2026-12: 붐힐마을이 유일한 세계 — 표시 번호를 1-1 … 1-10 으로
  korea: { list: STAGES_KOREA, name: KOREA_NAME, num: 1 },
  japan: { list: STAGES_JAPAN, name: JAPAN_NAME, num: 2 },
  france: { list: STAGES_FRANCE, name: FRANCE_NAME, num: 3 },
  usa: { list: STAGES_USA, name: USA_NAME, num: 4 },
  brazil: { list: STAGES_BRAZIL, name: BRAZIL_NAME, num: 5 },
  australia: { list: STAGES_AUSTRALIA, name: AUSTRALIA_NAME, num: 6 },
  newzealand: { list: STAGES_NEWZEALAND, name: NEWZEALAND_NAME, num: 7 },
  canada: { list: STAGES_CANADA, name: CANADA_NAME, num: 8 },
}
export { MAX_STAGES }
export const STAGE_COUNTRY_IDS = Object.keys(BY_COUNTRY) // 나라 id 목록 (tools/check_stages.mjs 등 node 도구용: storage.js 는 브라우저 전용이라 못 불러옴)
// 나라별 스테이지 수 = 데이터 길이 (최대 MAX_STAGES=20). 마지막 번호가 보스이자 나라 클리어. 10개든 20개든 이 함수만 쓴다 (10을 직접 쓰지 말 것)
export const stageCount = (cid) => Math.min(BY_COUNTRY[cid]?.list.length || 0, MAX_STAGES)
export const lastStageNo = stageCount
export const isLastStage = (cid, no) => no >= 1 && no === stageCount(cid)
export const countryName = (cid) => BY_COUNTRY[cid].name
// 그 나라에 이 번호의 스테이지 데이터가 있는가 (1~stageCount 범위 && 데이터 존재). 없는 번호는 노드를 그리지 않고 입장도 막는다
export const hasStage = (cid, no) => Number.isInteger(no) && no >= 1 && no <= stageCount(cid) && !!BY_COUNTRY[cid]?.list[no - 1]

// 스테이지 목표 정규화: 데이터에 goals: [{product, count}, ...] 가 있으면 quest = { type:'goals', goals, count(합계) } 로 만든다.
// 기존 quest(collect/count/grade/multi) 는 그대로. count = 전체 개수라 HUD·결과·별 계산 등 기존 코드가 그대로 쓴다
export function normalizeQuest(m) {
  const goals = m.goals || (m.quest && m.quest.type === 'goals' ? m.quest.goals : null)
  if (!goals) return m.quest
  const list = goals.map((g) => ({ product: g.product, count: Math.max(1, Math.floor(g.count) || 1) }))
  return { type: 'goals', goals: list, count: list.reduce((a, g) => a + g.count, 0) }
}

export function getStage(cid, no) {
  const c = BY_COUNTRY[cid]
  const m = c.list[no - 1]
  return { ...m, quest: normalizeQuest(m), countryId: cid, displayId: `${c.num}-${no}`, country: c.name, price: stagePrice(m), par: stagePar(m) } // price = 1판 가격(보스 20·일반 10), par = [별3 이내 판 수, 별2 이내 판 수]
}
export const getKoreaStage = (no) => getStage('korea', no) // tools 테스트 호환
export const KOREA_COUNT = stageCount('korea')

// 나라별 종류별 최대 인형 수: 상품 그림(인스턴싱)을 한 번만 만들어 두는 데 쓴다
export const MAX_COUNTS = Object.fromEntries(
  Object.entries(BY_COUNTRY).map(([cid, { list }]) => {
    const max = {}
    for (const s of list) {
      const c = {}
      for (const L of s.layout) c[L.id] = (c[L.id] || 0) + 1
      for (const id of Object.keys(c)) max[id] = Math.max(max[id] || 0, c[id])
    }
    return [cid, max]
  }),
)
export const KOREA_MAX_COUNTS = MAX_COUNTS.korea

// 스테이지 1-1 (붐힐마을). tools/test_claw.mjs 와 개발용 기본값
export const STAGE = getStage('boomhill', 1)

// ---- 퀘스트 (type: collect / count / grade / multi — stages/korea.js 머리말) ----
// acquired: { 상품id: 획득 개수 }, extra.bestGrab: 집게 한 번에 가장 많이 출구에 넣은 개수
export function questProgress(quest, acquired, extra = {}) {
  let n = 0
  if (quest.type === 'collect') n = acquired[quest.product] || 0
  else if (quest.type === 'count') n = Object.values(acquired).reduce((a, b) => a + b, 0)
  else if (quest.type === 'grade') n = Object.entries(acquired).reduce((a, [id, c]) => a + (PRODUCT_TYPES[id].grade >= quest.minGrade ? c : 0), 0)
  else if (quest.type === 'multi') n = extra.bestGrab || 0
  else if (quest.type === 'goals') n = quest.goals.reduce((a, g) => a + Math.min(acquired[g.product] || 0, g.count), 0) // 종류별 상한: 한 종류를 넘게 뽑아도 다른 종류를 대신하지 못한다
  return Math.min(n, quest.count)
}

// 종류별 목표 [{ product, count, have }] — collect 와 goals 만 (그 밖의 종류는 null)
export function questGoalRows(quest, acquired = {}) {
  if (quest.type === 'collect') return [{ product: quest.product, count: quest.count, have: Math.min(acquired[quest.product] || 0, quest.count) }]
  if (quest.type === 'goals') return quest.goals.map((g) => ({ product: g.product, count: g.count, have: Math.min(acquired[g.product] || 0, g.count) }))
  return null
}

// HUD 점 상태(길이 quest.count): goals 는 종류 순서대로 각 종류의 점을 따로 채운다, 나머지는 앞에서부터 progress 개
export function questPipStates(quest, acquired, extra) {
  const rows = quest.type === 'goals' ? questGoalRows(quest, acquired) : null
  if (!rows) {
    const n = questProgress(quest, acquired, extra)
    return Array.from({ length: quest.count }, (_, i) => i < n)
  }
  return rows.flatMap((r) => Array.from({ length: r.count }, (_, i) => i < r.have))
}

// goals 의 종류 경계(점 사이 간격 표시용): 각 종류의 첫 점 위치. 그 밖에는 빈 배열
export function questPipBreaks(quest) {
  if (quest.type !== 'goals') return []
  const out = []
  let at = 0
  for (const g of quest.goals) {
    out.push(at)
    at += g.count
  }
  return out
}

export function isQuestDone(quest, acquired, extra) {
  return questProgress(quest, acquired, extra) >= quest.count
}

// 이 상품을 얻었을 때 진행도에 보태지는가 (획득 팝업의 "n/N" 표시용)
export function questCounts(quest, id) {
  if (quest.type === 'collect') return quest.product === id
  if (quest.type === 'goals') return quest.goals.some((g) => g.product === id)
  if (quest.type === 'grade') return PRODUCT_TYPES[id].grade >= quest.minGrade
  return true
}

// UI 아이콘으로 쓸 상품 id
export function questIcon(quest) {
  if (quest.type === 'collect') return quest.product
  if (quest.type === 'goals') return quest.goals[0].product
  // 특정 종류가 목표가 아닌 퀘스트(아무 인형·등급·한 번에): 'any' → UI 가 이 스테이지의 서로 다른 인형 몇 종을 겹쳐 보여 준다 (한 종류만 보이면 그 인형을 뽑으라는 뜻으로 오해함)
  return 'any'
}
// 'any' 아이콘에 쓸 서로 다른 인형 id 최대 3개 (스테이지 배치에 처음 나온 순)
export function anyIconIds(stage) {
  const out = []
  for (const L of stage.layout) {
    if (!out.includes(L.id)) {
      out.push(L.id)
      if (out.length >= 3) break
    }
  }
  return out
}
// HUD 퀘스트 칩 목록 [{ icon, have, count, label }]: collect·goals 는 종류마다 칩 하나(아이콘 + 얻은/필요), 그 밖의 종류는 칩 하나 + 짧은 설명(label)
export function questChipRows(quest, acquired, extra, lang = LANG) {
  const rows = questGoalRows(quest, acquired)
  if (rows) return rows.map((r) => ({ icon: r.product, have: r.have, count: r.count, label: '' }))
  return [{ icon: questIcon(quest), have: questProgress(quest, acquired, extra), count: quest.count, label: questText(quest, lang) }]
}
// 종류별 아이콘 전체 (시작 팝업에서 나란히 보여 줌). goals 가 아니면 [questIcon]
export const questIcons = (quest) => (quest.type === 'goals' ? quest.goals.map((g) => g.product) : [questIcon(quest)])

export function questText(quest, lang = LANG) {
  const ko = lang === 'ko'
  if (quest.type === 'collect') {
    const name = questProductName(quest.product, lang)
    return ko ? `${name} ${quest.count}개 뽑기` : `Grab ${quest.count} ${name}`
  }
  if (quest.type === 'goals') {
    const parts = quest.goals.map((g) => (ko ? `${questProductName(g.product, lang)} ${g.count}개` : `${g.count} ${questProductName(g.product, lang)}`))
    return ko ? `${parts.join(' + ')} 뽑기` : `Grab ${parts.join(' + ')}`
  }
  if (quest.type === 'count') return ko ? `인형 ${quest.count}개 뽑기` : `Grab ${quest.count} dolls`
  if (quest.type === 'grade') {
    const g = { 2: ['레어', 'Rare'], 3: ['에픽', 'Epic'], 4: ['전설', 'Legend'] }[quest.minGrade]
    return ko ? `${g[0]} 이상 인형 ${quest.count}개 뽑기` : `Grab ${quest.count} ${g[1]}+ doll${quest.count > 1 ? 's' : ''}`
  }
  return ko ? `한 번에 인형 ${quest.count}개 뽑기` : `Grab ${quest.count} dolls in one go`
}

// HUD 한 줄 (진행 중): goals 는 종류별 "이름 얻은/필요" 를 이어 보여 준다. 그 밖의 종류는 questText 그대로
export function questLiveText(quest, acquired, lang = LANG) {
  if (quest.type !== 'goals') return questText(quest, lang)
  return questGoalRows(quest, acquired).map((r) => `${questProductName(r.product, lang)} ${r.have}/${r.count}`).join(' · ')
}

// 별 조건 한 줄 (시작 팝업용): 사용한 판 수 기준
export function starPlaysText(par, lang = LANG) {
  return lang === 'ko' ? `${par[0]}판 이내 ★★★ · ${par[1]}판 이내 ★★` : `${par[0]} plays or fewer: 3 stars · ${par[1]}: 2 stars`
}
