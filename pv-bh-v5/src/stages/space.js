// 우주 히든 스테이지 데이터 (달·화성·토성). docs/planning/SPACE_STAGE_PLAN.md 3절·9절 참고.
// 기존 나라별 스테이지(stage.js BY_COUNTRY)와 완전히 분리된 파일이다 — stage.js·storage.js COUNTRY_IDS·worldmapData.js·world.js COUNTRIES 를 건드리지 않는다.
// 포탈 입장은 이 파일의 getSpaceStage(planetId, no) 가 만든 스테이지 객체를 game.api.begin(stage, hooks) 에 직접 넘기는 방식을 쓴다(app.js screens/spacestages.js 참고).
// 배치는 stages/layout.js 의 결정적 함수만 쓴다(무작위 없음). 행성마다 1차는 스테이지 1개(기존 나라의 "쉬운 1번" 수준 난이도)
import { normalizeQuest } from '../stage.js?v=14'
import { stagePrice, stagePar } from '../rules.js?v=14'
import * as store from '../storage.js?v=14'
import { STAGES_SPACE_MOON } from './spaceMoon.js?v=14'
import { STAGES_SPACE_MARS } from './spaceMars.js?v=14'
import { STAGES_SPACE_JUPITER } from './spaceJupiter.js?v=14'
import { STAGES_SPACE_SATURN } from './spaceSaturn.js?v=14'

// 행성별 신규 기믹 1종씩 (SPACE_STAGE_PLAN.md 3-6절, src/spaceFx.js 가 실제 로직).
// 기존 fx.js 의 wind/ice/pad 재사용 금지 — 사용자 지시(2026-11-15 2차 수정)로 완전히 새로 만든 타입.
// 숫자는 전부 "작동하는 수준의 1차 추정값"이다 — 사용자가 플레이해 보고 숫자만 바꾸면 된다 (spaceFx.js 상단 DEFAULTS 주석 참고).
const moonFloat = {
  type: 'float',
  ids: ['rocketkeyring', 'mooncake'], // 부양 대상(가벼운 소품 2종만 — 전부 뜨면 너무 혼잡해서 일부만)
  period: 4.2,   // 왕복 전체 주기(초)
  amplitude: 0.5, // 최대 상승 높이(m)
  k: 3.0,         // 목표 높이 추격 게인
  maxVy: 1.3,     // 수직 속도 상한(m/s)
  phaseStep: 1.1, // 인형마다 시작 위상차(초)
}
const marsBurial = {
  type: 'burial',
  period: 9,            // 모래바람 간격(초)
  buryCount: 2,          // 한 번에 새로 묻히는 수
  maxBuried: 3,           // 동시 매몰 상한
  releaseContacts: 3,      // 해제에 필요한 집게 접촉 횟수
  releaseSeconds: 16,      // 접촉 없이도 자동 해제되는 시간(초)
  contactCooldown: 0.5,    // 접촉 중복 집계 방지 간격(초)
  pokeRadius: 0.55,        // 집게가 "건드렸다"고 보는 거리(m)
}
const saturnDebris = {
  type: 'debris',
  period: 2.6,       // 조각 낙하 간격(초)
  fallSpeed: 1.6,      // 낙하 속도(m/s)
  spawnY: 3.4,          // 낙하 시작 높이
  landY: 0.03,          // 바닥 높이(Y0 와 맞춤)
  captureRadius: 0.6,    // 인형 위에 떨어졌다고 보는 거리(m)
  capPerDoll: 3,          // 인형 하나가 버틸 수 있는 조각 수 상한
  massPerChunk: 0.3,       // 조각 1개가 더하는 추가 질량(kg)
  maxActive: 8,             // 동시에 존재하는 조각 총수 상한(안전장치)
  meltSeconds: 18,           // 쌓인 조각이 녹아 없어지는 시간(초)
  spots: [[-1.875, -1.875], [1.875, -1.875], [-1.875, 1.875], [0.625, -1.875], [0, 0], [1.875, 1.875]].map(([x, z]) => ({ x, z })),
}
// 목성: 강한 난기류 소용돌이(Storm Vortex, spaceFx.js 참고) — 지구에 떨어지는 상자 구조상 고체 바닥이 있지만,
// 중심 반경 안에서 인형이 접선 방향으로 빙빙 돌며 바깥으로 밀려나는 것으로 "거대 가스 행성의 폭풍" 을 표현한다.
const jupiterStorm = {
  type: 'storm',
  period: 6,         // 강풍이 세졌다 약해지는 전체 주기(초)
  radius: 1.3,         // 소용돌이 중심에서 영향 반경(m)
  swirl: 0.9,           // 접선 방향(빙빙 도는) 목표 속력(m/s, 세기 1일 때)
  push: 0.35,            // 바깥으로 밀어내는 목표 속력(m/s, 세기 1일 때)
  k: 2.2,                 // 목표 속도 추격 게인
  maxSpeed: 1.6,           // 수평 속도 상한(폭주 방지)
  center: { x: 0, z: 0 },
}

// 2026-11-16: 각 행성을 1스테이지 → 20스테이지로 확장(korea.js 와 같은 구조, stages/space<Planet>.js 참고).
// 행성 고유 환경 기믹(저중력 부양·모래 매몰·소용돌이·고리 조각 낙하)은 그 행성 전체(1~20번 전부)에 적용되는
// 환경 효과이므로, 개별 스테이지 데이터가 아니라 여기서 .map() 으로 전 스테이지에 일괄로 붙인다.
const withFx = (list, key, fx) => list.map((d) => ({ ...d, [key]: fx }))
const moonList = withFx(STAGES_SPACE_MOON, 'floatFx', moonFloat)
const marsList = withFx(STAGES_SPACE_MARS, 'buryFx', marsBurial)
const jupiterList = withFx(STAGES_SPACE_JUPITER, 'stormFx', jupiterStorm)
const saturnList = withFx(STAGES_SPACE_SATURN, 'debrisFx', saturnDebris)

// 행성 id 순서 = 우주맵 궤도 순서(달 → 화성 → 목성 → 토성, 지구에서 거리가 멀어지는 순 — 실제 태양계 거리 순서와 맞춤).
// num = 표시 번호 앞자리("우주-1" 식). orbitPx 는 화성<목성<토성 순으로 커지게 둬서(화성 190 < 목성 245 < 토성 330)
// 실제 거리 순서를 궤도 반지름으로도 보여준다(토성은 목성 추가 전 280 → 330 으로 더 바깥에 재배치).
export const SPACE_PLANETS = {
  moon: { name: { ko: '달', en: 'Moon' }, num: 1, gravity: -3.4, theme: 'space_moon', orbitPx: 110, angleDeg: -90, list: moonList, clearBonus: 500 },
  mars: { name: { ko: '화성', en: 'Mars' }, num: 2, gravity: -3.7, theme: 'space_mars', orbitPx: 190, angleDeg: -150, list: marsList, clearBonus: 650 },
  jupiter: { name: { ko: '목성', en: 'Jupiter' }, num: 3, gravity: -4.0, theme: 'space_jupiter', orbitPx: 245, angleDeg: -30, list: jupiterList, clearBonus: 800 },
  saturn: { name: { ko: '토성', en: 'Saturn' }, num: 4, gravity: -0.9, theme: 'space_saturn', orbitPx: 330, angleDeg: 90, list: saturnList, clearBonus: 1000 },
}

export const SPACE_PLANET_IDS = Object.keys(SPACE_PLANETS) // 우주맵이 이 순서로 궤도에 노드를 그린다
export const spaceStageCount = (planetId) => SPACE_PLANETS[planetId]?.list.length || 0
export const hasSpaceStage = (planetId, no) => Number.isInteger(no) && no >= 1 && no <= spaceStageCount(planetId) && !!SPACE_PLANETS[planetId]?.list[no - 1]
export const isLastSpaceStage = (planetId, no) => no === spaceStageCount(planetId) // 나라의 isLastStage(cid,no) 와 같은 역할 — 보스(마지막 번호) 판정

// ---- 행성 완전 정복(보스 클리어) 기록 — world.js 의 isCleared/markCleared/needsStamp/markStamped/payClearReward 와 같은 역할 ----
// (2026-11-16: 이전엔 이 기록 자체가 없어서 보스를 깨도 "행성을 정복했다"는 영구 기록·축하 연출·추가 보상이 전혀 없었음 — QA 지적으로 추가)
export function spaceIsCleared(planetId) {
  return !!store.get().space.planets[planetId]?.cleared
}
export function spaceMarkCleared(planetId) {
  let first = false
  store.update((s) => {
    const p = s.space.planets[planetId]
    if (p && !p.cleared) {
      p.cleared = true
      p.clearedAt = Date.now()
      first = true
    }
  })
  return first
}
export const spaceNeedsStamp = (planetId) => {
  const p = store.get().space.planets[planetId]
  return !!(p && p.cleared && !p.stamp)
}
export function spaceMarkStamped(planetId) {
  store.update((s) => {
    if (s.space.planets[planetId]) s.space.planets[planetId].stamp = true
  })
}
// 연출 시작 시점에 1회만 지급(이미 받았으면 0). 나라의 payClearReward 와 같은 규칙
export function spacePayClearReward(planetId) {
  let paid = 0
  store.update((s) => {
    const p = s.space.planets[planetId]
    if (!p || !p.cleared || p.rewarded) return
    p.rewarded = true
    paid = SPACE_PLANETS[planetId].clearBonus
    s.coins += paid
  })
  store.save()
  return paid
}
export const spaceClearedPlanetCount = () => SPACE_PLANET_IDS.filter(spaceIsCleared).length

// ---- 업적(quests.js) 집계용 — 모든 행성의 스테이지·별을 합친다. "countries" 업적은 실제 나라와 개념이 달라 포함하지 않는다 ----
export function spaceTotalStars() {
  let sum = 0
  for (const id of SPACE_PLANET_IDS) for (let no = 1; no <= spaceStageCount(id); no++) sum += store.spaceStars(id, no)
  return sum
}
export function spaceClearedStageCount() {
  let sum = 0
  for (const id of SPACE_PLANET_IDS) for (let no = 1; no <= spaceStageCount(id); no++) if (store.spaceStars(id, no) > 0) sum++
  return sum
}

// getStage(cid, no) 와 같은 모양의 스테이지 객체를 만든다(9절 설계). countryId 는 'space_<planetId>' 로 두어
// 혹시라도 기존 나라 countryId 와 섞이지 않게 한다(배경·기계 테마 전환은 모르는 id 를 한국으로만 안전하게 되돌린다).
export function getSpaceStage(planetId, no) {
  const planet = SPACE_PLANETS[planetId]
  const d = planet.list[no - 1]
  return {
    ...d,
    quest: normalizeQuest(d),
    countryId: planet.theme,
    planetId,
    displayId: `우주-${planet.num}-${no}`,
    country: planet.name,
    price: stagePrice(d),
    par: stagePar(d),
    gravity: planet.gravity,
    gripScale: d.gripScale ?? 1.1,
    floatFx: d.floatFx, // 달: 저중력 부양 (undefined 면 game.js 쪽에서 안전하게 꺼짐)
    buryFx: d.buryFx,   // 화성: 모래 폭풍 매몰
    stormFx: d.stormFx, // 목성: 강한 난기류 소용돌이
    debrisFx: d.debrisFx, // 토성: 고리 조각 낙하
  }
}
