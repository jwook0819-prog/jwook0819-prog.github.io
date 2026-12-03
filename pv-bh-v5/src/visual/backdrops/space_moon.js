// 달: 회색·은색·연보라 톤. 회색 크레이터 지면 + 지구가 떠 있는 짙은 하늘 + 별.
import * as THREE from 'three'
import { TAU, rng, disc, ell, FLOOR_Y, mixc } from './draw.js?v=34'

const Y0 = FLOOR_Y

const mood = { hemiSky: 0xc9c7e0, hemiGround: 0x5a5468, hemiI: 0.42, key: 0xeef0ff, keyI: 1.7, fill: 0xb8c0ff, fillI: 0.55, rim: 0xd9c9ff, rimI: 0.5, clear: '#15142a' }

const sky = {
  stops: [[0, '#07061a'], [0.3, '#161432'], [0.55, '#2c2850'], [0.75, '#443a6a'], [1, '#5a4e7a']],
  clouds: { n: 0, color: '#000000', alpha: 0, seed: 1 }, // 우주라 구름 없음(별은 scene() 에서 따로)
}

function floor(g, S) {
  const r = rng(707)
  g.fillStyle = '#9b9aa8'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 90; i++) {
    const x = r() * S
    const y = r() * S
    const rr = 6 + r() * 22
    g.fillStyle = mixc('#8c8b9a', '#b4b3c0', r())
    g.beginPath()
    g.arc(x, y, rr, 0, TAU)
    g.fill()
    g.strokeStyle = 'rgba(70,68,82,0.35)'
    g.lineWidth = 2
    g.stroke()
  }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,58,72,0.12)'
    g.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 3)
  }
}

function scene(K) {
  const { near: B, low } = K
  const r = rng(909)
  // 지구: 파랑·초록 구(원경 빌보드 대신 3D 소품으로 간단히)
  B.add(new THREE.SphereGeometry(3.2, 20, 14), '#3f78c9', { x: 7, y: Y0 + 13, z: -18 })
  B.add(new THREE.SphereGeometry(3.25, 12, 9), '#4fa0e0', { x: 7, y: Y0 + 13, z: -18, sx: 1.02, sy: 1.02, sz: 1.02 })
  if (!low) {
    // 별(작은 점, 가까운 소품으로 흩뿌림)
    for (let i = 0; i < 40; i++) {
      const x = (r() - 0.5) * 50
      const z = (r() - 0.5) * 50
      const y = 10 + r() * 20
      B.add(new THREE.IcosahedronGeometry(0.06 + r() * 0.05, 0), '#fff6e0', { x, y: Y0 + y, z })
    }
  }
  // 가까운 바위
  for (let i = 0; i < 10; i++) {
    const a = r() * TAU
    const d = 6 + r() * 7
    B.add(new THREE.DodecahedronGeometry(0.3 + r() * 0.4, 0), '#8a8896', { x: Math.cos(a) * d, y: Y0 + 0.2, z: Math.sin(a) * d, sy: 0.6 })
  }
}

export default { id: 'space_moon', mood, sky, floor, scene }
