// 나라 기믹 첫 등장 카드: 그림 + 제목 + 두 줄 문구 + [알겠어요]. 나라당 1회 자동(기믹 스테이지 입장 직후), 시작 팝업 '특별 규칙' 줄을 누르면 다시 볼 수 있다 (fxIntro.js 의 데이터).
// args: { country, inGame } — inGame 이면 열려 있는 동안 플레이를 잠깐 멈춘다 (시작 팝업에서 열 때는 멈출 게임이 없다).
// 움직임 줄이기(OS 설정)가 켜져 있으면 그림은 가만히 있는다 (CSS prefers-reduced-motion).
import * as store from '../storage.js?v=21'
import { h } from '../ui/dom.js?v=21'
import { t, getLang } from '../ui/i18n.js?v=21'
import { popupShell } from '../ui/popup.js?v=21'
import { introCard, withSeen } from '../fxIntro.js?v=21'

// 본 나라로 기록 (이미 있으면 그대로)
export function markFxIntroSeen(country) {
  const cur = store.get().fxIntroSeen || []
  if (cur.includes(country)) return
  store.update((s) => {
    s.fxIntroSeen = withSeen(s.fxIntroSeen, country)
  })
  store.save()
}

export function fxIntroPopup(ctx) {
  return (args) => {
    const card = introCard(args?.country, getLang())
    const inGame = !!args?.inGame
    const close = () => {
      markFxIntroSeen(args.country)
      ctx.nav.back()
    }
    const ui = popupShell(
      { title: card ? card.title : '', tone: 'mint', onBackdrop: close, cls: 'fxi-sheet' },
      card ? h('div', { class: 'fxi-art', 'aria-hidden': 'true' }, h('span', { class: 'fxi-pad' }, card.icon)) : null,
      card ? h('p', { class: 'pp-body fxi-body' }, card.body) : null,
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: close }, t('fxIntroOk')),
    )
    return {
      el: ui.el,
      show() {
        if (inGame) ctx.pauseGame(true)
      },
      destroy() {
        if (inGame) ctx.pauseGame(false)
      },
    }
  }
}
