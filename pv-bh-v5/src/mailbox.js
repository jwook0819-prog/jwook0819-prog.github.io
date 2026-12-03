// 우편함 (순수 파일: DOM 없음 → node 에서 그대로 시험).
//  - 지금은 이벤트 우편만 있다: 크리스마스 선물 '산타 모자'(2026-11). 받았는지는 따로 저장하지 않고 '그 아이템을 가졌는가'(owned)로 판단한다
//    → 저장 구조가 늘지 않고, 이미 가진 사람에게 두 번 주지 않는다.
//  - 우편은 열려 있는 기간(크리스마스 시즌 12/1~1/10, 테스트 빌드는 항상)에만 보이고 받을 수 있다. 받은 아이템은 시즌이 끝나도 그대로 가진다.
//  - 코인·결제와 무관한 무료 선물이다(지갑·결제 코드를 건드리지 않는다).
import { owns, ensure, equipItem } from './avatar/avatar.js?v=36'
import { itemOf } from './avatar/avatarData.js?v=36'
import { inXmasSeason, XMAS_GIFT_ID, XMAS_OUTFIT_IDS } from './village/theme.js?v=36'

export const MAILS = [
  {
    id: 'xmas2026_santa',
    gifts: [XMAS_GIFT_ID],
    from: { ko: 'NJ 스튜디오', en: 'NJ Studio' },
    title: { ko: '메리 크리스마스! 산타 모자 선물', en: 'Merry Christmas! A Santa Hat for you' },
    body: { ko: '한 판 더! 붐힐마을 인형뽑기를 찾아 주셔서 고마워요. 크리스마스 기념으로 산타 모자를 드려요. 캐릭터에게 씌워 마을을 돌아다녀 보세요!', en: 'Thanks for playing One More Grab! Here is a Santa Hat for Christmas. Put it on your character and stroll through the village!' },
  },
  {
    id: 'xmas2026_outfit',
    gifts: XMAS_OUTFIT_IDS,
    from: { ko: 'NJ 스튜디오', en: 'NJ Studio' },
    title: { ko: '산타 옷도 준비했어요!', en: 'A Santa outfit, too!' },
    body: { ko: '산타 모자와 함께 입으면 딱이에요. 빨간 산타 옷(윗옷·바지) 세트를 선물로 드려요. 즐거운 크리스마스 보내세요!', en: 'Perfect with the Santa Hat: a red Santa outfit (coat and pants). Have a merry Christmas!' },
  },
]

// alwaysOpen: 테스트 빌드(기간과 무관하게 열어 둔다)
export const mailboxOpen = (now = Date.now(), alwaysOpen = false) => alwaysOpen || inXmasSeason(now)

// 지금 보이는 우편 목록: { ...mail, state: 'new'(하나라도 안 받음)|'claimed' }
export function listMails(s, { now = Date.now(), alwaysOpen = false } = {}) {
  if (!mailboxOpen(now, alwaysOpen)) return []
  return MAILS.map((m) => ({ ...m, state: m.gifts.every((g) => owns(s, g)) ? 'claimed' : 'new' }))
}

export const hasUnclaimed = (s, o = {}) => listMails(s, o).some((m) => m.state === 'new')

// 받기: 아직 없는 선물만 보유에 넣는다(새 아이템 표시 fresh 도 켠다). 실패하면 아무것도 안 바뀐다. 입기는 equipGift
export function claimMail(s, mailId, { now = Date.now(), alwaysOpen = false } = {}) {
  const m = MAILS.find((x) => x.id === mailId)
  if (!m || !m.gifts.every((g) => itemOf(g))) return { ok: false, reason: 'unknown' }
  if (!mailboxOpen(now, alwaysOpen)) return { ok: false, reason: 'closed' }
  if (m.gifts.every((g) => owns(s, g))) return { ok: false, reason: 'claimed' }
  const a = ensure(s)
  const given = []
  for (const g of m.gifts) {
    if (owns(s, g)) continue
    a.owned.push(g)
    if (!a.fresh.includes(g)) a.fresh.push(g)
    given.push(g)
  }
  return { ok: true, itemIds: given, itemId: given[0] }
}

// 받은 선물 바로 입기 (캐릭터를 아직 안 만들었어도 보유는 되고, 입는 것은 만든 뒤에)
export function equipGift(s, mailId) {
  const m = MAILS.find((x) => x.id === mailId)
  if (!m || !m.gifts.every((g) => owns(s, g))) return { ok: false, reason: 'notowned' }
  if (!ensure(s).made) return { ok: false, reason: 'notmade' }
  for (const g of m.gifts) { const r = equipItem(s, g); if (!r.ok) return r }
  return { ok: true }
}

// 읽음 기록(기기에만 저장, 저장 파일과 별개). 우편함에 '새 소식'이 있는지: 아직 안 받은 선물이 있거나 아직 안 읽은 편지가 있을 때
const READ_KEY = 'omg_mail_read_v1'
export function readIds() {
  try { return new Set(JSON.parse(globalThis.localStorage?.getItem(READ_KEY) || '[]')) } catch { return new Set() }
}
export function markRead(id) {
  try { const r = readIds(); r.add(id); globalThis.localStorage?.setItem(READ_KEY, JSON.stringify([...r])) } catch {}
}
export const hasNews = (s, o = {}, read = readIds()) => listMails(s, o).some((m) => m.state === 'new' || !read.has(m.id))
