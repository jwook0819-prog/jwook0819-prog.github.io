// 전시 공방 화면 (nav 'studio'): 수집한 인형과 블록을 쌓아 꾸미고, 자동 저장하고, 사진으로 남긴다.
// 저장은 별도 키(omg_village_v1) — 본 세이브·지갑·결제와 무관.
import { h } from '../ui/dom.js'
import { pageHead } from '../ui/page.js'
import { getLang } from '../ui/i18n.js'
import { PRODUCT_TYPES, PRODUCT_IDS } from '../products.js'
import { createStudio } from '../village/studio3d.js'
import { BLOCKS, load, save, createEmpty, score, blockCount, dollCount, GRID, MAX_H } from '../village/studioModel.js'
import { effectiveOwned, demoAll } from '../village/demoOwn.js'
import '../village/village.css'

const L = {
  ko: { title: '전시 공방', build: '🧱 쌓기', doll: '🧸 인형', erase: '🧹 지우기', rotate: '🔄 돌리기', photo: '📷', reset: '🗑', resetSure: '정말?', score: '전시 점수', blocks: '블록', dolls: '인형',
    empty: '아직 인형이 없어요. 인형뽑기방에서 인형을 모아 오세요!', eraseHint: '지울 블록이나 인형을 눌러요 (위에 쌓인 것도 함께 무너져요)', rotateHint: '인형을 눌러 90°씩 돌려요', hint: '끌어서 돌리고 · 모아서 확대 · 눌러서 놓기', saved: '사진을 저장했어요', demoAll: '데모: 모든 인형 3개씩' },
  en: { title: 'Display Atelier', build: '🧱 Build', doll: '🧸 Dolls', erase: '🧹 Erase', rotate: '🔄 Rotate', photo: '📷', reset: '🗑', resetSure: 'Sure?', score: 'Display score', blocks: 'Blocks', dolls: 'Dolls',
    empty: 'No dolls yet. Win some at the Claw Arcade!', eraseHint: 'Tap a block or doll to remove it (things above fall too)', rotateHint: 'Tap a doll to rotate 90°', hint: 'Drag to orbit · pinch to zoom · tap to place', saved: 'Photo saved', demoAll: 'Demo: 3 of every doll' },
}
const T = (k) => (L[getLang()] || L.ko)[k] || L.ko[k]
const dollName = (id) => (PRODUCT_TYPES[id].name[getLang()] || PRODUCT_TYPES[id].name.ko || id)

export function studioScreen(ctx) {
  return () => {
    const known = (id) => !!PRODUCT_TYPES[id]
    let state = load(undefined, effectiveOwned, known)
    if (!state) state = createEmpty()
    const head = pageHead(ctx, T('title'), { tone: 'gold', coinRight: true })
    const map = h('div', { class: 'st-map' })
    const scoreEl = h('div', { class: 'st-score' })
    const msg = h('div', { class: 'st-msg' })
    const photoBtn = h('button', { type: 'button', class: 'st-btn', 'aria-label': 'photo' }, T('photo'))
    const resetBtn = h('button', { type: 'button', class: 'st-btn', 'aria-label': 'reset' }, T('reset'))
    const side = h('div', { class: 'st-side' }, photoBtn, resetBtn)
    const pal = h('div', { class: 'st-pal' })
    const toolsDef = [['build', T('build')], ['doll', T('doll')], ['erase', T('erase')], ['rotate', T('rotate')]]
    const toolBtns = toolsDef.map(([id, label]) => h('button', { type: 'button', class: 'st-tool', 'data-tool': id, onclick: () => setTool(id) }, label))
    const tray = h('div', { class: 'st-tray' }, h('div', { class: 'st-tools' }, ...toolBtns), pal)
    const body = h('div', { class: 'st-body' }, map, scoreEl, side, msg, tray)
    const root = h('div', { class: 'pg st-pg' }, head.el, body)
    let st3 = null
    let tool = 'build'
    let blockId = BLOCKS[0].id
    let dollId = null
    let msgT = 0
    let resetT = 0
    const timers = []

    const toast = (s) => { msg.textContent = s; msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => msg.classList.remove('on'), 1800) }
    const gradeOf = (id) => PRODUCT_TYPES[id]?.grade || 1
    const ownedIds = () => PRODUCT_IDS.filter((id) => effectiveOwned(id) > 0).sort((a, b) => gradeOf(b) - gradeOf(a) || a.localeCompare(b))

    function renderScore() {
      scoreEl.innerHTML = ''
      scoreEl.append(h('div', {}, T('score'), ' ', h('b', {}, String(score(state, gradeOf)))), h('div', {}, `${T('blocks')} ${blockCount(state)} · ${T('dolls')} ${dollCount(state)}`))
      if (demoAll()) scoreEl.append(h('div', { style: 'font-size:10px;color:#7a4dff' }, T('demoAll')))
    }

    function renderPalette() {
      pal.innerHTML = ''
      if (tool === 'build') {
        for (const b of BLOCKS) {
          const it = h('button', { type: 'button', class: `st-item${b.id === blockId ? ' on' : ''}`, onclick: () => { blockId = b.id; st3 && st3.setBlock(b.id); renderPalette() } },
            h('span', { class: 'sw', style: `background:#${b.color.toString(16).padStart(6, '0')}${b.id === 'glass' ? ';opacity:.6' : ''}` }), h('i', {}, b.name[getLang()] || b.name.ko))
          pal.append(it)
        }
      } else if (tool === 'doll') {
        const ids = ownedIds()
        if (!ids.length) { pal.append(h('div', { class: 'st-empty', style: 'position:static;transform:none;width:100%' }, T('empty'))); return }
        const thumbs = (ctx.thumbs && ctx.thumbs()) || {}
        if (!dollId || !ids.includes(dollId)) { dollId = ids[0]; st3 && st3.setDoll(dollId) }
        for (const id of ids) {
          const left = effectiveOwned(id) - dollCount(state, id)
          const it = h('button', { type: 'button', class: `st-item${id === dollId ? ' on' : ''}${left <= 0 ? ' zero' : ''}`, 'aria-label': dollName(id), onclick: () => { dollId = id; st3 && st3.setDoll(id); renderPalette() } },
            thumbs[id] ? h('img', { src: thumbs[id], alt: '' }) : null, h('i', {}, thumbs[id] ? '' : dollName(id)), h('i', { class: 'cnt' }, String(Math.max(0, left))))
          pal.append(it)
        }
      } else {
        pal.append(h('div', { style: 'color:#fff;font-size:13px;font-weight:700;padding:10px 4px' }, tool === 'erase' ? T('eraseHint') : T('rotateHint')))
      }
    }

    function setTool(t) {
      tool = t
      toolBtns.forEach((b) => b.classList.toggle('on', b.dataset.tool === t))
      st3 && st3.setTool(t)
      renderPalette()
    }

    function changed() {
      save(state)
      renderScore()
      renderPalette()
    }

    photoBtn.addEventListener('click', () => {
      if (!st3) return
      try {
        const a = document.createElement('a')
        a.href = st3.screenshot()
        a.download = `omg-display-${Date.now()}.png`
        document.body.appendChild(a); a.click(); a.remove()
        toast(T('saved'))
      } catch (e) { console.warn('[studio] photo', e) }
    })
    resetBtn.addEventListener('click', () => {
      if (resetBtn.dataset.sure) {
        state = createEmpty(); save(state); resetBtn.dataset.sure = ''; resetBtn.textContent = T('reset')
        st3 && st3.refresh(); renderScore(); renderPalette()
        return
      }
      resetBtn.dataset.sure = '1'; resetBtn.textContent = T('resetSure')
      clearTimeout(resetT); resetT = setTimeout(() => { resetBtn.dataset.sure = ''; resetBtn.textContent = T('reset') }, 2500)
    })

    function init3D() {
      if (st3) return
      st3 = createStudio(map, { getState: () => state, ownedOf: effectiveOwned, onChange: changed, onMessage: toast })
      st3.setTool(tool); st3.setBlock(blockId); dollId && st3.setDoll(dollId)
      if (import.meta.env.DEV) { window.__st3 = st3; window.__studioState = () => state }
    }

    return {
      el: root,
      show() {
        init3D(); st3.setActive(true)
        // 다른 화면에서 돌아왔을 때 보유 수량이 바뀌었을 수 있어 규칙에 맞게 다시 정리
        state = load(undefined, effectiveOwned, known) || state
        st3.refresh()
        setTool(tool); renderScore()
        if (!timers.length) timers.push(setTimeout(() => toast(T('hint')), 400))
      },
      hide() { st3 && st3.setActive(false) },
      destroy() { clearTimeout(msgT); clearTimeout(resetT); timers.forEach(clearTimeout); head.cbar?.destroy?.(); st3 && st3.destroy(); st3 = null },
      get st3() { return st3 },
      get state() { return state },
    }
  }
}
