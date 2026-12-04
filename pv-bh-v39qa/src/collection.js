// 도감: 상품 획득 기록, 조각, NEW 표시, 나라 6종 완성 보상. 화면은 screens/dex.js
import * as store from './storage.js?v=39'
import { PRODUCT_TYPES } from './products.js?v=39'
import { COUNTRIES, countryIndex } from './world.js?v=39'
import { SERVER_ON } from './server/config.js?v=39'
import { addFree, COINS_MAX } from './wallet.js?v=39'
import { progress, tryClaim } from './dexTier.js?v=39'
import { claim } from './server/sync.js?v=39'
import { JAPAN_ITEMS, DESC_JAPAN } from './products_japan.js?v=39'
import { PRODUCT_DESC_FRANCE } from './products_france.js?v=39'
import { PRODUCT_DESC_USA } from './products_usa.js?v=39'
import { PRODUCT_DESC_BRAZIL } from './products_brazil.js?v=39'
import { PRODUCT_DESC_AUSTRALIA } from './products_australia.js?v=39'
import { PRODUCT_DESC_NEWZEALAND } from './products_newzealand.js?v=39'
import { PRODUCT_DESC_CANADA } from './products_canada.js?v=39'
import { PRODUCT_DESC_SPACE_MOON } from './products_space_moon.js?v=39'
import { PRODUCT_DESC_SPACE_MARS } from './products_space_mars.js?v=39'
import { PRODUCT_DESC_SPACE_SATURN } from './products_space_saturn.js?v=39'
import { PRODUCT_DESC_SPACE_JUPITER } from './products_space_jupiter.js?v=39'

// 나라별 상품 (나라마다 6종. 미국·브라질은 다음 업데이트)
export const COUNTRY_ITEMS = {
  boomhill: ['dao', 'bazzi', 'dizni', 'marid', 'kephi', 'uni', 'lodumani', 'wb_classic', 'wb_bubble', 'wb_star', 'wb_gold', 'wb_pirate'],
  korea: ['mongle', 'songpyeon', 'rabbit', 'bokju', 'magpie', 'tiger'],
  japan: JAPAN_ITEMS,
  france: ['macaron', 'croissant', 'baguette', 'bulldog', 'rooster', 'macatower'],
  usa: ['hotdog', 'popcorn', 'bison', 'baseball', 'astrobear', 'eagle'],
  brazil: ['soccerball', 'pineapple', 'toucan', 'sloth', 'capybara', 'parrot'],
  australia: ['koala', 'wombat', 'quokka', 'kookaburra', 'platypus', 'kangaroo'],
  newzealand: ['kiwifruit', 'sheep', 'penguin', 'tuatara', 'kakapo', 'kiwibird'],
  canada: ['chickadee', 'poutine', 'maplesyrup', 'moose', 'polarbear', 'logbeaver'],
}

// 우주 히든 스테이지(달·화성·목성·토성) 상품 — 2026-11-15: 도감(dex.js)에 탭 자체가 없어서 우주에서 얻은
// 인형을 획득해도 확인할 방법이 없던 버그(QA 보고 High)를 고치며 추가. SPACE_ITEMS 는 COUNTRY_ITEMS 와
// 별개 표로 두고(세계지도·나라 해금 로직은 전혀 안 건드림), dex.js 에서 행성 전용 탭으로 따로 그린다.
export const SPACE_ITEMS = {
  moon: ['moonrock', 'moonrabbit', 'rocketkeyring', 'mooncake', 'astrobear', 'moonking'],
  mars: ['marscookie', 'rover', 'martian', 'ufo', 'astrobear', 'marsking'],
  jupiter: ['jupiterbelt', 'iovolcano', 'stormrider', 'europajelly', 'astrobear', 'jupiterking'],
  saturn: ['ringcushion', 'hulahoop', 'icepenguin', 'iceturtle', 'astrobear', 'ringking'],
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
// 전체 보유 가능 종류 수 — 공용 재사용 인형(astrobear 등 여러 나라/행성에 같은 id 로 등장)이 중복 집계되지
// 않도록 Set 으로 고유 id 만 센다(우주 4개 행성 모두에 'astrobear' 가 들어있어 2026-11-15 수정)
export const totalKinds = () => new Set([...Object.values(COUNTRY_ITEMS).flat(), ...Object.values(SPACE_ITEMS).flat()]).size
export const hasNew = () => Object.values(store.get().collection).some((c) => c.new)
// 탭이 나라(COUNTRY_ITEMS)인지 행성(SPACE_ITEMS)인지 몰라도 되게 하는 공용 조회 — dex.js 가 두 종류 탭을 같은 코드로 그린다
export const itemsFor = (tabId) => COUNTRY_ITEMS[tabId] || SPACE_ITEMS[tabId] || []
export const tabOwned = (tabId) => itemsFor(tabId).filter(owned).length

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
  const def = COUNTRIES[countryIndex(cid)]
  if (!def) return 0 // 세계지도에서 빠진 나라(옛 진행): 보상 없음
  const reward = def.setReward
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
  // 붐힐마을 물풍선 5종 (2026-12-04 v39)
  wb_classic: { ko: '빙글빙글 도는 클래식 물풍선 인형', en: 'The classic swirly water balloon plush' },
  wb_bubble: { ko: '분홍 거품이 톡톡 터지는 버블 물풍선', en: 'A pink balloon that pops little bubbles' },
  wb_star: { ko: '밤하늘 별가루를 담은 별빛 물풍선', en: 'A balloon filled with starlight and sparkles' },
  wb_gold: { ko: '반짝반짝 황금빛 왕관을 쓴 물풍선', en: 'A shiny balloon wearing a golden crown' },
  wb_pirate: { ko: '붉은 반다나와 해골 무늬의 해적 물풍선', en: 'A pirate balloon with a red bandana and skull mark' },
  ...DESC_JAPAN,
  ...PRODUCT_DESC_FRANCE,
  ...PRODUCT_DESC_USA,
  ...PRODUCT_DESC_BRAZIL,
  ...PRODUCT_DESC_AUSTRALIA,
  ...PRODUCT_DESC_NEWZEALAND,
  ...PRODUCT_DESC_CANADA,
  // 우주 히든 스테이지(달·화성·토성·목성) — 기존엔 이 표에 빠져 있어 도감 상세에 설명이 비어 보였다(목성 추가하며 같이 고침)
  ...PRODUCT_DESC_SPACE_MOON,
  ...PRODUCT_DESC_SPACE_MARS,
  ...PRODUCT_DESC_SPACE_SATURN,
  ...PRODUCT_DESC_SPACE_JUPITER,
}
