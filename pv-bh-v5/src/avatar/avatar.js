// 캐릭터 꾸미기 로직 (순수 파일: wallet.js·avatarData.js 만 불러온다 → node 에서 그대로 시험).
// 저장 객체 s(storage 상태) 의 s.avatar 를 직접 고친다. 기획서 §6. 구매는 코인만(wallet.spend: 무료 먼저 → 오래된 유료), 실패하면 상태 불변.
//  - 서버 모드(SERVER_ON)에서는 코인 잔액을 서버가 관리해 로컬 차감이 서버 동기화로 되돌려지므로 구매를 막는다: buyItem 의 opts.serverOn 에 SERVER_ON 을 넘긴다.
import { spend } from '../wallet.js?v=38'
import {
  SLOTS, REQUIRED_SLOTS, BODIES, HAIR_COLOR_IDS, HAIR_COLOR_DEFAULT, SKIN_DEFAULT, NAME_DEFAULT, STARTER_SET, STARTER_IDS, itemOf,
  BOOMHILL_LOOK_IDS, BOOMHILL_CHARS, BODY_COLOR_IDS, BODY_COLOR_DEFAULT, FREE_CHAR_IDS, charOf,
} from './avatarData.js?v=38'

export const OWNED_MAX = 500
export const NAME_MAX_HANGUL = 8
export const NAME_MAX_LATIN = 12

export const defaultAvatar = () => ({
  made: false, gift: false, offerDay: '', body: '', skin: SKIN_DEFAULT, hair: 0, hairColor: HAIR_COLOR_DEFAULT, look: '', bodyColor: BODY_COLOR_DEFAULT, name: '',
  equip: { hat: '', top: '', bottom: '', shoes: '', acc: '' }, owned: [], fresh: [], madeAt: 0,
  chars: FREE_CHAR_IDS.slice(), // 잠금 해제한 붐힐 캐릭터(다오·배찌는 처음부터)
})

// ---------- 이름 검증 ----------
const BAD_KO = ['시발', '씨발', '씹', '병신', '븅신', '개새끼', '새끼', '좆', '존나', '지랄', '섹스', '야동', '자지', '보지', '창녀', '창놈', '미친놈', '미친년', '또라이', '꺼져', '죽어', '죽여', '한남', '김치녀', '맘충', '장애인', '니미', '애미', '느금', '엿먹', '걸레', '찐따', '강간', '자살', '살인', '히틀러', '일베']
const BAD_EN = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'porn', 'sex', 'asshole', 'whore', 'slut', 'bastard', 'retard', 'suicide', 'kill', 'penis', 'vagina', 'boob']
const collapse = (t) => t.replace(/(.)\1+/g, '$1')
const norm = (t) => collapse(String(t).toLowerCase().replace(/[^0-9a-z가-힣]/g, '').replace(/[0-9]/g, ''))
const BAD_NORM = [...BAD_KO, ...BAD_EN].map((w) => collapse(w))
export function hasBadWord(text) {
  const n = norm(text)
  return n !== '' && BAD_NORM.some((w) => n.includes(w))
}

// 입력 → { ok, name, reason }. 빈 입력은 ok(기본 이름 표시). reason: 'chars'|'long'|'bad'|'private'
export function validateName(raw) {
  const t = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : ''
  if (!t) return { ok: true, name: '', reason: null }
  // 2026-11 글로벌: 라틴 악센트(José·João)·가나·한자·아랍어도 이름으로 쓸 수 있게 유니코드 글자·숫자를 허용한다(이모지·기호·자모 낱자는 계속 금지)
  if (/[ᄀ-ᇿ㄰-㆏ꥠ-꥿ힰ-퟿]/.test(t) || !/^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$/u.test(t)) return { ok: false, name: '', reason: 'chars' }
  const latinOnly = /^[0-9A-Za-z ]+$/.test(t)
  if (t.length > (latinOnly ? NAME_MAX_LATIN : NAME_MAX_HANGUL)) return { ok: false, name: '', reason: 'long' }
  if (/\d{5,}/.test(t.replace(/ /g, '')) || /http|www/i.test(t)) return { ok: false, name: '', reason: 'private' } // 전화번호·주소 패턴
  if (hasBadWord(t)) return { ok: false, name: '', reason: 'bad' }
  return { ok: true, name: t, reason: null }
}
export const displayName = (s, lang) => (s.avatar && s.avatar.name) || NAME_DEFAULT[lang === 'ko' ? 'ko' : 'en'] // 기본 이름: 한국어 그 밖은 영어

// ---------- 정리(저장 불러올 때) ----------
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const cleanIds = (arr) => [...new Set((Array.isArray(arr) ? arr : []).filter((x) => typeof x === 'string' && x && x.length <= 64))].slice(0, OWNED_MAX)

// 모르는 ID 는 owned 에서 지우지 않는다(다음 버전 아이템). equip 이 카탈로그에 없거나 미보유면 그 칸을 기본값으로.
export function sanitizeAvatar(s) {
  const d = defaultAvatar()
  const a = isObj(s.avatar) ? s.avatar : {}
  const out = {
    made: a.made === true,
    gift: a.gift === true,
    offerDay: typeof a.offerDay === 'string' && a.offerDay.length <= 12 ? a.offerDay : '', // 만들기 팝업을 마지막으로 보여 준 날(하루 한 번 재제공)
    body: BODIES.includes(a.body) ? a.body : '',
    skin: Number.isInteger(a.skin) && a.skin >= 0 && a.skin <= 5 ? a.skin : d.skin,
    hair: Number.isInteger(a.hair) && a.hair >= 0 && a.hair <= 3 ? a.hair : 0,
    hairColor: HAIR_COLOR_IDS.includes(a.hairColor) ? a.hairColor : d.hairColor,
    look: BOOMHILL_LOOK_IDS.includes(a.look) ? a.look : '',
    bodyColor: BODY_COLOR_IDS.includes(a.bodyColor) ? a.bodyColor : BODY_COLOR_DEFAULT,
    name: validateName(typeof a.name === 'string' ? a.name.slice(0, 40) : '').name,
    equip: { ...d.equip },
    owned: cleanIds(a.owned),
    fresh: cleanIds(a.fresh),
    // 보유 캐릭터: 알려진 캐릭터 id 만, 무료 캐릭터는 항상 포함. 예전 저장이 유료 캐릭터로 만들어져 있으면(look) 잠기지 않게 같이 넣는다
    chars: [...new Set([...FREE_CHAR_IDS, ...(Array.isArray(a.chars) ? a.chars : []), ...(BOOMHILL_LOOK_IDS.includes(a.look) ? [a.look] : [])].filter((x) => BOOMHILL_LOOK_IDS.includes(x)))],
    madeAt: Number.isFinite(a.madeAt) && a.madeAt > 0 ? Math.floor(a.madeAt) : 0,
  }
  const eq = isObj(a.equip) ? a.equip : {}
  for (const sl of SLOTS) {
    const id = eq[sl]
    const item = typeof id === 'string' ? itemOf(id) : null
    out.equip[sl] = item && item.slot === sl && out.owned.includes(id) ? id : ''
  }
  // 빈 칸은 그대로 둔다(모든 칸 비어도 됨, 기본 속옷 차림 몸). 이전 저장에서 입고 있던 값은 위에서 그대로 유지된다
  s.avatar = out
  return out
}

// ---------- 만들기 확정 ----------
// choice = { body:'m'|'f', skin:0~5, hair:0~3, hairColor?, name? }. 실패하면 상태 불변. 성공하면 기본 세트 보유 선물(처음 한 번만, 장착은 안 함)까지 처리
export function finishMake(s, choice, now = Date.now()) {
  const c = isObj(choice) ? choice : {}
  if (!BODIES.includes(c.body)) return { ok: false, reason: 'body' }
  if (!Number.isInteger(c.skin) || c.skin < 0 || c.skin > 5) return { ok: false, reason: 'skin' }
  if (!Number.isInteger(c.hair) || c.hair < 0 || c.hair > 3) return { ok: false, reason: 'hair' }
  const look = BOOMHILL_LOOK_IDS.includes(c.look) ? c.look : ''
  const def = BOOMHILL_CHARS.find((x) => x.id === look)
  const hairColor = c.hairColor === undefined ? (def ? def.hood : HAIR_COLOR_DEFAULT) : c.hairColor
  if (!HAIR_COLOR_IDS.includes(hairColor)) return { ok: false, reason: 'hairColor' }
  const bodyColor = c.bodyColor === undefined ? (def ? def.suit : BODY_COLOR_DEFAULT) : c.bodyColor
  if (!BODY_COLOR_IDS.includes(bodyColor)) return { ok: false, reason: 'bodyColor' }
  const nm = validateName(c.name)
  if (!nm.ok) return { ok: false, reason: 'name', nameReason: nm.reason }
  const a = ensure(s)
  a.body = c.body
  a.skin = c.skin
  a.hair = c.hair
  a.hairColor = hairColor
  a.look = look
  a.bodyColor = bodyColor
  a.name = nm.name
  if (look && !ownedChars(s).includes(look)) ownedChars(s).push(look) // 만든 모습의 캐릭터도 보유 목록에(예전 저장 호환)
  if (!a.made) { a.made = true; a.madeAt = now }
  const g = giveStarter(s)
  return { ok: true, gifted: g.gifted }
}

// 외형만 다시 바꾸기(무료·무제한). 만들기 전에는 거부
export function changeLook(s, patch) {
  const a = ensure(s)
  if (!a.made) return { ok: false, reason: 'notmade' }
  // 잠긴(코인으로 열지 않은) 붐힐 캐릭터로는 바꿀 수 없다 (직접 만들기 '' 는 그대로)
  if (isObj(patch) && typeof patch.look === 'string' && patch.look && BOOMHILL_LOOK_IDS.includes(patch.look) && !ownedChars(s).includes(patch.look)) {
    return { ok: false, reason: 'locked' }
  }
  return finishMake(s, { body: a.body, skin: a.skin, hair: a.hair, hairColor: a.hairColor, look: a.look, bodyColor: a.bodyColor, name: a.name, ...(isObj(patch) ? patch : {}) })
}

// ---------- 선물(한 번만) ----------
// 기본 세트 5개를 보유에만 넣는다(장착은 하지 않음: 처음 모습은 기본 속옷 차림 몸, 입는 건 캐릭터 페이지에서). 이미 입고 있는 값은 건드리지 않는다. gift 플래그가 이미 true 면 아무것도 안 한다
export function giveStarter(s) {
  const a = ensure(s)
  if (a.gift) return { gifted: false }
  for (const id of STARTER_IDS) if (!a.owned.includes(id)) a.owned.push(id)
  a.gift = true
  return { gifted: true }
}

// ---------- 붐힐 캐릭터 보유·잠금 해제 ----------
export const ownedChars = (s) => {
  const a = ensure(s)
  if (!Array.isArray(a.chars)) a.chars = FREE_CHAR_IDS.slice()
  for (const id of FREE_CHAR_IDS) if (!a.chars.includes(id)) a.chars.push(id)
  return a.chars
}
export const ownsChar = (s, id) => BOOMHILL_LOOK_IDS.includes(id) && ownedChars(s).includes(id)
// 판정(순수): { ok, reason: 'unknown'|'free'|'owned'|'notmade'|'server'|'coins'|null, price, need, have }
export function planBuyChar(s, id, opts = {}) {
  const c = charOf(id)
  if (!c) return { ok: false, reason: 'unknown', price: 0, need: 0, have: 0 }
  const have = Number.isFinite(s.coins) ? Math.max(0, Math.floor(s.coins)) : 0
  if (opts.serverOn) return { ok: false, reason: 'server', price: c.price, need: 0, have }
  const a = ensure(s)
  if (!a.made && !opts.allowBeforeMake) return { ok: false, reason: 'notmade', price: c.price, need: 0, have }
  if (c.price <= 0) return { ok: false, reason: 'free', price: 0, need: 0, have }
  if (ownedChars(s).includes(id)) return { ok: false, reason: 'owned', price: c.price, need: 0, have }
  if (have < c.price) return { ok: false, reason: 'coins', price: c.price, need: c.price - have, have }
  return { ok: true, reason: null, price: c.price, need: 0, have }
}
// 캐릭터를 코인으로 연다: 코인 차감(무료 먼저 → 오래된 유료) → 보유 추가 → (apply 기본 true) 그 캐릭터 모습으로 바꾼다. 실패하면 아무것도 안 바뀐다
export function buyChar(s, id, opts = {}) {
  const p = planBuyChar(s, id, opts)
  if (!p.ok) return p
  if (!spend(s, p.price)) return { ...p, ok: false, reason: 'coins' }
  const c = charOf(id)
  ownedChars(s).push(id)
  let applied = false
  if (opts.apply !== false && ensure(s).made) applied = changeLook(s, { look: c.id, hairColor: c.hood, bodyColor: c.suit, skin: c.skin }).ok
  return { ...p, applied }
}

// ---------- 보유·착용 ----------
export const ensure = (s) => (isObj(s.avatar) ? s.avatar : (s.avatar = defaultAvatar()))
export const owns = (s, id) => ensure(s).owned.includes(id)
export const equippedOf = (s) => ({ ...ensure(s).equip })

// 슬롯 호환 검사: slot 을 같이 넘기면 아이템 슬롯과 같아야 한다
export function equipItem(s, id, slot) {
  const item = itemOf(id)
  if (!item) return { ok: false, reason: 'unknown' }
  if (slot !== undefined && slot !== item.slot) return { ok: false, reason: 'slot' }
  const a = ensure(s)
  if (!a.owned.includes(id)) return { ok: false, reason: 'notowned' }
  a.equip[item.slot] = id
  a.fresh = a.fresh.filter((x) => x !== id)
  return { ok: true, slot: item.slot }
}
// 벗기: 모든 칸 자유(REQUIRED_SLOTS 가 비어 있다). 미래에 필수 칸을 다시 두면 거부
export function unequip(s, slot) {
  if (!SLOTS.includes(slot)) return { ok: false, reason: 'slot' }
  if (REQUIRED_SLOTS.includes(slot)) return { ok: false, reason: 'required' }
  ensure(s).equip[slot] = ''
  return { ok: true }
}
// 한 벌 옷 등으로 가려진 부분 목록 (렌더링용)
export function hiddenParts(s) {
  const a = ensure(s)
  const out = new Set()
  for (const sl of SLOTS) {
    const it = a.equip[sl] && itemOf(a.equip[sl])
    if (it) for (const c of it.covers) out.add(c)
  }
  return [...out]
}
export const markSeen = (s, id) => { const a = ensure(s); a.fresh = a.fresh.filter((x) => x !== id) }

// ---------- 구매 ----------
// 판정(순수): { ok, reason: 'unknown'|'disabled'|'retired'|'owned'|'free'|'coins'|'server'|'notmade'|null, price, need }
export function planBuyItem(s, id, opts = {}) {
  const item = itemOf(id)
  if (!item) return { ok: false, reason: 'unknown', price: 0, need: 0 }
  const price = item.price
  if (opts.serverOn) return { ok: false, reason: 'server', price, need: 0 }
  const a = ensure(s)
  if (!a.made) return { ok: false, reason: 'notmade', price, need: 0 }
  if (a.owned.includes(id)) return { ok: false, reason: 'owned', price, need: 0 }
  if (item.retired) return { ok: false, reason: 'retired', price, need: 0 }
  if (item.event) return { ok: false, reason: 'event', price, need: 0 } // 이벤트 선물은 살 수 없다
  if (!item.enabled && !opts.ignoreEnabled) return { ok: false, reason: 'disabled', price, need: 0 }
  if (item.free || price <= 0) return { ok: false, reason: 'free', price, need: 0 } // 무료 아이템은 선물로만
  const have = Number.isFinite(s.coins) ? Math.max(0, Math.floor(s.coins)) : 0
  if (have < price) return { ok: false, reason: 'coins', price, need: price - have }
  return { ok: true, reason: null, price, need: 0 }
}

// 아이템을 산다: 코인 차감(무료 먼저 → 오래된 유료) → 보유 추가 → (autoEquip 기본 true) 착용. 실패하면 아무것도 안 바뀐다
export function buyItem(s, id, opts = {}) {
  const p = planBuyItem(s, id, opts)
  if (!p.ok) return p
  if (!spend(s, p.price)) return { ...p, ok: false, reason: 'coins' }
  const a = ensure(s)
  a.owned.push(id)
  if (!a.fresh.includes(id)) a.fresh.push(id)
  let equipped = false
  if (opts.autoEquip !== false) equipped = equipItem(s, id).ok
  return { ...p, equipped }
}
