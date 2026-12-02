// 흔들림 조절 패널 — 개발 서버(DEV)와 테스트 빌드(--mode phonetest)에서만 main.js 가 불러온다. 출시 빌드에는 들어가지 않는다.
// 슬라이더를 움직이면 TUNE(tuning.js)이 바로 바뀌어 게임에 즉시 반영되고, 값은 localStorage 에 저장된다.
import { TUNE, TUNE_DEFAULTS } from './tuning.js?v=24'
import { loadValue, saveValue } from './storage.js?v=24'

const KEY = 'tune'
const SLIDERS = [
  { k: 'period', label: '흔들림 주기 (스프링 강도)', min: 0.8, max: 2.2, step: 0.05, unit: '초' },
  { k: 'damp', label: '감쇠 · 이동 중', min: 0.01, max: 0.3, step: 0.005 },
  { k: 'dropDamp', label: '감쇠 · 하강 중', min: 0.01, max: 0.3, step: 0.005 },
  { k: 'carryDamp', label: '감쇠 · 잡고 옮길 때', min: 0.05, max: 1.2, step: 0.01 },
  { k: 'maxAngle', label: '최대 흔들림 각도', min: 0.2, max: 0.6, step: 0.01, unit: 'rad' },
  { k: 'gain', label: '관성 세기', min: 0.1, max: 1, step: 0.01 },
  { k: 'bend', label: '스프링 휘는 정도 (그림)', min: 0, max: 2.5, step: 0.05 },
  { k: 'tilt', label: '허브 기울기 배율', min: 0, max: 1.5, step: 0.05 },
]
const fmt = (v) => (Math.abs(v) < 0.1 ? v.toFixed(3) : v.toFixed(2))

export function mountTunePanel() {
  const saved = loadValue(KEY, null)
  if (saved && typeof saved === 'object') {
    for (const s of SLIDERS) if (typeof saved[s.k] === 'number' && isFinite(saved[s.k])) TUNE[s.k] = saved[s.k]
  }
  const save = () => saveValue(KEY, { ...TUNE })

  const css = document.createElement('style')
  css.textContent = `
  #tuneBtn{position:fixed;left:6px;top:46%;z-index:60;padding:8px 12px;border-radius:16px;border:2px solid #2B1E4A;background:rgba(255,246,229,.92);color:#2B1E4A;font:700 14px sans-serif;touch-action:manipulation}
  #tunePanel{position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));max-height:50vh;overflow-y:auto;-webkit-overflow-scrolling:touch;z-index:60;padding:10px 12px;border-radius:16px;background:rgba(30,20,50,.7);color:#fff;font:13px sans-serif;display:none;touch-action:pan-y;-webkit-user-select:none;user-select:none}
  #tunePanel .row{margin:2px 0}
  #tunePanel .head{display:flex;justify-content:space-between;font-weight:700}
  #tunePanel input[type=range]{width:100%;height:30px;margin:0;touch-action:pan-y;-webkit-appearance:none;appearance:none;background:transparent}
  #tunePanel input[type=range]::-webkit-slider-runnable-track{height:8px;border-radius:4px;background:rgba(255,255,255,.35)}
  #tunePanel input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;margin-top:-11px;border-radius:50%;background:#FFC93C;border:3px solid #2B1E4A}
  #tunePanel input[type=range]::-moz-range-track{height:8px;border-radius:4px;background:rgba(255,255,255,.35)}
  #tunePanel input[type=range]::-moz-range-thumb{width:30px;height:30px;border-radius:50%;background:#FFC93C;border:3px solid #2B1E4A}
  #tunePanel button{padding:10px 14px;margin:4px 6px 4px 0;border-radius:12px;border:2px solid #2B1E4A;background:#FFC93C;color:#2B1E4A;font:700 14px sans-serif}
  #tunePanel textarea{width:100%;height:120px;margin-top:6px;font:16px monospace;-webkit-user-select:text;user-select:text}`
  document.head.appendChild(css)

  const btn = document.createElement('button')
  btn.id = 'tuneBtn'
  btn.textContent = '⚙흔들림'
  const panel = document.createElement('div')
  panel.id = 'tunePanel'
  // 패널 위의 터치가 게임 조작(카메라 드래그 등)으로 새지 않게 한다
  for (const el of [btn, panel]) for (const ev of ['pointerdown', 'pointermove', 'pointerup']) el.addEventListener(ev, (e) => e.stopPropagation())

  const inputs = {}
  const nums = {}
  for (const s of SLIDERS) {
    const row = document.createElement('div')
    row.className = 'row'
    const head = document.createElement('div')
    head.className = 'head'
    const name = document.createElement('span')
    name.textContent = s.label
    const num = document.createElement('span')
    head.append(name, num)
    const input = document.createElement('input')
    input.type = 'range'
    input.min = s.min
    input.max = s.max
    input.step = s.step
    input.addEventListener('input', () => {
      TUNE[s.k] = parseFloat(input.value)
      num.textContent = fmt(TUNE[s.k]) + (s.unit ? ' ' + s.unit : '')
      save()
    })
    row.append(head, input)
    panel.appendChild(row)
    inputs[s.k] = input
    nums[s.k] = num
  }
  const refresh = () => {
    for (const s of SLIDERS) {
      inputs[s.k].value = TUNE[s.k]
      nums[s.k].textContent = fmt(TUNE[s.k]) + (s.unit ? ' ' + s.unit : '')
    }
  }

  const box = document.createElement('textarea')
  box.readOnly = true
  box.style.display = 'none'
  const reset = document.createElement('button')
  reset.textContent = '기본값으로'
  reset.addEventListener('click', () => {
    Object.assign(TUNE, TUNE_DEFAULTS)
    save()
    refresh()
  })
  const copy = document.createElement('button')
  copy.textContent = '값 복사'
  copy.addEventListener('click', async () => {
    const out = {}
    for (const s of SLIDERS) out[s.k] = Number(fmt(TUNE[s.k]))
    const text = JSON.stringify(out)
    box.value = text
    box.style.display = 'block'
    box.focus()
    box.select()
    box.setSelectionRange(0, text.length)
    try {
      await navigator.clipboard.writeText(text)
      copy.textContent = '복사됨!'
    } catch {
      copy.textContent = '아래 글자를 길게 눌러 복사'
    }
    setTimeout(() => (copy.textContent = '값 복사'), 2500)
  })
  const close = document.createElement('button')
  close.textContent = '접기'
  close.addEventListener('click', () => toggle(false))
  panel.append(reset, copy, close, box)

  const toggle = (open) => {
    panel.style.display = open ? 'block' : 'none'
    btn.style.display = open ? 'none' : 'block'
  }
  btn.addEventListener('click', () => toggle(true))
  refresh()
  document.body.append(btn, panel)
}
