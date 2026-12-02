// 나라 목록과 해금·클리어 규칙 (docs/WORLD_TOUR.md, MONETIZATION.md 4-1). 무작위 없음.
// 해금 = 앞 나라 클리어만. 한국·일본·프랑스·미국·브라질이 모두 열려 있다(available). 아직 안 만든 나라는 해금돼도 "곧 열려요".
import * as store from './storage.js?v=21'
import { rw } from './rules.js?v=21'
import { isUnlimited } from './testMode.js?v=21'
import { SERVER_ON } from './server/config.js?v=21'
import { claim } from './server/sync.js?v=21'
import { stageCount, hasStage } from './stage.js?v=21'
import { hasCountryUnlock } from './iap.js?v=21'
import { openedByProgress } from './shopRules.js?v=21'

// clearReward: 나라 클리어 보상(1회) · setReward: 나라 도감 6종 완성 보상(1회). 수치는 옛 값에 rules.js 의 rw()(절반)를 적용
// 2026-12: 세계지도가 붐힐마을 세계관 하나로 정리됐다 — 다른 나라(한국·일본·프랑스·미국·브라질·호주·뉴질랜드·캐나다)는 목록에서 뺐다.
// 저장 칸(storage.js COUNTRY_IDS)과 스테이지 데이터는 남겨 두어 옛 저장·도감 기록이 깨지지 않게 한다(화면에는 붐힐마을만 보인다).
export const COUNTRIES = [
  { id: 'boomhill', name: { ko: '붐힐마을', en: 'Boomhill' }, available: true, clearReward: rw(300), setReward: rw(100), theme: ['#38b0ff', '#1b4b9b'] },
]

// 별 최대치 = 스테이지 수 × 3 (스테이지 데이터 길이 기준: 10개든 20개든 따라간다)
for (const c of COUNTRIES) c.stars = stageCount(c.id) * 3

export const countryIndex = (id) => COUNTRIES.findIndex((c) => c.id === id)

export function isCleared(id) {
  const c = store.get().countries[id]
  return !!(c && c.cleared)
}

// 진행으로 열림: 첫 나라는 늘 열림, 그 뒤는 바로 앞 나라를 클리어하면 열림 (구매 권한·테스트 빌드는 따로 본다). 상점이 '이미 열린 나라의 해금권' 판매를 막는 데도 쓴다
export function isOpenedByProgress(id) {
  const i = countryIndex(id)
  return i >= 0 && openedByProgress(i, (k) => isCleared(COUNTRIES[k].id))
}

export function isUnlocked(id) {
  if (isUnlimited()) return true // 테스트 빌드: 전부 열림 (미구현 나라는 available:false 라 입장 대신 '곧 열려요')
  if (hasCountryUnlock(id)) return true // 국가 해금권(구매): 그 나라 입장만 열림, 진행도·보상은 건드리지 않는다
  return isOpenedByProgress(id)
}

export function clearedCount() {
  return COUNTRIES.filter((c) => isCleared(c.id)).length
}

// 코인 해금 가격용: 진행(또는 이미 산 해금)으로 열린 나라들 중 가장 뒤(순서가 큰) 나라의 순서. 한국은 항상 열려 있어 최소 0.
export function furthestOpenIndex() {
  let max = -1
  for (let i = 0; i < COUNTRIES.length; i++) if (isUnlocked(COUNTRIES[i].id)) max = i
  return max
}
// 목표 나라를 해금 사면 몇 칸을 건너뛰는지(1 = 진행에서 딱 한 칸 앞, 코인 가격 할인 대상). 이미 열린 나라거나 목록에 없으면 0 이하.
export const unlockSkip = (id) => countryIndex(id) - furthestOpenIndex()

// 각 나라 보스(마지막 번호)를 처음 클리어했을 때 settle 에서 부른다. 처음이면 true
export function markCleared(id) {
  let first = false
  store.update((s) => {
    const c = (s.countries[id] ||= { cleared: false, rewarded: false, stamp: false, clearedAt: 0 })
    if (!c.cleared) {
      c.cleared = true
      c.clearedAt = Date.now()
      first = true
    }
  })
  return first
}

// 여권 도장 연출을 보여 줄 차례인가 (클리어했는데 아직 도장 연출을 안 봤다)
export const needsStamp = (id) => {
  const c = store.get().countries[id]
  return !!(c && c.cleared && !c.stamp)
}

// 연출 시작 시점: 나라 클리어 코인을 1회만 지급하고 저장한다. 지급한 코인(이미 받았으면 0)을 돌려준다
// 서버 모드에서는 서버가 보스 클리어를 확인해 지급하고 Promise<지급 코인> 을 돌려준다 (실패하면 거절 — 다음 앱 시작 때 sync.claimPendingCountries 가 다시 시도)
export function payClearReward(id) {
  if (SERVER_ON) {
    const c = store.get().countries[id]
    if (!c || !c.cleared || c.rewarded) return Promise.resolve(0)
    return claim('claimCountry', { cid: id }).then((r) => r.reward || 0)
  }
  let paid = 0
  store.update((s) => {
    const c = s.countries[id]
    if (!c || !c.cleared || c.rewarded) return
    c.rewarded = true
    paid = COUNTRIES[countryIndex(id)].clearReward
    s.coins += paid
  })
  store.save()
  return paid
}

export function markStamped(id) {
  store.update((s) => {
    if (s.countries[id]) s.countries[id].stamp = true
  })
}

// 지금 이어서 할 나라: 열려 있고(available) 해금됐는데 아직 클리어 못 한 첫 나라, 모두 클리어했으면 마지막으로 열린 나라
export function currentCountry() {
  const open = COUNTRIES.filter((c) => c.available && isUnlocked(c.id))
  return (open.find((c) => !isCleared(c.id)) || open[open.length - 1]).id
}
