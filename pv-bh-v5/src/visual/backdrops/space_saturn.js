// 토성: 금빛 고리 + 짙은 남색 톤. 고리 정거장 느낌의 금빛 바닥 + 거대한 고리가 하늘에 걸림.
import * as THREE from 'three'
import { TAU, rng, mixc, FLOOR_Y } from './draw.js?v=24'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xb8c4ff, hemiGround: 0x2a2850, hemiI: 0.42, key: 0xfff0c0, keyI: 1.6, fill: 0x9ab0ff, fillI: 0.55, rim: 0xffe9a0, rimI: 0.5, clear: '#0c0f2a' }

const sky = {
  stops: [[0, '#05061a'], [0.3, '#0e1240'], [0.55, '#1c2466'], [0.75, '#3a3a7a'], [1, '#6a5e8a']],
  clouds: { n: 0, color: '#000000', alpha: 0, seed: 1 },
}

function floor(g, S) {
  const r = rng(323)
  g.fillStyle = '#2c2a52'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 60; i++) {
    const x = r() * S
    const y = r() * S
    const rr = 10 + r() * 30
    g.fillStyle = mixc('#d9b24a', '#8a7030', r())
    g.globalAlpha = 0.5
    g.beginPath()
    g.arc(x, y, rr, 0, TAU)
    g.fill()
    g.globalAlpha = 1
  }
  for (let i = 0; i < 200; i++) {
    g.fillStyle = 'rgba(255,255,255,0.1)'
    g.fillRect(r() * S, r() * S, 2, 2)
  }
}

function scene(K) {
  const { atlas: A, near: B, low } = K
  const r = rng(929)
  // 거대한 고리(원경 빌보드, 기울어진 타원)
  const ringSprite = A.sprite(600, 220, (g, w, h) => {
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(1, 0.32)
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = ['#ffe9a0', '#e8c25a', '#d8a94a', '#f0d888', '#c99a3a'][i]
      g.lineWidth = 16 - i * 2
      g.beginPath()
      g.arc(0, 0, 220 - i * 26, 0, TAU)
      g.stroke()
    }
    g.restore()
  })
  A.put(ringSprite, 0, 42, 32, { y0: Y0 + 10 })
  if (!low) {
    for (let i = 0; i < 30; i++) {
      const x = (r() - 0.5) * 50
      const z = (r() - 0.5) * 50
      const y = 8 + r() * 18
      B.add(new THREE.IcosahedronGeometry(0.05 + r() * 0.04, 0), '#fff4d0', { x, y: Y0 + y, z })
    }
  }
  // 가까운 고리 조각(떠다니는 금빛 바위)
  for (let i = 0; i < 8; i++) {
    const a = r() * TAU
    const d = 6 + r() * 7
    B.add(new THREE.TorusGeometry(0.3 + r() * 0.2, 0.08, 8, 14), '#d9b24a', { x: Math.cos(a) * d, y: Y0 + 1.2 + r() * 1.5, z: Math.sin(a) * d, rx: Math.PI / 2 + r() * 0.4 })
  }
}

export default { id: 'space_saturn', mood, sky, floor, scene }
