// 캐릭터 만들기 화면 캡처 (개발용). 개발 서버가 떠 있어야 한다. 사용: node tools/avatarmake_shots.mjs <출력폴더> <포트> <ko|en|big|old|new|all>
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const base = `http://127.0.0.1:${process.argv[3] || 5431}/`
const mode = 0
mkdirSync(out, { recursive: true })
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session(url, W, H, steps) {
  const port = 9800 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'mk-'))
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
    const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); console.log('저장', name) }
    const waitFor = async (cond, ms = 150000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${cond})`)) return true; await sleep(300) } console.log('시간 초과:', cond); return false }
    await send('Page.enable'); await send('Runtime.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__ommBoot = true' })
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
    await send('Page.navigate', { url })
    await waitFor("!document.getElementById('loading')")
    await steps({ ev, shot, waitFor, sleep })
    ws.close()
  } finally { proc.kill() }
}
const base0 = base
const OV = `(()=>{const sel=['.cp-card','.cp-tab','.home-coin','.home-cal','.cal-streak','.neon','.hm','.hm-char','.hc-name','.hc-makebtn','.btn-start','.home-world','.menu-btn'];const els=sel.flatMap(s=>[...document.querySelectorAll(s)].map((e,i)=>({n:s+i,r:e.getBoundingClientRect()}))).filter(x=>x.r.width>0);const o=[];for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i].r,b=els[j].r;const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),hh=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>1&&hh>1)o.push(els[i].n+'x'+els[j].n+':'+Math.round(w)+'x'+Math.round(hh))}const nm=document.querySelector('.hc-name');const rw=document.querySelector('.hc-row');return JSON.stringify({ovl:o,name:nm&&{sw:nm.scrollWidth,cw:nm.clientWidth,rowW:rw.clientWidth,fs:nm.style.fontSize,x0:Math.round(nm.getBoundingClientRect().left),x1:Math.round(nm.getBoundingClientRect().right)},over:document.documentElement.scrollWidth>innerWidth,btn:[...document.querySelectorAll('.btn-start,.home-world,.menu-btn,.home-cal,.home-plus')].map(e=>{const r=e.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)})})})()`
const jobs = JSON.parse(process.argv[5])
for (const [name, W, H, q, wait, after] of jobs) {
  await session(`${base0}?avatar=1&nopromo=1&noage=1&${q}`, W, H, async (c) => {
    await c.waitFor(wait || "document.querySelector('.home.show')"); await c.sleep(3500)
    if (after) await c.ev(after), await c.sleep(2500)
    console.log(name, await c.ev(OV))
    await c.shot(name + '.png')
  })
}
