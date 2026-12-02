// 마을·전시 공방 개발 하니스 (village.html). 진짜 createNav + 진짜 village/studio 화면. 그 밖의 화면은 자리표시.
// import '../style.css'
// import '../app.css'
// import '../pages.css'
import { createNav } from '../ui/nav.js'
import { h } from '../ui/dom.js'
import { villageScreen } from '../screens/village.js'
import { studioScreen } from '../screens/studio.js'

const nav = createNav(document.getElementById('screens'))
const ctx = { nav, toast: (m) => console.log('[toast]', m), thumbs: () => ({}), bigThumbs: () => ({}) }
const placeholder = (label) => () => {
  const back = h('button', { type: 'button', class: 'btn btn-primary', style: 'margin-top:24px', onclick: () => nav.back() }, '← 마을로')
  return { el: h('div', { class: 'pg', style: 'align-items:center;justify-content:center;background:#fff6e5;text-align:center' }, h('h2', {}, `기존 화면: ${label}`), h('p', {}, '(앱에서는 여기서 기존 도감·시작·캐릭터·상점 화면이 열립니다)'), back) }
}
nav.register('village', { kind: 'screen', create: villageScreen(ctx) })
nav.register('studio', { kind: 'screen', create: studioScreen(ctx) })
for (const [n, l] of [['dex', '도감'], ['stagemap', '게임 시작(스테이지 선택)'], ['charpage', '캐릭터(옷·집게)'], ['shop', '상점']]) nav.register(n, { kind: 'screen', create: placeholder(l) })
window.__nav = nav
window.__ctx = ctx
nav.boot('village')
