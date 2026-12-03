// 플레이어 캐릭터 몸 (M1 몸 시안). 약 2.3등신, 남녀 체형 동일(머리 모양·눈썹/속눈썹만 다름). 코드로만 만든다(텍스처 0장, 정점 색).
// 기획서: docs/planning/PLAN_character_costume_2026-11.md 2절·7-1·7-2. 인형과 같은 도구(partsKit.makeParts)·같은 재질 느낌(툰 + 솜 같은 sheen + 후광 외곽선).
// 좌표: 발바닥 y=0, 키 약 1.57, 정면 +z. 캐릭터의 왼쪽이 +x (화면에서 정면을 볼 때 오른쪽).
//
// 외부 API
//   buildAvatar({ gender, skin, hair, hairColor, equipped }) → THREE.Group
//   avatar.userData.parts : 부위 이름 → Object3D  (아이템은 이 그룹에 자식을 붙이고, 가림은 setPartVisible 로)
//   setPartVisible(avatar, name, visible) / applyCovers(avatar, covers[]) / setExpression / setBlink / poseWave / poseBreath / disposeAvatar / countTriangles
//   데이터: SKIN_TONES, HAIR_STYLES, HAIR_COLORS, BODY
import * as THREE from 'three'
import { makeParts, pt } from './partsKit.js?v=35'
import { BOOMHILL_CHARS, BODY_COLORS, HAIR_COLORS as HOOD_COLORS } from '../avatar/avatarData.js?v=35'

// ---------- 데이터 ----------
// 피부톤 6색 (기획서 2-4). 화면에는 색 동그라미만 보이고 번호 외 이름은 붙이지 않는다.
export const SKIN_TONES = [
  { id: 1, skin: '#FBE5D6', shade: '#EBC9B5', cheek: '#FFB3BF' },
  { id: 2, skin: '#F4D0B5', shade: '#E2B597', cheek: '#FF9FAF' },
  { id: 3, skin: '#E6B48E', shade: '#CF9A73', cheek: '#F28A92' },
  { id: 4, skin: '#C98F66', shade: '#B07650', cheek: '#D9707A' },
  { id: 5, skin: '#A06C47', shade: '#875636', cheek: '#B9575F' },
  { id: 6, skin: '#6F4732', shade: '#5A3726', cheek: '#93434A' },
]
export const DEFAULT_SKIN = 3

// 머리색: 기본 + 무료 4색
export const HAIR_COLORS = [
  { id: 'brown', name: '진갈색', color: '#4A3226' }, // 기본
  { id: 'black', name: '검정', color: '#2A2530' },
  { id: 'chestnut', name: '밤색', color: '#9A5A2E' },
  { id: 'blond', name: '금빛', color: '#E4B44C' },
  { id: 'pink', name: '분홍', color: '#F287AE' },
  // 2026-12 붐힐마을 후드 색 (avatarData.js HAIR_COLORS 와 같은 순서)
  { id: 'blue', name: '크아 블루', color: '#2F7BFF' },
  { id: 'red', name: '크아 레드', color: '#FF4D5E' },
  { id: 'mint', name: '민트', color: '#39E0C0' },
  { id: 'sky', name: '하늘', color: '#8FD8FF' },
  { id: 'yellow', name: '노랑', color: '#FFD23F' },
  { id: 'purple', name: '보라', color: '#9B6BFF' },
]
export const DEFAULT_HAIR_COLOR = 'brown'

// 머리형 8종 (남 4 · 여 4). 모양 설명은 기획서 2-3 과 같다.
export const HAIR_STYLES = [
  { id: 'hair_m1', gender: 'm', name: '짧은 머리', en: 'Short Crop', note: '둥글고 짧은 머리, 앞머리 작은 덩어리 셋' },
  { id: 'hair_m2', gender: 'm', name: '앞머리 덮은 머리', en: 'Bowl Fringe', note: '이마를 덮는 둥근 앞머리, 귀 위까지 감싼 바가지' },
  { id: 'hair_m3', gender: 'm', name: '곱슬 머리', en: 'Curly', note: '큰 구름 덩어리 4개' },
  { id: 'hair_m4', gender: 'm', name: '뾰족 머리', en: 'Spiky Top', note: '둥근 끝 뾰족 5갈래' },
  { id: 'hair_f1', gender: 'f', name: '단발', en: 'Bob', note: '턱선 단발, 일자 앞머리' },
  { id: 'hair_f2', gender: 'f', name: '양갈래', en: 'Twin Tails', note: '양옆 하늘색 끈으로 묶은 머리' },
  { id: 'hair_f3', gender: 'f', name: '긴 생머리', en: 'Long Straight', note: '등까지 오는 매끈한 긴 머리, 얼굴 옆 머리' },
  { id: 'hair_f4', gender: 'f', name: '똥머리', en: 'Top Bun', note: '정수리에 동그란 번' },
]

// 몸 치수 (아이템이 같은 숫자를 쓸 수 있게 내보낸다)
export const BODY = {
  height: 1.57,
  head: { c: [0, 1.22, 0], r: [0.36, 0.345, 0.33] },
  torso: { c: [0, 0.62, 0], r: [0.265, 0.3, 0.245] },
  shoulder: [0.27, 0.8, 0], // x 는 ±
  hip: [0.12, 0.4, 0], // x 는 ±
}

// ---------- 재질 (공용 1벌) ----------
let MAT = null
function mats() {
  if (MAT) return MAT
  const outline = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })
  outline.customProgramCacheKey = () => 'avatar-line-v1'
  outline.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.0135;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(vec3(.022,.012,.06), diffuseColor.rgb * .6, .3);')
  }
  MAT = {
    // 피부·옷: 말랑한 비닐/천 사이. 솜 같은 sheen 으로 가장자리가 부드럽게 밝아진다
    body: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(1, 0.9, 0.88) }),
    // 머리카락: 살짝 윤기(코팅)
    hair: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, sheen: 0.4, sheenRoughness: 0.4, sheenColor: new THREE.Color(1, 0.95, 0.9), clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    outline,
  }
  return MAT
}
export function avatarMaterials() {
  return mats()
}
export function disposeAvatarMaterials() {
  if (!MAT) return
  for (const m of Object.values(MAT)) m.dispose()
  MAT = null
}

// ---------- 조립 도구 ----------
// fn(P) 로 부품을 모아 [본체 메시 + 외곽선 메시] 그룹 하나로 만든다 (이름 = 부위 이름)
function part(name, fn, { hair = false } = {}) {
  const P = makeParts()
  const ell0 = P.ell
  P.ell = (c, r, col, o = {}) => ell0(c, r, col, { ...o, seg: o.seg || SEG_DEFAULT }) // 삼각형 예산: 분할을 직접 지정하지 않으면 10x6
  fn(P)
  const { geo, outline } = P.build()
  const M = mats()
  const g = new THREE.Group()
  g.name = name
  const body = new THREE.Mesh(geo, hair ? M.hair : M.body)
  body.name = `${name}:body`
  g.add(body)
  if (outline) {
    const o = new THREE.Mesh(outline, M.outline)
    o.name = `${name}:line`
    g.add(o)
  }
  return g
}

const SEG_DEFAULT = [10, 6]
const shadeTint = (shade) => [{ dir: [0, -1, 0], color: shade, a: 0.1, b: 0.9, k: 0.6 }]

// 머리 타원체
const HE = BODY.head
const HEAD_E = { c: HE.c, r: HE.r }

// ---------- 머리카락 ----------
// 머리형마다 { crown, fringe, back, tails } 4부분. 각 값은 (P, HC) => void  (HC = 머리색)
// 정수리 덮개(crown)는 머리 위쪽·뒤쪽으로 밀어 올린 타원체라 앞(얼굴)은 두개골 안에 파묻혀 이마선이 자연스럽게 생긴다.
const cap = (P, c, r, color, seg = [16, 10]) => P.ell(c, r, color, { seg })
const HAIR_BUILD = {
  hair_m1: {
    crown: (P, C) => cap(P, [0, 1.3, -0.06], [0.375, 0.335, 0.345], C),
    fringe: (P, C) => {
      P.ell([-0.13, 1.5, 0.21], [0.13, 0.085, 0.1], C, { rot: [0.25, 0, 0.35] })
      P.ell([0.02, 1.53, 0.22], [0.14, 0.09, 0.1], C, { rot: [0.25, 0, -0.1] })
      P.ell([0.15, 1.5, 0.2], [0.12, 0.08, 0.1], C, { rot: [0.25, 0, -0.4] })
    },
    back: (P, C) => P.ell([0, 1.14, -0.2], [0.33, 0.19, 0.16], C),
  },
  hair_m2: {
    crown: (P, C) => cap(P, [0, 1.285, -0.05], [0.378, 0.345, 0.35], C),
    fringe: (P, C) => P.ell([0, 1.43, 0.13], [0.335, 0.115, 0.2], C, { seg: [14, 8] }),
    back: (P, C) => P.ell([0, 1.1, -0.17], [0.355, 0.24, 0.2], C),
  },
  hair_m3: {
    crown: (P, C) => {
      cap(P, [0, 1.3, -0.06], [0.37, 0.32, 0.34], C)
      P.ell([0, 1.64, -0.05], [0.19, 0.17, 0.18], C)
      P.ell([-0.25, 1.52, -0.02], [0.17, 0.16, 0.17], C)
      P.ell([0.25, 1.52, -0.02], [0.17, 0.16, 0.17], C)
      P.ell([-0.3, 1.27, -0.08], [0.1, 0.13, 0.12], C)
      P.ell([0.3, 1.27, -0.08], [0.1, 0.13, 0.12], C)
    },
    fringe: (P, C) => P.ell([0, 1.56, 0.17], [0.17, 0.13, 0.14], C), // 앞 큰 덩어리(4번째)
    back: (P, C) => P.ell([0, 1.18, -0.22], [0.31, 0.18, 0.14], C),
  },
  hair_m4: {
    crown: (P, C) => {
      cap(P, [0, 1.3, -0.05], [0.37, 0.325, 0.34], C)
      // 부채꼴로 뻗는 뾰족 갈래 (둥근 끝: 길쭉한 타원체). 가운데가 가장 길고 옆은 기울어 짧다
      for (const [ang, len, z] of [[0, 0.2, -0.06], [0.5, 0.17, -0.05], [-0.5, 0.17, -0.05], [0.95, 0.14, -0.04], [-0.95, 0.14, -0.04]]) {
        P.ell([Math.sin(ang) * 0.2, 1.56 + Math.cos(ang) * 0.08, z], [0.075, len, 0.075], C, { rot: [0, 0, -ang], seg: [8, 6] })
      }
    },
    fringe: (P, C) => P.ell([0.0, 1.58, 0.15], [0.075, 0.15, 0.075], C, { rot: [0.95, 0, 0], seg: [8, 6] }), // 앞으로 뻗는 갈래(앞머리)
    back: (P, C) => P.ell([0, 1.15, -0.2], [0.33, 0.19, 0.16], C),
  },
  hair_f1: {
    crown: (P, C) => cap(P, [0, 1.3, -0.06], [0.385, 0.34, 0.35], C),
    fringe: (P, C) => P.ell([0, 1.44, 0.12], [0.33, 0.1, 0.2], C, { seg: [14, 8] }),
    back: (P, C) => P.ell([0, 1.07, -0.15], [0.4, 0.27, 0.27], C, { seg: [14, 8] }), // 턱선 단발
  },
  hair_f2: {
    crown: (P, C) => cap(P, [0, 1.3, -0.06], [0.38, 0.335, 0.35], C),
    fringe: (P, C) => {
      P.ell([-0.12, 1.45, 0.14], [0.2, 0.1, 0.18], C, { rot: [0, 0, 0.2] })
      P.ell([0.14, 1.45, 0.14], [0.2, 0.1, 0.18], C, { rot: [0, 0, -0.2] })
    },
    back: (P, C) => P.ell([0, 1.12, -0.2], [0.34, 0.2, 0.16], C),
    tails: (P, C) => {
      for (const s of [-1, 1]) {
        P.ell([s * 0.46, 1.12, -0.04], [0.11, 0.23, 0.11], C, { rot: [0, 0, s * 0.18] }) // 늘어진 묶음
        P.ell([s * 0.4, 1.36, -0.05], [0.09, 0.09, 0.09], '#7FC8FF', { seg: [6, 4] }) // 하늘색 끈
        P.ell([s * 0.44, 1.3, -0.05], [0.07, 0.1, 0.075], C, { rot: [0, 0, s * 0.4] })
      }
    },
  },
  hair_f3: {
    crown: (P, C) => cap(P, [0, 1.3, -0.06], [0.385, 0.34, 0.35], C),
    fringe: (P, C) => {
      P.ell([0, 1.44, 0.12], [0.33, 0.1, 0.2], C, { seg: [14, 8] })
      for (const s of [-1, 1]) P.ell([s * 0.335, 1.1, -0.03], [0.055, 0.25, 0.11], C, { rot: [0, 0, s * 0.03] }) // 얼굴 옆으로 내려오는 머리
    },
    back: (P, C) => P.ell([0, 0.98, -0.14], [0.385, 0.52, 0.26], C, { seg: [14, 8] }), // 등까지
  },
  hair_f4: {
    crown: (P, C) => {
      cap(P, [0, 1.3, -0.05], [0.375, 0.335, 0.345], C)
      P.ell([0, 1.67, -0.04], [0.17, 0.15, 0.17], C) // 동그란 번
    },
    fringe: (P, C) => {
      P.ell([-0.1, 1.45, 0.15], [0.22, 0.1, 0.18], C, { rot: [0, 0, 0.3] })
      P.ell([0.15, 1.45, 0.14], [0.2, 0.1, 0.18], C, { rot: [0, 0, -0.15] })
    },
    back: (P, C) => P.ell([0, 1.14, -0.2], [0.33, 0.19, 0.16], C),
  },
}

// ---------- 붐힐마을 캐릭터 후드 (2026-12) ----------
// 넥슨 붐힐마을 캐릭터처럼 머리를 감싸는 둥근 후드 + 앞을 비운 얼굴 패치 + 색색 귀 장식.
// 색(C)은 저장된 후드 색(hairColor), 얼굴(S)은 피부색이다. 아이템(모자 등)은 hairCrown 가림 규칙을 그대로 따른다.
const hoodBase = (extra = null) => ({
  faceLift: 0.05,
  crown: (P, C) => {
    P.ell([0, 1.255, -0.035], [0.398, 0.385, 0.372], C, { seg: [18, 12] })
    // 2026-12: 후드 정수리 하이라이트(퐁신한 광택) + 뒷면 이음선 + 가슴쪽 작은 물방울 엠블럼
    const CL = new THREE.Color(C).lerp(new THREE.Color('#ffffff'), 0.34).getStyle()
    P.ell([-0.1, 1.44, 0.02], [0.16, 0.055, 0.13], CL, { seg: [12, 6], outline: false, rot: [0, 0, 0.2] })
    P.ell([0, 1.2, -0.4], [0.012, 0.2, 0.02], CL, { seg: [4, 8], outline: false })
    P.ell([0, 1.34, 0.3], [0.052, 0.052, 0.03], CL, { seg: [8, 6] })
  },
  rim: (P, C) => {
    P.ell([0, 1.375, 0.175], [0.295, 0.07, 0.15], C) // 이마 덮개(앞머리 라인)
    P.ell([0, 0.99, -0.01], [0.285, 0.095, 0.265], C) // 목 둘레 깃
    // 얼굴 둘레 패딩(퀼팅) 고리: 작은 타원 알갱이를 둘레에 박아 둥글고 말랑한 후드 느낌을 준다
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.14 + (i / 8) * 0.72) // 얼굴 위쪽 둘레만(턱·볼은 비워 얼굴이 크게 보이게)
      const x = Math.cos(a) * 0.3
      const y = 1.21 + Math.sin(a) * 0.29
      P.ell([x, y, 0.185], [0.038, 0.038, 0.034], C, { seg: [6, 5] })
    }
  },
  back: (P, C) => P.ell([0, 1.16, -0.17], [0.318, 0.255, 0.19], C),
  ears: (P, C) => {
    for (const s of [-1, 1]) {
      P.ell([s * 0.372, 1.245, 0.0], [0.075, 0.135, 0.135], C, { seg: [8, 6] })
      P.ell([s * 0.398, 1.245, 0.02], [0.032, 0.055, 0.055], '#F7FBFF', { seg: [6, 4], outline: false })
    }
  },
  face: (P, S) => {
    P.ell([0, 1.205, 0.215], [0.255, 0.25, 0.135], S, { seg: [16, 10], tint: [{ dir: [0, -1, 0], color: TONE_SHADE || S, a: 0.15, b: 0.95, k: 0.4 }] })
  },
  extra,
})
let TONE_SHADE = null // 얼굴 패치 그늘 색(피부 그림자) — buildAvatar 가 채운다

const HOOD_BUILD = {
  dao: hoodBase((P, C) => {
    // 정수리 작은 물방울 꼭지
    P.ell([0, 1.63, -0.02], [0.075, 0.085, 0.075], C, { seg: [8, 6] })
  }),
  bazzi: hoodBase((P, C) => {
    // 머리 위로 솟은 뿔
    P.cone([0, 1.63, -0.03], 0.09, 0.24, C, [0.18, 0, 0], { outline: true })
  }),
  dizni: hoodBase((P, C) => {
    // 노란 솜털 세 갈래
    for (const [dx, dy] of [[-0.06, 0.16], [0, 0.22], [0.06, 0.16]]) P.ell([dx, 1.6 + dy * 0.1, -0.02], [0.045, 0.09, 0.045], C, { seg: [6, 5], rot: [0, 0, dx * 2] })
  }),
  marid: hoodBase((P, C) => {
    // 양옆 리본 묶음
    for (const s of [-1, 1]) {
      P.ell([s * 0.42, 1.16, -0.02], [0.10, 0.16, 0.10], C, { seg: [8, 6], rot: [0, 0, s * 0.25] })
      P.ell([s * 0.44, 1.34, 0.02], [0.07, 0.07, 0.06], '#FF7EB6', { seg: [6, 5] })
    }
  }),
  kephi: hoodBase((P, C) => {
    // 병아리 볏 + 부리
    P.cone([0, 1.66, -0.01], 0.07, 0.2, C, [0.1, 0, 0], { outline: true })
    P.cone([0, 1.16, 0.36], 0.055, 0.13, '#FF9F1C', [Math.PI / 2, 0, 0], { outline: true })
  }),
  uni: hoodBase((P, C) => {
    // 더듬이 한 가닥
    P.ell([0, 1.63, -0.03], [0.055, 0.12, 0.055], C, { seg: [6, 5], rot: [0.2, 0, 0] })
    P.ell([0, 1.72, 0.0], [0.065, 0.065, 0.065], '#FFD23F', { seg: [6, 5] })
  }),
}

// ---------- 얼굴 ----------
const EYE_COLOR = '#2B1E4A'
function eyeOpen(P, gender, brow, base = 0) {
  for (const s of [-1, 1]) {
    const yaw = s * 0.42, pitch = -0.02
    P.face(HEAD_E, yaw, pitch, [0.064, 0.084, 0.02], EYE_COLOR, { lift: base, seg: [8, 5] })
    P.face(HEAD_E, yaw - 0.07, pitch + 0.1, [0.026, 0.028, 0.012], '#FFFFFF', { lift: base + 0.035, seg: [6, 4] }) // 큰 하이라이트
    P.face(HEAD_E, yaw + 0.045, pitch - 0.1, [0.011, 0.011, 0.01], '#FFFFFF', { lift: base + 0.035, seg: [4, 3] }) // 작은 하이라이트
    if (gender === 'f') for (const k of [0, 1]) P.face(HEAD_E, s * (0.62 + k * 0.03), pitch + 0.1 + k * 0.1, [0.034, 0.007, 0.01], EYE_COLOR, { lift: 0.01, spin: s * (0.5 + k * 0.35), seg: [5, 3] }) // 속눈썹 2가닥
    // 눈썹
    const w = gender === 'f' ? 0.0065 : 0.0105
    const p = pt(HEAD_E, s * 0.42, 0.2, 0.003)
    P.arc(p, gender === 'f' ? 0.045 : 0.05, w, 1.2, brow, { rot: [-0.2, s * 0.42, 0], spin: Math.PI / 2 - 0.6 + s * 0.12, deco: true, seg: [3, 8] })
  }
}
function eyeClosed(P, base = 0) {
  for (const s of [-1, 1]) {
    const p = pt(HEAD_E, s * 0.42, -0.02, 0.003 + base)
    P.arc(p, 0.052, 0.0095, Math.PI, EYE_COLOR, { rot: [0.02, s * 0.42, 0], spin: 0, deco: true, seg: [3, 8] }) // ^^ (위로 볼록)
  }
}
function mouthSmile(P, base = 0) {
  const p = pt(HEAD_E, 0, -0.3, 0.003 + base)
  P.arc(p, 0.036, 0.0085, Math.PI, '#4A1826', { spin: Math.PI, rot: [0.3, 0, 0], deco: true, seg: [3, 8] })
}
function mouthWave(P, base = 0) {
  P.face(HEAD_E, 0, -0.3, [0.045, 0.034, 0.014], '#4A1826', { lift: base + 0.004, seg: [8, 5] })
  P.face(HEAD_E, 0, -0.34, [0.026, 0.014, 0.014], '#F28A92', { lift: base + 0.008, seg: [6, 4] })
}
function mouthHappy(P, base = 0) {
  P.face(HEAD_E, 0, -0.29, [0.055, 0.044, 0.014], '#4A1826', { lift: base + 0.004, seg: [8, 5] })
  P.face(HEAD_E, 0, -0.34, [0.034, 0.018, 0.014], '#F28A92', { lift: base + 0.008, seg: [6, 4] })
}

// ---------- 조립 ----------
// opts: { gender:'m'|'f', skin:1..6, hair:'hair_m1'.., hairColor:'brown'.., equipped } — equipped 는 M1 에서는 쓰지 않는다(아이템 조립은 avatarVisual 이 한다)
export function buildAvatar(opts = {}) {
  const gender = opts.gender === 'f' ? 'f' : 'm'
  const tone = SKIN_TONES.find((t) => t.id === opts.skin) || SKIN_TONES[DEFAULT_SKIN - 1]
  const style = HAIR_STYLES.find((h) => h.id === opts.hair) || HAIR_STYLES.find((h) => h.gender === gender)
  // 붐힐마을 캐릭터(look): 후드를 쓰고 몸 색(bodyColor)을 입는다. 팔·다리는 옷, 손·발은 장갑·신발 색
  const look = HOOD_BUILD[opts.look] ? opts.look : ''
  const hood = look ? HOOD_BUILD[look] : null
  // 후드 색은 그 캐릭터의 색(다오=파랑·배찌=빨강 …). 저장된 머리색이 비어 있거나 어긋나도 캐릭터 색으로 그린다
  const lookChar = look ? BOOMHILL_CHARS.find((c) => c.id === look) : null
  const hc = lookChar
    ? (HOOD_COLORS.find((c) => c.id === lookChar.hood) || { color: '#2F7BFF' }).color
    : (HAIR_COLORS.find((c) => c.id === opts.hairColor) || HAIR_COLORS[0]).color
  const S = tone.skin
  const SH = tone.shade
  const suit = typeof opts.bodyColor === 'string' && opts.bodyColor ? opts.bodyColor : lookChar ? (BODY_COLORS.find((c) => c.id === lookChar.suit) || { color: '#2F7BFF' }).color : '#F7F2E8'
  const suitShade = new THREE.Color(suit).multiplyScalar(0.78).getStyle()
  const LIMB = look ? suit : S
  const LIMB_SH = look ? suitShade : SH
  const GLOVE = look ? '#F7FBFF' : S
  const GLOVE_SH = look ? '#D7E4F2' : SH
  const FACE_LIFT = look ? hood.faceLift : 0
  TONE_SHADE = SH
  const parts = {}
  const root = new THREE.Group()
  root.name = 'avatar'
  const reg = (name, obj, parent = root) => {
    parts[name] = obj
    obj.name = name
    parent.add(obj)
    return obj
  }

  // 몸통 (달걀형 한 덩어리) + 기본 내의(긴 티) + 기본 반바지(허리 아래)
  const torso = reg('torso', new THREE.Group())
  const T = BODY.torso
  const torsoSkin = part('torsoSkin', (P) => P.ell(T.c, T.r, S, { seg: [10, 6], tint: shadeTint(SH), outline: false }))
  torso.add(torsoSkin)
  parts.torsoSkin = torsoSkin
  const underTop = part('underTop', (P) => P.ell(T.c, [T.r[0] * 1.045, T.r[1] * 1.045, T.r[2] * 1.05], look ? suit : '#F7F2E8', { seg: [16, 10], tint: [{ dir: [0, -1, 0], color: look ? suitShade : '#D9D2C4', a: 0.1, b: 0.9, k: 0.6 }] }))
  torso.add(underTop)
  parts.underTop = underTop
  const underBottom = part('underBottom', (P) => {
    const C = look ? suit : '#BFD3EE'
    const C2 = look ? suitShade : '#9DB4D6'
    P.ell([0, 0.4, 0], [0.235, 0.12, 0.215], C, { seg: [12, 6], tint: [{ dir: [0, -1, 0], color: C2, a: 0.1, b: 0.9, k: 0.6 }] })
    for (const s of [-1, 1]) P.ell([s * BODY.hip[0], 0.34, 0], [0.128, 0.125, 0.128], C, { seg: [8, 6], tint: [{ dir: [0, -1, 0], color: C2, a: 0.1, b: 0.9, k: 0.6 }] })
  })
  torso.add(underBottom)
  parts.underBottom = underBottom

  // 다리 + 발(맨발: 신발 아이템이 없을 때 피부색 둥근 발)
  for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
    const leg = reg(`leg${side}`, new THREE.Group())
    leg.position.set(s * BODY.hip[0], BODY.hip[1], 0)
    leg.add(part(`legSkin${side}`, (P) => P.arm([0, 0, 0], [0, -0.2, 0.005], 0.103, LIMB, { rEnd: 0.098, bulge: 0.04, tint: shadeTint(LIMB_SH), RAD: 8, M: 1 })))
    const foot = part(`foot${side}`, (P) => P.ell([0, -0.335, 0.045], [0.112, 0.07, 0.15], look ? GLOVE : S, { seg: [8, 5], tint: shadeTint(look ? GLOVE_SH : SH) }))
    reg(`foot${side}`, foot, leg)
  }

  // 팔 + 손 (끝이 둥근 벙어리 손, 손가락 없음). 팔 그룹의 원점 = 어깨 (손 흔들기는 이 그룹 회전)
  for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
    const arm = reg(`arm${side}`, new THREE.Group())
    arm.position.set(s * BODY.shoulder[0], BODY.shoulder[1], 0)
    arm.add(part(`armSkin${side}`, (P) => P.arm([0, 0, 0], [s * 0.03, -0.27, 0.025], 0.078, LIMB, { rEnd: 0.07, bulge: 0.05, tint: shadeTint(LIMB_SH), RAD: 8, M: 2 })))
    const hand = part(`hand${side}`, (P) => {
      P.ell([s * 0.035, -0.325, 0.03], [0.083, 0.09, 0.08], look ? GLOVE : S, { seg: [8, 5], tint: shadeTint(look ? GLOVE_SH : SH) })
      P.ell([s * -0.03, -0.31, 0.085], [0.036, 0.05, 0.036], look ? GLOVE : S, { seg: [6, 4], outline: false, rot: [0.4, 0, 0] }) // 엄지(안쪽 앞)
    })
    reg(`hand${side}`, hand, arm)
  }

  // 머리 (두개골 + 귀 + 코점 + 볼터치 + 눈썹) / 눈 / 입 / 머리카락 4부분
  const head = reg('head', new THREE.Group())
  head.add(
    part('skull', (P) => {
      P.ell(HE.c, HE.r, S, { seg: [18, 12], tint: [{ dir: [0, -1, 0.2], color: SH, a: 0.2, b: 0.95, k: 0.55 }] })
      for (const s of [-1, 1]) P.ell([s * 0.35, 1.2, -0.01], [0.05, 0.07, 0.04], S, { seg: [6, 4], outline: false, tint: shadeTint(SH) }) // 귀
      for (const s of [-1, 1]) { // 볼터치 (바깥 번짐 + 안쪽 진하게, 작은 타원 2개)
        P.face(HEAD_E, s * 0.66, -0.2, [0.066, 0.043, 0.012], new THREE.Color(tone.cheek).lerp(new THREE.Color(S), gender === 'f' ? 0.45 : 0.6), { lift: 0.004, seg: [8, 5] })
        P.face(HEAD_E, s * 0.66, -0.2, [0.04, 0.026, 0.012], new THREE.Color(tone.cheek).lerp(new THREE.Color(S), gender === 'f' ? 0.1 : 0.25), { lift: 0.008, seg: [6, 4] })
      }
    }),
  )
  parts.skull = head.children[0]
  const face = reg('face', new THREE.Group(), head)
  reg('eyesOpen', part('eyesOpen', (P) => eyeOpen(P, gender, hc, FACE_LIFT)), face)
  reg('eyesClosed', part('eyesClosed', (P) => eyeClosed(P, FACE_LIFT)), face)
  reg('mouthSmile', part('mouthSmile', (P) => mouthSmile(P, FACE_LIFT)), face)
  reg('mouthWave', part('mouthWave', (P) => mouthWave(P, FACE_LIFT)), face)
  reg('mouthHappy', part('mouthHappy', (P) => mouthHappy(P, FACE_LIFT)), face)

  if (look) {
    // 후드: 얼굴 앞을 비운 덮개(정수리·옆·뒤) + 얼굴 피부 패치 + 색색 귀 장식
    // 모자 아이템이 'hairCrown'을 가리므로, 후드 본체(덮개·뒤)는 hairBack 에 둬서 모자를 써도 후드가 남는다.
    reg('hairCrown', part('hairCrown', (P) => hood.rim(P, hc), { hair: true }), head)
    reg('hairFringe', part('hairFringe', (P) => hood.rim(P, hc), { hair: true }), head)
    reg('hairBack', part('hairBack', (P) => { hood.crown(P, hc); hood.back(P, hc) }, { hair: true }), head)
    reg('hairTails', part('hairTails', (P) => hood.ears(P, hc), { hair: true }), head)
    reg('facePatch', part('facePatch', (P) => hood.face(P, S, SH), { }), head)
  } else {
    const H = HAIR_BUILD[style.id]
    reg('hairCrown', part('hairCrown', (P) => H.crown(P, hc), { hair: true }), head)
    reg('hairFringe', part('hairFringe', (P) => H.fringe(P, hc), { hair: true }), head)
    reg('hairBack', part('hairBack', (P) => H.back(P, hc), { hair: true }), head)
    if (H.tails) reg('hairTails', part('hairTails', (P) => H.tails(P, hc), { hair: true }), head)
  }

  // 아이템이 붙는 빈 그룹 (머리 위 / 얼굴 앞)
  reg('headTop', new THREE.Group(), head)
  reg('faceFront', new THREE.Group(), head)

  root.userData = { parts, gender, skin: tone.id, hair: style.id, hairColor: hc, look, bodyColor: look ? suit : '', expression: 'smile', blink: false }
  setExpression(root, 'smile')
  return root
}

// ---------- 가림 · 표정 · 포즈 ----------
export function setPartVisible(avatar, name, visible) {
  const o = avatar.userData.parts[name]
  if (o) o.visible = !!visible
}

// 가림 규칙(기획서 7-2): covers 목록에 있는 부위를 숨기고 나머지 가림 대상은 다시 보인다
export const COVERABLE = ['hairCrown', 'hairFringe', 'hairBack', 'hairTails', 'underTop', 'underBottom', 'handL', 'handR', 'footL', 'footR']
const COVER_ALIAS = { hairFringeTop: 'hairFringe', bottom: 'underBottom', top: 'underTop', shoes: ['footL', 'footR'], gloves: ['handL', 'handR'] }
export function applyCovers(avatar, covers = []) {
  for (const n of COVERABLE) setPartVisible(avatar, n, true)
  for (const c of covers) {
    const t = COVER_ALIAS[c] || c
    for (const n of Array.isArray(t) ? t : [t]) setPartVisible(avatar, n, false)
  }
}

// 표정: 'smile'(기본) | 'happy'(^^ 활짝) | 'wave'(손 흔들기용 벌린 입)
export function setExpression(avatar, expr) {
  const u = avatar.userData
  u.expression = expr
  const P = u.parts
  // 2026-12-03: 공식 GLB 몸(얼굴은 텍스처)에는 코드 눈·입이 없다 → 있는 것만 바꾼다
  if (P.mouthSmile) P.mouthSmile.visible = expr === 'smile'
  if (P.mouthHappy) P.mouthHappy.visible = expr === 'happy'
  if (P.mouthWave) P.mouthWave.visible = expr === 'wave'
  syncEyes(avatar)
}
export function setBlink(avatar, on) {
  avatar.userData.blink = !!on
  syncEyes(avatar)
}
function syncEyes(avatar) {
  const u = avatar.userData
  const closed = u.expression === 'happy' || u.blink
  if (u.parts.eyesOpen) u.parts.eyesOpen.visible = !closed
  if (u.parts.eyesClosed) u.parts.eyesClosed.visible = closed
}

// 손 흔들기: t 초 (0 = 팔 내림 → 0.3초에 올림 → 흔듦). 오른팔(-x)을 든다
export function poseWave(avatar, t) {
  const arm = avatar.userData.parts.armR
  if (!arm) return // GLB 몸: 팔 뼈 자세는 avatarGlb 의 wave() 가 맡는다
  if (t < 0) { arm.rotation.set(0, 0, 0); return }
  const up = Math.min(1, t / 0.3)
  const e = up * up * (3 - 2 * up)
  arm.rotation.z = -2.45 * e + Math.sin(t * 11) * 0.28 * e
  arm.rotation.x = 0
}
// 숨쉬기: phase 0..1 반복 (몸통 세로 1.00→1.03, 가로 1.00→0.99). 머리·팔은 몸통 위로 같이 오른다
export function poseBreath(avatar, phase) {
  const s = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)
  const P = avatar.userData.parts
  if (!P.torso) return // GLB 몸
  const sy = 1 + 0.03 * s
  P.torso.scale.set(1 - 0.01 * s, sy, 1 - 0.01 * s)
  P.torso.position.y = 0.3 * (1 - sy)
  const rise = 0.9 * 0.03 * s - 0.0 // 몸통 위쪽(y≈0.92)이 올라간 만큼
  P.head.position.y = rise - 0.0
  P.armL.position.y = BODY.shoulder[1] + 0.5 * 0.03 * s
  P.armR.position.y = BODY.shoulder[1] + 0.5 * 0.03 * s
}

// 삼각형 수 (본체 메시 / 외곽선 메시 따로, 보이는 것만)
export function countTriangles(avatar) {
  let body = 0, line = 0
  avatar.traverse((o) => {
    if (!o.isMesh || !o.geometry) return
    for (let p = o; p; p = p.parent) if (!p.visible) return
    const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3
    if (o.material === MAT?.outline) line += n
    else body += n
  })
  return { body, line }
}

export function disposeAvatar(avatar) {
  avatar.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose() // 재질은 공용이라 해제하지 않는다 (disposeAvatarMaterials 로 따로)
  })
  avatar.removeFromParent()
}
