// 나라별 기계 외관 장식 (보이는 모양만, 물리·치수 불변).
// - 상단: 간판 위쪽 장식(한옥 처마 / 도리이 / 아르누보 철제 / 레트로 아치 / 카니발 깃털)
// - 몸체: 앞면·옆면 하단의 색 띠와 옆면 무늬 패널(캔버스 텍스처), 위 테두리 앞면 줄무늬
// - 전구 모양: 나라별 InstancedMesh 지오메트리
// 장식은 상단 프레임 바깥·간판 위·몸체 앞/옆면에만 둔다 (유리 상자 안쪽 시야는 가리지 않음).
// 재질별로 하나의 메시로 합쳐 그리기 호출을 줄인다. 나라가 바뀌면 dispose() 로 모두 해제한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2

// ---------- 텍스처 ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function rng(seed) {
  let s = seed
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
function star(g, cx, cy, r, color) {
  g.fillStyle = color
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.42 : r
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}
function seigaiha(g, w, h, r, bg, cols) {
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  const step = r * 0.5
  for (let j = -1; j <= h / step + 1; j++) {
    const y = j * step
    const off = j % 2 ? r : 0
    for (let x = -r + off; x < w + r; x += r * 2) {
      for (let k = 0; k < 4; k++) {
        g.beginPath()
        g.arc(x, y, r * (1 - k * 0.22), 0, TAU)
        g.fillStyle = cols[k % 2]
        g.fill()
        g.strokeStyle = cols[2]
        g.lineWidth = Math.max(1, r * 0.05)
        g.stroke()
      }
    }
  }
}

// ---------- 나라별 기계 색 (본체·테두리·전구·간판) ----------
// body/bodyDeep: 본체·진한 테두리 색, led: 전구 색 둘(간판 체이스 = led[0]/led[1])
export const THEME = {
  boomhill: { body: '#1962d1', bodyDeep: '#0c2e6b', led: ['#ffd23f', '#00f0ff'], back: '#dcf0ff' },
  korea: { body: '#d9433a', bodyDeep: '#1f4a8c', led: ['#ffd23f', '#ff8a3a'], back: '#f7e6c8' },
  japan: { body: '#e63a2c', bodyDeep: '#26222c', led: ['#ffc4d8', '#ffd23f'], back: '#ffe6ee' },
  france: { body: '#3b66c8', bodyDeep: '#d9382f', led: ['#fff1c0', '#ffd25a'], back: '#e6ecff' },
  usa: { body: '#d6323c', bodyDeep: '#1fa6b6', led: ['#35e0ff', '#ff4f9a'], back: '#e0f4ff' },
  brazil: { body: '#17a84a', bodyDeep: '#f5c400', led: ['#ffdf00', '#35c0ff'], back: '#fff0cc' },
  australia: { body: '#1fb5ac', bodyDeep: '#f08a24', led: ['#fff0a0', '#ff9a3a'], back: '#ffeccc' },
  newzealand: { body: '#16a889', bodyDeep: '#2c5f8a', led: ['#d8fff0', '#ffe9a6'], back: '#e6fbf3' },
  canada: { body: '#4f9fd0', bodyDeep: '#e5484d', led: ['#e6f6ff', '#ff9aa0'], back: '#eef8ff' },
  space_moon: { body: '#9a95b0', bodyDeep: '#5a5470', led: ['#ffe9a0', '#d8d4ea'], back: '#2b2440' },
  space_mars: { body: '#c1502e', bodyDeep: '#5a2414', led: ['#ffb36a', '#ffe08a'], back: '#3a1a10' },
  space_saturn: { body: '#d9b35a', bodyDeep: '#2c2a52', led: ['#fff0c0', '#9ad8ff'], back: '#161432' },
  space_jupiter: { body: '#b3814a', bodyDeep: '#5a3a1e', led: ['#ffb36a', '#8a5a34'], back: '#2a1c10' },
}

// 간판 그림 스타일 (한국은 null = 기존 단청 간판 그대로). { top, bot, shadow, band(g,x,y,w,h), orn(g,cx,cy,s) }
function clipRound(g, x, y, w, h) {
  const r = h / 2
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}
function bandWith(draw) {
  return (g, x, y, w, h) => {
    g.save()
    clipRound(g, x, y, w, h)
    g.clip()
    draw(g, x, y, w, h)
    g.restore()
    g.lineWidth = 4
    g.strokeStyle = '#2B1E4A'
    clipRound(g, x, y, w, h)
    g.stroke()
  }
}
export function signStyle(cid) {
  if (cid === 'korea') return { top: '#ea5a4e', bot: '#b3261e', shadow: '#5a1410', korean: true } // 단청 띠·청사초롱은 textures.js 의 기존 그림
  if (cid === 'boomhill') {
    // 붐힐마을 아케이드 간판 (2026-12): 네이비 패널 + 아쿠아 네온 테두리 + 물풍선 엠블럼. 글자는 BOOMHILL ARCADE / 붐힐마을 인형뽑기
    return {
      top: '#1b3fa8', bot: '#0b1f5e', shadow: '#040d2a', arcade: true,
      band: bandWith((g, x, y, w, h) => {
        // 물방울 띠: 남색 바탕에 아쿠아·민트 물방울이 흐르는 줄
        g.fillStyle = '#0a1a4a'
        g.fillRect(x, y, w, h)
        for (let i = 0; i < w / 26; i++) {
          const cx = x + (i + 0.5) * 26
          g.fillStyle = ['#35e0ff', '#39e0c0', '#ffe066', '#ff6f8a'][i % 4]
          g.globalAlpha = 0.85
          g.beginPath(); g.arc(cx, y + h / 2, h * 0.34, 0, TAU); g.fill()
          g.globalAlpha = 0.5
          g.fillStyle = '#ffffff'
          g.beginPath(); g.arc(cx - h * 0.1, y + h * 0.36, h * 0.1, 0, TAU); g.fill()
          g.globalAlpha = 1
        }
      }),
      orn: (g, cx, cy, s) => {
        // 물풍선 엠블럼: 반투명 파란 풍선 + 꼭지 + 반짝이 + 물방울 테두리
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.09
        g.fillStyle = '#2f8bff'
        g.beginPath(); g.arc(cx, cy + s * 0.05, s * 0.5, 0, TAU); g.fill(); g.stroke()
        g.fillStyle = 'rgba(255,255,255,0.75)'
        g.beginPath(); g.arc(cx - s * 0.16, cy - s * 0.1, s * 0.14, 0, TAU); g.fill()
        g.fillStyle = '#1b3fa8'
        g.beginPath(); g.moveTo(cx - s * 0.12, cy + s * 0.52); g.lineTo(cx + s * 0.12, cy + s * 0.52); g.lineTo(cx + s * 0.05, cy + s * 0.72); g.lineTo(cx - s * 0.05, cy + s * 0.72); g.closePath(); g.fill(); g.stroke()
        g.fillStyle = '#ffe066'
        for (const [dx, dy, r] of [[-s * 0.55, -s * 0.45, s * 0.09], [s * 0.5, -s * 0.35, s * 0.07], [s * 0.45, s * 0.45, s * 0.06]]) {
          g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, TAU); g.fill()
        }
      },
    }
  }
  if (cid === 'japan') {
    return {
      top: '#f0554a', bot: '#b82a24', shadow: '#5a1212',
      band: bandWith((g, x, y, w, h) => {
        g.translate(x, y)
        seigaiha(g, w, h, 9, '#0f3a78', ['#2f6fc0', '#e9f2fb', '#0c2c5c'])
      }),
      orn: (g, cx, cy, s) => {
        // 붉은 초롱
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        g.fillStyle = '#e8402f'
        g.beginPath(); g.ellipse(cx, cy, s * 0.4, s * 0.55, 0, 0, TAU); g.fill(); g.stroke()
        g.fillStyle = '#26222c'
        g.fillRect(cx - s * 0.22, cy - s * 0.66, s * 0.44, s * 0.14)
        g.fillRect(cx - s * 0.22, cy + s * 0.52, s * 0.44, s * 0.14)
        g.strokeStyle = 'rgba(80,10,10,0.5)'
        g.lineWidth = 2
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * s * 0.12, cy - s * 0.5); g.lineTo(cx + i * s * 0.12, cy + s * 0.5); g.stroke() }
      },
    }
  }
  if (cid === 'france') {
    return {
      top: '#5b86e0', bot: '#2c4fa8', shadow: '#16285a',
      band: bandWith((g, x, y, w, h) => {
        const sw = w / 30
        for (let i = 0; i < 30; i++) { g.fillStyle = ['#2c4fa8', '#fbf6ee', '#d9382f'][i % 3]; g.fillRect(x + i * sw, y, sw + 1, h) }
        g.fillStyle = '#e0bd5a'
        for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(x + (i + 0.5) * (w / 12), y + h / 2, 2.4, 0, TAU); g.fill() }
      }),
      orn: (g, cx, cy, s) => {
        // 금빛 백합
        g.fillStyle = '#e8c35a'
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.06
        for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * s * 0.24, cy - s * 0.05, s * 0.14, s * 0.3, sx * 0.5, 0, TAU); g.fill(); g.stroke() }
        g.beginPath(); g.ellipse(cx, cy - s * 0.15, s * 0.16, s * 0.4, 0, 0, TAU); g.fill(); g.stroke()
        g.fillRect(cx - s * 0.3, cy + s * 0.2, s * 0.6, s * 0.1)
        g.fillRect(cx - s * 0.06, cy + s * 0.3, s * 0.12, s * 0.3)
      },
    }
  }
  if (cid === 'usa') {
    return {
      top: '#ee4a52', bot: '#b0202c', shadow: '#4a0e18',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#1d3f8f'
        g.fillRect(x, y, w, h)
        for (let i = 0; i < 24; i++) star(g, x + (i + 0.5) * (w / 24), y + h / 2, h * 0.36, '#ffffff')
      }),
      orn: (g, cx, cy, s) => {
        g.fillStyle = '#1d3f8f'
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        g.beginPath(); g.arc(cx, cy, s * 0.5, 0, TAU); g.fill(); g.stroke()
        star(g, cx, cy, s * 0.36, '#ffffff')
      },
    }
  }
  if (cid === 'brazil') {
    return {
      top: '#2fc864', bot: '#0c8a3a', shadow: '#064a1e',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#009c3b'
        g.fillRect(x, y, w, h)
        for (let i = 0; i < 30; i++) {
          const cx = x + (i + 0.5) * (w / 30)
          g.fillStyle = '#ffdf00'
          g.beginPath(); g.moveTo(cx, y + 1); g.lineTo(cx + 9, y + h / 2); g.lineTo(cx, y + h - 1); g.lineTo(cx - 9, y + h / 2); g.closePath(); g.fill()
          g.fillStyle = i % 2 ? '#002776' : '#ff4fa3'
          g.beginPath(); g.arc(cx, y + h / 2, 3, 0, TAU); g.fill()
        }
      }),
      orn: (g, cx, cy, s) => {
        g.fillStyle = '#ffdf00'
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        g.beginPath(); g.moveTo(cx, cy - s * 0.6); g.lineTo(cx + s * 0.55, cy); g.lineTo(cx, cy + s * 0.6); g.lineTo(cx - s * 0.55, cy); g.closePath(); g.fill(); g.stroke()
        g.fillStyle = '#002776'
        g.beginPath(); g.arc(cx, cy, s * 0.3, 0, TAU); g.fill()
        star(g, cx, cy, s * 0.2, '#ffffff')
      },
    }
  }
  if (cid === 'newzealand') {
    return {
      top: '#2fd0b4', bot: '#0b8a76', shadow: '#04382f',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#13a98c'
        g.fillRect(x, y, w, h)
        // 바람 줄무늬 + 양털 구름
        g.strokeStyle = '#ffffff'
        g.lineWidth = 3
        g.lineCap = 'round'
        for (const yy of [0.28, 0.72]) {
          g.beginPath()
          for (let i = 0; i <= w; i += 6) g.lineTo(x + i, y + h * yy + Math.sin(i * 0.1) * h * 0.1)
          g.stroke()
        }
        for (let i = 0; i < 12; i++) {
          const cx = x + (i + 0.5) * (w / 12)
          g.fillStyle = '#fbf6ee'
          for (const [dx, dy, rr] of [[-0.2, 0.05, 0.2], [0, -0.08, 0.26], [0.22, 0.05, 0.2]]) { g.beginPath(); g.arc(cx + dx * h * 1.2, y + h * (0.5 + dy), h * rr, 0, TAU); g.fill() }
        }
      }),
      orn: (g, cx, cy, s) => {
        // 바람개비 (날개 네 장, 소용돌이 아님)
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        g.lineJoin = 'round'
        const cols = ['#ffffff', '#ffd23f', '#ffffff', '#7fe0d0']
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU
          g.fillStyle = cols[i]
          g.beginPath()
          g.moveTo(cx, cy)
          g.lineTo(cx + Math.cos(a) * s * 0.62, cy + Math.sin(a) * s * 0.62)
          g.lineTo(cx + Math.cos(a + 0.9) * s * 0.5, cy + Math.sin(a + 0.9) * s * 0.5)
          g.closePath(); g.fill(); g.stroke()
        }
        g.fillStyle = '#14b8a6'
        g.beginPath(); g.arc(cx, cy, s * 0.1, 0, TAU); g.fill(); g.stroke()
      },
    }
  }
  if (cid === 'canada') {
    return {
      top: '#9fd8f2', bot: '#3f86b8', shadow: '#16405e',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#5fb0dc'
        g.fillRect(x, y, w, h)
        // 눈송이(여섯 갈래)와 소나무 번갈아
        for (let i = 0; i < 12; i++) {
          const cx = x + (i + 0.5) * (w / 12)
          const cy = y + h / 2
          if (i % 2 === 0) {
            g.strokeStyle = '#ffffff'
            g.lineWidth = 2.5
            g.lineCap = 'round'
            for (let k = 0; k < 3; k++) {
              const a = (k / 3) * Math.PI
              g.beginPath(); g.moveTo(cx - Math.cos(a) * h * 0.34, cy - Math.sin(a) * h * 0.34); g.lineTo(cx + Math.cos(a) * h * 0.34, cy + Math.sin(a) * h * 0.34); g.stroke()
            }
          } else {
            g.fillStyle = '#2f6a5a'
            g.beginPath(); g.moveTo(cx, y + h * 0.1); g.lineTo(cx + h * 0.3, y + h * 0.62); g.lineTo(cx - h * 0.3, y + h * 0.62); g.closePath(); g.fill()
            g.fillStyle = '#ffffff'
            g.beginPath(); g.moveTo(cx, y + h * 0.1); g.lineTo(cx + h * 0.13, y + h * 0.36); g.lineTo(cx - h * 0.13, y + h * 0.36); g.closePath(); g.fill()
            g.fillStyle = '#6b4a34'
            g.fillRect(cx - 2, y + h * 0.62, 4, h * 0.22)
          }
        }
      }),
      orn: (g, cx, cy, s) => {
        // 눈송이 (여섯 갈래, 단풍잎 아님)
        g.lineCap = 'round'
        for (const [col, lw] of [['#2B1E4A', 0.16], ['#ffffff', 0.08]]) {
          g.strokeStyle = col
          g.lineWidth = s * lw
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * Math.PI
            g.beginPath(); g.moveTo(cx - Math.cos(a) * s * 0.6, cy - Math.sin(a) * s * 0.6); g.lineTo(cx + Math.cos(a) * s * 0.6, cy + Math.sin(a) * s * 0.6); g.stroke()
          }
        }
        g.fillStyle = '#e5484d'
        g.beginPath(); g.arc(cx, cy, s * 0.12, 0, TAU); g.fill()
      },
    }
  }
  if (cid === 'australia') {
    return {
      top: '#38d2c8', bot: '#0e8f88', shadow: '#05403c',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#17b3aa'
        g.fillRect(x, y, w, h)
        // 파도 물결 + 조개
        g.strokeStyle = '#ffffff'
        g.lineWidth = 3
        for (const yy of [0.3, 0.7]) {
          g.beginPath()
          for (let i = 0; i <= w; i += 6) g.lineTo(x + i, y + h * yy + Math.sin(i * 0.16) * h * 0.1)
          g.stroke()
        }
        for (let i = 0; i < 20; i++) {
          const cx = x + (i + 0.5) * (w / 20)
          g.fillStyle = i % 2 ? '#ffb48a' : '#ffe6c8'
          g.beginPath(); g.arc(cx, y + h * 0.55, h * 0.26, Math.PI, 0); g.closePath(); g.fill()
        }
      }),
      orn: (g, cx, cy, s) => {
        // 가리비 조개
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        for (let i = 0; i < 7; i++) {
          g.fillStyle = i % 2 ? '#ff9a6a' : '#ffd0a8'
          g.beginPath(); g.moveTo(cx, cy + s * 0.3); g.arc(cx, cy + s * 0.3, s * 0.55, Math.PI + (i / 7) * Math.PI, Math.PI + ((i + 1) / 7) * Math.PI); g.closePath(); g.fill(); g.stroke()
        }
        g.fillStyle = '#e2784a'
        g.fillRect(cx - s * 0.2, cy + s * 0.3, s * 0.4, s * 0.12)
      },
    }
  }
  if (cid === 'space_moon') {
    return {
      top: '#9a95b0', bot: '#5a5470', shadow: '#2b2440',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#413a5e'
        g.fillRect(x, y, w, h)
        for (let i = 0; i < w / 18; i++) star(g, x + (i + 0.5) * 18, y + h * (i % 2 ? 0.3 : 0.7), 5, i % 3 ? '#e9e4ff' : '#ffe9a0')
      }),
      orn: (g, cx, cy, s) => {
        // 은빛 초승달 + 별
        g.fillStyle = '#e4e0f2'
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.06
        g.save()
        g.beginPath(); g.arc(cx, cy, s * 0.5, 0, TAU); g.arc(cx + s * 0.22, cy - s * 0.1, s * 0.42, 0, TAU, true); g.fill('evenodd'); g.stroke()
        g.restore()
        star(g, cx - s * 0.35, cy + s * 0.4, s * 0.22, '#ffe9a0')
      },
    }
  }
  if (cid === 'space_mars') {
    return {
      top: '#c1502e', bot: '#6e2a16', shadow: '#3a1a10',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#7a3018'
        g.fillRect(x, y, w, h)
        g.strokeStyle = 'rgba(255,196,150,0.6)'
        g.lineWidth = 3
        for (const yy of [0.32, 0.68]) {
          g.beginPath()
          for (let i = 0; i <= w; i += 6) g.lineTo(x + i, y + h * yy + Math.sin(i * 0.13) * h * 0.14)
          g.stroke()
        }
        for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#c1502e' : '#e8835a'; g.beginPath(); g.arc(x + (i + 0.5) * (w / 18), y + h / 2, h * 0.16, 0, TAU); g.fill() }
      }),
      orn: (g, cx, cy, s) => {
        // 작은 위성 안테나
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.06
        g.fillStyle = '#d98f6a'
        g.beginPath(); g.ellipse(cx, cy + s * 0.1, s * 0.5, s * 0.22, 0, 0, TAU); g.fill(); g.stroke()
        g.fillStyle = '#8a4428'
        g.beginPath(); g.moveTo(cx, cy - s * 0.5); g.lineTo(cx - s * 0.08, cy + s * 0.05); g.lineTo(cx + s * 0.08, cy + s * 0.05); g.closePath(); g.fill(); g.stroke()
        g.fillStyle = '#ffd25a'
        g.beginPath(); g.arc(cx, cy - s * 0.5, s * 0.08, 0, TAU); g.fill()
      },
    }
  }
  if (cid === 'space_saturn') {
    return {
      top: '#d9b35a', bot: '#8a6a2c', shadow: '#161432',
      band: bandWith((g, x, y, w, h) => {
        g.fillStyle = '#161432'
        g.fillRect(x, y, w, h)
        for (let i = 0; i < w / 60; i++) { // 고리 조각 줄(가로 타원 고리 반복)
          const cx = x + (i + 0.5) * 60
          g.strokeStyle = i % 2 ? '#ffe9a0' : '#d9b35a'
          g.lineWidth = 3
          g.beginPath(); g.ellipse(cx, y + h / 2, 22, h * 0.32, 0, 0, TAU); g.stroke()
        }
      }),
      orn: (g, cx, cy, s) => {
        // 금색 고리(토성 고리 왕관 느낌)
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.07
        g.fillStyle = '#9ad8ff'
        g.beginPath(); g.arc(cx, cy, s * 0.3, 0, TAU); g.fill(); g.stroke()
        g.strokeStyle = '#ffe9a0'
        g.lineWidth = s * 0.16
        g.beginPath(); g.ellipse(cx, cy, s * 0.62, s * 0.26, 0, 0, TAU); g.stroke()
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.04
        g.beginPath(); g.ellipse(cx, cy, s * 0.62, s * 0.26, 0, 0, TAU); g.stroke()
      },
    }
  }
  if (cid === 'space_jupiter') {
    return {
      top: '#c79a64', bot: '#6b4225', shadow: '#2a1c10',
      band: bandWith((g, x, y, w, h) => { // 가로 벨트·존 줄무늬 간판 띠
        for (let i = 0; i < 5; i++) {
          g.fillStyle = ['#d9b98a', '#8a5a34', '#6b4225', '#c79a64', '#a2703e'][i % 5]
          g.fillRect(x, y + (i * h) / 5, w, h / 5 + 1)
        }
        g.fillStyle = '#c1502e' // 대적점
        g.beginPath(); g.ellipse(x + w * 0.74, y + h * 0.5, 26, h * 0.3, 0, 0, TAU); g.fill()
      }),
      orn: (g, cx, cy, s) => {
        // 독수리(유피테르의 상징) 모티프 날개 장식
        g.fillStyle = '#e8c87a'
        g.strokeStyle = '#2B1E4A'
        g.lineWidth = s * 0.06
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + sx * s * 0.5, cy - s * 0.3, cx + sx * s * 0.6, cy + s * 0.1); g.quadraticCurveTo(cx + sx * s * 0.25, cy + s * 0.05, cx, cy + s * 0.15); g.closePath(); g.fill(); g.stroke() }
        g.fillStyle = '#c1502e'
        g.beginPath(); g.arc(cx, cy, s * 0.14, 0, TAU); g.fill()
      },
    }
  }
  return null
}

// 가로로 긴 띠 (1040x40, 정사각 무늬 26칸)
function bandTexture(cid) {
  return canvasTex(1040, 40, (g, w, h) => {
    const U = 40
    const n = w / U
    if (cid === 'korea') {
      // 단청: 붉은 바탕, 위아래 청색 줄, 가운데 황·녹 마름모
      g.fillStyle = '#b3261e'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#1f5fa8'
      g.fillRect(0, 0, w, 7)
      g.fillRect(0, h - 7, w, 7)
      g.fillStyle = '#f4efe0'
      g.fillRect(0, 7, w, 2)
      g.fillRect(0, h - 9, w, 2)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        g.fillStyle = i % 2 ? '#f4c430' : '#2e8b57'
        g.beginPath()
        g.moveTo(cx, 11); g.lineTo(cx + 14, 20); g.lineTo(cx, 29); g.lineTo(cx - 14, 20)
        g.closePath()
        g.fill()
        g.fillStyle = i % 2 ? '#1f5fa8' : '#f4c430'
        g.beginPath()
        g.arc(cx, 20, 5, 0, TAU)
        g.fill()
      }
    } else if (cid === 'boomhill') {
      // 붐힐마을: 남색 바탕에 아쿠아 물방울·별이 번갈아 흐르는 아케이드 띠
      g.fillStyle = '#0b1f5e'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#35e0ff'
      g.fillRect(0, 0, w, 4)
      g.fillRect(0, h - 4, w, 4)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        if (i % 3 === 0) {
          star(g, cx, 20, 9, '#ffe066')
        } else {
          g.fillStyle = i % 2 ? '#2f8bff' : '#ff6f8a'
          g.beginPath(); g.arc(cx, 21, 8, 0, TAU); g.fill()
          g.fillStyle = 'rgba(255,255,255,0.75)'
          g.beginPath(); g.arc(cx - 3, 18, 2.6, 0, TAU); g.fill()
        }
      }
    } else if (cid === 'japan') {
      seigaiha(g, w, h, 20, '#0f3a78', ['#2f6fc0', '#e9f2fb', '#0c2c5c'])
    } else if (cid === 'france') {
      const sw = 20
      for (let i = 0; i < w / sw; i++) {
        g.fillStyle = i % 2 ? '#fbf6ee' : '#d6322c'
        g.fillRect(i * sw, 0, sw, h)
      }
    } else if (cid === 'usa') {
      // 파란 별 칸 + 빨강/흰 줄 칸 번갈아
      for (let i = 0; i < n; i++) {
        const x = i * U
        if (i % 2 === 0) {
          g.fillStyle = '#1d3f8f'
          g.fillRect(x, 0, U, h)
          star(g, x + U / 2, h / 2, 13, '#ffffff')
        } else {
          for (let s = 0; s < 4; s++) {
            g.fillStyle = s % 2 ? '#f6f6f6' : '#c8202f'
            g.fillRect(x, s * (h / 4), U, h / 4 + 1)
          }
        }
      }
    } else if (cid === 'newzealand') {
      // 뉴질랜드: 청록 바탕, 흰 바람 물결 두 줄, 양털 구름
      g.fillStyle = '#13a98c'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#ffffff'
      g.lineWidth = 3
      for (const yy of [8, 32]) {
        g.beginPath()
        for (let x = 0; x <= w; x += 4) g.lineTo(x, yy + Math.sin((x / w) * TAU * 20) * 3)
        g.stroke()
      }
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        g.fillStyle = '#fbf6ee'
        for (const [dx, dy, rr] of [[-7, 2, 6], [0, -2, 8], [8, 2, 6]]) { g.beginPath(); g.arc(cx + dx, 20 + dy, rr, 0, TAU); g.fill() }
      }
    } else if (cid === 'canada') {
      // 캐나다: 하늘색 바탕, 눈송이와 소나무 번갈아
      g.fillStyle = '#5fb0dc'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        if (i % 2 === 0) {
          g.strokeStyle = '#ffffff'
          g.lineWidth = 3
          g.lineCap = 'round'
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * Math.PI
            g.beginPath(); g.moveTo(cx - Math.cos(a) * 13, 20 - Math.sin(a) * 13); g.lineTo(cx + Math.cos(a) * 13, 20 + Math.sin(a) * 13); g.stroke()
          }
        } else {
          g.fillStyle = '#2f6a5a'
          g.beginPath(); g.moveTo(cx, 4); g.lineTo(cx + 12, 28); g.lineTo(cx - 12, 28); g.closePath(); g.fill()
          g.fillStyle = '#ffffff'
          g.beginPath(); g.moveTo(cx, 4); g.lineTo(cx + 5, 15); g.lineTo(cx - 5, 15); g.closePath(); g.fill()
          g.fillStyle = '#6b4a34'
          g.fillRect(cx - 2, 28, 4, 8)
        }
      }
    } else if (cid === 'australia') {
      // 호주: 청록 바탕, 흰 파도 물결 두 줄, 조개
      g.fillStyle = '#17b3aa'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#ffffff'
      g.lineWidth = 3
      for (const yy of [8, 32]) {
        g.beginPath()
        for (let x = 0; x <= w; x += 4) g.lineTo(x, yy + Math.sin((x / w) * TAU * 26) * 3)
        g.stroke()
      }
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        g.fillStyle = i % 2 ? '#ffb48a' : '#ffe6c8'
        g.beginPath(); g.arc(cx, 26, 11, Math.PI, 0); g.closePath(); g.fill()
        g.strokeStyle = '#d4683a'
        g.lineWidth = 1.5
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx, 26); g.lineTo(cx + k * 4.5, 16); g.stroke() }
      }
    } else if (cid === 'space_moon') {
      // 달: 짙은 남보라 밤하늘 바탕, 은색 별무늬
      g.fillStyle = '#2b2440'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        star(g, cx, 14, 7, i % 2 ? '#e9e4ff' : '#9a95b0')
        star(g, cx + U / 2, 28, 4, '#ffe9a0')
      }
    } else if (cid === 'space_mars') {
      // 화성: 붉은 갈색 모래바람 바탕, 물결 줄+크레이터 점
      g.fillStyle = '#7a3018'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(255,196,150,0.55)'
      g.lineWidth = 3
      for (const yy of [12, 28]) {
        g.beginPath()
        for (let x = 0; x <= w; x += 6) g.lineTo(x, yy + Math.sin((x / w) * TAU * 16) * 4)
        g.stroke()
      }
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#c1502e' : '#e8835a'; g.beginPath(); g.arc(i * U + U / 2, 20, 6, 0, TAU); g.fill() }
    } else if (cid === 'space_saturn') {
      // 토성: 짙은 남색 바탕, 금빛 고리 조각 줄
      g.fillStyle = '#161432'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        g.strokeStyle = i % 2 ? '#ffe9a0' : '#d9b35a'
        g.lineWidth = 2.5
        g.beginPath(); g.ellipse(cx, h / 2, U * 0.42, h * 0.32, 0, 0, TAU); g.stroke()
      }
    } else if (cid === 'space_jupiter') {
      // 목성: 가로 벨트·존 줄무늬 + 대적점 점
      for (let i = 0; i < 5; i++) {
        g.fillStyle = ['#d9b98a', '#8a5a34', '#6b4225', '#c79a64', '#a2703e'][i % 5]
        g.fillRect(0, (i * h) / 5, w, h / 5 + 1)
      }
      for (let i = 0; i < n; i += 3) { g.fillStyle = '#c1502e'; g.beginPath(); g.ellipse(i * U + U / 2, h / 2, 9, h * 0.22, 0, 0, TAU); g.fill() }
    } else {
      // 브라질: 초록 바탕, 노란 마름모, 파란 점
      g.fillStyle = '#009c3b'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < n; i++) {
        const cx = i * U + U / 2
        g.fillStyle = '#ffdf00'
        g.beginPath()
        g.moveTo(cx, 3); g.lineTo(cx + 17, 20); g.lineTo(cx, 37); g.lineTo(cx - 17, 20)
        g.closePath()
        g.fill()
        g.fillStyle = i % 2 ? '#002776' : '#ff4fa3'
        g.beginPath()
        g.arc(cx, 20, 7, 0, TAU)
        g.fill()
      }
    }
  })
}

// 옆면 무늬 패널 (800x400)
function sideTexture(cid) {
  return canvasTex(800, 400, (g, w, h) => {
    if (cid === 'boomhill') {
      // 붐힐마을 아케이드 포스터: 밤하늘 네이비 + 곤돌라 관람차 + 물풍선 + 깃발 줄
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#102a72')
      sky.addColorStop(0.55, '#1b4bb0')
      sky.addColorStop(1, '#0a1a4a')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const r = rng(61)
      for (let i = 0; i < 46; i++) star(g, r() * w, r() * h * 0.7, 2 + r() * 3, 'rgba(255,255,255,0.8)')
      const wx = w * 0.66, wy = h * 0.58, wr = h * 0.33
      g.strokeStyle = '#bfe8ff'
      g.lineWidth = 4
      g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.stroke()
      g.beginPath(); g.arc(wx, wy, wr * 0.82, 0, TAU); g.stroke()
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); g.stroke()
        g.fillStyle = ['#ff6f8a', '#ffe066', '#39e0c0', '#2f8bff'][i % 4]
        g.beginPath(); g.arc(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 10, 0, TAU); g.fill()
        g.strokeStyle = '#2B1E4A'; g.lineWidth = 2; g.stroke()
        g.strokeStyle = '#bfe8ff'; g.lineWidth = 4
      }
      g.fillStyle = '#bfe8ff'
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx - wr * 0.6, h); g.lineTo(wx + wr * 0.6, h); g.closePath(); g.fill()
      for (const [bx, by, bc] of [[w * 0.16, h * 0.42, '#2f8bff'], [w * 0.34, h * 0.68, '#ff6f8a']]) {
        g.fillStyle = bc
        g.beginPath(); g.arc(bx, by, 30, 0, TAU); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.7)'
        g.beginPath(); g.arc(bx - 9, by - 10, 8, 0, TAU); g.fill()
      }
      g.fillStyle = '#2f8b4a'
      g.beginPath()
      g.moveTo(0, h * 0.88)
      for (let x = 0; x <= w; x += 40) g.lineTo(x, h * 0.88 - 8 * Math.sin(x * 0.02))
      g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill()
      const cols = ['#ff6f8a', '#ffe066', '#39e0c0', '#ffffff']
      for (let i = 0; i < 14; i++) {
        const t = i / 13
        const x = 20 + t * (w - 40)
        const y = 22 + Math.sin(t * Math.PI) * 22
        g.fillStyle = cols[i % 4]
        g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x, y + 16); g.closePath(); g.fill()
      }
    } else if (cid === 'korea') {
      // 꽃살문: 붉은 바탕에 금색 마름모 살 + 단청색 꽃
      g.fillStyle = '#7d1f1a'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#f0d58a'
      g.lineWidth = 5
      const S = 80
      for (let k = -h; k < w + h; k += S) {
        g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke()
        g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke()
      }
      const cols = ['#1f5fa8', '#2e8b57', '#f4c430']
      let c = 0
      for (let a = -12; a <= 24; a++) {
        for (let b = -12; b <= 24; b++) {
          const x = (S / 2) * (a + b)
          const y = (S / 2) * (b - a)
          if (x < 8 || x > w - 8 || y < 8 || y > h - 8) continue
          g.fillStyle = cols[c++ % 3]
          g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill()
          g.fillStyle = '#fbeee0'
          g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill()
        }
      }
      g.strokeStyle = '#e2b64a'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'japan') {
      seigaiha(g, w, h, 54, '#0f3a78', ['#2f6fc0', '#e9f2fb', '#0c2c5c'])
      g.strokeStyle = '#d8261d'
      g.lineWidth = 14
      g.strokeRect(7, 7, w - 14, h - 14)
    } else if (cid === 'france') {
      // 에펠탑 격자
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#9cc4ee')
      sky.addColorStop(1, '#f6e7cc')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const cx = w / 2
      const top = h * 0.06
      const base = h * 0.9
      const hw = (t) => 6 + Math.pow(t, 2.3) * h * 0.55
      const Y = (t) => top + (base - top) * t
      g.strokeStyle = '#3b3f4e'
      g.lineCap = 'round'
      const N = 16
      g.lineWidth = 3
      for (let k = 0; k < N; k++) {
        const t0 = k / N
        const t1 = (k + 1) / N
        g.beginPath(); g.moveTo(cx - hw(t0), Y(t0)); g.lineTo(cx + hw(t1), Y(t1)); g.stroke()
        g.beginPath(); g.moveTo(cx + hw(t0), Y(t0)); g.lineTo(cx - hw(t1), Y(t1)); g.stroke()
        g.beginPath(); g.moveTo(cx - hw(t0), Y(t0)); g.lineTo(cx + hw(t0), Y(t0)); g.stroke()
      }
      g.lineWidth = 6
      for (const t of [0, 0.36, 0.7, 1]) {
        g.beginPath(); g.moveTo(cx - hw(t) - 4, Y(t)); g.lineTo(cx + hw(t) + 4, Y(t)); g.stroke()
      }
      g.beginPath(); g.moveTo(cx - hw(1), Y(1)); g.lineTo(cx - hw(0), Y(0)); g.moveTo(cx + hw(1), Y(1)); g.lineTo(cx + hw(0), Y(0)); g.stroke()
      g.beginPath(); g.moveTo(cx, Y(0)); g.lineTo(cx, Y(0) - 22); g.stroke()
      g.lineWidth = 7
      g.beginPath(); g.arc(cx, Y(1), hw(1) * 0.55, Math.PI, TAU); g.stroke()
      g.fillStyle = '#1d3f8f'; g.fillRect(0, h - 16, w / 3, 16)
      g.fillStyle = '#fbf6ee'; g.fillRect(w / 3, h - 16, w / 3, 16)
      g.fillStyle = '#d6322c'; g.fillRect((w * 2) / 3, h - 16, w / 3, 16)
    } else if (cid === 'usa') {
      // 성조기
      const sh = h / 13
      for (let i = 0; i < 13; i++) {
        g.fillStyle = i % 2 ? '#f6f6f6' : '#c8202f'
        g.fillRect(0, i * sh, w, sh + 1)
      }
      const cw = w * 0.42
      g.fillStyle = '#1d3f8f'
      g.fillRect(0, 0, cw, sh * 7)
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) star(g, ((c + 0.5) * cw) / 6, ((r + 0.6) * sh * 7) / 5, 15, '#ffffff')
      }
    } else if (cid === 'newzealand') {
      // 뉴질랜드: 하늘→설산→초록 언덕과 나무 울타리 (바람 줄무늬 + 양)
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#8fd4f6')
      sky.addColorStop(0.45, '#dcf3f6')
      sky.addColorStop(0.46, '#76cdd0')
      sky.addColorStop(0.5, '#7ccc86')
      sky.addColorStop(1, '#4f9f60')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#8aa7c2'
      g.beginPath()
      g.moveTo(0, h * 0.45)
      for (const [fx, fh] of [[0.05, 0.14], [0.14, 0.3], [0.24, 0.18], [0.35, 0.36], [0.46, 0.2], [0.58, 0.32], [0.7, 0.16], [0.82, 0.28], [0.93, 0.15]]) { g.lineTo(w * (fx - 0.04), h * (0.45 - fh * 0.6)); g.lineTo(w * fx, h * (0.45 - fh)); g.lineTo(w * (fx + 0.04), h * (0.45 - fh * 0.6)) }
      g.lineTo(w, h * 0.45)
      g.fill()
      for (const [fx, fh] of [[0.14, 0.3], [0.35, 0.36], [0.58, 0.32], [0.82, 0.28]]) {
        g.fillStyle = '#ffffff'
        g.beginPath(); g.moveTo(w * fx, h * (0.45 - fh)); g.lineTo(w * (fx - 0.02), h * (0.45 - fh * 0.74)); g.lineTo(w * (fx + 0.001), h * (0.45 - fh * 0.78)); g.lineTo(w * (fx + 0.02), h * (0.45 - fh * 0.72)); g.closePath(); g.fill()
      }
      g.strokeStyle = '#8a6a48'
      g.lineWidth = 5
      g.beginPath(); g.moveTo(0, h * 0.72); g.quadraticCurveTo(w * 0.5, h * 0.6, w, h * 0.74); g.stroke()
      for (let i = 0; i <= 10; i++) { const t = i / 10; g.fillStyle = '#8a6a48'; g.fillRect(w * t - 3, h * (0.72 - 0.1 * Math.sin(t * Math.PI) * 0.8) - 4, 6, 24) }
      g.strokeStyle = '#ffffff'
      g.lineWidth = 6
      g.lineCap = 'round'
      for (const yy of [0.8, 0.9]) {
        g.beginPath()
        for (let x = 0; x <= w; x += 6) g.lineTo(x, h * yy + Math.sin((x / w) * TAU * 4 + yy * 9) * 7)
        g.stroke()
      }
      for (let i = 0; i < 7; i++) {
        const cx = w * (0.1 + i * 0.13)
        const cy = h * (0.84 + (i % 2) * 0.05)
        g.fillStyle = '#fbf7ec'
        g.beginPath(); g.ellipse(cx, cy, h * 0.07, h * 0.055, 0, 0, TAU); g.fill()
        g.fillStyle = '#dcbc9c'
        g.beginPath(); g.arc(cx + h * 0.07, cy - h * 0.01, h * 0.025, 0, TAU); g.fill()
      }
      g.strokeStyle = '#14b8a6'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'canada') {
      // 캐나다: 하늘→설산→침엽수 숲→얼어붙은 호수 (결 줄무늬)
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#6aa0d8')
      sky.addColorStop(0.4, '#cfe8f8')
      sky.addColorStop(0.5, '#eef8fd')
      sky.addColorStop(0.51, '#bfe3f6')
      sky.addColorStop(1, '#e4f5fd')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#8fa9c8'
      g.beginPath()
      g.moveTo(0, h * 0.5)
      for (const [fx, fh] of [[0.06, 0.2], [0.17, 0.34], [0.3, 0.24], [0.42, 0.38], [0.55, 0.26], [0.68, 0.36], [0.8, 0.22], [0.93, 0.3]]) { g.lineTo(w * (fx - 0.05), h * (0.5 - fh * 0.6)); g.lineTo(w * fx, h * (0.5 - fh)); g.lineTo(w * (fx + 0.05), h * (0.5 - fh * 0.6)) }
      g.lineTo(w, h * 0.5)
      g.fill()
      for (let i = 0; i < 18; i++) {
        const x = w * (0.02 + i * 0.056)
        const ht = h * (0.18 + ((i * 7) % 5) * 0.025)
        g.fillStyle = i % 3 ? '#2f6a5a' : '#3a7a66'
        g.beginPath(); g.moveTo(x, h * 0.52 - ht); g.lineTo(x + ht * 0.3, h * 0.52); g.lineTo(x - ht * 0.3, h * 0.52); g.closePath(); g.fill()
        g.fillStyle = '#f4fbff'
        g.beginPath(); g.moveTo(x, h * 0.52 - ht); g.lineTo(x + ht * 0.14, h * 0.52 - ht * 0.6); g.lineTo(x - ht * 0.14, h * 0.52 - ht * 0.6); g.closePath(); g.fill()
      }
      g.strokeStyle = 'rgba(255,255,255,0.85)'
      g.lineWidth = 5
      g.lineCap = 'round'
      for (const [x, y] of [[0.1, 0.72], [0.4, 0.84], [0.66, 0.74], [0.82, 0.9]]) { g.beginPath(); g.moveTo(w * x, h * y); g.lineTo(w * x + 90, h * y - 24); g.stroke() }
      g.strokeStyle = '#5fb0dc'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'australia') {
      // 호주: 하늘→바다→모래 해변 풍경 (파도 줄무늬 + 조개)
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#8fd4f6')
      sky.addColorStop(0.45, '#d8f2fb')
      sky.addColorStop(0.46, '#2fbfc6')
      sky.addColorStop(0.7, '#1fa6b0')
      sky.addColorStop(0.71, '#f2dfa4')
      sky.addColorStop(1, '#e6c880')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      g.fillStyle = 'rgba(255,255,255,0.9)'
      g.beginPath(); g.arc(w * 0.78, h * 0.2, h * 0.09, 0, TAU); g.fill()
      g.strokeStyle = '#ffffff'
      g.lineWidth = 6
      for (const yy of [0.52, 0.62, 0.72]) {
        g.beginPath()
        for (let x = 0; x <= w; x += 6) g.lineTo(x, h * yy + Math.sin((x / w) * TAU * 6 + yy * 9) * 7)
        g.stroke()
      }
      const cc = ['#ffb48a', '#ffe6c8', '#ff9a6a']
      for (let i = 0; i < 7; i++) {
        const cx = w * (0.1 + i * 0.13)
        const cy = h * (0.86 + (i % 2) * 0.05)
        g.fillStyle = cc[i % 3]
        g.beginPath(); g.arc(cx, cy, h * 0.07, Math.PI, 0); g.closePath(); g.fill()
        g.strokeStyle = '#d4683a'
        g.lineWidth = 2
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + k * h * 0.025, cy - h * 0.06); g.stroke() }
      }
      g.strokeStyle = '#f08a24'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'space_moon') {
      // 달: 어두운 밤하늘 + 멀리 지구 + 크레이터 지형
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#1a1530')
      sky.addColorStop(0.55, '#2b2440')
      sky.addColorStop(1, '#5a5470')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const r = rng(21)
      for (let i = 0; i < 60; i++) star(g, r() * w, r() * h * 0.6, 1.5 + r() * 2, 'rgba(255,255,255,0.85)')
      // 지구(파랑+초록 반점)
      g.save()
      g.beginPath(); g.arc(w * 0.78, h * 0.18, h * 0.085, 0, TAU); g.clip()
      g.fillStyle = '#2f6fc0'; g.fillRect(0, 0, w, h)
      g.fillStyle = '#3fa05a'
      for (const [dx, dy, rr] of [[-0.02, 0, 0.05], [0.025, 0.02, 0.035], [-0.01, -0.03, 0.03]]) { g.beginPath(); g.arc(w * (0.78 + dx), h * (0.18 + dy), h * rr, 0, TAU); g.fill() }
      g.restore()
      g.strokeStyle = 'rgba(255,255,255,0.5)'
      g.lineWidth = 2
      g.beginPath(); g.arc(w * 0.78, h * 0.18, h * 0.085, 0, TAU); g.stroke()
      // 달 표면 크레이터 언덕
      g.fillStyle = '#bcb6d2'
      g.beginPath()
      g.moveTo(0, h * 0.78)
      for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.78 - 18 * Math.abs(Math.sin(x * 0.012)))
      g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill()
      for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(90,84,112,0.6)'; g.beginPath(); g.arc(w * (0.08 + i * 0.09), h * (0.84 + (i % 3) * 0.04), 10 + (i % 3) * 6, 0, TAU); g.fill() }
      g.strokeStyle = '#9a95b0'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'space_mars') {
      // 화성: 붉은 하늘 + 모래바람 소용돌이 + 붉은 사막 지형
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#d98f6a')
      sky.addColorStop(0.5, '#c1502e')
      sky.addColorStop(1, '#6e2a16')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(255,214,180,0.35)'
      g.lineWidth = 5
      for (let k = 0; k < 4; k++) {
        g.beginPath()
        for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.18 + k * 0.1) + Math.sin(x * 0.01 + k) * 18)
        g.stroke()
      }
      g.fillStyle = '#8a3018'
      g.beginPath()
      g.moveTo(0, h * 0.72)
      for (const [fx, fh] of [[0.08, 0.1], [0.2, 0.22], [0.35, 0.14], [0.5, 0.26], [0.68, 0.12], [0.85, 0.2]]) g.lineTo(w * fx, h * (0.72 - fh))
      g.lineTo(w, h * 0.72); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill()
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,20,8,0.5)'; g.beginPath(); g.arc(w * (0.1 + i * 0.16), h * (0.86 + (i % 2) * 0.05), h * 0.025, 0, TAU); g.fill() }
      g.strokeStyle = '#c1502e'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'space_saturn') {
      // 토성: 짙은 우주 배경 + 거대한 토성(고리 포함) + 별
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#0e0c22')
      sky.addColorStop(1, '#2a2650')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const r = rng(31)
      for (let i = 0; i < 70; i++) star(g, r() * w, r() * h, 1.2 + r() * 2.2, 'rgba(255,255,255,0.8)')
      const px = w * 0.56, py = h * 0.42
      g.save()
      g.translate(px, py); g.rotate(-0.35)
      g.fillStyle = '#d9b35a'
      g.strokeStyle = '#8a6a2c'
      g.lineWidth = 3
      g.beginPath(); g.ellipse(0, 0, h * 0.34, h * 0.09, 0, 0, TAU); g.fill(); g.stroke()
      g.restore()
      g.fillStyle = '#e8c87a'
      g.beginPath(); g.arc(px, py, h * 0.18, 0, TAU); g.fill()
      g.fillStyle = 'rgba(180,140,60,0.4)'
      g.beginPath(); g.arc(px - h * 0.05, py + h * 0.04, h * 0.1, 0, TAU); g.fill()
      g.save()
      g.translate(px, py); g.rotate(-0.35)
      g.strokeStyle = '#ffe9a0'
      g.lineWidth = 2.5
      g.beginPath(); g.ellipse(0, 0, h * 0.26, h * 0.065, 0, 0, TAU); g.stroke()
      g.restore()
      g.strokeStyle = '#d9b35a'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else if (cid === 'space_jupiter') {
      // 목성: 짙은 우주 배경 + 거대한 목성(가로 줄무늬+대적점) + 별
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#1a1208')
      sky.addColorStop(1, '#3a2614')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const r = rng(41)
      for (let i = 0; i < 60; i++) star(g, r() * w, r() * h, 1.2 + r() * 2, 'rgba(255,255,255,0.75)')
      const px = w * 0.56, py = h * 0.44, pr = h * 0.3
      g.save()
      g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip()
      const bandCols = ['#e8c87a', '#c79a64', '#8a5a34', '#6b4225', '#d9b98a', '#a2703e']
      for (let i = 0; i < bandCols.length; i++) {
        g.fillStyle = bandCols[i % bandCols.length]
        g.fillRect(px - pr, py - pr + (i * pr * 2) / bandCols.length, pr * 2, (pr * 2) / bandCols.length + 1)
      }
      g.fillStyle = '#c1502e'
      g.beginPath(); g.ellipse(px + pr * 0.25, py + pr * 0.1, pr * 0.22, pr * 0.13, 0, 0, TAU); g.fill()
      g.restore()
      g.strokeStyle = 'rgba(0,0,0,0.3)'
      g.lineWidth = 2
      g.beginPath(); g.arc(px, py, pr, 0, TAU); g.stroke()
      g.strokeStyle = '#c79a64'
      g.lineWidth = 16
      g.strokeRect(8, 8, w - 16, h - 16)
    } else {
      // 브라질: 깃발 마름모 + 색종이
      g.fillStyle = '#009c3b'
      g.fillRect(0, 0, w, h)
      const r = rng(7)
      const cc = ['#ffdf00', '#ff4fa3', '#ffffff', '#35c0ff']
      for (let i = 0; i < 70; i++) {
        g.fillStyle = cc[i % 4]
        g.fillRect(r() * w, r() * h, 8, 4)
      }
      g.fillStyle = '#ffdf00'
      g.beginPath()
      g.moveTo(w / 2, h * 0.07); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.93); g.lineTo(w * 0.08, h / 2)
      g.closePath()
      g.fill()
      g.fillStyle = '#002776'
      g.beginPath(); g.arc(w / 2, h / 2, h * 0.28, 0, TAU); g.fill()
      g.save()
      g.beginPath(); g.arc(w / 2, h / 2, h * 0.28, 0, TAU); g.clip()
      g.strokeStyle = '#ffffff'
      g.lineWidth = 10
      g.beginPath(); g.arc(w / 2, h * 0.88, h * 0.55, Math.PI * 1.1, Math.PI * 1.9); g.stroke()
      g.restore()
    }
  })
}

function stripeTexture() {
  return canvasTex(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#fbf6ee' : '#d6322c'
      g.fillRect((i * w) / 8, 0, w / 8 + 1, h)
    }
  })
}

// ---------- 지오메트리 도우미 ----------
// 양 끝이 위로 휜 보 (XY 단면을 z 로 압출). 가운데 아래 면이 y=0
function curvedBeam(halfW, thick, lift, pow, depth, n = 18) {
  const top = []
  const bot = []
  for (let i = 0; i <= n; i++) {
    const x = -halfW + (2 * halfW * i) / n
    const y = lift * Math.pow(Math.abs(x) / halfW, pow)
    bot.push([x, y])
    top.push([x, y + thick])
  }
  const s = new THREE.Shape()
  s.moveTo(bot[0][0], bot[0][1])
  for (let i = 1; i <= n; i++) s.lineTo(bot[i][0], bot[i][1])
  for (let i = n; i >= 0; i--) s.lineTo(top[i][0], top[i][1])
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
  g.translate(0, 0, -depth / 2)
  return g
}
function tubeGeo(pts, r, seg = 24) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), seg, r, 6, false)
}

function makeBatch() {
  const parts = new Map()
  function add(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    g.clearGroups()
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)))
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(g)
    geo.dispose()
  }
  function build(group) {
    for (const [mat, list] of parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat)
      mesh.castShadow = false
      mesh.receiveShadow = false
      group.add(mesh)
      for (const g of list) g.dispose()
    }
  }
  return { add, build }
}

// 나라별 전구 모양
function bulbGeometry(cid) {
  if (cid === 'boomhill') return new THREE.SphereGeometry(0.055, 10, 8).scale(0.9, 1.15, 0.9) // 물방울 전구
  if (cid === 'korea') return new THREE.SphereGeometry(0.048, 10, 6).scale(0.9, 1.55, 0.9) // 등불
  if (cid === 'japan') return new THREE.SphereGeometry(0.062, 10, 8).scale(1.15, 1, 1.15) // 둥근 초롱
  if (cid === 'brazil') return new THREE.OctahedronGeometry(0.075, 0) // 반짝이
  if (cid === 'australia') return new THREE.SphereGeometry(0.055, 8, 6).scale(1.25, 0.8, 1) // 조개 모양 둥근 전구
  if (cid === 'canada') return new THREE.OctahedronGeometry(0.07, 0).scale(1, 1.25, 1) // 얼음 결정 전구
  if (cid === 'newzealand') return new THREE.SphereGeometry(0.06, 10, 8).scale(1.1, 1, 1.1) // 둥근 양털 구름 전구
  if (cid === 'space_moon') return new THREE.SphereGeometry(0.05, 10, 8) // 둥근 별빛 전구
  if (cid === 'space_mars') return new THREE.OctahedronGeometry(0.065, 0) // 모래알갱이 결정 전구
  if (cid === 'space_saturn') return new THREE.TorusGeometry(0.045, 0.018, 6, 10) // 작은 고리 모양 전구
  if (cid === 'space_jupiter') return new THREE.SphereGeometry(0.055, 10, 8).scale(1, 0.72, 1) // 가로로 눌린 가스 행성 전구
  return new THREE.SphereGeometry(0.048, 10, 6)
}

// 반환: { group, bulbGeo, dispose }
export function buildCountryDecor(cid, { LAYOUT, low = false } = {}) {
  const { CAB, CAB_Y, FRAME_Y, SIGN_H, SIGN_D } = LAYOUT
  const CEILING_Y = FRAME_Y - 0.38
  const signZ = CAB - 0.2
  const topY = FRAME_Y + SIGN_H
  const group = new THREE.Group()
  group.name = 'cabinetDecor'
  const owned = { mats: [], texs: [] }
  const std = (color, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o })
    owned.mats.push(m)
    return m
  }
  const chrome = () => std(0xc4c9d3, { metalness: 0.4, roughness: 0.5, envMapIntensity: 0.6 })
  const neon = (hex, k = 1.6) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false })
    owned.mats.push(m)
    return m
  }
  const b = makeBatch()

  // ---------- 몸체 색 띠 + 옆면 패널 ----------
  {
    const bandTex = bandTexture(cid)
    const sideTex = sideTexture(cid)
    owned.texs.push(bandTex, sideTex)
    const bandMat = new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.5 })
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.5 })
    owned.mats.push(bandMat, sideMat)
    const len = CAB * 2 - 0.7
    const bandsB = makeBatch()
    for (const [y, h, off] of [[-3.05, 0.22, 0.012], [-0.2, 0.18, 0.052]]) {
      bandsB.add(new THREE.PlaneGeometry(len, h), bandMat, { y, z: CAB + off })
      bandsB.add(new THREE.PlaneGeometry(len, h).rotateY(Math.PI / 2), bandMat, { x: CAB + off, y })
      bandsB.add(new THREE.PlaneGeometry(len, h).rotateY(-Math.PI / 2), bandMat, { x: -CAB - off, y })
    }
    bandsB.build(group)
    const sideB = makeBatch()
    const sy = -1.7
    sideB.add(new THREE.PlaneGeometry(4.6, 2.3).rotateY(Math.PI / 2), sideMat, { x: CAB + 0.012, y: sy })
    sideB.add(new THREE.PlaneGeometry(4.6, 2.3).rotateY(-Math.PI / 2), sideMat, { x: -CAB - 0.012, y: sy })
    sideB.build(group)
  }

  // 위 테두리 앞면 줄무늬 (3줄)
  const frameStripes = (cols) => {
    for (let i = 0; i < 3; i++) {
      b.add(new THREE.BoxGeometry(CAB * 2 - 0.5, 0.1, 0.03), std(cols[i]), { y: CEILING_Y + 0.07 + i * 0.12, z: CAB + 0.012 })
    }
  }

  if (cid === 'boomhill') {
    // 붐힐마을 아케이드 (2026-12): 네온 아쿠아 테두리 + 물방울 전구 줄 + 기둥 물방울 램프. 옛 한판더/한옥 장식은 모두 벗긴다
    frameStripes(['#35e0ff', '#ffe066', '#35e0ff'])
    const aqua = neon('#35e0ff', 1.5)
    const gold = std('#ffd23f', { roughness: 0.35, metalness: 0.25 })
    const navyM = std('#0b1f5e', { roughness: 0.45 })
    // 간판 위 유리 캐노피 + 위 물방울 구슬 줄 + 네온 띠
    b.add(new THREE.BoxGeometry(CAB * 2 - 0.1, 0.05, 0.36), std('#8fe8ff', { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.82 }), { y: topY - 0.02, z: signZ + 0.12 })
    for (let i = 0; i < 13; i++) {
      const x = -3.0 + i * 0.5
      b.add(new THREE.SphereGeometry(0.055, 10, 8), i % 2 ? aqua : gold, { x, y: topY + 0.06 + 0.12 * Math.sin((i / 12) * Math.PI), z: signZ + 0.18 })
    }
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 6.4, 8), aqua, { y: topY + 0.16, z: signZ + 0.18, rz: Math.PI / 2 })
    // 간판 좌우 물풍선 등 (높이를 기준 안(+0.3)으로 눕혀 카메라 밖으로 나가지 않게)
    for (const sx of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.17, 14, 10), std('#2f8bff', { roughness: 0.1, metalness: 0.05, emissive: 0x1b4bb0, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 }), { x: sx * 3.05, y: topY + 0.19, z: signZ + 0.04, sy: 1.12 })
      b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8), gold, { x: sx * 3.05, y: topY + 0.36, z: signZ + 0.04 })
    }
    // 앞 모서리 기둥: 남색 슬리브 + 아쿠아 물방울 링
    for (const sx of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.1, 0.1, 2.35, 10), navyM, { x: sx * (CAB + 0.055), y: -2.1, z: CAB + 0.055 })
      for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(0.105, 0.022, 6, 14), aqua, { x: sx * (CAB + 0.055), y: -3.0 + k * 0.8, z: CAB + 0.055, rx: Math.PI / 2 })
      b.add(new THREE.SphereGeometry(0.06, 10, 8), gold, { x: sx * (CAB + 0.055), y: -2.92, z: CAB + 0.15 })
    }
    // 몸통 앞 하단 띠 위 물방울 눈금 (아케이드 기계 느낌)
    for (let i = 0; i < 15; i++) b.add(new THREE.SphereGeometry(0.045, 8, 6), i % 3 ? aqua : gold, { x: -3.0 + i * 0.43, y: -0.24, z: CAB + 0.07 })
  } else if (cid === 'korea') {
    frameStripes(['#f4c430', '#1f5fa8', '#f4c430'])
    // 장식은 카메라 맞춤 기준(폭 ±3.35, 높이 TOP_Y)을 크게 넘지 않게: 폭 ±3.5, 간판 위 +0.3 이하
    const tile = std('#3d4450', { roughness: 0.6 })
    const ridge = std('#2a2f38', { roughness: 0.6 })
    const roofZ = signZ + 0.15
    b.add(curvedBeam(3.5, 0.1, 0.16, 3.0, 0.7), tile, { y: topY, z: roofZ })
    b.add(new THREE.BoxGeometry(5.4, 0.07, 0.14), ridge, { y: topY + 0.15, z: roofZ })
    b.add(new THREE.BoxGeometry(6.5, 0.07, 0.5), std('#b3261e', { roughness: 0.5 }), { y: topY - 0.01, z: roofZ + 0.02 }) // 붉은 서까래
    b.add(new THREE.BoxGeometry(6.5, 0.03, 0.54), std('#1f5fa8', { roughness: 0.5 }), { y: topY - 0.05, z: roofZ + 0.02 }) // 청색 단청 줄
    // 처마 끝 수막새 (둥근 기와 끝)
    const cap = std('#efe3c8')
    const stp = low ? 0.68 : 0.34
    for (let x = -3.3; x <= 3.31; x += stp) {
      const y = topY + 0.16 * Math.pow(Math.abs(x) / 3.5, 3.0) + 0.05
      b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), cap, { x, y, z: roofZ + 0.36, rx: Math.PI / 2 })
    }
  } else if (cid === 'japan') {
    frameStripes(['#f6f1e6', '#26222c', '#f6f1e6'])
    const red = std('#d8261d', { roughness: 0.4 })
    const blk = std('#1c1a1f', { roughness: 0.5 })
    for (const sx of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.085, 0.085, topY + 0.14 - FRAME_Y + 0.1, 12), red, { x: sx * 3.34, y: (topY + 0.14 + FRAME_Y - 0.1) / 2, z: signZ })
      b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), blk, { x: sx * 3.34, y: FRAME_Y - 0.08, z: signZ })
    }
    b.add(new THREE.BoxGeometry(7.0, 0.07, 0.2), red, { y: topY + 0.06, z: signZ })
    b.add(curvedBeam(3.55, 0.08, 0.14, 2.6, 0.32), blk, { y: topY + 0.07, z: signZ }) // 가사기(윗보): 폭·높이를 기준 안에
    // 벚꽃 가지 장식 (간판 위 양쪽 모서리)
    const pinkM = std('#ffb3cc', { roughness: 0.7 })
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.1 - i * 0.015, 8, 6), pinkM, { x: sx * (3.0 - i * 0.2), y: topY + 0.1 + (i % 2) * 0.05, z: signZ + 0.1 })
  } else if (cid === 'france') {
    frameStripes(['#c9a24a', '#f6f1e6', '#c9a24a'])
    const iron = std('#243c36', { metalness: 0.5, roughness: 0.4 })
    const gold = std('#c9a24a', { metalness: 0.8, roughness: 0.3 })
    // 아르누보 휘어진 철제 장식 (왼쪽 절반을 뒤집어 대칭)
    // (높이는 간판 위 +0.3 이하로 눌러 카메라 맞춤 기준을 넘지 않게 한다)
    const arch = [[-2.4, 0.02], [-1.9, 0.13], [-1.1, 0.2], [0, 0.22]]
    const mirror = (p) => p.slice(0, -1).reverse().map(([x, y]) => [-x, y])
    const full = (p) => [...p, ...mirror(p)]
    b.add(tubeGeo(full(arch), 0.032, low ? 16 : 36), iron, { y: topY, z: signZ })
    b.add(new THREE.SphereGeometry(0.06, 10, 8), gold, { y: topY + 0.23, z: signZ })
    if (!low) {
      const curl = [[-3.2, 0.0], [-3.15, 0.15], [-2.85, 0.2], [-2.62, 0.12], [-2.75, 0.05], [-2.95, 0.09]]
      for (const sx of [1, -1]) {
        b.add(tubeGeo(curl.map(([x, y]) => [sx * x, y]), 0.028, 24), iron, { y: topY, z: signZ })
        b.add(new THREE.SphereGeometry(0.045, 8, 6), gold, { x: sx * -2.95, y: topY + 0.09, z: signZ })
      }
      // 금빛 백합(플뢰르 드 리스) 꽃봉오리 세 개
      for (const x of [-1.2, 0, 1.2]) b.add(new THREE.OctahedronGeometry(0.06, 0), gold, { x, y: topY + 0.1 + (x === 0 ? 0.14 : 0.08), z: signZ + 0.04 })
    }
    // 줄무늬 어닝 (프레임 앞쪽 위, 유리 바깥)
    const tex = stripeTexture()
    owned.texs.push(tex)
    const awn = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })
    owned.mats.push(awn)
    b.add(new THREE.PlaneGeometry(CAB * 2 - 0.3, 0.47), awn, { y: FRAME_Y - 0.16, z: CAB + 0.19, rx: 2.2 })
    b.add(new THREE.CylinderGeometry(0.03, 0.03, CAB * 2 - 0.3, 8), gold, { y: FRAME_Y - 0.31, z: CAB + 0.37, rz: Math.PI / 2 })
  } else if (cid === 'usa') {
    frameStripes(['#f4f4f4', '#1d3f8f', '#f4f4f4'])
    const ch = chrome()
    const pink = neon('#ff3b7a')
    const cyan = neon('#35e0ff')
    // 주크박스 아치 (크롬 + 안쪽 네온)
    const ell = (a, bb, n) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(Math.PI - (Math.PI * i) / n) * a, Math.sin((Math.PI * i) / n) * bb])
    const n = low ? 12 : 22
    b.add(tubeGeo(ell(2.3, 0.22, n), 0.055, n * 2), ch, { y: topY, z: signZ }) // 높이 +0.28 로 제한
    b.add(tubeGeo(ell(2.12, 0.15, n), 0.026, n * 2), pink, { y: topY, z: signZ + 0.04 })
    for (const sx of [-1, 1]) b.add(new THREE.SphereGeometry(0.1, 10, 8), ch, { x: sx * 2.3, y: topY, z: signZ })
    // 간판 위·아래 네온 줄
    b.add(new THREE.CylinderGeometry(0.028, 0.028, 6.0, 8), cyan, { y: topY + 0.04, z: signZ + 0.1, rz: Math.PI / 2 })
    b.add(new THREE.CylinderGeometry(0.028, 0.028, 6.0, 8), pink, { y: FRAME_Y - 0.03, z: CAB + 0.04, rz: Math.PI / 2 })
    // 몸체 앞 모서리 크롬 세로 띠 + 네온
    for (const sx of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.07, 2.8, 0.07), ch, { x: sx * (CAB + 0.03), y: -1.7, z: CAB + 0.03 })
      b.add(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), cyan, { x: sx * (CAB + 0.08), y: -1.7, z: CAB + 0.08 })
    }
  } else if (cid === 'newzealand') {
    // 뉴질랜드 초록 언덕: 장식은 카메라 맞춤 기준(폭 ±3.35, 간판 위 +0.3 이하) 안에 둔다
    frameStripes(['#e8fff4', '#14b8a6', '#2c5f8a'])
    const wool = std('#fbf6ee', { roughness: 0.8 })
    const green = std('#13a98c', { roughness: 0.4 })
    const white = std('#f4fbff', { roughness: 0.4 })
    // 간판 위 양털 구름 (뭉글뭉글한 흰 공 덩어리 두 무더기)
    const puffs = [[0, 0, 0.17], [0.22, 0.05, 0.14], [-0.22, 0.04, 0.14], [0.1, 0.12, 0.12], [-0.1, 0.12, 0.12]]
    for (const sx of [-1, 1]) for (const [dx, dy, r] of puffs) b.add(new THREE.SphereGeometry(r, 10, 8), wool, { x: sx * 2.65 + dx, y: topY + 0.1 + dy, z: signZ, sz: 0.8 })
    // 바람 줄무늬 관 (완만한 사인 곡선 두 가닥) + 바람에 날리는 작은 알갱이
    const gust = (ph, amp) => Array.from({ length: 21 }, (_, i) => [-1.9 + (i * 3.8) / 20, 0.1 + Math.sin(i * 0.5 + ph) * amp])
    b.add(tubeGeo(gust(0, 0.07), 0.028, low ? 16 : 36), green, { y: topY, z: signZ })
    b.add(tubeGeo(gust(2.2, 0.06), 0.02, low ? 16 : 36), white, { y: topY + 0.1, z: signZ })
    if (!low) for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(0.04, 8, 6), white, { x: -1.5 + i * 0.6, y: topY + 0.22 + (i % 2) * 0.03, z: signZ })
    // 앞 위 테두리 햇빛 가리개 (초록/흰 줄무늬 어닝)
    const tex = canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#fbf6ee' : '#13a98c'
        g.fillRect((i * w) / 8, 0, w / 8 + 1, h)
      }
    })
    owned.texs.push(tex)
    const awn = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })
    owned.mats.push(awn)
    b.add(new THREE.PlaneGeometry(CAB * 2 - 0.3, 0.4), awn, { y: FRAME_Y - 0.14, z: CAB + 0.17, rx: 2.2 })
  } else if (cid === 'canada') {
    // 캐나다 눈 덮인 숲: 장식은 카메라 맞춤 기준(폭 ±3.35, 간판 위 +0.3 이하) 안에 둔다
    frameStripes(['#ffffff', '#9fd8f2', '#e5484d'])
    const pineG = std('#2f6a5a', { roughness: 0.7 })
    const snow = std('#f4fbff', { roughness: 0.6 })
    const trunk = std('#6b4a34', { roughness: 0.8 })
    const ice = std('#bfe8fb', { roughness: 0.15, metalness: 0.1 })
    // 간판 위 눈 덮인 소나무 (원뿔 세 단 + 눈 모자), 양쪽 두 그루씩
    for (const sx of [-1, 1]) {
      for (const [dx, hh] of [[2.55, 0.62], [3.0, 0.46]]) {
        const x = sx * dx
        const k0 = hh / 0.5
        b.add(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 6), trunk, { x, y: topY + 0.05, z: signZ })
        for (let i = 0; i < 3; i++) {
          const k = 1 - i * 0.28
          b.add(new THREE.ConeGeometry(0.2 * k * k0, 0.2 * k0, 8), pineG, { x, y: topY + 0.1 + i * 0.15 * k0, z: signZ })
          b.add(new THREE.ConeGeometry(0.13 * k * k0, 0.09 * k0, 8), snow, { x, y: topY + 0.16 + i * 0.15 * k0, z: signZ })
        }
      }
    }
    // 간판 위 눈 더미와 고드름 줄 (납작한 눈 덩어리 + 아래로 뾰족한 얼음)
    b.add(new THREE.SphereGeometry(0.5, 12, 8), snow, { x: 0, y: topY + 0.02, z: signZ, sx: 3.4, sy: 0.14, sz: 0.3 })
    if (!low) for (let i = 0; i < 9; i++) b.add(new THREE.ConeGeometry(0.035, 0.16 - (i % 3) * 0.04, 6), ice, { x: -1.6 + i * 0.4, y: topY - 0.04, z: signZ + 0.04, rx: Math.PI })
    // 앞 위 테두리 햇빛 가리개 (하늘색/흰 줄무늬 어닝)
    const tex = canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#fbfdff' : '#5fb0dc'
        g.fillRect((i * w) / 8, 0, w / 8 + 1, h)
      }
    })
    owned.texs.push(tex)
    const awn = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })
    owned.mats.push(awn)
    b.add(new THREE.PlaneGeometry(CAB * 2 - 0.3, 0.4), awn, { y: FRAME_Y - 0.14, z: CAB + 0.17, rx: 2.2 })
  } else if (cid === 'australia') {
    // 호주 해변: 장식은 카메라 맞춤 기준(폭 ±3.35, 간판 위 +0.3 이하) 안에 둔다
    frameStripes(['#fff0c0', '#1fb5ac', '#f08a24'])
    const boards = [std('#ff7a6a'), std('#ffd23f'), std('#ffffff'), std('#35c0c8')]
    const foam = std('#f4fbff', { roughness: 0.4 })
    const teal = std('#17b3aa', { roughness: 0.4 })
    // 간판 위에 눕혀 놓은 서핑보드 (납작한 타원체)
    for (let i = 0; i < 4; i++) {
      const sx = i < 2 ? -1 : 1
      const off = i % 2 ? 2.35 : 2.9
      b.add(new THREE.SphereGeometry(0.5, 12, 8), boards[i], { x: sx * off, y: topY + 0.05, z: signZ, rz: sx * 0.07, sx: 1.05, sy: 0.12, sz: 0.4 })
    }
    // 파도 물결 관 (낮은 사인 곡선) + 거품 알갱이
    const wave = Array.from({ length: 21 }, (_, i) => [-1.9 + (i * 3.8) / 20, 0.09 + Math.sin(i * 0.9) * 0.07])
    b.add(tubeGeo(wave, 0.03, low ? 16 : 36), teal, { y: topY, z: signZ })
    if (!low) for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(0.045, 8, 6), foam, { x: -1.5 + i * 0.6, y: topY + 0.2 + (i % 2) * 0.03, z: signZ })
    // 앞 위 테두리 햇빛 가리개 (청록/흰 줄무늬 어닝)
    const tex = canvasTex(256, 64, (g, w, h) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#fbf6ee' : '#17b3aa'
        g.fillRect((i * w) / 8, 0, w / 8 + 1, h)
      }
    })
    owned.texs.push(tex)
    const awn = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide })
    owned.mats.push(awn)
    b.add(new THREE.PlaneGeometry(CAB * 2 - 0.3, 0.4), awn, { y: FRAME_Y - 0.14, z: CAB + 0.17, rx: 2.2 })
  } else if (cid === 'space_moon') {
    // 달: 간판 위 초승달 + 별 장식, 은빛 라인
    frameStripes(['#e4e0f2', '#5a5470', '#ffe9a0'])
    const silver = std('#e4e0f2', { metalness: 0.5, roughness: 0.3 })
    const gold = std('#ffe9a0', { metalness: 0.3, roughness: 0.3, emissive: 0x443a10, emissiveIntensity: 0.4 })
    // 초승달(구 두 개를 겹쳐 빼는 대신 반달 실루엣을 작은 구 + 가림 구로 표현)
    b.add(new THREE.SphereGeometry(0.22, 16, 12), silver, { x: 0, y: topY + 0.14, z: signZ })
    b.add(new THREE.SphereGeometry(0.19, 16, 12), std(THEME.space_moon.back, { roughness: 0.4 }), { x: 0.1, y: topY + 0.17, z: signZ + 0.08 }) // 가림 구(뒷판 색으로 어둡게 파먹음)
    // 별 장식(사면체 조각) 여러 개
    for (const [x, y, s] of [[-1.5, 0.05, 0.09], [1.6, 0.12, 0.07], [-2.6, -0.02, 0.06], [2.5, 0.0, 0.08]]) b.add(new THREE.OctahedronGeometry(s, 0), gold, { x, y: topY + y + 0.1, z: signZ + 0.05 })
    if (!low) for (let i = 0; i < 8; i++) b.add(new THREE.SphereGeometry(0.025, 6, 6), silver, { x: -3.1 + i * 0.9, y: topY + 0.24 + (i % 2) * 0.04, z: signZ })
  } else if (cid === 'space_mars') {
    // 화성: 작은 위성 안테나 2개(화성 위성 포보스·데이모스 모티프) + 모래바람 소용돌이
    frameStripes(['#e8835a', '#6e2a16', '#ffd25a'])
    const dish = std('#d98f6a', { roughness: 0.5 })
    const pole = std('#8a4428', { roughness: 0.6 })
    const dust = std('#e8835a', { roughness: 0.7 })
    for (const [x, s] of [[-1.5, 1], [1.7, 0.78]]) {
      b.add(new THREE.CylinderGeometry(0.02, 0.025, 0.14 * s, 8), pole, { x, y: topY + 0.07 * s, z: signZ })
      b.add(new THREE.SphereGeometry(0.16 * s, 12, 8).scale(1, 0.4, 1), dish, { x, y: topY + 0.14 * s + 0.02, z: signZ, rx: -0.3 })
    }
    // 소용돌이치는 모래바람(토러스 조각들)
    if (!low) for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.22 - i * 0.05, 0.015, 6, 16, Math.PI * 1.4), dust, { x: 0.2, y: topY + 0.05 + i * 0.06, z: signZ + 0.1, rz: i * 0.6 })
  } else if (cid === 'space_saturn') {
    // 토성: 간판 위 토성 본체(고리 포함) 장식
    frameStripes(['#ffe9a0', '#161432', '#d9b35a'])
    const planet = std('#e8c87a', { roughness: 0.45 })
    const ring = std('#ffe9a0', { metalness: 0.3, roughness: 0.3, emissive: 0x443a10, emissiveIntensity: 0.3 })
    b.add(new THREE.SphereGeometry(0.2, 16, 12), planet, { x: 0, y: topY + 0.13, z: signZ })
    b.add(new THREE.TorusGeometry(0.34, 0.03, 8, low ? 16 : 28), ring, { x: 0, y: topY + 0.13, z: signZ, rx: Math.PI / 2 - 0.3, ry: 0.1 })
    // 작은 고리 파편(사이드)
    if (!low) for (const x of [-2.5, 2.6]) b.add(new THREE.TorusGeometry(0.09, 0.016, 6, 12), ring, { x, y: topY + 0.06, z: signZ, rx: Math.PI / 2 - 0.2 })
  } else if (cid === 'space_jupiter') {
    // 목성: 간판 위 가로 줄무늬 행성 본체(대적점 포함) + 독수리(유피테르 상징) 날개 장식
    frameStripes(['#e8c87a', '#6b4225', '#c1502e'])
    const bandMats = ['#e8c87a', '#c79a64', '#8a5a34', '#6b4225', '#d9b98a'].map((c) => std(c, { roughness: 0.5 }))
    const redSpot = std('#c1502e', { roughness: 0.5 })
    const feather = std('#e8c87a', { roughness: 0.6 })
    // 본체(여러 겹 가로 줄무늬 구를 살짝 다른 반지름으로 겹쳐 밴드처럼 보이게)
    for (let i = 0; i < bandMats.length; i++) {
      const t0 = i / bandMats.length, t1 = (i + 1) / bandMats.length
      b.add(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, t0 * Math.PI, (t1 - t0) * Math.PI), bandMats[i], { x: 0, y: topY + 0.13, z: signZ })
    }
    b.add(new THREE.SphereGeometry(0.05, 10, 8).scale(1.3, 0.85, 1), redSpot, { x: 0.13, y: topY + 0.1, z: signZ + 0.17 }) // 대적점
    // 독수리 날개(유피테르의 상징 동물) — 양쪽으로 펼친 깃털 느낌의 평판
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(0.055, 0.22, 4).translate(0, 0.11, 0), feather, { x: sx * (2.4 + i * 0.22), y: topY + 0.1 + i * 0.05, z: signZ, rz: -sx * (0.5 + i * 0.12), sz: 0.22 })
    }
  } else {
    // 브라질 카니발
    frameStripes(['#ffdf00', '#002776', '#ffdf00'])
    const mats = [std('#009c3b'), std('#ffdf00'), std('#35a0ff'), std('#ff4fa3')]
    const leaf = std('#1c8a3a', { roughness: 0.6 })
    // 깃털 부채 (간판 위 가운데)
    const N = low ? 5 : 9
    for (let i = 0; i < N; i++) {
      const a = ((i / (N - 1)) * 2 - 1) * 1.1
      const g = new THREE.ConeGeometry(0.1, 0.32, 6).translate(0, 0.16, 0) // 깃털 높이 0.3 이하
      b.add(g, mats[i % 4], { y: topY - 0.02, z: signZ, rz: -a * 0.8, sz: 0.25 })
    }
    // 야자잎 (양 끝 모서리, 바깥으로 부채꼴)
    const L = low ? 2 : 3
    for (const sx of [-1, 1]) {
      for (let i = 0; i < L; i++) {
        const a = 0.3 + (i * 1.0) / L
        const g = new THREE.ConeGeometry(0.09, 0.34, 4).translate(0, 0.17, 0)
        b.add(g, leaf, { x: sx * 2.95, y: topY - 0.02, z: signZ, rz: -sx * a, sz: 0.2 })
      }
    }
  }

  b.build(group)

  const bulbGeo = bulbGeometry(cid)
  function dispose() {
    group.traverse((o) => {
      if (o.isMesh) o.geometry.dispose()
    })
    bulbGeo.dispose()
    for (const m of owned.mats) m.dispose()
    for (const t of owned.texs) t.dispose()
  }
  return { group, bulbGeo, dispose }
}
