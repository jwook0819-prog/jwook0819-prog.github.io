// 플레이 중 목표 카드를 누르면 뜨는 상세 팝업: "어떤 인형을 몇 개 뽑는지" 큰 그림+이름으로 보여준다.
// game.js 의 HUD 칩은 작은 아이콘뿐이라 바쁘게 집는 동안 뭘 모으는지 헷갈린다는 피드백 반영(2026-11-16).
import { h } from '../ui/dom.js?v=37'
import { t, pick } from '../ui/i18n.js?v=37'
import { popupShell } from '../ui/popup.js?v=37'
import { PRODUCT_TYPES } from '../products.js?v=37'

export function stageGoalPopup(ctx) {
  return ({ rows, have, count, text, anyIcons }) => {
    const thumbs = ctx.bigThumbs()
    const bar = (h1, c1) => h('div', { class: 'qc-bar sg-bar' }, h('div', { class: 'qc-fill', style: `width:${Math.round((Math.min(h1, c1) / c1) * 100)}%` }), h('span', { class: 'qc-num num' }, `${Math.min(h1, c1)}/${c1}`))

    const body = rows
      ? // 종류가 정해진 목표(collect·goals): 인형마다 큰 그림 + 이름 + 진행
        h(
          'div',
          { class: 'sg-rows' },
          ...rows.map((r) => {
            const type = PRODUCT_TYPES[r.product]
            const done = r.have >= r.count
            return h(
              'div',
              { class: `sg-row${done ? ' done' : ''}` },
              h('img', { class: 'sg-thumb', src: thumbs[r.product], alt: '' }),
              h('div', { class: 'sg-row-main' }, h('div', { class: 'sg-row-name' }, pick(type.name)), bar(r.have, r.count)),
              done ? h('span', { class: 'qc-check big' }) : null,
            )
          }),
        )
      : // 종류가 정해지지 않은 목표(아무 인형·등급 이상·한 번에 여러 개): 이 스테이지에 나오는 인형 몇 종을 보기로 보여주고 설명 문구로 조건을 알려준다
        h(
          'div',
          { class: 'sg-any' },
          h('div', { class: 'sg-any-thumbs' }, ...anyIcons.map((id) => h('img', { class: 'sg-thumb sm', src: thumbs[id], alt: '' }))),
          h('p', { class: 'sg-any-text' }, text),
          bar(have, count),
        )

    const ui = popupShell(
      { title: t('sgTitle'), tone: 'mint', onBackdrop: () => ctx.nav.back(), cls: 'sg-sheet' },
      body,
      h('button', { type: 'button', class: 'btn btn-primary sg-close', onclick: () => ctx.nav.back() }, t('close')),
    )

    return {
      el: ui.el,
      show: () => ctx.pauseGame(true), // 팝업이 떠 있는 동안은 집게·타이머를 멈춘다(일시정지 팝업과 같은 방식)
      destroy: () => ctx.pauseGame(false),
    }
  }
}
