// 공유 카드 팝업 (2026-11-20): 홈 [공유] → 이 팝업이 뜨고 내 캐릭터 카드를 미리 보여 준다.
// 배경·스티커·진행 정보를 골라 꾸민 뒤 [공유하기] → 기기 기본 공유창이 열리고 카드 이미지 + 다운로드 링크가 같이 전달된다.
// 공유 횟수는 제한이 없고, 선물 코인은 하루 한 번만(share.js).
// 2026-11-20 정리: 옵션은 한 줄씩(이름 왼쪽 · 선택 오른쪽), 한마디 선택은 뺐다. 닫기는 작은 글자 버튼.
import { h } from '../ui/dom.js?v=34'
import { t } from '../ui/i18n.js?v=34'
import { popupShell } from '../ui/popup.js?v=34'
import { THEMES, STICKERS, SHARE_REWARD, loadOpts, saveOpts, prepareCharacter, renderCard, shareBlob, warmCard, stickerIcon, canRewardToday } from '../share.js?v=34'

export function shareCardPopup(ctx) {
  return () => {
    const opts = loadOpts()
    let im = null
    let blob = null
    let url = ''
    let tok = 0
    let dead = false
    let busy = false

    const prev = h('img', { class: 'shc-img', alt: '', draggable: 'false' })
    const prevBox = h('div', { class: 'shc-prev wait' }, prev, h('div', { class: 'shc-wait' }, t('shareMaking')))
    const hint = h('p', { class: 'shc-hint' })
    const go = h('button', { type: 'button', class: 'btn btn-primary shc-go', disabled: true, onclick: onShare }, t('shareNow'))

    const swatches = THEMES.map((th) =>
      h('button', {
        type: 'button', class: 'shc-sw', 'aria-label': th.id,
        style: `background:linear-gradient(180deg, ${th.stops[0]}, ${th.stops[1]} 55%, ${th.stops[2]})`,
        onclick: () => { opts.theme = th.id; paintOpts(); rebuild() },
      }),
    )
    const stickers = STICKERS.map((st) => {
      const ic = stickerIcon(st.id)
      return h('button', { type: 'button', class: 'shc-st', 'aria-label': st.id, onclick: () => { opts.sticker = st.id; paintOpts(); rebuild() } }, ic ? h('img', { src: ic, alt: '' }) : '✕')
    })
    const toggle = h('button', { type: 'button', class: 'shc-toggle', role: 'switch', 'aria-label': t('shareOptInfo'), onclick: () => { opts.info = !opts.info; paintOpts(); rebuild() } }, h('i'))

    function paintOpts() {
      swatches.forEach((b, i) => b.classList.toggle('on', THEMES[i].id === opts.theme))
      stickers.forEach((b, i) => b.classList.toggle('on', STICKERS[i].id === opts.sticker))
      toggle.classList.toggle('on', opts.info)
      toggle.setAttribute('aria-checked', String(opts.info))
      hint.textContent = canRewardToday() ? t('shareHint', { n: SHARE_REWARD }) : t('shareHintDone')
    }

    // 옵션이 바뀌면 카드를 다시 그린다(캐릭터 그림은 처음 한 번만 받는다). 연타하면 마지막 것만 반영
    function rebuild() {
      saveOpts(opts)
      const my = ++tok
      go.disabled = true
      prevBox.classList.add('wait')
      setTimeout(async () => {
        if (dead || my !== tok) return
        const b = await renderCard(im, opts)
        if (dead || my !== tok || !b) return
        blob = b
        warmCard(b) // 네이티브: 공유할 파일을 미리 써 둔다
        if (url) URL.revokeObjectURL(url)
        url = URL.createObjectURL(b)
        prev.src = url
        prevBox.classList.remove('wait')
        go.disabled = busy
      }, 30)
    }

    async function onShare() {
      if (busy || !blob) return
      busy = true
      go.disabled = true
      let r
      try {
        r = await shareBlob(blob)
      } catch (e) {
        console.warn('[share]', e)
        r = { ok: false, reason: 'fail' }
      }
      busy = false
      if (dead) return
      go.disabled = !blob
      if (r.ok) ctx.toast(r.reward ? t('shareGift', { n: r.reward }) : t('shareDoneNoGift'))
      else if (r.cancelled) { /* 사용자가 공유창을 닫음: 안내 없음 */ }
      else if (r.reason === 'download') ctx.toast(t('shareSaved'))
      else ctx.toast(t('shareFail'))
      paintOpts()
    }

    const row = (label, ...ctrls) => h('div', { class: 'shc-line' }, h('span', { class: 'shc-label' }, label), h('div', { class: 'shc-ctrls' }, ...ctrls))
    const ui = popupShell(
      { title: t('sharePopTitle'), tone: 'pink', onBackdrop: () => ctx.nav.back(), cls: 'share-sheet' },
      h('button', { type: 'button', class: 'shc-x', 'aria-label': t('close'), onclick: () => ctx.nav.back() }, '✕'),
      prevBox,
      h('div', { class: 'shc-opts' },
        row(t('shareOptBg'), ...swatches),
        row(t('shareOptSticker'), ...stickers),
        row(t('shareOptInfo'), toggle),
      ),
      go,
      hint,
    )

    return {
      el: ui.el,
      async show() {
        paintOpts()
        im = await prepareCharacter(ctx)
        if (!dead) rebuild()
      },
      destroy() {
        dead = true
        tok++
        if (url) URL.revokeObjectURL(url)
      },
    }
  }
}
