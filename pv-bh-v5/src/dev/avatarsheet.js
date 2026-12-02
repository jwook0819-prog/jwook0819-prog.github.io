// 개발 전용 캐릭터 시트 (avatarsheet.html). avatarBody.js 의 buildAvatar 로 만든 캐릭터를 여러 각도·피부톤·머리형으로 한 장에 모은다.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildAvatar, HAIR_STYLES, SKIN_TONES, HAIR_COLORS, setExpression, poseWave, poseBreath, setBlink, countTriangles } from '../visual/avatarBody.js?v=21'

const q = new URLSearchParams(location.search)
const mode = q.get('mode') || 'grid'
const cell = Number(q.get('cell') || 170)
const hairColor = q.get('hc') || 'brown'

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.8
renderer.setClearColor(0xfff6e5, 1)
const scene = new THREE.Scene()
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.55
pmrem.dispose()
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
key.position.set(1.5, 3, 4)
scene.add(key)
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30)
renderer.setPixelRatio(1)

const sheet = document.getElementById('sheet')

// view: 'full' 전신 | 'face' 얼굴 확대
function shot(av, w, h, { yaw = 0, view = 'full', setup = null } = {}) {
  renderer.setSize(w, h, false)
  cam.aspect = w / h
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  av.rotation.y = yaw
  if (setup) setup(av)
  scene.add(av)
  if (view === 'face') {
    cam.position.set(0, 1.3, 2.2)
    cam.lookAt(0, 1.22, 0)
  } else {
    const d = 3.9 / Math.min(1, cam.aspect * 1.2)
    cam.position.set(0, 0.9 + 0.12, d)
    cam.lookAt(0, 0.9, 0)
  }
  cam.updateProjectionMatrix()
  renderer.render(scene, cam)
  c.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h)
  scene.remove(av)
  return c
}
function row(label, canvases, caps = null) {
  const r = document.createElement('div')
  r.className = 'row'
  const l = document.createElement('div')
  l.className = 'lab'
  l.textContent = label
  r.appendChild(l)
  canvases.forEach((c, i) => {
    if (caps) {
      const w = document.createElement('div')
      w.appendChild(c)
      const t = document.createElement('div')
      t.className = 'cap'
      t.textContent = caps[i]
      w.appendChild(t)
      r.appendChild(w)
    } else r.appendChild(c)
  })
  sheet.appendChild(r)
}
const build = (style, skin, extra = {}) => buildAvatar({ gender: style.gender, skin, hair: style.id, hairColor, ...extra })
const del = (av) => av.traverse((o) => o.isMesh && o.geometry.dispose())
const gq = q.get('g') // m 또는 f 만
const only = q.get('hair') ? HAIR_STYLES.filter((s) => s.id === q.get('hair')) : HAIR_STYLES.filter((s) => !gq || s.gender === gq)
const skinQ = Number(q.get('skin') || 3)
const label = (st) => `${st.gender === 'm' ? '남' : '여'} ${st.name}`
const H = Math.round(cell * 1.25)

if (mode === 'grid') {
  // 행 = 머리형, 열 = 피부톤 6 (정면)
  for (const st of only) {
    row(label(st), SKIN_TONES.map((t) => { const av = build(st, t.id); const c = shot(av, cell, H); del(av); return c }))
  }
} else if (mode === 'angles') {
  // 앞 · 3/4 · 옆 · 뒤 · 반대 옆 (피부톤 하나)
  for (const st of only) {
    row(label(st), [0, 45, 90, 180, 270].map((deg) => { const av = build(st, skinQ); const c = shot(av, cell, H, { yaw: (deg * Math.PI) / 180 }); del(av); return c }), ['앞', '3/4', '옆', '뒤', '반대 옆'])
  }
} else if (mode === 'poses') {
  const frames = [
    ['기본', () => {}],
    ['숨쉬기 최대', (av) => poseBreath(av, 0.5)],
    ['손 흔들기 1', (av) => { setExpression(av, 'wave'); poseWave(av, 0.5) }],
    ['손 흔들기 2', (av) => { setExpression(av, 'wave'); poseWave(av, 0.65) }],
    ['활짝 ^^', (av) => setExpression(av, 'happy')],
    ['깜빡임', (av) => setBlink(av, true)],
  ]
  for (const st of only) {
    row(label(st), frames.map(([, fn]) => { const av = build(st, skinQ); const c = shot(av, cell, H, { yaw: 0.25, setup: fn }); del(av); return c }), frames.map((f) => f[0]))
  }
} else if (mode === 'hairs') {
  for (const st of only) {
    row(label(st), HAIR_COLORS.map((hc) => { const av = buildAvatar({ gender: st.gender, skin: skinQ, hair: st.id, hairColor: hc.id }); const c = shot(av, cell, H); del(av); return c }), HAIR_COLORS.map((h) => h.name))
  }
} else if (mode === 'face') {
  for (const st of HAIR_STYLES.filter((s) => (q.get('all') ? true : s.id === 'hair_m1' || s.id === 'hair_f1'))) {
    row(label(st), SKIN_TONES.map((t) => { const av = build(st, t.id); const c = shot(av, cell, cell, { view: 'face' }); del(av); return c }))
  }
} else if (mode === 'phone') {
  // 홈 화면(360x640)에서 캐릭터가 차지할 만한 높이(기본 150px) 실루엣
  const h = Number(q.get('h') || 150)
  row(`키 ${h}px`, only.map((st) => { const av = build(st, skinQ); const c = shot(av, Math.round(h * 0.8), h); del(av); return c }))
}
const a = buildAvatar({ gender: 'm', skin: 3, hair: 'hair_m3' })
const b = buildAvatar({ gender: 'f', skin: 3, hair: 'hair_f3' })
const ta = countTriangles(a), tb = countTriangles(b)
const info = document.createElement('div')
info.style.padding = '2px 6px'
info.textContent = `삼각형(본체/외곽선) 남곱슬 ${ta.body}/${ta.line}  여긴머리 ${tb.body}/${tb.line}`
sheet.appendChild(info)
window.__sheetDone = true
