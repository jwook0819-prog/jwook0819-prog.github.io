// 그림 찍기 수정 검증 (개발용): 모바일 에뮬레이션으로 만들기 4단계 캡처 + 캔버스 DOM 검사. 사용: node tools/snapfix_shots.mjs <출력폴더> <포트> <normal|fail>
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const base = `http://127.0.0.1:${process.argv[3] || 5461}/`
const mode = process.argv[4] || 'normal'
mkdirSync(out, { recursive: true })
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const W = 375, H = 667
const port = 9600 + Math.floor(Math.random() * 300)
const prof = mkdtempSync(join(tmpdir(), 'sf-'))
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' })
try {
  let wsUrl
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')?.webSocketDebuggerUrl } catch {}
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
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); console.log('저장', name) }
  const waitFor = async (cond, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${cond})`)) return true; await sleep(300) } console.log('시간 초과:', cond); return false }
  await send('Page.enable'); await send('Runtime.enable')
  await send('Network.setUserAgentOverride', { userAgent: UA, platform: 'iPhone' })
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  if (mode === 'fail') {
    // 그림 찍기 전용 렌더러(powerPreference low-power)만 WebGL 컨텍스트 생성 실패로 만든다
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,a){if(/webgl/.test(t)&&a&&a.powerPreference==='low-power'){window.__snapFail=(window.__snapFail||0)+1;return null}return o.call(this,t,a)}})()` })
  }
  await send('Page.navigate', { url: `${base}?avatar=1&nopromo=1&noage=1&avatarreset=1&lang=ko` })
  await waitFor("!document.getElementById('loading')")
  const click = (sel) => `document.querySelector(${JSON.stringify(sel)})?.click()`
  const onMake = "document.body.dataset.screen==='avatarmake'"
  const canv = `JSON.stringify([...document.querySelectorAll('canvas')].map(c=>{const r=c.getBoundingClientRect(),s=getComputedStyle(c);return{id:c.id,cls:c.className,snap:c.dataset.snapCanvas||'',rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],display:s.display,pos:s.position,vis:s.visibility,op:s.opacity,z:s.zIndex}}))`
  const lay = `JSON.stringify({h:innerHeight,sh:document.documentElement.scrollHeight,bodyH:document.body.scrollHeight,mk:(()=>{const e=document.querySelector('.mk');if(!e)return null;const r=e.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height)]})(),nav:(()=>{const e=document.querySelector('.mk-nav');if(!e)return null;return Math.round(e.getBoundingClientRect().bottom)})(),fail:window.__snapFail||0,mkcs:(()=>{const e=document.querySelector('.mk');if(!e)return null;const s=getComputedStyle(e);return[e.className,s.position,s.top,s.bottom,s.height,e.parentElement.id,Math.round(e.parentElement.getBoundingClientRect().height)]})()})`
  const report = async (tag) => { console.log(tag, 'canvas', await ev(canv)); console.log(tag, '레이아웃', await ev(lay)) }
  await waitFor("document.querySelector('.mk-offer')")
  await report('시작')
  await ev(click('.mk-offer-btns .btn-primary')); await waitFor(onMake); await sleep(3000)
  await ev("(()=>{const i=document.querySelector('.mk-input'); i.value='콩이'; i.dispatchEvent(new Event('input'))})()"); await sleep(1200)
  await shot('1_name.png'); await report('1이름')
  await ev(click('.mk-next')); await sleep(3000); await shot('2_gender.png'); await report('2성별')
  await ev("document.querySelectorAll('.mk-gcard')[0].click()"); await ev(click('.mk-next')); await sleep(3000); await shot('3_skin.png'); await report('3피부')
  await ev("document.querySelectorAll('.mk-dot')[4].click()"); await ev(click('.mk-next')); await sleep(3000)
  await ev("document.querySelectorAll('.mk-chip')[1].click();document.querySelectorAll('.mk-dot')[3].click()"); await sleep(2500)
  await shot('4_hair.png'); await report('4머리')
  console.log('이미지', await ev("JSON.stringify([...document.querySelectorAll('.mk img')].map(i=>({src:(i.currentSrc||i.src).slice(0,30),w:i.naturalWidth,h:i.naturalHeight,hid:i.hidden})))"))
  ws.close()
} finally { proc.kill() }
