// 스테이지 길: 노드(나라별 스테이지 수 = 데이터 길이, 최대 20)가 지그재그 길로 이어진 세로 스크롤 화면. 없는 번호는 노드를 그리지 않는다.
// 노드 상태: 잠김(자물쇠) / 열림(금색, 통통) / 클리어(민트 + 별 0~3). 특별(special)·보스(마지막 번호)는 크게. 열림 규칙 = 이전 스테이지 클리어(별 1개 이상)
import * as store from '../storage.js?v=24'
import { h, icon, starsRow } from '../ui/dom.js?v=24'
import { t, pick } from '../ui/i18n.js?v=24'
import { createCurrencyBar } from '../ui/currency.js?v=24'
import { isUnlimited } from '../testMode.js?v=24'
import { stageCount, countryName } from '../stage.js?v=24'
import { isUnlocked, currentCountry } from '../world.js?v=24'
import { spaceGateProgress } from '../spaceGate.js?v=24'

// 노드 가로 위치(폭 비율). 앞 9개는 기존 배치 그대로, 10~20번은 같은 지그재그를 이어 간다. 마지막 노드(보스)는 항상 중앙
const XS = [0.3, 0.7, 0.32, 0.68, 0.5, 0.27, 0.7, 0.36, 0.5, 0.7, 0.3, 0.68, 0.34, 0.5, 0.27, 0.7, 0.32, 0.66, 0.5, 0.5]
const xRatio = (i, n) => (i === n - 1 && n > 1 ? 0.5 : XS[Math.min(i, XS.length - 1)])
const STEP = 126 // 노드 세로 간격(px)
const PAD_TOP = 70
const PAD_BOTTOM = 90
// 2026-12: 붐힐마을 지도는 노드가 빽빽하다는 지적 — 지도를 화면보다 크게(가로 940px 이상) 그려 세로 길이를 1600~2500px 로 늘리고,
//         스크롤에 맞춰 좌우로 살짝 따라가며(자동 팬) 길 위의 노드를 화면 가운데에 둔다
const BH_MIN_W = 940
const BH_MAX_W = 1400

// 붐힐마을 세로 맵(assets/boomhill/ui/stagemap-bg.png, 1024x1792) 위에 1~10 노드를 길을 따라 앉힌다.
// 길: 광장(위) → 놀이공원 → 리본 가게 → 간식집 → 부둣 → 해적선(아래). 값은 그림 기준 비율(left, top)
const BH_ASPECT = 1792 / 1024
const BH_POS = [
  [0.500, 0.113], // 1 붐힐 광장 분수
  [0.443, 0.199], // 2 광장 아래 길
  [0.400, 0.281], // 3 길 돌바닥
  [0.655, 0.331], // 4 놀이공원 아치
  [0.300, 0.399], // 5 리본 가게 앞
  [0.415, 0.462], // 6 길 가운데
  [0.560, 0.526], // 7 간식집(버거)
  [0.628, 0.606], // 8 나무 부둣
  [0.478, 0.700], // 9 해적선 갑판
  [0.444, 0.790], // 10 해골 동굴 (보스)
]

export function stageMapScreen(ctx) {
  // 데이터 초기화·해금권 환불 뒤에는 보고 있던 나라가 다시 잠겼을 수 있다 → 지금 열려 있는 나라로 바꾼다
  const fixLockedCountry = () => {
    if (!isUnlocked(ctx.country)) ctx.country = currentCountry()
  }
  return () => {
    fixLockedCountry()
    const cbar = createCurrencyBar({ inline: true })
    const title = h('div', { class: 'title-chip' }, pick(countryName(ctx.country)))
    const back = h('button', { type: 'button', class: 'icon-btn nav-btn', 'aria-label': t('back'), onclick: () => ctx.nav.back() }, icon('back'))
    // 상단 우측 세계지도 이동 버튼 (눈에 띄는 3D 아케이드 칩)
    const world = h('button', { type: 'button', class: 'sm-world-chip', 'aria-label': t('worldTitle'), onclick: () => ctx.nav.push('world', { fromMap: true }) },
      icon('globe'),
      h('span', {}, t('worldTitle'))
    )
    const portalChip = spaceGateProgress().open
      ? h('button', { type: 'button', class: 'sm-portal-chip', 'aria-label': t('templeName'), onclick: () => ctx.nav.push('secretStageModal') }, '🌀', h('span', {}, t('templeName')))
      : null
    const rightCluster = portalChip ? h('div', { class: 'sm-head-right' }, world, portalChip) : world
    const head = h('div', { class: 'sm-head' }, back, title, rightCluster)
    const road = h('div', { class: 'sm-road' })
    const scroll = h('div', { class: 'sm-scroll' }, road)
    const bh = ctx.country === 'boomhill'
    const root = h('div', { class: `smap${bh ? ' bh-map' : ''}`, 'data-country': ctx.country }, h('div', { class: 'sm-sky' }), head, h('div', { class: 'sm-coin' }, cbar.el), scroll)
    let N = stageCount(ctx.country) // 이 나라 스테이지 수 (데이터 길이). 길 높이·노드 수가 여기서 정해진다
    let H = 0
    let RW = 0 // 길 폭 (붐힐맵에서는 높이 = 폭 x 그림 비율)
    const setSize = (W) => {
      N = stageCount(ctx.country)
      if (bh) {
        const vw = scroll.clientWidth || W || 390
        RW = Math.max(BH_MIN_W, Math.min(BH_MAX_W, Math.max(vw, BH_MIN_W)))
        road.style.width = `${RW}px`
        // 화면이 지도보다 넓으면(데스크톱) 지도를 가운데로
        road.style.margin = vw > RW ? `0 0 0 ${Math.round((vw - RW) / 2)}px` : '0'
        H = Math.round(RW * BH_ASPECT)
      } else {
        if (W) RW = W
        H = PAD_TOP + (N - 1) * STEP + PAD_BOTTOM
      }
      road.style.height = `${H}px`
    }
    setSize()
    // 배경 그림은 문서 기준 상대 경로로 넣는다 (개발 서버·정적 프리뷰 둘 다 같은 경로)
    if (bh) road.style.backgroundImage = "url('./assets/boomhill/ui/stagemap-bg.png')"

    let nodes = []
    const pos = (i, W) => (bh
      ? { x: Math.round((BH_POS[Math.min(i, BH_POS.length - 1)][0]) * W), y: Math.round((BH_POS[Math.min(i, BH_POS.length - 1)][1]) * H) }
      : { x: Math.round(xRatio(i, N) * W), y: H - PAD_BOTTOM - i * STEP })

    function render(unlockingNo = 0) {
      const W0 = road.clientWidth || scroll.clientWidth || 390
      setSize(W0)
      const W = W0
      const stars = store.get().progress[ctx.country].stars
      const open = (i) => isUnlimited() || i === 0 || stars[i - 1] > 0 // 테스트 빌드: 전 스테이지 열림
      road.replaceChildren()

      // 배경 장식: 달과 구름 (붐힐맵은 그림이 배경이라 장식을 뺀다)
      root.dataset.country = ctx.country
      if (!bh) road.append(h('div', { class: 'deco moon' }), h('div', { class: 'deco cloud c1' }), h('div', { class: 'deco cloud c2' }), h('div', { class: 'deco cloud c3' }), h('div', { class: 'deco hill h1' }), h('div', { class: 'deco hill h2' }))

      // 길: 먼저 바깥 테두리 전부, 그 위에 안쪽 색 (이음새가 깔끔하게)
      const NS = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('class', 'sm-path')
      svg.setAttribute('width', W)
      svg.setAttribute('height', H)
      const segD = (i) => {
        const a = pos(i, W)
        const b = pos(i + 1, W)
        const m = (a.y - b.y) / 2
        return `M${a.x} ${a.y} C${a.x} ${a.y - m} ${b.x} ${b.y + m} ${b.x} ${b.y}`
      }
      const mk = (cls, i) => {
        const p = document.createElementNS(NS, 'path')
        p.setAttribute('d', segD(i))
        p.setAttribute('class', cls)
        p.setAttribute('pathLength', '1')
        return p
      }
      for (let i = 0; i < N - 1; i++) svg.append(mk('seg-outline', i))
      for (let i = 0; i < N - 1; i++) {
        const done = open(i + 1) // 다음 노드가 열렸으면 이 구간은 지나온 길
        const p = mk(`seg-fill${done ? ' done' : ''}${unlockingNo === i + 2 ? ' drawing' : ''}`, i)
        svg.append(p)
      }
      road.append(svg)

      // 말풍선 대상: 열림 여부와 무관하게 '별 0인 가장 작은 번호' 한 곳 (테스트 빌드에서 전부 열려도 하나만)
      const curIdx = stars.findIndex((s, k) => k < N && !(s > 0))
      const sizeOf = (k) => { const s = ctx.getStage(k + 1); return bh ? (s.boss ? 112 : s.special ? 96 : 82) : s.boss ? 96 : s.special ? 80 : 66 }
      // 말풍선 위치: 기본은 노드 위(노드 윗면에서 12px 띄움). 위쪽 노드/별과 겹치거나, 보스(왕관), 좌우 끝이면 옆으로
      const flagSide = (k) => {
        const stg = ctx.getStage(k + 1)
        const s = sizeOf(k)
        const p = pos(k, W)
        const FW = 64
        let above = !stg.boss && p.x - FW / 2 >= 6 && p.x + FW / 2 <= W - 6
        if (above && k + 1 < N) {
          const n = pos(k + 1, W)
          const s2 = sizeOf(k + 1)
          const hw = Math.max(s2 / 2, 36) + 4
          const nTop = n.y - s2 / 2
          const nBot = n.y + s2 / 2 + (open(k + 1) ? 26 : 6)
          const fTop = p.y - s / 2 - 12 - 27 - 7
          const fBot = p.y - s / 2
          if (Math.abs(p.x - n.x) < FW / 2 + hw && fTop < nBot && fBot > nTop) above = false
        }
        if (above) return ''
        const tagged = stg.special || stg.boss // 태그는 노드 오른쪽 위에 있으므로 왼쪽으로
        const leftRoom = p.x - s / 2 - 8 - FW
        const rightRoom = W - (p.x + s / 2 + 8 + FW)
        return tagged || leftRoom >= rightRoom ? 'side-l' : 'side-r'
      }

      nodes = []
      for (let i = 0; i < N; i++) {
        const no = i + 1
        const st = ctx.getStage(no)
        const p = pos(i, W)
        const isOpen = open(i)
        const cleared = stars[i] > 0
        const frontier = isOpen && i === curIdx
        const size = bh ? (st.boss ? 112 : st.special ? 96 : 82) : st.boss ? 96 : st.special ? 80 : 66
        const cls = ['node', st.boss ? 'boss' : '', st.special ? 'special' : '', !isOpen ? 'locked' : cleared ? 'cleared' : 'open', frontier ? 'frontier' : '', unlockingNo === no ? 'unlocking' : ''].filter(Boolean).join(' ')
        const btn = h(
          'button',
          { type: 'button', class: cls, 'aria-label': `${no} ${pick(st.name)}`, onclick: () => onNode(no, isOpen, btn) },
          h('span', { class: 'n-num num' }, String(no)),
          !isOpen ? icon('lock', 'n-lock') : null,
          st.boss ? icon('crown', 'n-crown') : null,
        )
        const wrap = h(
          'div',
          { class: 'node-wrap', style: `left:${p.x}px;top:${p.y}px;--s:${size}px` },
          frontier ? h('div', { class: `n-flag ${flagSide(i)}`.trim() }, h('span', {}, t('startBtn'))) : null,
          btn,
          isOpen ? starsRow(stars[i], 'n-stars') : null,
          st.special || st.boss ? h('div', { class: 'n-tag' }, st.boss ? t('boss') : t('special')) : null,
        )
        road.append(wrap)
        nodes.push({ wrap, btn, p })
      }
    }

    function onNode(no, isOpen, btn) {
      if (!isOpen) {
        btn.classList.remove('shake')
        void btn.offsetWidth
        btn.classList.add('shake')
        ctx.toast(t('stageLocked'))
        return
      }
      ctx.nav.push('start', { no })
    }

    // 지도가 화면보다 넓을 때: 지금 보고 있는 세로 위치의 노드가 화면 가운데 오도록 좌우로 부드럽게 따라간다
    let panT = -1
    function panTo(scrollTop) {
      if (!bh || !nodes.length) return
      const vw = scroll.clientWidth || 390
      if (RW <= vw + 2) { road.style.transform = ''; return }
      const cy = scrollTop + scroll.clientHeight * 0.52
      let x = nodes[0].p.x
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i].p
        const b = nodes[Math.min(i + 1, nodes.length - 1)].p
        if (cy >= a.y && cy <= b.y && b.y !== a.y) { x = a.x + ((cy - a.y) / (b.y - a.y)) * (b.x - a.x); break }
        if (cy > b.y) x = b.x
      }
      const target = Math.max(vw - RW, Math.min(0, Math.round(vw / 2 - x)))
      if (target === panT) return
      panT = target
      road.style.transform = `translateX(${target}px)`
    }
    const onScroll = () => panTo(scroll.scrollTop)
    scroll.addEventListener('scroll', onScroll, { passive: true })

    function scrollToFrontier(smooth) {
      const stars = store.get().progress[ctx.country].stars
      let idx = stars.findIndex((s, k) => k < N && s === 0)
      if (idx < 0) idx = N - 1
      const y = road.offsetTop + (nodes[idx] ? nodes[idx].p.y : H)
      const top = Math.max(0, Math.min(scroll.scrollHeight - scroll.clientHeight, y - scroll.clientHeight * 0.55))
      scroll.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    }

    let lastW = 0
    const onResize = () => {
      if (road.clientWidth && road.clientWidth !== lastW) {
        lastW = road.clientWidth
        render()
      }
    }
    window.addEventListener('resize', onResize)

    return {
      el: root,
      relabel() {
        title.textContent = pick(countryName(ctx.country))
        render()
      },
      show({ resumed }) {
        fixLockedCountry()
        title.textContent = pick(countryName(ctx.country))
        const unlocking = ctx.takeUnlock() // 방금 클리어해서 새로 열린 노드 번호 (없으면 0)
        lastW = road.clientWidth
        render(unlocking)
        cbar.update()
        scrollToFrontier(resumed && !!unlocking)
        panT = -1
        panTo(scroll.scrollTop)
        ctx.checkCountryClear() // 한국 보스를 막 클리어했으면 여권 도장 연출
      },
      destroy() {
        cbar.destroy()
        window.removeEventListener('resize', onResize)
        scroll.removeEventListener('scroll', onScroll)
      },
    }
  }
}
