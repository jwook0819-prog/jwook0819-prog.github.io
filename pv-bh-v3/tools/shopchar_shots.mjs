// 캐릭터 만들기 화면 캡처 (개발용). 개발 서버가 떠 있어야 한다. 사용: node tools/avatarmake_shots.mjs <출력폴더> <포트> <ko|en|big|old|new|all>
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const base = `http://127.0.0.1:${process.argv[3] || 5431}/`
const mode = process.argv[4] || 'all'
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
    const waitFor = async (cond, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(`!!(${cond})`)) return true; await sleep(300) } console.log('시간 초과:', cond); return false }
    await send('Page.enable'); await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
    await send('Page.navigate', { url })
    await waitFor("!document.getElementById('loading')")
    await steps({ ev, shot, waitFor, sleep })
    ws.close()
  } finally { proc.kill() }
}
const click = (sel) => `document.querySelector(${JSON.stringify(sel)})?.click()`
const q = (extra) => `${base}?avatar=1&avatarmade=f,2,1&go=shop&tab=1&sub=1&nopromo=1&noage=1&${extra}`
const info = "JSON.stringify({cards:document.querySelectorAll('.sc-card').length,chips:[...document.querySelectorAll('.sc-tog')].map(c=>c.textContent+':'+Math.round(c.getBoundingClientRect().height)),over:document.documentElement.scrollWidth>innerWidth})"
async function run(name, W, H, lang, coins, steps) {
  await session(q(`lang=${lang}&coins=${coins}`), W, H, async (c) => {
    await c.waitFor("document.querySelector('.sc-card')"); await c.sleep(3500)
    await steps(c, name)
  })
}
const popup = async ({ ev, shot, sleep }, name, idx, tag) => {
  await ev(`document.querySelectorAll('.sc-card')[${idx}].click()`); await sleep(3000)
  console.log(name, tag, await ev("[...document.querySelectorAll('.sc-pop button')].map(b=>b.textContent+':'+Math.round(b.getBoundingClientRect().height)).join(' | ')"))
  await shot(`${name}_${tag}.png`)
}
if (mode === 'all' || mode === 'ko') {
  await run('ko360', 360, 640, 'ko', 5000, async (c, n) => {
    console.log(await c.ev(info)); await c.shot(`${n}_1_list.png`)
    await c.ev("document.querySelectorAll('.sc-tog')[0].click()"); await c.sleep(400); await c.ev("[...document.querySelectorAll('.sc-opt')].find(b=>b.textContent==='희귀').click()"); await c.sleep(2500); await c.shot(`${n}_2_grade_rare.png`)
    await c.ev("document.querySelectorAll('.sc-tog')[0].click()"); await c.sleep(400); await c.ev("[...document.querySelectorAll('.sc-opt')].find(b=>b.textContent==='전체').click()"); await c.sleep(1500)
    // 살 수 있는 카드(가격 있는 것) 중 싼 것
    const cheap = await c.ev("[...document.querySelectorAll('.sc-card')].findIndex(b=>b.classList.contains('buy'))")
    await popup(c, n, cheap, '3_popup_buy')
    await c.ev(click('.sc-pop-btns .btn-primary')); await c.sleep(3500); await c.shot(`${n}_5_bought.png`)
    await c.ev(click('.sc-pop-btns .btn')); await c.sleep(1500)
    const own = await c.ev("[...document.querySelectorAll('.sc-card')].findIndex(b=>b.classList.contains('owned'))")
    await popup(c, n, own, '6_popup_owned')
    await c.ev(click('.sc-pop-btns .btn-primary')); await c.sleep(1500); await c.shot(`${n}_7_worn.png`)
  })
  await run('ko360b', 360, 640, 'ko', 100, async (c, n) => {
    const exp = await c.ev("[...document.querySelectorAll('.sc-card')].findIndex(b=>b.classList.contains('buy'))")
    await popup(c, n, exp, '4_popup_short')
  })
}
if (mode === 'all' || mode === 'en') {
  await run('en375', 375, 667, 'en', 5000, async (c, n) => {
    console.log(await c.ev(info)); await c.shot(`${n}_1_list.png`)
    const i = await c.ev("[...document.querySelectorAll('.sc-card')].findIndex(b=>b.classList.contains('buy'))")
    await popup(c, n, i, '2_popup')
  })
}
if (mode === 'all' || mode === 'big') {
  await run('ko430', 430, 932, 'ko', 5000, async (c, n) => { console.log(await c.ev(info)); await c.shot(`${n}_1_list.png`) })
}
process.exit(0)
