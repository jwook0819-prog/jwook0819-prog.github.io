// 캐릭터 조립 본체 (glob 없음 → node 에서 시험 가능). 레지스트리(아이템 id → 그리기 함수)를 받아 몸 + 착용 아이템을 만든다.
import * as THREE from 'three'
import { buildAvatar, applyCovers, disposeAvatar, BODY, SKIN_TONES, HAIR_COLORS, avatarMaterials } from './avatarBody.js?v=29'
import { makeParts, pt } from './partsKit.js?v=29'
import { SLOTS, BODY_COLORS } from '../avatar/avatarData.js?v=29'
import { lookOf } from '../avatar/avatarLook.js?v=29'
import { attachItems } from './avatarRegistry.js?v=29'

// 아이템 그리기 함수가 받는 도구 (계약: (av, helpers) => ({ covers, dispose? }) | void)
export const ITEM_HELPERS = { THREE, BODY, SKIN_TONES, HAIR_COLORS, makeParts, pt, avatarMaterials }

// 반환 { av, applied, dispose() } — dispose 는 아이템 해제 함수와 지오메트리를 정리하고 그룹을 떼어 낸다
export function buildWith(state, registry) {
  const look = lookOf(state)
  const suit = BODY_COLORS.find((c) => c.id === look.bodyColor)
  const av = buildAvatar({ gender: look.gender, skin: look.skin, hair: look.hair, hairColor: look.hairColor, look: look.look, bodyColor: suit ? suit.color : '' })
  const ids = SLOTS.map((s) => look.equip[s]).filter(Boolean)
  const r = attachItems(av, ids, registry || {}, ITEM_HELPERS)
  applyCovers(av, r.covers)
  return {
    av,
    applied: r.applied,
    dispose() {
      for (const d of r.disposers) { try { d() } catch {} }
      disposeAvatar(av)
    },
  }
}
