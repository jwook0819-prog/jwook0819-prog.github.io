// 붐힐 캐릭터 잠금 해제 팝업 (만들기 화면 · 캐릭터 페이지 · 상점 캐릭터 탭이 함께 쓴다).
//  다오·배찌는 무료, 나머지는 코인으로 연다. 코인이 모자라면 모자란 만큼을 알려 주고 [닫기]만 둔다.
//  연 뒤에는 그 캐릭터 모습으로 바로 바뀌므로(buyChar apply) 부른 쪽은 onDone 으로 화면을 다시 그린다.
import { h, icon } from '../ui/dom.js?v=25'
import { t, pick } from '../ui/i18n.js?v=25'
import { popupShell } from '../ui/popup.js?v=25'
import * as store from '../storage.js?v=25'
import { charOf, HAIR_COLORS, BODY_COLORS } from '../avatar/avatarData.js?v=25'
import { planBuyChar, buyChar } from '../avatar/avatar.js?v=25'
import { SERVER_ON } from '../server/config.js?v=25'

const n = (v) => v.toLocaleString('en-US')

// 캐릭터 얼굴 미리보기 (후드 색 + 얼굴 + 귀) — 만들기 화면 카드와 같은 그림
export function charFaceSvg(id, size = 64) {
  const c = charOf(id)
  if (!c) return ''
  const hc = (HAIR_COLORS.find((x) => x.id === c.hood) || HAIR_COLORS[0]).color
  const sc = (BODY_COLORS.find((x) => x.id === c.suit) || BODY_COLORS[0]).color
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="32" cy="34" r="22" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <circle cx="12" cy="32" r="7" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <circle cx="52" cy="32" r="7" fill="${hc}" stroke="#2B1E4A" stroke-width="2.5"/>
    <ellipse cx="32" cy="37" rx="14" ry="13" fill="#FBE5D6"/>
    <circle cx="26" cy="35" r="2.6" fill="#2B1E4A"/><circle cx="38" cy="35" r="2.6" fill="#2B1E4A"/>
    <circle cx="25.2" cy="34.2" r="0.9" fill="#fff"/><circle cx="37.2" cy="34.2" r="0.9" fill="#fff"/>
    <path d="M28 42q4 3.6 8 0" fill="none" stroke="#4A1826" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="23" cy="40" rx="3" ry="2" fill="#FF9FAF" opacity=".75"/><ellipse cx="41" cy="40" rx="3" ry="2" fill="#FF9FAF" opacity=".75"/>
    <rect x="20" y="62" width="24" height="2" rx="1" fill="${sc}"/>
  </svg>`
}

// ctx: 화면 ctx (toast 사용) · id: 캐릭터 id · onDone: 연 뒤 화면 갱신
//  beforeMake: 만들기 화면에서 부를 때. 아직 캐릭터가 없어도(만들기 전) 코인으로 열 수 있고, 모습은 부른 쪽이 고른다
export function openCharPurchase(ctx, id, { onDone, beforeMake = false } = {}) {
  const c = charOf(id)
  if (!c) return
  const opts = { serverOn: SERVER_ON, allowBeforeMake: beforeMake, apply: !beforeMake }
  const face = h('div', { class: 'chb-face', html: charFaceSvg(id, 96) })
  const info = h('div', { class: 'chb-info' })
  const btns = h('div', { class: 'chb-btns' })
  const ui = popupShell({ title: t('chBuyTitle', { name: pick(c.name) }), tone: 'sky', onBackdrop: () => close(), cls: 'chb-pop' }, face, info, btns)
  ui.el.style.cssText = 'position:fixed;inset:0;z-index:50'
  document.body.append(ui.el)

  function close() {
    ui.el.remove()
  }
  function render() {
    const s = store.get()
    const p = planBuyChar(s, id, opts)
    info.replaceChildren(
      h('b', { class: 'chb-name' }, pick(c.name)),
      h('small', { class: 'chb-tag' }, pick(c.tag)),
      h('span', { class: 'chb-price' }, icon('coin', 'chb-coin'), h('span', { class: 'num' }, n(c.price))),
      h('small', { class: 'chb-have' }, t('chHaveCoins', { n: n(p.have) })),
    )
    if (p.ok) {
      info.append(h('small', { class: 'chb-note' }, t('chBuyNote')))
      btns.replaceChildren(
        h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: close }, t('close')),
        h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: doBuy }, t('chBuyBtn')),
      )
    } else if (p.reason === 'coins') {
      info.append(h('small', { class: 'chb-note short' }, t('chNeedCoinsLong', { n: n(p.need) })))
      btns.replaceChildren(h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: close }, t('close')))
    } else if (p.reason === 'owned') {
      info.append(h('small', { class: 'chb-note' }, t('chOwned')))
      btns.replaceChildren(h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: close }, t('close')))
    } else if (p.reason === 'notmade') {
      info.append(h('small', { class: 'chb-note short' }, t('chNeedMakeFirst')))
      btns.replaceChildren(h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: close }, t('close')))
    } else {
      info.append(h('small', { class: 'chb-note short' }, t('chBuyFail')))
      btns.replaceChildren(h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: close }, t('close')))
    }
  }
  function doBuy() {
    let r
    store.update((s) => {
      r = buyChar(s, id, opts)
    })
    if (!r || !r.ok) {
      render()
      if (r && r.reason === 'coins') ctx.toast?.(t('chNeedCoinsToast', { n: n(r.need) }))
      else ctx.toast?.(t('chBuyFail'))
      return
    }
    ctx.toast?.(t('chBuyDone', { name: pick(c.name) }))
    close()
    onDone?.(c.id)
  }
  render()
  // 만든 캐릭터가 없으면(만들기 전) 살 수 없다는 안내만 — 만들기 화면에서는 made 가 아직 false 라 이 팝업을 열지 않는다
  return { close }
}
