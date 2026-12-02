// 헤드리스 Edge 스크린샷 도구 (개발용). 개발 서버(npm run dev)가 떠 있어야 한다.
// 사용: node tools/shot.mjs <url> <저장경로.png> [조건식] [추가대기ms] [가로x세로]
//  - 조건식: 페이지에서 true 가 될 때까지 기다리는 JS 식 (기본: 로딩 화면이 사라질 때까지)
//  - 예: node tools/shot.mjs "http://localhost:5199/?go=map" ../docs/screenshots/app_stagemap.png "document.body.dataset.screen==='stagemap'" 1500
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [url, out, cond = "!document.getElementById('loading')", extra = '800', size = '430x932'] = process.argv.slice(2)
const [W, H] = size.split('x').map(Number)
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const port = 9300 + Math.floor(Math.random() * 500)
const prof = mkdtempSync(join(tmpdir(), 'shot-'))
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function pageWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      const p = list.find((x) => x.type === 'page')
      if (p) return p.webSocketDebuggerUrl
    } catch {
      // 아직 안 떴다
    }
    await sleep(250)
  }
  throw new Error('Edge 연결 실패')
}

try {
  const ws = new WebSocket(await pageWs())
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && pending.has(d.id)) pending.get(d.id)(d)
    else if (d.method === 'Runtime.exceptionThrown') console.log('페이지 오류:', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text)
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('console.error:', d.params.args.map((a) => a.value || a.description).join(' '))
  }
  const send = (method, params = {}) =>
    new Promise((res) => {
      pending.set(++id, res)
      ws.send(JSON.stringify({ id, method, params }))
    })
  await send('Page.enable')
  await send('Runtime.enable')
  if (process.env.PRE) await send('Page.addScriptToEvaluateOnNewDocument', { source: process.env.PRE }) // 페이지가 뜨기 전에 실행할 식 (예: 연령 확인 저장값 미리 넣기)
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
  await send('Page.navigate', { url })
  const t0 = Date.now()
  let ok = false
  while (Date.now() - t0 < Number(process.env.MAXWAIT || 110000)) {
    await sleep(300)
    const r = await send('Runtime.evaluate', { expression: `(()=>{try{return !!(${cond})}catch(e){return false}})()`, returnByValue: true })
    if (r.result && r.result.result && r.result.result.value === true) {
      ok = true
      break
    }
  }
  if (!ok) console.log('조건 시간 초과 - 현재 화면을 저장합니다')
  await sleep(Number(extra))
  if (process.env.EVAL) {
    // 사진을 찍기 전에 페이지에서 식을 계산해 출력한다 (예: EVAL="JSON.stringify(__dev.info())")
    const r = await send('Runtime.evaluate', { expression: process.env.EVAL, returnByValue: true })
    console.log('EVAL:', r.result && r.result.result && r.result.result.value)
    await sleep(Number(process.env.EVAL_WAIT || 0)) // EVAL 로 누른 뒤 화면이 바뀔 시간
  }
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('저장:', out)
  ws.close()
} finally {
  proc.kill()
}
process.exit(0)
