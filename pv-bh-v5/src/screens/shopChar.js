// 상점 > 커스텀 > 캐릭터 탭 본문 (AVATAR_ON 일 때만 shop.js 가 쓴다). 기획서 §5-4·§5-5
//  단순한 아이템 목록: 위에 토글 버튼 두 개 한 줄([등급: 전체 ▾] [부위: 전체 ▾], 누르면 아래로 선택지가 펼쳐진다), 아래 2열 큰 카드(그림·이름·등급 색 테두리·가격 또는 '보유').
//  카드를 누르면 상세 팝업('shopitem', screens/shopItemPopup.js)에서 3D 미리보기와 구매/장착을 한다. 이 탭에는 캐릭터 미리보기가 없다.
//  만들기를 끝내지 않았어도 목록은 그대로 보이고(속옷 차림 몸 미리보기) 위에 '캐릭터를 만든 뒤 구매할 수 있어요' 한 줄만 보인다. 여기서 캐릭터를 만들지 않는다(만들기는 첫 접속 팝업·홈·캐릭터 페이지에서만).

import { h, icon } from '../ui/dom.js?v=37'
import { t, pick } from '../ui/i18n.js?v=37'
import * as store from '../storage.js?v=37'
import { AVATAR_ALL } from '../config.js?v=37'
import { SERVER_ON } from '../server/config.js?v=37'
import { WEARABLE_SLOTS, GRADE_NAME, STARTER_SET, BOOMHILL_CHARS, HAIR_COLORS } from '../avatar/avatarData.js?v=37'
import { lookKey } from '../avatar/avatarLook.js?v=37'
import { cardState, listItems, gradesWithItems, viewAvatar } from '../avatar/tryon.js?v=37'
import { changeLook } from '../avatar/avatar.js?v=37'
import { openCharPurchase, charFaceSvg } from './charBuy.js?v=37'

const SLOT_EMOJI = { hat: '🧢', top: '👕', bottom: '👖', shoes: '👟', acc: '🎒' }
const n = (v) => v.toLocaleString('en-US')
const THUMB = 96

export function createShopChar(ctx, { goCoins }) {
  const opts = () => ({ all: AVATAR_ALL, ignoreEnabled: AVATAR_ALL, serverOn: SERVER_ON })
  let active = false
  let grade = 'all'
  let slot = 'all'
  let pending = false
  const thumbs = new Map() // lookKey+id → 그림 주소(메모리만)
  const thumbImgs = new Map()
  let snapP = null

  // ---------- 뼈대 ----------
  const charSec = h('div', { class: 'sc-chars' })
  const filterBar = h('div', { class: 'sc-filter' })
  const gridWrap = h('div', { class: 'sc-gridwrap' })
  const need = h('p', { class: 'sc-need', hidden: true }, t('scNeedMake'))
  const main = h('div', { class: 'sc-main' }, charSec, need, filterBar, gridWrap)
  const el = h('div', { class: 'sc' }, main)

  // ---------- 붐힐 캐릭터 (다오·배찌 무료 / 나머지 코인 잠금 해제) ----------
  //  가진 캐릭터를 누르면 그 캐릭터로 바뀌고, 잠긴 캐릭터는 가격과 함께 잠금 해제 팝업이 열린다.
  function renderChars(s) {
    const a = s.avatar || {}
    const made = !!a.made
    const owned = a.chars || []
    const curLook = BOOMHILL_CHARS.some((c) => c.id === a.look) ? a.look : 'dao'
    const row = h('div', { class: 'sc-charrow' }, ...BOOMHILL_CHARS.map((c) => {
      const locked = c.price > 0 && !owned.includes(c.id)
      return h(
        'button',
        {
          type: 'button',
          class: `sc-charcard${curLook === c.id ? ' on' : ''}${locked ? ' locked' : ''}`,
          style: `--hood:${(HAIR_COLORS.find((x) => x.id === c.hood) || HAIR_COLORS[0]).color}`,
          'aria-label': `${pick(c.name)}${locked ? ` ${n(c.price)}` : ''}`,
          onclick: () => {
            if (locked) return openCharPurchase(ctx, c.id, { onDone: () => update() })
            if (!made) return ctx.toast(t('scNeedMake'))
            store.update((x) => changeLook(x, { look: c.id, hairColor: c.hood, bodyColor: c.suit, skin: c.skin }))
            ctx.toast(t('chWearToast', { name: pick(c.name) }))
            update()
          },
        },
        h('span', { class: 'sc-charpic', html: charFaceSvg(c.id, 52) }),
        h('span', { class: 'sc-charname' }, pick(c.name)),
        locked ? h('small', { class: 'sc-charlock' }, icon('lock'), h('span', { class: 'num' }, n(c.price))) : h('small', { class: 'sc-charfree' }, c.price === 0 ? t('chFree') : t('chOwnedShort')),
      )
    }))
    charSec.replaceChildren(
      h('h3', { class: 'shop-sec sc-charhead' }, t('chShopHead')),
      h('p', { class: 'shop-sec-sub' }, t('chShopSub')),
      row,
    )
  }

  const getSnap = () => (snapP ||= import('../visual/avatarSnap.js?v=37').then(({ sharedSnap }) => sharedSnap(() => ctx.avatarView())))

  // ---------- 아이템 그림 (아이템을 입은 내 캐릭터의 얼굴·상반신 확대 등 기존 그림 찍기) ----------
  function thumbState(a, item) {
    const equip = { hat: '', top: STARTER_SET.top, bottom: STARTER_SET.bottom, shoes: STARTER_SET.shoes, acc: '' }
    equip[item.slot] = item.id
    return { body: a.body, skin: a.skin, hair: a.hair, hairColor: a.hairColor, equip }
  }
  function wantThumb(a, item, img, fallback) {
    const st = thumbState(a, item)
    const key = lookKey(st) + '#' + item.id
    thumbImgs.set(item.id, img)
    const hit = thumbs.get(key)
    if (hit) { img.src = hit; img.hidden = false; fallback.hidden = true; return }
    const where = item.attach === 'face' ? 'face' : item.attach === 'back' ? 'back' : 'front'
    getSnap().then((snap) => {
      if (!snap.supported()) return
      snap.request(st, `item:${item.slot}:${where}`, (src) => {
        if (!src) return
        if (thumbs.size > 160) thumbs.delete(thumbs.keys().next().value)
        thumbs.set(key, src)
        if (img.isConnected || thumbImgs.get(item.id) === img) { img.src = src; img.hidden = false; fallback.hidden = true }
      }, THUMB)
    }).catch(() => {})
  }

  // ---------- 필터 토글 (등급 / 부위) ----------
  // 버튼을 누르면 선택지 목록이 버튼 바로 아래(자리가 모자라면 위)로 펼쳐지고, 하나를 고르면 닫힌다. 바깥을 누르면 닫힌다. 전체가 아닌 값이면 버튼이 금색. 앱을 나가면 저장하지 않는다
  const gradeName = (g) => pick(GRADE_NAME[g] || GRADE_NAME.common)
  let openKey = '' // '' | 'grade' | 'slot'
  const onOutside = (e) => { if (openKey && !filterBar.contains(e.target)) closeMenu() }
  function closeMenu(changed = false) {
    if (!openKey) return
    openKey = ''
    document.removeEventListener('pointerdown', onOutside, true)
    if (changed) update(true) // 값이 바뀌면 목록을 다시 그리고 맨 위로
    else renderFilter(store.get())
  }
  function toggle(key, title, value, options, choose) {
    const isOpen = openKey === key
    const cur = options.find((o) => o.v === value) || options[0]
    const btn = h('button', { type: 'button', class: `sc-tog${value !== 'all' ? ' on' : ''}${isOpen ? ' open' : ''}`, 'aria-haspopup': 'listbox', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => {
      if (isOpen) return closeMenu()
      const was = openKey
      openKey = key
      if (!was) document.addEventListener('pointerdown', onOutside, true)
      renderFilter(store.get()) // 펼침만 바꾼다(아이템 그림은 다시 찍지 않는다)
    } }, h('span', { class: 'sc-tog-t' }, `${title}: ${cur.label}`), h('span', { class: 'sc-tog-ar', 'aria-hidden': 'true' }, '▾'))
    const wrap = h('div', { class: 'sc-dd' }, btn)
    if (isOpen) {
      const menu = h('div', { class: 'sc-menu', role: 'listbox' }, ...options.map((o) => h('button', { type: 'button', role: 'option', class: `sc-opt${o.v === value ? ' on' : ''}`, 'aria-selected': o.v === value ? 'true' : 'false', onclick: () => { choose(o.v); closeMenu(o.v !== value) } }, o.label)))
      wrap.append(menu)
      requestAnimationFrame(() => { // 아래 자리가 모자라고 위가 더 넓으면 위로 펼친다
        if (!menu.isConnected) return
        const r = btn.getBoundingClientRect()
        const need = menu.offsetHeight + 8
        const below = innerHeight - r.bottom - 70
        if (below < need && r.top > below) wrap.classList.add('up')
      })
    }
    return wrap
  }
  function renderFilter(s) {
    const gs = [...new Set(listItems(s, {}, opts()).filter((it) => WEARABLE_SLOTS.includes(it.slot)).map((it) => it.grade))]
    if (grade !== 'all' && !gs.includes(grade)) grade = 'all'
    filterBar.replaceChildren(
      toggle('grade', t('scFGrade'), grade, [{ v: 'all', label: t('scAll') }, ...gs.map((g) => ({ v: g, label: gradeName(g) }))], (v) => { grade = v }),
      toggle('slot', t('scFSlot'), slot, [{ v: 'all', label: t('scAll') }, ...WEARABLE_SLOTS.map((x) => ({ v: x, label: t('scTab' + x) }))], (v) => { slot = v }),
    )
  }

  // ---------- 그리드 ----------
  function card(a, it, state) {
    const img = h('img', { class: 'sc-img', alt: '', hidden: true, draggable: 'false' })
    const fbk = h('span', { class: 'sc-emoji', 'aria-hidden': 'true' }, SLOT_EMOJI[it.slot])
    wantThumb(a, it, img, fbk)
    const owned = state === 'equipped' || state === 'owned'
    const label = state === 'equipped' ? t('scWorn') : t('scOwnedTag')
    const status = owned
      ? h('small', { class: 'sc-state' }, label)
      : h('small', { class: 'sc-state price' }, icon('coin', 'sc-coinico'), h('span', { class: 'num' }, n(it.price)))
    const nm = pick(it.name)
    return h(
      'button',
      {
        type: 'button',
        class: `sc-card g-${it.grade} ${state}`,
        'aria-label': `${nm}, ${gradeName(it.grade)}, ${owned ? label : n(it.price)}`,
        onclick: () => ctx.nav.push('shopitem', { id: it.id, goCoins, onChange: schedule }),
      },
      h('span', { class: 'sc-grade' }, gradeName(it.grade)),
      owned ? h('span', { class: 'sc-check', 'aria-hidden': 'true' }, '✓') : null,
      h('span', { class: 'sc-thumb' }, img, fbk),
      h('b', { class: 'sc-name' }, nm),
      status,
    )
  }
  function renderGrid(a, s, resetScroll) {
    thumbImgs.clear()
    const keep = gridWrap.scrollTop
    // 2026-12-03: 공식 GLB 몸에는 모자·소품만 붙는다 → 상의·하의·신발은 목록에서도 감춘다(가진 것은 보관 유지)
    const items = listItems(s, { slot, grade }, opts()).filter((it) => WEARABLE_SLOTS.includes(it.slot))
    gridWrap.replaceChildren(items.length ? h('div', { class: 'sc-grid' }, ...items.map((it) => card(a, it, cardState(s, it, opts())))) : h('p', { class: 'sc-empty' }, t('scEmpty')))
    gridWrap.scrollTop = resetScroll ? 0 : keep
  }

  // 전체 다시 그리기 (한 번에 여러 번 불려도 묶는다)
  function update(resetScroll = false) {
    const s = store.get()
    const a = viewAvatar(s.avatar)
    need.hidden = a.made
    need.textContent = t('scNeedMake')
    renderChars(s)
    renderFilter(s)
    renderGrid(a, s, resetScroll)
  }
  function schedule() {
    if (pending) return
    pending = true
    Promise.resolve().then(() => { pending = false; if (active) update() })
  }

  return {
    el,
    activate() {
      if (active) { update(); return }
      active = true
      update(true)
    },
    deactivate() {
      if (!active) return
      active = false
      if (openKey) { openKey = ''; document.removeEventListener('pointerdown', onOutside, true) }
      getSnap().then((sn) => sn.cancel()).catch(() => {})
    },
    isActive: () => active,
    refresh: schedule,
    relabel() { if (active) update() },
    destroy() { this.deactivate() },
  }
}
