// 도감: 상품 획득 기록, 조각, NEW 표시, 나라 6종 완성 보상. 화면은 screens/dex.js
import * as store from './storage.js'
import { PRODUCT_TYPES } from './products.js'
import { COUNTRIES, countryIndex } from './world.js'
import { SERVER_ON } from './server/config.js'
import { addFree, COINS_MAX } from './wallet.js'
import { progress, tryClaim } from './dexTier.js'
import { claim } from './server/sync.js'
import { JAPAN_ITEMS, DESC_JAPAN } from './products_japan.js'
import { PRODUCT_DESC_FRANCE } from './products_france.js'
import { PRODUCT_DESC_USA } from './products_usa.js'
import { PRODUCT_DESC_BRAZIL } from './products_brazil.js'
import { PRODUCT_DESC_AUSTRALIA } from './products_australia.js'
import { PRODUCT_DESC_NEWZEALAND } from './products_newzealand.js'
import { PRODUCT_DESC_CANADA } from './products_canada.js'
import { DESC_BOOMHILL } from './products_boomhill.js'

// 나라별 상품 (나라마다 6종. 미국·브라질은 다음 업데이트)
export const COUNTRY_ITEMS = {
  boomhill: ['dao', 'bazzi', 'dizni', 'marid', 'kephi', 'uni', 'lodumani'],
  korea: ['mongle', 'songpyeon', 'rabbit', 'bokju', 'magpie', 'tiger'],
  japan: JAPAN_ITEMS,
  france: ['macaron', 'croissant', 'baguette', 'bulldog', 'rooster', 'macatower'],
  usa: ['hotdog', 'popcorn', 'bison', 'baseball', 'astrobear', 'eagle'],
  brazil: ['soccerball', 'pineapple', 'toucan', 'sloth', 'capybara', 'parrot'],
  australia: ['koala', 'wombat', 'quokka', 'kookaburra', 'platypus', 'kangaroo'],
  newzealand: ['kiwifruit', 'sheep', 'penguin', 'tuatara', 'kakapo', 'kiwibird'],
  canada: ['chickadee', 'poutine', 'maplesyrup', 'moose', 'polarbear', 'logbeaver'],
}

// 중복 획득 시 조각 (GDD 6장: 일반 1 · 레어 2 · 에픽 3 · 전설 5)
export const SHARDS_BY_GRADE = { 1: 1, 2: 2, 3: 3, 4: 5 }

// 상품 한 개 획득: 처음이면 등록 + NEW, 이후면 개수 +1 과 조각
export function record(id) {
  const grade = PRODUCT_TYPES[id].grade
  let isNew = false
  store.update((s) => {
    const c = s.collection[id]
    if (!c || c.count === 0) {
      isNew = true
      s.collection[id] = { count: 1, shards: 0, enhance: 0, seen: true, new: true }
    } else {
      c.count++
      c.shards += SHARDS_BY_GRADE[grade]
    }
    s.stats.dolls++
  })
  return isNew // 처음 얻었으면 true (획득 카드의 NEW 표시)
}

export const countOf = (id) => (store.get().collection[id] ? store.get().collection[id].count : 0)
export const owned = (id) => countOf(id) > 0
export const ownedKinds = () => Object.values(store.get().collection).filter((c) => c.count > 0).length
export const countryOwned = (cid) => COUNTRY_ITEMS[cid].filter(owned).length
export const totalKinds = () => Object.values(COUNTRY_ITEMS).reduce((a, l) => a + l.length, 0)
export const hasNew = () => Object.values(store.get().collection).some((c) => c.new)

export function clearNew(id) {
  const c = store.get().collection[id]
  if (c && c.new) store.update(() => (c.new = false))
}

export const setComplete = (cid) => COUNTRY_ITEMS[cid].length > 0 && countryOwned(cid) === COUNTRY_ITEMS[cid].length
export const setClaimed = (cid) => !!store.get().dexClaimed[cid]
export const canClaimSet = (cid) => setComplete(cid) && !setClaimed(cid)

// 나라 완성 보상 (1회). 지급한 코인, 못 받으면 0 (서버 모드에서는 Promise: 서버가 도감 6종을 다시 확인해 지급)
export function claimSet(cid) {
  if (SERVER_ON) return canClaimSet(cid) ? claim('claimDexSet', { cid }).then((r) => r.reward || 0) : Promise.resolve(0)
  if (!canClaimSet(cid)) return 0
  const reward = COUNTRIES[countryIndex(cid)].setReward
  store.update((s) => {
    s.dexClaimed[cid] = true
    s.coins += reward
  })
  store.save()
  return reward
}

// ---- 조각 티어 (계산은 dexTier.js, 여기는 저장소와 이어 주는 얇은 래퍼) ----
// 티어 진행: { shards, tier(0~5), next, need, pending(받을 코인 합계), claimable }
export const tierInfo = (id) => {
  const c = store.get().collection[id]
  return progress(c ? c.shards : 0, c ? c.enhance : 0)
}
export const tierOf = (id) => (owned(id) ? tierInfo(id).tier : 0)
export const hasTierClaim = () => Object.keys(store.get().collection).some((id) => owned(id) && tierInfo(id).claimable)

// 티어 보상 수령: 안 받은 모든 단계의 합계를 한꺼번에 지급하고 enhance 를 도달 단계로 올린다.
// 반환 { tier(도달 단계), reward(지급한 코인) } / 코인 상한에 전액이 안 들어가면 { full: true }(아무것도 안 바꿈) / 받을 게 없으면 null
export function claimTier(id) {
  if (SERVER_ON || !owned(id)) return null
  let out = null
  store.update((s) => {
    const c = s.collection[id]
    const p = tryClaim(c.shards, c.enhance, s.coins, COINS_MAX)
    if (!p.ok) {
      if (p.reason === 'full') out = { full: true }
      return
    }
    const given = addFree(s, p.reward, 'dexTier')
    if (given !== p.reward) return // 방어: 전액이 안 들어가면 무수령
    c.enhance = p.to
    out = { tier: p.to, reward: given }
  })
  if (out && !out.full) store.save()
  return out
}

// 도감 상세의 한 줄 설명 (나라 모티프)
export const PRODUCT_DESC = {
  mongle: { ko: '구름처럼 포근하고 몽글몽글한 곰돌이', en: 'A fluffy, cloud-soft little bear' },
  songpyeon: { ko: '말랑말랑 반달 모양 송편 쿠션', en: 'A squishy half-moon rice cake cushion' },
  rabbit: { ko: '달에서 떡방아를 찧던 달토끼', en: 'The moon bunny who pounds rice cakes' },
  bokju: { ko: '행운을 담아 주는 복주머니 키링', en: 'A lucky pouch keyring full of good fortune' },
  magpie: { ko: '반가운 소식을 물어 오는 까치 까봉이', en: 'A magpie who brings good news' },
  tiger: { ko: '호랑이 무늬를 두른 용감한 까치호랑이 대장', en: 'The brave captain in tiger stripes' },
  ...DESC_JAPAN,
  ...PRODUCT_DESC_FRANCE,
  ...PRODUCT_DESC_USA,
  ...PRODUCT_DESC_BRAZIL,
  ...PRODUCT_DESC_AUSTRALIA,
  ...PRODUCT_DESC_NEWZEALAND,
  ...PRODUCT_DESC_CANADA,
  ...DESC_BOOMHILL,
}
