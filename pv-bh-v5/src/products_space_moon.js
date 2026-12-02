// 우주 히든 스테이지 · 달 인형 (신규 4종, 초안): 달 바위 쿠션(★1) · 로켓 키링(★2) · 월병(★3) · 달 대왕 토끼(★4 보스)
// 우주비행사 곰(astrobear, 미국)·달토끼(rabbit, 한국)는 products.js 에 이미 있는 기존 인형을 그대로 재사용한다(여기 새로 만들지 않음).
// docs/planning/SPACE_STAGE_PLAN.md 3-2절 기획, 7절 규칙(신규 인형은 초안만, 과도한 반복 다듬기 금지)에 따라 간단한 1차 형태로만 작성했다.
const ringBalls = (R, r, y, share, n = 6) =>
  Array.from({ length: n }, (_, k) => ({ shape: 'ball', r, x: R * Math.cos((k * Math.PI * 2) / n), z: R * Math.sin((k * Math.PI * 2) / n), y, massShare: share / n }))

export const PRODUCT_TYPES_SPACE_MOON = {
  moonrock: {
    id: 'moonrock', name: { ko: '달 바위 쿠션', en: 'Moon Rock Cushion' }, grade: 1, top: 0.64, aimR: 0.38,
    colliders: [{ shape: 'ball', r: 0.33, y: 0.33, massShare: 1 }], // 동글동글한 돌 쿠션 (초안: 둥근 공 하나)
  },
  moonrabbit: {
    // 2026-11-15 신규: 한국 rabbit 재사용을 걷어내고 "서서 떡방아 찧는" 전용 디자인으로 교체(우주비행사 곰과 실루엣 차별화)
    id: 'moonrabbit', name: { ko: '떡방아 달토끼', en: 'Mochi-Pounding Moon Rabbit' }, grade: 1, top: 0.7, aimR: 0.34,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.42, massShare: 0.6 }, // 서 있는 몸통(세로로 긴 타원 근사)
      { shape: 'ball', r: 0.22, y: 0.98, massShare: 0.3 }, // 머리
      { shape: 'capsule', halfH: 0.17, r: 0.045, x: -0.11, y: 1.35, massShare: 0.1 }, // 귀(둘 다 선 귀)
    ],
  },
  rocketkeyring: {
    id: 'rocketkeyring', name: { ko: '로켓 키링', en: 'Rocket Keyring' }, grade: 2, top: 1.15, aimR: 0.35,
    colliders: [
      { shape: 'cylinder', halfH: 0.32, r: 0.17, y: 0.34, massShare: 0.55 }, // 몸통(2026-11-16: 너무 가늘어서 안 잡힌다는 지적 — ×1.15 키움)
      { shape: 'ball', r: 0.18, y: 0.72, massShare: 0.25 }, // 둥근 머리(창)
      ...ringBalls(0.115, 0.04, 0.97, 0.2), // 위 키링 고리
    ],
  },
  mooncake: {
    id: 'mooncake', name: { ko: '월병(문케이크)', en: 'Mooncake' }, grade: 3, top: 0.35, aimR: 0.48,
    colliders: [{ shape: 'cylinder', halfH: 0.16, r: 0.38, y: 0.16, massShare: 1 }], // 둥글넓적한 달 과자(2026-11-16: 납작해서 안 잡힘 — ×1.15)
  },
  // 2026-11-16: 다른 행성 보스(화성 1.2·토성 1.25·목성 1.5)보다 눈에 띄게 커서(1.6) "너무 크다"는 지적 —
  // 출구는 지름 기준으로는 원래도 통과했지만(실제 제약은 아님), 다른 보스들과 비슷한 체급으로 기본 크기를 줄였다(1.6→1.3, ×0.8125)
  moonking: {
    id: 'moonking', name: { ko: '달 대왕 토끼', en: 'Moon King Rabbit' }, bossName: { ko: '달 대왕 토끼', en: 'Great Moon King Rabbit' }, grade: 4, top: 1.3, aimR: 0.33,
    colliders: [
      { shape: 'ball', r: 0.32, y: 0.32, massShare: 0.58 }, // 몸통(달토끼 확대판)
      { shape: 'ball', r: 0.28, y: 0.81, massShare: 0.32 }, // 머리
      { shape: 'capsule', halfH: 0.11, r: 0.07, x: -0.11, y: 1.15, massShare: 0.05 }, // 선 귀
      { shape: 'capsule', halfH: 0.08, r: 0.065, x: 0.13, y: 1.06, massShare: 0.05 }, // 접힌 귀
    ],
  },
}

export const PRODUCT_TUNING_SPACE_MOON = {
  moonrock: { dens: 1.3, friction: 1.5, restitution: 0, angularDamping: 3.5 },
  moonrabbit: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  rocketkeyring: { dens: 1.1, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  mooncake: { dens: 1.6, friction: 1.0, restitution: 0, angularDamping: 3.5 },
  moonking: { dens: 1.0, friction: 1.5, restitution: 0, angularDamping: 4 },
}

export const PRODUCT_DESC_SPACE_MOON = {
  moonrock: { ko: '달 표면에서 주워 온 동글동글한 바위 쿠션. 작은 운석 구덩이가 보조개처럼 귀엽다.', en: 'A round moon-rock cushion with tiny crater dimples.' },
  moonrabbit: { ko: '절구에 떡방아를 찧는 달토끼 설화 그대로. 귀 끝에 작은 우주 안테나 리본을 달았다.', en: 'The legendary moon rabbit, pounding mochi — with a tiny space antenna ribbon on its ear.' },
  rocketkeyring: { ko: '작고 귀여운 로켓 키링. 위쪽 고리에 집게를 걸어 보자.', en: 'A tiny rocket keyring — hook the loop on top.' },
  mooncake: { ko: '토끼 문양이 새겨진 달맞이 과자. 달토끼의 떡방아 설화와 이어진다.', en: 'A mooncake stamped with a rabbit pattern.' },
  moonking: { ko: '금빛 우주 헬멧을 쓴 달의 대왕 토끼. 우주 히든 스테이지의 보스!', en: 'The Moon King Rabbit in a golden space helmet — the hidden space stage boss!' },
}
