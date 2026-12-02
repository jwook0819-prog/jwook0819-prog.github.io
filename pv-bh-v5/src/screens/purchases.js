// 구매 내역 팝업: 상품 · 주문번호 · 구매일 목록 + [구매 복원]. 기록은 iap.js (omg.iap 의 log)
import { h } from '../ui/dom.js?v=29'
import { t } from '../ui/i18n.js?v=29'
import { popupShell } from '../ui/popup.js?v=29'
import { getPurchaseLog, restore, getPaidLots, getLostLots } from '../iap.js?v=29'
import { lotView } from '../wallet.js?v=29'
import { IAP_PRODUCTS, REMOVE_ADS_ID, PREMIUM_PASS_ID, ATTEND_PLUS_OWNER_ID, UNLOCK_COUNTRIES, ENT_UNLOCK, UNLOCK_ALL_ID } from '../iapConfig.js?v=29'
import { COUNTRIES } from '../world.js?v=29'
import { pick } from '../ui/i18n.js?v=29'

const pad = (n) => String(n).padStart(2, '0')
const fmtDate = (at) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const shortOrder = (s) => (s.length > 26 ? s.slice(0, 22) + '…' : s)

export function productLabel(id) {
  if (id === REMOVE_ADS_ID) return t('shopRemoveAds')
  if (id === PREMIUM_PASS_ID) return t('shopPass')
  if (id === ATTEND_PLUS_OWNER_ID) return t('shopPlusOwner')
  if (id === UNLOCK_ALL_ID) return t('shopUnlockAll')
  const uc = UNLOCK_COUNTRIES.find((c) => ENT_UNLOCK[c] === id)
  if (uc) {
    const def = COUNTRIES.find((c) => c.id === uc)
    if (def) return t('shopUnlockOne', { c: pick(def.name) })
  }
  const p = IAP_PRODUCTS.find((x) => x.id === id)
  return p && p.coins ? t('shopCoinsN', { n: p.coins.toLocaleString('en-US') }) : id
}

export function purchasesPopup(ctx) {
  return () => {
    const list = h('div', { class: 'pur-list' })
    let busy = false
    // 코인 팩 항목의 잔량·기간·상태 줄. 앱이 알 수 있는 것만 보여 준다(환불 완료 여부·금액은 표시하지 않음)
    function coinRows(e, lots, lost) {
      const lot = lots.get(e.orderId)
      const rows = []
      if (lot) {
        const v = lotView(lot, Date.now())
        rows.push(h('small', {}, `${t('purCoins')}: ${v.bought.toLocaleString('en-US')}`))
        rows.push(h('small', {}, `${t('purLeft')}: ${v.left > 0 ? v.left.toLocaleString('en-US') : t('purStUsed')}`))
        if (v.state === 'used') {
          rows.push(h('small', {}, `${t('purPeriod')}: -`))
        } else if (v.within7) {
          rows.push(h('small', {}, `${t('purPeriod')}: ${t('purWithin7', { d: v.daysLeft, m: v.deadline.month, day: v.deadline.day })}`))
        } else {
          rows.push(h('small', {}, `${t('purPeriod')}: ${t('purAfter7')}`))
        }
        rows.push(h('small', {}, `${t('purStatus')}: ${v.state === 'used' ? t('purStUsed') : v.within7 ? t('purSt7') : t('purStAfter')}`))
      } else {
        rows.push(h('small', {}, `${t('purStatus')}: ${lost.has(e.orderId) ? t('purStLost') : t('purStNone')}`))
      }
      return rows
    }
    function render() {
      const log = getPurchaseLog()
      if (!log.length) {
        list.replaceChildren(h('p', { class: 'pp-body pur-empty' }, t('purEmpty')))
        return
      }
      const lots = new Map(getPaidLots().map((l) => [l.orderId, l]))
      const lost = new Set(getLostLots().map((l) => l.orderId))
      const isCoinPack = (id) => IAP_PRODUCTS.some((p) => p.id === id && p.type === 'consumable')
      let anyCoin = false
      const items = log.map((e) => {
        const coin = isCoinPack(e.id)
        if (coin) anyCoin = true
        return h(
          'div',
          { class: 'pur-item' },
          h('b', {}, productLabel(e.id)),
          h('small', {}, `${t('purOrder')}: ${shortOrder(e.orderId)}`),
          h('small', {}, `${t('purDate')}: ${fmtDate(e.at)}`),
          ...(coin ? coinRows(e, lots, lost) : []),
        )
      })
      list.replaceChildren(...items, ...(anyCoin ? [h('p', { class: 'pur-note' }, t('purTimeNote'))] : []))
    }
    async function doRestore(btn) {
      if (busy) return
      busy = true
      btn.disabled = true
      const r = await restore()
      busy = false
      btn.disabled = false
      ctx.toast(r.ok ? t('shopRestoreOk') : t('shopRestoreFail'))
      render()
    }
    const restoreBtn = h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => doRestore(restoreBtn) }, t('shopRestore'))
    const ui = popupShell(
      { title: t('purTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' },
      list,
      h('p', { class: 'pur-note' }, t('dataNotice')),
      restoreBtn,
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close')),
    )
    return { el: ui.el, show: render }
  }
}
