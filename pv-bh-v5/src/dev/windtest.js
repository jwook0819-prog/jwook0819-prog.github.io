// 개발 전용 (windtest.html): 돌풍 세기를 고정해 windFx 를 몇 초 돌린 뒤 멈춘다. 캡처 도구가 window.__windDone 을 기다린다.
// 파라미터: gust(0~1, 기본 1), ang(라디안, 기본 0.3 = 오른쪽 살짝 아래), secs(기본 1.6)
import { createWindFx } from './../visual/windFx.js?v=36'

const q = new URLSearchParams(location.search)
const gust = Number(q.get('gust') ?? 1)
const ang = Number(q.get('ang') ?? 0.3)
const secs = Number(q.get('secs') ?? 1.6)
const fx = createWindFx()
fx.mount(document.getElementById('app'))
const view = { gust, warn: 0, dx: Math.cos(ang), dz: Math.sin(ang), ang }
let t = 0
const dt = 1 / 60
// requestAnimationFrame 은 헤드리스에서 느릴 수 있어 시간을 직접 진행한다(결정적)
for (let i = 0; i < secs * 60; i++) {
  t += dt
  fx.update(view, t)
}
window.__windDone = true
