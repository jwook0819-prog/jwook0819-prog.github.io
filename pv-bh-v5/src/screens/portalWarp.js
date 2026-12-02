// 차원 포탈로 빨려 들어가는 연출 (2026-11-20): 신전 포탈에 뛰어들면 화면 전체가 소용돌이로 말려 들어가며
// 하얗게 번쩍인 뒤(그 순간 onMid 로 다음 화면으로 갈아끼운다) 소용돌이가 걷히며 도착한 곳이 드러난다.
// 순수 CSS + DOM 연출이라 게임 상태·결제·광고와 무관하다. 움직임 줄이기 설정이면 연출 없이 바로 넘어간다.
import { h } from '../ui/dom.js?v=29'

const TOTAL_MS = 2100 // 말려 들어가기(0~1.5초) → 번쩍(1.5초) → 걷힘(1.5~2.1초)
const MID_MS = 1500

export function playPortalWarp(onMid) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    onMid()
    return
  }
  const screens = document.getElementById('screens')
  const streaks = Array.from({ length: 14 }, (_, i) => h('i', { class: 'pv-streak', style: `--a:${i * (360 / 14)}deg;--d:${(i % 5) * 0.08}s` }))
  const overlay = h('div', { class: 'portal-vortex' }, h('div', { class: 'pv-swirl' }), h('div', { class: 'pv-swirl pv-swirl2' }), ...streaks, h('div', { class: 'pv-core' }))
  document.body.append(overlay)
  void overlay.offsetWidth
  overlay.classList.add('go')
  if (screens) screens.classList.add('pv-suck') // 기존 화면이 포탈 쪽으로 작아지며 회전
  setTimeout(() => {
    onMid()
    if (screens) screens.classList.remove('pv-suck')
    overlay.classList.add('reveal')
  }, MID_MS)
  setTimeout(() => overlay.remove(), TOTAL_MS)
}
