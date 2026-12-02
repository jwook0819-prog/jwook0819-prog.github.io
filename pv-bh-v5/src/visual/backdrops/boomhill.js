// 붐힐마을 3D 배경 (NEXON REPLAY 공식 붐힐마을 지도·크레이지파크 테마)
// 맑고 푸른 아케이드 하늘 + 뭉게구름 + 붐힐 잔디 초원 바닥 타일 + 크레이지파크/버블아레나/해적선 랜드마크
import * as THREE from 'three'
import { TAU, rng, vgrad, ell, poly, disc, leaf, wrapDraw, hazeOver, tint, mixc, Batch, roundTree, bush, box, polar, FLOOR_Y } from './draw.js?v=14'

const Y0 = FLOOR_Y

// 크레이지아케이드 특유의 화사하고 산뜻한 비비드 파스텔 낮 분위기
const mood = {
  hemiSky: 0xc8e6ff,    // 화사한 하늘빛
  hemiGround: 0x76b852, // 싱그러운 잔디초록
  hemiI: 0.65,
  key: 0xfffbe8,        // 따스한 햇살
  keyI: 2.1,
  fill: 0x8bd3ff,       // 맑은 물빛 보조광
  fillI: 0.75,
  rim: 0x5cdbb5,        // 물방울 림라이트
  rimI: 0.6,
  clear: '#68b8f8'
}

const sky = {
  // 선명한 크아 블루 그라데이션
  stops: [
    [0, '#2b88f0'],
    [0.25, '#56a7f5'],
    [0.45, '#91cbfa'],
    [0.55, '#d4ecfc'],
    [0.58, '#bfe79c'],
    [0.75, '#86cf61'],
    [1, '#5ca838']
  ],
  clouds: { n: 12, color: '#ffffff', alpha: 0.95, seed: 77 },
  horizon(g, W, H) {
    // 붐힐마을의 둥글둥글하고 아기자기한 언덕 능선
    const r = rng(42)
    for (const [col, base, amp, a] of [
      ['#78bfeb', 0.52, 0.045, 0.9],
      ['#65b967', 0.55, 0.035, 0.95],
      ['#84d854', 0.58, 0.025, 1.0]
    ]) {
      g.fillStyle = col
      g.globalAlpha = a
      g.beginPath()
      g.moveTo(0, H * base + 2)
      for (let x = 0; x <= W; x += 16) {
        g.lineTo(x, H * (base - amp * (0.5 + 0.5 * Math.sin(x * 0.018 + r() * 5))))
      }
      g.lineTo(W, H * base + 2)
      g.closePath()
      g.fill()
    }
    g.globalAlpha = 1
  }
}

// 붐힐마을 초원 & 물풍선 블록 광장 바닥 타일
function floor(g, S) {
  const r = rng(2026)
  // 기본 잔디 바탕 (크아 그린)
  g.fillStyle = '#6ebd44'
  g.fillRect(0, 0, S, S)

  // 바둑판 블록 패턴 (크레이지아케이드 맵 바닥)
  const tileSize = S / 8
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row + col) % 2 === 0) {
        g.fillStyle = '#7ac94c'
        g.fillRect(col * tileSize, row * tileSize, tileSize, tileSize)
      }
      // 블록 테두리 미세 하이라이트
      g.strokeStyle = 'rgba(255, 255, 255, 0.15)'
      g.lineWidth = 2
      g.strokeRect(col * tileSize + 1, row * tileSize + 1, tileSize - 2, tileSize - 2)
    }
  }

  // 기계 둘레 원형 물방울 광장 패드
  const cx = S / 2
  const cy = S / 2
  const R = S * 0.38
  
  // 외곽 파랑 물결 링
  g.beginPath()
  g.arc(cx, cy, R + 18, 0, TAU)
  g.fillStyle = '#2688eb'
  g.fill()

  // 중간 노랑 띠
  g.beginPath()
  g.arc(cx, cy, R + 8, 0, TAU)
  g.fillStyle = '#ffd13b'
  g.fill()

  // 내부 밝은 물빛 패드
  g.beginPath()
  g.arc(cx, cy, R, 0, TAU)
  g.fillStyle = '#dcf2ff'
  g.fill()

  // 4방향 물풍선 심볼 데코레이션
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2
    const bx = cx + Math.cos(ang) * (R * 0.72)
    const by = cy + Math.sin(ang) * (R * 0.72)
    // 둥근 물풍선
    g.beginPath()
    g.arc(bx, by, 22, 0, TAU)
    g.fillStyle = i % 2 === 0 ? '#3ba2ff' : '#ff4a5a'
    g.fill()
    g.beginPath()
    g.arc(bx - 6, by - 6, 6, 0, TAU)
    g.fillStyle = 'rgba(255, 255, 255, 0.7)'
    g.fill()
  }

  // 잔디 데코 풀잎들
  for (let i = 0; i < 300; i++) {
    const x = r() * S
    const y = r() * S
    const dist = Math.hypot(x - cx, y - cy)
    if (dist > R + 24) {
      g.fillStyle = r() > 0.5 ? '#88dc50' : '#5ba836'
      g.fillRect(x, y, 3, 5)
    }
  }
}

// 붐힐마을 랜드마크 & 3D 아케이드 오브젝트 배치
function scene(K) {
  const { atlas: A, near: B, low, onUpdate } = K
  const r = rng(888)

  // 1. 원경 랜드마크: 크레이지파크 관람차 & 버블 타워
  const far = A.sprite(420, 320, (g, W, H) => {
    // 거대 관람차 실루엣
    g.strokeStyle = '#2b7cd3'
    g.lineWidth = 4
    g.beginPath()
    g.arc(W / 2, H * 0.45, W * 0.38, 0, TAU)
    g.stroke()
    // 바퀴 살
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      g.beginPath()
      g.moveTo(W / 2, H * 0.45)
      g.lineTo(W / 2 + Math.cos(a) * W * 0.38, H * 0.45 + Math.sin(a) * W * 0.38)
      g.stroke()
      // 곤돌라 (빨강·노랑·파랑 알록달록)
      g.fillStyle = ['#ff4b5c', '#ffd23f', '#2bd980', '#3b9eff'][i % 4]
      g.beginPath()
      g.arc(W / 2 + Math.cos(a) * W * 0.38, H * 0.45 + Math.sin(a) * W * 0.38, 8, 0, TAU)
      g.fill()
    }
    // 지지대
    g.fillStyle = '#1e5ca0'
    g.beginPath()
    g.moveTo(W / 2, H * 0.45)
    g.lineTo(W * 0.2, H)
    g.lineTo(W * 0.8, H)
    g.closePath()
    g.fill()
  })
  A.put(far, 32, 30, 15) // 뒤쪽 오른편에 큰 관람차

  // 2. 원경: 붐힐 아기자기한 빨간지붕·파란지붕 집들
  for (const [deg, d, color] of [
    [-45, 32, '#ff5252'],
    [-18, 34, '#3897f0'],
    [52, 30, '#ffb300'],
    [78, 33, '#4caf50']
  ]) {
    const hs = A.sprite(200, 180, (g, W, H) => {
      // 둥근 굴뚝 집
      g.fillStyle = '#ffffff'
      g.fillRect(W * 0.2, H * 0.4, W * 0.6, H * 0.6)
      // 삼각 지붕
      g.fillStyle = color
      g.beginPath()
      g.moveTo(W * 0.1, H * 0.42)
      g.lineTo(W / 2, H * 0.05)
      g.lineTo(W * 0.9, H * 0.42)
      g.closePath()
      g.fill()
      // 둥근 창문
      g.fillStyle = '#64b5f6'
      g.beginPath()
      g.arc(W / 2, H * 0.62, 10, 0, TAU)
      g.fill()
      g.strokeStyle = '#ffffff'
      g.lineWidth = 3
      g.stroke()
    })
    A.put(hs, deg, d, 7.5)
  }

  // 3. 3D 근경 소품: 둥글둥글 만화풍 나무 & 물방울 버블 기둥
  const treeGeo = new THREE.SphereGeometry(1.2, 12, 10)
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.25, 1.8, 8)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.3
    const d = 11 + (i % 2) * 3
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    // 갈색 통나무
    B.add(trunkGeo, '#8d5b32', { x, y: Y0 + 0.9, z })
    // 풍성한 연두빛 잎머리
    B.add(treeGeo, i % 2 === 0 ? '#72c838' : '#52b028', { x, y: Y0 + 2.2, z, sx: 1.1, sy: 1.2, sz: 1.1 })
  }

  // 4. 반짝이는 3D 물방울 거품들 (투명 부유 애니메이션)
  const bubbleGeo = new THREE.SphereGeometry(0.35, 10, 8)
  const bubbles = []
  for (let i = 0; i < 12; i++) {
    const ang = r() * TAU
    const dist = 6.5 + r() * 5.5
    const initY = Y0 + 1.2 + r() * 3.5
    const mesh = new THREE.Mesh(
      bubbleGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x90e0ef,
        transparent: true,
        opacity: 0.65,
        roughness: 0.05,
        metalness: 0.1,
        transmission: 0.8,
        ior: 1.33
      })
    )
    mesh.position.set(Math.cos(ang) * dist, initY, Math.sin(ang) * dist)
    mesh.userData = { initY, speed: 0.8 + r() * 1.2, phase: r() * TAU }
    K.root.add(mesh)
    bubbles.push(mesh)
  }

  onUpdate((t) => {
    // 물방울들이 퐁퐁 위아래로 둥실거리는 애니메이션
    for (const b of bubbles) {
      b.position.y = b.userData.initY + Math.sin(t * b.userData.speed + b.userData.phase) * 0.45
    }
  })
}

export default { id: 'boomhill', mood, sky, floor, scene }
