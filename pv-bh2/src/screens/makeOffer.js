// makeOffer.js
import { h } from '../ui/dom.js';
import { t } from '../ui/i18n.js';
import * as store from '../storage.js';
import { popupShell } from '../ui/popup.js';
import { ensure } from '../avatar/avatar.js';
import { gameDay } from '../clock.js';
import { noteOfferShown } from '../avatar/makeFlow.js';

export const offerToday = () => gameDay() || new Date().toLocaleDateString('sv-SE');

export function makeOfferPopup(ctx) {
  return () => {
    const day = offerToday();
    store.update((s) => { ensure(s).offerDay = day; });
    noteOfferShown();
    const later = () => ctx.nav.back();
    const make = () => ctx.nav.replaceTop('avatarmake');
    const ui = popupShell(
      { title: t('mkWelcome'), tone: 'mint', onBackdrop: later, cls: 'small-sheet mk-offer' },
      h('div', { class: 'mk-offer-fig', text: 'Boomhill' }),
      h('div', { class: 'mk-offer-btns' },
        h('button', { type: 'button', class: 'btn btn-sub mk-offer-btn', onclick: later }, t('mkOfferLater')),
        h('button', { type: 'button', class: 'btn btn-primary mk-offer-btn', onclick: make }, t('mkOfferMake'))
      )
    );
    return { el: ui.el };
  };
}
