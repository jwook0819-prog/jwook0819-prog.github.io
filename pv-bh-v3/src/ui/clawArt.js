// 집게 업그레이드 미리보기 그림 (상점 '집게' 탭용 SVG). 단계 색·기호는 clawUpgrade.js CLAW_TIERS 에서 온다.
// 게임 화면의 3D 집게는 같은 색으로 틴트된다(clawVisual.js setTier). 여기는 모양만 단순하게 그린 아이콘이다.
// 구분 규칙: 단계마다 (1) 바탕 원 색 (2) 오른쪽 위 기호 배지 (3) 발 개수(기본~영웅 3발, 전설은 3발/4발 중 고른 모양 - 색은 항상 금색).

const NS = 'http://www.w3.org/2000/svg'
function el(tag, attrs, ...kids) {
  const e = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v)
  kids.forEach((c) => e.append(c))
  return e
}
const NAVY = '#2b1e4a'

// 단계 그림 규칙은 일반 게임 등급 관례를 따른다: 기본(회색) / 고급(초록 ^) / 희귀(파랑 ^^) / 영웅(보라 ^^^) / 전설(금색 왕관, 발 4개).
// 색·기호는 단계 번호로 이 파일에서 정한다(이름·가격·배율 데이터는 clawUpgrade.js). 도감 강화(브론즈~다이아몬드 메달)와 달리 계급장(^)·왕관 기호를 쓴다.
const ART = [
  { key: 'base', color: '#8e97a8', chrome: '#cfd5df', sleeve: '#f6f9ff', gem: '#e3e7ee', dark: '#6b7385', badge: 'dot' },
  { key: 'uncommon', color: '#12b358', chrome: '#18c264', sleeve: '#b4f5cf', gem: '#38ff9c', dark: '#0a7a3a', badge: 'chev1' },
  { key: 'rare', color: '#1463ff', chrome: '#2477ff', sleeve: '#b9d6ff', gem: '#54d0ff', dark: '#0b3fb8', badge: 'chev2' },
  { key: 'epic', color: '#8f2bff', chrome: '#a042ff', sleeve: '#e0c2ff', gem: '#f070ff', dark: '#5f12b8', badge: 'chev3' },
  { key: 'legend', color: '#ffae00', chrome: '#ffc21a', sleeve: '#fff0a8', gem: '#fff3b0', dark: '#c27a00', badge: 'crown' },
]
const infoFor = (tier) => ART[Math.max(0, Math.min(ART.length - 1, Math.floor(Number(tier)) || 0))]

function badge(kind, color) {
  const g = el('g', { transform: 'translate(80 20)' })
  g.append(el('circle', { r: 16, fill: '#fff', stroke: NAVY, 'stroke-width': 3 }))
  const chev = (y) => el('path', { d: `M-8 ${y + 4} L0 ${y - 4} L8 ${y + 4}`, fill: 'none', stroke: color, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  if (kind === 'chev1') g.append(chev(0))
  else if (kind === 'chev2') g.append(chev(-4), chev(4))
  else if (kind === 'chev3') g.append(chev(-6), chev(0), chev(6))
  else if (kind === 'crown') {
    g.append(el('path', { d: 'M-9 6 L-10 -6 L-4 0 L0 -9 L4 0 L10 -6 L9 6 Z', fill: color, stroke: NAVY, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }), el('circle', { cx: 0, cy: 1, r: 1.8, fill: '#fff' }))
  } else g.append(el('circle', { r: 5.5, fill: color }))
  return g
}

// size = 픽셀. tier = 0~4 (4 = 전설). fingers = 3|4 (전설만 의미 있음, 기본 4발 모양)
export function clawArt(tier, size = 80, fingers = 4) {
  const info = infoFor(tier)
  const four = info.key === 'legend' && fingers !== 3
  const svg = el('svg', { viewBox: '0 0 100 100', width: size, height: size, class: `claw-art claw-art-${info.key}`, 'aria-hidden': 'true' })
  // 바탕 원: 단계 색을 옅게 깔아 작은 크기에서도 색으로 구분된다
  const tierNo = ART.indexOf(info)
  svg.append(el('circle', { cx: 50, cy: 50, r: 47, fill: info.color, 'fill-opacity': 0.2 + tierNo * 0.04, stroke: info.color, 'stroke-opacity': 0.85, 'stroke-width': 3 }))
  if (tierNo >= 2) svg.append(el('circle', { cx: 50, cy: 50, r: 41, fill: 'none', stroke: info.gem, 'stroke-opacity': 0.5, 'stroke-width': 1.5, 'stroke-dasharray': '3 5', class: 'claw-ring' }))
  svg.append(el('line', { x1: 50, y1: 3, x2: 50, y2: 24, stroke: NAVY, 'stroke-width': 4, 'stroke-linecap': 'round' }))
  // 발: 남색 윤곽 위에 크롬 색, 끝은 고무 슬리브 색
  const finger = (d, tip) => [
    el('path', { d, fill: 'none', stroke: NAVY, 'stroke-width': 11, 'stroke-linecap': 'round' }),
    el('path', { d, fill: 'none', stroke: info.chrome, 'stroke-width': 6, 'stroke-linecap': 'round' }),
    el('path', { d, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.55, 'stroke-width': 1.6, 'stroke-linecap': 'round', transform: 'translate(-1.2 -0.6)' }),
    el('path', { d: tip, fill: 'none', stroke: info.sleeve, 'stroke-width': 6, 'stroke-linecap': 'round' }),
  ]
  if (four) {
    svg.append(
      ...finger('M40 44 Q16 56 24 86', 'M20 76 Q20 82 24 86'),
      ...finger('M60 44 Q84 56 76 86', 'M80 76 Q80 82 76 86'),
      ...finger('M46 46 Q34 62 40 86', 'M37 77 Q37 82 40 86'),
      ...finger('M54 46 Q66 62 60 86', 'M63 77 Q63 82 60 86'),
    )
  } else {
    svg.append(
      ...finger('M40 44 Q20 56 27 86', 'M24 76 Q24 82 27 86'),
      ...finger('M60 44 Q80 56 73 86', 'M76 76 Q76 82 73 86'),
      el('line', { x1: 50, y1: 42, x2: 50, y2: 82, stroke: NAVY, 'stroke-width': 8, 'stroke-linecap': 'round' }),
      el('line', { x1: 50, y1: 42, x2: 50, y2: 82, stroke: info.chrome, 'stroke-width': 4, 'stroke-linecap': 'round' }),
    )
  }
  svg.append(
    el('rect', { x: 33, y: 22, width: 34, height: 23, rx: 8, fill: info.chrome, stroke: NAVY, 'stroke-width': 4 }),
    el('rect', { x: 36, y: 35, width: 28, height: 6, rx: 3, fill: info.color }),
  )
  // 보석(고급 이상): 허브 가운데 마름모, 단계가 오를수록 커지고 빛이 번쩍
  if (tierNo >= 1) {
    const s = 4.5 + tierNo * 0.9
    svg.append(el('path', { d: `M50 ${28.5 - s} L${50 + s * 0.75} 28.5 L50 ${28.5 + s} L${50 - s * 0.75} 28.5 Z`, fill: info.gem, stroke: NAVY, 'stroke-width': 1.8, 'stroke-linejoin': 'round', class: 'claw-gem' }))
  }
  svg.append(badge(info.badge, info.color))
  // 전설: 반짝이는 별 3개 (CSS 로 깜빡)
  if (four) {
    const star = (x, y, s, cls) => el('path', { d: `M${x} ${y - s} L${x + s * 0.25} ${y - s * 0.25} L${x + s} ${y} L${x + s * 0.25} ${y + s * 0.25} L${x} ${y + s} L${x - s * 0.25} ${y + s * 0.25} L${x - s} ${y} L${x - s * 0.25} ${y - s * 0.25} Z`, fill: '#fff', stroke: '#ffae00', 'stroke-width': 1, class: `claw-star ${cls}` })
    svg.append(star(14, 24, 7, 's1'), star(88, 62, 6, 's2'), star(30, 90, 5, 's3'))
  }
  return svg
}
