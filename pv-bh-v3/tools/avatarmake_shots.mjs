// 캐릭터 만들기 화면 캡처 (개발용). 개발 서버가 떠 있어야 한다. 사용: node tools/avatarmake_shots.mjs <출력폴더> <포트> <ko|en|big|old|new|all>
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const base = `http://localhost:${process.argv[3] || 5198}/`
const mode = process.argv[4] || 'all'
mkdirSync(out, { recursive: true })
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session(url, W, H, steps) {
  const port = 9300 + Math.floor(Math.random() * 500)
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
const setName = (v) => `(()=>{const i=document.querySelector('.mk-input'); i.value=${JSON.stringify(v)}; i.dispatchEvent(new Event('input'))})()`
const onMake = "document.body.dataset.screen==='avatarmake'"
const q = (extra) => `${base}?avatar=1&nopromo=1&noage=1&${extra}`

if (mode === 'all' || mode === 'ko') {
  await session(q('avatarreset=1&lang=ko'), 360, 640, async ({ ev, shot, waitFor, sleep }) => {
    await waitFor(onMake); await sleep(2500)
    await shot('mk_ko_1_welcome.png')
    const names = ['', '', 'gender', 'skin', 'hair', 'name', 'done']
    for (let s = 2; s <= 6; s++) {
      await ev(click('.mk-next')); await sleep(300)
      if (s === 5) await ev(setName('콩이'))
      await sleep(2500)
      await shot(`mk_ko_${s}_${names[s]}.png`)
      if (s === 2) await ev("document.querySelectorAll('.mk-gcard')[0].click()")
      if (s === 3) await ev("document.querySelectorAll('.mk-dot')[4].click()")
      if (s === 4) { await ev("document.querySelectorAll('.mk-chip')[1].click();document.querySelectorAll('.mk-dot')[3].click()"); await sleep(2000); await shot('mk_ko_4b_hair_pick.png') }
    }
  })
}
if (mode === 'all' || mode === 'en') {
  await session(q('avatarreset=1&lang=en'), 360, 640, async ({ ev, shot, waitFor, sleep }) => {
    await waitFor(onMake); await sleep(2000)
    await shot('mk_en_1_welcome.png')
    await ev(click('.mk-next')); await sleep(2000); await shot('mk_en_2_gender.png')
    for (let i = 0; i < 2; i++) { await ev(click('.mk-next')); await sleep(300) }
    await sleep(2000); await shot('mk_en_4_hair.png')
    await ev(click('.mk-next')); await sleep(500)
    await ev(setName('Sunny day')); await sleep(2000)
    await shot('mk_en_5_name.png')
    await ev(setName('abcdefghijklmnop')); await sleep(500)
    await shot('mk_en_5_name_long.png')
    await ev(setName('시발')); await sleep(500)
    await shot('mk_ko_5_name_bad.png')
    await ev(setName('Sunny')); await sleep(300)
    await ev(click('.mk-next')); await sleep(2500)
    await shot('mk_en_6_done.png')
  })
}
if (mode === 'all' || mode === 'big') {
  await session(q('avatarreset=1&lang=ko'), 430, 932, async ({ ev, shot, waitFor, sleep }) => {
    await waitFor(onMake); await sleep(1500)
    await ev(click('.mk-next')); await sleep(2500); await shot('mk_big_gender_430x932.png')
    for (let i = 0; i < 4; i++) { await ev(click('.mk-next')); await sleep(500) }
    await sleep(3000)
    await shot('mk_big_done_430x932.png')
  })
}
if (mode === 'all' || mode === 'old') {
  await session(q('avatarreset=1&lang=ko'), 360, 640, async ({ ev, shot, waitFor, sleep }) => {
    await waitFor(onMake); await sleep(1500)
    console.log('만들기 중 출석 팝업 개수:', await ev("document.querySelectorAll('.att-sheet').length"))
    await shot('mk_flow_old_welcome.png')
    for (let i = 0; i < 6; i++) { await ev(click('.mk-next')); await sleep(400) }
    await sleep(2500)
    await shot('mk_flow_old_after_attend.png')
    console.log('끝난 뒤 화면:', await ev('document.body.dataset.screen'), '출석 팝업:', await ev("document.querySelectorAll('.att-sheet').length"), 'made 저장:', await ev("(localStorage.getItem('omg_save')||'').includes('\"made\":true')"))
  })
}
if (mode === 'all' || mode === 'new') {
  await session(q('avatarreset=new&lang=ko'), 360, 640, async ({ ev, shot, waitFor, sleep }) => {
    await sleep(3000)
    console.log('신규 첫 홈: 화면', await ev('document.body.dataset.screen'), '만들기 뜸?', await ev("!!document.querySelector('.mk')"))
    await shot('mk_flow_new_home_before_tutorial.png')
    await ev("import('/src/storage.js').then((m)=>m.update((s)=>{s.tutorialDone=true}))")
    await ev(click('.a3-dock .menu-btn:first-child')); await sleep(800)
    await ev('history.back()'); await sleep(800)
    await waitFor(onMake, 8000); await sleep(1500)
    console.log('튜토리얼 뒤 홈에서 만들기:', await ev("document.body.dataset.screen"), '출석 팝업 개수:', await ev("document.querySelectorAll('.att-sheet').length"))
    await shot('mk_flow_new_welcome.png')
    for (let i = 0; i < 6; i++) { await ev(click('.mk-next')); await sleep(400) }
    await sleep(2500)
    console.log('끝난 뒤 화면:', await ev('document.body.dataset.screen'), '출석 팝업:', await ev("document.querySelectorAll('.att-sheet').length"))
    await shot('mk_flow_new_after_attend.png')
  })
}
if (mode === 'dbg') await session(q('avatarreset=1&lang=ko'), 360, 640, async ({ ev, sleep }) => { await sleep(3000); console.log(await ev("(async()=>{const s=await import('/src/storage.js');const c=await import('/src/config.js');const f=await import('/src/avatar/makeFlow.js');const a=await import('/src/age.js');const st=s.get();return JSON.stringify({on:c.AVATAR_ON,td:st.tutorialDone,made:st.avatar&&st.avatar.made,age:a.getAgeGroup(),due:f.makeDue(st,c.AVATAR_ON),scr:document.body.dataset.screen})})()")) })
process.exit(0)
