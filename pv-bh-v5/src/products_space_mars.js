// 우주 히든 스테이지 · 화성 인형 (신규 5종, 초안): 화성 운석 쿠키(★1) · 탐사 로버(★2) · 화성인 꼬마(★2) · UFO 접시(★3) · 화성 대왕(★4 보스)
// 우주비행사 곰(astrobear, 미국)은 products.js 의 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
// docs/planning/SPACE_STAGE_PLAN.md 3-3절 기획, 7절 규칙(신규 인형은 초안만)에 따라 간단한 1차 형태로만 작성했다.
export const PRODUCT_TYPES_SPACE_MARS = {
  marscookie: {
    id: 'marscookie', name: { ko: '화성 운석 쿠키', en: 'Mars Meteor Cookie' }, grade: 1, top: 0.32, aimR: 0.46,
    colliders: [{ shape: 'cylinder', halfH: 0.15, r: 0.345, y: 0.15, massShare: 1 }], // 붉은 갈색 운석 쿠키(2026-11-16: 납작해서 안 잡힘 — ×1.15)
  },
  rover: {
    id: 'rover', name: { ko: '탐사 로버', en: 'Mars Rover' }, grade: 2, top: 0.5, aimR: 0.36,
    colliders: [
      { shape: 'cuboid', hx: 0.22, hy: 0.14, hz: 0.3, y: 0.28, massShare: 0.6 }, // 몸체
      { shape: 'ball', r: 0.1, x: -0.24, y: 0.14, z: 0.22, massShare: 0.1 }, // 바퀴 4개
      { shape: 'ball', r: 0.1, x: 0.24, y: 0.14, z: 0.22, massShare: 0.1 },
      { shape: 'ball', r: 0.1, x: -0.24, y: 0.14, z: -0.22, massShare: 0.1 },
      { shape: 'ball', r: 0.1, x: 0.24, y: 0.14, z: -0.22, massShare: 0.1 },
    ],
  },
  martian: {
    id: 'martian', name: { ko: '화성인 꼬마', en: 'Little Martian' }, grade: 2, top: 0.95, aimR: 0.33,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.3, massShare: 0.6 }, // 몸통
      { shape: 'ball', r: 0.22, y: 0.68, massShare: 0.3 }, // 큰 둥근 머리
      { shape: 'capsule', halfH: 0.08, r: 0.03, x: -0.08, y: 0.95, massShare: 0.05 }, // 안테나 2개
      { shape: 'capsule', halfH: 0.08, r: 0.03, x: 0.08, y: 0.95, massShare: 0.05 },
    ],
  },
  ufo: {
    id: 'ufo', name: { ko: '비행접시', en: 'Flying Saucer' }, grade: 3, top: 0.52, aimR: 0.4,
    colliders: [
      { shape: 'cylinder', halfH: 0.08, r: 0.34, y: 0.3, massShare: 0.7 }, // 접시
      { shape: 'ball', r: 0.16, y: 0.44, massShare: 0.3 }, // 돔
    ],
  },
  marsking: {
    id: 'marsking', name: { ko: '화성 대왕', en: 'Mars Overlord' }, bossName: { ko: '화성 대왕', en: 'Martian Overlord' }, grade: 4, top: 1.2, aimR: 0.4,
    colliders: [
      { shape: 'ball', r: 0.37, y: 0.37, massShare: 0.55 }, // 몸통(화성인 확대판)
      { shape: 'ball', r: 0.28, y: 0.85, massShare: 0.32 }, // 머리
      { shape: 'capsule', halfH: 0.1, r: 0.035, x: -0.1, y: 1.2, massShare: 0.065 }, // 안테나 2개(왕관처럼)
      { shape: 'capsule', halfH: 0.1, r: 0.035, x: 0.1, y: 1.2, massShare: 0.065 },
    ],
  },
}

export const PRODUCT_TUNING_SPACE_MARS = {
  marscookie: { dens: 1.5, friction: 1.0, restitution: 0, angularDamping: 3.5 },
  rover: { dens: 1.3, friction: 1.5, restitution: 0, angularDamping: 4 },
  martian: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  ufo: { dens: 1.1, friction: 1.2, restitution: 0, angularDamping: 3.5 },
  marsking: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 4 },
}

export const PRODUCT_DESC_SPACE_MARS = {
  marscookie: { ko: '붉은 갈색 화성 표면을 닮은 운석 쿠키.', en: 'A meteor cookie the color of the Martian surface.' },
  rover: { ko: '화성을 탐사하는 작고 귀여운 4륜 로버.', en: 'A cute little 4-wheel Mars rover.' },
  martian: { ko: '초록 머리에 안테나 두 개, 전형적인 화성인 꼬마.', en: 'A classic little green Martian with two antennae.' },
  ufo: { ko: '반짝이는 불빛 테두리를 두른 은빛 비행접시.', en: 'A silver flying saucer with a ring of lights.' },
  marsking: { ko: '화성인 꼬마를 거느리는 화성 대왕. 우주 히든 스테이지의 보스!', en: 'The Mars Overlord — boss of the hidden space stage!' },
}
