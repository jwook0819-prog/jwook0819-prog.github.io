// 상점 입장 시 프리미엄 패스 소개 팝업. 버튼 3개: 구매하기(상점의 기존 구매 확인·결제 흐름으로 이어짐) · 오늘 다시 보지 않기 · 닫기
// 닫기·오늘 다시 보지 않기는 같은 크기(높이 54px)의 눈에 띄는 버튼이다. 뒤로 가기·바깥 눌러 닫기도 [닫기]와 같다.
import { h, icon } from '../ui/dom.js?v=10'
import { t } from '../ui/i18n.js?v=10'
import { popupShell } from '../ui/popup.js?v=10'
import { hidePassPromoToday } from '../passPromo.js?v=10'

// params = { upgrade: 광고 제거 보유자용(출석 플러스 업그레이드), priceText, onBuy }
export function passPromoPopup(ctx) {
  return ({ upgrade, priceText, onBuy }) => {
    const close = () => ctx.nav.back()
    const ui = popupShell(
      { title: t(upgrade ? 'ppPlusTitle' : 'ppTitle'), tone: 'gold', onBackdrop: close, cls: 'small-sheet pass-promo' },
      h('div', { class: 'pp-crown' }, icon('crown')),
      h(
        'ul',
        { class: 'pp-perks' },
        upgrade ? null : h('li', {}, t('ppPerkAds')),
        h('li', {}, t('ppPerkAttend')),
      ),
      h('p', { class: 'pp-price' }, h('b', {}, priceText), h('small', {}, t('shopVat'))),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary pp-btn pp-buy',
          onclick: () => {
            ctx.nav.back()
            setTimeout(() => onBuy && onBuy(), 30)
          },
        },
        t('ppBuy'),
      ),
      h(
        'div',
        { class: 'pp-btns pp-btns-sub' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-sub pp-btn pp-skip',
            onclick: () => {
              hidePassPromoToday()
              ctx.nav.back()
            },
          },
          t('ppHideToday'),
        ),
        h('button', { type: 'button', class: 'btn btn-sub pp-btn pp-close', onclick: close }, t('close')),
      ),
    )
    return { el: ui.el }
  }
}
