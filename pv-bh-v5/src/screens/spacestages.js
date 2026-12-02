// 행성별 스테이지 목록: 기존 나라 스테이지맵(screens/stagemap.js)과 "같은 디자인 언어"를 쓴다 —
// 2026-11-15 재설계: 전엔 밋밋한 카드+버튼 리스트였다("기존 방식을 참고해서 디자인해" 피드백 반영).
// stagemap.js 의 둥근 node(.node/.node-wrap)·출발 깃발(.n-flag)·별(.n-stars) 클래스를 그대로 재사용해
// 한 눈에 "같은 게임의 스테이지 선택 화면"으로 보이게 한다. 지금은 행성마다 스테이지가 1개뿐이라
// 길게 이어진 지그재그 길 대신, 가운데에 큰 보스급 노드 하나를 두고 그 행성 SVG 를 배경 워터마크로 깐다.
// 스테이지 카드 탭 → [시작] → game.api.begin(getSpaceStage(...), hooks) 직접 호출(app.js ctx.startSpaceStage, 9절 설계: 월드맵·나라 인프라를 건드리지 않는다)
import { h, icon, starsRow } from '../ui/dom.js?v=16'
import { t, pick } from '../ui/i18n.js?v=16'
import { pageHead } from '../ui/page.js?v=16'
import * as store from '../storage.js?v=16'
import { isUnlimited } from '../testMode.js?v=16'
import { SPACE_PLANETS, spaceStageCount, getSpaceStage } from '../stages/space.js?v=16'

const NS = 'http://www.w3.org/2000/svg'
// spacemap.js 의 PLANET_SYM 과 같은 행성 외형(배경 워터마크용, 살짝 더 단순화)
// 2026-11-15 QA: 투명도 0.2~0.35 라 스크린샷에서 거의 안 보인다는 지적 — 0.45~0.6 으로 올림 + CSS 쪽 크기도 키움
const BG_SYM = {
  moon: '<circle cx="24" cy="24" r="19" fill="#fff" fill-opacity="0.55"/><circle cx="16" cy="17" r="4.2" fill-opacity="0.4"/><circle cx="31" cy="27" r="5.2" fill-opacity="0.4"/>',
  mars: '<circle cx="24" cy="24" r="19" fill="#fff" fill-opacity="0.55"/><path d="M10 20c6-4 14-3 20 2 3 2 5 6 4 9-9 1-20-2-25-8-1-1 0-2 1-3z" fill-opacity="0.35"/>',
  saturn: '<ellipse cx="24" cy="25" rx="26" ry="7.5" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="3.4" transform="rotate(-18 24 25)"/><circle cx="24" cy="24" r="15" fill="#fff" fill-opacity="0.5"/>',
  jupiter: '<circle cx="24" cy="24" r="19" fill="#fff" fill-opacity="0.55"/><path d="M6 18h36M6 24h36M6 30h36" stroke="#fff" stroke-width="3" stroke-opacity="0.35"/><ellipse cx="30" cy="27" rx="5" ry="3" fill-opacity="0.4"/>',
}

export function spaceStagesScreen(ctx) {
  return ({ planet }) => {
    const meta = SPACE_PLANETS[planet]
    const head = pageHead(ctx, pick(meta.name), { tone: 'mint' })
    const bgWatermark = document.createElementNS(NS, 'svg')
    bgWatermark.setAttribute('class', 'sp-sl-bg')
    bgWatermark.setAttribute('viewBox', '0 0 48 48')
    bgWatermark.innerHTML = BG_SYM[planet] || ''
    const road = h('div', { class: 'sm-road sp-sl-road' }, bgWatermark)
    const scroll = h('div', { class: 'sm-scroll sp-sl-scroll' }, road)
    const root = h('div', { class: `pg pg-space-stages ${meta.theme}` }, head.el, scroll)

    let nodes = []

    function render() {
      road.replaceChildren(bgWatermark)
      nodes = []
      const n = spaceStageCount(planet)
      const starsArr = Array.from({ length: n }, (_, i) => store.spaceStars(planet, i + 1))
      // 열림 규칙 = 이전 스테이지 클리어(별 1개 이상) — stagemap.js 와 같은 규칙(2026-11-16 전엔 전부 'open'
      // 고정이라 20번(보스)까지 순서 없이 바로 들어갈 수 있던 버그를 고침)
      const open = (i) => isUnlimited() || i === 0 || starsArr[i - 1] > 0
      const curIdx = starsArr.findIndex((s, k) => open(k) && !(s > 0))
      const frontierIdx = curIdx < 0 ? n - 1 : curIdx
      for (let i = 0; i < n; i++) {
        const no = i + 1
        const st = getSpaceStage(planet, no)
        const stars = starsArr[i]
        const isOpen = open(i)
        const cleared = stars > 0
        const frontier = isOpen && i === frontierIdx
        const size = n === 1 ? 110 : st.boss ? 96 : 88
        const cls = ['node', !isOpen ? 'locked' : cleared ? 'cleared' : 'open', frontier ? 'frontier' : ''].filter(Boolean).join(' ')
        const btn = h(
          'button',
          { type: 'button', class: cls, style: `--s:${size}px`, 'aria-label': `${no} ${pick(st.name)}`, onclick: () => onNode(no, isOpen, btn) },
          h('span', { class: 'n-num num' }, String(no)),
          !isOpen ? icon('lock', 'n-lock') : null,
        )
        const wrap = h(
          'div',
          { class: 'node-wrap sp-sl-node-wrap', style: `left:50%;top:${120 + (n - 1 - i) * 160}px;--s:${size}px` },
          frontier ? h('div', { class: 'n-flag' }, h('span', {}, t('startBtn'))) : null,
          btn,
          h('div', { class: 'sp-sl-name' }, pick(st.name)),
          isOpen ? starsRow(stars, 'n-stars sp-sl-stars') : null,
        )
        road.append(wrap)
        nodes.push({ wrap, btn, no })
      }
      road.style.height = `${120 + (n - 1) * 160 + 140}px`
    }

    function onNode(no, isOpen, btn) {
      if (!isOpen) {
        btn.classList.remove('shake')
        void btn.offsetWidth
        btn.classList.add('shake')
        ctx.toast(t('stageLocked'))
        return
      }
      ctx.startSpaceStage(planet, no)
    }

    // 지금 도전할 스테이지(frontier)가 화면 가운데쯤 오도록 스크롤 — stagemap.js scrollToFrontier 와 같은 방식
    // 2026-11-16: 노드 배치를 나라 스테이지 길과 같이 "번호가 높을수록 위로" 뒤집어서, y 계산도 같이 뒤집는다
    function scrollToFrontier(smooth) {
      const n = spaceStageCount(planet)
      const starsArr2 = Array.from({ length: n }, (_, i) => store.spaceStars(planet, i + 1))
      let idx = starsArr2.findIndex((s) => s === 0)
      if (idx < 0) idx = starsArr2.length - 1
      const y = road.offsetTop + 120 + (n - 1 - idx) * 160
      const top = Math.max(0, Math.min(scroll.scrollHeight - scroll.clientHeight, y - scroll.clientHeight * 0.55))
      scroll.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    }

    return {
      el: root,
      show({ resumed } = {}) {
        render()
        head.cbar.update()
        scrollToFrontier(!!resumed)
        ctx.checkSpaceClear(planet) // 이 행성 보스를 막 처음 클리어했으면 정복 연출(2026-11-16 QA 추가)
      },
      relabel: () => {
        head.titleEl.textContent = pick(meta.name)
        render()
      },
      destroy() {
        head.cbar.destroy()
      },
    }
  }
}
