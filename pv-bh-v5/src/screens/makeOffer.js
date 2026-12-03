// 캐릭터를 아직 안 만든 기존 이용자에게 앱을 켠 뒤 첫 홈에서 띄우는 '캐릭터 만들기' 팝업: 캐릭터 실루엣 + [만들기] [나중에].
// [나중에]·뒤로 가기·바깥 눌러 닫기를 해도 하루 한 번(게임 날짜 기준) 다음 접속에서 다시 띄운다. 만들면 더 이상 안 뜬다.
// 보여 주는 순간 오늘 날짜(offerDay)를 저장하므로 같은 날 다시 접속해도 안 뜬다.

import { h } from '../ui/dom.js?v=33'
import { t } from '../ui/i18n.js?v=33'
import * as store from '../storage.js?v=33'
import { popupShell } from '../ui/popup.js?v=33'
import { ensure } from '../avatar/avatar.js?v=33'
import { gameDay } from '../clock.js?v=33'
import { noteOfferShown } from '../avatar/makeFlow.js?v=33'

// 오늘 날짜: 게임 날짜, 시계 확인 보류 중(null)이면 기기 현지 날짜(보상이 없는 안내라 보류와 무관하게 판정)
export const offerToday = () => gameDay() || new Date().toLocaleDateString('sv-SE')

const SIL = `<svg viewBox="0 0 64 80" aria-hidden="true"><ellipse cx="32" cy="76" rx="16" ry="3.4" fill="rgba(43,30,74,.18)"/><rect x="12" y="32" width="40" height="36" rx="5" fill="#FFE885" stroke="#2B1E4A" stroke-width="2.5"/><rect x="10" y="24" width="44" height="10" rx="3.5" fill="#FFD043" stroke="#2B1E4A" stroke-width="2.5"/><rect x="29" y="24" width="6" height="44" fill="#FF6584"/><path d="M32 24 C28 16 18 16 22 24 Z" fill="#FF6584" stroke="#2B1E4A" stroke-width="2"/><path d="M32 24 C36 16 46 16 42 24 Z" fill="#FF6584" stroke="#2B1E4A" stroke-width="2"/><circle cx="50" cy="20" r="2.5" fill="#FF85A2"/><circle cx="14" cy="40" r="2" fill="#FFD043"/></svg>`

export function makeOfferPopup(ctx) {
  return () => {
    const day = offerToday()
    store.update((s) => { ensure(s).offerDay = day }) // 보여 주는 순간 기록: 앱이 꺼져도 오늘은 다시 안 뜬다
    noteOfferShown()
    const later = () => ctx.nav.back()
    const make = () => ctx.nav.replaceTop('avatarmake')
    const ui = popupShell(
      { title: t('mkWelcome'), tone: 'mint', onBackdrop: later, cls: 'small-sheet mk-offer' },
      h('div', { class: 'mk-offer-fig', html: SIL }),
      h('div', { class: 'mk-offer-btns' },
        h('button', { type: 'button', class: 'btn btn-sub mk-offer-btn', onclick: later }, t('mkOfferLater')),
        h('button', { type: 'button', class: 'btn btn-primary mk-offer-btn', onclick: make }, t('mkOfferMake')),
      ),
    )
    return { el: ui.el }
  }
}
