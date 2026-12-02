// 비주얼 색·재질 규칙 (docs/ART_DIRECTION.md 3장 A안 "토이 아케이드")
// 월드 1 = 딸기 분홍. 다른 월드 기계는 이 색만 바꾸면 된다.
import * as THREE from 'three'

export const PALETTE = {
  body: '#ff86b4', // 기계 본체 (딸기 분홍)
  bodyDeep: '#ec4f8c', // 진한 분홍 (테두리·띠)
  cream: '#fbeee0', // 크림색 (조작 패널·이동대)
  felt: '#5fb6ad', // 상자 안 바닥 펠트 (민트 — 상품 색과 잘 구분됨)
  dark: '#2b2233', // 배출구 안쪽·고무
  ledPink: '#ff5f9e',
  ledYellow: '#ffd23f',
  ledWhite: '#fff6e0',
  acrylic: '#e9fbff',
}

// 재질은 한 번만 만들어 여러 부품이 같이 쓴다 (그리기 호출·메모리 절약)
let cache = null
export function materials() {
  if (cache) return cache
  cache = {
    // 플라스틱: 거칠기 0.35 + 얇은 코팅 광택
    body: new THREE.MeshPhysicalMaterial({ color: PALETTE.body, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    bodyDeep: new THREE.MeshPhysicalMaterial({ color: PALETTE.bodyDeep, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    cream: new THREE.MeshPhysicalMaterial({ color: PALETTE.cream, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.42 }),
    // 크롬: 금속 1.0, 거칠기 0.15 (환경맵을 비춘다)
    // (2026-10-25 높음 그래픽 빛반사 완화: 거울 같은 반사 → 거칠기 0.14→0.36, 금속 1→0.85, 환경 반사 60%, 색 약간 어둡게)
    // (2026-11-29 눈부심 근본 수정: 금속 1·0.85 는 색이 전부 환경 반사라 보는 각도에 따라 하얗게 번쩍/까맣게 죽었다. 금속성을 낮춰 기본 색이 보이게 한다. envMapIntensity 는 renderView.bindEnvIntensity 로 이제 실제 적용됨)
    chrome: new THREE.MeshStandardMaterial({ color: 0xc4c9d3, metalness: 0.4, roughness: 0.5, envMapIntensity: 0.6 }),
    // 무광 알루미늄 (레일)
    alu: new THREE.MeshStandardMaterial({ color: 0xa4aab6, metalness: 0.35, roughness: 0.55, envMapIntensity: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: PALETTE.dark, metalness: 0.2, roughness: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x241c26, metalness: 0, roughness: 0.75 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x120c16, side: THREE.BackSide }),
    acrylic: new THREE.MeshPhysicalMaterial({
      color: PALETTE.acrylic,
      roughness: 0.08,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  }
  return cache
}
