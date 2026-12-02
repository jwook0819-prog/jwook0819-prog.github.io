// index.html 의 구형 WebView 안내 스크립트(ES5)가 정상 기기에서는 조용하고, 오래된 WebView·시작 실패에서는 안내를 띄우는지 확인한다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const src = /<script>\s*(;\(function \(\) \{[\s\S]*?\}\)\(\))\s*<\/script>/.exec(html)?.[1]

// 가짜 브라우저: 기능 유무·UA·부팅 신호를 바꿔 가며 돌린다
function run({ insetOk = true, es2022 = true, at = true, hasOwn = true, wasm = true, ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/140.0.0.0 Mobile', boot = false }) {
  const added = []
  const timers = []
  const listeners = {}
  const els = {}
  const document = {
    addEventListener: (ev, fn) => (listeners[ev] = fn),
    createElement: () => ({
      setAttribute() {},
      set innerHTML(v) {
        this._html = v
        for (const id of ['omm-upd', 'omm-rty']) if (v.includes(`id="${id}"`)) els[id] = {}
      },
      get innerHTML() {
        return this._html
      },
    }),
    body: { appendChild: (e) => added.push(e) },
    getElementById: (id) => els[id] || null,
  }
  const OrigFunction = Function
  const sandbox = {
    document,
    navigator: { userAgent: ua },
    location: { href: '', reload() {} },
    CSS: { supports: () => insetOk },
    WebAssembly: wasm ? {} : undefined,
    Array: { prototype: at ? { at() {} } : {} },
    Object: { hasOwn: hasOwn ? () => true : undefined },
    Function: function (code) {
      if (!es2022 && /static\{\}/.test(code)) throw new SyntaxError('구형')
      return new OrigFunction(code)
    },
    parseInt,
    RegExp,
  }
  sandbox.window = sandbox
  sandbox.setTimeout = (fn) => timers.push(fn)
  if (boot) sandbox.__ommBoot = 1
  vm.runInNewContext(src, sandbox)
  listeners.DOMContentLoaded?.()
  return { added, timers, fire: () => timers.forEach((f) => f()), sandbox }
}

test('안내 스크립트가 index.html 에 있고 시작 신호(__ommBoot)를 app.js 가 준다', () => {
  assert.ok(src, 'index.html 에서 스크립트를 못 찾음')
  assert.ok(fs.readFileSync(new URL('../src/app.js', import.meta.url), 'utf8').includes('window.__ommBoot = 1'))
})

test('정상 WebView: DOMContentLoaded 에서도, 시작 신호가 있으면 20초 뒤에도 아무것도 안 띄운다', () => {
  const r = run({ boot: true })
  assert.equal(r.added.length, 0)
  r.fire()
  assert.equal(r.added.length, 0)
})

test('구형 WebView(CSS inset 없음): 바로 업데이트 안내 + 업데이트/다시 시도 버튼', () => {
  const r = run({ insetOk: false, ua: 'Mozilla/5.0 (Linux; Android 9; SM-G950N) Chrome/74.0.3729.136 Mobile' })
  assert.equal(r.added.length, 1)
  assert.match(r.added[0].innerHTML, /WebView 업데이트가 필요해요/)
  assert.match(r.added[0].innerHTML, /css-inset/)
  assert.match(r.added[0].innerHTML, /Chrome\/74/)
})

test('ES2022 문법을 못 읽는 WebView 도 안내한다', () => {
  const r = run({ es2022: false })
  assert.equal(r.added.length, 1)
  assert.match(r.added[0].innerHTML, /es2022/)
})

test('시작 신호가 20초 안에 안 오면: 구형이면 업데이트 안내, 최신이면 다시 시도만', () => {
  const old = run({ ua: 'Mozilla/5.0 (Linux; Android 9) Chrome/80.0.0.0 Mobile' })
  assert.equal(old.added.length, 0) // 기능은 다 있어서 처음엔 안 띄움
  old.fire()
  assert.equal(old.added.length, 1)
  assert.match(old.added[0].innerHTML, /WebView 업데이트가 필요해요/)

  const modern = run({})
  modern.fire()
  assert.equal(modern.added.length, 1)
  assert.match(modern.added[0].innerHTML, /게임을 시작하지 못했어요/)
  assert.doesNotMatch(modern.added[0].innerHTML, /omm-upd/)
})

test('한 번만 띄운다', () => {
  const r = run({ insetOk: false })
  r.fire()
  assert.equal(r.added.length, 1)
})
