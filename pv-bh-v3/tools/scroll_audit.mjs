// 스크롤 점검 도구 (개발용). 화면·팝업마다 '내용이 화면보다 길 때 끝까지 스크롤로 볼 수 있는가'를 자동으로 검사한다.
// 개발 서버가 떠 있어야 한다 (DEV 빌드 전용 window.__ommNav 사용).
// 사용: node tools/scroll_audit.mjs <포트> <결과 md 경로> [크기들 예: 320x568,360x640,430x932,640x360] [시나리오 이름 일부(쉼표)] [lang=ko|en]
// 각 화면에서 보는 것:
//   1) 스크롤 영역(overflow-y 가 auto/scroll 이고 scrollHeight>clientHeight)의 높이 값
//   2) 스크롤 영역 안의 요소 중 touch-action 이 세로 팬을 막는 것(전역 * {touch-action:none} 때문에 생기는 '스크롤 안 됨')
//   3) 보이는 모든 말단 요소를 스크롤로 화면 안(클립 영역 포함)에 가져올 수 있는지 (못 오면 '닿지 않음')
//   4) 실제 터치 스와이프(CDP synthesizeScrollGesture)로 끝까지 내려가는지
//   5) 가로로 화면 밖으로 삐져나온 요소
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const port0 = process.argv[2] || '5511'
const outMd = process.argv[3] || 'scroll_audit_result.md'
const sizes = (process.argv[4] || '320x568,360x640,430x932,640x360').split(',').map((s) => s.split('x').map(Number))
const only = (process.argv[5] || '').split(',').filter(Boolean)
const lang = process.argv[6] || 'ko'
const base = `http://127.0.0.1:${port0}/`
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- 페이지 안에서 도는 점검 함수 ----
const AUDIT = `(() => {
  const H = innerHeight, W = innerWidth
  const pops = [...document.querySelectorAll('.popup.show')]
  const scr = [...document.querySelectorAll('.screen.show')]
  const scope = pops.length ? pops[pops.length - 1] : scr[scr.length - 1]
  if (!scope) return { error: '화면 없음' }
  const vis = (e) => { const d = e.closest('details:not([open])'); if (d && e.tagName !== 'SUMMARY' && !e.closest('summary')) return false; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 }
  const name = (e) => (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\\s+/).join('.') : e.tagName.toLowerCase()) + (e.children.length === 0 && e.textContent ? '(' + e.textContent.trim().slice(0, 12) + ')' : '')
  const all = [scope, ...scope.querySelectorAll('*')]
  const inSvg = (e) => !!e.closest('svg') && e.tagName.toLowerCase() !== 'svg'
  const scrollers = all.filter((e) => { const cs = getComputedStyle(e); return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 1 && vis(e) })
  const leaves = all.filter((e) => !inSvg(e) && vis(e) && !e.classList.contains('backdrop') && (e.children.length === 0 || e.tagName === 'BUTTON' || e.tagName === 'svg' || e.tagName === 'IMG'))
  const out = { scope: name(scope), W, H, docOverX: document.documentElement.scrollWidth > W + 1, scrollers: [], touchBad: [], unreachable: [], overX: [], hiddenClip: [] }
  const okPanY = (v) => v === 'auto' || v === 'manipulation' || v.includes('pan-y')
  // 1~2) 스크롤 영역
  scrollers.forEach((s, i) => {
    s.setAttribute('data-aud', String(i))
    const cs = getComputedStyle(s)
    const r = s.getBoundingClientRect()
    const bad = []
    for (const e of s.querySelectorAll('*')) {
      if (inSvg(e) || !vis(e)) continue
      let ok = true
      for (let a = e; ; a = a.parentElement) { if (!okPanY(getComputedStyle(a).touchAction)) { ok = false; break } if (a === s) break }
      if (!ok) bad.push(name(e))
    }
    if (!okPanY(cs.touchAction)) bad.unshift('(스크롤 영역 자신) ' + name(s))
    out.scrollers.push({ el: name(s), overflowY: cs.overflowY, scrollHeight: s.scrollHeight, clientHeight: s.clientHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), touchAction: cs.touchAction })
    if (bad.length) out.touchBad.push({ scroller: name(s), count: bad.length, sample: bad.slice(0, 4) })
  })
  // 보이는 비율 (조상 중 overflow 가 visible 이 아닌 상자와 화면으로 잘라낸 뒤)
  const frac = (e) => {
    const r = e.getBoundingClientRect(); if (r.width * r.height === 0) return 1
    let L = 0, T = 0, R = W, B = H
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const b = a.getBoundingClientRect(); L = Math.max(L, b.left); T = Math.max(T, b.top); R = Math.min(R, b.right); B = Math.min(B, b.bottom) }
    }
    const w = Math.max(0, Math.min(r.right, R) - Math.max(r.left, L)), h = Math.max(0, Math.min(r.bottom, B) - Math.max(r.top, T))
    return (w * h) / (r.width * r.height)
  }
  const xScroller = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 1) return true } return false }
  // 3) 닿는지: 밖으로 나간 말단 요소를 스크롤 가능한 조상으로 끌어와 본다
  for (const e of leaves) {
    if (xScroller(e)) continue
    if (frac(e) >= 0.9) continue
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (!((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && a.scrollHeight > a.clientHeight + 1)) continue
      const b = a.getBoundingClientRect(), r = e.getBoundingClientRect()
      if (r.bottom > Math.min(b.bottom, H)) a.scrollTop += r.bottom - Math.min(b.bottom, H) + 2
      else if (r.top < Math.max(b.top, 0)) a.scrollTop -= Math.max(b.top, 0) - r.top + 2
    }
    const f = frac(e)
    if (f < 0.9) out.unreachable.push({ el: name(e), visible: Math.round(f * 100) + '%', bottom: Math.round(e.getBoundingClientRect().bottom) })
  }
  scrollers.forEach((s) => (s.scrollTop = 0))
  // 5) 가로 삐져나감
  for (const e of leaves) { if (xScroller(e)) continue; const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) { let clipped = false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX === 'hidden' || cs.overflowX === 'clip') clipped = true } out.overX.push({ el: name(e), left: Math.round(r.left), right: Math.round(r.right), clippedByHidden: clipped }) } }
  // 스와이프 대상 점: 스크롤 영역 안에서 가운데 가까운 말단 요소 위
  out.swipe = scrollers.map((s, i) => {
    const r = s.getBoundingClientRect()
    const cy = (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2, cx = (Math.max(r.left, 0) + Math.min(r.right, W)) / 2
    let best = null, bd = 1e9
    for (const e of leaves) { if (!s.contains(e) || e === s) continue; const q = e.getBoundingClientRect(); if (q.top < Math.max(r.top, 0) || q.bottom > Math.min(r.bottom, H)) continue; const d = Math.abs((q.top + q.bottom) / 2 - cy) + Math.abs((q.left + q.right) / 2 - cx); if (d < bd) { bd = d; best = q } }
    const px = best ? (best.left + best.right) / 2 : cx, py = best ? (best.top + best.bottom) / 2 : cy
    return { i, x: Math.round(px), y: Math.round(py), on: document.elementFromPoint(px, py) ? name(document.elementFromPoint(px, py)) : '?' }
  })
  return out
})()`

async function session(url, W, H, steps) {
  const port = 9800 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'sa-'))
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' })
  try {
    let wsUrl
    for (let i = 0; i < 60 && !wsUrl; i++) {
      try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')?.webSocketDebuggerUrl } catch { /* 아직 */ }
      if (!wsUrl) await sleep(250)
    }
    const ws = new WebSocket(wsUrl)
    await new Promise((r) => (ws.onopen = r))
    let id = 0
    const pend = new Map()
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data)
      if (d.id && pend.has(d.id)) pend.get(d.id)(d)
      else if (d.method === 'Runtime.exceptionThrown') console.log('페이지 오류:', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text)
    }
    const send = (method, params = {}) => new Promise((res) => { pend.set(++id, res); ws.send(JSON.stringify({ id, method, params })) })
    const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value
    const shot = async (path) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path, Buffer.from(r.result.data, 'base64')) }
    const waitFor = async (cond, ms = 150000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${cond})`)) return true; await sleep(300) } console.log('시간 초과:', cond); return false }
    await send('Page.enable'); await send('Runtime.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__ommBoot = true' })
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await send('Page.navigate', { url })
    await waitFor("!document.getElementById('loading') && window.__ommNav")
    // 실제 손가락처럼: 터치 시작 → 위로 여러 번 움직임 → 끝 (touch-action 이 막으면 스크롤이 안 된다)
    const swipe = async (x, y) => {
      const y0 = Math.min(H - 5, y + 40)
      const stepPx = Math.max(6, Math.min(22, (y0 - 5) / 12))
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0, id: 1 }] })
      for (let k = 1; k <= 12; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - k * stepPx, id: 1 }] }); await sleep(16) }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await sleep(350)
    }
    await steps({ ev, send, shot, waitFor, swipe })
    ws.close()
  } finally { proc.kill() }
}

// ---- 시나리오 ----
const J = JSON.stringify
const nav = (name, params) => `__ommNav.boot('home'); setTimeout(()=>__ommNav.push(${J(name)}, ${J(params || {})}), 400)`
const click = (sel, idx = 0) => `document.querySelectorAll(${J(sel)})[${idx}]?.click()`
const setStore = (body) => `import('/src/storage.js').then((m)=>m.update((s)=>{${body}}))`
const reset = `__ommNav.boot('home')`
const scenarios = [
  { name: '홈', run: reset, wait: 1500 },
  { name: '캐릭터-아이템탭', run: nav('charpage', { tab: 0, slot: 'top' }), wait: 3500 },
  { name: '캐릭터-외형탭', run: nav('charpage', { tab: 1 }), wait: 2500 },
  { name: '캐릭터-집게탭(전설 보유)', pre: setStore('s.clawTier=4;s.clawUse=-1'), run: nav('charpage', { tab: 2 }), wait: 2000 },
  { name: '캐릭터-집게탭(일반만)', pre: setStore('s.clawTier=0;s.clawUse=-1'), run: nav('charpage', { tab: 2 }), wait: 2000 },
  { name: '상점-코인탭', run: nav('shop', { tab: 0 }), wait: 2500 },
  { name: '상점-커스텀>집게', run: nav('shop', { tab: 1, sub: 0 }), wait: 2500 },
  { name: '상점-커스텀>캐릭터', run: nav('shop', { tab: 1, sub: 1 }), wait: 3500 },
  { name: '상점-커스텀>캐릭터(등급 펼침)', run: nav('shop', { tab: 1, sub: 1 }), after: click('.sc-tog', 0), wait: 3500 },
  { name: '상점-패키지탭', run: nav('shop', { tab: 2 }), wait: 2500 },
  { name: '아이템 상세 팝업', run: nav('shop', { tab: 1, sub: 1 }), after: click('.sc-card', 0), wait: 3500 },
  { name: '월 달력 출석 팝업', run: `__ommNav.boot('home'); setTimeout(()=>__ommNav.push('attend'), 400)`, wait: 2000 },
  { name: '비밀의 섬 설명 팝업', pre: setStore('s.supporter={sup:0,supN:0,buy:0,buyN:0,seeded:true,seen:false,intro:false}'), run: nav('supporterisle'), wait: 3500 },
  { name: '만들기 팝업(기존 이용자)', pre: `import('/src/avatar/avatar.js').then((a)=>import('/src/storage.js').then((m)=>m.update((s)=>{s.avatar=a.defaultAvatar();s.tutorialDone=true})))`, run: `__ommNav.boot('home'); setTimeout(()=>__ommNav.push('makeoffer'), 400)`, wait: 2000 },
  ...[0, 1, 2, 3, 4, 5].map((n) => ({ name: `만들기 ${n + 1}단계`, run: `__ommNav.boot('home'); setTimeout(()=>__ommNav.push('avatarmake'), 400)`, after: Array(n).fill(click('.mk-next')).join(';'), wait: 3500 })),
]

const rows = []
const detail = []
const pickScen = scenarios.filter((s) => !only.length || only.some((o) => s.name.includes(o)))
for (const [W, H] of sizes) {
  const url = `${base}?avatar=1&avatarall=1&avatarmade=f,2,1&own=all&claw=4&coins=5000&nopromo=1&noage=1&lang=${lang}&attend=1-12&day=13&support=0,0,0`
  await session(url, W, H, async (c) => {
    await sleep(3500)
    for (const sc of pickScen) {
      if (sc.pre) { await c.ev(sc.pre); await sleep(500) }
      await c.ev(sc.run); await sleep(sc.wait)
      if (sc.after) { await c.ev(sc.after); await sleep(1800) }
      const r = await c.ev(AUDIT)
      if (!r || r.error) { rows.push([sc.name, `${W}x${H}`, '점검 실패', r?.error || '']); continue }
      // 실제 터치 스와이프
      const gest = []
      for (const sw of r.swipe) {
        const sel = `[data-aud="${sw.i}"]`
        const before = await c.ev(`document.querySelector('${sel}')?.scrollTop`)
        for (let k = 0; k < 8; k++) {
          await c.swipe(sw.x, sw.y)
          const cur = await c.ev(`(()=>{const e=document.querySelector('${sel}');return e?e.scrollTop:null})()`)
          if (cur === null) break
        }
        const st = await c.ev(`(()=>{const e=document.querySelector('${sel}');return e?{top:Math.round(e.scrollTop),max:e.scrollHeight-e.clientHeight}:null})()`)
        gest.push({ scroller: r.scrollers[sw.i].el, from: before, ...st, on: sw.on })
        await c.ev(`document.querySelector('${sel}').scrollTop=0`)
      }
      const gestBad = gest.filter((g) => !g.max || g.top < g.max - 2)
      const problems = []
      if (r.touchBad.length) problems.push('터치막힘 ' + r.touchBad.map((t) => `${t.scroller}:${t.count}개(${t.sample.slice(0, 2).join(',')})`).join('; '))
      if (r.unreachable.length) problems.push('닿지않음 ' + r.unreachable.slice(0, 3).map((u) => `${u.el}@${u.bottom}`).join(', '))
      if (gestBad.length) problems.push('스와이프실패 ' + gestBad.map((g) => `${g.scroller} ${g.top}/${g.max}`).join(', '))
      if (r.overX.filter((o) => !o.clippedByHidden).length) problems.push('가로삐짐 ' + r.overX.slice(0, 3).map((o) => o.el).join(', '))
      if (r.docOverX) problems.push('문서 가로 넘침')
      rows.push([sc.name, `${W}x${H}`, problems.length ? 'X ' + problems.join(' | ') : 'OK', r.scrollers.length ? r.scrollers.map((s) => `${s.el} ${s.clientHeight}/${s.scrollHeight}`).join('; ') : '(스크롤 없음)'])
      detail.push({ name: sc.name, size: `${W}x${H}`, r, gest })
      console.log(`${W}x${H} ${sc.name}:`, problems.length ? 'X ' + problems.join(' | ') : 'OK', '|', r.scrollers.map((s) => `${s.el} ${s.clientHeight}/${s.scrollHeight}`).join('; ') || '(스크롤 없음)')
    }
  })
}
const md = ['# 스크롤 점검 결과 (tools/scroll_audit.mjs)', '', `언어 ${lang}, 크기 ${sizes.map((s) => s.join('x')).join(', ')}`, '', '| 화면 | 크기 | 결과 | 스크롤 영역(보이는 높이/전체 높이) |', '|---|---|---|---|', ...rows.map((r) => `| ${r.join(' | ')} |`), ''].join('\n')
writeFileSync(outMd, md)
writeFileSync(outMd.replace(/\.md$/, '.json'), JSON.stringify(detail, null, 1))
console.log('저장', outMd)
process.exit(0)
