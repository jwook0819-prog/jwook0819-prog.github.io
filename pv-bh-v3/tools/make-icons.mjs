// 앱 아이콘 생성기: 외부 라이브러리 없이 pngjs(이미 설치됨)로 직접 그린다.
//   node tools/make-icons.mjs [game폴더 경로]   (기본: 이 파일의 상위 폴더)
// 출력: store/assets/app_icon.png(512), android mipmap-*/ic_launcher(.png|_round|_foreground|_background)
// 도형은 거리장(SDF)으로 그리고 2배 슈퍼샘플링 후 평균내어 부드럽게 만든다.
import { PNG } from 'pngjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(process.argv[2] || path.join(here, '..'))
const RES = path.join(GAME, 'android', 'app', 'src', 'main', 'res')
const STORE = path.resolve(GAME, '..', 'store', 'assets')

const NAVY = [43, 30, 74]
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
const lerp = (a, b, t) => a + (b - a) * t
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

// ---- 거리장 ----
const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r
const ellipse = (cx, cy, rx, ry, ang = 0) => {
  const ca = Math.cos(-ang), sa = Math.sin(-ang)
  return (x, y) => {
    const dx = x - cx, dy = y - cy
    const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca
    return (Math.hypot(lx / rx, ly / ry) - 1) * Math.min(rx, ry)
  }
}
const rrect = (x0, y0, w, h, r) => {
  const cx = x0 + w / 2, cy = y0 + h / 2
  return (x, y) => {
    const qx = Math.abs(x - cx) - (w / 2 - r), qy = Math.abs(y - cy) - (h / 2 - r)
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  }
}
const polyline = (pts, halfW) => (x, y) => {
  let best = 1e9
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1]
    const abx = bx - ax, aby = by - ay
    const t = clamp01(((x - ax) * abx + (y - ay) * aby) / (abx * abx + aby * aby || 1))
    best = Math.min(best, Math.hypot(x - ax - abx * t, y - ay - aby * t))
  }
  return best - halfW
}
const polygon = (pts) => (x, y) => {
  let d = (x - pts[0][0]) ** 2 + (y - pts[0][1]) ** 2
  let s = 1
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
    const [ex, ey] = [pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]]
    const [wx, wy] = [x - pts[i][0], y - pts[i][1]]
    const t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey))
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
    const c = [y >= pts[i][1], y < pts[j][1], ex * wy > ey * wx]
    if (c.every(Boolean) || c.every((v) => !v)) s = -s
  }
  return s * Math.sqrt(d)
}
const bez = ([p0x, p0y], [p1x, p1y], [p2x, p2y], [p3x, p3y], n = 28) => {
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t
    out.push([
      u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x,
      u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y,
    ])
  }
  return out
}
const sparkle = (cx, cy, R, k = 0.26) => {
  const pts = []
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2
    const r = i % 2 === 0 ? R : R * k
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return polygon(pts)
}

// ---- 캔버스 ----
class Canvas {
  constructor(S) {
    this.S = S
    this.px = new Float32Array(S * S * 4) // 직접 알파(r,g,b,a 0~1 단위: rgb 0~255)
  }
  // fill: [r,g,b] 또는 (x,y)=>[r,g,b], pw: 한 픽셀의 디자인 좌표 길이, map: 픽셀→디자인 좌표
  paint(sdf, fill, alpha, pw, map, grow = 0) {
    const { S, px } = this
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const [x, y] = map(i + 0.5, j + 0.5)
        const d = sdf(x, y) - grow
        let cov = 0.5 - d / pw
        if (cov <= 0) continue
        if (cov > 1) cov = 1
        const a = cov * alpha
        const col = typeof fill === 'function' ? fill(x, y) : fill
        const o = (j * S + i) * 4
        const da = px[o + 3]
        const oa = a + da * (1 - a)
        for (let c = 0; c < 3; c++) px[o + c] = (col[c] * a + px[o + c] * da * (1 - a)) / oa
        px[o + 3] = oa
      }
    }
  }
}

// ---- 장면 ----
// 배경(전체 프레임 좌표 0..512) 그리기
function drawBackground(cv, map, pw) {
  const full = () => -1
  cv.paint(full, (x, y) => {
    const t = (x + y) / 1024
    const base = t < 0.5 ? mix(hex('#5E34EE'), hex('#A25BFF'), t / 0.5) : mix(hex('#A25BFF'), hex('#FF7EB3'), (t - 0.5) / 0.5)
    // 중앙 방사형 빛 + 햇살 줄무늬
    const dx = x - 256, dy = y - 262
    const r = Math.hypot(dx, dy)
    const glow = clamp01(1 - r / 330) ** 1.6 * 0.5
    const ang = Math.atan2(dy, dx)
    const ray = (Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 20) % 2 === 0 ? 0.1 : 0) * clamp01(1 - r / 420)
    // 점 무늬
    const gx = ((x % 34) + 34) % 34 - 17, gy = ((y % 34) + 34) % 34 - 17
    const dot = Math.hypot(gx, gy) < 2.8 ? 0.13 : 0
    const w = clamp01(glow + ray + dot)
    return mix(base, [255, 250, 232], w)
  }, 1, pw, map)
}

// 내용물(곰 인형 + 집게 + 반짝이) — 디자인 좌표 512 기준, 가운데 (256,234)
function drawContent(cv, map, pw) {
  const outlined = (sdf, fill, sw, stroke = NAVY) => {
    cv.paint(sdf, stroke, 1, pw, map, sw / 2)
    cv.paint(sdf, fill, 1, pw, map, -sw / 2)
  }
  const flat = (sdf, color, a = 1) => cv.paint(sdf, color, a, pw, map)

  // 바닥 그림자
  flat(ellipse(256, 452, 124, 15), NAVY, 0.28)

  // 곰: 귀·머리
  const fur = (y0, y1) => (x, y) => mix(hex('#FFE3BC'), hex('#EDBE86'), clamp01((y - y0) / (y1 - y0)))
  for (const ex of [164, 348]) {
    outlined(circle(ex, 232, 44), fur(190, 276), 10)
    flat(circle(ex, 236, 21), hex('#FF9FBF'))
  }
  outlined(circle(256, 332, 120), fur(212, 452), 10)
  // 입 주변
  outlined(ellipse(256, 366, 52, 38), hex('#FFF4E2'), 8)
  flat(ellipse(256, 346, 16, 11), NAVY)
  flat(ellipse(251, 342, 5, 3), [255, 255, 255], 0.7)
  cv.paint(polyline([...bez([238, 370], [243, 386], [253, 386], [256, 372], 10), ...bez([256, 372], [259, 386], [269, 386], [274, 370], 10)], 3.6), NAVY, 1, pw, map)
  // 눈(반짝)
  for (const ex of [214, 298]) {
    flat(circle(ex, 314, 15), NAVY)
    flat(circle(ex + 5, 308, 6), [255, 255, 255])
    flat(circle(ex - 5, 320, 2.6), [255, 255, 255], 0.85)
  }
  // 볼터치
  flat(ellipse(178, 352, 21, 12), hex('#FF8FB5'), 0.9)
  flat(ellipse(334, 352, 21, 12), hex('#FF8FB5'), 0.9)
  // 머리 하이라이트
  flat(ellipse(205, 258, 26, 11, -0.6), [255, 255, 255], 0.45)
  // 리본 (왼쪽 귀 아래)
  const bowCol = (x, y) => mix(hex('#FF5C9A'), hex('#E22D78'), clamp01((y - 380) / 50))
  outlined(ellipse(188, 436, 26, 16, -0.45), bowCol, 7)
  outlined(ellipse(228, 440, 26, 16, 0.45), bowCol, 7)
  outlined(circle(208, 438, 11), hex('#FF8DBB'), 7)

  // 집게: 레일 + 줄 + 몸통 + 팔
  outlined(rrect(176, 20, 160, 26, 13), (x, y) => mix([255, 255, 255], hex('#BCC4D6'), clamp01((y - 20) / 26)), 8)
  flat(circle(256, 33, 5), NAVY, 0.55)
  cv.paint(polyline([[256, 46], [256, 92]], 13), NAVY, 1, pw, map)
  cv.paint(polyline([[256, 46], [256, 92]], 5), hex('#D5DAE6'), 1, pw, map)
  const arm = (side) => {
    const s = side
    const pts = bez([256 + s * 30, 128], [256 + s * 106, 142], [256 + s * 144, 214], [256 + s * 114, 282], 30)
    outlined(polyline(pts, 13), hex('#FFC93C'), 8)
    flat(polyline(bez([256 + s * 34, 134], [256 + s * 98, 146], [256 + s * 132, 206], [256 + s * 118, 252], 20), 2.6), [255, 255, 255], 0.55)
    outlined(circle(256 + s * 114, 282, 17), hex('#FF9A2E'), 8)
  }
  arm(-1)
  arm(1)
  outlined(rrect(204, 82, 104, 60, 26), (x, y) => mix(hex('#FFE066'), hex('#FF9A2E'), clamp01((y - 82) / 60)), 10)
  flat(rrect(220, 92, 72, 13, 6.5), [255, 255, 255], 0.6)
  flat(circle(256, 124, 8), NAVY)

  // 반짝이·코인
  outlined(sparkle(88, 112, 40), hex('#FFF6C8'), 6)
  outlined(sparkle(426, 318, 28), hex('#FFF6C8'), 5)
  outlined(sparkle(96, 340, 20), hex('#FFFFFF'), 4)
  outlined(circle(424, 120, 26), hex('#FFC93C'), 8)
  flat(ellipse(424, 120, 15, 15), hex('#E89A12'), 0.0)
  cv.paint((x, y) => Math.abs(Math.hypot(x - 424, y - 120) - 14) - 2.2, hex('#E89A12'), 1, pw, map)
  flat(polyline([[416, 108], [413, 122]], 2.4), [255, 249, 200])
}

// size N 로 그린다. opts: {bg, mask:'square'|'round'|'circle', scale}
function render(N, { bg = true, mask = 'square', scale = 1, contentOn = true }) {
  const S = N * 2
  const cv = new Canvas(S)
  const frame = (i, j) => [(i / S) * 512, (j / S) * 512]
  const cmap = (i, j) => {
    const [u, v] = frame(i, j)
    return [256 + (u - 256) / scale, 234 + (v - 256) / scale]
  }
  if (bg) drawBackground(cv, frame, 512 / S)
  if (contentOn) drawContent(cv, cmap, 512 / S / scale)
  // 모양 마스크
  if (mask !== 'square') {
    const sdf = mask === 'circle' ? circle(256, 256, 256) : rrect(0, 0, 512, 512, 112)
    const pw = 512 / S
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const [x, y] = frame(i + 0.5, j + 0.5)
        const cov = clamp01(0.5 - sdf(x, y) / pw)
        cv.px[(j * S + i) * 4 + 3] *= cov
      }
  }
  // 2x2 평균 (알파 가중)
  const png = new PNG({ width: N, height: N })
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let dj = 0; dj < 2; dj++)
        for (let di = 0; di < 2; di++) {
          const o = ((j * 2 + dj) * S + i * 2 + di) * 4
          const pa = cv.px[o + 3]
          r += cv.px[o] * pa; g += cv.px[o + 1] * pa; b += cv.px[o + 2] * pa; a += pa
        }
      const o = (j * N + i) * 4
      png.data[o + 3] = Math.round((a / 4) * 255)
      if (a > 0) {
        png.data[o] = Math.round(r / a); png.data[o + 1] = Math.round(g / a); png.data[o + 2] = Math.round(b / a)
      }
    }
  return PNG.sync.write(png)
}

function save(file, buf) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, buf)
  console.log('wrote', file, buf.length)
}

// 스토어용 512 (모서리 없이 전체 채움, 구글 플레이가 모양을 씌운다)
save(path.join(STORE, 'app_icon.png'), render(512, { scale: 1 }))

const DENS = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }
for (const [d, n] of Object.entries(DENS)) {
  const dir = path.join(RES, `mipmap-${d}`)
  const fgN = (n * 108) / 48 // 적응형 레이어 108dp
  save(path.join(dir, 'ic_launcher.png'), render(n, { mask: 'round', scale: 0.92 }))
  save(path.join(dir, 'ic_launcher_round.png'), render(n, { mask: 'circle', scale: 0.84 }))
  // 전경: 안전영역(지름 66/108)에 들어오도록 내용물을 0.70 배
  save(path.join(dir, 'ic_launcher_foreground.png'), render(fgN, { bg: false, scale: 0.7 }))
  save(path.join(dir, 'ic_launcher_background.png'), render(fgN, { contentOn: false }))
}

// 적응형 아이콘 XML: 배경을 PNG(그라데이션)로 교체
const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`
for (const f of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  fs.writeFileSync(path.join(RES, 'mipmap-anydpi-v26', f), xml)
}
fs.writeFileSync(
  path.join(RES, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#7A4DFF</color>
</resources>
`,
)
console.log('done')
