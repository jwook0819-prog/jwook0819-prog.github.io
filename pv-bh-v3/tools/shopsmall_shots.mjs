// 상점 > 커스텀 > 캐릭터 탭 크기 캡처 (개발용). 개발 서버가 떠 있어야 한다.
// 사용: node tools/shopsmall_shots.mjs <출력폴더> <포트> [크기들 360x640,375x667,430x932] [lang]
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const base = `http://127.0.0.1:${process.argv[3] || 5511}/`
const sizes = (process.argv[4] || '360x640').split(',').map((s) => s.split('x').map(Number))
const lang = process.argv[5] || 'ko'
mkdirSync(out, { recursive: true })
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function session(url, W, H, steps) {
  const port = 9800 + Math.floor(Math.random() * 150)
  const prof = mkdtempSync(join(tmpdir(), 'ss-'))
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
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) pend.get(d.id)(d) }
    const send = (method, params = {}) => new Promise((res) => { pend.set(++id, res); ws.send(JSON.stringify({ id, method, params })) })
    const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value
    const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); console.log('저장', name) }
    const waitFor = async (cond, ms = 150000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${cond})`)) return true; await sleep(300) } console.log('시간 초과:', cond); return false }
    await send('Page.enable'); await send('Runtime.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__ommBoot = true' })
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
    await send('Page.navigate', { url })
    await waitFor("!document.getElementById('loading')")
    await steps({ ev, shot, waitFor })
    ws.close()
  } finally { proc.kill() }
}
const INFO = `(()=>{const r=(s)=>[...document.querySelectorAll(s)].map(e=>{const b=e.getBoundingClientRect();return Math.round(b.width)+'x'+Math.round(b.height)});const cards=[...document.querySelectorAll('.sc-card')];const trunc=cards.filter(c=>{const n=c.querySelector('.sc-name');return n&&n.scrollWidth>n.clientWidth+1}).length;const tabs=r('.pg-tab').slice(0,3), sub=r('.claw-subtab');const g=document.querySelector('.sc-gridwrap').getBoundingClientRect();const vis=cards.filter(c=>{const b=c.getBoundingClientRect();return b.top>=g.top-1&&b.bottom<=g.bottom+1}).length;return JSON.stringify({card0:r('.sc-card')[0],cols:new Set(cards.map(c=>Math.round(c.getBoundingClientRect().left))).size,truncatedNames:trunc+'/'+cards.length,fullyVisibleCards:vis,tog:r('.sc-tog'),pgTab:tabs,subTab:sub,gridwrap:Math.round(g.height),over:document.documentElement.scrollWidth>innerWidth})})()`
for (const [W, H] of sizes) {
  const tag = `${lang}_${W}x${H}`
  await session(`${base}?avatar=1&avatarall=1&avatarmade=f,2,1&own=starter&coins=5000&nopromo=1&noage=1&lang=${lang}&go=shop&tab=1&sub=1`, W, H, async (c) => {
    await c.waitFor("document.querySelector('.sc-card')"); await sleep(4500)
    console.log(tag, await c.ev(INFO))
    await c.shot(`${tag}_1_base.png`)
    await c.ev("document.querySelectorAll('.sc-tog')[0].click()"); await sleep(600); await c.shot(`${tag}_2_grade_open.png`)
    console.log(tag, 'menu', await c.ev("(()=>{const m=document.querySelector('.sc-menu').getBoundingClientRect();return Math.round(m.top)+'-'+Math.round(m.bottom)+' of '+innerHeight})()"))
    await c.ev("[...document.querySelectorAll('.sc-opt')][2].click()"); await sleep(1500); await c.shot(`${tag}_3_grade_pick.png`)
    await c.ev("document.querySelectorAll('.sc-tog')[0].click()"); await sleep(300); await c.ev("document.querySelectorAll('.sc-opt')[0].click()"); await sleep(1200)
    await c.ev("document.querySelectorAll('.sc-tog')[1].click()"); await sleep(600); await c.shot(`${tag}_4_slot_open.png`)
    await c.ev("document.querySelectorAll('.sc-opt')[0].click()"); await sleep(1000)
    await c.ev("(()=>{const g=document.querySelector('.sc-gridwrap');g.scrollTop=g.scrollHeight})()"); await sleep(2500); await c.shot(`${tag}_5_scroll_end.png`)
    console.log(tag, 'end', await c.ev("(()=>{const g=document.querySelector('.sc-gridwrap');const l=[...document.querySelectorAll('.sc-card')].pop().getBoundingClientRect();return JSON.stringify({top:g.scrollTop,max:g.scrollHeight-g.clientHeight,lastBottom:Math.round(l.bottom),gridBottom:Math.round(g.getBoundingClientRect().bottom)})})()"))
  })
}
process.exit(0)
