// 원격 공지 팝업: 제목·본문은 textContent 로만 넣는다(HTML 주입 없음). 닫으면 onClose 로 본 공지를 기록한다
import { h } from '../ui/dom.js?v=39'
import { t } from '../ui/i18n.js?v=39'
import { popupShell } from '../ui/popup.js?v=39'

export function noticePopup(ctx) {
  return ({ title, body, onClose }) => {
    const ui = popupShell(
      { title: t('noticeRibbon'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'small-sheet' },
      h('p', { class: 'pp-body' }, title ? h('b', {}, title) : null, title && body ? '\n\n' : null, body || null),
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, t('ok')),
    )
    let done = false
    return {
      el: ui.el,
      destroy: () => {
        if (done) return
        done = true
        onClose && onClose()
      },
    }
  }
}
