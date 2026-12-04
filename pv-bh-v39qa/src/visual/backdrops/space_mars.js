// 화성: 붉은 갈색·주황 톤. 모래바람 날리는 붉은 사막 지면 + 주황빛 하늘.
import * as THREE from 'three'
import { TAU, rng, mixc, FLOOR_Y } from './draw.js?v=39'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xffb08a, hemiGround: 0x7a3a28, hemiI: 0.48, key: 0xffcf9e, keyI: 1.85, fill: 0xff9a70, fillI: 0.5, rim: 0xffd9a8, rimI: 0.45, clear: '#3a1810' }

const sky = {
  stops: [[0, '#2a0f0a'], [0.3, '#5a2015'], [0.55, '#9a3a1f'], [0.75, '#c96a2e'], [1, '#e8a85a']],
  clouds: { n: 5, color: '#e0824a', alpha: 0.4, seed: 51 }, // 모래바람 줄무늬를 구름 자리에 재사용
}

function floor(g, S) {
  const r = rng(515)
  g.fillStyle = '#a8502e'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 70; i++) {
    const x = r() * S
    const y = r() * S
    const rr = 8 + r() * 26
    g.fillStyle = mixc('#8f3f22', '#c06a3c', r())
    g.beginPath()
    g.arc(x, y, rr, 0, TAU)
    g.fill()
  }
  for (let i = 0; i < 120; i++) {
    g.strokeStyle = 'rgba(255,190,140,0.1)'
    g.lineWidth = 2
    const y = r() * S
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(S, y + (r() - 0.5) * 30)
    g.stroke()
  }
}

function scene(K) {
  const { near: B, low } = K
  const r = rng(717)
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU
    const d = 6 + r() * 8
    B.add(new THREE.DodecahedronGeometry(0.3 + r() * 0.5, 0), '#7a3620', { x: Math.cos(a) * d, y: Y0 + 0.2, z: Math.sin(a) * d, sy: 0.55 })
  }
  if (!low) {
    // 멀리 보이는 붉은 산(원경)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      B.add(new THREE.ConeGeometry(4 + r() * 2, 5 + r() * 3, 6), '#6a2c1a', { x: Math.cos(a) * 22, y: Y0 + 2, z: Math.sin(a) * 22 })
    }
  }
}

export default { id: 'space_mars', mood, sky, floor, scene }
