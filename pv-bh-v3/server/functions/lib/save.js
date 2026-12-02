// 진행 저장(saves/{uid}): 별·나라 클리어·유지 개수·이어 센 판 수. 클라이언트 storage.js SAVE_VERSION 4 구조를 서버 문서로 재사용한다.
// 도감·퀘스트·업적·나라 보상 수령(rewarded)은 다음 작업(claim* 함수)이 이 문서에 필드를 더한다 → ensureSave() 가 빠진 필드를 기본값으로 메운다.
import { SHARED, SCHEMA_VERSION, isPlainObject } from './base.js'
import { COUNTRY_IDS } from './gamedata.js'

const perCountry = (f) => Object.fromEntries(COUNTRY_IDS.map((c) => [c, f()]))

// 클라이언트 storage.js 의 quests 와 같은 모양. date 는 KST 날짜 (빈 값이면 아직 한 번도 안 열린 것)
export const ACHIEVEMENT_KEYS = ['dolls', 'stages', 'dex', 'stars', 'countries']
export function newQuests() {
  return {
    date: '',
    daily: [],
    progress: [0, 0, 0],
    claimed: [false, false, false, false], // [슬롯1, 슬롯2, 슬롯3, 완료 보너스]
    kinds: [], // 오늘 얻은 서로 다른 상품 id (d_kinds3 용)
    achievements: Object.fromEntries(ACHIEVEMENT_KEYS.map((k) => [k, 0])), // 분류별 이미 받은 단계 수
  }
}

export function newSave(now) {
  return {
    schemaVersion: SCHEMA_VERSION,
    stars: perCountry(() => Array(SHARED.STAGES_PER_COUNTRY).fill(0)), // stars[cid][i] = 스테이지 i+1 의 최고 별(0~3)
    countries: perCountry(() => ({ cleared: false, rewarded: false, stamp: false, clearedAt: 0 })), // rewarded/stamp 는 claim 작업에서 사용
    stageKept: perCountry(() => ({})), // { cid: { '번호': { 상품id: 개수 } } } — 스테이지를 벗어나도 유지, 클리어하면 비움
    stagePlays: perCountry(() => ({})), // { cid: { '번호': 판수 } } — stageKept 와 함께 이어 센다
    stats: { plays: 0, dolls: 0 }, // 누적 낸 판 수·획득 인형 수
    dex: {}, // { 상품id: { count, shards } } — settle 이 획득 목록으로 갱신 (클라이언트 collection 의 서버판)
    dexClaimed: perCountry(() => false), // 나라 도감 6종 완성 보상 수령
    quests: newQuests(), // 일일 퀘스트 진행·수령 + 업적 단계 (lib/quests.js 가 갱신)
    rev: 0,
    createdAt: now,
    updatedAt: now,
  }
}

// 빠진 필드를 메운 복사본 (읽은 문서가 옛 모양이어도 안전하게)
export function ensureSave(doc, now = 0) {
  const base = newSave(now)
  const s = structuredClone(isPlainObject(doc) ? doc : {})
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k]
  for (const cid of COUNTRY_IDS) {
    if (!Array.isArray(s.stars[cid])) s.stars[cid] = base.stars[cid]
    if (!isPlainObject(s.countries[cid])) s.countries[cid] = base.countries[cid]
    if (!isPlainObject(s.stageKept[cid])) s.stageKept[cid] = {}
    if (!isPlainObject(s.stagePlays[cid])) s.stagePlays[cid] = {}
    if (typeof s.dexClaimed[cid] !== 'boolean') s.dexClaimed[cid] = false
  }
  if (!isPlainObject(s.dex)) s.dex = {}
  const q = s.quests
  const bq = newQuests()
  for (const k of Object.keys(bq)) if (q[k] === undefined) q[k] = bq[k]
  if (!isPlainObject(q.achievements)) q.achievements = bq.achievements
  for (const k of ACHIEVEMENT_KEYS) if (!Number.isInteger(q.achievements[k])) q.achievements[k] = 0
  return s
}

// 나라 해금: 첫 나라는 늘 열림, 그 뒤는 바로 앞 나라 클리어 (src/world.js isUnlocked)
export function isCountryUnlocked(save, cid) {
  const i = COUNTRY_IDS.indexOf(cid)
  if (i < 0) return false
  return i === 0 || !!save.countries[COUNTRY_IDS[i - 1]]?.cleared
}

// 스테이지 해금: 나라가 열려 있고, 1번이거나 바로 앞 번호에 별이 있음 (앞 번호 클리어 = 별 ≥ 1)
export function isStageUnlocked(save, cid, no) {
  if (!isCountryUnlocked(save, cid)) return false
  return no === 1 || (save.stars[cid][no - 2] || 0) > 0
}

export function publicSave(s) {
  return {
    stars: s.stars,
    countries: s.countries,
    stageKept: s.stageKept,
    stagePlays: s.stagePlays,
    stats: s.stats,
    dex: s.dex,
    dexClaimed: s.dexClaimed,
    quests: s.quests,
  }
}
