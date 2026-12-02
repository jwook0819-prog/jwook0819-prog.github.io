// 처음 가는 곳마다 한 번 뜨는 차근차근 안내(튜토리얼). 위쪽 카드 한 장 + [다음] / [건너뛰기].
// 단계마다: 3D 화살표 [나] · 목적지 불빛(beacon) · 화면 요소 반짝임(glow 선택자)을 같이 켤 수 있다.
// 본 것은 저장해 다시 안 뜬다. [?] 버튼으로 언제든 다시 볼 수 있다(force).
import { h } from '../ui/dom.js?v=24'
import * as store from '../storage.js?v=24'
import { GUIDES } from './guideData.js?v=24'

const KEY = 'guideSeen'
const seenMap = () => { const v = store.loadValue(KEY, {}); return v && typeof v === 'object' ? v : {} }
export const guideSeen = (key) => !!seenMap()[key]
export const markGuideSeen = (key) => { const m = seenMap(); if (!m[key]) { m[key] = 1; store.saveValue(KEY, m) } }

// host: 카드를 붙일 요소. api: { setYou(bool), setBeacon(id|null), lang() }
export function createGuide(host, api) {
  const card = h('div', { class: 'gd', hidden: true, role: 'dialog' })
  host.append(card)
  let cur = null, idx = 0, glowEl = []
  const T = (o) => (o && (o[api.lang()] || o.ko)) || ''
  const clearGlow = () => { glowEl.forEach((e) => e.classList.remove('gd-glow')); glowEl = [] }

  function render() {
    const steps = GUIDES[cur.key]
    const st = steps[idx]
    const lastStep = idx === steps.length - 1
    const en = api.lang() === 'en'
    clearGlow()
    if (st.glow) glowEl = [...document.querySelectorAll(st.glow)]
    glowEl.forEach((e) => e.classList.add('gd-glow'))
    api.setYou && api.setYou(!!st.you)
    api.setBeacon && api.setBeacon(st.beacon || null)
    const dots = h('div', { class: 'gd-dots' }, ...steps.map((_, i) => h('i', { class: i === idx ? 'on' : '' })))
    card.replaceChildren(
      h('div', { class: 'gd-head' }, h('span', { class: 'gd-ico' }, st.icon || '💡'), h('b', {}, T(st.title))),
      h('div', { class: 'gd-text' }, ...T(st.text).split('\n').map((ln) => h('p', {}, ln))),
      h('div', { class: 'gd-foot' }, dots,
        h('div', { class: 'gd-btns' },
          lastStep ? null : h('button', { type: 'button', class: 'gd-skip', onclick: () => finish(true) }, en ? 'Skip' : '건너뛰기'),
          h('button', { type: 'button', class: 'gd-next', onclick: next }, lastStep ? (T(st.last) || (en ? 'Got it' : '알겠어요')) : (en ? 'Next' : '다음')))))
    card.classList.toggle('top', st.pos === 'top') // 기본은 아래(캐릭터·건물이 보이는 위쪽을 가리지 않게). 아래쪽 요소를 반짝일 땐 위
    card.hidden = false
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop')
  }
  function next() { const steps = GUIDES[cur.key]; if (idx >= steps.length - 1) finish(false); else { idx++; render() } }
  function finish(skipped) {
    const key = cur && cur.key
    clearGlow()
    card.hidden = true
    api.setYou && api.setYou(false)
    // 끝났을 때 불빛을 남길지(예: 집 → 출구 불빛은 문으로 나갈 때까지 남긴다)는 호출한 쪽(onDone)이 정한다
    const done = cur && cur.onDone
    cur = null
    if (key) markGuideSeen(key)
    done && done({ key, skipped })
  }
  return {
    // key: GUIDES 키. force: 이미 봤어도 다시. onDone({key, skipped})
    start(key, { force = false, onDone } = {}) {
      if (!GUIDES[key] || (!force && guideSeen(key))) return false
      if (cur) finish(true)
      cur = { key, onDone }; idx = 0
      render()
      return true
    },
    active: () => !!cur,
    stop() { if (cur) { clearGlow(); card.hidden = true; api.setYou && api.setYou(false); api.setBeacon && api.setBeacon(null); cur = null } },
    destroy() { clearGlow(); card.remove() },
    relabel() { if (cur) render() },
  }
}
