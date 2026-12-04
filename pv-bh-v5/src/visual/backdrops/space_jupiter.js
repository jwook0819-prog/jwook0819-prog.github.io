// 목성: 거대한 가스 행성이 하늘에 걸린 갈색·주황 줄무늬 톤 + 대적점(지구보다 큰 역방향 폭풍) + 소용돌이치는 먼지.
import * as THREE from 'three'
import { TAU, rng, mixc, FLOOR_Y } from './draw.js?v=38'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xd8a86a, hemiGround: 0x3a2410, hemiI: 0.42, key: 0xffb36a, keyI: 1.55, fill: 0xc07a3a, fillI: 0.5, rim: 0xffd98a, rimI: 0.45, clear: '#1a1006' }

const sky = {
  stops: [[0, '#140c04'], [0.3, '#3a2410'], [0.55, '#6b4225'], [0.75, '#8a5a34'], [1, '#c79a64']],
  clouds: { n: 0, color: '#000000', alpha: 0, seed: 1 },
}

function floor(g, S) {
  const r = rng(941)
  g.fillStyle = '#5a3a1e'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 60; i++) {
    const x = r() * S
    const y = r() * S
    const rr = 10 + r() * 30
    g.fillStyle = mixc('#c79a64', '#8a5a34', r())
    g.globalAlpha = 0.5
    g.beginPath()
    g.arc(x, y, rr, 0, TAU)
    g.fill()
    g.globalAlpha = 1
  }
  for (let i = 0; i < 200; i++) {
    g.fillStyle = 'rgba(255,255,255,0.08)'
    g.fillRect(r() * S, r() * S, 2, 2)
  }
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(971)
  // 거대한 목성 본체(원경 빌보드, 가로 줄무늬 + 대적점)
  const planetSprite = A.sprite(620, 620, (g, w, h) => {
    g.save()
    g.translate(w / 2, h / 2)
    g.beginPath()
    g.arc(0, 0, 280, 0, TAU)
    g.clip()
    const bands = ['#d9b98a', '#8a5a34', '#6b4225', '#c79a64', '#a2703e', '#e8c87a']
    for (let i = 0; i < bands.length; i++) {
      g.fillStyle = bands[i % bands.length]
      g.fillRect(-300, -280 + (i * 560) / bands.length, 600, 560 / bands.length + 1)
    }
    g.fillStyle = '#c1502e'
    g.beginPath()
    g.ellipse(90, 30, 60, 36, 0, 0, TAU)
    g.fill()
    g.restore()
  })
  A.put(planetSprite, -40, 58, 30, { y0: Y0 + 14 })
  // 소용돌이치는 먼지 입자(저사양이 아닐 때만)
  if (!low) {
    for (let i = 0; i < 30; i++) {
      const a = r() * TAU
      const d = 8 + r() * 16
      const y = 6 + r() * 16
      B.add(new THREE.IcosahedronGeometry(0.05 + r() * 0.05, 0), '#d9865a', { x: Math.cos(a) * d, y: Y0 + y, z: Math.sin(a) * d })
    }
  }
  // 가까이 떠다니는 폭풍 조각(소용돌이 모양 토러스)
  for (let i = 0; i < 6; i++) {
    const a = r() * TAU
    const d = 6 + r() * 6
    B.add(new THREE.TorusGeometry(0.22 + r() * 0.14, 0.05, 8, 14), '#e8835a', { x: Math.cos(a) * d, y: Y0 + 1.1 + r() * 1.4, z: Math.sin(a) * d, rx: Math.PI / 2 + r() * 0.5 })
  }
}

export default { id: 'space_jupiter', mood, sky, floor, scene }
