// 뉴질랜드 '산들바람' 화면 연출 (2026-10-30, 대표 지시: 풍향 자루만 움직여서 바람이 잘 안 보인다 → 실제로 바람이 부는 것처럼).
// 3D 화면 위에 가벼운 2D 캔버스를 한 장 얹고, 돌풍 세기(gust 0~1)·예고(warn)·풍향(ang)에 맞춰 ① 바람 줄기(휘어지는 흰 선) ② 날아가는 나뭇잎 ③ 돌풍 순간의 옅은 흰 번쩍임 막을 그린다.
// 렌더 전용: 물리·판정에는 관여하지 않는다. 움직임 줄이기(prefers-reduced-motion)면 아무것도 그리지 않는다(풍향 자루만 남음). 돌풍이 없으면 캔버스를 숨겨 비용 0.
// 풍향: fx.js 의 ang = 월드 xz 평면 각도(0 = +x 오른쪽, +z = 화면 아래쪽(카메라 쪽)). 화면에서는 (cos ang, sin ang) 방향으로 흐른다.

const STREAKS = 42
const LEAVES = 22
const LEAF_COLORS = ['#7ed957', '#5cc46a', '#b6e36a', '#9be07a']

const clamp01 = (v) => Math.max(0, Math.min(1, v))

export function createWindFx() {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  let canvas = null
  let ctx = null
  let W = 0
  let H = 0
  let dpr = 1
  let seed = 12345
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) // 결정적 의사난수(재현 쉬운 연출)
  const streaks = []
  const leaves = []
  let env = 0 // 부드럽게 따라가는 세기
  let last = 0
  let shown = false
  let fillUntil = 0 // 새 돌풍이 시작된 직후 이 시각까지는 줄기가 화면 어디서든 생겨 바로 가득 차 보이게 한다
  let prevEnv = 0

  function mount(parent) {
    if (canvas || reduced || !parent) return
    canvas = document.createElement('canvas')
    // inset 단축 속성은 구형 웹뷰에서 안 먹으므로 top/left/width/height 를 따로 쓴다. #hud(z-index 2) 아래, 3D 화면 위
    canvas.setAttribute('style', 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:1;display:none')
    canvas.setAttribute('aria-hidden', 'true')
    parent.appendChild(canvas)
    ctx = canvas.getContext('2d')
    for (let i = 0; i < STREAKS; i++) streaks.push({ on: false })
    for (let i = 0; i < LEAVES; i++) leaves.push({ on: false })
  }

  function fit() {
    const w = window.innerWidth
    const h = window.innerHeight
    const d = Math.min(window.devicePixelRatio || 1, 1.5)
    if (w === W && h === H && d === dpr) return
    W = w
    H = h
    dpr = d
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }

  // 풍상 쪽 가장자리에서 시작해 풍하 쪽으로 흐르는 입자를 하나 만든다
  function spawn(p, dx, dy, leaf, first) {
    const diag = Math.hypot(W, H)
    // 흐름 방향에 수직인 축을 따라 무작위 위치. 처음 채울 때는 화면 안 아무 곳에서나 시작(막 시작한 돌풍도 바로 보이게)
    const along = first ? (rnd() - 0.2) * diag : -rnd() * 0.25 * diag
    const across = (rnd() - 0.5) * diag
    const cx = W / 2 - dx * diag * 0.5 + dx * along + -dy * across
    const cy = H / 2 - dy * diag * 0.5 + dy * along + dx * across
    p.x = cx
    p.y = cy
    p.on = true
    p.sp = leaf ? 0.5 + rnd() * 0.5 : 0.9 + rnd() * 0.9 // 화면 대각선 길이/초
    p.len = leaf ? 0 : (0.1 + rnd() * 0.2) * diag // 줄기 길이
    p.w = leaf ? 14 + rnd() * 10 : 2.6 + rnd() * 2.8 // 잎 크기 / 줄기 굵기 (밝은 하늘 배경에서도 보이게 굵게)
    p.ph = rnd() * 6.28
    p.curl = (0.25 + rnd() * 0.5) * (rnd() < 0.5 ? -1 : 1)
    p.rot = rnd() * 6.28
    p.spin = (rnd() - 0.5) * 9
    p.col = LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)]
    p.a = 0.8 + rnd() * 0.2
  }

  // view: fx.js fxWindView() 결과 { gust, warn, dx, dz, ang } 또는 null(바람 없는 스테이지). now: 초
  function update(view, now) {
    if (reduced || !canvas) return
    const dt = last ? Math.min(0.05, Math.max(0, now - last)) : 0.016
    last = now
    const target = view ? clamp01(view.gust + 0.3 * view.warn) : 0
    prevEnv = env
    env += (target - env) * Math.min(1, dt * (target > env ? 14 : 5)) // 올라갈 땐 빨리, 내려갈 땐 천천히 잦아든다
    if (prevEnv < 0.05 && env >= 0.05) fillUntil = now + 0.35
    if (env < 0.02 && !streaks.some((s) => s.on) && !leaves.some((l) => l.on)) {
      if (shown) { canvas.style.display = 'none'; shown = false }
      return
    }
    if (!shown) { canvas.style.display = 'block'; shown = true }
    fit()
    const dx = view ? Math.cos(view.ang) : 1
    const dy = view ? Math.sin(view.ang) : 0
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    // 돌풍 순간: 풍상 쪽에서 옅게 번지는 흰 막 (세기 비례, 아주 옅게)
    if (env > 0.05) {
      const g = ctx.createLinearGradient(W / 2 - dx * W * 0.6, H / 2 - dy * H * 0.6, W / 2 + dx * W * 0.6, H / 2 + dy * H * 0.6)
      g.addColorStop(0, `rgba(255,255,255,${(0.16 * env).toFixed(3)})`)
      g.addColorStop(0.55, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }
    const diag = Math.hypot(W, H)
    const live = env > 0.06
    ctx.lineCap = 'round'
    for (const s of streaks) {
      if (!s.on) { if (live && rnd() < env * dt * 60 * 0.5) spawn(s, dx, dy, false, now < fillUntil); else continue }
      s.x += dx * s.sp * diag * dt * (0.4 + env)
      s.y += dy * s.sp * diag * dt * (0.4 + env)
      s.ph += dt * 3
      const out = (s.x - W / 2) * dx + (s.y - H / 2) * dy // 흐름 방향 좌표
      if (out > diag * 0.62) { s.on = false; continue }
      // 줄기: 부드러운 사인 곡선 리본. 머리(앞)는 굵고 진하고, 꼬리로 갈수록 가늘고 옅어진다 (각진 꺾은선이 되지 않도록 점을 촘촘히 잇는다)
      const a = env * s.a
      const nx = -dy, ny = dx
      const amp = s.curl * 0.16 * s.len // 휘어지는 크기
      const N = 9
      const pts = []
      for (let k = 0; k <= N; k++) {
        const u = k / N
        const wob = Math.sin(u * Math.PI * 1.6 + s.ph) * amp * (0.35 + 0.65 * u) // 꼬리 쪽이 더 크게 일렁임
        pts.push(s.x - dx * s.len * u + nx * wob, s.y - dy * s.len * u + ny * wob)
      }
      // 어두운 윤곽 한 겹(전체를 한 번에): 밝은 배경에서도 보이게
      ctx.strokeStyle = `rgba(60,100,135,${(a * 0.22).toFixed(3)})`
      ctx.lineWidth = s.w + 2.6
      ctx.beginPath()
      ctx.moveTo(pts[0], pts[1])
      for (let k = 1; k <= N; k++) ctx.lineTo(pts[2 * k], pts[2 * k + 1])
      ctx.stroke()
      // 흰 리본: 마디마다 굵기·투명도를 줄여 가며(테이퍼) 칠한다
      for (let k = 0; k < N; k++) {
        const u = (k + 0.5) / N
        ctx.strokeStyle = `rgba(255,255,255,${(a * Math.pow(1 - u, 0.8)).toFixed(3)})`
        ctx.lineWidth = Math.max(0.8, s.w * (1 - u * 0.75))
        ctx.beginPath()
        ctx.moveTo(pts[2 * k], pts[2 * k + 1])
        ctx.lineTo(pts[2 * k + 2], pts[2 * k + 3])
        ctx.stroke()
      }
    }
    for (const l of leaves) {
      if (!l.on) { if (live && env > 0.25 && rnd() < env * dt * 60 * 0.3) spawn(l, dx, dy, true, now < fillUntil); else continue }
      l.x += dx * l.sp * diag * dt * (0.5 + env) + -dy * Math.sin(l.ph) * 40 * dt // 날리며 위아래로 팔랑
      l.y += dy * l.sp * diag * dt * (0.5 + env) + dx * Math.sin(l.ph) * 40 * dt
      l.ph += dt * 4
      l.rot += l.spin * dt
      const out = (l.x - W / 2) * dx + (l.y - H / 2) * dy
      if (out > diag * 0.62) { l.on = false; continue }
      ctx.save()
      ctx.translate(l.x, l.y)
      ctx.rotate(l.rot)
      ctx.globalAlpha = Math.min(1, env * 1.4) * l.a
      ctx.fillStyle = l.col
      ctx.beginPath() // 뾰족한 잎 모양 (두 개의 곡선)
      ctx.moveTo(-l.w, 0)
      ctx.quadraticCurveTo(0, -l.w * 0.8, l.w, 0)
      ctx.quadraticCurveTo(0, l.w * 0.8, -l.w, 0)
      ctx.fill()
      ctx.strokeStyle = 'rgba(40,110,60,0.55)' // 잎맥 한 줄
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(-l.w * 0.8, 0)
      ctx.lineTo(l.w * 0.8, 0)
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }

  function hide() {
    if (!canvas) return
    for (const s of streaks) s.on = false
    for (const l of leaves) l.on = false
    env = 0
    last = 0
    if (shown) { canvas.style.display = 'none'; shown = false }
  }

  return { mount, update, hide, get supported() { return !reduced } }
}
