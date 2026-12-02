// 개발용: 환불 신청서 팝업 캡처. 사용: node tools/refundshot.mjs <저장경로.png> <가로x세로> [check]
//  구매 기록(omg.iap)을 localStorage 에 넣고 설정 > 도움말 > 약관·정책 > 구매·환불 > 환불 신청서로 눌러 들어간다.
//  check 를 주면 [동의]를 체크한 뒤 찍고, 팝업/버튼/문구의 위치를 출력한다.
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [out, size = '430x932', mode = ''] = process.argv.slice(2)
const [W, H] = size.split('x').map(Number)
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const port = 9300 + Math.floor(Math.random() * 500)
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'rs-'))}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function pageWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')
      if (p) return p.webSocketDebuggerUrl
    } catch {}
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
  }
  const send = (method, params = {}) => new Promise((res) => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true })
  const base = 'http://localhost:5199/'
  await send('Page.navigate', { url: base })
  await sleep(2500)
  const now = Date.now()
  const iap = { removeAds: false, attendancePlus: false, unlocks: {}, checkedAt: 0, tx: [], intent: {}, log: [{ id: 'coin_pack_s', orderId: 'GPA.3344-5566-7788-99001', at: now - 2 * 86400000 }, { id: 'remove_ads', orderId: 'GPA.1111-2222-3333-44556', at: now - 20 * 86400000 }] }
  await ev(`localStorage.setItem('omg.iap', ${JSON.stringify(JSON.stringify(iap))}); localStorage.setItem('omg.age','1'); 1`)
  await send('Page.navigate', { url: base + '?go=settings' })
  for (let i = 0; i < 100; i++) { await sleep(300); if (await ev(`!document.getElementById('loading') && !!document.querySelector('.settings-sheet')`)) break }
  await sleep(800)
  const click = (txt) => ev(`(()=>{const b=[...document.querySelectorAll('button,.set-row,summary,div')].filter(x=>x.children.length<4&&x.textContent.trim()===${JSON.stringify(txt)}).pop();if(!b)return 'none:'+${JSON.stringify(txt)};b.click();return 'ok'})()`)
  for (const t of ['도움말·정보', '약관·정책 안내', '구매·환불 안내', '환불 신청서']) {
    console.log(t, await click(t))
    await sleep(900)
  }
  if (mode.includes('check')) {
    await ev(`(()=>{const c=document.querySelector('.rf-chk');if(c){c.click()}})()`)
    await sleep(500)
  }
  if (mode.includes('copy')) {
    await ev(`(()=>{const b=document.querySelector('.rf-copy');if(b)b.click()})()`)
    await sleep(700)
  }
  if (mode.includes('scroll')) {
    await ev(`(()=>{const s=[...document.querySelectorAll('.sheet.settings-sheet')].pop();s.scrollTop=s.scrollHeight})()`)
    await sleep(400)
  }
  console.log('toast:', await ev(`[...document.querySelectorAll('[class*=toast]')].map(e=>e.textContent).join('|')`))
  console.log('layout:', await ev(`JSON.stringify((()=>{const s=document.querySelector('.popup-root:last-of-type .sheet')||document.querySelector('.sheet');const r=(e)=>{if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),e.scrollHeight>e.clientHeight?'scroll':'']};const q=(c)=>r(s&&s.querySelector(c));return {win:innerHeight,sheet:r(s),sheetSH:s&&[s.scrollHeight,s.clientHeight],send:q('.rf-send')||q('.btn-primary'),note:q('.pur-note'),close:r([...s.querySelectorAll('button')].pop())}})())`))
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log('저장:', out)
  ws.close()
} finally {
  proc.kill()
}
process.exit(0)
