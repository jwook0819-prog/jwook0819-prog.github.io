// 상점: 탭 3개(코인[무료 코인 구역 포함]·커스텀·패키지). 결제는 iap.js, 무료 코인은 ads.js 를 쓴다.
// 코인 상품 → 확인 시트(confirm) → buy() → 성공 시 토스트 + 재화 바 갱신. 실패·취소는 조용히 토스트.
import { h, icon } from '../ui/dom.js?v=16'
import { t } from '../ui/i18n.js?v=16'
import { pageHead } from '../ui/page.js?v=16'
import { getProducts, getIapDiag, buy, restore, hasRemoveAds, ownership, setProgressOpenCheck, hasCountryUnlock, planCountryUnlock, buyCountryUnlockWithCoins } from '../iap.js?v=16'
import { REMOVE_ADS_ID, PREMIUM_PASS_ID, ATTEND_PLUS_OWNER_ID, UNLOCK_COUNTRIES, ENT_UNLOCK, UNLOCK_ALL_ID, BIG_PACK_PRICE } from '../iapConfig.js?v=16'
import { COUNTRIES, isOpenedByProgress, unlockSkip } from '../world.js?v=16'
import { pick } from '../ui/i18n.js?v=16'
import { josa } from '../ui/josa.js?v=16'
import { watchForCoins, canWatchForCoins, coinAdsLeft, coinAdCooldownSec, adErrorCode } from '../ads.js?v=16'
import { onTick } from '../ui/ticker.js?v=16'
import * as store from '../storage.js?v=16'
import { attendanceView, canClaimAttendance, takeTopUpNote, ATTEND_PLUS_MULT } from '../attendance.js?v=16'
import { AD_POLICY } from '../adConfig.js?v=16'
import { COUNTRY_ITEMS } from '../collection.js?v=16'
import { stageCount } from '../stage.js?v=16'
import { shouldShowPassPromo, promoProductId, markPassPromoShown } from '../passPromo.js?v=16'
import { needsGate } from '../age.js?v=16'
import { isTutorialOpen } from '../tutorial.js?v=16'
import { CLAW_TIERS, tierOf, tierInfo, nextTierInfo, planBuy, buyNext, fingersOf } from '../clawUpgrade.js?v=16'
import { clawArt } from '../ui/clawArt.js?v=16'
import { AVATAR_ON } from '../config.js?v=16'
import { createShopChar } from './shopChar.js?v=16'

// 진행으로 이미 열린 나라의 해금권은 buy() 가 결제 전에 막는다. iap.js 는 world.js 를 불러올 수 없어(순환) 여기서 판정 함수를 넣어 준다
setProgressOpenCheck(isOpenedByProgress)

// 국가 해금권 상품 id → 나라 id (unlock_japan → japan)
const unlockCountry = (id) => UNLOCK_COUNTRIES.find((c) => ENT_UNLOCK[c] && ENT_UNLOCK[c] === id)
const countryDef = (cid) => COUNTRIES.find((c) => c.id === cid)
const productName = (p) =>
  p.type === 'support' ? t('shopSupportN', { n: p.price.toLocaleString('en-US') }) : p.id === UNLOCK_ALL_ID ? t('shopUnlockAll') : unlockCountry(p.id) ? t('shopUnlockOne', { c: pick(countryDef(unlockCountry(p.id)).name) }) : p.id === REMOVE_ADS_ID ? t('shopRemoveAds') : p.id === PREMIUM_PASS_ID ? t('shopPass') : p.id === ATTEND_PLUS_OWNER_ID ? t('shopPlusOwner') : t('shopCoinsN', { n: p.coins.toLocaleString('en-US') })

export function shopScreen(ctx) {
  return (params) => {
    const head = pageHead(ctx, t('shopTitle'), { tone: 'gold' })
    const tabKeys = ['shopTab2', 'shopTab4', 'shopTab1'] // 0 코인(맨 위에 무료 코인 구역) · 1 커스텀 · 2 패키지
    let tab = params && Number.isInteger(params.tab) && params.tab >= 0 && params.tab < tabKeys.length ? params.tab : 0
    const focusCid = params && params.focus ? params.focus : '' // 잠긴 나라 안내에서 온 경우 그 나라 카드를 강조
    let customSub = params && params.sub === 1 ? 1 : 0 // 커스텀 탭 하위 탭: 0 집게 · 1 캐릭터
    let focusDone = false
    let busy = false
    let charPanel = null // 캐릭터 하위 탭 본문(AVATAR_ON 일 때만 만든다). 저장이 바뀌어도 다시 만들지 않고 안에서 갱신한다
    let wantChar = false
    let forceBody = false
    let supportOpen = !!(params && params.support) // '개발자 후원하기' 금액 목록 펼침(후원자의 섬에서 오면 처음부터 펼침)
    const tabsEl = h('div', { class: 'pg-tabs' })
    const body = h('div', { class: 'pg-body shop-body' })
    const root = h('div', { class: 'pg pg-shop' }, head.el, tabsEl, body)

    // 상품 카드 하나: 아이콘 · 이름/설명 · 가격(부가세 포함)
    function card(p, ico, name, sub, badge, opt = {}) {
      const owned = p.owned
      const blocked = !owned && !!p.blocked // 진행으로 이미 열린 나라: 구매 버튼 대신 비활성 표시
      return h(
        'button',
        { type: 'button', class: `btn btn-sub shop-card${owned ? ' owned' : ''}${blocked ? ' owned blocked' : ''}${opt.cls ? ' ' + opt.cls : ''}`, style: opt.style || '', onclick: () => ask(p) },
        h('span', { class: 'nc-ico', style: opt.icoStyle || '' }, icon(ico)),
        h('span', { class: 'nc-text' }, h('b', {}, name, badge && h('em', { class: 'shop-badge' }, badge)), sub && h('small', {}, sub)),
        owned
          ? h('span', { class: 'shop-owned' }, opt.ownedText || t('shopOwned'))
          : blocked
            ? h('span', { class: 'shop-owned' }, t('shopOpenedByProgress'))
          : p.unavailable
            ? h('span', { class: 'shop-price' }, h('b', {}, t('shopSoon')))
            : h('span', { class: 'shop-price' }, h('b', {}, p.priceText), h('small', {}, t('shopVat'))),
      )
    }

    // 구매 확인 팝업 본문의 청약철회 안내 (상품별 사용 개시 기준, 환불정책 제5조②). 접힘 안에 넣지 않는다
    function limitText(p) {
      if (p.type === 'support') return t('shopSupportRefund')
      if (p.type === 'consumable') return t('shopRefundCoin')
      const cid = unlockCountry(p.id)
      if (cid && countryDef(cid)) {
        const c = pick(countryDef(cid).name)
        const n = stageCount(cid)
        const k = (COUNTRY_ITEMS[cid] || []).length
        return t('shopLimUnlock', { c }) + (n > 0 && k > 0 ? '\n' + t('shopLimUnlockInfo', { c, n, k }) : '')
      }
      if (p.id === REMOVE_ADS_ID) return t('shopLimAds')
      if (p.id === PREMIUM_PASS_ID) return t('shopLimPass')
      return '' // 출석 플러스(업그레이드): 청약철회 제한 사유가 없어 고지할 제한이 없다(환불 가능 문구를 팝업에 띄우지 않음, 대표 방침)
    }

    function ask(p) {
      if (busy) return
      if (p.owned) return ctx.toast(t('shopOwnedToast'))
      if (p.blocked) return ctx.toast(t('shopProgressOpen'))
      if (p.unavailable) return ctx.toast(t('shopUnavailable'))
      const name = productName(p)
      ctx.nav.push('confirm', {
        title: t('shopBuyAsk', { name }),
        // 본문 + 상품별 청약철회 안내(필수 고지) + 데이터 안내. 환불 절차는 설정 > 도움말·정보 > 구매·환불 안내에서 따로 확인하게 한다
        text: t('shopBuyBody', { name, eul: josa(name, 'eul'), price: p.priceText }) + (limitText(p) ? '\n\n' + limitText(p) : ''),
        details: p.type === 'support' ? t('shopSupportNote') + '\n\n' + t('shopRefundWhere') : (p.type === 'consumable' ? t('shopBuyCoinNote') + '\n\n' : '') + t(p.type === 'consumable' ? 'shopLocalNote' : 'shopRestoreNote') + '\n\n' + t('shopRefundWhere') + (p.price >= BIG_PACK_PRICE ? '\n\n' + t('shopBigBuyNote') : ''),
        okText: t('shopBuyDo'),
        onOk: () => purchase(p),
      })
    }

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
      head.cbar.update()
      if (res.ok) {
        if (p.type === 'support') ctx.toast(t('shopSupportThanks'))
        else if (p.type === 'consumable') ctx.toast(t('shopGot', { n: p.coins.toLocaleString('en-US') }))
        else if (unlockCountry(p.id) && countryDef(unlockCountry(p.id))) {
          const cn = pick(countryDef(unlockCountry(p.id)).name)
          ctx.toast(t('shopUnlockOn', { c: cn, iga: josa(cn, 'iga') }))
        }
        else if (p.id === REMOVE_ADS_ID) ctx.toast(t('shopAdsOff'))
        else {
          const extra = takeTopUpNote() // 오늘 이미 출석을 받았다면 차액 즉시 지급
          ctx.toast(extra > 0 ? t('shopPlusOnExtra', { n: extra }) : t(p.id === PREMIUM_PASS_ID ? 'shopPassOn' : 'shopPlusOn'))
        }
      }
      else if (res.reason === 'cancelled') ctx.toast(t('shopCancelled'))
      else if (res.reason === 'owned') ctx.toast(t('shopOwnedToast'))
      else if (res.reason === 'progressOpen') ctx.toast(t('shopProgressOpen'))
      else if (res.reason === 'needAds') ctx.toast(t('shopNeedAds'))
      else if (res.reason === 'haveAds') ctx.toast(t('shopHaveAds'))
      else if (res.reason === 'pending') ctx.toast(t('shopPending'))
      else if (res.reason === 'sync') ctx.toast(t('shopSync')) // 결제는 됐고 확인 중: 확인되면 자동 지급
      else if (res.reason === 'unavailable') { console.warn('[iap]', getIapDiag()); ctx.toast(t('shopUnavailable')) } // 진단은 콘솔에만 남긴다(화면에는 안내 문구만)
      else if (res.reason === 'offline') ctx.toast(t('shopOffline'))
      else ctx.toast(t('shopFail'))
      render()
    }

    async function doRestore() {
      if (busy) return
      busy = true
      const r = await restore()
      busy = false
      ctx.toast(r.ok ? t('shopRestoreOk') : t('shopRestoreFail'))
      render()
    }

    async function watchAd() {
      if (busy) return
      if (!canWatchForCoins()) return ctx.toast(t('adLimit'))
      const cd = coinAdCooldownSec()
      if (cd > 0) return ctx.toast(t('shopFreeWait', { s: cd }))
      busy = true
      const r = await watchForCoins() // 지급은 ads.js 가 한다 (로컬 모드는 기기에서, 서버 모드는 서버 확인 뒤 잔액 반영)
      busy = false
      if (!r.ok) {
        if (r.reason === 'busy') return // 이미 광고를 보고 있는 중 (중복 탭)
        render()
        const code = r.reason === 'fail' ? adErrorCode(r) : null // (오류 N) 은 테스트 빌드에서만
        return ctx.toast(t(r.reason === 'cap' ? 'adLimit' : r.reason === 'pending' ? 'adPending' : r.reason === 'skipped' ? 'adSkipped' : 'adFail') + (code != null ? ' ' + t('adErrCode', { n: code }) : ''))
      }
      head.cbar.update()
      ctx.toast(t('adGot', { n: AD_POLICY.coinReward }))
      render()
    }

    // 국가 해금권 구역: 나라별 단품 카드만(묶음·합계 비교 문구 없음). 나라 정의가 빠진 나라는 건너뛴다.
    // 상태: 이미 산 해금 있음 → '해금됨' / 진행(앞 나라 클리어)으로 열림 → '진행으로 열렸어요'(비활성) / 그 외 → 코인 가격(스킵 1칸이면 할인가)
    // 2026-11-29: 실결제(Play 상품) 대신 코인으로만 산다 → card()/ask()(현금 결제용 청약철회 문구 포함)를 쓰지 않고 집게 업그레이드와 같은 방식의 전용 확인창을 쓴다.
    function unlockSection() {
      const els = [h('h3', { class: 'shop-sec' }, t('shopUnlockHead')), h('p', { class: 'shop-sec-sub' }, t('shopUnlockSub'))]
      for (const cid of UNLOCK_COUNTRIES) {
        const c = countryDef(cid)
        if (!c) continue
        const owned = hasCountryUnlock(cid)
        const blocked = !owned && isOpenedByProgress(cid)
        const skip = unlockSkip(cid)
        const price = planCountryUnlock(cid, skip).price
        els.push(
          h(
            'button',
            { type: 'button', class: `btn btn-sub shop-card${owned ? ' owned' : ''}${blocked ? ' owned blocked' : ''}${focusCid === cid ? ' focus' : ''}`, onclick: () => askUnlock(cid, skip) },
            h('span', { class: 'nc-ico', style: `background:linear-gradient(160deg,${c.theme[0]},${c.theme[1]})` }, icon('globe')),
            h('span', { class: 'nc-text' }, h('b', {}, t('shopUnlockOne', { c: pick(c.name) })), h('small', {}, t('shopUnlockOneSub', { c: pick(c.name) }))),
            owned
              ? h('span', { class: 'shop-owned' }, t('shopUnlocked'))
              : blocked
                ? h('span', { class: 'shop-owned' }, t('shopOpenedByProgress'))
                : h('span', { class: 'shop-price' }, h('b', {}, t('shopCoinsN', { n: price.toLocaleString('en-US') }))),
          ),
        )
      }
      return h('div', { class: 'shop-unlocks' }, ...els)
    }
    function askUnlock(cid, skip) {
      if (busy) return
      const plan = planCountryUnlock(cid, skip)
      const c = countryDef(cid)
      const name = c ? pick(c.name) : cid
      if (plan.reason === 'owned') return ctx.toast(t('shopOwnedToast'))
      if (plan.reason === 'progressOpen') return ctx.toast(t('shopProgressOpen'))
      if (plan.reason === 'server') return ctx.toast(t('shopUnavailable'))
      if (!plan.ok) return ctx.toast(t('shopUnlockNeed', { n: plan.need.toLocaleString('en-US') }))
      ctx.nav.push('confirm', {
        title: t('shopUnlockAskTitle', { c: name }),
        text: t('shopUnlockAskBody', { c: name, price: t('shopCoinsN', { n: plan.price.toLocaleString('en-US') }) }),
        details: t('shopUnlockCoinNote'),
        okText: t('shopUnlockBuy'),
        onOk: () => doBuyUnlock(cid, skip),
      })
    }
    function doBuyUnlock(cid, skip) {
      const r = buyCountryUnlockWithCoins(cid, skip)
      head.cbar.update()
      const c = countryDef(cid)
      if (r && r.ok) ctx.toast(t('shopUnlockOn', { c: pick(c.name), iga: josa(pick(c.name), 'iga') }))
      else ctx.toast(t('shopUnlockFail'))
      render()
    }

    // 하단 안내 글(상품 안내·데이터 저장·보호자 안내)은 한 개의 접힘 토글로 묶는다
    function notesToggle() {
      return h('details', { class: 'shop-more' }, h('summary', {}, t('shopDetails')), h('p', { class: 'shop-note' }, t('shopNote')), h('p', { class: 'shop-note' }, t('shopLocalNote')), h('p', { class: 'shop-note' }, t('shopParentNote')))
    }

    // 개발자 후원: 버튼을 누르면 금액 4개가 펼쳐지고, 금액을 누르면 구매 확인 → 결제
    function supportSection(products) {
      const toggle = h(
        'button',
        {
          type: 'button',
          class: 'btn btn-sub shop-card shop-support',
          onclick: () => {
            supportOpen = !supportOpen
            render()
          },
        },
        h('span', { class: 'nc-ico' }, icon('gift')),
        h('span', { class: 'nc-text' }, h('b', {}, t('shopSupportBtn')), h('small', {}, t('shopSupportSub'))),
      )
      const amounts = supportOpen ? products.filter((x) => x.type === 'support').map((p) => card(p, 'gift', productName(p), '')) : []
      return h('div', { class: 'shop-supports' }, toggle, ...amounts)
    }

    // ---- 집게 탭: 현재 단계 · 단계 목록(순서대로만) · 다음 단계 구매 (코인만, clawUpgrade.js) ----
    const effectText = (info) => (info.pct > 0 ? t('clawEffect', { p: info.pct }) : t('clawEffectNone'))
    function askClaw() {
      if (busy) return
      const cur = tierOf(store.get())
      const plan = planBuy(cur, store.get().coins)
      const next = nextTierInfo(cur)
      if (!next) return ctx.toast(t('clawMax'))
      if (!plan.ok) return ctx.toast(t('clawNeed', { n: plan.need.toLocaleString('en-US') }))
      const name = pick(next.name)
      ctx.nav.push('confirm', {
        title: t('clawAskTitle', { name }),
        text: h('span', { class: `claw-ask claw-t-${next.key}`, style: `--c:${next.color}` }, clawArt(cur + 1, 76), h('b', {}, name), h('span', { class: 'claw-ask-price' }, t('shopCoinsN', { n: next.price.toLocaleString('en-US') })), h('small', {}, effectText(next) + ' ' + t('clawEffectNote'))),
        details: t('clawAskNote'),
        okText: t('clawBuy'),
        onOk: buyClaw,
      })
    }
    function buyClaw() {
      let r
      store.update((s) => (r = buyNext(s))) // 코인 차감(무료 먼저)과 단계 상승을 한 번에. 실패하면 아무것도 안 바뀐다
      head.cbar.update()
      if (r && r.ok) ctx.toast(t('clawDone', { name: pick(tierInfo(r.to).name) }))
      else ctx.toast(t('clawFail'))
      render()
    }
    function clawBody() {
      const cur = tierOf(store.get())
      const coins = store.get().coins
      const info = tierInfo(cur)
      const next = nextTierInfo(cur)
      const plan = planBuy(cur, coins)
      const n = (v) => v.toLocaleString('en-US')
      // 1) 지금 집게 (큰 아이콘 · 이름 · 효과 한 줄)
      const hero = h(
        'div',
        { class: `claw-hero claw-t-${info.key}`, style: `--c:${info.color}` },
        clawArt(cur, 88, fingersOf(store.get())),
        h('div', { class: 'claw-hero-text' }, h('small', {}, t('clawNow')), h('b', {}, pick(info.name)), h('small', { class: 'claw-eff' }, effectText(info), info.pct > 0 && h('i', {}, ' ' + t('clawEffectNote'))), info.desc && h('small', { class: 'claw-opt' }, pick(info.desc))),
      )
      // 2) 업그레이드 가능한 집게: 옆으로 넘겨 보는 카드. 첫 카드만 구매 가능, 뒤 카드는 이전 단계를 사기 전까지 잠김
      let upgrades
      if (!next) upgrades = h('div', { class: 'claw-max' }, t('clawMax'))
      else {
        const cards = []
        for (let lv = cur + 1; lv < CLAW_TIERS.length; lv++) {
          const ti = tierInfo(lv)
          const first = lv === cur + 1
          cards.push(
            h(
              'div',
              { class: `claw-card claw-t-${ti.key}${first ? ' first' : ' locked'}`, style: `--c:${ti.color}` },
              first && h('span', { class: 'claw-tag' }, t('clawNext')),
              clawArt(lv, 72),
              h('b', {}, pick(ti.name)),
              h('small', {}, effectText(ti)),
              ti.desc && h('small', { class: 'claw-opt' }, pick(ti.desc)),
              h('span', { class: 'claw-card-price' }, t('shopCoinsN', { n: n(ti.price) })),
              first
                ? h('button', { type: 'button', class: `btn btn-primary claw-buy${plan.ok ? '' : ' short'}`, onclick: askClaw }, plan.ok ? t('clawBuy') : t('clawNeed', { n: n(plan.need) }))
                : h('button', { type: 'button', class: 'btn btn-sub claw-buy', disabled: true }, t('clawLocked')),
            ),
          )
        }
        const track = h('div', { class: 'claw-slider' }, ...cards)
        const dots = cards.map((_, i) => h('i', { class: i === 0 ? 'on' : '' }))
        const stepW = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth)
        const prev = h('button', { type: 'button', class: 'claw-arrow prev', 'aria-label': 'prev', onclick: () => track.scrollBy({ left: -stepW(), behavior: 'smooth' }) }, '‹')
        const nextBtn = h('button', { type: 'button', class: 'claw-arrow next', 'aria-label': 'next', onclick: () => track.scrollBy({ left: stepW(), behavior: 'smooth' }) }, '›')
        const sync = () => {
          const i = Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / (stepW() || 1))))
          dots.forEach((d, k) => d.classList.toggle('on', k === i))
          prev.hidden = i <= 0
          nextBtn.hidden = i >= cards.length - 1
        }
        track.addEventListener('scroll', sync, { passive: true })
        prev.hidden = true
        nextBtn.hidden = cards.length < 2
        upgrades = h('div', { class: 'claw-slide-wrap' }, track, prev, nextBtn, cards.length > 1 && h('div', { class: 'claw-dots', 'aria-hidden': 'true' }, ...dots))
      }
      return [h('h3', { class: 'shop-sec' }, t('clawHead')), hero, h('h3', { class: 'shop-sec claw-sec2' }, t('clawUpList')), upgrades, h('p', { class: 'shop-note' }, t('clawNote'))].filter(Boolean)
    }
    // 커스텀 탭 안의 하위 탭 [집게][캐릭터]. 캐릭터 꾸미기 구매는 아직 없어 '준비 중' 화면
    function customBody() {
      const sub = (i, k) => h('button', { type: 'button', class: `claw-subtab${i === customSub ? ' on' : ''}`, onclick: () => { customSub = i; render() } }, t(k))
      const subs = h('div', { class: 'claw-subtabs' }, sub(0, 'shopSubClaw'), sub(1, 'shopSubChar'))
      if (customSub === 1 && AVATAR_ON) {
        charPanel ||= createShopChar(ctx, { head, goCoins: () => { tab = 0; render() } })
        wantChar = true
        return [subs, charPanel.el]
      }
      if (customSub === 1) return [subs, h('div', { class: 'claw-soon' }, h('span', { class: 'claw-soon-ico', 'aria-hidden': 'true' }, '🎀'), h('b', {}, t('charSoonTitle')), h('small', {}, t('charSoonSub')))]
      return [subs, ...clawBody()]
    }

    function renderBody() {
      const products = getProducts()
      if (tab === 2) {
        // 노출 규칙(docs/COIN_POLICY.md 6장): 없음 → 프리미엄 패스(추천)+광고 제거 / 광고 제거만 → 업그레이드 출석 플러스 / 둘 다 → 적용 중
        const get = (id) => products.find((x) => x.id === id)
        const own = ownership()
        const list = []
        if (own === 'none') {
          list.push(card(get(PREMIUM_PASS_ID), 'crown', t('shopPass'), t('shopPassSub', { m: ATTEND_PLUS_MULT }), t('shopRecommend')))
          list.push(card(get(REMOVE_ADS_ID), 'crown', t('shopRemoveAds'), t('shopRemoveAdsSub')))
        } else if (own === 'ads') {
          list.push(card(get(ATTEND_PLUS_OWNER_ID), 'coin', t('shopPlusOwner'), t('shopPlusOwnerSub', { m: ATTEND_PLUS_MULT }), t('shopOwnerSpecial')))
        } else if (own === 'plus') {
          list.push(card(get(REMOVE_ADS_ID), 'crown', t('shopRemoveAds'), t('shopRemoveAdsSub')))
        } else {
          list.push(card(get(PREMIUM_PASS_ID), 'crown', t('shopPass'), t('shopPlusActive', { m: ATTEND_PLUS_MULT })))
        }
        return [
          ...list,
          unlockSection(),
          supportSection(products),
          h('button', { type: 'button', class: 'btn btn-sub shop-restore', onclick: doRestore }, t('shopRestore')),
          notesToggle(),
        ]
      }
      if (tab === 1) return customBody()
      // 코인 탭: 맨 위 '무료 코인' 구역(출석·광고 보상) + 아래 유료 코인 팩
      const left = coinAdsLeft()
      const cd = coinAdCooldownSec()
      const sub = left <= 0 ? t('shopFreeDone') : cd > 0 ? t('shopFreeWait', { s: cd }) : t('shopFreeSub', { n: left })
      const av = attendanceView()
      const freeCards = [
        // 출석 보상 카드: 받을 수 있으면 누르면 출석 팝업, 받았으면 안내만
        h(
          'button',
          { type: 'button', class: 'btn btn-sub shop-card att-card', disabled: !av.can, onclick: () => ctx.nav.push('attend') },
          h('span', { class: 'nc-ico' }, icon('coin')),
          h('span', { class: 'nc-text' }, h('b', {}, t('shopAttTitle')), h('small', {}, av.can ? t('shopAttReady', { n: av.reward }) : av.hold ? t(av.hold === 'clock' ? 'clockFix' : 'clockNet') : t('shopAttDone', { n: (av.cells[av.todayDay] || av.cells[0]).amount }))),
        ),
        // 광고 보상 카드: 남은 횟수 · 쿨다운 표시 (광고는 눌렀을 때만 시청, 보상량을 미리 표시)
        h(
          'button',
          { type: 'button', class: 'btn btn-sub shop-card', disabled: left <= 0 || cd > 0, onclick: watchAd },
          h('span', { class: 'nc-ico' }, icon('gift')),
          h('span', { class: 'nc-text' }, h('b', {}, t('shopFreeTitle', { n: AD_POLICY.coinReward })), h('small', {}, sub)),
          left > 0 && h('span', { class: 'shop-free-left' }, t('shopFreeLeft', { n: left })),
        ),
      ]
      return [
        h('div', { class: 'shop-free-sec' }, h('h3', { class: 'shop-sec' }, t('shopTab3')), ...freeCards),
        h('h3', { class: 'shop-sec shop-packs-head' }, t('shopCoinPacks')),
        ...products.filter((x) => x.type === 'consumable').map((p) => card(p, 'coin', t('shopCoinsN', { n: p.coins.toLocaleString('en-US') }), '')),
        notesToggle(),
      ]
    }

    function render() {
      const freeAvail = canClaimAttendance() || coinAdsLeft() > 0
      tabsEl.replaceChildren(
        ...tabKeys.map((k, i) =>
          h(
            'button',
            {
              type: 'button',
              class: `pg-tab${i === tab ? ' on' : ''}${i === 0 && freeAvail ? ' has' : ''}`,
              onclick: () => {
                tab = i
                render()
              },
            },
            t(k),
            i === 0 && h('i', { class: 'dot' }),
          ),
        ),
      )
      wantChar = false
      const keepChar = !forceBody && tab === 1 && customSub === 1 && AVATAR_ON && charPanel && charPanel.isActive() && body.contains(charPanel.el)
      forceBody = false
      if (keepChar) wantChar = true
      else body.replaceChildren(...renderBody())
      body.classList.toggle('sc-on', wantChar)
      if (wantChar) { if (keepChar) charPanel.refresh(); else charPanel.activate() } else if (charPanel) charPanel.deactivate()
      if (focusCid && !focusDone && tab === 2) {
        focusDone = true
        const f = body.querySelector('.shop-card.focus')
        if (f && f.scrollIntoView) setTimeout(() => f.scrollIntoView({ block: 'center' }), 50)
      }
    }

    // 상점에 들어오면 프리미엄 패스 소개 팝업 (규칙은 passPromo.js). 나라 해금·후원 목적으로 온 경우는 방해하지 않는다.
    // 구매 확인창 등이 닫혀 다시 show() 가 불려도 세션당 1회라 되풀이되지 않는다
    function maybePromo() {
      if (focusCid || supportOpen) return
      if (!shouldShowPassPromo({ busy, blocked: needsGate() || isTutorialOpen() })) return
      const pid = promoProductId()
      const p = getProducts().find((x) => x.id === pid)
      if (!p || p.owned || p.unavailable) return
      markPassPromoShown()
      setTimeout(() => {
        if (!root.isConnected || busy) return
        ctx.nav.push('passpromo', { upgrade: pid !== PREMIUM_PASS_ID, priceText: p.priceText, onBuy: () => ask(p) })
      }, 250)
    }

    let offTick = () => {}
    const offStore = store.onChange(() => root.isConnected && !busy && render()) // 출석 팝업·광고 지급 등 저장이 바뀌면 카드·배지를 다시 그린다
    let lastCd = -1
    return {
      el: root,
      show() {
        render()
        head.cbar.update()
        maybePromo()
        offTick()
        // 무료 코인 탭의 쿨다운 숫자를 1초마다 갱신 (바뀔 때만 다시 그림)
        offTick = onTick(() => {
          if (tab !== 0 || busy) return
          const cd = coinAdCooldownSec()
          if (cd !== lastCd) {
            lastCd = cd
            render()
          }
        })
      },
      hide: () => {
        offTick()
        if (charPanel) charPanel.deactivate()
      },
      relabel: () => {
        head.titleEl.textContent = t('shopTitle')
        forceBody = true
        render()
      },
      destroy: () => {
        offTick()
        offStore()
        if (charPanel) charPanel.destroy()
        head.cbar.destroy()
      },
    }
  }
}
