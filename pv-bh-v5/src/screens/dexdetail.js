// 도감 상세 시트: 3D 인형을 한 손가락 드래그로 돌려 보기(가만히 두면 천천히 자동 회전). 3D 는 전용 렌더러의 캔버스를 시트에 붙여 쓰고, 안 되면 썸네일 그림이 보인다. 이름·등급·한 줄 설명·획득 수·조각 티어(받기 버튼)·나오는 스테이지
import * as store from '../storage.js?v=36'
import { h } from '../ui/dom.js?v=36'
import { t, pick } from '../ui/i18n.js?v=36'
import { popupShell } from '../ui/popup.js?v=36'
import { PRODUCT_TYPES } from '../products.js?v=36'
import { stageCount } from '../stage.js?v=36'
import * as C from '../collection.js?v=36'
import { COUNTRY_ITEMS, SPACE_ITEMS } from '../collection.js?v=36'
import { COUNTRIES } from '../world.js?v=36'
import { SPACE_PLANET_IDS, spaceStageCount } from '../stages/space.js?v=36'
import { PRODUCT_DESC } from '../collection.js?v=36'
import { gradeTag, TIER_LETTER } from './dex.js?v=36'

// 3D 창 한 변 (CSS px). 작은 화면에서는 줄여 처음 열 때 아래 줄이 [닫기]에 가리지 않게 한다 (pages.css .dd-stage 의 --dd-size 와 같은 식)
const viewSize = () => Math.max(140, Math.min(250, Math.round((window.innerHeight || 640) - 420)))

export function dexDetailPopup(ctx) {
  return ({ id }) => {
    const type = PRODUCT_TYPES[id]
    const c = store.get().collection[id] || { count: 0, shards: 0 }
    const viewer = ctx.getViewer() // null 이면 썸네일만
    const canvas = viewer ? viewer.canvas : null
    const fallback = h('img', { class: 'dd-fallback', src: ctx.bigThumbs()[id], alt: '' }) // 3D 가 그려지기 전·실패했을 때 보이는 그림
    const stages = []
    // 2026-11-21: 우주 행성 인형을 누르면 팝업이 안 뜨던 버그 — COUNTRIES 에서만 찾다가 행성 인형은 못 찾아
    // .find(...).id 가 undefined.id 로 터져서 화면이 통째로 안 열렸다. 나라/행성 둘 다 찾아본다
    const planetId = SPACE_PLANET_IDS.find((p) => (SPACE_ITEMS[p] || []).includes(id))
    if (planetId) {
      for (let no = 1; no <= spaceStageCount(planetId); no++) {
        const st = ctx.getSpaceStage(no, planetId)
        if (st.layout.some((L) => L.id === id)) stages.push(st.displayId)
      }
    } else {
      const cid = COUNTRIES.find((c) => COUNTRY_ITEMS[c.id].includes(id))?.id
      for (let no = 1; cid && no <= stageCount(cid); no++) {
        const st = ctx.getStage(no, cid)
        if (st.layout.some((L) => L.id === id)) stages.push(st.displayId)
      }
    }

    // 조각 티어: 현재 티어, 진행 막대, 받기 버튼 (수령하면 다시 그린다)
    const tierBox = h('div', { class: 'dd-tier' })
    function renderTier() {
      const p = C.tierInfo(id)
      const pct = p.next ? Math.min(100, Math.round((p.shards / p.need) * 100)) : 100
      tierBox.className = `dd-tier${p.tier ? ` tier-${p.tier}` : ''}`
      const claimBtn = p.tier
        ? h('button', { type: 'button', class: `btn dd-tier-btn${p.claimable ? ' btn-primary' : ' btn-sub'}`, disabled: !p.claimable, onclick: onClaim }, p.claimable ? t('dexTierClaim', { n: p.pending }) : t('claimed'))
        : null
      tierBox.replaceChildren(
        h('div', { class: 'dd-tier-top' }, p.tier ? h('span', { class: 'dc-tier dd-tier-gem' }, TIER_LETTER[p.tier - 1]) : null, h('b', { class: 'dd-tier-name' }, p.tier ? t(`tier${p.tier}`) : t('tierNone')), claimBtn),
        h('div', { class: 'qc-bar dd-tier-bar' }, h('div', { class: 'qc-fill', style: `width:${pct}%` })),
        h('div', { class: 'dd-tier-txt num' }, p.next ? t('dexTierProg', { n: p.shards, m: p.need, tier: t(`tier${p.tier + 1}`) }) : `${t('dexShards', { n: p.shards })} · ${t('dexTierMax')}`),
      )
    }
    function onClaim() {
      const r = C.claimTier(id)
      if (r && r.full) return ctx.toast(t('dexTierFull'))
      if (r) {
        ctx.toast(t('dexTierGot', { tier: t(`tier${r.tier}`), n: r.reward }))
        document.dispatchEvent(new CustomEvent('dex-tier-claimed')) // 밑의 도감 카드 점 갱신
      }
      renderTier()
    }
    renderTier()

    const ui = popupShell(
      { title: pick(type.name), tone: 'mint', onBackdrop: () => ctx.nav.back(), cls: 'dd-sheet' },
      h('div', { class: 'dd-stage' }, fallback, h('div', { class: 'dd-hint' }, t('dexDragHint'))),
      h('div', { class: 'dd-tags' }, gradeTag(type.grade), h('span', { class: 'dd-own' }, t('dexOwned', { n: c.count })), h('span', { class: 'dd-own' }, t('dexShards', { n: c.shards }))),
      h('p', { class: 'dd-desc' }, pick(PRODUCT_DESC[id])),
      tierBox,
      h('div', { class: 'dd-rows' }, h('div', { class: 'dd-row' }, h('span', {}, t('dexWhere')), h('b', { class: 'num' }, stages.join(' · ')))),
      // 낮은 화면에서 시트가 스크롤돼도 [닫기]는 아래에 붙어 항상 닿는다
      h('div', { class: 'dd-foot' }, h('button', { type: 'button', class: 'btn btn-primary pp-btn dd-close', onclick: () => ctx.nav.back() }, t('close'))),
    )

    // 회전: 드래그하면 따라 돌고, 손을 떼면 천천히 자동 회전으로 돌아간다
    let yaw = -0.35
    let dragging = false
    let lastX = 0
    let raf = 0
    let lastT = 0
    const down = (e) => {
      dragging = true
      lastX = e.clientX
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {
        // 포인터 캡처를 못 써도 드래그는 동작
      }
    }
    const move = (e) => {
      if (!dragging) return
      yaw += (e.clientX - lastX) * 0.012
      lastX = e.clientX
    }
    const up = () => (dragging = false)
    const evs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]
    let stageEl = null
    function attach() {
      if (!viewer || canvas.parentNode === stageEl) return
      viewer.resize(viewSize())
      stageEl.insertBefore(canvas, stageEl.firstChild) // 썸네일 그림 위에 덮는다
      for (const [n, f] of evs) canvas.addEventListener(n, f)
    }
    function detach() {
      if (!viewer) return
      for (const [n, f] of evs) canvas.removeEventListener(n, f)
      canvas.remove()
    }

    function frame(now) {
      const dt = Math.min(0.1, (now - lastT) / 1000 || 0)
      lastT = now
      if (!dragging) yaw += dt * 0.6
      if (viewer) viewer.draw(id, yaw)
      raf = requestAnimationFrame(frame)
    }

    return {
      el: ui.el,
      show() {
        stageEl = ui.el.querySelector('.dd-stage')
        attach()
        lastT = performance.now()
        if (!raf) raf = requestAnimationFrame(frame)
      },
      hide() {
        cancelAnimationFrame(raf)
        raf = 0
      },
      destroy() {
        cancelAnimationFrame(raf)
        raf = 0
        detach()
        // 2026-12-03: 이 시트를 닫으면 3D 뷰어의 WebGL 컨텍스트를 돌려준다 (게임 화면과 동시에 들고 있다가
        // 스테이지 입장 때 컨텍스트가 끊기는 원인). 다음에 열면 새로 만든다.
        ctx.releaseViewer?.()
      },
    }
  }
}
