// 코인 부족 시트: 코인이 모자랄 때. 큰 [광고 보고 +N코인](남은 횟수) > 코인 묶음 3종 바로 구매 > [상점으로] > [닫기] (docs/COIN_POLICY.md). 충전 타이머는 표시하지 않는다.
// 열려 있는 동안 플레이는 잠깐 멈춘다.
import { h, icon } from '../ui/dom.js'
import { t } from '../ui/i18n.js'
import { popupShell } from '../ui/popup.js'
import { watchForCoins, coinAdsLeft, adErrorCode } from '../ads.js'
import { hasRemoveAds, getProducts, buy } from '../iap.js'
import { josa } from '../ui/josa.js'
import { AD_POLICY, ADS_ENABLED } from '../adConfig.js'
import { NOCOIN_PACK_IDS } from '../iapConfig.js'
import { PRICE_NORMAL } from '../economy.js'


// args.price = 현재 스테이지 1판 가격 (일반 10 · 보스 20)
export function noCoinPopup(ctx) {
  return (args) => {
    const price = args?.price || PRICE_NORMAL
    const sub = h('small', {})
    const adBtn = ADS_ENABLED
      ? h(
          'button',
          { type: 'button', class: 'btn btn-sub nc-opt nc-ad-big', onclick: () => watchAd() },
          h('span', { class: 'nc-ico' }, icon('gift')),
          h('span', { class: 'nc-text' }, h('b', {}, t('ncAd', { n: AD_POLICY.coinReward })), sub),
        )
      : null
    // 남은 횟수 표시, 오늘 다 봤으면 비활성 + 내일 안내
    function updateAd() {
      if (!adBtn) return
      const left = coinAdsLeft()
      adBtn.disabled = left <= 0
      sub.textContent = left <= 0 ? t('ncAdDone') : t('ncAdLeft', { n: left })
    }
    // 광고 보고 코인 받기: 끝까지 봤을 때만 지급. 하루 상한·실패는 토스트로 알린다
    let watching = false
    let closed = false // destroy 된 뒤(시트가 닫힌 뒤)에는 true
    const watchAd = async () => {
      if (watching) return
      if (coinAdsLeft() <= 0) return ctx.toast(t('adLimit'))
      watching = true
      const r = await watchForCoins() // 지급은 ads.js 가 한다 (로컬 모드는 기기에서, 서버 모드는 서버 확인 뒤 잔액 반영)
      watching = false
      updateAd()
      if (!r.ok) {
        if (r.reason === 'busy') return // 이미 광고를 보고 있는 중 (중복 탭)
        const code = r.reason === 'fail' ? adErrorCode(r) : null // (오류 N) 은 테스트 빌드에서만
        return ctx.toast(t(r.reason === 'cap' ? 'adLimit' : r.reason === 'pending' ? 'adPending' : r.reason === 'skipped' ? 'adSkipped' : 'adFail') + (code != null ? ' ' + t('adErrCode', { n: code }) : ''))
      }
      ctx.toast(t('ncAdGot', { n: AD_POLICY.coinReward })) // 지급은 ads.js 가 광고 완료 후 1회. 시트를 닫으면 바로 [코인 넣기] 가능
      if (!closed) ctx.nav.back() // 광고를 기다리는 사이 사용자가 먼저 시트를 닫았다면 아무것도 하지 않는다 (플레이 화면까지 닫히지 않게)
    }
    // 상점으로: 시트를 닫고(플레이 재개) 상점을 연다. 상점에서 돌아오면 플레이 화면으로 복귀
    const goShop = () => {
      ctx.nav.back()
      setTimeout(() => ctx.nav.push('shop'), 30)
    }
    // 코인 구매: 코인 묶음 3종을 이 팝업에서 바로 고른다 (확인 시트 → 결제). 나가지 않으므로 인형 배치는 그대로. 안내 문구는 상점(shop.js)과 같은 것을 쓴다
    let busy = false
    async function purchase(p) {
      if (busy) return
      busy = true
      let res
      try {
        res = await buy(p.id)
      } catch {
        res = { ok: false, reason: 'error' }
      }
      busy = false
      if (res.ok) {
        ctx.toast(t('shopGot', { n: p.coins.toLocaleString('en-US') }))
        if (!closed) ctx.nav.back() // 코인이 들어왔으니 닫고 [코인 넣기] (이미 닫혔으면 그대로 둔다)
        return
      }
      const msg = { cancelled: 'shopCancelled', pending: 'shopPending', sync: 'shopSync', unavailable: 'shopUnavailable', offline: 'shopOffline' }[res.reason]
      ctx.toast(t(msg || 'shopFail'))
    }
    function ask(p) {
      if (busy) return
      if (p.unavailable) return ctx.toast(t('shopUnavailable'))
      const name = t('shopCoinsN', { n: p.coins.toLocaleString('en-US') })
      ctx.nav.push('confirm', {
        title: t('shopBuyAsk', { name }),
        text: t('shopBuyBody', { name, eul: josa(name, 'eul'), price: p.priceText }) + '\n\n' + t('shopRefundCoin'),
        details: t('shopBuyCoinNote') + '\n\n' + t('shopLocalNote') + '\n\n' + t('shopRefundWhere'),
        okText: t('shopBuyDo'),
        onOk: () => purchase(p),
      })
    }
    const packs = getProducts().filter((p) => p.type === 'consumable' && p.sellable && NOCOIN_PACK_IDS.includes(p.id))
    const packRow = h(
      'div',
      { class: 'nc-packs' },
      ...packs.map((p) =>
        h(
          'button',
          { type: 'button', class: 'btn btn-sub nc-pack', onclick: () => ask(p) },
          h('b', {}, t('shopCoinsN', { n: p.coins.toLocaleString('en-US') })),
          h('small', {}, t('ncPackSub', { n: Math.floor(p.coins / price) })),
          h('span', { class: 'nc-pack-price' }, p.unavailable ? t('shopSoon') : p.priceText),
        ),
      ),
    )
    const ui = popupShell(
      { title: t('ncTitle'), tone: 'coral', onBackdrop: () => ctx.nav.back(), cls: 'nc-sheet' },
      h('p', { class: 'pp-body' }, t('ncBody', { n: price })),
      adBtn,
      packs.length ? h('div', { class: 'nc-or' }, t('ncBuyLabel')) : null,
      packs.length ? packRow : null,
      h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: goShop }, t('shopStore')),
      h('button', { type: 'button', class: 'nc-close', onclick: () => ctx.nav.back() }, t('close')),
    )

    updateAd()
    return {
      el: ui.el,
      show() {
        ctx.pauseGame(true)
        updateAd()
      },
      destroy() {
        closed = true
        ctx.pauseGame(false)
      },
    }
  }
}
