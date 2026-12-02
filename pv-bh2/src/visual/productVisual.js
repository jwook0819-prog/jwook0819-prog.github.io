// 상품(봉제 인형) 보이는 모양 — 코드로 만든 토이 모델 + 인스턴싱.
// 종류마다 부품(구·타원체·고리)을 정점 색으로 칠해 하나의 지오메트리로 합치고, InstancedMesh 로 그린다.
//  · 본체: 소재별 재질(MeshPhysicalMaterial + 절차 질감 셰이더, 종류(id)당 1개 — MATERIAL_BY_ID) → 종류당 그리기 1회(+그림자 1회)
//  · 외곽선: 같은 실루엣을 법선 방향으로 조금 부풀려 뒷면만 몸 색을 어둡게 그리는 솜털 후광(inverted hull) → 종류당 1회 (그래픽 "낮음"에서 끔)
// 얼굴(눈·하이라이트·볼터치·입)은 작은 타원체·고리 메시를 머리 표면에 붙인다(텍스처 0장).
// 물리(충돌체)는 products.js 그대로, 이 파일은 물리 물체 위치를 따라 그리기만 한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { PRODUCT_TYPES, PRODUCT_IDS } from '../products.js'
import { PRODUCT_VISUAL_K } from '../config.js'
import { BUILDERS_KOREA } from './buildersKorea.js'
import { BUILDERS_JAPAN } from './buildersJapan.js'
import { BUILDERS_FRANCE } from './products_france_visual.js'
import { BUILDERS_USA } from './products_usa_visual.js'
import { BUILDERS_BRAZIL } from './products_brazil_visual.js'
import { BUILDERS_AUSTRALIA } from './products_australia_visual.js'
import { BUILDERS_NEWZEALAND } from './products_newzealand_visual.js'
import { BUILDERS_CANADA } from './products_canada_visual.js'
import { BUILDERS_BOOMHILL } from './buildersBoomhill.js?v=2'
import { createBoomhillGlbSystem, isBoomhillGlb } from './boomhillGlb.js'
import { createKeyringSystem, makeStaticKeyring } from './keyringSim.js'

// ---------- 부품 조립 도구 ----------
const Z = new THREE.Vector3(0, 0, 1)
export function makeParts() {
  const body = [] // 외곽선을 그릴 실루엣 부품
  const all = [] // 전체 부품
  const tmpColor = new THREE.Color()
  function push(geo, color, m, outline) {
    const g = geo.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(m)
    tmpColor.set(color)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    all.push(g)
    if (outline) body.push(g)
  }
  const mat = (pos, quat, scale) => new THREE.Matrix4().compose(pos, quat, scale)
  // 삼각형 수를 줄이기 위해 구 분할을 낮췄다 (인형 57개 × 부품 20여 개 × 그림자·외곽선 패스). 작은 부품은 더 낮게
  const SPHERE = new THREE.SphereGeometry(1, 16, 12)
  const SMALL = new THREE.SphereGeometry(1, 8, 6)
  return {
    // 타원체: c = 중심, r = [x,y,z] 반지름, rot = [x,y,z] 오일러
    ell(c, r, color, { rot = [0, 0, 0], outline = true, small = false } = {}) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      push(small || Math.max(...r) < 0.1 ? SMALL : SPHERE, color, mat(new THREE.Vector3(...c), q, new THREE.Vector3(...r)), outline)
    },
    // 머리 표면에 붙는 납작한 부품 (눈·볼·하이라이트). head = {c, r}, yaw = 좌우(+ = 인형의 왼쪽=화면 오른쪽), pitch = 위아래
    face(head, yaw, pitch, r, color, { lift = 0, spin = 0 } = {}) {
      const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      const pos = new THREE.Vector3(...head.c).add(new THREE.Vector3(d.x * head.r[0], d.y * head.r[1], d.z * head.r[2]).multiplyScalar(0.985 + lift))
      const q = new THREE.Quaternion().setFromUnitVectors(Z, d).multiply(new THREE.Quaternion().setFromAxisAngle(Z, spin))
      push(SMALL, color, mat(pos, q, new THREE.Vector3(...r)), false)
    },
    // 고리 일부 (입 ω, 초승달, 반달 무늬). arc = 호 길이(rad), spin = 고리 평면 안 회전
    arc(c, R, tube, arcLen, color, { rot = [0, 0, 0], spin = 0, scale = [1, 1, 1] } = {}) {
      const g = new THREE.TorusGeometry(R, tube, 6, 18, arcLen)
      g.rotateZ(spin)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      push(g, color, mat(new THREE.Vector3(...c), q, new THREE.Vector3(...scale)), false)
    },
    cone(c, r, h, color, rot) {
      const g = new THREE.ConeGeometry(r, h, 10)
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))
      push(g, color, mat(new THREE.Vector3(...c), q, new THREE.Vector3(1, 1, 1)), true)
    },
    build() {
      return { geo: mergeGeometries(all), outline: mergeGeometries(body) }
    },
  }
}


const BUILDERS = { ...BUILDERS_KOREA, ...BUILDERS_JAPAN, ...BUILDERS_FRANCE, ...BUILDERS_USA, ...BUILDERS_BRAZIL, ...BUILDERS_AUSTRALIA, ...BUILDERS_NEWZEALAND, ...BUILDERS_CANADA, ...BUILDERS_BOOMHILL }

// ---------- 재질 (소재별 · 절차 생성 질감) ----------
// 모든 소재가 같은 셰이더(MeshPhysicalMaterial + onBeforeCompile)를 쓰고 값만 uniform 으로 다르게 준다 → 소재가 달라도 프로그램은 sheen/clearcoat 켬·끔 조합(최대 4개)뿐.
// 질감은 오브젝트 로컬 좌표(position) 노이즈라 정점 속성(position/normal/color)만 쓴다. 멀리·작게 그릴 때는 fwidth 로 자동 페이드(모아레 방지).
// FX uniform(0/1): 그래픽 "낮음"에서 노이즈·범프·림·발광을 끈다(재컴파일 없이). 하단 어둡게만 남는다. 썸네일·도감 뷰어는 항상 1
const FX_ON = { value: 1 }
const FX_GAME = { value: 1 } // 게임 본 화면용. renderView.applyQuality 가 setProductFx 로 바꾼다
export function setProductFx(on) {
  FX_GAME.value = on ? 1 : 0
}

// kind: 0 없음 · 1 fuzz(솜털) · 2 weave(직조) · 3 grain(합성피혁) · 4 baked(구운 빵) · 5 peel(귤피)
// F 질감 주파수 · tint 밝기 변동(±) · bump 범프 · rim/rimP 림 라이트 · glow 발광(속살 비침) · bot 하단 어둡게 · line={w 두께, mul 몸 색 배율, th 털 끝 discard 문턱(0=없음), spf 털 주파수}
const CT = { kind: 2, F: 110, tint: 0.1, bump: 0.0016, rim: 0.25, rimP: 2, bot: 0.14, roughness: 0.92, sheen: 0.7, sheenRoughness: 0.45 }
const MAT_PROFILES = {
  // 봉제 기본 = 시안 A 짧은 솜털(미니 플러시). 털 긴 종은 plushLong(시안 B 모헤어)로 바꿔 쓸 수 있다 (기본 배정은 없음)
  plush: { kind: 1, F: 40, tint: 0.1, bump: 0.0035, rim: 0.14, rimP: 2.2, bot: 0.16, roughness: 0.92, sheen: 0.55, sheenRoughness: 0.4, sheenColor: [0.85, 0.8, 0.78], line: { w: 0.016, mix: 0.1, th: 0.14, spf: 110 } },
  plushLong: { kind: 1, F: 30, tint: 0.13, bump: 0.005, rim: 0.45, rimP: 1.8, bot: 0.2, roughness: 1, sheen: 1.7, sheenRoughness: 0.25, sheenColor: [1, 0.96, 0.9], line: { w: 0.02, mix: 0.14, th: 0.3, spf: 70 } },
  // 광택 젤리(송편): clearcoat + 림 + 발광. transmission 은 쓰지 않는다(추가 렌더 패스)
  jelly: { kind: 0, rim: 0.4, rimP: 1.6, glow: 0.12, bot: 0.05, roughness: 0.3, sheen: 0.3, sheenRoughness: 0.5, sheenColor: [1, 0.9, 0.9], clearcoat: 1, clearcoatRoughness: 0.12, line: { w: 0.01, mix: 0.08 } },
  // 매트 실리콘(모찌): 분칠 같은 귤피 + 림
  silicone: { kind: 5, F: 70, tint: 0.035, bump: 0.001, rim: 0.25, rimP: 2, glow: 0.05, bot: 0.07, roughness: 0.7, sheen: 0.8, sheenRoughness: 0.55, sheenColor: [1, 0.95, 0.95], line: { w: 0.01, mix: 0.08 } },
  // 공단 직조(복주머니)
  satin: { kind: 2, F: 130, tint: 0.08, bump: 0.0012, rim: 0.3, rimP: 2, bot: 0.1, roughness: 0.42, sheen: 1.4, sheenRoughness: 0.3, sheenColor: [1, 0.8, 0.75], line: { w: 0.014, mix: 0.08 } },
  // 면 직물(파인애플)
  cotton: { ...CT, sheenColor: [1, 0.95, 0.7], line: { w: 0.015, mix: 0.08 } },
  // 레진 광택(마카롱·마카롱 탑): 노이즈 없음, clearcoat
  resin: { kind: 0, rim: 0.15, rimP: 2.5, bot: 0.08, roughness: 0.28, sheen: 0, clearcoat: 1, clearcoatRoughness: 0.1, line: { w: 0.014, mix: 0.08 } },
  // 구운 빵(크루아상·바게트·팝콘·핫도그): 덩어리 노이즈 3옥타브, 밝기 ±10%, 하단 어둡게
  baked: { kind: 4, F: 70, tint: 0.2, bump: 0.005, rim: 0.1, rimP: 2.5, bot: 0.2, roughness: 0.85, sheen: 0, clearcoat: 0.12, clearcoatRoughness: 0.6, line: { w: 0.015, mix: 0.08 } },
  // 합성피혁(축구공·야구공): 알갱이 + 약한 clearcoat. (봉제선 홈은 재질로 안 되어 제외)
  leather: { kind: 3, F: 60, tint: 0.06, bump: 0.0018, rim: 0.1, rimP: 2.5, bot: 0.1, roughness: 0.55, sheen: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, line: { w: 0.014, mix: 0.08 } },
  // 칠기 광택(오뚝이)
  lacquer: { kind: 5, F: 90, tint: 0.03, bump: 0.0012, rim: 0.12, rimP: 2.5, bot: 0.1, roughness: 0.45, sheen: 0, clearcoat: 0.9, clearcoatRoughness: 0.18, line: { w: 0.016, mix: 0.08 } },
}

// 종류(id) → 소재. 근거는 인형_질감모양_개선제안.md 1-2, 대표 승인(2026-10-20). 목록에 없는 id 는 plush
const MATERIAL_BY_ID = {
  // 봉제인형(동물·물고기) = plush
  mongle: 'plush', rabbit: 'plush', magpie: 'plush', tiger: 'plush',
  fox: 'plush', tanuki: 'plush', koi: 'plush', neko: 'plush',
  bulldog: 'plush', rooster: 'plush',
  bison: 'plush', astrobear: 'plush', eagle: 'plush',
  toucan: 'plush', sloth: 'plush', capybara: 'plush', parrot: 'plush',
  koala: 'plush', quokka: 'plush', kookaburra: 'plush', platypus: 'plush', kangaroo: 'plush', wombat: 'plush', // 호주
  sheep: 'plush', penguin: 'plush', tuatara: 'plush', kakapo: 'plush', kiwibird: 'plush', kiwifruit: 'plush', // 뉴질랜드
  moose: 'plush', polarbear: 'plush', logbeaver: 'plush', chickadee: 'plush', poutine: 'baked', maplesyrup: 'satin', // 캐나다 (퍽은 매트 실리콘, 푸틴 컵은 구운 질감, 시럽 병 키링은 공단)
  // 말랑이: 송편 = 광택 젤리, 모찌 = 매트 실리콘
  songpyeon: 'jelly', mochi: 'silicone',
  // 키링·공: 복주머니 = 공단, 마카롱 = 레진, 축구공·야구공 = 합성피혁
  bokju: 'satin', macaron: 'resin', soccerball: 'leather', baseball: 'leather',
  // 마카롱 탑(보스) = 마카롱과 같은 레진 광택. 핫도그(빵 소시지 키링) = 구운 빵
  macatower: 'resin', hotdog: 'baked',
  // 쿠션·음식: 바게트는 "음식 캐릭터 봉제"지만 소재가 빵이라 baked
  croissant: 'baked', baguette: 'baked', popcorn: 'baked', pineapple: 'cotton',
  // 오뚝이
  daruma: 'lacquer',
}
function profileOf(id) {
  return MAT_PROFILES[MATERIAL_BY_ID[id] || 'plush']
}

// 공통 GLSL: 해시 값 노이즈
const GLSL_NOISE = `
varying vec3 vLoc;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`
const GLSL_SURF = `
uniform float uFx, uKind, uF, uTint, uBump, uRim, uRimP, uGlow, uBot, uH;
float surfH(vec3 p){
  vec3 q=p*uF;
  if(uKind<.5) return .5;
  if(uKind<1.5) return vn(q)*.6+vn(q*2.3+7.)*.4;
  if(uKind<2.5){float w=sin(q.x)*sin(q.y)+sin(q.y)*sin(q.z)+sin(q.z)*sin(q.x);return w*.16+.5+(vn(q*.5)-.5)*.35;}
  if(uKind<3.5){float n=vn(q);float r=1.-abs(n*2.-1.);return r*.65+vn(q*2.1+3.)*.35;}
  if(uKind<4.5) return vn(q*.45)*.4+vn(q)*.4+vn(q*2.7)*.2;
  return vn(q)*.7+vn(q*2.2)*.3;
}
`

// 종류(id)별 본체 재질. fx: {value} FX 스위치(게임 화면은 FX_GAME, 썸네일·뷰어는 항상 켬)
function bodyMaterialFor(id, fx = FX_ON) {
  const P = profileOf(id)
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0,
    roughness: P.roughness,
    sheen: P.sheen || 0,
    sheenRoughness: P.sheenRoughness ?? 0.4,
    sheenColor: new THREE.Color(...(P.sheenColor || [0.95, 0.9, 0.85])),
    clearcoat: P.clearcoat || 0,
    clearcoatRoughness: P.clearcoatRoughness ?? 0.3,
  })
  const U = {
    uFx: fx,
    uKind: { value: P.kind || 0 },
    uF: { value: P.F || 40 },
    uTint: { value: P.tint || 0 },
    uBump: { value: P.bump || 0 },
    uRim: { value: P.rim || 0 },
    uRimP: { value: P.rimP || 2 },
    uGlow: { value: P.glow || 0 },
    uBot: { value: P.bot || 0 },
    uH: { value: PRODUCT_TYPES[id].top || 1 }, // 하단 어둡게 범위 = 키
  }
  m.customProgramCacheKey = () => 'doll-body-v1' // 모든 소재가 한 프로그램을 나눠 쓴다 (값은 uniform)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_NOISE}${GLSL_SURF}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float hh_ = .5, fade_ = 0.;
  if (uFx > .5) {
    fade_ = 1. - smoothstep(.4, 1., length(fwidth(vLoc * uF)));
    hh_ = surfH(vLoc);
    diffuseColor.rgb *= 1. + (hh_ - .5) * uTint * fade_;
  }
  diffuseColor.rgb *= mix(1. - uBot, 1., smoothstep(0., uH * .55, vLoc.y));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  if (uFx > .5 && uBump > 0.) {
    vec3 sX=dFdx(vViewPosition), sY=dFdy(vViewPosition); vec3 R1=cross(sY,normal), R2=cross(normal,sX); float det=dot(sX,R1);
    vec3 gr=sign(det)*(dFdx(hh_)*R1+dFdy(hh_)*R2);
    normal=normalize(abs(det)*normal-gr*uBump*fade_);
  }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uFx > .5) { float nv_=saturate(dot(normal,normalize(vViewPosition))); outgoingLight += diffuseColor.rgb*(uRim*pow(1.-nv_,uRimP)+uGlow); }
  #include <opaque_fragment>`,
      )
  }
  return m
}

// 외곽선 = 솜털 후광: 같은 실루엣을 법선 방향으로 w 만큼 부풀려 뒷면만, 진한 보라(#2B1E4A 계열)에 몸 색(x mul)을 mix 비율만큼 섞어 그린다(밝은 몸도 경계가 또렷하게). th>0 이면 로컬 노이즈가 문턱보다 낮은 점을 버려 털 끝처럼 성기게
function outlineMaterialFor(id, fx = FX_ON) {
  const L = profileOf(id).line
  const g = L.mul ?? 1
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(g, g, g), vertexColors: true, side: THREE.BackSide })
  const U = { uW: { value: L.w }, uTh: { value: L.th || 0 }, uSpf: { value: L.spf || 110 }, uMix: { value: L.mix ?? 1 } }
  m.customProgramCacheKey = () => 'doll-line-v1'
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;\nuniform float uW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;\ntransformed += normalize(normal) * uW;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_NOISE}uniform float uTh, uSpf, uMix;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  diffuseColor.rgb = mix(vec3(.022, .012, .06), diffuseColor.rgb, uMix);
  if (uTh > 0.) { float sp_ = vn(vLoc*uSpf)*.65 + vn(vLoc*uSpf*2.1)*.35; if (sp_ < uTh) discard; }`,
      )
  }
  return m
}

// 종류별 모델 (한 번만 만든다)
let MODELS = null
function models() {
  if (MODELS) return MODELS
  MODELS = {}
  for (const id of PRODUCT_IDS) MODELS[id] = BUILDERS[id]()
  return MODELS
}

// 1-1 스테이지 인형 3종(몽글곰·달토끼·까봉이) 정점 단위 국소 솜털 물리 변형 함수
const _dollQ = new THREE.Quaternion()
const _invDollQ = new THREE.Quaternion()
const _fQ = new THREE.Quaternion()

function distToSegment(px, py, pz, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z
  const apx = px - a.x, apy = py - a.y, apz = pz - a.z
  const len2 = abx * abx + aby * aby + abz * abz
  if (len2 === 0) return Math.hypot(apx, apy, apz)
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / len2))
  const projX = a.x + t * abx
  const projY = a.y + t * aby
  const projZ = a.z + t * abz
  return Math.hypot(px - projX, py - projY, pz - projZ)
}

function applyPlushSoftPinch(dollConfig, pinchAmount, claw, activeDoll, kdt = 0.016) {
  const { geo, origPos, outlineGeo, origOutlinePos } = dollConfig
  const pos = geo.attributes.position
  const count = pos.count
  const pArr = pos.array

  if (!activeDoll || !claw || !claw.fingers || claw.fingers.length === 0) return

  // contactWeight 부드러운 쿠션 보간 (접촉 시 팍 튀면서 빨려 들어가는 현상 원천 차단)
  const isGripActive = activeDoll.pinchTarget || activeDoll.isGripLocked
  const targetWeight = isGripActive ? 1.0 : 0.0
  activeDoll.contactWeight = (activeDoll.contactWeight || 0) + (targetWeight - (activeDoll.contactWeight || 0)) * Math.min(1.0, kdt * 11.0)
  const smoothFactor = activeDoll.contactWeight

  // 1. 집게 발톱들의 실제 3D 월드 좌표를 인형 로컬 좌표계로 역변환하여 국소 접촉 선분을 산출
  // 닫기 중에는 실시간 오므라듦을 반영하고, 닫힘이 끝난 시점(hold, ascend, carry)에서만 접촉점을 동결해 물리 진동 플리커를 막는다!
  const shouldLock = activeDoll.isGripLocked
  if (!shouldLock || !activeDoll.lockedContactSegments) {
    const dollPos = activeDoll.body.translation()
    const dollRot = activeDoll.body.rotation()
    _dollQ.set(dollRot.x, dollRot.y, dollRot.z, dollRot.w)
    _invDollQ.copy(_dollQ).invert()

    const segs = []
    for (const f of claw.fingers) {
      const fp = f.body.translation()
      const fq = f.body.rotation()
      _fQ.set(fq.x, fq.y, fq.z, fq.w)

      // f.points[4] = 발톱 끝점([-0.156, -1.716]), f.points[3] = 하부 안쪽 패드([0.091, -1.456])
      const pTip = f.points && f.points.length >= 5 ? f.points[4] : { x: 0, y: -1.7, z: 0 }
      const pPad = f.points && f.points.length >= 4 ? f.points[3] : pTip

      const wTip = new THREE.Vector3(pTip.x, pTip.y, pTip.z).applyQuaternion(_fQ).add(fp)
      const wPad = new THREE.Vector3(pPad.x, pPad.y, pPad.z).applyQuaternion(_fQ).add(fp)

      // 인형 로컬 좌표계로 역변환
      wTip.sub(dollPos).applyQuaternion(_invDollQ)
      wPad.sub(dollPos).applyQuaternion(_invDollQ)

      segs.push({ a: wPad, b: wTip })
    }
    if (shouldLock) {
      activeDoll.lockedContactSegments = segs
    } else {
      activeDoll.currentContactSegments = segs
    }
  }

  const segments = activeDoll.lockedContactSegments || activeDoll.currentContactSegments || []
  const touchRadius = 0.22 // 발톱 선분 주변 3D 접촉 영향 반경 (22cm)

  // 2. 모든 정점에 대해 집게 선분과의 실제 3D 유클리드 거리 판정
  for (let i = 0; i < count; i++) {
    const idx = i * 3
    const ox = origPos[idx]
    const oy = origPos[idx + 1]
    const oz = origPos[idx + 2]

    let minDist = Infinity
    for (const seg of segments) {
      const d = distToSegment(ox, oy, oz, seg.a, seg.b)
      if (d < minDist) minDist = d
    }

    // 발톱 접촉 반경 밖인 정점(배, 얼굴, 귀, 다리 등)은 0.1mm의 왜곡도 없이 100% 원형 유지!
    if (minDist >= touchRadius) {
      pArr[idx] = ox
      pArr[idx + 1] = oy
      pArr[idx + 2] = oz
      continue
    }

    // 접촉 반경 안쪽만 부드러운 코사인 곡면으로 깊숙이 42% 파고듦 (확실하고 푹신한 파임)
    const factor = Math.cos((minDist / touchRadius) * (Math.PI * 0.5))
    const indent = factor * factor * 0.42 * pinchAmount * smoothFactor

    pArr[idx] = ox * (1.0 - indent)
    pArr[idx + 1] = oy * (1.0 - indent)
    pArr[idx + 2] = oz * (1.0 - indent)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()

  if (outlineGeo) {
    const lPos = outlineGeo.attributes.position
    const lCount = lPos.count
    const lArr = lPos.array
    for (let i = 0; i < lCount; i++) {
      const idx = i * 3
      const ox = origOutlinePos[idx]
      const oy = origOutlinePos[idx + 1]
      const oz = origOutlinePos[idx + 2]

      let minDist = Infinity
      for (const seg of segments) {
        const d = distToSegment(ox, oy, oz, seg.a, seg.b)
        if (d < minDist) minDist = d
      }

      if (minDist >= touchRadius) {
        lArr[idx] = ox
        lArr[idx + 1] = oy
        lArr[idx + 2] = oz
        continue
      }

      const factor = Math.cos((minDist / touchRadius) * (Math.PI * 0.5))
      const indent = factor * factor * 0.42 * pinchAmount

      lArr[idx] = ox * (1.0 - indent)
      lArr[idx + 1] = oy * (1.0 - indent)
      lArr[idx + 2] = oz * (1.0 - indent)
    }
    lPos.needsUpdate = true
  }
}

// scene 에 종류별 InstancedMesh(본체 + 외곽선)를 만든다. maxCount: 종류별 최대 개수
export function createProductVisual(scene, maxCount) {
  const M = models()
  const mats = [] // 종류별 본체·외곽선 재질 (dispose 용)
  const meshes = {}
  for (const id of PRODUCT_IDS) {
    const n = Math.max(1, maxCount[id] || 0)
    const body = bodyMaterialFor(id, FX_GAME)
    const outline = outlineMaterialFor(id, FX_GAME)
    mats.push(body, outline)
    const main = new THREE.InstancedMesh(M[id].geo, body, n)
    main.castShadow = true
    main.receiveShadow = true
    main.frustumCulled = false // 인스턴스가 상자 안을 돌아다니므로 경계 계산 생략
    main.count = 0
    main.visible = false // 개수 0 → 숨김 (update 가 늘면 켠다)
    const line = new THREE.InstancedMesh(M[id].outline, outline, n)
    line.instanceMatrix = main.instanceMatrix // 같은 위치 버퍼를 같이 쓴다
    line.frustumCulled = false
    line.count = 0
    line.visible = false
    line.userData.hasItems = false
    line.userData.highOnly = true // 그래픽 "낮음"에서 숨김 (renderView.applyQuality)
    main.name = `product-${id}`
    scene.add(main, line)
    meshes[id] = { main, line }
  }

  const keyrings = createKeyringSystem(scene, M, PRODUCT_IDS, maxCount)
  const boomhillGlb = createBoomhillGlbSystem(scene)
  const m4 = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const scl = new THREE.Vector3()

  // 전체 인형(48종) 공용 정점 단위 솜털 물리 지오메트리 온디맨드 캐시
  const softDollGeos = {}
  function getSoftDollGeo(id) {
    if (!softDollGeos[id] && M[id]) {
      const g = M[id].geo.clone()
      const orig = new Float32Array(g.attributes.position.array)
      const outlineG = M[id].outline.clone()
      const origOutline = new Float32Array(outlineG.attributes.position.array)
      softDollGeos[id] = {
        geo: g,
        origPos: orig,
        outlineGeo: outlineG,
        origOutlinePos: origOutline,
      }
    }
    return softDollGeos[id]
  }

  // 집게에 잡힌 인형 전용 정점 핀치 메쉬 (인스턴스 분리 렌더러)
  const heldMesh = new THREE.Mesh()
  heldMesh.castShadow = true
  heldMesh.receiveShadow = true
  heldMesh.frustumCulled = false
  heldMesh.visible = false
  scene.add(heldMesh)

  const heldLine = new THREE.Mesh()
  heldLine.frustumCulled = false
  heldLine.visible = false
  scene.add(heldLine)

  let lockedDoll = null

  // products: game.js 의 상품 목록 ({typeId, body}). 매 렌더 프레임 호출.
  const counts = {} // 프레임마다 새 객체를 만들지 않도록 재사용
  function update(products, dt = 1 / 60, quality = 'high', claw = null) {
    for (const id of PRODUCT_IDS) counts[id] = 0
    const kdt = Math.min(Math.max(dt, 0.004), 1 / 30)
    const lowQ = quality === 'low'

    // 솜털 물리 핀치 계산 (1-1 인형 3종 대상)
    // 한번 잡기 시작한 인형은 그립 시퀀스가 끝날 때까지 단일 타겟으로 확정 고정 (인형 간 스왑 꿀렁임 원천 차단)
    let targetDoll = null
    const clawHub = (claw && claw.hubBody) ? claw.hubBody.translation() : null

    if (lockedDoll && (lockedDoll.held || lockedDoll.pinchTarget) && (lockedDoll.pinch || 0) > 0.001) {
      targetDoll = lockedDoll
    } else {
      lockedDoll = null
      let bestDist = Infinity
      for (const p of products) {
        if (p.held || p.pinchTarget) {
          const t = p.body.translation()
          const d = clawHub ? Math.hypot(t.x - clawHub.x, t.z - clawHub.z) : 0
          if (d < bestDist) {
            bestDist = d
            targetDoll = p
          }
        }
      }
      if (targetDoll) lockedDoll = targetDoll
    }

    // 타겟 인형과 비타겟 인형 핀치 보간
    // 타겟 인형이 확정되면 그 인형을 activeSoftP로 단일 고정
    let activeSoftP = targetDoll
    if (activeSoftP) {
      const goal = activeSoftP.pinchGoal !== undefined ? activeSoftP.pinchGoal : 1.0
      activeSoftP.pinch = (activeSoftP.pinch || 0) + (goal - (activeSoftP.pinch || 0)) * Math.min(1, kdt * 6.0)
    }
    for (const p of products) {
      if (p !== activeSoftP) {
        delete p.lockedContactSegments; delete p.currentContactSegments
        if ((p.pinch || 0) > 0) {
          p.pinch = Math.max(0, p.pinch - kdt * 4.0)
          if (!activeSoftP && p.pinch > 0.005) activeSoftP = p
        }
      }
    }

    if (activeSoftP && activeSoftP.pinch > 0.002) {
      const id = activeSoftP.typeId
      const cfg = getSoftDollGeo(id)
      if (cfg) {
        applyPlushSoftPinch(cfg, activeSoftP.pinch, claw, activeSoftP, kdt)

      heldMesh.geometry = cfg.geo
      heldMesh.material = meshes[id].main.material
      heldLine.geometry = cfg.outlineGeo
      heldLine.material = meshes[id].line.material

      const t = activeSoftP.body.translation()
      const r = activeSoftP.body.rotation()
      heldMesh.position.set(t.x, t.y, t.z)
      heldMesh.quaternion.set(r.x, r.y, r.z, r.w)
      heldLine.position.copy(heldMesh.position)
      heldLine.quaternion.copy(heldMesh.quaternion)

      const k = (activeSoftP.scale || 1) * PRODUCT_VISUAL_K
      heldMesh.scale.set(k, k, k)
      heldLine.scale.set(k, k, k)

        heldMesh.visible = true
        heldLine.visible = !lowQ
      }
    } else {
      heldMesh.visible = false
      heldLine.visible = false
      if (activeSoftP) {
        delete activeSoftP.lockedContactSegments; delete activeSoftP.currentContactSegments
        if (lockedDoll === activeSoftP) lockedDoll = null
      }
    }

    keyrings.begin()
    for (const p of products) {
      const mm = meshes[p.typeId]
      const i = counts[p.typeId]++
      if (i >= mm.main.instanceMatrix.count) continue
      if (keyrings.has(p.typeId)) keyrings.draw(p.typeId, i, p, kdt, lowQ)
      const t = p.body.translation()
      const r = p.body.rotation()
      pos.set(t.x, t.y, t.z)
      quat.set(r.x, r.y, r.z, r.w)
      const k = (p.scale || 1) * PRODUCT_VISUAL_K // 보스 대왕판은 1.9배. 그림만 약간 줄여 충돌체와 표면을 맞춘다
      
      // 잡혀서 개별 정점 메쉬(heldMesh)가 실제로 켜져 있는 동안에만 인스턴스에서 숨김
      // 또는 붐힐 공식 3D GLB 모델이 로드되어 렌더 중이면 인스턴스 메쉬 숨김
      if ((heldMesh.visible && p === activeSoftP) || boomhillGlb.isGlbRendered(p)) {
        scl.set(0, 0, 0)
      } else {
        scl.set(k, k, k)
      }
      
      m4.compose(pos, quat, scl)
      mm.main.setMatrixAt(i, m4)
    }
    for (const id of PRODUCT_IDS) {
      const { main, line } = meshes[id]
      const c = Math.min(counts[id], main.instanceMatrix.count)
      main.count = line.count = c
      // 개수 0 인 종류는 그리지 않는다 (매 프레임 셰이더·버퍼 준비 낭비). 늘면 다시 켠다. 외곽선은 그래픽 "낮음"이면 계속 숨김
      main.visible = c > 0
      line.userData.hasItems = c > 0
      line.visible = c > 0 && line.userData.qualityOn !== false
      if (c > 0) main.instanceMatrix.needsUpdate = true
    }
    keyrings.end()
    boomhillGlb.update(products, kdt)
  }

  // 인스턴스 메쉬를 걷어 낸다 (스테이지에 필요한 개수가 늘어 새로 만들 때). 모델 지오메트리는 공유라 지우지 않는다
  function dispose() {
    boomhillGlb.dispose()
    scene.remove(heldMesh, heldLine)
    for (const cfg of Object.values(softDollGeos)) {
      cfg.geo.dispose()
      cfg.outlineGeo.dispose()
    }
    for (const id of PRODUCT_IDS) {
      const { main, line } = meshes[id]
      scene.remove(main, line)
      main.dispose()
      line.dispose()
    }
    keyrings.dispose()
    for (const m of mats) m.dispose()
  }

  return { meshes, update, dispose }
}

// UI 카드·퀘스트 아이콘용 썸네일(dataURL)을 종류별로 한 장씩 만든다 (게임 시작 때 한 번).
// 메인 렌더러로 화면 왼쪽 아래 작은 영역에 그린 직후 같은 작업 안에서 캔버스를 복사한다 (preserveDrawingBuffer 불필요)
// opts.ids: 일부 종류만 그린다 · opts.transparent: 검정·흰 바탕으로 두 번 그려 알파를 뽑은 배경 투명 PNG (홈 화면용)
// 썸네일 재질은 종류별로 한 번만 만들어 계속 쓴다. 호출 끝에 dispose 하면 프로그램 참조가 0 이 되어 호출마다 셰이더를 다시 컴파일한다(로딩 +1.4초).
const THUMB_MATS = {}
function thumbMaterialsFor(id) {
  return (THUMB_MATS[id] ||= { body: bodyMaterialFor(id), outline: outlineMaterialFor(id) }) // 썸네일은 그래픽 옵션과 무관하게 항상 높음 질감
}

export function renderThumbnails(renderer, environment, size = 160, opts = {}) {
  const ids = opts.ids || PRODUCT_IDS
  const transparent = !!opts.transparent
  const scene = new THREE.Scene()
  scene.environment = environment
  scene.environmentIntensity = 0.55
  scene.background = null
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
  const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
  key.position.set(1.5, 3, 4)
  scene.add(key)
  const M = models()
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  const out = {}
  const prevTarget = renderer.getRenderTarget()
  const prevClear = renderer.getClearColor(new THREE.Color())
  const prevAlpha = renderer.getClearAlpha()
  const prevAuto = renderer.autoClear
  const pr = renderer.getPixelRatio()
  const px = Math.round(size * pr)
  const canvas2 = document.createElement('canvas')
  canvas2.width = canvas2.height = size
  const g2 = canvas2.getContext('2d')
  const src = renderer.domElement
  renderer.setRenderTarget(null)
  for (const id of ids) {
    const group = new THREE.Group()
    const { body, outline } = thumbMaterialsFor(id)
    group.add(new THREE.Mesh(M[id].geo, body), new THREE.Mesh(M[id].outline, outline))
    const kg = M[id].keyring ? makeStaticKeyring(M[id].keyring) : null // 키링 체인은 정지(늘어진) 자세로
    if (kg) group.add(kg)
    group.rotation.y = -0.35
    scene.add(group)
    const h = PRODUCT_TYPES[id].top
    cam.position.set(0, h * 0.62 + 0.35, 3.4)
    cam.lookAt(0, h * 0.5, 0)
    renderer.setViewport(0, 0, size, size)
    renderer.setScissor(0, 0, size, size)
    renderer.setScissorTest(true)
    renderer.autoClear = true
    if (transparent) {
      // 렌더러 캔버스에 알파가 없어, 같은 그림을 검정·흰 바탕으로 두 번 그려 알파를 계산한다 (alpha = 1 - (흰-검정)/255, 색 = 검정/alpha)
      const shot = (bg) => {
        renderer.setClearColor(bg, 1)
        renderer.render(scene, cam)
        g2.clearRect(0, 0, size, size)
        g2.drawImage(src, 0, src.height - px, px, px, 0, 0, size, size)
        return g2.getImageData(0, 0, size, size)
      }
      const dk = shot(0x000000)
      const lt = shot(0xffffff)
      const d = dk.data
      const l = lt.data
      for (let i = 0; i < d.length; i += 4) {
        const diff = (l[i] - d[i] + l[i + 1] - d[i + 1] + l[i + 2] - d[i + 2]) / 3
        const a = Math.max(0, Math.min(1, 1 - diff / 255))
        if (a < 0.004) {
          d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0
        } else {
          d[i] = Math.min(255, d[i] / a)
          d[i + 1] = Math.min(255, d[i + 1] / a)
          d[i + 2] = Math.min(255, d[i + 2] / a)
          d[i + 3] = Math.round(a * 255)
        }
      }
      g2.putImageData(dk, 0, 0)
    } else {
      renderer.setClearColor(0xfff6e5, 1) // 크림 카드 바탕
      renderer.render(scene, cam)
      g2.clearRect(0, 0, size, size)
      g2.drawImage(src, 0, src.height - px, px, px, 0, 0, size, size)
    }
    out[id] = canvas2.toDataURL('image/png')
    scene.remove(group)
    kg?.userData.dispose()
  }
  renderer.setScissorTest(false)
  renderer.setViewport(0, 0, src.width / pr, src.height / pr)
  renderer.setClearColor(prevClear, prevAlpha)
  renderer.clear() // 캔버스 왼쪽 아래에 남은 썸네일 잔상을 지운다(게임 루프가 멈춰 있는 화면에서 비쳐 보이던 문제)
  renderer.autoClear = prevAuto
  renderer.setRenderTarget(prevTarget)
  return out
}

// 도감 상세용 3D 돌려 보기. 메인 게임 캔버스에 기대지 않고 **전용 렌더러(자기 캔버스)**를 따로 둔다:
// 메인 캔버스는 플레이 밖에서는 멈춰 있고 기기마다 읽어 오는 방식이 달라 인형이 안 보이는 문제가 있었다. 전용 캔버스를 시트 안에 그대로 붙여 쓴다.
// 처음 필요할 때 한 번만 만들고(WebGL 컨텍스트 1개) 이후 시트가 열릴 때마다 캔버스를 옮겨 붙인다. 인형 모델·재질은 썸네일과 같다.
export function createProductViewer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }) // 작은 캔버스라 버퍼를 보존해 둔다 (그림이 사라지는 일 방지)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping // 게임 본 화면과 같은 톤
  renderer.toneMappingExposure = 0.8
  renderer.setClearColor(0xfff6e5, 1) // 크림 카드 바탕
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
  const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
  key.position.set(1.5, 3, 4)
  scene.add(key)
  const M = models()
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  const groups = {}
  for (const id of PRODUCT_IDS) {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(M[id].geo, bodyMaterialFor(id)), new THREE.Mesh(M[id].outline, outlineMaterialFor(id)))
    if (M[id].keyring) g.add(makeStaticKeyring(M[id].keyring))
    g.visible = false
    scene.add(g)
    groups[id] = g
  }
  const canvas = renderer.domElement
  canvas.className = 'dd-canvas'
  let sized = 0

  // size: CSS px 한 변. 시트를 열 때마다 불러 크기를 맞춘다
  // hgt 를 주면 가로세로가 다른 창(상점 캐릭터 미리보기). 안 주면 정사각형(도감)
  function resize(size, hgt = size) {
    const pr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(pr)
    renderer.setSize(size, hgt, false) // CSS 크기는 아래에서 직접
    canvas.style.width = `${size}px`
    canvas.style.height = `${hgt}px`
    cam.aspect = size / hgt
    cam.updateProjectionMatrix()
    sized = size
  }
  function draw(id, yaw) {
    for (const k of PRODUCT_IDS) groups[k].visible = k === id
    groups[id].rotation.y = yaw
    const h = PRODUCT_TYPES[id].top
    cam.position.set(0, h * 0.62 + 0.35, 3.4)
    cam.lookAt(0, h * 0.5, 0)
    renderer.render(scene, cam)
  }
  // 인형 말고 다른 3D 그룹(캐릭터)을 그린다: 같은 렌더러·장면을 빌려 쓴다(새 WebGL 컨텍스트를 만들지 않음). 그린 뒤 장면에서 뗀다
  function drawGroup(group, yaw, view = {}) {
    for (const k of PRODUCT_IDS) groups[k].visible = false
    const keepFov = cam.fov
    cam.fov = view.fov || 24
    cam.position.set(0, view.y ?? 0.8, view.d ?? 5)
    cam.lookAt(0, view.y ?? 0.8, 0)
    cam.updateProjectionMatrix()
    group.rotation.y = yaw
    scene.add(group)
    try {
      renderer.render(scene, cam)
    } finally {
      scene.remove(group)
      cam.fov = keepFov
      cam.updateProjectionMatrix()
    }
  }
  return { canvas, resize, draw, drawGroup, get renderer() { return renderer }, get size() { return sized } }
}