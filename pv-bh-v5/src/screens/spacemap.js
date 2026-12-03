// 우주맵(행성 선택): 지구를 중심에 두고 궤도 위에 달 → 화성 → 토성(거리순) 노드를 그린다.
// 2026-11-15 대대적 개편: 기존 월드맵(world.js) 의 디자인 밀도(섬별 상징 SVG·대표 인형 배지·별무리 배경)를 참고해
// 전 행성이 똑같은 노란 점이던 초안을 걷어내고, 행성마다 다른 SVG 외형 + 대표 인형 미니 배지를 그린다.
// 각도(angleDeg, stages/space.js)로 실제 궤도 위 위치를 잡아 방사형으로 퍼지게 한다(세로로만 쌓이던 문제 해소).
import { h, icon } from '../ui/dom.js?v=32'
import { t, pick } from '../ui/i18n.js?v=32'
import { pageHead } from '../ui/page.js?v=32'
import { SPACE_PLANETS, SPACE_PLANET_IDS, spaceIsCleared } from '../stages/space.js?v=32'
import * as store from '../storage.js?v=32'
import { SPACE_ROUTES } from '../spaceRoutes.js?v=32'
import { routePoints, segCtrl, routeCtrls, bez3 as bez, bez3Tan as bezTan, curveLen, easeInOut } from '../spaceRouteMath.js?v=32'

// 잠긴 행성(천왕성 등): 이번 범위 밖, 자리만 보여 "앞으로 갈 곳이 더 있다"는 기대를 준다
// 2026-11-15: 목성이 정식 행성으로 편입되면서 다음 잠긴 자리를 천왕성으로 교체했다.
const LOCKED_PLANETS = [{ id: 'uranus', name: { ko: '천왕성', en: 'Uranus' }, orbitPx: 420, angleDeg: 170 }]

const NS = 'http://www.w3.org/2000/svg'

// 2026-11-16 사용자 지시: 행성 마지막 스테이지(보스) 클리어 연출이 끝나면 자동으로 다음 행성으로 로켓을 보낸다.
// spaceclear.js(축하 팝업)가 닫히며 우주맵으로 돌아오는 순간 이 값을 읽어 한 번만 자동 발사한다 — 모듈 전역(화면
// 인스턴스가 push 때마다 새로 만들어지는 게 아니라 뒤로가기로 기존 인스턴스를 다시 보여주는 경우도 있어 그 쪽이 더 안전함).
let pendingAutoFly = null
export function requestSpaceAutoFly(planetId) {
  pendingAutoFly = planetId
}

// 행성 외형(지구 느낌의 구체 + 특징 1~2개, 48x48). world.js 의 SYM 과 같은 손그림 SVG 스타일(네이비 외곽선 3D 토이).
const PLANET_SYM = {
  moon: '<circle cx="24" cy="24" r="19" fill="#d6d2e0" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<circle cx="16" cy="17" r="4.2" fill="#b9b3c8" stroke="#2b1e4a" stroke-width="1.6"/>' +
    '<circle cx="30" cy="14" r="2.6" fill="#b9b3c8" stroke="#2b1e4a" stroke-width="1.4"/>' +
    '<circle cx="31" cy="27" r="5.2" fill="#b9b3c8" stroke="#2b1e4a" stroke-width="1.6"/>' +
    '<circle cx="14" cy="31" r="2.8" fill="#c7c2d6"/>', // 회색 크레이터 달
  mars: '<circle cx="24" cy="24" r="19" fill="#c1502e" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<path d="M10 20c6-4 14-3 20 2 3 2 5 6 4 9-9 1-20-2-25-8-1-1 0-2 1-3z" fill="#8a2f18"/>' +
    '<circle cx="31" cy="14" r="3.4" fill="#f0e4d8" opacity="0.9"/>', // 붉은 화성 + 어두운 대협곡 무늬 + 극관
  saturn: '<ellipse cx="24" cy="25" rx="26" ry="7.5" fill="none" stroke="#e8d9a8" stroke-width="3.4" transform="rotate(-18 24 25)"/>' +
    '<ellipse cx="24" cy="25" rx="26" ry="7.5" fill="none" stroke="#2b1e4a" stroke-width="1.2" stroke-opacity="0.5" transform="rotate(-18 24 25)"/>' +
    '<circle cx="24" cy="24" r="15" fill="#e8c788" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<path d="M11 28c7 7 19 7 26 0" stroke="#c7a560" stroke-width="2.2" fill="none" opacity="0.7"/>', // 금빛 고리 행성
  jupiter: '<circle cx="24" cy="24" r="19" fill="#9a8468" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<path d="M6 18h36M6 24h36M6 30h36" stroke="#7a6650" stroke-width="3" opacity="0.6"/>' +
    '<ellipse cx="30" cy="27" rx="5" ry="3" fill="#b3523a" opacity="0.8"/>', // 줄무늬 + 대적점(거대 가스 행성)
  uranus: '<circle cx="24" cy="24" r="19" fill="#9ed9d8" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<ellipse cx="24" cy="24" rx="23" ry="7" fill="none" stroke="#cdece8" stroke-width="2" transform="rotate(82 24 24)" opacity="0.8"/>' +
    '<ellipse cx="18" cy="16" rx="3.4" ry="2.6" fill="#c7ece8" opacity="0.5"/>', // 담청록 + 거의 수직으로 기울어진 가느다란 고리(98도 자전축)
  earth: '<circle cx="24" cy="24" r="19" fill="#4f8ddb" stroke="#2b1e4a" stroke-width="2.4"/>' +
    '<path d="M10 17c4-3 8 1 12-1s6-4 10-2 4 6 1 8-9 0-12 3-4 7-9 5-6-9-2-13z" fill="#4fbf6a"/>' +
    '<path d="M28 30c3-1 6 1 8 3" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>', // 파랑 지구 + 초록 대륙 + 구름
}

// 대표 인형 미니 배지(24x24, world.js 의 DOLL_SYM 과 같은 자리) — 그 행성에서 처음 만나는 인형 얼굴
const DOLL_SYM = {
  moon: '<ellipse cx="12" cy="13" rx="8.5" ry="8" fill="#fcfaff" stroke="#2b1e4a" stroke-width="1.8"/>' +
    '<ellipse cx="7" cy="4" rx="2" ry="4.2" fill="#fcfaff" stroke="#2b1e4a" stroke-width="1.4" transform="rotate(-18 7 4)"/>' +
    '<ellipse cx="16" cy="3.5" rx="1.7" ry="3.6" fill="#fcfaff" stroke="#2b1e4a" stroke-width="1.3" transform="rotate(14 16 3.5)"/>' +
    '<circle cx="9" cy="12.5" r="1.1" fill="#2b1e4a"/><circle cx="15" cy="12.5" r="1.1" fill="#2b1e4a"/>' +
    '<ellipse cx="12" cy="15" rx="1.6" ry="1" fill="#ff8fa8"/>', // 달토끼
  mars: '<circle cx="12" cy="13" r="8" fill="#6fcf7a" stroke="#2b1e4a" stroke-width="1.8"/>' +
    '<path d="M6 7l-2-4M18 7l2-4" stroke="#4a9a56" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="4.5" cy="3" r="1.4" fill="#9ff0a8" stroke="#2b1e4a" stroke-width="1"/><circle cx="19.5" cy="3" r="1.4" fill="#9ff0a8" stroke="#2b1e4a" stroke-width="1"/>' +
    '<ellipse cx="9" cy="12" rx="2.1" ry="2.6" fill="#1a2a1a"/><ellipse cx="15" cy="12" rx="2.1" ry="2.6" fill="#1a2a1a"/>', // 화성인 꼬마
  jupiter: '<ellipse cx="12" cy="14" rx="8" ry="7.4" fill="#e8b35a" stroke="#2b1e4a" stroke-width="1.8"/>' +
    '<circle cx="8" cy="11" r="1.6" fill="#b85a2e"/><circle cx="16" cy="12.5" r="1.3" fill="#b85a2e"/><circle cx="12" cy="18" r="1.2" fill="#b85a2e"/>' +
    '<ellipse cx="9" cy="12.5" rx="1.9" ry="2.3" fill="#1a1208"/><ellipse cx="15" cy="12.5" rx="1.9" ry="2.3" fill="#1a1208"/>' +
    '<circle cx="8.6" cy="11.8" r="0.6" fill="#fff"/><circle cx="14.6" cy="11.8" r="0.6" fill="#fff"/>', // 이오 화산 키링(황 화합물 노랑-주황빛 + 화산 점)
  saturn: '<ellipse cx="12" cy="14" rx="8" ry="7" fill="#2b2a2e" stroke="#2b1e4a" stroke-width="1.8"/>' +
    '<ellipse cx="12" cy="16" rx="5.2" ry="4.4" fill="#fdfdfd"/>' +
    '<ellipse cx="8.5" cy="11.5" rx="2.4" ry="2.9" fill="#fff" stroke="#2b1e4a" stroke-width="1"/><ellipse cx="15.5" cy="11.5" rx="2.4" ry="2.9" fill="#fff" stroke="#2b1e4a" stroke-width="1"/>' +
    '<circle cx="8.5" cy="11.8" r="1" fill="#2b1e4a"/><circle cx="15.5" cy="11.8" r="1" fill="#2b1e4a"/>' +
    '<path d="M9 19l-1.5 3M15 19l1.5 3" stroke="#ff9a3a" stroke-width="1.6" stroke-linecap="round"/>', // 얼음 펭귄
}
const LOCKED_DOLL_SYM = '<circle cx="12" cy="12" r="9" fill="#3a2a5e" stroke="#2b1e4a" stroke-width="1.8"/><text x="12" y="16.5" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="900" fill="#a694d4">?</text>'

function svgIcon(cls, viewBox, markup) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', cls)
  svg.setAttribute('viewBox', viewBox)
  svg.innerHTML = markup
  return svg
}

// 로켓으로 한 번이라도 도착한 행성 기록(게임 저장과 별개 키 'omg.spaceFlown' — 결제·진행 데이터를 건드리지 않는다)
const loadFlown = () => {
  const v = store.loadValue('spaceFlown', [])
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
}
const markFlown = (id) => {
  const v = loadFlown()
  if (!v.includes(id)) store.saveValue('spaceFlown', [...v, id])
}

// 항로 수학(기본 캣멀롬 곡선·베지어)은 spaceRouteMath.js, 사용자가 도구로 고친 값은 spaceRoutes.js (spaceroute.html 도구)
const allSpacePts = () => routePoints(SPACE_PLANETS, SPACE_PLANET_IDS)
const segFor = (pts, i, kind) => routeCtrls(SPACE_ROUTES, pts[i + 1].id, kind, segCtrl(pts, i)) // i 구간(pts[i]→pts[i+1])의 제어점

// 위(0°)를 향해 그린 로켓 (이모지 🚀 는 기기마다 대각선(↗)을 향해서 진행 방향과 어긋났다)
const ROCKET_SVG = '<svg viewBox="0 0 32 48" width="30" height="45" aria-hidden="true"><path d="M16 2c5 6 7 13 7 21v9H9v-9c0-8 2-15 7-21z" fill="#f4f6ff" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="18" r="3.6" fill="#7fd6ff" stroke="#2B1E4A" stroke-width="2"/><path d="M9 24L2.5 35l6.5-2.5zM23 24l6.5 11-6.5-2.5z" fill="#ff5d7a" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/><path d="M12 32h8l-1.5 5h-5z" fill="#ffc93c" stroke="#2B1E4A" stroke-width="2" stroke-linejoin="round"/></svg>'

// 행성의 지구(중심) 기준 화면 위치
function planetPos(meta) {
  const a = ((meta.angleDeg ?? -90) * Math.PI) / 180
  return { dx: Math.cos(a) * meta.orbitPx, dy: Math.sin(a) * meta.orbitPx }
}
// 이 행성으로 갈 때 출발하는 곳: 항로상 바로 앞 행성(첫 행성은 지구)
function originOf(planetId) {
  const i = SPACE_PLANET_IDS.indexOf(planetId)
  return i > 0 ? planetPos(SPACE_PLANETS[SPACE_PLANET_IDS[i - 1]]) : { dx: 0, dy: 0 }
}

export function spaceMapScreen(ctx) {
  return () => {
    const head = pageHead(ctx, t('spaceMapTitle'), { tone: 'mint' })
    const stars = h('div', { class: 'sp-stars' })
    const orbitArea = h('div', { class: 'sp-orbit-area' }, stars)
    const earth = h('div', { class: 'sp-earth', role: 'button', 'aria-label': t('worldTitle'), onclick: () => ctx.nav.push('world') }, svgIcon('sp-sym', '0 0 48 48', PLANET_SYM.earth))
    orbitArea.append(earth)
    const body = h('div', { class: 'pg-body sp-body' }, orbitArea)
    // 2026-11-15 QA: 스크롤이 되는 줄 몰라서 목성·천왕성을 못 찾는다는 지적 — world.js 와 같은 방향 버튼(wm-pan
    // 재사용)을 얹어 "더 있다, 움직일 수 있다"를 바로 알려준다. 누르고 있으면 계속 이동(world.js 패턴과 동일).
    let panRaf = 0
    const stopPan = () => { cancelAnimationFrame(panRaf); panRaf = 0 }
    function panBtn(cls, glyph, label, dx, dy) {
      const b = h('button', { type: 'button', class: `wm-pan ${cls}`, 'aria-label': label }, glyph)
      const step = () => { body.scrollBy(dx * 9, dy * 9); panRaf = requestAnimationFrame(step) }
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); stopPan(); body.scrollBy(dx * 40, dy * 40); panRaf = requestAnimationFrame(step) })
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stopPan)
      return b
    }
    const panArea = h('div', { class: 'sp-pan-area' }, panBtn('l', '◀', '←', -1, 0), panBtn('r', '▶', '→', 1, 0), panBtn('u', '▲', '↑', 0, -1), panBtn('d', '▼', '↓', 0, 1))
    const root = h('div', { class: 'pg pg-space' }, head.el, h('div', { class: 'sp-body-wrap' }, body, panArea))
    // 2026-11-16: 행성을 연달아 누르면 로켓이 여러 개 겹쳐 날아가는 것처럼 보이던 문제 — 사용자 지적대로
    // 로켓은 한 번에 하나만. 새로 발사하면 날고 있던 이전 로켓(과 그 타이머·잔상)을 즉시 지우고 새로 시작한다.
    let active = null // { rocket, flashA, flashB, timer } | null
    function cancelActiveRocket() {
      if (!active) return
      clearTimeout(active.timer)
      if (active.raf) cancelAnimationFrame(active.raf)
      active.rocket.remove()
      active.flashA?.remove()
      active.flashB?.remove()
      active.trail?.remove()
      active = null
    }

    // 지구를 화면 가운데 오게 스크롤 위치를 맞춘다 (orbitArea 가 900x900 고정 크기라 작은 화면에선 넘친다 —
    // 2026-11-15: 토성·목성처럼 먼 행성이 화면 밖으로 나가 스크롤도 안 되던 "우주맵 이동 불가" 버그 수정)
    // 2026-11-16 QA(아이폰 SE 등 짧은 화면): 지구를 정확히 가운데 두면 달이 고정된 위쪽 패닝 버튼(▲)과
    // 겹쳐 버튼이 달의 절반을 가린다 — 화면이 짧을 때만 살짝 아래로 치우쳐 스크롤해 달에게 여유를 준다
    function centerOnEarth() {
      const bw = body.clientWidth, bh = body.clientHeight
      body.scrollLeft = Math.max(0, 450 - bw / 2)
      const bias = bh < 650 ? 110 : 0
      body.scrollTop = Math.max(0, 450 - bh / 2 - bias)
    }

    function planetNode(id, meta, locked) {
      const R = meta.orbitPx
      const a = ((meta.angleDeg ?? -90) * Math.PI) / 180
      const dx = Math.round(Math.cos(a) * R)
      const dy = Math.round(Math.sin(a) * R)
      const ring = h('div', { class: 'sp-ring', style: `width:${R * 2}px;height:${R * 2}px` })
      const dollPop = h('div', { class: `sp-doll-pop ${locked ? 'locked' : 'open'}` }, svgIcon('sp-doll-sym', '0 0 24 24', locked ? LOCKED_DOLL_SYM : DOLL_SYM[id] || LOCKED_DOLL_SYM))
      const node = h(
        'button',
        { type: 'button', class: `sp-node ${id}${locked ? ' locked' : ''}`, style: `left:calc(50% + ${dx}px);top:calc(50% + ${dy}px)`, 'aria-label': pick(meta.name), onclick: () => onPlanet(id, meta, locked) },
        h('span', { class: 'sp-node-body' }, svgIcon('sp-sym', '0 0 48 48', PLANET_SYM[id] || PLANET_SYM.jupiter), locked ? icon('lock', 'sp-node-lock') : null, dollPop),
        h('span', { class: 'sp-node-lab' }, pick(meta.name)),
        locked ? h('span', { class: 'sp-node-tag' }, t('worldSoonTag')) : null,
      )
      ring.append(node)
      return ring
    }

    function render() {
      orbitArea.replaceChildren(stars, earth)
      // 로켓이 지구에서 각 행성으로 날아간 경로를 세계지도(world.js 의 점선 항로)처럼 항상 남겨 둔다 —
      // 방문(1스테이지 별 1개 이상)한 행성은 금색 실선 느낌, 아직 안 가본 행성은 옅은 흰 점선
      const routeSvg = document.createElementNS(NS, 'svg')
      routeSvg.setAttribute('class', 'sp-route')
      routeSvg.setAttribute('viewBox', '0 0 900 900')
      let routes = ''
      // 2026-11-20: 항로를 "지구 → 달 → 화성 → 목성 → 토성" 순서로 이어진 한 줄로 그린다(세계지도처럼 지나온 길이 이어져 남는다).
      // 한 구간(앞 지점 → 이 행성)은 이 행성에 1스테이지 별이 있거나 앞 행성을 정복했으면 금색 실선으로 확정한다.
      // 2026-11-22: segCtrl() 로 로켓 비행(launchRocket)과 같은 곡선을 쓴다 — 바닥에 남는 선과 날아가는 로켓이 다른
      // 곡선을 그려 "이어 붙인 느낌"이 나던 문제 해결.
      const flown = loadFlown()
      const pts = allSpacePts()
      let prevCleared = null
      for (let i = 0; i < pts.length - 1; i++) {
        const { c1, c2 } = segFor(pts, i, 'line')
        const p1 = pts[i], p2 = pts[i + 1]
        const id = p2.id
        const reached = flown.includes(id) || store.spaceStars(id, 1) > 0 || (prevCleared !== null && prevCleared)
        routes += `<path class=\"sp-dash${reached ? ' done' : ''}\" fill=\"none\" d=\"M${450 + p1.dx} ${450 + p1.dy} C${450 + c1.dx} ${450 + c1.dy} ${450 + c2.dx} ${450 + c2.dy} ${450 + p2.dx} ${450 + p2.dy}\"/>`
        prevCleared = spaceIsCleared(id)
      }
      routeSvg.innerHTML = routes
      orbitArea.append(routeSvg)
      for (const id of SPACE_PLANET_IDS) orbitArea.append(planetNode(id, SPACE_PLANETS[id], false))
      for (const p of LOCKED_PLANETS) orbitArea.append(planetNode(p.id, p, true))
    }

    function onPlanet(id, meta, locked) {
      if (locked) {
        ctx.soon(pick(meta.name), t('spaceLockedBody'))
        return
      }
      launchRocket(id, meta)
    }

    // 로켓 발사 연출: 지구에서 그 행성의 실제 화면 위치까지 — "순간이동"처럼 보이지 않도록
    // ① 이륙 플래시 → ② 지구→행성 실제 방향·거리로 길게 비행, 궤적에 맞춰 로켓이 회전 + 뒤로 불꽃 꼬리
    // → ③ 도착 플래시 → 그 다음에야 스테이지 목록으로 이동한다
    // 2026-11-16 버그 수정: 로켓/플래시를 화면 전체(root, 헤더 포함)에 50%/50% 기준으로 띄우고 있었는데,
    // dx·dy 는 궤도 중심(orbitArea, 지구 위치)을 기준으로 계산한 값이라 좌표계가 서로 달랐다(특히 스크롤이
    // 지구 중앙 정렬에서 벗어나 있으면 완전히 엉뚱한 곳으로 날아감). 행성 노드와 똑같이 orbitArea 의 자식으로
    // 붙여서 같은 좌표계(left:50%+dx, top:50%+dy)를 쓰게 고쳐 정확히 그 행성 자리에 도착하게 했다.
    // 속도: 세계지도 비행기 연출(world.js makeFlight, 2.9~3.3초)과 비슷한 체감이 되도록 거리 비례로 1.9~3.2초.
    function launchRocket(planetId, meta) {
      cancelActiveRocket() // 하나만 날아가게: 이전 로켓이 아직 날고 있으면 흔적 없이 바로 치운다
      // 2026-11-20: 항상 지구에서 출발하던 것을 항로상 앞 행성(달 → 화성 …)에서 출발하게 바꿨다
      const o = originOf(planetId)
      const to = planetPos(meta)
      const dx = to.dx
      const dy = to.dy
      const vx = dx - o.dx
      const vy = dy - o.dy
      const R = Math.hypot(vx, vy)
      const angleDeg = (Math.atan2(vy, vx) * 180) / Math.PI + 90 // 🚀 이모지는 기본으로 위(0°)를 향하므로 +90 보정
      const MIN_R = 110, MAX_R = 330 // 짧은 구간 ~ 가장 긴 구간
      // 2026-11-22: 항로선(render())과 똑같은 캣멀롬 구간 곡선을 써서 로켓이 "그어진 선"을 그대로 따라가게 한다
      const pts = allSpacePts()
      const s = Math.max(0, pts.findIndex((p) => p.id === planetId) - 1)
      const lc = segFor(pts, s, 'line') // 맵에 그려지는 선
      const fc = segFor(pts, s, 'flight') // 우주선이 실제로 날아가는 길
      const { c1, c2 } = fc
      const durSec = 2.4 + ((Math.min(MAX_R, Math.max(MIN_R, curveLen(o, c1, c2, to))) - MIN_R) / (MAX_R - MIN_R)) * 1.4 // 실제 비행 길이 기준(곡선이라 조금 길게)

      const flashA = h('div', { class: 'sp-warp-flash', style: `left:calc(50% + ${o.dx}px);top:calc(50% + ${o.dy}px)` })
      orbitArea.append(flashA)
      setTimeout(() => { if (active?.flashA === flashA) active.flashA = null; flashA.remove() }, 450)

      const rocket = h('div', { class: 'sp-rocket', style: 'transition:none' }, h('div', { class: 'sp-rocket-trail' }), h('div', { class: 'sp-rocket-body', html: ROCKET_SVG }))
      orbitArea.append(rocket)
      // 날아가는 동안 그 구간 항로가 같은 곡선을 따라 금색으로 이어진다(도착하면 render() 가 영구 금색으로 확정)
      const trail = document.createElementNS(NS, 'path')
      trail.setAttribute('class', 'sp-dash done sp-trail')
      trail.setAttribute('fill', 'none')
      trail.setAttribute('pathLength', '1')
      trail.setAttribute('d', `M${450 + o.dx} ${450 + o.dy} C${450 + lc.c1.dx} ${450 + lc.c1.dy} ${450 + lc.c2.dx} ${450 + lc.c2.dy} ${450 + to.dx} ${450 + to.dy}`)
      trail.style.animation = 'none'; trail.style.strokeDasharray = '1'; trail.style.strokeDashoffset = '1'
      orbitArea.querySelector('.sp-route')?.append(trail)
      const durMs = Math.round(durSec * 1000)
      const t0 = performance.now()
      let raf = 0
      const place = (k) => {
        const e = easeInOut(k) // 천천히 떠올라 가속 → 감속하며 도착
        const p = bez(o, c1, c2, to, e), tg = bezTan(o, c1, c2, to, e)
        const ang = (Math.atan2(tg.y, tg.x) * 180) / Math.PI + 90 // 그림이 위(0°)를 향하므로 +90
        const sc = k < 0.12 ? 0.5 + (k / 0.12) * 0.5 : k > 0.9 ? 1 - ((k - 0.9) / 0.1) * 0.35 : 1 // 이륙 때 커지고 도착 때 멀어지며 작아진다
        rocket.style.transform = `translate(calc(-50% + ${p.x.toFixed(1)}px), calc(-50% + ${p.y.toFixed(1)}px)) rotate(${ang.toFixed(1)}deg) scale(${sc.toFixed(3)})`
        trail.style.strokeDashoffset = String((1 - e).toFixed(4))
      }
      place(0)
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / durMs)
        place(k)
        if (k < 1) { raf = requestAnimationFrame(tick); if (active) active.raf = raf }
      }
      raf = requestAnimationFrame(tick)
      const timer = setTimeout(() => {
        const flashB = h('div', { class: 'sp-warp-flash arrive', style: `left:calc(50% + ${to.dx}px);top:calc(50% + ${to.dy}px)` })
        orbitArea.append(flashB)
        setTimeout(() => flashB.remove(), 500)
        rocket.remove()
        markFlown(planetId) // 도착한 항로는 다음에 열어도 금색으로 남긴다
        active = null
        // 우주맵을 떠난 뒤 늦게 도착한 로켓은 화면 전환을 하지 않는다(이 구조에서는 사실상 항상 spacemap 이지만 안전망으로 남겨둠)
        if (ctx.nav.current() !== 'spacemap') return
        setTimeout(() => ctx.nav.push('spacestages', { planet: planetId }), 260) // 도착 플래시를 잠깐 보여준 뒤 화면 전환
      }, durMs)
      active = { rocket, flashA, flashB: null, trail, timer, raf }
    }

    return {
      el: root,
      show() {
        render()
        head.cbar.update()
        centerOnEarth()
        if (pendingAutoFly) {
          const id = pendingAutoFly
          pendingAutoFly = null
          const meta = SPACE_PLANETS[id]
          if (meta) setTimeout(() => launchRocket(id, meta), 500) // 화면이 자리잡을 시간을 조금 준 뒤 발사
        }
      },
      relabel: () => {
        head.titleEl.textContent = t('spaceMapTitle')
        render()
      },
      destroy() {
        cancelActiveRocket()
        head.cbar.destroy()
      },
    }
  }
}
