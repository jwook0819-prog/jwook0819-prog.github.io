// 캐릭터 페이지 (홈 하단 [캐릭터] 버튼). 위에 내 캐릭터 큰 그림, 아래에 탭 [아이템][외형][집게].
//  - 아이템: 부위 칩 + 내가 가진 아이템 2열 카드(누르면 바로 입기/벗기, 모든 부위 벗기 가능) + 맨 끝 '상점에서 더 보기'. 가진 게 없는 부위는 빈 상태 + [상점 가기]
//  - 외형: 머리 모양·머리 색·피부색(무료, 바로 저장)
//  - 집게: 가진 단계 중 골라 쓰기(s.clawUse), 전설을 쓰면 3발/4발(s.clawFingers). 못 가진 단계는 잠김 + [상점에서 업그레이드]
// 캐릭터를 아직 안 만들었으면 아이템·외형 탭에는 [캐릭터 만들기] 안내만 보인다(만들기는 여기와 홈에서만). 그림은 visual/avatarSnap.js 의 공용 렌더러 API(sharedSnap)를 그대로 쓴다.


import { h, icon } from '../ui/dom.js?v=23'
import { t, pick } from '../ui/i18n.js?v=23'
import { pageHead } from '../ui/page.js?v=23'
import * as store from '../storage.js?v=23'
import { clawArt } from '../ui/clawArt.js?v=23'
import { displayName, changeLook } from '../avatar/avatar.js?v=23'
import { SLOTS, GRADE_NAME, HAIR_IDS, HAIR_NAMES, HAIR_COLORS, SKIN_COLORS, STARTER_SET, NAME_DEFAULT, BOOMHILL_CHARS, BODY_COLORS } from '../avatar/avatarData.js?v=23'
import { lookKey } from '../avatar/avatarLook.js?v=23'
import { CLAW_TIERS, tierOf, useTier, setUse, canChooseFingers, clampFingers, fingersOf } from '../clawUpgrade.js?v=23'
import { getLang } from '../ui/i18n.js?v=23'
import { itemsFor, toggleWear } from '../avatar/charpageLogic.js?v=23'
import * as F from '../avatar/makeFlow.js?v=23'
import { openCharPurchase } from './charBuy.js?v=23'
import { popupShell } from '../ui/popup.js?v=23'

const SLOT_EMOJI = { hat: '🧢', top: '👕', bottom: '👖', shoes: '👟', acc: '🎒' }
const HERO = 300 // 큰 그림 가로 px
const THUMB = 96

export function charPageScreen(ctx) {
  return (params) => {
    const head = pageHead(ctx, t('cpTitle'), { tone: 'pink' })
    let tab = params && [0, 1, 2].includes(params.tab) ? params.tab : 0 // 0 아이템 · 1 외형 · 2 집게
    let slot = params && SLOTS.includes(params.slot) ? params.slot : 'top'
    let dead = false
    let snapP = null
    const thumbs = new Map()
    const getSnap = () => (snapP ||= import('../visual/avatarSnap.js?v=23').then(({ sharedSnap }) => sharedSnap(() => ctx.avatarView())))

    // 캐릭터 미생성 시 또는 스냅샷 로딩 시 대체용 고화질 파스텔 실루엣 & 선물상자 아이콘
    const HERO_PLACEHOLDER_SVG = `<svg viewBox="0 0 120 150" aria-hidden="true"><defs><linearGradient id="cpPhGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFEBF3"/><stop offset="50%" stop-color="#E8E0FA"/><stop offset="100%" stop-color="#DCE9FE"/></linearGradient></defs><ellipse cx="60" cy="142" rx="36" ry="6" fill="rgba(43,30,74,0.12)"/><circle cx="60" cy="65" r="46" fill="rgba(255,255,255,0.7)"/><path d="M42 66 C40 66 32 74 32 88 C32 104 42 118 60 118 C78 118 88 104 88 88 C88 74 80 66 78 66 C72 70 66 72 60 72 C54 72 48 70 42 66 Z" fill="url(#cpPhGrad)" stroke="#4A3B69" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="42" r="24" fill="url(#cpPhGrad)" stroke="#4A3B69" stroke-width="2.5"/><circle cx="51" cy="42" r="2.8" fill="#4A3B69"/><circle cx="69" cy="42" r="2.8" fill="#4A3B69"/><circle cx="50" cy="40.8" r="1" fill="#FFF"/><circle cx="68" cy="40.8" r="1" fill="#FFF"/><ellipse cx="44" cy="48" rx="4.5" ry="2.5" fill="#FFB6C1" opacity="0.8"/><ellipse cx="76" cy="48" rx="4.5" ry="2.5" fill="#FFB6C1" opacity="0.8"/><path d="M57 48 Q60 51 63 48" fill="none" stroke="#4A3B69" stroke-width="2" stroke-linecap="round"/><path d="M60 84 C58 81 53 81 53 85 C53 90 60 95 60 95 C60 95 67 90 67 85 C67 81 62 81 60 84 Z" fill="#FF7B94" stroke="#4A3B69" stroke-width="1.5"/><path d="M24 32 Q26 38 32 40 Q26 42 24 48 Q22 42 16 40 Q22 38 24 32 Z" fill="#FFD700"/><path d="M96 54 Q97 58 102 59 Q97 60 96 64 Q95 60 90 59 Q95 58 96 54 Z" fill="#FF85A2"/><circle cx="92" cy="28" r="3" fill="#A8E6CF"/><circle cx="28" cy="100" r="2.5" fill="#FFD3B6"/></svg>`
    const MAKE_GIFT_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="16" width="32" height="26" rx="4" fill="#FFE885" stroke="#2B1E4A" stroke-width="2.5"/><rect x="6" y="10" width="36" height="8" rx="3" fill="#FFD043" stroke="#2B1E4A" stroke-width="2.5"/><rect x="21" y="10" width="6" height="32" fill="#FF6584"/><path d="M24 10 C21 4 13 4 16 10 C18 10 22 10 24 10 Z" fill="#FF6584" stroke="#2B1E4A" stroke-width="2"/><path d="M24 10 C27 4 35 4 32 10 C30 10 26 10 24 10 Z" fill="#FF6584" stroke="#2B1E4A" stroke-width="2"/><circle cx="39" cy="8" r="2" fill="#FF85A2"/><circle cx="9" cy="22" r="1.5" fill="#FFD043"/></svg>`

    // ---------- 큰 그림 ----------
    const heroImg = h('img', { class: 'cp-heroimg', alt: '', draggable: 'false', hidden: true })
    const heroFb = h('div', { class: 'cp-herofb', 'aria-hidden': 'true', html: HERO_PLACEHOLDER_SVG })
    const heroName = h('span', { class: 'cp-heroname' })
    const editNameBtn = h('button', { type: 'button', class: 'cp-rename-btn', 'aria-label': t('mkNameLabel'), onclick: () => openRename() }, '✏️')
    const hero = h('div', { class: 'cp-hero' }, h('div', { class: 'cp-herofig' }, heroImg, heroFb), h('div', { class: 'cp-heroname-row' }, heroName, editNameBtn))
    let heroKey = ''
    let heroTok = 0
    function paintHero() {
      const s = store.get()
      const a = s.avatar
      const made = !!(a && a.made)
      heroName.textContent = made ? displayName(s, getLang()) : ''
      heroName.hidden = !made
      editNameBtn.hidden = !made
      if (!made) { heroImg.hidden = true; heroFb.hidden = false; heroKey = ''; return }
      const key = lookKey(a)
      if (key === heroKey && !heroImg.hidden) return
      heroKey = key
      const tok = ++heroTok
      const snapshot = JSON.parse(JSON.stringify(a))
      getSnap().then((sn) => {
        if (dead || tok !== heroTok) return
        if (!sn.supported()) { heroImg.hidden = true; heroFb.hidden = false; return }
        sn.request(snapshot, 'front', (url) => {
          if (dead || tok !== heroTok) return
          if (!url) { if (!heroImg.src) { heroImg.hidden = true; heroFb.hidden = false } return }
          heroImg.src = url
          heroImg.hidden = false
          heroFb.hidden = true
        }, HERO)
      }).catch(() => { heroImg.hidden = true; heroFb.hidden = false })
    }

    // ---------- 뼈대 ----------
    const tabsEl = h('div', { class: 'pg-tabs cp-tabs', role: 'tablist' })
    const body = h('div', { class: 'cp-body' })
    const root = h('div', { class: 'pg cp' }, head.el, hero, tabsEl, body)
    const made = () => !!(store.get().avatar && store.get().avatar.made)

    // ---------- 닉네임 수정 ----------
    function openRename() {
      const s = store.get()
      let val = (s.avatar && s.avatar.name) || ''
      const def = NAME_DEFAULT[getLang() === 'en' ? 'en' : 'ko']
      const input = h('input', { class: 'mk-input', type: 'text', value: val, placeholder: def, maxlength: String(F.NAME_INPUT_MAX), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done' })
      const msg = h('p', { class: 'mk-msg', 'aria-live': 'polite' })
      const count = h('span', { class: 'mk-count num' })
      const saveBtn = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => commit() }, t('ok'))
      const update = () => {
        const st = F.nameStatus(val)
        msg.className = `mk-msg ${st.msg}`
        msg.textContent = st.msg === 'ok' || st.msg === 'empty' ? '' : st.msg === 'chars' ? t('mkNameChars') : st.msg === 'long' ? t('mkNameLong') : t('mkNameBad')
        count.textContent = `${st.count}/${st.max}`
        count.classList.toggle('over', !st.ok)
        input.classList.toggle('bad', !st.ok)
        saveBtn.disabled = !st.ok
      }
      input.addEventListener('input', () => { val = input.value; update() })
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !saveBtn.disabled) { e.preventDefault(); commit() } })
      function close() { ui.el.remove() }
      function commit() {
        const st = F.nameStatus(val)
        if (!st.ok) return
        look({ name: st.name })
        close()
      }
      const ui = popupShell({ title: t('mkNameLabel'), tone: 'pink', onBackdrop: close, cls: 'cp-rename-sheet' }, h('div', { class: 'mk-namebox' }, input, count), msg, h('div', { class: 'cp-rename-foot' }, saveBtn))
      ui.el.style.cssText = 'position:fixed;inset:0;z-index:50'
      document.body.append(ui.el)
      requestAnimationFrame(() => { input.focus(); input.select() })
      update()
    }

    function renderTabs() {
      tabsEl.replaceChildren(
        ...['cpTabItems', 'cpTabLook', 'cpTabClaw'].map((k, i) =>
          h('button', { type: 'button', role: 'tab', class: `pg-tab${tab === i ? ' on' : ''}`, 'aria-selected': tab === i ? 'true' : 'false', onclick: () => { if (tab !== i) { tab = i; render() } } }, t(k)),
        ),
      )
    }

    // ---------- 만들기 전 안내 ----------
    const makeBox = () => h('div', { class: 'cp-make' }, h('div', { class: 'cp-make-ico', 'aria-hidden': 'true', html: MAKE_GIFT_SVG }), h('b', {}, t('scMakeFirst')), h('button', { type: 'button', class: 'btn btn-primary cp-make-btn', onclick: () => { if (ctx.nav.top()?.name !== 'avatarmake') ctx.nav.push('avatarmake') } }, t('scMakeGo')))

    // ---------- 아이템 탭 ----------
    function thumbFor(a, item, img, fb) {
      const equip = { hat: '', top: STARTER_SET.top, bottom: STARTER_SET.bottom, shoes: STARTER_SET.shoes, acc: '' }
      equip[item.slot] = item.id
      const st = { body: a.body, skin: a.skin, hair: a.hair, hairColor: a.hairColor, equip }
      const key = lookKey(st) + '#' + item.id
      const hit = thumbs.get(key)
      if (hit) { img.src = hit; img.hidden = false; fb.hidden = true; return }
      const where = item.attach === 'face' ? 'face' : item.attach === 'back' ? 'back' : 'front'
      getSnap().then((sn) => {
        if (dead || !sn.supported()) return
        sn.request(st, `item:${item.slot}:${where}`, (src) => {
          if (!src) return
          if (thumbs.size > 120) thumbs.delete(thumbs.keys().next().value)
          thumbs.set(key, src)
          img.src = src; img.hidden = false; fb.hidden = true
        }, THUMB)
      }).catch(() => {})
    }
    function toggle(item) {
      let worn = false
      store.update((s) => { worn = !!toggleWear(s, item.id).worn })
      ctx.toast(worn ? t('scWornToast', { name: pick(item.name) }) : t('cpTookOff', { name: pick(item.name) }))
      paintHero()
      renderItems()
    }
    function itemCard(a, it) {
      const on = a.equip[it.slot] === it.id
      const img = h('img', { class: 'cp-img', alt: '', hidden: true, draggable: 'false' })
      const fb = h('span', { class: 'cp-emoji', 'aria-hidden': 'true' }, SLOT_EMOJI[it.slot])
      thumbFor(a, it, img, fb)
      const nm = pick(it.name)
      return h(
        'button',
        { type: 'button', class: `cp-card g-${it.grade}${on ? ' on' : ''}`, 'aria-pressed': on ? 'true' : 'false', 'aria-label': `${nm}, ${on ? t('scWorn') : t('cpTapWear')}`, onclick: () => toggle(it) },
        h('span', { class: 'cp-grade' }, pick(GRADE_NAME[it.grade])),
        on ? h('span', { class: 'cp-check', 'aria-hidden': 'true' }, '✓') : null,
        h('span', { class: 'cp-thumb' }, img, fb),
        h('b', { class: 'cp-name' }, nm),
        h('small', { class: 'cp-state' }, on ? t('scWorn') : t('cpTapWear')),
      )
    }
    const goShopChar = () => ctx.nav.push('shop', { tab: 1, sub: 1 })
    function renderItems() {
      const s = store.get()
      const a = s.avatar
      const mine = itemsFor(s, slot)
      const chips = h('div', { class: 'cp-chips', role: 'tablist' }, SLOTS.map((k) => h('button', { type: 'button', role: 'tab', class: `cp-chip${slot === k ? ' on' : ''}`, 'aria-selected': slot === k ? 'true' : 'false', onclick: () => { slot = k; renderItems() } }, h('span', { class: 'cp-chip-ico', 'aria-hidden': 'true' }, SLOT_EMOJI[k]), h('span', {}, t('scTab' + k)))))
      let content
      if (!mine.length) {
        content = h('div', { class: 'cp-empty' }, h('span', { class: 'cp-empty-ico', 'aria-hidden': 'true' }, SLOT_EMOJI[slot]), h('b', {}, t('cpEmpty')), h('small', {}, t('cpEmptySub')), h('button', { type: 'button', class: 'btn btn-primary cp-empty-btn', onclick: goShopChar }, t('cpGoShop')))
      } else {
        const more = h('button', { type: 'button', class: 'cp-card cp-more', onclick: goShopChar }, h('span', { class: 'cp-more-ico', 'aria-hidden': 'true' }, icon('shop')), h('b', { class: 'cp-name' }, t('cpMore')))
        content = h('div', { class: 'cp-grid' }, ...mine.map((it) => itemCard(a, it)), more)
      }
      const keep = body.querySelector('.cp-scroll')?.scrollTop || 0
      body.replaceChildren(chips, h('div', { class: 'cp-scroll' }, content))
      body.querySelector('.cp-scroll').scrollTop = keep
    }

    // ---------- 외형 탭 ----------
    function look(patch) {
      store.update((s) => { changeLook(s, patch) })
      paintHero()
      renderLook()
    }
    function renderLook() {
      const a = store.get().avatar
      const sw = (list, cur, label, onPick) => h('div', { class: 'cp-sw', role: 'group', 'aria-label': label }, list.map((c, i) => h('button', { type: 'button', class: `cp-dot${cur === i ? ' on' : ''}`, style: `--c:${c.color}`, 'aria-label': c.label, 'aria-pressed': cur === i ? 'true' : 'false', onclick: () => onPick(i) }, h('i', { class: 'cp-tick' }))))
      const styles = HAIR_IDS[a.body] || HAIR_IDS.m
      const hood = BOOMHILL_CHARS.some((c) => c.id === a.look)
      // 붐힐마을 캐릭터 고르기 (다오·배찌 무료 / 나머지는 코인으로 잠금 해제)
      const preset = h('div', { class: 'cp-bhrow' }, BOOMHILL_CHARS.map((c) => {
        const hc = (HAIR_COLORS.find((x) => x.id === c.hood) || HAIR_COLORS[0]).color
        const locked = c.price > 0 && !(a.chars || []).includes(c.id)
        return h('button', { type: 'button', class: `cp-bhchip${a.look === c.id ? ' on' : ''}${locked ? ' locked' : ''}`, 'aria-pressed': a.look === c.id ? 'true' : 'false', style: `--hood:${hc}`, onclick: () => (locked ? openCharPurchase(ctx, c.id, { onDone: (id) => { look({ look: id, hairColor: c.hood, bodyColor: c.suit, skin: c.skin }) } }) : look({ look: c.id, hairColor: c.hood, bodyColor: c.suit, skin: c.skin })) },
          h('i', { class: 'cp-bhdot' }),
          h('span', {}, pick(c.name)),
          locked ? h('em', { class: 'cp-bhlock' }, icon('lock'), h('span', { class: 'num' }, c.price.toLocaleString('en-US'))) : null)
      }),
        h('button', { type: 'button', class: `cp-bhchip${!a.look ? ' on' : ''}`, 'aria-pressed': !a.look ? 'true' : 'false', style: '--hood:#EFE6FF', onclick: () => look({ look: '' }) },
          h('i', { class: 'cp-bhdot' }),
          h('span', {}, t('mkCharCustom'))),
      )
      body.replaceChildren(
        h(
          'div',
          { class: 'cp-scroll cp-look' },
          h('div', { class: 'cp-lab' }, t('mkCharPick')),
          preset,
          hood
            ? h('div', {},
                h('div', { class: 'cp-lab' }, t('mkHoodColor')),
                sw(HAIR_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), HAIR_COLORS.findIndex((c) => c.id === a.hairColor), t('mkHoodColor'), (i) => look({ hairColor: HAIR_COLORS[i].id })),
                h('div', { class: 'cp-lab' }, t('mkBodyColor')),
                sw(BODY_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), BODY_COLORS.findIndex((c) => c.id === a.bodyColor), t('mkBodyColor'), (i) => look({ bodyColor: BODY_COLORS[i].id })),
              )
            : h('div', {},
                h('div', { class: 'cp-lab' }, t('mkHairStyle')),
                h('div', { class: 'cp-hair' }, styles.map((id, i) => h('button', { type: 'button', class: `cp-chip cp-hairchip${a.hair === i ? ' on' : ''}`, 'aria-pressed': a.hair === i ? 'true' : 'false', onclick: () => look({ hair: i }) }, pick(HAIR_NAMES[id])))),
                h('div', { class: 'cp-lab' }, t('mkHairColor')),
                sw(HAIR_COLORS.map((c) => ({ color: c.color, label: pick(c.name) })), HAIR_COLORS.findIndex((c) => c.id === a.hairColor), t('mkHairColor'), (i) => look({ hairColor: HAIR_COLORS[i].id })),
              ),
          h('div', { class: 'cp-lab' }, t('mkSkin')),
          sw(SKIN_COLORS.map((color, i) => ({ color, label: t('mkSkinN', { n: i + 1 }) })), a.skin, t('mkSkin'), (i) => look({ skin: i })),
          h('p', { class: 'cp-note' }, t('cpLookSaved')),
        ),
      )
    }

    // ---------- 집게 탭 ----------
    const effectText = (info) => (info.pct > 0 ? t('clawEffect', { p: info.pct }) : t('clawEffectNone'))
    function chooseClaw(tier) {
      store.update((s) => { setUse(s, tier) })
      ctx.toast(t('cpClawChosen', { name: pick(CLAW_TIERS[tier].name) }))
      renderClaw()
    }
    function renderClaw() {
      const s = store.get()
      const own = tierOf(s)
      const using = useTier(s)
      let firstLocked = true
      const cards = CLAW_TIERS.map((info, lv) => {
        const have = lv <= own
        const inUse = have && lv === using
        let action
        if (inUse) action = h('span', { class: 'cp-claw-inuse' }, '✓ ', t('cpClawInUse'))
        else if (have) action = h('button', { type: 'button', class: 'btn btn-sub cp-claw-btn', onclick: () => chooseClaw(lv) }, t('cpClawUse'))
        else if (firstLocked) { firstLocked = false; action = h('button', { type: 'button', class: 'btn btn-sub cp-claw-btn', onclick: () => ctx.nav.push('shop', { tab: 1, sub: 0 }) }, t('cpClawUpgrade')) }
        else action = h('span', { class: 'cp-claw-lock' }, icon('lock'), t('cpClawLocked'))
        return h(
          'div',
          { class: `cp-claw${inUse ? ' on' : ''}${have ? '' : ' locked'}`, style: `--c:${info.color}` },
          h('span', { class: 'cp-claw-art' }, clawArt(lv, 48, fingersOf(s))),
          h('div', { class: 'cp-claw-text' }, h('b', {}, pick(info.name)), h('small', {}, info.key === 'legend' ? t('cpLegendDesc') : effectText(info))),
          action,
        )
      })
      let fingers = null
      if (canChooseFingers(s)) {
        const cur = clampFingers(s.clawFingers)
        const seg = (n, key) => h('button', { type: 'button', class: `cp-seg${cur === n ? ' on' : ''}`, 'aria-pressed': cur === n ? 'true' : 'false', onclick: () => { store.update((x) => (x.clawFingers = n)); renderClaw() } }, t(key))
        fingers = h('div', { class: 'cp-fingers' }, h('b', {}, t('cpFingers')), seg(3, 'cpFingers3'), seg(4, 'cpFingers4'))
      }
      body.replaceChildren(h('div', { class: 'cp-scroll cp-clawlist' }, fingers, ...cards))
    }

    // ---------- 전체 ----------
    function render() {
      renderTabs()
      paintHero()
      body.classList.toggle('cp-nomade', tab !== 2 && !made())
      if (tab === 2) return renderClaw()
      if (!made()) return body.replaceChildren(makeBox())
      if (tab === 0) renderItems()
      else renderLook()
    }

    return {
      el: root,
      show() {
        head.cbar.update()
        render() // 상점 등에서 돌아올 때 새로 산 아이템·집게 단계를 반영
      },
      relabel() {
        head.titleEl.textContent = t('cpTitle')
        render()
      },
      destroy() {
        dead = true
        head.cbar.destroy()
      },
    }
  }
}
