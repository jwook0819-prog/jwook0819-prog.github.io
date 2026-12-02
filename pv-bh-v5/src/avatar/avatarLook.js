// 캐릭터 외형 → 그리기 입력 변환과 그림 캐시 (순수 파일: three·DOM 없음 → node 에서 그대로 시험). 기획서 §7-3
import { HAIR_IDS, SLOTS, BODIES, HAIR_COLOR_DEFAULT } from './avatarData.js?v=10'

// 저장값 hairColor(hc_*) → avatarBody.js 의 머리색 id
export const HAIR_COLOR_TO_BODY = { hc_brown: 'brown', hc_black: 'black', hc_chestnut: 'chestnut', hc_blonde: 'blond', hc_pink: 'pink' }

// 저장 s.avatar → buildAvatar 입력 + 착용 목록. 이상한 값은 기본값으로 보정한다
export function lookOf(a) {
  const x = a && typeof a === 'object' ? a : {}
  const body = BODIES.includes(x.body) ? x.body : 'm'
  const skin = Number.isInteger(x.skin) && x.skin >= 0 && x.skin <= 5 ? x.skin : 2
  const hairNo = Number.isInteger(x.hair) && x.hair >= 0 && x.hair <= 3 ? x.hair : 0
  const eq = x.equip && typeof x.equip === 'object' ? x.equip : {}
  const equip = {}
  for (const sl of SLOTS) equip[sl] = typeof eq[sl] === 'string' ? eq[sl] : ''
  return {
    gender: body,
    skin: skin + 1, // avatarBody 는 1~6
    hair: HAIR_IDS[body][hairNo],
    hairColor: HAIR_COLOR_TO_BODY[x.hairColor] || HAIR_COLOR_TO_BODY[HAIR_COLOR_DEFAULT],
    equip,
  }
}

// 착용 구성 키: 같으면 같은 그림 (body·skin·hair·hairColor·슬롯별 착용)
export function lookKey(a) {
  const l = lookOf(a)
  return [l.gender, l.skin, l.hair, l.hairColor, ...SLOTS.map((s) => l.equip[s])].join('|')
}

// 메모리 한도가 있는 작은 캐시 (가장 오래 안 쓴 것부터 버림)
export function createLru(max = 12) {
  const m = new Map()
  return {
    get(k) {
      if (!m.has(k)) return undefined
      const v = m.get(k)
      m.delete(k)
      m.set(k, v)
      return v
    },
    set(k, v) {
      m.delete(k)
      m.set(k, v)
      while (m.size > max) m.delete(m.keys().next().value)
    },
    has: (k) => m.has(k),
    clear: () => m.clear(),
    get size() { return m.size },
  }
}
