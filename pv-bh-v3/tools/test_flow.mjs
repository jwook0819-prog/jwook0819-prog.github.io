// 앱 흐름 확인 (개발용): 헤드리스 Edge 로 화면 이동·뒤로 가기·저장·시간 충전·설정을 눌러 본다.
// 개발 서버가 떠 있어야 한다. 실행: node tools/test_flow.mjs [주소, 기본 http://localhost:5199/]
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL0 = process.argv[2] || 'http://localhost:5199/'
import { findBrowserExecutable } from './_browser_path.mjs'
const EDGE = findBrowserExecutable()
const port = 9300 + Math.floor(Math.random() * 500)
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'flow-'))}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=430,932', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let fails = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!ok) fails++
}

async function main() {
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
  }
  const send = (method, params = {}) => new Promise((res) => (pending.set(++id, res), ws.send(JSON.stringify({ id, method, params }))))
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
    if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails))
    return r.result.result.value
  }
  const waitFor = async (expr, ms = 60000) => {
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
      if (await ev(`(()=>{try{return !!(${expr})}catch(e){return false}})()`)) return true
      await sleep(150)
    }
    return false
  }
  // 대상이 없으면 예외로 전체가 멈추지 않게 FAIL 만 기록한다
  const click = async (sel) => {
    const ok = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`)
    if (!ok) check(`클릭 대상 있음: ${sel}`, false)
  }
  const screen = () => ev('document.body.dataset.screen')
  const save = async () => {
    await sleep(500) // 저장은 200ms 묶음 쓰기 (게임 화면에서는 렌더가 바빠 더 늦을 수 있다)
    return ev("JSON.parse(localStorage.getItem('omg_save'))")
  }
  const imp = (mod, expr) => ev(`import('/src/${mod}.js').then((m)=>(${expr}))`) // 앱과 같은 모듈 인스턴스를 불러 값을 읽는다
  const popups = () => ev("[...document.querySelectorAll('.popup.show')].length")
  // 전면 광고(테스트 광고 화면)가 결과 화면에서 나가는 길을 가로막을 수 있어, 떠 있으면 닫는다 (광고 빈도는 ads.js 정책)
  const closeAd = () => ev("(()=>{const b=[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999');if(b){b.querySelector('button').click();return true}return false})()")
  const leave = async (sel) => {
    await click(sel)
    for (let i = 0; i < 12; i++) {
      await sleep(150)
      if (await closeAd()) break
    }
  }

  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true })
  await send('Page.navigate', { url: URL0 })

  check('로딩 → 홈', await waitFor("document.body.dataset.screen==='home'", 150000))
  await sleep(400)
  await click('.btn-start')
  check('게임 시작 → 스테이지 길', await waitFor("document.body.dataset.screen==='stagemap'"))
  await sleep(300)
  check('노드 10개', (await ev("document.querySelectorAll('.node').length")) === 10)
  check('1번만 열림', (await ev("document.querySelectorAll('.node:not(.locked)').length")) === 1)
  await click('.node.locked')
  check('잠긴 노드 탭 → 팝업 없음', (await popups()) === 0)
  await click('.node.open')
  await waitFor("document.querySelector('.popup.show')", 20000)
  check('시작 팝업 열림', (await popups()) === 1)
  await ev('history.back()')
  await sleep(500)
  check('뒤로 → 팝업 닫힘, 길 유지', (await popups()) === 0 && (await screen()) === 'stagemap')
  await click('.node.open')
  await waitFor("document.querySelector('.popup.show .sp-start')", 20000)
  check('시작 팝업: 입장 무료 표시 · 1판 가격 10', (await ev("document.querySelector('.sp-start').textContent")).includes('입장') && (await ev("document.querySelector('.sp-rows').textContent")).includes('10'))
  await click('.sp-start')
  check('입장 → 플레이', await waitFor("document.body.dataset.screen==='play'"))
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  let s = await save()
  check('입장은 무료 (코인 200 · 투입 0)', s.coins === 200 && s.inserted === 0, `coins=${s.coins} ins=${s.inserted}`)
  check('투입 0 → 내리기 비활성', await ev("document.getElementById('drop').classList.contains('disabled')"))
  const barHidden = () => ev("getComputedStyle(document.getElementById('insert-bar')).display==='none'")
  check('투입 0 → 코인 넣기 바 보임 · [1회][3회][5회]', !(await barHidden()) && (await ev("[...document.querySelectorAll('#insert .ins-opt')].map((b)=>b.dataset.n+':'+b.textContent).join()")) === '1:1회 · 10,3:3회 · 30,5:5회 · 50')
  await click('#insert [data-n="1"]')
  s = await save()
  check('[1회] → 지갑 290 · 투입 10 (1판 가격×1)', s.coins === 290 && s.inserted === 10, `coins=${s.coins} ins=${s.inserted}`)
  check('남은 판 1 → 코인 넣기 바 숨김', await waitFor("getComputedStyle(document.getElementById('insert-bar')).display==='none'", 45000))
  await waitFor("document.getElementById('tries').textContent==='1'", 45000)
  check('남은 판 1 표시', (await ev("document.getElementById('tries').textContent")) === '1')
  await waitFor("!document.getElementById('drop').classList.contains('disabled')", 45000)
  check('코인 넣으면 내리기 활성', !(await ev("document.getElementById('drop').classList.contains('disabled')")))
  await ev("document.getElementById('drop').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))")
  s = await save()
  check('내리기 → 1판 값 10 차감 (투입 0) · 판 수 1', s.inserted === 0 && s.stats.plays === 1, `ins=${s.inserted} plays=${s.stats.plays}`)
  check('남은 판 0 → 코인 넣기 바 다시 보임', await waitFor("getComputedStyle(document.getElementById('insert-bar')).display!=='none'", 45000))
  await click('#insert [data-n="3"]')
  s = await save()
  check('[3회] → 지갑 260 · 투입 30 (1판 가격×3)', s.coins === 260 && s.inserted === 30, `coins=${s.coins} ins=${s.inserted}`)
  await waitFor("document.getElementById('tries').textContent==='3'", 45000)
  check('남은 판 3 · 바 숨김', (await ev("document.getElementById('tries').textContent")) === '3' && (await barHidden()))
  await click('#insert [data-n="1"]')
  check('남은 판이 있을 때 추가 투입 무시', (await save()).inserted === 30)

  // 일시정지 (뒤로 가기)
  await sleep(1200)
  await ev('history.back()')
  await waitFor("document.querySelectorAll('.popup.show').length===1", 8000)
  check('플레이 뒤로 → 일시정지 팝업', (await popups()) === 1 && (await screen()) === 'play')
  await ev('history.back()')
  await waitFor("document.querySelectorAll('.popup.show').length===0", 8000)
  check('뒤로 → 계속하기(팝업 닫힘, 플레이 유지)', (await popups()) === 0 && (await screen()) === 'play')

  // 결과 (개발용 강제 결과): 남은 투입 30 환불 + 클리어 보상 + 별 3개 보상 (보상 수치는 rules.js)
  const RW = await imp('rules', '({ s: m.STAR_REWARD, c: m.CLEAR_REWARD, b: m.CLEAR_REWARD_BIG })')
  check('보상: 클리어 15 · 별 6 · 특별·보스 30', RW.s === 6 && RW.c === 15 && RW.b === 30, JSON.stringify(RW))
  check('충전: 시간당 5 · 상한 40', await imp('economy', 'm.REFILL_PER_HOUR===5 && m.REFILL_CAP===40'))
  const c00 = (await save()).coins
  await ev('window.__dev.showResult(true, { mongle: 2 }, 1)') // 1판 = 어떤 스테이지 par 든 별 3개
  await sleep(500)
  s = await save()
  check('별 3개 저장 + 보상 코인 + 남은 투입 환불', s.progress.korea.stars[0] === 3 && s.coins === c00 + 30 + RW.c + 3 * RW.s && s.inserted === 0, `stars=${s.progress.korea.stars[0]} coins=${s.coins} c0=${c00}`)
  check('결과 팝업: [다음 스테이지] + [나가기]', (await ev("!document.getElementById('result').hidden")) && (await ev("document.getElementById('next-stage').textContent")) === '다음 스테이지' && (await ev("document.getElementById('to-map').textContent")) === '나가기')
  await leave('#to-map')
  check('스테이지 길로 복귀', await waitFor("document.body.dataset.screen==='stagemap'"))
  await sleep(300)
  check('2번 노드 열림 + 해금 연출', (await ev("document.querySelectorAll('.node:not(.locked)').length")) === 2 && (await ev("!!document.querySelector('.node.unlocking')")))

  // 뒤로 가기: 길 → 홈 → 종료 확인
  await ev('history.back()')
  check('뒤로 → 홈', await waitFor("document.body.dataset.screen==='home'"))
  await sleep(300)
  await ev('history.back()')
  await sleep(600)
  check('홈에서 뒤로 → 종료 확인', (await popups()) === 1 && (await ev("document.querySelector('.popup.show .ribbon').textContent")).includes('끝낼'))
  await click('.popup.show .btn-sub')
  await sleep(500)
  check('종료 취소 → 홈 유지', (await popups()) === 0 && (await screen()) === 'home')
  await ev('history.back()')
  await sleep(600)
  check('다시 뒤로 → 종료 확인 다시', (await popups()) === 1)
  await click('.popup.show .btn-sub')
  await sleep(400)

  // 새 문서가 열리기 직전에 저장 값을 심는다 (닫힐 때 앱이 현재 값을 다시 쓰기 때문)
  const plant = async (js) => {
    const r = await send('Page.addScriptToEvaluateOnNewDocument', { source: js })
    return r.result.identifier
  }
  const reopen = async (url, js) => {
    const sid = await plant(js)
    await send('Page.navigate', { url })
    await waitFor("document.body.dataset.screen")
    await sleep(500)
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: sid })
  }
  const prev = JSON.stringify(await save())

  // 시간 충전: 코인 30, 마지막 충전 1시간 전 → 새로 켜면 +5
  await reopen(URL0, `(()=>{const s=${prev};s.coins=30;s.lastRefill=Date.now()-3600*1000;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  s = await save()
  check('시간 충전 +5 (1시간)', s.coins === 35, `coins=${s.coins}`)
  // 시계 되돌림: 마지막 충전이 미래 → 충전 없음
  await reopen(URL0, `(()=>{const s=${prev};s.coins=100;s.lastRefill=Date.now()+3600*1000;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  s = await save()
  check('시계 되돌림 → 충전 없음', s.coins === 100, `coins=${s.coins}`)
  // 상한: 코인 30, 10시간 전 → 40 에서 멈춤
  await reopen(URL0, `(()=>{const s=${prev};s.coins=30;s.lastRefill=Date.now()-36000*1000;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  s = await save()
  check('충전 상한 40', s.coins === 40, `coins=${s.coins}`)
  // 저장이 깨져 있으면 백업에서 복구 (백업 = 직전 저장본)
  await reopen(URL0, `(()=>{localStorage.setItem('omg_save_bak',${JSON.stringify(prev)});localStorage.setItem('omg_save','{깨짐')})()`)
  s = await save()
  check('저장 깨짐 → 백업 복구', s && s.version === 5 && s.progress.korea.stars[0] === 3, JSON.stringify(s && s.progress))
  // 옛 저장(omg.coins) 가져오기
  await reopen(URL0, `(()=>{localStorage.removeItem('omg_save');localStorage.removeItem('omg_save_bak');localStorage.setItem('omg.coins','123');localStorage.setItem('omg.quality','"low"')})()`)
  s = await save()
  check('옛 코인·그래픽 값 이전', s && s.coins === 123 && s.settings.quality === 'low', s && `coins=${s.coins} q=${s.settings.quality}`)

  // 설정
  await click('.menu-btn:last-child')
  await sleep(500)
  check('설정 팝업', (await popups()) === 1)
  await ev("document.querySelectorAll('.seg')[1].children[1].click()")
  await sleep(300)
  check('English 전환', (await ev("document.querySelector('.btn-start').textContent")) === 'START', await ev("document.querySelector('.btn-start').textContent"))
  check('언어 저장', (await save()).settings.lang === 'en')
  await ev("document.querySelectorAll('.seg')[0].children[1].click()")
  await sleep(200)
  check('그래픽 낮음 저장', (await save()).settings.quality === 'low')
  await click('.switch')
  check('진동 끄기 저장', (await save()).settings.vibration === false)
  await ev("document.querySelectorAll('.switch')[1].click()")
  await ev("document.querySelectorAll('.switch')[2].click()")
  s = await save()
  check('배경음악·효과음 끄기 저장', s.settings.music === false && s.settings.sfx === false)
  await click('.set-reset')
  await sleep(500)
  check('초기화 확인 대화상자', (await popups()) === 2)
  await click('.popup.show:last-child .btn-danger')
  await sleep(700)
  s = await save()
  check('데이터 초기화 (코인 200, 별 0, 언어 유지)', s.coins === 200 && s.progress.korea.stars.every((x) => x === 0) && s.settings.lang === 'en', `coins=${s.coins}`)

  // 코인 부족 시작 불가
  await reopen(URL0 + '?go=play&no=1', `(()=>{const s=${prev};s.coins=15;s.inserted=0;s.lastRefill=Date.now();localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  check('코인 15 → [1회]만 켜짐 ([3회]·[5회] 흐림)', await waitFor("document.querySelector('#insert [data-n=\"1\"]:not(.off)') && document.querySelector('#insert [data-n=\"3\"].off') && document.querySelector('#insert [data-n=\"5\"].off')", 45000))
  await click('#insert [data-n="3"]')
  s = await save()
  check('흐린 [3회] 누름 → 변화 없음', s.coins === 15 && s.inserted === 0 && (await popups()) === 0, `coins=${s.coins} ins=${s.inserted}`)
  await click('#insert [data-n="1"]')
  s = await save()
  check('[1회] → 지갑 5 · 투입 10', s.coins === 5 && s.inserted === 10, `coins=${s.coins} ins=${s.inserted}`)
  await ev("localStorage.setItem('omg.ads',JSON.stringify({first:1,date:'x',clears:99,totalAds:0,coinAds:0,lastReward:0}))") // 전면 광고 조건을 모두 채워 둔다
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  s = await save()
  check('나가기 → 남은 판 값 환불 (지갑 15)', s.coins === 15 && s.inserted === 0, `coins=${s.coins} ins=${s.inserted}`)
  check('클리어 못 한 채 나가기 → 전면 광고 팝업 없음', !(await ev("!![...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999')")))
  await ev("localStorage.removeItem('omg.ads')")
  await reopen(URL0 + '?go=play&no=1', `(()=>{const s=${prev};s.coins=5;s.inserted=0;s.lastRefill=Date.now();localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  await click('#insert [data-n="1"]')
  await sleep(600)
  s = await save()
  check('코인 5 → 모든 버튼 부족 = 코인 부족 시트 (광고 버튼 켜짐 · 준비 중 버튼 1개 + 충전 시간)', (await popups()) === 1 && (await ev("document.querySelectorAll('.nc-opt:disabled').length")) === 1 && (await ev("document.querySelector('.nc-wait').textContent")).includes('코인까지') && s.coins === 5 && s.inserted === 0)
  check('코인 부족 시트 문구: 일반 스테이지 10코인', (await ev("document.querySelector('.nc-sheet .pp-body').textContent")).includes('10코인'))

  // ---- 광고 (웹 모킹): 보상형 +30 · 2초 전에 닫으면 무보상 · 일일 상한 키(omg.ads)는 전후 정리 ----
  const adBox = () => ev("!![...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999')")
  const adBtnText = () => ev("(()=>{const b=[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999');return b?b.querySelector('button').textContent:''})()")
  await ev("localStorage.removeItem('omg.ads')")
  check('광고 버튼: 존재 · 활성 (문구 +30코인)', (await ev("(()=>{const b=document.querySelector('.nc-opt:not(:disabled)');return !!b && b.textContent.includes('광고 보고 +30코인')})()")))
  const cAd0 = (await save()).coins
  await click('.nc-opt:not(:disabled)')
  check('광고 버튼 → 보상형 모킹 팝업 (닫기 = 보상 없음)', (await waitFor("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999')", 5000)) && (await adBtnText()).includes('보상 없음'))
  await ev("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999').querySelector('button').click()")
  await sleep(600)
  check('2초 전에 닫으면 무보상 (코인 그대로 · 시트 유지 · 상한 카운트 안 올라감)', (await save()).coins === cAd0 && (await popups()) === 1 && !(await adBox()) && !(await ev("JSON.parse(localStorage.getItem('omg.ads')||'{}').coinAds")), `coins=${(await save()).coins}`)
  await click('.nc-opt:not(:disabled)')
  await waitFor("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999')", 5000)
  await sleep(2400)
  check('2초 지나면 버튼이 "+30 코인 받기"로 바뀜', (await adBtnText()).includes('+30'), await adBtnText())
  await ev("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999').querySelector('button').click()")
  await sleep(700)
  s = await save()
  check('끝까지 보면 코인 +30 · 시트 닫힘 · 오늘 광고 1회 기록', s.coins === cAd0 + 30 && (await popups()) === 0 && (await ev("JSON.parse(localStorage.getItem('omg.ads')).coinAds")) === 1, `coins=${s.coins} base=${cAd0}`)
  await ev("localStorage.removeItem('omg.ads')")
  await ev('history.back()')
  await sleep(500)
  await reopen(URL0 + '?go=play&no=10', `(()=>{const s=${prev};s.coins=5;s.inserted=0;s.lastRefill=Date.now();localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  await click('#insert [data-n="1"]')
  await sleep(600)
  check('코인 부족 시트 문구: 보스 20코인', (await ev("document.querySelector('.nc-sheet .pp-body').textContent")).includes('20코인'))
  await ev('history.back()')
  await sleep(500)
  // 앱이 꺼진 채 투입 코인이 남았다면 다시 켤 때 환불
  await reopen(URL0, `(()=>{const s=${prev};s.coins=100;s.inserted=30;s.lastRefill=Date.now();localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  s = await save()
  check('다시 켜면 투입 코인 환불 (100+30)', s.coins === 130 && s.inserted === 0, `coins=${s.coins} ins=${s.inserted}`)
  // 1판 가격: 일반 10 · 보스 20
  check('1판 가격: 1~9단계 10 · 보스(10단계) 20', await imp('stage', "[1,2,3,4,5,6,7,8,9].every((n)=>m.getKoreaStage(n).price===10) && m.getKoreaStage(10).price===20"))
  await reopen(URL0 + '?go=play&no=10', `(()=>{const s=${prev};s.coins=300;s.inserted=0;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  // 투입 전 조작 잠금 · 타이머는 첫 이동부터
  const hubX = () => ev('window.__dev.state().hubX')
  const key = (type) => ev(`window.dispatchEvent(new KeyboardEvent('${type}',{code:'ArrowRight',bubbles:true}))`)
  const x0 = await hubX()
  await key('keydown')
  await sleep(1200)
  await key('keyup')
  check('투입 전: 조이스틱 잠김(입력 무시) · 타이머 정지', Math.abs((await hubX()) - x0) < 1e-6 && (await ev("document.getElementById('timer').textContent")) === '-' && (await ev("document.getElementById('joystick').classList.contains('locked')")))
  await click('#insert [data-n="1"]')
  await waitFor("document.getElementById('timer').textContent!=='-'", 30000)
  const T0 = await ev("document.getElementById('timer').textContent")
  await sleep(1500)
  check('투입 직후 첫 이동 전: 타이머 멈춤 · 잠금 풀림', (await ev("document.getElementById('timer').textContent")) === T0 && T0 !== '-' && !(await ev("document.getElementById('joystick').classList.contains('locked')")))
  await key('keydown')
  await waitFor(`Number(document.getElementById('timer').textContent)<${Number(T0)}`, 30000) // 느린 화면에서는 시뮬레이션 시간이 덜 흐르므로 줄어들 때까지 누른다
  await key('keyup')
  check('첫 이동 후: 집게 이동 · 타이머 감소', Math.abs((await hubX()) - x0) > 1e-3 && Number(await ev("document.getElementById('timer').textContent")) < Number(T0),`x0=${x0} x1=${await hubX()} T0=${T0} T1=${await ev("document.getElementById('timer').textContent")}`)
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await reopen(URL0 + '?go=play&no=10', `(()=>{const s=${prev};s.coins=300;s.inserted=0;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  check('보스 버튼 가격: 1회 20 · 3회 60 · 5회 100', (await ev("[...document.querySelectorAll('#insert .ins-opt')].map((b)=>b.textContent).join()")) === '1회 · 20,3회 · 60,5회 · 100')
  await click('#insert [data-n="5"]')
  s = await save()
  check('보스 [5회] → 지갑 200 · 투입 100', s.coins === 200 && s.inserted === 100, `coins=${s.coins} ins=${s.inserted}`)
  await waitFor("!document.getElementById('drop').classList.contains('disabled')", 45000)
  check('보스: 남은 판 5 → 내리기 활성', (await ev("document.getElementById('tries').textContent")) === '5' && !(await ev("document.getElementById('drop').classList.contains('disabled')")))
  await ev("window.__dev.showResult(true, { tiger: 1 }, 3)")
  await sleep(400)
  check('마지막 스테이지 결과: [다음 스테이지] 없음 · [나가기]만', await ev("document.getElementById('next-stage').hidden"))
  // [다음 스테이지]
  await reopen(URL0 + '?go=play&no=1', `(()=>{const s=${prev};s.coins=300;s.inserted=0;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  await ev("window.__dev.showResult(true, { mongle: 2 }, 3)")
  await sleep(400)
  await leave('#next-stage')
  check('[다음 스테이지] → 1-2 입장', await waitFor("document.getElementById('stage-name').textContent==='1-2'"))
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  check('다음 스테이지: 결과 닫힘 · 투입 0 · 퀘스트 0/3', (await ev("document.getElementById('result').hidden")) && (await ev("document.getElementById('ins-amount').textContent")) === '0' && (await ev("document.getElementById('quest-count').textContent")) === '0/3')
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  // 소리: 첫 입력에서 AudioContext 생성
  await ev("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))")
  check('첫 입력 → 오디오 깨움(AudioContext 생성)', (await ev("window.__dev ? window.__dev.audio() : 'none'")) !== 'none')

  // 나가기: 남은 투입 코인 환불 + 배치 초기화
  await reopen(URL0 + '?go=play&no=1', `(()=>{const s=${prev};s.coins=300;s.inserted=0;localStorage.setItem('omg_save',JSON.stringify(s))})()`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  const nBodies = await ev('window.__dev.bodies()')
  await click('#insert [data-n="5"]')
  await ev("window.__dev.acquire('mongle')")
  await waitFor("document.getElementById('quest-count').textContent==='1/2'", 45000)
  check('[5회] + 인형 획득 → 퀘스트 1/2', (await ev("document.getElementById('quest-count').textContent")) === '1/2')
  await ev('history.back()')
  await sleep(600)
  check('나가기 팝업: 돌려받는 코인 안내', (await ev("document.querySelector('.popup.show .pp-body').textContent")).includes('50'))
  await click('.popup.show .btn-sub')
  check('나가기 → 스테이지 길', await waitFor("document.body.dataset.screen==='stagemap'") && (await popups()) === 0)
  s = await save()
  check('나가기 → 남은 투입 50 환불 (지갑 300)', s.coins === 300 && s.inserted === 0, `coins=${s.coins} ins=${s.inserted}`)
  await click('.node.cleared, .node.open')
  await sleep(500)
  await click('.sp-start')
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  check('다시 입장 → 배치 초기화 · 뽑은 개수 유지 (퀘스트 1/2 · 인형 수 같음 · 투입 0)', (await ev("document.getElementById('quest-count').textContent")) === '1/2' && (await ev('window.__dev.bodies()')) === nBodies && (await ev("document.getElementById('ins-amount').textContent")) === '0')
  await ev('history.back()')
  await sleep(600)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await ev('history.back()')
  check('이어서 뒤로 → 홈', await waitFor("document.body.dataset.screen==='home'"))

  // =====================================================================
  // 2단계 B: 퀘스트 · 도감 · 세계 지도 · 나라 클리어 · 저장 마이그레이션
  // =====================================================================
  const LD = `const ld=(off=0)=>{const d=new Date();d.setDate(d.getDate()+off);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};`
  const CLEAN = {
    version: 2, createdAt: 1, coins: 100, lastRefill: 0,
    progress: { korea: { stars: [0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    countries: { korea: { cleared: false, rewarded: false, stamp: false, clearedAt: 0 } },
    collection: {}, dexClaimed: { korea: false },
    quests: { date: '', daily: [], progress: [0, 0, 0], claimed: [false, false, false, false], kinds: [], achievements: { dolls: 0, stages: 0, dex: 0, stars: 0, countries: 0 } },
    settings: { quality: 'auto', lang: 'ko', vibration: true }, stats: { plays: 0, drops: 0, dolls: 0 },
  }
  // 새 문서가 열리기 직전에 CLEAN 저장 + patch(JS 식, 변수 s·ld 사용)를 심고 연다
  const open = async (query, patch = '') => {
    await reopen(URL0 + query, `(()=>{${LD}const s=${JSON.stringify(CLEAN)};s.lastRefill=Date.now();${patch};localStorage.setItem('omg_save',JSON.stringify(s))})()`)
    await sleep(300)
  }
  const dotOn = (name) => ev(`document.querySelector('[data-dot=${name}]').classList.contains('on')`)

  // ---- 저장 마이그레이션 v1 → v2 ----
  const V1 = { version: 1, createdAt: 1, coins: 200, lastRefill: 0, progress: { korea: { stars: [3, 3, 3, 3, 3, 3, 3, 3, 3], cleared: true } }, collection: { mongle: { count: 2, shards: 1, enhance: 0, seen: false }, rabbit: { count: 1, shards: 0, enhance: 0, seen: true } }, quests: {}, settings: { quality: 'auto', lang: 'ko', vibration: true }, stats: { plays: 5 } }
  await reopen(URL0, `localStorage.setItem('omg_save',${JSON.stringify(JSON.stringify(V1))})`)
  s = await save()
  check('마이그레이션: 버전 5 · 나라 클리어 이전 · stageKept 생성', s.version === 5 && s.stageKept && Object.keys(s.stageKept.korea).length === 0 && s.countries.korea.cleared === true && s.countries.korea.stamp === false && s.progress.korea.cleared === undefined, JSON.stringify(s.countries))
  check('마이그레이션: 도감 항목(new·seen)·누적 인형 수', s.collection.mongle.new === true && s.collection.mongle.seen === true && s.collection.rabbit.new === false && s.stats.dolls === 3 && s.coins === 200, JSON.stringify(s.collection))
  check('마이그레이션: 오늘의 일일 퀘스트 3개 생성', s.quests.daily.length === 3 && s.quests.daily[0] === 'd_drop5' && /^\d{4}-\d\d-\d\d$/.test(s.quests.date))
  check('마이그레이션 v1 → v5: 유료 코인 lot(paid)은 빈 배열, 기존 코인은 그대로(전부 무료)', Array.isArray(s.paid) && s.paid.length === 0 && s.coins === 200, JSON.stringify(s.paid))

  // ---- 저장 마이그레이션 v4 → v5 (유료·무료 코인 분리) ----
  const V4 = { ...CLEAN, version: 4, coins: 250, stageKept: { korea: {} }, stagePlays: { korea: {} } }
  await reopen(URL0, `localStorage.setItem('omg_save',${JSON.stringify(JSON.stringify(V4))})`)
  s = await save()
  check('마이그레이션 v4 → v5: 버전 5 · paid [] · 코인 250 그대로', s.version === 5 && Array.isArray(s.paid) && s.paid.length === 0 && s.coins === 250, JSON.stringify({ v: s.version, paid: s.paid, coins: s.coins }))
  const V5 = { ...V4, version: 5, coins: 120, paid: [{ orderId: 'GPA.T-1', productId: 'coin_pack_s', at: 1000, atSrc: 'store', bought: 300, left: 300, keys: ['GPA.T-1'], src: 'rc' }, { orderId: '', bought: 5, left: 5 }, 'bad'] }
  await reopen(URL0, `localStorage.setItem('omg_save',${JSON.stringify(JSON.stringify(V5))})`)
  s = await save()
  check('v5 저장: 깨진 lot 은 버리고, 합계(120)보다 큰 유료 잔량은 120 으로 깎음', s.version === 5 && s.paid.length === 1 && s.paid[0].orderId === 'GPA.T-1' && s.paid[0].left === 120 && s.coins === 120, JSON.stringify(s.paid))

  // ---- 일일 퀘스트: 진행 · 받기 · 중복 수령 방지 ----
  await open('')
  check('새 저장: 슬롯1 = 집게 5번 내리기 + 요일 표 2개', await imp('quests', "m.dailyList().length===3 && m.dailyList()[0].id==='d_drop5' && m.dailyList().every((r)=>m.DAILY_BY_WEEKDAY[new Date().getDay()].includes(r.id))"))
  check('요일 표: 7일 모두 [슬롯1 고정 + 정의된 2개]', await imp('quests', 'm.DAILY_BY_WEEKDAY.length===7 && m.DAILY_BY_WEEKDAY.every((d)=>d.length===3 && d[0]==="d_drop5" && d.every((id)=>m.DAILY_DEFS[id]))'))
  check('처음엔 퀘스트 빨간 점 없음', (await dotOn('quest')) === false)
  await imp('quests', "(()=>{for(let i=0;i<5;i++)m.onEvent('drop');return 1})()")
  check('집게 내리기 5번 → 진행 5/5, 빨간 점', (await imp('quests', "m.dailyList()[0].progress===5 && m.dailyList()[0].ready")) && (await dotOn('quest')))
  await click('.menu-btn:first-child')
  check('퀘스트 화면 열림', await waitFor("document.body.dataset.screen==='quests'"))
  await sleep(300)
  check('일일 카드 3장 + 보너스 1장', (await ev("document.querySelectorAll('.qcard').length")) === 4)
  await click('.qcard.ready .qc-btn')
  s = await save()
  check('[받기] → +10코인 저장', s.coins === 110 && s.quests.claimed[0] === true, `coins=${s.coins}`)
  check('받은 카드는 비활성(받음)', await ev("document.querySelector('.qcard.claimed .qc-btn').disabled"))
  check('중복 수령 방지 (다시 받기 = 0)', (await imp('quests', 'm.claimDaily(0)')) === 0 && (await save()).coins === 110)
  await imp('quests', "(()=>{const d=m.dailyList();for(const r of d.slice(1))for(let i=0;i<r.target;i++){m.onEvent('drop');m.onEvent('acquire',{id:'mongle'});m.onEvent('acquire',{id:'rabbit'});m.onEvent('acquire',{id:'magpie'});m.onEvent('acquire',{id:'tiger'});m.onEvent('clear',{continued:false});m.onEvent('grab',{n:3})}return 1})()")
  check('조건 채우면 슬롯 2·3 완료', await imp('quests', 'm.dailyList().slice(1).every((r)=>r.progress>=r.target)'))
  const r1 = await imp('quests', 'm.claimDaily(1)')
  check('보너스는 3개를 다 받기 전엔 못 받음', (await imp('quests', 'm.claimBonus()')) === 0)
  const r2 = await imp('quests', 'm.claimDaily(2)')
  check('슬롯 2·3 받기 = 15+15', r1 === 15 && r2 === 15)
  check('3개 모두 받으면 보너스 +10 (1회)', (await imp('quests', 'm.claimBonus()')) === 10 && (await imp('quests', 'm.claimBonus()')) === 0)
  s = await save()
  check('하루 합계 50코인 (10+15+15+10)', s.coins === 100 + 50 && s.quests.claimed.every(Boolean), `coins=${s.coins}`)
  check('받을 게 없으면 빨간 점 없음 (업적 제외 시)', (await imp('quests', 'm.dailyList().every((r)=>!r.ready) && !m.bonusState().ready')))
  // 요일별 진행 종류
  check('이벤트 종류: 일반·레어·에픽·서로 다른 종·한 번에 n개', await imp('quests', "(()=>{const x=m.DAILY_DEFS;return x.d_grade1_3.kind==='grade1'&&x.d_grade2_1.kind==='grade2'&&x.d_grade3_1.kind==='grade3'&&x.d_kinds3.kind==='kinds'&&x.d_grab2.target===2})()"))

  // ---- 게임 이벤트 연결: 진짜 플레이에서 내리기·획득·클리어 ----
  await open('?go=play&no=1')
  await waitFor("document.body.dataset.screen==='play'")
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 20000)
  await click('#insert [data-n="1"]')
  await waitFor("!document.getElementById('drop').classList.contains('disabled')", 45000)
  await ev("document.getElementById('drop').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))")
  await sleep(600)
  s = await save()
  check('내리기 버튼 → drops +1 · 일일 진행', s.stats.drops === 1 && s.quests.progress[0] === 1, `drops=${s.stats.drops} p=${s.quests.progress}`)
  await ev("window.__dev.acquire('mongle')")
  await ev("window.__dev.acquire('mongle')")
  await ev("window.__dev.acquire('rabbit')")
  s = await save()
  check('획득 → 도감(count·조각·NEW) · 누적 인형 수', s.collection.mongle.count === 2 && s.collection.mongle.shards === 1 && s.collection.mongle.new === true && s.collection.rabbit.count === 1 && s.stats.dolls === 3, JSON.stringify(s.collection))
  await ev("window.__dev.showResult(true, { mongle: 2 }, 3)")
  await sleep(500)
  s = await save()
  const clearKinds = await imp('quests', "m.dailyList().map((r)=>r.kind)")
  const want = clearKinds.filter((k) => k === 'clear' || k === 'clearNoCont').length
  const got = s.quests.daily.map((id, i) => ({ id, p: s.quests.progress[i] })).filter((x) => /clear/.test(x.id)).filter((x) => x.p === 1).length
  check('스테이지 클리어 → 클리어 계열 일일 퀘스트 진행', got === want, `want=${want} got=${got}`)
  await leave('#to-map')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await ev('history.back()')
  await waitFor("document.body.dataset.screen==='home'")
  await sleep(300)
  check('얻은 인형이 있으면 홈 도감에 빨간 점', await dotOn('dex'))

  // ---- 자정 초기화 · 시계 되돌림 ----
  await open('', "s.quests={date:ld(-1),daily:['d_drop5','d_dolls5','d_clear1'],progress:[5,5,1],claimed:[true,true,true,true],kinds:['mongle'],achievements:{dolls:1,stages:0,dex:0,stars:0,countries:0}}")
  s = await save()
  check('자정 지나면 초기화 (진행 0·받기 해제·날짜 갱신)', /^\d{4}/.test(s.quests.date) && s.quests.progress.every((x) => x === 0) && s.quests.claimed.every((x) => !x) && s.quests.kinds.length === 0 && s.quests.daily.length === 3, JSON.stringify(s.quests))
  check('초기화돼도 업적 단계는 유지', s.quests.achievements.dolls === 1)
  await open('', "s.quests={date:ld(1),daily:['d_drop5','d_dolls5','d_clear1'],progress:[5,0,0],claimed:[true,false,false,false],kinds:[],achievements:{dolls:0,stages:0,dex:0,stars:0,countries:0}}")
  s = await save()
  check('시계를 되돌려도 리셋 안 함 (받은 날 유지)', s.quests.date.length === 10 && s.quests.claimed[0] === true && s.quests.progress[0] === 5, JSON.stringify(s.quests))
  check('시계 되돌림 + 이미 받은 보상은 다시 못 받음', (await imp('quests', 'm.claimDaily(0)')) === 0 && (await save()).coins === 100)

  // ---- 업적 ----
  await open('', 's.stats.dolls=10;s.progress.korea.stars=[3,3,3,0,0,0,0,0,0];s.collection={mongle:{count:1,shards:0,enhance:0,seen:true,new:false},rabbit:{count:1,shards:0,enhance:0,seen:true,new:false},magpie:{count:1,shards:0,enhance:0,seen:true,new:false}}')
  check('열린 나라 5곳에서 가능한 단계만 켜짐 (인형4·스테이지6·도감4·별6·나라3·내리기5)', await imp('quests', "m.ACHIEVEMENTS.map((a)=>a.tiers.filter((x)=>x.enabled).length).join()==='4,6,4,6,3,5'"))
  const ar = await imp('quests', 'm.achievementRows()')
  check('업적 진행: 인형 10/10 · 스테이지 1/1(첫 단계) · 도감 3/3 · 별 9/10', ar[0].ready && ar[0].target === 10 && ar[1].value === 1 && ar[1].target === 1 && ar[2].ready && ar[3].value === 9 && !ar[3].ready, JSON.stringify(ar))
  check('업적 받기: 인형 10개 → +15, 다음 단계 50', (await imp('quests', "m.claimAchievement('dolls')")) === 15 && (await imp('quests', "m.achievementRows()[0].target")) === 50 && (await imp('quests', "m.claimAchievement('dolls')")) === 0)
  check('도감 3종 → +15 (1회)', (await imp('quests', "m.claimAchievement('dex')")) === 15 && (await imp('quests', "m.claimAchievement('dex')")) === 0)
  check('스테이지 1개 클리어 단계는 이미 받을 수 있음(+10)', (await imp('quests', "m.achievementRows()[1].tier===0 && m.claimAchievement('stages')")) === 10)
  check('업적 받기 코인 저장', (await save()).coins === 100 + 15 + 15 + 10)
  await click('.menu-btn:first-child')
  await waitFor("document.body.dataset.screen==='quests'")
  await click('.pg-tab[data-tab=achv]')
  await sleep(300)
  check('업적 탭: 분류 5줄 (현재 단계 하나씩)', (await ev("document.querySelectorAll('.qcard').length")) === 5)

  // ---- 도감 ----
  await open('?go=dex', "s.collection={mongle:{count:5,shards:4,enhance:0,seen:true,new:true},songpyeon:{count:3,shards:2,enhance:0,seen:true,new:false},rabbit:{count:2,shards:2,enhance:0,seen:true,new:false},magpie:{count:1,shards:0,enhance:0,seen:true,new:true}}")
  await waitFor("document.body.dataset.screen==='dex'")
  await sleep(500)
  check('도감: 칸 6개 (획득 4 · 실루엣 2) · 탭 5개 중 잠금 4', (await ev("document.querySelectorAll('.dcard').length")) === 6 && (await ev("document.querySelectorAll('.dcard.own').length")) === 4 && (await ev("document.querySelectorAll('.dcard.empty').length")) === 2 && (await ev("document.querySelectorAll('.pg-tab.locked').length")) === 4)
  check('미획득 칸은 이름 ??? + 실루엣 그림', (await ev("[...document.querySelectorAll('.dcard.empty .dc-name')].every((e)=>e.textContent==='???')")) && (await ev("[...document.querySelectorAll('.dcard.empty img')].every((i)=>i.src.startsWith('data:image/png'))")))
  check('NEW 도장 2개 · 조각 칩', (await ev("document.querySelectorAll('.dc-new').length")) === 2 && (await ev("document.querySelectorAll('.dc-shard').length")) === 3)
  await click('.pg-tab.locked')
  check('잠긴 나라 탭 → 안내만 (한국 유지)', (await ev("document.querySelector('.pg-tab.on').textContent")).includes('한국') && (await ev("document.getElementById('app-toast').classList.contains('show')")))
  await click('.dcard.empty')
  check('미획득 칸 → 상세 안 열림', (await popups()) === 0)
  await click('.dcard.own[data-id=mongle]')
  await sleep(1500)
  check('획득 칸 → 상세 시트(3D 캔버스)', (await popups()) === 1 && (await ev("!!document.querySelector('.dd-canvas')")))
  check('상세 3D가 실제로 그려짐 (바탕색이 아닌 픽셀)', await ev("new Promise((res)=>{const c=document.querySelector('.dd-canvas');const im=new Image();im.onload=()=>{const k=document.createElement('canvas');k.width=c.width;k.height=c.height;const g=k.getContext('2d');g.drawImage(im,0,0);const w=k.width,h=k.height;const d=g.getImageData(w*0.3,h*0.2,w*0.4,h*0.6).data;let n=0;for(let i=0;i<d.length;i+=4){if(Math.abs(d[i]-255)+Math.abs(d[i+1]-246)+Math.abs(d[i+2]-229)>60)n++}res(n>400)};im.src=c.toDataURL()})"))
  // 드래그로 돌려 보기: 눌러 끌면 화면이 바뀐다
  const snap = () => ev("document.querySelector('.dd-canvas').toDataURL().length + ':' + document.querySelector('.dd-canvas').toDataURL().slice(-40)")
  const before = await snap()
  await ev("(()=>{const c=document.querySelector('.dd-canvas');const r=c.getBoundingClientRect();const y=r.top+r.height/2;const ev=(t,x)=>c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerId:7,bubbles:true}));ev('pointerdown',r.left+60);ev('pointermove',r.left+140);ev('pointermove',r.left+200);ev('pointerup',r.left+200)})()")
  await sleep(300)
  check('드래그 → 인형 회전 (그림 변함)', (await snap()) !== before)
  await ev('history.back()')
  await sleep(500)
  check('뒤로 → 상세만 닫힘 (도감 유지)', (await popups()) === 0 && (await screen()) === 'dex')
  s = await save()
  check('상세 열면 NEW 해제', s.collection.mongle.new === false && s.collection.magpie.new === true)
  check('도감 상세: 칸의 NEW 도장 사라짐', (await ev("document.querySelectorAll('.dc-new').length")) === 1)
  check('완성 전: 보상 [받기] 비활성', await ev("document.querySelector('.dx-claim').disabled"))
  await imp('collection', "m.record('bokju')")
  await imp('collection', "m.record('tiger')")
  check('중복 획득 → 개수+1 · 조각(일반 1/레어 2)', await imp('collection', "(()=>{m.record('mongle');m.record('rabbit');return 1})()") && (await save()).collection.mongle.count === 6 && (await save()).collection.mongle.shards === 5 && (await save()).collection.rabbit.shards === 4)
  await ev('history.back()')
  await waitFor("document.body.dataset.screen==='home'")
  await click('.menu-btn:nth-child(2)')
  await waitFor("document.body.dataset.screen==='dex'")
  await sleep(400)
  check('6종 완성 → 보상 [받기] 활성', (await ev("!document.querySelector('.dx-claim').disabled")) && (await ev("document.querySelector('.dx-set').classList.contains('ready')")))
  const c0 = (await save()).coins
  await click('.dx-claim')
  s = await save()
  check('완성 보상 +50 · 1회만', s.coins === c0 + 50 && s.dexClaimed.korea === true && (await imp('collection', "m.claimSet('korea')")) === 0 && (await save()).coins === c0 + 50, `coins=${s.coins}`)
  check('받은 뒤 버튼 비활성', await ev("document.querySelector('.dx-claim').disabled"))
  await imp('collection', "(['bokju','tiger','magpie','mongle'].forEach((id)=>m.clearNew(id)),1)") // 새로 얻은 두 칸도 본 것으로
  await ev('history.back()')
  await waitFor("document.body.dataset.screen==='home'")
  await sleep(300)
  check('도감 확인 후 홈 도감 빨간 점 없음', (await dotOn('dex')) === false)

  // ---- 세계 지도 ---- (구간 예외는 FAIL 로 기록하고 다음 구간으로 계속)
  try {
  await open('?go=world')
  await waitFor("document.body.dataset.screen==='world'")
  await sleep(400)
  check('세계 지도: 섬 5개 · 한국만 열림 · 나머지 잠김', (await ev("document.querySelectorAll('.isl').length")) === 5 && (await ev("document.querySelectorAll('.isl.open').length")) === 1 && (await ev("document.querySelector('.isl.open').dataset.country")) === 'korea' && (await ev("document.querySelectorAll('.isl.locked').length")) === 4)
  await click('.isl.locked')
  await sleep(400)
  check('잠긴 섬 → 안내 시트', (await popups()) === 1)
  await ev('history.back()')
  await sleep(400)
  await click('.isl.korea')
  check('한국 섬 → 스테이지 길', await waitFor("document.body.dataset.screen==='stagemap'"))
  await ev('history.back()')
  check('뒤로 → 세계 지도', await waitFor("document.body.dataset.screen==='world'"))
  await open('?go=map')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await sleep(500)
  await click('.sm-head .nav-btn:last-child')
  check('스테이지 길 지구본 → 세계 지도', await waitFor("document.body.dataset.screen==='world'"))
  await sleep(300)
  await click('.isl.korea')
  check('(길에서 온) 한국 섬 → 길로 되돌아감', await waitFor("document.body.dataset.screen==='stagemap'"))
  await ev('history.back()')
  await waitFor("document.body.dataset.screen==='home'")
  await sleep(300)
  await click('.home-world')
  check('홈 지구본 → 세계 지도', await waitFor("document.body.dataset.screen==='world'"))
  await open('?go=world', "s.countries.korea={cleared:true,rewarded:true,stamp:true,clearedAt:1}")
  await waitFor("document.body.dataset.screen==='world'")
  await sleep(400)
  check('한국 클리어 → 일본 섬 해금 (열린 섬 2개)', (await ev("document.querySelectorAll('.isl.open').length")) === 2 && (await ev("document.querySelector('.isl.japan').classList.contains('open')")) && (await ev("document.querySelectorAll('.isl.cleared').length")) === 1)
  await click('.isl.japan')
  await sleep(400)
  check('열린 일본 섬 → 일본 스테이지 길 (시트 없음)', (await waitFor("document.body.dataset.screen==='stagemap'")) && (await popups()) === 0 && (await ev("document.querySelector('.smap').dataset.country")) === 'japan')
  await ev('history.back()')
  await waitFor("document.body.dataset.screen==='world'")

  // ---- 나라 클리어 연출 (1회) ----
  const CR = await imp('world', 'm.COUNTRIES[0].clearReward')
  await open('?go=play&no=10', 's.progress.korea.stars=[3,3,3,3,3,3,3,3,3,0];s.coins=500')
  await waitFor("document.body.dataset.screen==='play'")
  await sleep(2500)
  await ev("window.__dev.showResult(true, { tiger: 1 }, 3)")
  await sleep(500)
  s = await save()
  const afterClear = s.coins
  check('보스 클리어 → 나라 클리어 기록(보상은 아직)', s.countries.korea.cleared === true && s.countries.korea.rewarded === false && s.countries.korea.stamp === false, JSON.stringify(s.countries))
  await leave('#to-map')
  check('스테이지 길 복귀 후 여권 도장 연출', await waitFor("document.querySelector('.cc.play')", 6000))
  await sleep(300)
  s = await save()
  check('연출 시작 시 나라 클리어 코인 +150 지급·저장', CR === 150 && s.coins === afterClear + CR && s.countries.korea.rewarded === true, `coins=${s.coins} base=${afterClear}`)
  await waitFor("getComputedStyle(document.querySelector('.cc-go')).opacity==='1'", 20000)
  await sleep(500)
  check('도장·보상·계속 버튼이 차례로 나타남', (await ev("getComputedStyle(document.querySelector('.cc-go')).opacity")) === '1' && (await ev("getComputedStyle(document.querySelector('.cc-stamp')).opacity")) > '0.5')
  await click('.cc-go')
  check('[계속] → 세계 지도 + 일본 해금', await waitFor("document.body.dataset.screen==='world'") && (await waitFor("document.querySelector('.isl.japan.open')", 4000)))
  s = await save()
  check('도장 연출 본 것으로 저장', s.countries.korea.stamp === true && s.coins === afterClear + CR)
  await ev('history.back()')
  await sleep(1800)
  check('다시 스테이지 길에 와도 연출 없음 (1회)', (await ev("document.querySelectorAll('.cc').length")) === 0 && (await screen()) === 'stagemap')
  // 보상 중복 지급 방지: 클리어는 했지만 도장은 아직인 저장 + 이미 보상 받음 → 연출은 보이되 코인은 그대로
  await open('?go=map&country=korea', "s.countries.korea={cleared:true,rewarded:true,stamp:false,clearedAt:1};s.progress.korea.stars=[3,3,3,3,3,3,3,3,3];s.coins=100")
  check('도장 못 본 저장 → 연출', await waitFor("document.querySelector('.cc.play')", 6000))
  await click('.cc-skip')
  await waitFor("document.body.dataset.screen==='world'")
  s = await save()
  check('이미 받은 보상은 다시 지급 안 함 · 건너뛰기 = 도장 기록', s.coins === 100 && s.countries.korea.stamp === true, `coins=${s.coins}`)
  } catch (e) {
    check('세계 지도·나라 클리어 구간 예외 없음', false, String(e && e.message))
  }

  // ---- 상점 껍데기 ----
  await open('')
  await click('.menu-btn.gold')
  check('상점 화면: 탭 3개 + 상품 카드', (await waitFor("document.body.dataset.screen==='shop'")) && (await ev("document.querySelectorAll('.pg-tab').length")) === 3 && (await ev("document.querySelectorAll('.shop-card').length")) >= 1)
  await ev('history.back()')
  check('상점 뒤로 → 홈', await waitFor("document.body.dataset.screen==='home'"))

  // ---- 스테이지에서 벗어나도 뽑은 개수 유지 (stageKept) ----
  const qc = () => ev("document.getElementById('quest-count').textContent")
  const enterReady = async (query) => {
    await open(query)
    await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  }
  await open('', "s.version=3;s.stageKept={korea:{'1':{mongle:2,bad:-1},'99':{mongle:1}}}")
  s = await save()
  check('stageKept 정리: 잘못된 스테이지 번호·음수 제거', JSON.stringify(s.stageKept.korea) === '{"1":{"mongle":2}}', JSON.stringify(s.stageKept))
  await enterReady('?go=play&no=1')
  await ev("window.__dev.acquire('mongle')")
  await waitFor("(JSON.parse(localStorage.getItem('omg_save')).stageKept.korea['1']||{}).mongle===1", 30000) // 저장은 200ms 묶음인데 느린 화면에서는 더 늦다
  s = await save()
  check('인형 뽑기 → 스테이지 1 유지 개수 저장 (몽글곰 1)', s.stageKept.korea['1'] && s.stageKept.korea['1'].mongle === 1, JSON.stringify(s.stageKept))
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  check('나가기 후에도 유지 개수 그대로', (await save()).stageKept.korea['1'].mongle === 1)
  await click('.node.open')
  await sleep(500)
  await click('.sp-start')
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  check('다시 입장 → 퀘스트 1/2 이어서 셈', (await qc()) === '1/2', await qc())
  await ev("window.__dev.acquire('mongle')")
  await waitFor("document.getElementById('quest-count').textContent==='2/2'", 30000)
  check('이어서 하나 더 → 2/2 (중복 없이 유지+이번)', (await qc()) === '2/2', await qc())
  await ev("window.__dev.acquire('rabbit')")
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'")
  s = await save()
  check('목표 채운 채 나가면 유지 개수 저장됨 (몽글곰 2 · 토끼 1)', s.stageKept.korea['1'].mongle === 2 && s.stageKept.korea['1'].rabbit === 1, JSON.stringify(s.stageKept))
  const coinsBefore = s.coins
  await reopen(URL0 + '?go=play&no=1', '0')
  await waitFor("window.__dev && window.__dev.state().phase==='result'", 30000)
  s = await save()
  check('목표 채운 stageKept 로 재입장 → 집게 없이 즉시 클리어 결과 (코인 소비 없음)', (await ev("!document.getElementById('result').hidden")) && s.inserted === 0 && s.coins >= coinsBefore && s.stats.drops === 0, `coins=${s.coins}/${coinsBefore} drops=${s.stats.drops}`)
  check('클리어 → 그 스테이지 유지 개수·판 수 비움', s.stageKept.korea['1'] === undefined && s.stagePlays.korea['1'] === undefined, JSON.stringify(s.stageKept))
  check('결과 화면: 목표 2/2 표시', (await ev("document.getElementById('result-detail') ? document.getElementById('result-detail').textContent : document.getElementById('result').textContent")).includes('2/2'))
  await leave('#to-map')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await click('.node.cleared, .node.open')
  await sleep(500)
  await click('.sp-start')
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  check('클리어 후 다시 도전 → 0/2부터', (await qc()) === '0/2', await qc())
  await ev("window.__dev.acquire('mongle')")
  await waitFor("(JSON.parse(localStorage.getItem('omg_save')).stageKept.korea['1']||{}).mongle===1", 30000)
  s = await save()
  check('다른 스테이지 유지 개수는 건드리지 않음 (스테이지 1만 1)', JSON.stringify(s.stageKept.korea) === '{"1":{"mongle":1}}', JSON.stringify(s.stageKept))
  await imp('storage', 'm.reset()')
  s = await save()
  check('데이터 초기화 → 유지 개수 삭제', Object.keys(s.stageKept.korea).length === 0, JSON.stringify(s.stageKept))
  await reopen(URL0 + '?go=play&no=1', '0')
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  check('초기화 후 다시 입장 → 0/2', (await qc()) === '0/2', await qc())

  // ---- 판 수 이어 세기 (stagePlays) ----
  await open('?go=play&no=1', "s.version=4;s.stageKept={korea:{'1':{mongle:1}}};s.stagePlays={korea:{'1':6,'2':9}}")
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  s = await save()
  check('stagePlays 정리: 유지 개수 없는 스테이지(2)의 판 수는 버림', JSON.stringify(s.stagePlays.korea) === '{"1":6}', JSON.stringify(s.stagePlays))
  await ev("window.__dev.acquire('mongle')")
  await sleep(500)
  await reopen(URL0 + '?go=play&no=1', '0')
  await waitFor("window.__dev && window.__dev.state().phase==='result'", 30000)
  check('재입장 후 판 수 이어받음 (결과에 6판 이상 표시)', /[6-9]판|\d\d판/.test(await ev("document.getElementById('result-detail').textContent")), await ev("document.getElementById('result-detail').textContent"))
  await open('?go=play&no=1', "s.version=3;s.stageKept={korea:{'1':{mongle:1}}}")
  check('v3 저장(판 수 없음) → v5 로 올라가도 안 깨짐, 판 수 0부터', (await save()).version === 5 && (await save()).stagePlays.korea['1'] === undefined)

  // ---- 시작 팝업: 모은 인형 · 사용한 판 표시 ----
  await open('?go=map', "s.version=4;s.stageKept={korea:{'1':{mongle:1}}};s.stagePlays={korea:{'1':3}}")
  await waitFor("document.body.dataset.screen==='stagemap'")
  await click('.node.open')
  await waitFor("document.querySelector('.popup.show .sp-start')", 20000)
  check('시작 팝업: 유지 개수 있으면 "모은 인형 1/2 · 사용한 판 3" 표시', (await ev("(document.querySelector('.popup.show .sp-kept')||{}).textContent")) === '모은 인형 1/2 · 사용한 판 3', await ev("(document.querySelector('.popup.show .sp-kept')||{}).textContent"))
  await open('?go=map')
  await waitFor("document.body.dataset.screen==='stagemap'")
  await click('.node.open')
  await waitFor("document.querySelector('.popup.show .sp-start')", 20000)
  check('시작 팝업: 유지 개수 없으면 표시 안 함', (await ev("document.querySelectorAll('.popup.show .sp-kept').length")) === 0)

  // ---- 광고: 코인 부족 시트의 보상형 광고 · 하루 상한 · 전면 광고 조건 (웹은 가짜 광고 팝업) ----
  const AD = await imp('adConfig', '({ r: m.AD_POLICY.coinReward, cap: m.AD_POLICY.coinDailyCap, every: m.AD_POLICY.interEveryClears })')
  const adsSave = () => ev("JSON.parse(localStorage.getItem('omg.ads')||'{}')")
  const ADS = (o) => `localStorage.setItem('omg.ads',JSON.stringify(Object.assign({first:Date.now(),date:(()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()})(),coinAds:0,totalAds:0,lastReward:0,clears:0},${JSON.stringify(o)})))`
  await open('?go=play&no=1', `s.coins=5;s.inserted=0;${ADS({})}`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  await click('#insert [data-n="1"]')
  await waitFor("document.querySelector('.nc-sheet')", 10000)
  check('보상형 광고 설정값: 30코인 · 하루 15회', AD.r === 30 && AD.cap === 15, JSON.stringify(AD))
  await click('.nc-opt:not(:disabled)')
  check('광고 버튼 → 가짜 광고 팝업', await waitFor('(()=>{return [...document.querySelectorAll("body > div")].some((d)=>d.style.zIndex==="99999")})()', 5000))
  check('광고 도중 닫기 버튼 = 보상 없음 표기', (await adBtnText()).includes('보상 없음'))
  await ev("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999').querySelector('button').click()")
  await sleep(500)
  s = await save()
  check('중간에 닫음 → 코인 그대로 5 · 광고 횟수 0', s.coins === 5 && (await adsSave()).coinAds === 0 && !(await adBox()), `coins=${s.coins}`)
  await click('.nc-opt:not(:disabled)')
  check('끝까지 보면 [코인 받기] 버튼', await waitFor("[...document.querySelectorAll('body > div')].some((d)=>d.style.zIndex==='99999' && d.querySelector('button').textContent.includes('코인 받기'))", 8000))
  await ev("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999').querySelector('button').click()")
  await sleep(700)
  s = await save()
  check('보상 지급 +30 (코인 35) · 오늘 광고 1회 · 시트 닫힘', s.coins === 5 + AD.r && (await adsSave()).coinAds === 1 && (await popups()) === 0, `coins=${s.coins} ads=${JSON.stringify(await adsSave())}`)
  // 하루 상한: 이미 15회 → 광고 없이 안내만
  await open('?go=play&no=1', `s.coins=5;s.inserted=0;${ADS({ coinAds: 15, totalAds: 15 })}`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  await click('#insert [data-n="1"]')
  await waitFor("document.querySelector('.nc-sheet')", 10000)
  await click('.nc-opt:not(:disabled)')
  await sleep(600)
  s = await save()
  check('하루 상한(15회) 도달 → 광고 안 뜸 · 코인 그대로 · 안내 토스트', !(await adBox()) && s.coins === 5 && (await ev("document.getElementById('app-toast').classList.contains('show')")) && (await ev("document.getElementById('app-toast').textContent")).includes('오늘 광고'), `coins=${s.coins}`)
  // 날짜가 바뀌면 횟수 초기화
  await open('?go=play&no=1', `s.coins=5;s.inserted=0;${ADS({ coinAds: 15, totalAds: 15, date: '2000-1-1' })}`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  await click('#insert [data-n="1"]')
  await waitFor("document.querySelector('.nc-sheet')", 10000)
  await click('.nc-opt:not(:disabled)')
  check('다음 날이면 상한 초기화 → 광고 다시 뜸', await waitFor('[...document.querySelectorAll("body > div")].some((d)=>d.style.zIndex==="99999")', 5000))
  await closeAd()

  // 전면 광고: 결과 화면에서 나갈 때. 조건 = 설치 3일 또는 5스테이지 클리어 · 클리어 3회마다 · 직전 3분 내 보상형 없음
  const STARS5 = 's.progress.korea.stars=[3,3,3,3,3,0,0,0,0]'
  const interCase = async (name, adsState, patch, expectAd) => {
    await open('?go=play&no=1', `${patch};${ADS(adsState)}`)
    await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
    await ev("window.__dev.showResult(true, { mongle: 2 }, 3)")
    await sleep(500)
    await click('#to-map')
    const shown = await waitFor('[...document.querySelectorAll("body > div")].some((d)=>d.style.zIndex==="99999")', 2500)
    check(`전면 광고 ${name} → ${expectAd ? '뜸' : '안 뜸'}`, shown === expectAd)
    if (shown) await ev("[...document.querySelectorAll('body > div')].find((d)=>d.style.zIndex==='99999').querySelector('button').click()")
    return shown
  }
  await interCase('(5스테이지 클리어 · 이번 클리어로 3회째)', { clears: AD.every - 1 }, STARS5, true)
  await waitFor("document.body.dataset.screen==='stagemap'", 10000)
  check('전면 광고를 본 뒤 클리어 횟수 0으로 초기화', (await adsSave()).clears === 0, JSON.stringify(await adsSave()))
  await interCase('(클리어 3회 미만)', { clears: 0 }, STARS5, false)
  await interCase('(설치 직후 · 클리어 5스테이지 미만)', { clears: AD.every - 1 }, 's.coins=300', false)
  await interCase('(직전 보상형 광고 후 3분 안)', { clears: AD.every - 1, lastReward: Date.now() }, STARS5, false)
  await interCase('(설치 4일 경과 · 3회째)', { clears: AD.every - 1, first: Date.now() - 4 * 86400000 }, 's.coins=300', true)
  // 실패한 판: 결과 화면은 클리어(목표 달성)로만 열린다 — 판 수 제한·타임아웃 실패 결과는 없음. [나가기] 팝업(일시정지)에서 나갈 때는 전면 광고 호출 없음
  await open('?go=play&no=1', `${STARS5};${ADS({ clears: AD.every })}`)
  await waitFor("window.__dev && window.__dev.state().phase==='ready'", 30000)
  await ev('history.back()')
  await sleep(500)
  await click('.popup.show .btn-sub')
  await waitFor("document.body.dataset.screen==='stagemap'", 10000)
  check('결과 없이 일시정지 팝업에서 나가기 → 전면 광고 없음 (조건 충족 상태에서도)', !(await adBox()) && (await adsSave()).clears === AD.every)

  ws.close()
}
try {
  await main()
} catch (e) {
  console.log('오류', e)
  fails++
} finally {
  proc.kill()
}
console.log(fails ? `\n실패 ${fails}건` : '\n전부 통과')
process.exit(fails ? 1 : 0)



