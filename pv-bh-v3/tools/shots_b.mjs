// 2단계 B 스크린샷 (개발용): 저장 값을 심고 화면별로 430x932 캡처. 개발 서버가 떠 있어야 한다.
// 실행: node tools/shots_b.mjs [주소, 기본 http://localhost:5311/] [출력 폴더, 기본 ../docs/screenshots]
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.argv[2] || 'http://localhost:5311/'
const OUT = process.argv[3] || '../docs/screenshots'
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 심을 저장 (v2). 오늘 날짜·요일 표는 페이지 안에서 채운다
const seedJs = (extra = '{}') => `(()=>{
  const p=(n)=>String(n).padStart(2,'0');const d=new Date();const today=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
  const TABLE=[['d_drop5','d_grade3_1','d_clear3'],['d_drop5','d_dolls5','d_clear1'],['d_drop5','d_grade1_3','d_clear2'],['d_drop5','d_grade2_1','d_grab2'],['d_drop5','d_dolls6','d_clear1'],['d_drop5','d_kinds3','d_clear_nc1'],['d_drop5','d_dolls8','d_clear2']];
  const s={version:2,createdAt:Date.now(),coins:420,lastRefill:Date.now(),
    progress:{korea:{stars:[3,3,2,3,1,2,1,0,0]}},
    countries:{korea:{cleared:false,rewarded:false,stamp:false,clearedAt:0}},
    collection:{mongle:{count:5,shards:4,enhance:0,seen:true,new:true},songpyeon:{count:3,shards:2,enhance:0,seen:true,new:false},rabbit:{count:2,shards:2,enhance:0,seen:true,new:false},magpie:{count:1,shards:0,enhance:0,seen:true,new:true}},
    dexClaimed:{korea:false},
    quests:{date:today,daily:TABLE[d.getDay()],progress:[5,1,0],claimed:[false,false,false,false],kinds:['mongle'],achievements:{dolls:0,stages:0,dex:0,stars:0,countries:0}},
    settings:{quality:'auto',lang:'ko',vibration:true},stats:{plays:12,drops:30,dolls:11}};
  Object.assign(s,${extra});
  localStorage.setItem('omg_save',JSON.stringify(s));
})()`

async function shot(name, query, seedExtra, cond, extraMs, run) {
  const port = 9300 + Math.floor(Math.random() * 500)
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shotb-'))}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=430,932', 'about:blank'], { stdio: 'ignore' })
  try {
    let wsUrl
    for (let i = 0; i < 60 && !wsUrl; i++) {
      try {
        wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')?.webSocketDebuggerUrl
      } catch {
        await sleep(250)
      }
    }
    const ws = new WebSocket(wsUrl)
    await new Promise((r) => (ws.onopen = r))
    let id = 0
    const pending = new Map()
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data)
      if (d.id && pending.has(d.id)) pending.get(d.id)(d)
      else if (d.method === 'Runtime.exceptionThrown') console.log('페이지 오류:', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text)
    }
    const send = (method, params = {}) => new Promise((res) => (pending.set(++id, res), ws.send(JSON.stringify({ id, method, params }))))
    const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: seedJs(seedExtra) })
    await send('Page.navigate', { url: BASE + query })
    const t0 = Date.now()
    while (Date.now() - t0 < 110000) {
      await sleep(300)
      if (await ev(`(()=>{try{return !!(${cond})}catch(e){return false}})()`)) break
    }
    if (run) await ev(run)
    await sleep(extraMs)
    const png = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(OUT, name), Buffer.from(png.result.data, 'base64'))
    console.log('저장:', name)
    ws.close()
  } finally {
    proc.kill()
  }
}

const only = process.argv[4]
const jobs = {
  quests: () => shot('app_quests.png', '?go=quests', '{}', "document.body.dataset.screen==='quests'", 900),
  dex: () => shot('app_collection.png', '?go=dex', '{}', "document.body.dataset.screen==='dex'", 1500),
  detail: () => shot('app_collection_detail.png', '?go=detail&id=rabbit', '{}', "document.querySelector('.dd-canvas')", 2500),
  world: () => shot('app_worldmap.png', '?go=world', '{countries:{korea:{cleared:true,rewarded:true,stamp:true,clearedAt:1}},progress:{korea:{stars:[3,3,3,2,3,3,2,3,3]}},collection:{},quests:{date:"2999-01-01",daily:[],progress:[0,0,0],claimed:[false,false,false,false],kinds:[],achievements:{dolls:0,stages:0,dex:0,stars:0,countries:0}}}', "document.body.dataset.screen==='world'", 900),
  clear: () => shot('app_country_clear.png', '?go=clear', '{progress:{korea:{stars:[3,3,3,2,3,3,2,3,3]}}}', "document.querySelector('.cc.play')", 4200),
  shop: () => shot('app_shop.png', '?go=shop', '{}', "document.body.dataset.screen==='shop'", 900),
  home: () => shot('app_home_dots.png', '', '{}', "document.body.dataset.screen==='home'", 1200),
}
for (const [k, fn] of Object.entries(jobs)) if (!only || only === k) await fn()
process.exit(0)
