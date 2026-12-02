// 우편함 팝업 (nav 'mailbox'): 우편 목록 → 누르면 읽기(상세) → 그 안에서 [선물 받기] → [바로 입기].
// 받았는지는 '아이템을 가졌는가'로 판단(mailbox.js). 읽었는지는 기기에만 적는다. 코인·결제는 쓰지 않는다.
import { h } from '../ui/dom.js?v=18'
import { getLang } from '../ui/i18n.js?v=18'
import { popupShell } from '../ui/popup.js?v=18'
import * as store from '../storage.js?v=18'
import { xmasAlways } from '../xmasOn.js?v=18'
import { listMails, claimMail, readIds, markRead } from '../mailbox.js?v=18'
import { itemOf } from '../avatar/avatarData.js?v=18'

const L = {
  ko: { title: '우편함', empty: '지금은 도착한 우편이 없어요', from: '보낸 사람', claim: '선물 받기', guide: '선물은 옷장에 들어 있어요. 옷장에서 직접 입혀 보세요! 👕', openWardrobe: '옷장 열기', close: '닫기', back: '← 목록', got: '받았어요 🎁', unread: '새 편지', received: '받음', notRead: '선물 있음' },
  en: { title: 'Mailbox', empty: 'No mail right now', from: 'From', claim: 'Claim gift', guide: 'Your gift is in the wardrobe. Open it and dress up! 👕', openWardrobe: 'Open wardrobe', close: 'Close', back: '← List', got: 'Received 🎁', unread: 'New', received: 'Received', notRead: 'Gift inside' },
}
const T = (k) => (L[getLang()] || L.en)[k]
const pick = (o) => (o && (o[getLang()] || o.en || o.ko)) || ''
export function mailboxPopup(ctx) {
  return () => {
    const body = h('div', { class: 'mb-list' })
    const closeBtn = h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, T('close'))
    const ui = popupShell({ title: T('title'), tone: 'pink', onBackdrop: () => ctx.nav.back(), cls: 'mb-sheet' }, body, closeBtn)
    ui.sheet.append(h('button', { type: 'button', class: 'mb-x', 'aria-label': T('close'), onclick: () => ctx.nav.back() }, '✕'))
    const opts = () => ({ alwaysOpen: xmasAlways() })

    function renderList() {
      const mails = listMails(store.get(), opts())
      if (!mails.length) { body.replaceChildren(h('p', { class: 'mb-empty' }, T('empty'))); return }
      const rd = readIds()
      body.replaceChildren(...mails.map((m) => {
        const claimed = m.state === 'claimed'
        const unread = !rd.has(m.id)
        return h('button', { type: 'button', class: `mb-row${claimed ? ' claimed' : ''}${unread ? ' unread' : ''}`, onclick: () => renderDetail(m.id) },
          h('span', { class: 'mb-ico', 'aria-hidden': 'true' }, claimed ? '📭' : unread ? '✉️' : '📩'),
          h('span', { class: 'mb-main' },
            h('b', { class: 'mb-title' }, pick(m.title)),
            h('span', { class: 'mb-from' }, pick(m.from))),
          h('span', { class: `mb-tag${claimed ? ' ok' : ''}` }, claimed ? T('received') : unread ? T('unread') : T('notRead')))
      }))
    }

    function renderDetail(id) {
      markRead(id)
      const m = listMails(store.get(), opts()).find((x) => x.id === id)
      if (!m) { renderList(); return }
      const claimed = m.state === 'claimed'
      // 받기 → 받은 뒤에는 옷장으로 안내(옷장에서 직접 입는다)
      const act = !claimed
        ? h('button', { type: 'button', class: 'btn btn-primary mb-btn', onclick: () => {
          let res = null
          store.update((s) => { res = claimMail(s, id, opts()) })
          if (res && res.ok) ctx.toast(T('got'))
          renderDetail(id)
        } }, T('claim'))
        : h('div', { class: 'mb-guide' },
          h('p', { class: 'mb-guide-t' }, T('guide')),
          h('button', { type: 'button', class: 'btn mb-btn mb-wear', onclick: () => ctx.nav.replaceTop('charpage', { tab: 0 }) }, T('openWardrobe')))
      body.replaceChildren(
        h('button', { type: 'button', class: 'mb-back', onclick: renderList }, T('back')),
        h('div', { class: 'mb-letter' },
          h('b', { class: 'mb-title' }, pick(m.title)),
          h('div', { class: 'mb-from' }, `${T('from')}: ${pick(m.from)}`),
          h('p', { class: 'mb-body' }, pick(m.body)),
          h('div', { class: 'mb-gifts' }, ...m.gifts.map((g) => h('span', { class: 'mb-gift' }, `🎅 ${pick((itemOf(g) || {}).name)}`))),
          act))
    }

    renderList()
    return { el: ui.el, destroy() {} }
  }
}
