// 세계 지도: 국경선 없는 섬 5개(나라 테마 색 + 간단한 상징, 국기 아님). 한국만 열림, 다음 나라는 앞 나라 클리어 시 해금.
// 열린 섬 탭 → 한국은 스테이지 길, 그 밖은 "곧 열려요" 시트. 잠긴 섬 탭 → 잠김 안내.
// 지도는 지구처럼 좌우로 무한 순환한다: 지도 3장(왼·가운데·오른)을 이어 붙인 띠(.wm-strip)를 transform 으로 움직이고,
// 가로 위치 offX 는 제한 없이 늘어나며 화면에는 offX % MAP_W 만 쓴다(그래서 어느 쪽으로든 계속 이동). 세로(offY)만 범위 제한.
// 나라 해금 연출: 나라 클리어 직후 이 화면이 unlock 값과 함께 열리면, 비행기가 앞 나라 → 새 나라로 항로를 따라 날고 도착하면 섬이 열린다.
import * as store from '../storage.js'
import { h, icon } from '../ui/dom.js'
import { t, pick } from '../ui/i18n.js'
import { pageHead } from '../ui/page.js'
import { COUNTRIES, countryIndex, isUnlocked, isCleared, currentCountry } from '../world.js'
import { nextCountry } from '../fxIntro.js'
import { TEST_MODE } from '../testMode.js'
import { ENT_UNLOCK } from '../iapConfig.js'
import { MAP_W, MAP_H, LATLON, SUPPORT_LATLON, LAND_PATHS, project } from '../worldmapData.js'
import { getSupport, markSupportSeen } from '../iap.js'

// 섬 상징 (48x48, 외곽선 네이비 3D 토이 랜드마크)
const SYM = {
  boomhill: '<circle cx="24" cy="24" r="14" fill="#1d88e8" stroke="#2b1e4a" stroke-width="2"/><path d="M16 24 Q24 16 32 24" stroke="#fff" stroke-width="2" fill="none"/>',
  korea: '<path d="M4 25c10-8 30-8 40 0l-2 5c-8-4-28-4-36 0z" fill="#2b1e4a"/><path d="M8 23c8-5 24-5 32 0l-1.5 3.5c-6-3-22-3-29 0z" fill="#3fc9a8"/><rect x="12" y="27" width="4" height="12" rx="1" fill="#e05353" stroke="#2b1e4a" stroke-width="1.8"/><rect x="32" y="27" width="4" height="12" rx="1" fill="#e05353" stroke="#2b1e4a" stroke-width="1.8"/><rect x="19" y="30" width="10" height="9" rx="1" fill="#fff6e5" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="34" cy="11" r="5" fill="#ffc93c" stroke="#2b1e4a" stroke-width="2"/>', // 경복궁 기와 한옥 마루 + 단청 기둥 + 보름달
  japan: '<path d="M12 36L24 16l12 20z" fill="#e8f3ff" stroke="#2b1e4a" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 23l4-7 4 7-2 1-2-1.5-2 1.5z" fill="#ffffff"/><path d="M7 18h34M10 22h28M15 18v22M33 18v22" stroke="#ff4d4d" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="9" r="4.5" fill="#ff3b56"/>', // 후지산 설경 + 붉은 신사 도리이 (Torii Gate) + 붉은 해
  france: '<path d="M24 6l3.5 13h5L39 42h-6L24 29l-9 13H9l6.5-23h5z" fill="#ffe9c4" stroke="#2b1e4a" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 26h16M19 19h10M24 29v-5" stroke="#2b1e4a" stroke-width="2"/><circle cx="24" cy="6" r="2.2" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.5"/>', // 3단 입체 에펠탑
  usa: '<rect x="6" y="20" width="10" height="22" rx="2" fill="#d9e6f7" stroke="#2b1e4a" stroke-width="2"/><rect x="18" y="10" width="12" height="32" rx="2" fill="#ffffff" stroke="#2b1e4a" stroke-width="2"/><rect x="32" y="16" width="10" height="26" rx="2" fill="#d9e6f7" stroke="#2b1e4a" stroke-width="2"/><path d="M24 5v5M18 10h12" stroke="#2b1e4a" stroke-width="2" stroke-linecap="round"/><polygon points="24,1 25.5,4 29,4.5 26.5,7 27,10.5 24,9 21,10.5 21.5,7 19,4.5 22.5,4" fill="#ffc93c"/>', // 엠파이어 스테이트 빌딩 + 첨탑 + 골드 스타
  brazil: '<path d="M24 16v24M11 22h26" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><path d="M24 16v24M11 22h26" stroke="#2b1e4a" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="12" r="3.5" fill="#ffffff" stroke="#2b1e4a" stroke-width="2"/><ellipse cx="24" cy="41" rx="14" ry="4" fill="#3fc97a" stroke="#2b1e4a" stroke-width="2"/>', // 코르코바두 언덕의 거대 구원의 예수상
  australia: '<path d="M11 38c2-12 8-18 15-18-2 8-1 14 3 18z" fill="#ffffff" stroke="#2b1e4a" stroke-width="2" stroke-linejoin="round"/><path d="M19 38c3-16 11-22 20-21-3 10-1 16 3 21z" fill="#f0f5fc" stroke="#2b1e4a" stroke-width="2" stroke-linejoin="round"/><ellipse cx="24" cy="40" rx="18" ry="3.5" fill="#4d96ff" stroke="#2b1e4a" stroke-width="1.8"/>', // 시드니 오페라 하우스 화이트 조개 셸
  newzealand: '<rect x="15" y="10" width="18" height="30" rx="4" fill="#8f5e3e" stroke="#2b1e4a" stroke-width="2.2"/><ellipse cx="20" cy="18" rx="2.5" ry="1.5" fill="#2fc4bb"/><ellipse cx="28" cy="18" rx="2.5" ry="1.5" fill="#2fc4bb"/><path d="M20 28q4 3 8 0" stroke="#ffc93c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M15 23h18M15 33h18" stroke="#2b1e4a" stroke-width="1.5"/>', // 마오리 토템 마스크 조각
  canada: '<path d="M24 7l3 6 6-1-4 6 5 4-7 2 2 7-5-3-5 3 2-7-7-2 5-4-4-6 6 1z" fill="#ff4d4d" stroke="#2b1e4a" stroke-width="2" stroke-linejoin="round"/><rect x="22.5" y="31" width="3" height="9" rx="1" fill="#8f5e3e" stroke="#2b1e4a" stroke-width="1.6"/>', // 캐나다 메이플 붉은 단풍잎
  sponsor: '<path d="M14 8h20v10c0 8-5 13-10 13S14 26 14 18z" fill="#ffc93c" stroke="#2b1e4a" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 12H8c0 6 3 9 6 10M34 12h6c0 6-3 9-6 10" fill="none" stroke="#2b1e4a" stroke-width="2" stroke-linecap="round"/><rect x="19" y="31" width="10" height="5" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.8"/><rect x="14" y="36" width="20" height="5" rx="1.5" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.8"/><polygon points="24,14 25.5,17 29,17.5 26.5,19.5 27,23 24,21 21,23 21.5,19.5 19,17.5 22.5,17" fill="#ffffff"/>', // 빛나는 골드 챔피언 트로피
}

// 각 나라 대표 인형 미니어처 팝 배지 (24x24)
const DOLL_SYM = {
  korea: '<ellipse cx="12" cy="12" rx="9" ry="8.5" fill="#fcfaff" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="5" cy="5" r="3.2" fill="#d9c4ff" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="19" cy="5" r="3.2" fill="#d9c4ff" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="9" cy="11.5" r="1.2" fill="#2b1e4a"/><circle cx="15" cy="11.5" r="1.2" fill="#2b1e4a"/><ellipse cx="12" cy="13.8" rx="2" ry="1.2" fill="#ff7a9c"/><circle cx="6.5" cy="13.5" r="1.4" fill="#ffb4c8"/><circle cx="17.5" cy="13.5" r="1.4" fill="#ffb4c8"/>', // 몽글곰
  japan: '<ellipse cx="12" cy="12.5" rx="9" ry="8" fill="#fffdfa" stroke="#2b1e4a" stroke-width="1.8"/><polygon points="4,7 7,1 10,6" fill="#fffdfa" stroke="#2b1e4a" stroke-width="1.6"/><polygon points="20,7 17,1 14,6" fill="#fffdfa" stroke="#2b1e4a" stroke-width="1.6"/><polygon points="5.5,6 7,2.5 8.5,5.5" fill="#ff7a9c"/><polygon points="18.5,6 17,2.5 15.5,5.5" fill="#ff7a9c"/><circle cx="8.5" cy="11.5" r="1.2" fill="#2b1e4a"/><circle cx="15.5" cy="11.5" r="1.2" fill="#2b1e4a"/><ellipse cx="12" cy="13.2" rx="1.5" ry="1" fill="#ff4d6d"/><circle cx="12" cy="19.5" r="2" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.2"/>', // 복냥이(마네키네코)
  france: '<rect x="3" y="5" width="18" height="6.5" rx="3.2" fill="#ff7da7" stroke="#2b1e4a" stroke-width="1.8"/><rect x="5" y="11" width="14" height="2.8" rx="1.4" fill="#ffffff" stroke="#2b1e4a" stroke-width="1.2"/><rect x="3" y="13.5" width="18" height="6.5" rx="3.2" fill="#ff7da7" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="8" cy="8" r="1" fill="#2b1e4a"/><circle cx="16" cy="8" r="1" fill="#2b1e4a"/><circle cx="6" cy="9.5" r="1.2" fill="#ffb4c8"/><circle cx="18" cy="9.5" r="1.2" fill="#ffb4c8"/>', // 마카롱
  usa: '<circle cx="12" cy="12" r="9" fill="#eaf2ff" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="5" cy="5" r="3" fill="#ff8a4c" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="19" cy="5" r="3" fill="#ff8a4c" stroke="#2b1e4a" stroke-width="1.5"/><rect x="6" y="8" width="12" height="7" rx="3.5" fill="#4d96ff" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="9.5" cy="11.5" r="1" fill="#ffffff"/><circle cx="14.5" cy="11.5" r="1" fill="#ffffff"/>', // 아스트로베어
  brazil: '<ellipse cx="12" cy="12" rx="8.5" ry="8.5" fill="#2b1e4a"/><circle cx="12" cy="12" r="7.5" fill="#3fc97a"/><path d="M11 7c4-1 9 1 11 5-2 3-6 4-11 3z" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="8" cy="10" r="1.5" fill="#ffffff"/><circle cx="8" cy="10" r="0.8" fill="#2b1e4a"/>', // 투칸
  australia: '<ellipse cx="12" cy="13" rx="8" ry="7.5" fill="#c4cad4" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="4" cy="7" r="4" fill="#a8b0c0" stroke="#2b1e4a" stroke-width="1.6"/><circle cx="20" cy="7" r="4" fill="#a8b0c0" stroke="#2b1e4a" stroke-width="1.6"/><circle cx="4" cy="7" r="2" fill="#f0f2f5"/><circle cx="20" cy="7" r="2" fill="#f0f2f5"/><ellipse cx="12" cy="13" rx="2.4" ry="3.2" fill="#2b1e4a"/><circle cx="8" cy="11.5" r="1" fill="#2b1e4a"/><circle cx="16" cy="11.5" r="1" fill="#2b1e4a"/>', // 코알라
  newzealand: '<circle cx="12" cy="13" r="8.5" fill="#b07d56" stroke="#2b1e4a" stroke-width="1.8"/><path d="M7 13L1 18" stroke="#ffc93c" stroke-width="2" stroke-linecap="round"/><circle cx="9.5" cy="11" r="1.2" fill="#2b1e4a"/>', // 키위새
  canada: '<ellipse cx="12" cy="12.5" rx="8.5" ry="8" fill="#945d3d" stroke="#2b1e4a" stroke-width="1.8"/><circle cx="5" cy="6" r="2.8" fill="#704226" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="19" cy="6" r="2.8" fill="#704226" stroke="#2b1e4a" stroke-width="1.5"/><circle cx="8.5" cy="11" r="1.2" fill="#2b1e4a"/><circle cx="15.5" cy="11" r="1.2" fill="#2b1e4a"/><rect x="10.5" y="14" width="3" height="3" rx="0.5" fill="#ffffff" stroke="#2b1e4a" stroke-width="1"/>', // 비버
  sponsor: '<rect x="4" y="8" width="16" height="12" rx="2.5" fill="#ffc93c" stroke="#2b1e4a" stroke-width="1.8"/><rect x="3" y="5" width="18" height="4" rx="1.5" fill="#ff5d8f" stroke="#2b1e4a" stroke-width="1.6"/><rect x="10.5" y="5" width="3" height="15" fill="#ff5d8f"/><circle cx="12" cy="4" r="2" fill="#ff5d8f" stroke="#2b1e4a" stroke-width="1.2"/>', // 선물상자
}

const LOCKED_DOLL_SYM = '<circle cx="12" cy="12" r="9" fill="#3a2a5e" stroke="#2b1e4a" stroke-width="1.8"/><text x="12" y="16.5" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="900" fill="#a694d4">?</text>'

const NS = 'http://www.w3.org/2000/svg'
const mod = (a, b) => ((a % b) + b) % b

// 섬 상징 SVG (innerHTML 은 SVG 이름공간을 못 얻으므로 만들어서 붙인다)
function symbol(id) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'isl-sym')
  svg.setAttribute('viewBox', '0 0 48 48')
  svg.innerHTML = SYM[id]
  return svg
}

// 각 나라 대표 인형 미니어처 팝 배지
function dollBadge(id, closed) {
  const wrap = h('div', { class: `isl-doll-pop ${closed ? 'locked' : 'open'}` })
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'isl-doll-sym')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.innerHTML = closed ? LOCKED_DOLL_SYM : (DOLL_SYM[id] || LOCKED_DOLL_SYM)
  wrap.append(svg)
  return wrap
}

// 비행기 (오른쪽을 향한 모양, 40x40)
function planeSvg(special = false) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'wm-plane-svg')
  svg.setAttribute('viewBox', '0 0 40 40')
  const body = `<path d="M3 20l5-3h9L12 5h5l11 12h8c3 0 4 2 4 3s-1 3-4 3h-8L17 35h-5l5-12H8z" fill="${special ? '#ffd95a' : '#fff'}" stroke="#2b1e4a" stroke-width="2.4" stroke-linejoin="round"/>`
  // 특별 비행기(후원자의 섬 행): 금색 몸체 + 꼬리의 분홍 하트
  svg.innerHTML = special ? body + '<path d="M9 20c-3-2.4-4-4.6-2.2-5.6 1.2-.6 2.2 0 2.2 1 0-1 1-1.6 2.2-1 1.8 1 .8 3.200-2.200 5.6z" fill="#ff6f9c" stroke="#2b1e4a" stroke-width="1.3" stroke-linejoin="round"/>' : body
  return svg
}

// 나라 i → i+1 항로 기하: 가로는 날짜변경선을 넘더라도 짧은 쪽(±MAP_W/2 이내)으로 이어지게 x2 를 보정한다. 제어점은 위로 볼록
const PT = {}
for (const c of COUNTRIES) if (LATLON[c.id]) PT[c.id] = project(...LATLON[c.id])
PT.sponsor = project(...SUPPORT_LATLON)
function routeGeom(i) {
  return geomBetween(PT[COUNTRIES[i].id], PT[COUNTRIES[i + 1].id])
}
function geomBetween([x1, y1], [x2r, y2]) {
  let dx = x2r - x1
  if (dx > MAP_W / 2) dx -= MAP_W
  else if (dx < -MAP_W / 2) dx += MAP_W
  const x2 = x1 + dx
  const dist = Math.hypot(dx, y2 - y1)
  return { x1, y1, x2, y2, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 - dist * 0.22 }
}
const bez = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c
const bezD = (a, b, c, u) => 2 * (1 - u) * (b - a) + 2 * u * (c - b)

const SHORT_ROUTE_PX = 200 // 이보다 가까우면 직선 대신 큰 원을 한 바퀴 돌고 내려앉는다
const smooth = (u) => u * u * (3 - 2 * u)

// 항로 함수: u(0~1) → { x, y, cx, cy } (cx, cy 는 카메라가 따라갈 점). 먼 나라는 위로 볼록한 곡선, 가까우면 루프(한 바퀴).
function makeFlight(g) {
  const dx = g.x2 - g.x1
  const dy = g.y2 - g.y1
  const dist = Math.hypot(dx, dy)
  if (dist >= SHORT_ROUTE_PX) {
    return {
      ms: dist > 600 ? 3300 : 2900,
      at(u) {
        const e = smooth(u)
        const x = bez(g.x1, g.cx, g.x2, e)
        const y = bez(g.y1, g.cy, g.y2, e)
        return { x, y, cx: x, cy: y }
      },
    }
  }
  const vx = dist > 1 ? dx / dist : 1
  const vy = dist > 1 ? dy / dist : 0
  // 루프는 진행 방향의 위쪽(화면 y 가 작은 쪽)으로 돈다. 지도 위·아래 밖으로 나가면 반대쪽/작은 반지름
  let R = 80
  let sgn = 1
  const nUp = [vy, -vx] // 진행 방향의 수직 (한쪽)
  if (nUp[1] > 0) sgn = -1
  const bounds = (r, s) => {
    const nx = nUp[0] * s
    const ny = nUp[1] * s
    const ys = [g.y1 + ny * 2 * r, g.y2 + ny * 2 * r, g.y1 - 14, g.y2 - 14]
    return Math.min(...ys) > 20 && Math.max(...ys) < MAP_H - 20 && nx === nx
  }
  while (R > 40 && !bounds(R, sgn)) {
    if (bounds(R, -sgn)) { sgn = -sgn; break }
    R -= 10
  }
  const nx = nUp[0] * sgn
  const ny = nUp[1] * sgn
  return {
    ms: 3200,
    at(u) {
      const e = smooth(u)
      const ph = Math.PI * 2 * u
      const along = R * Math.sin(ph)
      const side = R * (1 - Math.cos(ph))
      const bx = g.x1 + dx * e
      const by = g.y1 + dy * e
      return { x: bx + vx * along + nx * side, y: by + vy * along + ny * side, cx: bx + nx * side * 0.5, cy: by + ny * side * 0.5 }
    },
  }
}

export function worldScreen(ctx) {
  return ({ fromMap = false, unlock = '' } = {}) => {
    const head = pageHead(ctx, t('worldTitle'), { tone: 'sky' })
    const area = h('div', { class: 'wm-area' })
    const strip = h('div', { class: 'wm-strip', style: `width:${MAP_W * 3}px;height:${MAP_H}px` })
    area.append(strip)
    // 다음 나라 예고(잠김 카드): 아직 지도에 없는 다음 나라 하나를 "곧 출발"로. 날짜는 약속하지 않는다 (fxIntro.js NEXT_COUNTRIES)
    const next = nextCountry(COUNTRIES.map((c) => c.id))
    if (next) area.append(h('div', { class: 'wm-next' }, icon('lock'), h('div', {}, h('small', {}, t('worldNextTitle')), h('b', {}, pick(next.name)), h('span', { class: 'wm-next-tag' }, t('worldNextTag')))))
    const root = h('div', { class: 'pg pg-world' }, h('div', { class: 'wm-waves' }), head.el, area)
    const timers = []

    // ---- 보기 위치 ----
    let offX = 0 // 화면 왼쪽 가장자리의 지도 x (제한 없음, 순환)
    let offY = 0 // 세로는 범위 제한
    let inited = false
    let flying = false
    let flightDone = false // 연출 1회만
    let plane = null // { el, g, t0, ... }
    let landId = '' // 지금 비행이 도착할 곳(후원자의 섬이면 'sponsor', 아니면 uid)
    let onLand = null // 비행이 끝나면 실행(섬 탭으로 간 경우 트로피 진열장 열기)
    let flightSpecial = false
    let raf = 0

    const yRange = () => {
      const ch = area.clientHeight
      if (MAP_H <= ch) { const m = (MAP_H - ch) / 2; return [m, m] } // 지도가 더 작으면 가운데 고정
      return [0, MAP_H - ch]
    }
    function applyView() {
      const [lo, hi] = yRange()
      offY = Math.min(hi, Math.max(lo, offY))
      const sx = MAP_W + mod(offX, MAP_W) // 가운데 장 기준 (MAP_W ~ 2*MAP_W): 좌우로 최소 한 장 분량의 여유
      strip.style.transform = `translate3d(${-sx}px,${-offY}px,0)`
      if (plane) {
        // 지도 좌표 → 띠 좌표: x + shift (offX 가 한 장 폭을 넘어 돌아도 같은 변환)
        const shift = sx - offX
        plane.el.style.left = `${plane.x + shift}px`
        plane.el.style.top = `${plane.y}px`
        plane.el.style.setProperty('--rot', `${plane.rot}deg`)
        plane.el.style.setProperty('--sc', plane.sc.toFixed(3))
        plane.trail.style.transform = `translate3d(${shift}px,0,0)`
      }
    }
    const panBy = (dx, dy) => { offX += dx; offY += dy; applyView() }

    // ---- 지도 이동: 앱 전체가 touch-action:none 이라 스크롤을 쓸 수 없으므로 포인터 드래그 + 관성 + 방향 버튼 + 휠을 직접 구현 ----
    const drag = { id: -1, x: 0, y: 0, ox: 0, oy: 0, moved: false, lx: 0, ly: 0, lt: 0, vx: 0, vy: 0 }
    let inertiaRaf = 0
    const stopInertia = () => { cancelAnimationFrame(inertiaRaf); inertiaRaf = 0 }
    function inertia() {
      drag.vx *= 0.94
      drag.vy *= 0.94
      if (Math.abs(drag.vx) < 0.15 && Math.abs(drag.vy) < 0.15) { inertiaRaf = 0; return }
      panBy(drag.vx, drag.vy)
      inertiaRaf = requestAnimationFrame(inertia)
    }
    area.addEventListener('pointerdown', (e) => {
      if (flying || drag.id !== -1) return
      stopInertia()
      drag.id = e.pointerId
      drag.x = drag.lx = e.clientX
      drag.y = drag.ly = e.clientY
      drag.lt = performance.now()
      drag.vx = drag.vy = 0
      drag.ox = offX
      drag.oy = offY
      drag.moved = false
    })
    area.addEventListener('pointermove', (e) => {
      if (e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 6) return
        drag.moved = true
        try { area.setPointerCapture(e.pointerId) } catch { /* 이미 끝난 포인터 */ }
        area.classList.add('dragging')
      }
      const now = performance.now()
      const dt = Math.max(1, now - drag.lt)
      drag.vx = drag.vx * 0.5 + (-(e.clientX - drag.lx) / dt) * 16 * 0.5 // px/프레임(16ms) 근사
      drag.vy = drag.vy * 0.5 + (-(e.clientY - drag.ly) / dt) * 16 * 0.5
      drag.lx = e.clientX
      drag.ly = e.clientY
      drag.lt = now
      offX = drag.ox - dx
      offY = drag.oy - dy
      applyView()
    })
    const endDrag = (e) => {
      if (e.pointerId !== drag.id) return
      drag.id = -1
      area.classList.remove('dragging')
      if (drag.moved) {
        if (performance.now() - drag.lt > 80) drag.vx = drag.vy = 0 // 멈췄다가 놓으면 관성 없음
        if (Math.abs(drag.vx) > 0.5 || Math.abs(drag.vy) > 0.5) inertiaRaf = requestAnimationFrame(inertia)
        setTimeout(() => { drag.moved = false }, 0) // 같은 제스처의 click 이 지나간 뒤 해제
      }
    }
    area.addEventListener('pointerup', endDrag)
    area.addEventListener('pointercancel', endDrag)
    area.addEventListener(
      'click',
      (e) => {
        if (flying) { // 연출 중 화면 탭 = 건너뛰기 (섬은 눌리지 않게)
          e.stopPropagation()
          e.preventDefault()
          finishFlight()
        } else if (drag.moved) {
          e.stopPropagation()
          e.preventDefault()
        }
      },
      true,
    )
    area.addEventListener(
      'wheel',
      (e) => { // 마우스 휠: 세로 휠도 가로 이동으로 (Shift 없이)
        e.preventDefault()
        if (flying) return
        stopInertia()
        panBy(e.deltaX || e.deltaY, e.deltaX && e.deltaY ? e.deltaY : 0)
      },
      { passive: false },
    )

    // 방향 버튼: 누르고 있으면 계속 이동 (프레임당 px). 위 버튼은 위쪽, 아래는 아래쪽, 좌우는 양옆 가운데 (pages.css .wm-pan)
    let panRaf = 0
    const stopPan = () => { cancelAnimationFrame(panRaf); panRaf = 0 }
    function dirBtn(cls, glyph, label, dx, dy) {
      const b = h('button', { type: 'button', class: `wm-pan ${cls}`, 'aria-label': label }, glyph)
      const step = () => {
        panBy(dx * 9, dy * 9)
        panRaf = requestAnimationFrame(step)
      }
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        if (flying) return
        stopPan()
        stopInertia()
        panBy(dx * 40, dy * 40)
        panRaf = requestAnimationFrame(step)
      })
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stopPan)
      return b
    }
    area.append(dirBtn('l', '◀', '←', -1, 0), dirBtn('r', '▶', '→', 1, 0), dirBtn('u', '▲', '↑', 0, -1), dirBtn('d', '▼', '↓', 0, 1))

    // 비밀의 섬: 누구나 입장(후원·구매 이력 없어도) → 특별 비행기로 날아가 트로피 진열장
    function onSponsor() {
      launchSponsor(false)
    }

    function onIsland(c, open) {
      if (open && c.available) {
        ctx.country = c.id
        if (fromMap) ctx.nav.back() // 스테이지 길에서 왔으면 돌아가서 고른 나라로 다시 그린다
        else ctx.nav.push('stagemap')
      } else if (open) ctx.soon(pick(c.name), t('worldSoonBody'))
      else if (c.available && ENT_UNLOCK[c.id]) {
        // 잠긴 나라: 앞 나라 클리어로 여는 방법 안내 + 해금권 보기(상점 패키지 탭, 해당 나라 카드 강조)
        ctx.nav.push('confirm', { title: pick(c.name), text: t('worldLockedBody') + '\n' + t('worldLockedTicket'), okText: t('worldTicketBtn'), onOk: () => ctx.nav.push('shop', { tab: 2, focus: c.id }) })
      } else ctx.soon(pick(c.name), t('worldLockedBody'))
    }

    // ---- 그리기: 대륙·항로는 SVG 한 장(띠 전체 폭, 3벌), 나라 마커는 3벌 버튼 ----
    // 테스트 모드도 비행은 보여 준다(모든 나라가 열려 있어도). 'uid' = 방금 해금된(비행기가 도착할) 나라
    let uid = unlock
    let flyIdx = uid ? countryIndex(uid) - 1 : -1 // 비행기가 출발하는 나라 (없으면 연출 없음)
    let willFly = flyIdx >= 0
    let pendingOpen = !!uid // 방금 해금된 섬이 아직 닫힌 모양인 동안 true
    const marks = {} // 나라 id → [버튼 3개]

    function render() {
      strip.replaceChildren()
      for (const k of Object.keys(marks)) delete marks[k]
      const svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('class', 'wm-route')
      svg.setAttribute('viewBox', `0 0 ${MAP_W * 3} ${MAP_H}`)
      const land = LAND_PATHS.map((d) => `<path d="${d}"/>`).join('')
      let routes = ''
      for (let i = 0; i < COUNTRIES.length - 1; i++) {
        const g = routeGeom(i)
        routes += `<path class="wm-dash${isCleared(COUNTRIES[i].id) ? ' done' : ''}" d="M${g.x1} ${g.y1} Q${g.cx} ${g.cy} ${g.x2} ${g.y2}"/>`
      }
      let inner = ''
      for (let k = 0; k < 3; k++) {
        inner +=
          `<g transform="translate(${k * MAP_W} 0)">` +
          `<g class="wm-land-shadow" transform="translate(0 7)">${land}</g>` +
          `<g class="wm-land-rim">${land}</g>` +
          `<g class="wm-land-beach" transform="translate(0 1)">${land}</g>` +
          `<g class="wm-land">${land}</g>` +
          `${routes}</g>`
      }
      svg.innerHTML = inner
      strip.append(svg)

      for (const c of COUNTRIES) {
        const justUnlocked = uid === c.id
        const open = isUnlocked(c.id)
        const showClosed = justUnlocked && pendingOpen && willFly // 비행기가 도착하기 전에는 닫힌 모양 (연출 없으면 700ms 뒤 열림)
        const [x, y] = PT[c.id]
        const cleared = isCleared(c.id)
        const stars = store.get().progress[c.id].stars.reduce((a, b) => a + b, 0)
        marks[c.id] = []
        for (let k = 0; k < 3; k++) {
          const meta = c.available && open ? h('span', { class: 'isl-meta' }, icon('star', 'on'), t('worldStars', { a: stars, b: c.stars })) : h('span', { class: `isl-meta tag${open ? ' soon' : ''}` }, open ? t('worldSoonTag') : t('worldLockTag'))
          const closed = !open || showClosed || (justUnlocked && pendingOpen)
          const dollPop = dollBadge(c.id, closed)
          const body = h('div', { class: 'isl-body', style: `--c1:${c.theme[0]};--c2:${c.theme[1]}` }, symbol(c.id), dollPop, icon('lock', 'isl-lock'))
          const btn = h(
            'button',
            { type: 'button', class: `isl ${c.id}${closed ? ' locked' : ' open'}${cleared ? ' cleared' : ''}`, 'data-country': c.id, style: `left:${x + k * MAP_W}px;top:${y}px`, 'aria-label': pick(c.name), onclick: () => onIsland(c, open) },
            body,
            cleared ? h('span', { class: 'isl-stamp' }, h('i')) : null,
            h('span', { class: 'isl-lab' }, h('span', { class: 'isl-name' }, pick(c.name)), meta),
            justUnlocked ? h('span', { class: `isl-new${pendingOpen ? ' wait' : ''}` }, t('worldNew')) : null,
          )
          strip.append(btn)
          marks[c.id].push(btn)
        }
      }
      const sup = getSupport()
      const got = sup.earned.filter(Boolean).length
      const [sx, sy] = PT.sponsor
      const sClosed = (landId === 'sponsor' && pendingOpen && uid === 'sponsor')
      marks.sponsor = []
      for (let k = 0; k < 3; k++) {
        const sDollPop = dollBadge('sponsor', sClosed)
        const btn = h(
          'button',
          { type: 'button', class: `isl sponsor${sClosed ? ' locked' : ' open'}`, 'data-country': 'sponsor', style: `left:${sx + k * MAP_W}px;top:${sy}px`, 'aria-label': t('sponsorName'), onclick: onSponsor },
          h('div', { class: 'isl-body', style: '--c1:#ffe27a;--c2:#ff8fb1' }, symbol('sponsor'), sDollPop, icon('lock', 'isl-lock')),
          h('span', { class: 'isl-lab' }, h('span', { class: 'isl-name' }, t('sponsorName')), h('span', { class: 'isl-meta tag' }, t('sponsorTrophies', { a: got, b: 4 }))),
        )
        strip.append(btn)
        marks.sponsor.push(btn)
      }
      if (plane) strip.append(plane.trail, plane.el)
      applyView()
    }

    // 섬이 열리는 순간: 구름이 걷히며 팝 + NEW 배지
    function openIsland() {
      if (!pendingOpen) return
      pendingOpen = false
      for (const btn of marks[uid] || []) {
        btn.classList.remove('locked')
        btn.classList.add('open', 'pop')
        btn.querySelector('.isl-new')?.classList.remove('wait')
        // 작은 반짝이: 사방으로 퍼지는 별 6개 (애니메이션 후 제거)
        const body = btn.querySelector('.isl-body')
        for (let i = 0; i < 6; i++) {
          const s = h('i', { class: 'isl-spark', style: `--a:${i * 60 + 15}deg` })
          body.append(s)
          timers.push(setTimeout(() => s.remove(), 1300))
        }
      }
    }

    // ---- 비행기 연출 ----
    function startFlight(geom, special = false) {
      const g = geom || routeGeom(flyIdx)
      flightSpecial = special
      const fl = makeFlight(g)
      const el = h('div', { class: `wm-plane${special ? ' special' : ''}` }, h('div', { class: 'wm-plane-in' }))
      el.firstChild.append(planeSvg(special))
      const trail = document.createElementNS(NS, 'svg')
      trail.setAttribute('class', special ? 'wm-trail special' : 'wm-trail')
      const trailPath = document.createElementNS(NS, 'path')
      trail.append(trailPath)
      plane = { el, trail, x: g.x1, y: g.y1, rot: 0, sc: 0.85 }
      flying = true
      area.classList.add('flying')
      strip.append(trail, el)
      const p0 = fl.at(0)
      let camX = p0.cx
      let camY = p0.cy
      let d = `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`
      let prev = performance.now()
      let lastU = 0
      let lastSpark = 0
      const t0 = prev + 450 // 출발 전 잠깐 대기(출발지 보여 주기)
      const tick = (now) => {
        const u = Math.min(1, Math.max(0, (now - t0) / fl.ms))
        const p = fl.at(u)
        const q = fl.at(Math.min(1, u + 0.01))
        const r = fl.at(Math.max(0, u - 0.01))
        plane.x = p.x
        plane.y = p.y
        plane.rot = (Math.atan2(q.y - r.y, q.x - r.x) * 180) / Math.PI
        plane.sc = 0.85 + 0.5 * Math.sin(Math.PI * u) // 이륙 때 커졌다가 착륙하며 작아짐
        if (special && now - lastSpark > 140 && u < 1) {
          lastSpark = now
          const sp = h('i', { class: 'wm-spark', style: `left:${p.x + mod(offX, MAP_W) - offX + MAP_W}px;top:${p.y}px` }, Math.random() < 0.5 ? '♥' : '✦')
          strip.append(sp)
          timers.push(setTimeout(() => sp.remove(), 1100))
        }
        if (u > lastU) { // 지나간 자리 점선 (너무 촘촘하지 않게 1% 간격)
          for (let k = lastU + 0.01; k <= u + 1e-6; k += 0.01) { const s = fl.at(Math.min(1, k)); d += ` L${s.x.toFixed(1)} ${s.y.toFixed(1)}` }
          lastU = Math.floor(u * 100) / 100
          trailPath.setAttribute('d', d)
        }
        const dt = Math.min(0.1, (now - prev) / 1000)
        prev = now
        const k = 1 - Math.exp(-dt * 5) // 카메라는 부드럽게 따라간다
        camX += (p.cx - camX) * k
        camY += (p.cy - camY) * k
        offX = camX - area.clientWidth / 2
        offY = camY - area.clientHeight / 2
        applyView()
        if (u >= 1) { finishFlight(); return }
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    function finishFlight() {
      if (!flying) return
      flying = false
      flightDone = true
      cancelAnimationFrame(raf)
      area.classList.remove('flying')
      // 도착 지점(새 나라)을 가운데로 맞추고 비행기는 치운다
      const [x2, y2] = PT[landId || uid]
      offX = x2 - area.clientWidth / 2
      offY = y2 - area.clientHeight / 2
      plane?.el.remove()
      plane?.trail.remove()
      plane = null
      applyView()
      if (landId === 'sponsor') {
        landId = ''
        const cb = onLand
        onLand = null
        if (cb) cb()
        return
      }
      openIsland()
    }

    // 후원자의 섬으로 특별 비행기를 띄운다. first=true: 첫 후원 뒤 처음 여는 연출(섬이 열리고 진열장이 뜬다), false: 열린 섬을 탭했을 때(도착하면 진열장)
    function launchSponsor(first) {
      if (flying) return
      landId = 'sponsor'
      if (first) {
        uid = 'sponsor'
        pendingOpen = true
        onLand = () => {
          pendingOpen = false
          markSupportSeen()
          render()
          for (const btn of marks.sponsor || []) {
            btn.classList.add('pop')
            const body = btn.querySelector('.isl-body')
            for (let i = 0; i < 6; i++) {
              const s = h('i', { class: 'isl-spark', style: `--a:${i * 60 + 15}deg` })
              body.append(s)
              timers.push(setTimeout(() => s.remove(), 1300))
            }
          }
          timers.push(setTimeout(() => ctx.nav.push('supporterisle'), 1300))
        }
      } else {
        onLand = () => ctx.nav.push('supporterisle')
      }
      render()
      const [kx, ky] = PT.korea
      offX = kx - area.clientWidth / 2
      offY = ky - area.clientHeight / 2
      applyView()
      startFlight(geomBetween(PT.korea, PT.sponsor), true)
    }

    // 테스트 모드 전용: 해금 비행 다시 보기 (?plane=korea-japan 주소 값 또는 오른쪽 위 ✈ 버튼, 누를 때마다 다음 항로)
    function replay(i) {
      if (flying) finishFlight()
      uid = COUNTRIES[i + 1].id
      flyIdx = i
      willFly = true
      pendingOpen = true
      flightDone = false
      render()
      const [sx, sy] = PT[COUNTRIES[i].id]
      offX = sx - area.clientWidth / 2
      offY = sy - area.clientHeight / 2
      applyView()
      startFlight()
    }
    let replayNo = 0
    if (TEST_MODE) {
      area.append(h('button', { type: 'button', class: 'wm-replay', 'aria-label': 'plane', onclick: () => { replay(replayNo % (COUNTRIES.length - 1)); replayNo++ } }, '✈'))
    }

    function init() {
      if (inited) return
      if (!area.clientWidth || !area.clientHeight) { requestAnimationFrame(init); return } // 아직 레이아웃 전
      inited = true
      // 처음에는 지금 진행 중인 나라(해금 연출이면 출발 나라)가 화면 가운데 오도록
      const startId = willFly ? COUNTRIES[flyIdx].id : uid || currentCountry()
      const [cx, cy] = PT[startId]
      offX = cx - area.clientWidth / 2
      offY = cy - area.clientHeight / 2
      applyView()
      const q = TEST_MODE && !uid ? new URLSearchParams(location.search).get('plane') : null // ?plane=korea-japan
      const qi = q ? COUNTRIES.findIndex((c) => c.id === q.split('-')[0]) : -1
      if (qi >= 0 && qi < COUNTRIES.length - 1) replay(qi)
      else if (!uid && getSupport().any && !getSupport().seen) launchSponsor(true)
      else if (willFly && !flightDone) startFlight()
      else if (uid && pendingOpen) timers.push(setTimeout(openIsland, 700))
    }

    return {
      el: root,
      show() {
        render()
        init()
        head.cbar.update()
      },
      relabel: () => {
        head.titleEl.textContent = t('worldTitle')
        render()
      },
      destroy() {
        timers.forEach(clearTimeout)
        stopPan()
        stopInertia()
        cancelAnimationFrame(raf)
        head.cbar.destroy()
      },
    }
  }
}
