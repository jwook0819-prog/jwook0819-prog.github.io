// 스테이지·나라 규칙 조회 (shared/ 의 생성 데이터 위에). Firebase 의존 없음.
import STAGES from '../shared/stages.js'
import { calcStars } from '../shared/rules.js'
import { SHARED, GameError } from './base.js'

export const COUNTRY_IDS = SHARED.COUNTRIES.map((c) => c.id)
export const countryDef = (cid) => SHARED.COUNTRIES.find((c) => c.id === cid)

// 없는 나라·번호면 invalid-argument
export function getStageDef(cid, no) {
  const list = typeof cid === 'string' && Object.hasOwn(STAGES, cid) ? STAGES[cid] : null
  if (!list) throw new GameError('invalid-argument', 'unknown-country', { cid })
  if (!Number.isInteger(no) || no < 1 || no > list.length) throw new GameError('invalid-argument', 'unknown-stage', { cid, no })
  return list[no - 1]
}

// 퀘스트 달성 여부. acquired = { 상품id: 개수 } (유지된 개수 + 이번 획득). collect/count 만 지원 (sync 스크립트가 다른 종류면 실패시킨다)
export function isQuestDone(quest, acquired) {
  if (quest.type === 'collect') return (acquired[quest.product] || 0) >= quest.count
  if (quest.type === 'count') return Object.values(acquired).reduce((a, b) => a + b, 0) >= quest.count
  throw new GameError('failed-precondition', 'unsupported-quest', { type: quest.type })
}

// 별: 클라이언트 rules.js 의 calcStars 와 같은 함수 (par = [★★★ 이내, ★★ 이내])
export const starsFor = (stageDef, plays) => calcStars({ par: stageDef.par }, plays)
