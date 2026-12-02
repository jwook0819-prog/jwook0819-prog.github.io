// 아주 작은 DOM 도우미. h('div', {class:'a', onclick: fn}, 자식...) — 자식은 문자열·노드·배열.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v)
    else if (k === 'html') el.innerHTML = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  const add = (c) => {
    if (c == null || c === false) return
    if (Array.isArray(c)) c.forEach(add)
    else el.append(c.nodeType ? c : document.createTextNode(String(c)))
  }
  kids.forEach(add)
  return el
}

// index.html 의 SVG 아이콘 모음(<symbol id="i-...">) 사용
export function icon(name, cls = '') {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', `ico ${cls}`.trim())
  const use = document.createElementNS(NS, 'use')
  use.setAttribute('href', `#i-${name}`)
  svg.append(use)
  return svg
}

// 별 n개(0~3) 줄. 켜진 별은 금색, 꺼진 별은 회색
export function starsRow(n, cls = '') {
  const row = h('span', { class: `stars-row ${cls}`.trim() })
  for (let i = 0; i < 3; i++) {
    const s = icon('star', i < n ? 'on' : 'off')
    row.append(s)
  }
  return row
}

// 진동 (설정이 꺼져 있으면 안 함). 앱은 AndroidManifest 의 VIBRATE 권한 필요
export function vibrate(pattern, enabled = true) {
  if (!enabled) return
  try {
    if (navigator.vibrate) navigator.vibrate(pattern)
  } catch {
    // 진동을 막은 브라우저는 무시
  }
}
