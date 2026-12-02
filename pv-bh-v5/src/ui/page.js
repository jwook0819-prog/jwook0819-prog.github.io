// 전체 화면 페이지 공통 머리글: [뒤로] · 제목 칩 · 재화 바 줄 (퀘스트·도감·세계 지도·상점)
import { h, icon } from './dom.js?v=23'
import { t } from './i18n.js?v=23'
import { createCurrencyBar } from './currency.js?v=23'

export function pageHead(ctx, title, { tone = 'gold', right = null, coinRight = false } = {}) {
  const cbar = createCurrencyBar({ inline: true })
  const titleEl = h('div', { class: `title-chip pg-title tone-${tone}` }, title)
  const back = h('button', { type: 'button', class: 'icon-btn nav-btn', 'aria-label': t('back'), onclick: () => ctx.nav.back() }, icon('back'))
  // coinRight: 코인 칸을 둘째 줄이 아니라 제목줄 오른쪽 끝(뒤로가기 버튼 맞은편)에 둔다
  if (coinRight) {
    const el = h('div', { class: 'pg-head pg-head-coinright' }, h('div', { class: 'pg-bar' }, back, titleEl, h('div', { class: 'pg-coin-right' }, cbar.el)))
    return { el, cbar, titleEl }
  }
  const el = h('div', { class: 'pg-head' }, h('div', { class: 'pg-bar' }, back, titleEl, right || h('span', { class: 'pg-spacer' })), h('div', { class: 'pg-coin' }, cbar.el))
  return { el, cbar, titleEl }
}
