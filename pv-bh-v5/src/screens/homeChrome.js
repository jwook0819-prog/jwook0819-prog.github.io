// 홈 화면의 버튼 세트를 그대로 만든다 (마을이 홈을 대신할 때 같은 버튼·같은 자리로 보이게).
// home.js 와 같은 클래스(home-top/home-coin/home-plus/home-cal/home-set-btn/side-col/side-widget-btn/btn-start)를 써서
// app.css 의 디자인과 배치를 그대로 받는다. 홈 쪽 버튼 모양을 바꾸면 여기서 클래스만 맞으면 같이 바뀐다.
//  위: 코인 칩 + [+] / 출석 달력 + 설정   ·   아래: [게임 시작]
//  오른쪽 세로 = 필수 메뉴(어느 장소에서나 같은 자리): 공유 · 퀘스트 · 도감 · 상점 (위에서부터)
//  왼쪽 세로 = 장소별 메뉴: 마을·집·컬렉션 룸으로 갈 때마다 그 장소에 맞는 버튼으로 바뀐다 (setLeft)
import { h, icon } from '../ui/dom.js?v=34'
import { t } from '../ui/i18n.js?v=34'
import { createCurrencyBar } from '../ui/currency.js?v=34'
import { hasClaimable } from '../quests.js?v=34'
import { hasNew, hasTierClaim, canClaimSet } from '../collection.js?v=34'
import { COUNTRIES } from '../world.js?v=34'
import { canClaimAttendance, attendanceView } from '../attendance.js?v=34'
import { hasNews } from '../mailbox.js?v=34'
import { xmasAlways } from '../xmasOn.js?v=34'
import * as store from '../storage.js?v=34'
import { coinAdsLeft } from '../ads.js?v=34'
import { hasCharacter, canRewardToday, SHARE_REWARD } from '../share.js?v=34'

export const MENU_ICONS = {
  plane: '<svg viewBox="0 0 32 32"><path d="M3.5 16.5l10.5-1.5 7-9.5a2 2 0 0 1 3.2 2L21 14.5l5.5.5a2 2 0 0 1 0 4L21 19.5l3.2 7a2 2 0 0 1-3.2 2L14 19l-10.5-1.5z" fill="#8fe3ff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9" cy="16.5" r="1.2" fill="#2B1E4A"/></svg>',
  arcade: '<svg viewBox="0 0 32 32"><rect x="5" y="3.5" width="22" height="25" rx="4" fill="#ff8fb4" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="9" y="7.5" width="14" height="10" rx="2" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="16" cy="12.5" r="2.4" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 22.5h5M20 22.5h2" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/></svg>',
  collection: '<svg viewBox="0 0 32 32"><path d="M9 5h14v8a7 7 0 0 1-14 0z" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 8H4.5c0 5 2 7 5 7.5M23 8h4.5c0 5-2 7-5 7.5" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 20v4.5M10.5 27.5h11" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  atelier: '<svg viewBox="0 0 32 32"><rect x="4.5" y="14" width="23" height="13" rx="3" fill="#8fd3ff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="8" y="8.5" width="7" height="5.5" rx="1.5" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="17" y="8.5" width="7" height="5.5" rx="1.5" fill="#ff8fb4" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 20.5h10" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  home: '<svg viewBox="0 0 32 32"><path d="M4.5 15.5L16 5l11.5 10.5" fill="#ff8fb4" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.5 14v13h17V14" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="13" y="19" width="6" height="8" rx="1.5" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  fountain: '<svg viewBox="0 0 32 32"><path d="M16 4.5c-2.8 3.4-4 5.4-4 7.2a4 4 0 0 0 8 0c0-1.8-1.2-3.8-4-7.2z" fill="#9ad9ff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 15.5v7" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M5.5 22.5h21l-2.2 5H7.7z" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M9.5 17.5c-1.5 1-2.5 2.5-2.5 5M22.5 17.5c1.5 1 2.5 2.5 2.5 5" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  wardrobe: '<svg viewBox="0 0 32 32"><path d="M11 4.5l-7.5 5 3 5 3-1.5V27.5h13V13l3 1.5 3-5-7.5-5c-.6 2.2-2.4 3.4-5 3.4S11.6 6.7 11 4.5z" fill="#c9a6ff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  clawbox: '<svg viewBox="0 0 32 32"><rect x="4.5" y="12" width="23" height="15.5" rx="3" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M4.5 17.5h23" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="13" y="16" width="6" height="4.5" rx="1.5" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 12V8.5a4 4 0 0 1 8 0V12" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  pin: '<svg viewBox="0 0 32 32"><path d="M16 28.5s-9-8.2-9-15.2a9 9 0 0 1 18 0c0 7-9 15.2-9 15.2z" fill="#ff8fb4" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="16" cy="13.3" r="3.4" fill="#fff" stroke="#2B1E4A" stroke-width="2.4"/></svg>',
  exit: '<svg viewBox="0 0 32 32"><path d="M7 27.5V6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v21z" fill="#ffb86b" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="17" cy="17" r="1.4" fill="#2B1E4A"/><path d="M22 16h7m0 0l-3-3m3 3l-3 3" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  reward: '<svg viewBox="0 0 32 32"><rect x="5" y="14" width="22" height="13.5" rx="2.5" fill="#ff8fb4" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="3.5" y="9.5" width="25" height="5.5" rx="2" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 9.5v18" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 9.5c-1-4-6-5-6-2s4 2 6 2c2 0 6 1 6-2s-5-2-6 2z" fill="#fff" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
}
const SHARE_SVG = '<svg viewBox="0 0 32 32"><circle cx="24" cy="7" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><circle cx="8" cy="16" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><circle cx="24" cy="25" r="4.2" fill="#fff" stroke="#2B1E4A" stroke-width="2.2"/><path d="M11.7 14.2l8.6-5M11.7 17.8l8.6 5" stroke="#2B1E4A" stroke-width="2.4" stroke-linecap="round"/></svg>'
const MAIL_SVG = '<svg viewBox="0 0 32 32"><rect x="3.5" y="7" width="25" height="18" rx="3.5" fill="#fff" stroke="#2B1E4A" stroke-width="2.4"/><path d="M4.5 9.5 16 18.5 27.5 9.5" fill="none" stroke="#2B1E4A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="25" cy="8" r="4.6" fill="#E63946" stroke="#2B1E4A" stroke-width="2"/></svg>'
const CAL_SVG = '<svg viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="21" rx="4" fill="#fff" stroke="#2B1E4A" stroke-width="2.6"/><path d="M4 13h24V11a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4z" fill="#ff5d8f" stroke="#2B1E4A" stroke-width="2.6" stroke-linejoin="round"/><path d="M10 3.5v6M22 3.5v6" stroke="#2B1E4A" stroke-width="2.8" stroke-linecap="round"/><path d="M10.5 20.5l3.3 3.3 7-7" fill="none" stroke="#2fa327" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'

// opts.onStart: [게임 시작] 을 눌렀을 때 (기본: 스테이지 지도)
// opts.compact: 마을용 — 버튼 열은 홈과 같고(오른쪽 공유·퀘스트·도감·상점), 게임 시작만 작은 알약으로 줄인다
export function createHomeChrome(ctx, { onStart, compact = false } = {}) {
  const cbar = createCurrencyBar()
  const plus = h('button', { type: 'button', class: 'home-plus', 'aria-label': t('shop'), onclick: () => ctx.nav.push('shop') }, '+')
  const setBtn = h('button', { type: 'button', class: 'home-set-btn', 'aria-label': t('settings'), onclick: () => ctx.nav.push('settings') }, icon('gear'))
  const calBtn = h('button', { type: 'button', class: 'home-cal', 'aria-label': t('attTitle'), onclick: () => ctx.nav.push('attend') },
    h('span', { class: 'hc-ico', 'aria-hidden': 'true', html: CAL_SVG }),
    h('i', { class: 'red-dot', 'data-dot': 'cal' }),
    h('i', { class: 'cal-streak', 'data-cal': 'streak', hidden: true }))

  // 우편함: 이벤트 기간(테스트 빌드는 항상)에만 보이고, 받을 선물이 있으면 빨간 점. 열려 있는 우편이 없으면 버튼 자체를 숨긴다
  const mailBtn = h('button', { type: 'button', class: 'home-cal home-mail', 'aria-label': 'Mailbox', onclick: () => ctx.nav.push('mailbox') },
    h('span', { class: 'hc-ico', 'aria-hidden': 'true', html: MAIL_SVG }),
    h('i', { class: 'red-dot', 'data-dot': 'mail' }))
  const mailOpts = () => ({ alwaysOpen: xmasAlways() })
  const sideBtn = (name, ico, label, onclick, cls = '') => {
    let iconEl
    if (typeof ico === 'string' && ico.startsWith('<svg')) iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true', html: ico })
    else if (typeof ico === 'string') iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true' }, icon(ico))
    else iconEl = h('span', { class: 'sw-ico', 'aria-hidden': 'true' }, ico)
    return h('button', { type: 'button', class: `side-widget-btn ${cls}`.trim(), 'aria-label': label, onclick },
      iconEl,
      h('span', { class: 'sw-label' }, label),
      h('i', { class: 'red-dot', 'data-dot': name }),
      name === 'shop' && h('i', { class: 'free-tag', 'data-free': 'shop' }, t('freeTag')))
  }
  const questBtn = sideBtn('quest', 'quest', t('quest'), () => ctx.nav.push('quests'), 'quest-btn')
  const dexBtn = sideBtn('dex', 'book', t('dex'), () => ctx.nav.push('dex'), 'dex-btn')
  const shopBtn = sideBtn('shop', 'shop', t('shop'), () => ctx.nav.push('shop'), 'shop-btn')
  const shareBtn = sideBtn('share', SHARE_SVG, t('shareBtn'), () => {
    if (!hasCharacter()) { ctx.toast(t('shareNoChar')); return }
    if (ctx.nav.top()?.name !== 'sharecard') ctx.nav.push('sharecard')
  }, 'share-btn')
  shareBtn.append(h('i', { class: 'free-tag', 'data-free': 'share' }, `+${SHARE_REWARD}`))
  const start = h('button', { type: 'button', class: 'btn btn-primary btn-start', onclick: () => (onStart ? onStart() : ctx.nav.push('stagemap')) }, h('span', { class: 'bs-txt' }, t('start')))

  const top = h('div', { class: 'home-top' }, h('div', { class: 'home-coin' }, cbar.el, plus), h('div', { class: 'home-tr' }, mailBtn, calBtn, setBtn))
  const leftCol = h('div', { class: 'side-col side-left vl-left' })
  const hero = h('div', { class: 'home-hero vl-hero' }, leftCol, h('div', { class: 'side-col side-right' }, shareBtn, questBtn, dexBtn, shopBtn))
  const bottom = h('div', { class: 'home-bottom' }, start)
  // 홈은 위 막대와 중앙 사이에 네온 간판(약 111px)이 있다 — 같은 높이를 비워 세로 버튼 열이 홈과 같은 높이에 놓이게 한다
  const gap = h('div', { class: compact ? 'vl-hud-gap vl-hud-gap-s' : 'vl-hud-gap', 'aria-hidden': 'true' })
  const el = h('div', { class: 'vl-hud' }, top, gap, hero, bottom)

  // 장소별 왼쪽 메뉴: items = [{ key, ico, label, cls, onclick }]. 장소가 바뀔 때마다 통째로 바꾼다
  function setLeft(items) {
    leftCol.replaceChildren(...items.map((it) => {
      const btn = sideBtn(`ctx-${it.key}`, it.ico, it.label, it.onclick, it.cls || '')
      if (it.dot) btn.querySelector('.red-dot')?.classList.add('on') // 2026-11-22: 장소별 버튼의 알림은 이렇게 호출 쪽에서 직접 dot:true 로 켠다(새 조건 추가할 때마다 updateDots() 를 고칠 필요 없게)
      return btn
    }))
    leftCol.classList.toggle('empty', !items.length)
    leftCol.dataset.n = String(items.length)
  }
  function updateDots() {
    el.querySelectorAll('[data-dot=quest]').forEach((e) => e.classList.toggle('on', hasClaimable()))
    el.querySelectorAll('[data-free=shop]').forEach((e) => e.classList.toggle('on', canClaimAttendance() || coinAdsLeft() > 0))
    el.querySelectorAll('[data-free=share]').forEach((e) => e.classList.toggle('on', hasCharacter() && canRewardToday()))
    el.querySelectorAll('[data-dot=cal]').forEach((e) => e.classList.toggle('on', canClaimAttendance()))
    const mo = mailOpts()
    const news = hasNews(store.get(), mo) // 새 소식(안 받은 선물·안 읽은 편지)이 있을 때만 우편함 버튼이 뜬다
    mailBtn.hidden = false // 우편함 버튼은 늘 떠 있고, 빨간 점만 새 소식이 있을 때 뜬다
    el.querySelectorAll('[data-dot=mail]').forEach((e) => e.classList.toggle('on', news))
    const av = attendanceView()
    const streak = av.perfect ? av.count : 0
    const sEl = el.querySelector('[data-cal=streak]')
    if (sEl) { sEl.hidden = streak < 1; sEl.textContent = streak >= 1 ? `🔥${streak}` : '' }
    el.querySelectorAll('[data-dot=dex]').forEach((e) => e.classList.toggle('on', hasNew() || hasTierClaim() || COUNTRIES.some((c) => canClaimSet(c.id))))
  }
  const setLabel = (btn, label) => { btn.setAttribute('aria-label', label); const s = btn.querySelector('.sw-label'); if (s) s.textContent = label }
  function relabel() {
    setLabel(questBtn, t('quest')); setLabel(dexBtn, t('dex')); setLabel(shopBtn, t('shop')); setLabel(shareBtn, t('shareBtn'))
    calBtn.setAttribute('aria-label', t('attTitle')); setBtn.setAttribute('aria-label', t('settings')); plus.setAttribute('aria-label', t('shop'))
    const sTxt = start.querySelector('.bs-txt'); if (sTxt) sTxt.textContent = t('start')
    el.querySelectorAll('[data-free=shop]').forEach((e) => (e.textContent = t('freeTag')))
  }
  return { el, cbar, updateDots, relabel, setLeft, destroy() { cbar.destroy() } }
}
