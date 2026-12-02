// 팝업 공통 틀: 어두운 바탕(누르면 닫기) + 크림색 패널 + 위에 걸친 리본 제목
import { h } from './dom.js?v=24'

export function popupShell({ title, tone = 'mint', onBackdrop, cls = '' }, ...children) {
  const sheet = h('div', { class: `sheet ${cls}`.trim() }, title ? h('div', { class: `ribbon tone-${tone}` }, h('span', {}, title)) : null, ...children)
  const el = h('div', { class: 'popup-root' }, h('div', { class: 'backdrop', onclick: onBackdrop || null }), sheet)
  return { el, sheet }
}
