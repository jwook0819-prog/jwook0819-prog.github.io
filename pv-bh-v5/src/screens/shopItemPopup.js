// 상점 캐릭터 탭의 아이템 상세 팝업 ('shopitem'). 위: 그 아이템을 입은 내 캐릭터 3D 미리보기(도감과 같은 공용 렌더러, 끌어서 돌리기)
//  아래: 이름·등급·가격 + [구매하기] / [장착하기]. 팝업을 닫으면 그리기 정지·렌더러 반납. 3D 를 못 쓰면 찍어 둔 정지 그림.

import * as THREE from 'three'
import { h, icon } from '../ui/dom.js?v=29'
import { t, pick } from '../ui/i18n.js?v=29'
import { popupShell } from '../ui/popup.js?v=29'
import * as store from '../storage.js?v=29'
import { AVATAR_ALL } from '../config.js?v=29'
import { SERVER_ON } from '../server/config.js?v=29'
import { GRADE_NAME, itemOf } from '../avatar/avatarData.js?v=29'
import { lookKey } from '../avatar/avatarLook.js?v=29'
import { cardState, previewWith, viewAvatar, purchaseInfo, purchase, wear, BUY_FAIL_KEY, BIG_PRICE } from '../avatar/tryon.js?v=29'

const SLOT_EMOJI = { hat: '🧢', top: '👕', bottom: '👖', shoes: '👟', acc: '🎒' }
const n = (v) => v.toLocaleString('en-US')
const VIEW_DEF = { y: 0.8, d: 5 } // 모자가 낮을 때(기본): 캐릭터를 크게
const FOV_HALF = Math.tan((24 / 2) * (Math.PI / 180))
// 입은 것의 맨 위(top)에 맞춰 카메라를 정한다: 키 큰 모자(마법사·왕관 등)도 위쪽 8% 여유로 다 들어온다
export function viewFor(top) {
  const bottom = -0.26
  const topM = top + 0.08 * (top - bottom)
  if (!(top > 0) || topM <= VIEW_DEF.y + FOV_HALF * VIEW_DEF.d) return VIEW_DEF
  const half = (topM - bottom) / 2
  return { y: bottom + half, d: half / FOV_HALF }
}

export function shopItemPopup(ctx) {
  return ({ id, goCoins, onChange }) => {
    const opts = { all: AVATAR_ALL, ignoreEnabled: AVATAR_ALL, serverOn: SERVER_ON }
    const it = itemOf(id)
    let open = true
    let view = VIEW_DEF
    let yaw = 0
    let dragging = false
    let lastX = 0
    let raf = 0
    let dirtyUntil = 0
    let viewer = null
    let lost = false
    let built = null
    let builtKey = ''
    let mods = null
    let celebrate = false
    let bought = false
    let token = 0
    let ro = null
    let snapP = null

    // ---------- 뼈대 ----------
    const fb = h('img', { class: 'sc-fb', alt: t('scPreviewAlt'), hidden: true, draggable: 'false' })
    const fbFace = h('span', { class: 'sc-fb-face', 'aria-hidden': 'true', hidden: true }, SLOT_EMOJI[it ? it.slot : 'hat'])
    const stage = h('div', { class: 'sc-stage' }, fb, fbFace)
    const info = h('div', { class: 'sc-pop-info' })
    const btns = h('div', { class: 'sc-pop-btns' })
    const ui = popupShell({ title: it ? pick(it.name) : '', tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'sc-pop' }, stage, info, btns)

    // ---------- 3D 미리보기 ----------
    const mode3d = () => !!viewer && !lost
    // 2026-12-03: 몸이 공식 3D GLB 라 build 가 비동기다
    const ensureMods = () => (mods ||= Promise.all([import('../visual/avatarVisual.js?v=29'), import('../visual/avatarBody.js?v=29')]).then(([v, b]) => ({ build: v.buildFromStateAsync, setExpression: b.setExpression })))
    const getSnap = () => (snapP ||= import('../visual/avatarSnap.js?v=29').then(({ sharedSnap }) => sharedSnap(() => ctx.avatarView())))
    function draw() {
      if (!built || !viewer || lost) return
      try { viewer.drawGroup(built.av, yaw, view) } catch (e) { console.warn('shopItem draw', e) }
    }
    function frame() {
      raf = 0
      if (!open || !mode3d()) return
      draw()
      if (dragging || performance.now() < dirtyUntil) raf = requestAnimationFrame(frame)
    }
    function kick(ms = 1000) {
      dirtyUntil = performance.now() + ms
      if (!raf && open && mode3d()) raf = requestAnimationFrame(frame)
    }
    function sizeCanvas() {
      if (!viewer) return
      const w = Math.round(stage.clientWidth)
      const hh = Math.round(stage.clientHeight)
      if (w > 20 && hh > 20 && (viewer.canvas.clientWidth !== w || viewer.canvas.clientHeight !== hh)) { viewer.resize(w, hh); kick() }
    }
    const evs = [
      ['pointerdown', (e) => { dragging = true; lastX = e.clientX; try { viewer.canvas.setPointerCapture(e.pointerId) } catch {} kick() }],
      ['pointermove', (e) => { if (!dragging) return; yaw += (e.clientX - lastX) * 0.012; lastX = e.clientX; kick() }],
      ['pointerup', () => { dragging = false; kick(300) }],
      ['pointercancel', () => { dragging = false }],
    ]
    const onLost = (e) => { e.preventDefault(); lost = true; showImgMode() }
    const onRestored = () => { lost = false; builtKey = ''; syncPreview() }
    function attachViewer() {
      viewer = ctx.getViewer ? ctx.getViewer() : null
      lost = false
      if (!viewer) return
      stage.insertBefore(viewer.canvas, stage.firstChild)
      for (const [k, f] of evs) viewer.canvas.addEventListener(k, f)
      viewer.canvas.addEventListener('webglcontextlost', onLost)
      viewer.canvas.addEventListener('webglcontextrestored', onRestored)
      sizeCanvas()
      if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(sizeCanvas); ro.observe(stage) }
    }
    function detachViewer() {
      if (ro) { ro.disconnect(); ro = null }
      if (!viewer) return
      for (const [k, f] of evs) viewer.canvas.removeEventListener(k, f)
      viewer.canvas.removeEventListener('webglcontextlost', onLost)
      viewer.canvas.removeEventListener('webglcontextrestored', onRestored)
      viewer.canvas.remove()
      viewer = null
    }
    function disposeBuilt() {
      if (built) { try { built.dispose() } catch {} built = null }
    }
    function showImgMode() {
      stage.classList.add('img')
      builtKey = ''
      syncPreview()
    }
    function syncPreview() {
      if (!open || !it) return
      const a = viewAvatar(store.get().avatar) // 만들기 전이면 기본 몸(속옷 차림)에 입혀 보여 준다. 구매 버튼은 없다
      const st = previewWith(a, id)
      const key = lookKey(st)
      if (key === builtKey) return
      builtKey = key
      const my = ++token
      if (mode3d()) {
        stage.classList.remove('img')
        fb.hidden = true; fbFace.hidden = true
        ensureMods().then(async (m) => {
          if (my !== token || !open || !mode3d()) return
          try {
            disposeBuilt()
            const b2 = await m.build(JSON.parse(JSON.stringify(st)))
            if (my !== token || !open) { try { b2.dispose() } catch {} ; return }
            built = b2
            try { built.av.updateMatrixWorld(true); view = viewFor(new THREE.Box3().setFromObject(built.av).max.y) } catch { view = VIEW_DEF }
            if (celebrate) {
              celebrate = false
              m.setExpression(built.av, 'happy')
              setTimeout(() => { if (built && open) { m.setExpression(built.av, 'smile'); kick(300) } }, 1600)
            }
            kick(1200)
          } catch (e) {
            console.warn('shopItem build', e)
            lost = true
            showImgMode()
          }
        })
      } else {
        stage.classList.add('img')
        getSnap().then((snap) => {
          if (my !== token) return
          if (!snap.supported()) { fb.hidden = true; fbFace.hidden = false; return }
          snap.request(JSON.parse(JSON.stringify(st)), 'front', (src) => {
            if (my !== token) return
            if (src) { fb.src = src; fb.hidden = false; fbFace.hidden = true } else { fb.hidden = true; fbFace.hidden = false }
          }, 256)
        }).catch(() => { fb.hidden = true; fbFace.hidden = false })
      }
    }

    // ---------- 아래쪽 정보·버튼 ----------
    const close = () => ctx.nav.back()
    const gradeName = it ? pick(GRADE_NAME[it.grade] || GRADE_NAME.common) : ''
    function failToast(r) {
      if (r.reason === 'coins') return ctx.toast(t('scNeedCoinsToast', { n: n(r.need) }))
      ctx.toast(t(BUY_FAIL_KEY[r.reason] || 'scBuyFail'))
    }
    function doBuy() {
      let r
      store.update((s) => { r = purchase(s, id, opts) })
      if (onChange) onChange()
      if (!r.ok) { render(); return failToast(r) }
      bought = true
      celebrate = true
      yaw = 0
      builtKey = ''
      ctx.toast(t('scBought', { name: pick(it.name) }))
      render()
      syncPreview()
      kick(1800)
    }
    function doWear() {
      store.update((s) => { wear(s, id) })
      if (onChange) onChange()
      ctx.toast(t('scWornToast', { name: pick(it.name) }))
      render()
    }
    function goCoinTab() {
      close()
      setTimeout(() => goCoins && goCoins(), 60)
    }
    function render() {
      if (!it) { info.replaceChildren(h('b', {}, t('scBuyFail'))); btns.replaceChildren(h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: close }, t('close'))); return }
      const s = store.get()
      const st = cardState(s, it, opts)
      const closeBtn = h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: close }, t('close'))
      const meta = h('div', { class: `sc-pop-meta g-${it.grade}` }, h('span', { class: 'sc-pop-grade' }, gradeName))
      const kids = [meta]
      const bs = []
      if (bought) {
        kids.push(h('b', { class: 'sc-pop-state done' }, t('scBoughtTitle')))
        bs.push(closeBtn)
      } else if (st === 'equipped') {
        kids.push(h('b', { class: 'sc-pop-state' }, t('scBarOwnedWorn')))
        bs.push(closeBtn)
      } else if (st === 'owned') {
        kids.push(h('b', { class: 'sc-pop-state' }, t('scBarOwned')))
        bs.push(closeBtn, h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: doWear }, t('scWearDo')))
      } else {
        const p = purchaseInfo(s, id, opts)
        kids.push(h('span', { class: 'sc-pop-price' }, icon('coin', 'sc-coinico'), h('span', { class: 'num' }, n(it.price))))
        if (!(s.avatar && s.avatar.made)) {
          kids.push(h('small', { class: 'sc-pop-note' }, t('scNeedMake'))) // 만들기 전: 안내 한 줄과 [닫기]만(여기서 캐릭터를 만들지 않는다)
          bs.push(closeBtn)
        } else if (p.ok) {
          if (it.price >= BIG_PRICE) kids.push(h('small', { class: 'sc-pop-note' }, t('scBigNote', { n: n(it.price) })))
          bs.push(closeBtn, h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: doBuy }, t('scBuyBtn')))
        } else if (p.reason === 'coins') {
          kids.push(h('small', { class: 'sc-pop-note' }, t('scNeedCoins', { n: n(p.need) })))
          bs.push(closeBtn, h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: goCoinTab }, t('scGoCoins')))
        } else {
          kids.push(h('small', { class: 'sc-pop-note' }, t(BUY_FAIL_KEY[p.reason] || 'scBuyFail')))
          bs.push(closeBtn)
        }
      }
      info.replaceChildren(...kids)
      btns.replaceChildren(...bs)
    }

    render()
    return {
      el: ui.el,
      show() {
        open = true
        builtKey = ''
        attachViewer()
        if (!viewer) showImgMode()
        syncPreview()
        kick(1500)
      },
      hide() {
        open = false
        token++
        cancelAnimationFrame(raf)
        raf = 0
        dragging = false
        disposeBuilt()
        detachViewer()
      },
      destroy() {
        this.hide()
      },
    }
  }
}
