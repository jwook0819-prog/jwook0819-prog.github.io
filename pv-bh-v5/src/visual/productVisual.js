import { isBoomhillGlb, createBoomhillModel } from './boomhillGlb.js?v=39'
import { BUILDERS_BOOMHILL } from './buildersBoomhill.js?v=39'
// 상품(봉제 인형) 보이는 모양 — 코드로 만든 토이 모델 + 인스턴싱.
// 종류마다 부품(구·타원체·고리)을 정점 색으로 칠해 하나의 지오메트리로 합치고, InstancedMesh 로 그린다.
//  · 본체: 소재별 재질(MeshPhysicalMaterial + 절차 질감 셰이더, 종류(id)당 1개 — MATERIAL_BY_ID) → 종류당 그리기 1회(+그림자 1회)
//  · 외곽선: 같은 실루엣을 법선 방향으로 조금 부풀려 뒷면만 몸 색을 어둡게 그리는 솜털 후광(inverted hull) → 종류당 1회 (그래픽 "낮음"에서 끔)
// 얼굴(눈·하이라이트·볼터치·입)은 작은 타원체·고리 메시를 머리 표면에 붙인다(텍스처 0장).
// 물리(충돌체)는 products.js 그대로, 이 파일은 물리 물체 위치를 따라 그리기만 한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { PRODUCT_TYPES, PRODUCT_IDS } from '../products.js?v=39'
import { PRODUCT_VISUAL_K } from '../config.js?v=39'
import { BUILDERS_KOREA } from './buildersKorea.js?v=39'
import { BUILDERS_JAPAN } from './buildersJapan.js?v=39'
import { BUILDERS_FRANCE } from './products_france_visual.js?v=39'
import { BUILDERS_USA } from './products_usa_visual.js?v=39'
import { BUILDERS_BRAZIL } from './products_brazil_visual.js?v=39'
import { BUILDERS_AUSTRALIA } from './products_australia_visual.js?v=39'
import { BUILDERS_NEWZEALAND } from './products_newzealand_visual.js?v=39'
import { BUILDERS_CANADA } from './products_canada_visual.js?v=39'
import { BUILDERS_SPACE_MOON } from './buildersSpaceMoon.js?v=39'
import { BUILDERS_SPACE_MARS } from './buildersSpaceMars.js?v=39'
import { BUILDERS_SPACE_SATURN } from './buildersSpaceSaturn.js?v=39'
import { BUILDERS_SPACE_JUPITER } from './buildersSpaceJupiter.js?v=39'
import { createKeyringSystem, makeStaticKeyring } from './keyringSim.js?v=39'

// ---------- 부품 조립 도구 ----------
const Z = new THREE.Vector3(0, 0, 1)
export function makeParts() {
  const body = [] // 외곽선을 그릴 실루엣 부품
  const all = [] // 전체 부품
  const faces = [] // 얼굴 부품 위치(로컬좌표) — 쉘 퍼가 눈·볼·하이라이트 위에 자라지 않도록 제외 구역으로 씀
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
      faces.push({ pos: pos.clone(), r: Math.max(...r) })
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
      return { geo: mergeGeometries(all), outline: mergeGeometries(body), faces }
    },
  }
}


import { buildWithPatches } from './partPatches.js?v=39'
const BUILDERS = { ...BUILDERS_BOOMHILL, ...BUILDERS_KOREA, ...BUILDERS_JAPAN, ...BUILDERS_FRANCE, ...BUILDERS_USA, ...BUILDERS_BRAZIL, ...BUILDERS_AUSTRALIA, ...BUILDERS_NEWZEALAND, ...BUILDERS_CANADA, ...BUILDERS_SPACE_MOON, ...BUILDERS_SPACE_MARS, ...BUILDERS_SPACE_SATURN, ...BUILDERS_SPACE_JUPITER }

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
  plush: { kind: 1, F: 42, tint: 0.14, bump: 0.0075, rim: 0.16, rimP: 2.2, bot: 0.16, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.4, sheenColor: [0.85, 0.8, 0.78], line: { w: 0.016, mix: 0.1, th: 0.14, spf: 110 } },
  plushLong: { kind: 1, F: 32, tint: 0.17, bump: 0.011, rim: 0.48, rimP: 1.8, bot: 0.2, roughness: 1, sheen: 1.7, sheenRoughness: 0.25, sheenColor: [1, 0.96, 0.9], line: { w: 0.02, mix: 0.14, th: 0.3, spf: 70 } },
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
  // 붐힐마을 물풍선 5종(2026-12-04 v39) = 광택 젤리(비닐 물풍선의 윤기). 금장·해적 장식도 같은 재질로 색만 다르게
  wb_classic: 'jelly', wb_bubble: 'jelly', wb_star: 'jelly', wb_gold: 'jelly', wb_pirate: 'jelly',
  // 오뚝이
  daruma: 'lacquer',
  // 우주 히든 스테이지: 달·화성·토성 신규 인형 소재 배정 (쿠션=면 직조, 과자=구운 빵, 금속/유리 소품=레진 광택, 외계 생명체=매트 실리콘)
  moonrock: 'cotton', moonrabbit: 'plush', rocketkeyring: 'resin', mooncake: 'baked',
  marscookie: 'baked', rover: 'resin', martian: 'silicone', ufo: 'resin', marsking: 'silicone',
  ringcushion: 'cotton', hulahoop: 'resin', iceturtle: 'resin', icepenguin: 'plush', ringking: 'plush',
  // 목성: 쿠션=면 직조, 화산 키링·비행정=레진 광택, 심해 해파리=광택 젤리(얼음 각질 느낌), 보스=깃털(플러시, 쉘 퍼는 FUR_OVERRIDES 에서 끔)
  jupiterbelt: 'cotton', iovolcano: 'resin', stormrider: 'resin', europajelly: 'jelly', jupiterking: 'plush',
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
  if(uKind<1.5) return vn(q)*.45+vn(q*2.3+7.)*.3+vn(q*5.2+17.)*.25;
  if(uKind<2.5){float w=sin(q.x)*sin(q.y)+sin(q.y)*sin(q.z)+sin(q.z)*sin(q.x);return w*.16+.5+(vn(q*.5)-.5)*.35;}
  if(uKind<3.5){float n=vn(q);float r=1.-abs(n*2.-1.);return r*.65+vn(q*2.1+3.)*.35;}
  if(uKind<4.5) return vn(q*.45)*.4+vn(q)*.4+vn(q*2.7)*.2;
  return vn(q)*.7+vn(q*2.2)*.3;
}
`

// 종류(id)별 본체 재질. fx: {value} FX 스위치(게임 화면은 FX_GAME, 썸네일·뷰어는 항상 켬)
export function bodyMaterialFor(id, fx = FX_ON) {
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
export function outlineMaterialFor(id, fx = FX_ON) {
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

// 쉘 퍼(shell fur) — 표면 위에 여러 겹(shell)을 법선 방향으로 살짝씩 띄워 쌓아,
// 범프 착시가 아니라 실제로 털이 삐져나온 것처럼 보이게 한다. 텍스처·UV 전혀 안 씀
// (해시 노이즈로 가닥 패턴을 만듦). 도감 확대뷰 전용 — 겹 수만큼 드로우콜이 늘어
// 가격이 비싸므로 한 화면에 인형 1개뿐인 곳에만 쓴다.
// 느낌을 결정하는 수치는 전부 uniform(FUR_TUNE_DEFAULTS)으로 빼서 개발 도구
// (furtune.html, tools/furtune.md 참고)로 직접 슬라이더 돌려보며 맞출 수 있게 했다.
export const FUR_TUNE_DEFAULTS = {
  len: 0.042, // 털 길이(월드 단위)
  clumpFreq: 0.6, // 뭉치 무늬 굵기(작을수록 큰 뭉치)
  existW: 1.2, // 뭉치가 진할수록 가닥이 많아지는 정도
  existB: 1, // 가닥이 가장 옅은 곳도 남는 기본 밀도
  stopMin: 0.78, // 가장 짧은 가닥(전체 길이 대비 배율)
  stopMax: 0.94, // 가장 긴 가닥(전체 길이 대비 배율, 1 넘으면 평균보다 삐져나옴)
  rim: 0.48, // 가장자리 밝힘(림라이트) 세기
  diffMin: 0.44, // 그림자 쪽도 남는 최소 밝기(0=완전히 어둠)
  diffAmt: 0.58, // 빛 받는 쪽이 밝아지는 정도
  tipBright: 0.38, // 털 끝이 밝아지는 정도
  faceMul: 0.5, // 눈·볼 제외 반경 배수(원래 부품 크기 대비)
  droop: 0.78, // 털이 아래로 처지는 정도(중력). 곧게 선 직모 느낌을 없애고 보들보들하게
  curl: 0.16, // 털이 살짝 휘어 흐트러지는 정도(곱슬/바람결)
  root: 0, // 뿌리 쪽을 어둡게(깊이감, 속털 느낌)
  taper: 0.38, // 끝으로 갈수록 가늘어지는 정도
  thick: 1.7, // 가닥 굵기(작을수록 가늘고 성김)
} // 몽글곰 확정값(사용자가 furtune.html 로 직접 고름, 2026-11-13). 겹 수 10. 다른 인형은 인형별로 확인하며 FUR_OVERRIDES 에 추가
const FUR_SHELLS = 20
// 플레이 화면 쉘 수는 도감과 같이 인형별 조정값(furShellCountFor, 기본 20겹)을 따른다. 털 길이·굵기·끝 가늘어짐은 20겹 기준으로 맞춘 값이라
// 겹을 줄이면 겹 사이가 벌어져 '얇은 판을 쌓은' 어색한 질감이 된다. 낮음에서만 짝수 겹(절반)으로 줄인다.
// 인형별 예외: 단모종(털이 짧은 동물)이나 아예 쉘 퍼가 안 맞는 인형을 위한 재정의.
// 값이 false 면 쉘 퍼를 완전히 끄고(기존 범프 질감만 남음), 객체면 FUR_TUNE_DEFAULTS 위에 그 부분만 덮어쓴다.
// 비워 둠 — 어떤 동물을 단모/무모로 할지는 디자인 결정이라 사용자가 정하는 대로 여기 채운다.
export const FUR_OVERRIDES = {
  // 털이 아니라 직물·고무·비늘·깃털·음식·금속·유리인 상품은 쉘 퍼를 끈다.
  songpyeon: false, bokju: false, mochi: false, daruma: false,
  koi: false, magpie: false, rooster: false, eagle: false, toucan: false, parrot: false, kookaburra: false,
  chickadee: false, penguin: false, tuatara: false, kakapo: false, kiwifruit: false,
  macaron: false, croissant: false, baguette: false, macatower: false,
  hotdog: false, popcorn: false, baseball: false, soccerball: false, pineapple: false,
  poutine: false, maplesyrup: false,
  moonrock: false, rocketkeyring: false, mooncake: false, marscookie: false,
  rover: false, martian: false, ufo: false, marsking: false,
  ringcushion: false, icepenguin: false, hulahoop: false, iceturtle: false, ringking: false,
  jupiterbelt: false, iovolcano: false, stormrider: false, europajelly: false, jupiterking: false,
  // 아주 짧은 털(단모종)
  tiger: { len: 0.028 }, neko: { len: 0.026 }, bulldog: { len: 0.022 }, capybara: { len: 0.032 },
  kangaroo: { len: 0.03 }, quokka: { len: 0.034 }, platypus: { len: 0.022 }, moose: { len: 0.034 },
  logbeaver: { len: 0.03 }, wombat: { len: 0.04 }, kiwibird: { len: 0.04 },
  // 토끼 확정값(사용자가 furtune.html 로 직접 고름, 2026-11-13)
  rabbit: { len: 0.036, stopMin: 0.8, stopMax: 1, rim: 0.62, droop: 0.92, curl: 0.12, taper: 0.22, thick: 1.4 },
  // 보통(곰과 같은 기본값): fox, tanuki, koala, polarbear, astrobear
  // 긴 털/곱슬: 양(양모), 들소, 나무늘보
  sheep: { len: 0.075, clumpFreq: 0.9 }, bison: { len: 0.075 }, sloth: { len: 0.07 },
  // 우주 히든 스테이지의 실제 털 동물만 쉘 퍼를 사용한다.
  moonking: { len: 0.036, stopMin: 0.8, stopMax: 1, rim: 0.62, droop: 0.92, curl: 0.12, taper: 0.22, thick: 1.4 },
  moonrabbit: { len: 0.03, stopMin: 0.8, stopMax: 1, rim: 0.6, droop: 0.85, curl: 0.1, taper: 0.22, thick: 1.3 },
}
function furTuneFor(id) {
  const o = FUR_OVERRIDES[id]
  if (o === false) return null
  return o ? { ...FUR_TUNE_DEFAULTS, ...o } : FUR_TUNE_DEFAULTS
}
const FUR_MAX_FACES = 32 // 눈·코·볼·하이라이트·무모 부품 제외 구역. 장식이 많은 인형도 이목구비가 뒤 순서에서 잘리지 않게 충분히 확보
const FUR_MAX_ZONES = 12
function furShellMaterialFor(id, shellIndex, facePoints = [], tune = FUR_TUNE_DEFAULTS, zones = []) {
  const P = profileOf(id)
  const t = shellIndex / FUR_SHELLS // 0=뿌리(몸 표면) ~ 1=털 끝
  // 눈·볼터치·하이라이트 위치(xyz)+반지름 원본(w, 배수는 셰이더에서 uFaceMul 로 곱함)을 배열 uniform 으로 올린다
  const faceData = new Float32Array(FUR_MAX_FACES * 4)
  facePoints.slice(0, FUR_MAX_FACES).forEach((f, i) => {
    faceData.set([f.pos.x, f.pos.y, f.pos.z, f.r + 0.006], i * 4)
  })
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: shellIndex === 0,
    side: THREE.FrontSide,
    vertexColors: true,
    uniforms: {
      uT: { value: t },
      uLen: { value: tune.len },
      uSpf: { value: P.line?.spf || 110 },
      uFaces: { value: faceData },
      uZn: { value: Math.min(zones.length, FUR_MAX_ZONES) },
      uZinv: { value: Array.from({ length: FUR_MAX_ZONES }, (_, i) => (zones[i] ? zones[i].inv : new THREE.Matrix4())) },
      uZcol: { value: Array.from({ length: FUR_MAX_ZONES }, (_, i) => (zones[i] ? new THREE.Vector3(zones[i].color.r, zones[i].color.g, zones[i].color.b) : new THREE.Vector3())) },
      uFaceMul: { value: tune.faceMul },
      uClumpFreq: { value: tune.clumpFreq },
      uExistW: { value: tune.existW },
      uExistB: { value: tune.existB },
      uStopMin: { value: tune.stopMin },
      uStopMax: { value: tune.stopMax },
      uRim: { value: tune.rim },
      uDiffMin: { value: tune.diffMin },
      uDiffAmt: { value: tune.diffAmt },
      uTipBright: { value: tune.tipBright },
      uDroop: { value: tune.droop },
      uCurl: { value: tune.curl },
      uRoot: { value: tune.root },
      uTaper: { value: tune.taper },
      uThick: { value: tune.thick },
    },
    vertexShader: [
      'varying vec3 vColor;',
      'varying vec3 vLoc;',
      'varying vec3 vNrmV;', // 시점 공간 법선 — 림라이트(가장자리 밝힘)용
      'varying float vAtten;', // 얼굴·접합부 근처일수록 0 — 털 길이를 서서히 줄여 "밀어버린"/"겹친" 경계 없이 자연스럽게 짧아지게
      'attribute float furAtten;',
      'attribute float furMul;', // 부품별 털 배율(0=털 없음)
      'attribute vec3 furCol;', // 털 색 // partsKit.js build() 에서 채움: 귀·팔·꼬리 밑동 등 접합부일수록 0에 가까움
      'uniform float uT, uLen, uFaceMul, uDroop, uCurl;',
      `uniform vec4 uFaces[${FUR_MAX_FACES}];`,
      'void main() {',
      '  vColor = furCol;',
      '  vLoc = position;',
      '  float atten = furAtten * furMul;',
      `  for (int i = 0; i < ${FUR_MAX_FACES}; i++) {`,
      '    vec4 fp = uFaces[i];',
      '    if (fp.w <= 0.0) break;', // 얼굴 칸은 앞에서부터 채워지므로 빈 칸을 만나면 끝(인스턴스가 많은 플레이 화면에서 정점마다 32번 도는 비용을 줄인다)
      '    float w = fp.w * uFaceMul;',
      '    float d = distance(position, fp.xyz);',
      '    atten = min(atten, smoothstep(w * 0.15, w * 2.0, d));',
      '  }',
      '  vAtten = atten;',
      '  vec3 n = normalize(normal);',
      // 직모 방지: 중력(아래로 처짐)과 잔잔한 휘어짐을 겹 높이의 제곱에 비례해 더한다 — 뿌리는 그대로, 끝일수록 많이 휜다
      '  vec3 curl = vec3(sin(position.y * 31.0 + position.z * 17.0), sin(position.z * 23.0 + position.x * 29.0) * 0.5, cos(position.x * 27.0 + position.y * 13.0));',
      '  vec3 bend = vec3(0.0, -uDroop, 0.0) + curl * uCurl;',
      '  vec3 p = position + (n * uT + bend * uT * uT) * (uLen * atten);',
      // 플레이 화면은 인스턴싱(InstancedMesh)으로 그린다 — 인스턴스 행렬을 곱해야 인형 위치·회전·크기를 따라간다
      '  mat4 im = mat4(1.0);',
      '#ifdef USE_INSTANCING',
      '  im = instanceMatrix;',
      '#endif',
      '  vNrmV = normalize(normalMatrix * mat3(im) * normal);',
      '  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(p, 1.0);',
      '}',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vColor;',
      'varying vec3 vLoc;',
      'varying vec3 vNrmV;',
      'varying float vAtten;',
      `uniform mat4 uZinv[${FUR_MAX_ZONES}];`,
      `uniform vec3 uZcol[${FUR_MAX_ZONES}];`,
      'uniform float uZn;',
      'uniform float uT, uSpf, uClumpFreq, uExistW, uExistB, uStopMin, uStopMax, uRim, uDiffMin, uDiffAmt, uTipBright, uRoot, uTaper, uThick;',
      'float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}',
      // 부드러운 보간 노이즈(값 노이즈) — 거친 소금-후추 반점이 아니라 자연스러운 "뭉치"(tuft) 모양을 만든다
      'float vn3(vec3 p){',
      '  vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);',
      '  float a=h31(i),b=h31(i+vec3(1,0,0)),c=h31(i+vec3(0,1,0)),d=h31(i+vec3(1,1,0));',
      '  float e=h31(i+vec3(0,0,1)),g=h31(i+vec3(1,0,1)),h=h31(i+vec3(0,1,1)),k=h31(i+vec3(1,1,1));',
      '  float x1=mix(a,b,f.x),x2=mix(c,d,f.x),y1=mix(x1,x2,f.y);',
      '  float x3=mix(e,g,f.x),x4=mix(h,k,f.x),y2=mix(x3,x4,f.y);',
      '  return mix(y1,y2,f.z);',
      '}',
      'void main(){',
      '  if (vAtten < 0.02) discard;', // 얼굴 한가운데는 완전히 제외(그래도 바깥은 부드럽게 이어짐)
      '  vec3 cell = floor(vLoc * uSpf);',
      // 화면에서 가닥 한 칸이 한 픽셀보다 작아지면(작게 보이는 플레이 화면·폰) 가닥별 난수가 픽셀마다 켜졌다 꺼져 \"반짝거린다\".
      // 칸당 픽셀 수(cpp)로 가닥별 무작위(존재·키·굵기·밝기)를 서서히 줄여 부드러운 털 덩어리로 바꾼다 — 가까이 볼 때(도감·팝업)는 그대로
      '  float cpp = max(fwidth(vLoc.x), max(fwidth(vLoc.y), fwidth(vLoc.z))) * uSpf;',
      '  float aa = smoothstep(0.35, 1.0, cpp);',
      '  float strandR = h31(cell); // 가닥 하나하나의 고유 난수',
      '  float strand = mix(strandR, 0.5, aa);',
      '  float clump = vn3(vLoc * uSpf * uClumpFreq); // 굵은 뭉치 — 빽빽한 곳/옅은 곳',
      // 가닥 존재 확률: 뭉치가 옅은 자리는 가닥 자체가 드물어 자연스러운 숭숭 빈 틈이 생긴다
      '  float exist = clump * uExistW + uExistB;',
      '  if (strand > exist) discard;',
      // 가닥마다 키가 다르다 — 전부 같은 높이로 깎인 "밀어버린" 느낌 방지
      '  float stopH = mix(uStopMin, uStopMax, mix(fract(strandR * 7.13), 0.5, aa)) * vAtten;',
      '  if (uT > stopH) discard;',
      // 가닥을 네모 칸이 아니라 둥근 단면으로: 끝으로 갈수록 가늘어져 뾰족한 직모 대신 부드럽게 흩어진다
      '  vec3 lc = fract(vLoc * uSpf) - 0.5 - (vec3(h31(cell + 1.7), h31(cell + 4.3), h31(cell + 9.1)) - 0.5) * 0.7;', // 칸마다 중심을 흩뜨려 격자 무늬 방지
      '  if (length(lc) * 2.0 > mix(uThick, 2.0, aa) * (1.0 - uT / max(stopH, 0.001) * uTaper)) discard;',
      // 조명: 키라이트 방향(장면의 DirectionalLight 위치와 맞춤) 기준 램버트 + 앰비언트
      '  vec3 L = normalize(vec3(0.33, 0.67, 0.9));',
      '  float diff = max(dot(vNrmV, L), 0.0) * uDiffAmt + uDiffMin;',
      // 림라이트: 가장자리(카메라에서 비껴 보이는 면)를 밝혀 털이 빛을 받는 듯한 느낌
      '  float rim = pow(1.0 - clamp(abs(vNrmV.z), 0.0, 1.0), 2.2) * uRim;',
      '  float tip = smoothstep(0.0, 1.0, uT / max(stopH, 0.001));', // 가닥별 실제 끝 기준 — 다 같은 높이에서 밝아지지 않게
      '  float strandTone = (strandR - 0.5) * 0.16 * (1.0 - aa); // 가닥마다 살짝 밝기 차이(단색 평면 느낌 깨기)',
      // 털 색 맞추기: 발바닥·귀 안쪽·주둥이처럼 다른 색 부품 위에서는 털도 그 부품 색으로(갈색 털이 흰 발바닥을 덮지 않게)
      '  vec3 base = vColor; float zw = 0.0; vec3 zc = vec3(0.0);',
      `  for (int i = 0; i < ${FUR_MAX_ZONES}; i++) {`,
      '    if (float(i) >= uZn) break;',
      '    float k = length((uZinv[i] * vec4(vLoc, 1.0)).xyz);',
      '    float w = 1.0 - smoothstep(0.82, 1.18, k);',
      '    if (w > zw) { zw = w; zc = uZcol[i]; }',
      '  }',
      '  base = mix(vColor, zc, zw);',
      '  vec3 col = base * diff + strandTone;',
      '  col = mix(col, col * (1.0 + uTipBright) + uTipBright * 0.25, tip); // 끝쪽은 빛을 더 받아 밝게',
      '  col *= mix(1.0 - uRoot, 1.0, smoothstep(0.0, 0.7, tip));', // 뿌리 어둡게
      '  col += rim * (0.6 + tip * 0.4);',
      '  float alpha = mix(1.0, 0.5, tip);',
      '  gl_FragColor = vec4(col, alpha);',
      '}',
    ].join('\n'),
  })
  m.customProgramCacheKey = () => 'doll-fur-shell-v9'
  return m
}

// 종류별 모델 (한 번만 만든다)
let MODELS = null
function models() {
  if (MODELS) return MODELS
  MODELS = {}
  for (const id of PRODUCT_IDS) MODELS[id] = buildWithPatches(id, BUILDERS[id])
  return MODELS
}

// furtune 등 개발 도구가 지오메트리에 바로 접근할 때 쓴다
export function getDollModel(id) {
  return models()[id]
}
export function isFurryDoll(id) {
  return profileOf(id).kind === 1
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
  const furMats = [] // 쉘 퍼 재질 (dispose 용)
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

    // 실제 입체 털(쉘 퍼): 털 있는 인형 종류이고 이 스테이지에 나올 때만 만든다. 그래픽 "낮음"이면 숨긴다(highOnly)
    // 인스턴스 행렬은 몸통과 따로 둔다 — 집게에 잡혀 몸통이 개별 메쉬로 바뀌는 동안에도 털이 사라지지 않게
    if ((maxCount[id] || 0) > 0 && isFurryDoll(id) && furTuneFor(id)) {
      const tune = furTuneFor(id)
      const shellN = furShellCountFor(id)
      const shells = []
      let furMatrix = null
      for (let s = 1; s <= shellN; s++) {
        const mat = furShellMaterialFor(id, s, M[id].faces, tune, M[id].furZones || [])
        mat.uniforms.uT.value = s / shellN
        furMats.push(mat)
        const sh = new THREE.InstancedMesh(M[id].outline, mat, n)
        if (furMatrix) sh.instanceMatrix = furMatrix
        else furMatrix = sh.instanceMatrix
        sh.frustumCulled = false
        sh.count = 0
        sh.visible = false
        sh.renderOrder = 2
        sh.userData.highOnly = true
        sh.userData.lowKeep = s % 2 === 0 // 그래픽 "낮음"(성능 낮은 폰은 자동으로 여기서 시작)에서는 짝수 겹만 그린다(절반)
        sh.userData.hasItems = false
        sh.name = `fur-${id}-${s}`
        scene.add(sh)
        shells.push(sh)
      }
      meshes[id].fur = shells
    }
  }

  const keyrings = createKeyringSystem(scene, M, PRODUCT_IDS, maxCount)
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
      if (isBoomhillGlb(p.typeId)) continue // 3D GLB 시스템에서 렌더링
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
      if (isBoomhillGlb(p.typeId)) continue // 3D GLB 시스템에서 렌더링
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
      if (heldMesh.visible && p === activeSoftP) {
        scl.set(0, 0, 0)
      } else {
        scl.set(k, k, k)
      }
      
      m4.compose(pos, quat, scl)
      mm.main.setMatrixAt(i, m4)
      if (mm.fur) {
        // 털은 잡힌 인형도 계속 그린다(몸통만 개별 메쉬로 바뀜) — 숨김 크기 대신 원래 크기로
        scl.set(k, k, k)
        m4.compose(pos, quat, scl)
        mm.fur[0].setMatrixAt(i, m4)
      }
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
      const fur = meshes[id].fur
      if (fur) {
        for (const sh of fur) {
          sh.count = c
          sh.userData.hasItems = c > 0
          sh.visible = c > 0 && (sh.userData.qualityOn !== false)
        }
        if (c > 0) fur[0].instanceMatrix.needsUpdate = true
      }
    }
    keyrings.end()
  }

  // 인스턴스 메쉬를 걷어 낸다 (스테이지에 필요한 개수가 늘어 새로 만들 때). 모델 지오메트리는 공유라 지우지 않는다
  function dispose() {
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
      for (const sh of meshes[id].fur || []) {
        scene.remove(sh)
        sh.dispose()
      }
    }
    keyrings.dispose()
    for (const m of mats) m.dispose()
    for (const m of furMats) m.dispose()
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

// 썸네일(획득 카드·도감 목록·퀘스트 아이콘)에 입히는 쉘 퍼. 재질은 종류별로 한 번만 만들어 계속 쓴다(호출마다 셰이더 재컴파일 방지)
// 썸네일도 도감 상세와 같은 겹 수(furShellCountFor)로 그린다 — 겹을 줄이면 질감이 달라진다. 한 번만 그리는 정지 그림이라 비용은 작다
const THUMB_FUR_MATS = {}
function thumbFurMeshes(id, model) {
  if (profileOf(id).kind !== 1) return []
  const tune = furTuneFor(id)
  if (!tune) return []
  const n = furShellCountFor(id)
  const mats = (THUMB_FUR_MATS[`${id}:${n}`] ||= Array.from({ length: n }, (_, i) => {
    const m = furShellMaterialFor(id, i + 1, model.faces, tune, model.furZones || [])
    m.uniforms.uT.value = (i + 1) / n
    return m
  }))
  return mats.map((m) => {
    const mesh = new THREE.Mesh(model.outline, m)
    mesh.userData.isFur = true
    return mesh
  })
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
    if (isBoomhillGlb(id) && PRODUCT_TYPES[id].icon) {
      out[id] = PRODUCT_TYPES[id].icon
      continue
    }
    const group = new THREE.Group()
    const { body, outline } = thumbMaterialsFor(id)
    group.add(new THREE.Mesh(M[id].geo, body), new THREE.Mesh(M[id].outline, outline))
    for (const fm of thumbFurMeshes(id, M[id])) group.add(fm) // 털 있는 인형은 썸네일에도 털을 입힌다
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
// 쉘 퍼 메시 배열(겹마다 하나) — 도감 뷰어와 furtune(개발자 외) 튜닝 도구가 같이 쓴다.
// tune 을 안 주면(실제 게임용) FUR_OVERRIDES 를 따른다 — false 인 인형은 빈 배열(쉘 퍼 없음)
export function furShellCountFor(id) {
  const o = FUR_OVERRIDES[id];
  return o && o.shellCount ? o.shellCount : FUR_SHELLS;
}

export function buildFurMeshes(id, tune, shellCount = FUR_SHELLS, model = null) {
  if (profileOf(id).kind !== 1) return []
  const t = tune ?? furTuneFor(id)
  if (!t) return []
  const M = models()
  const source = model || M[id]
  const meshes = []
  for (let s = 1; s <= shellCount; s++) {
    const mat = furShellMaterialFor(id, s, source.faces, t, source.furZones || [])
    mat.uniforms.uT.value = s / shellCount // shellCount 가 기본값과 달라도 0~1 비율 유지
    const mesh = new THREE.Mesh(source.outline, mat)
    mesh.userData.isFur = true
    meshes.push(mesh)
  }
  return meshes
}

// 마을·전시 공방용: 털(쉘 퍼)·외곽선·키링까지 갖춘 인형 3D 그룹 한 개. 호출자가 장면에 넣고, 끝나면 그룹만 떼면 된다
// (지오메트리·재질은 종류별 공용이라 dispose 하지 않는다). 높이는 PRODUCT_TYPES[id].top.
export function createDollGroup(id, { fur = true } = {}) {
  const m = models()[id]
  const g = new THREE.Group()
  if (!m) return g
  g.add(new THREE.Mesh(m.geo, bodyMaterialFor(id)), new THREE.Mesh(m.outline, outlineMaterialFor(id)))
  if (fur) for (const fm of buildFurMeshes(id)) g.add(fm)
  if (m.keyring) g.add(makeStaticKeyring(m.keyring))
  return g
}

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
  new RGBELoader().load(
    './env/studio_small_03_256.hdr',
    (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping
      const pmrem2 = new THREE.PMREMGenerator(renderer)
      const old = scene.environment
      scene.environment = pmrem2.fromEquirectangular(tex).texture
      pmrem2.dispose()
      if (old) old.dispose()
    },
    undefined,
    () => {},
  )
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa8, 0.9))
  const key = new THREE.DirectionalLight(0xfff1e2, 2.2)
  key.position.set(1.5, 3, 4)
  scene.add(key)
  const M = models()
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  const groups = {}
  const charGroups = {} // 붐힐 GLB 캐릭터(도감·상점 미리보기): 공식 GLB를 틴트된 상태로 그린다
  const charPending = {}
  for (const id of PRODUCT_IDS) {
    if (isBoomhillGlb(id)) { groups[id] = null; continue } // 절차적 민무늬 모델 대신 공식 GLB 사용
    const g = new THREE.Group()
    g.add(new THREE.Mesh(M[id].geo, bodyMaterialFor(id)), new THREE.Mesh(M[id].outline, outlineMaterialFor(id)))
    for (const fm of buildFurMeshes(id)) g.add(fm)
    if (M[id].keyring) g.add(makeStaticKeyring(M[id].keyring))
    g.visible = false
    scene.add(g)
    groups[id] = g
  }
  const canvas = renderer.domElement
  canvas.className = 'dd-canvas'
  let sized = 0
  let disposed = false // 2026-12-03: 도감 상세를 닫으면 컨텍스트를 반납한다(게임 화면과 두 개를 동시에 들고 있으면 WebGL 컨텍스트가 끊기고 화면이 새로고침되던 문제)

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
    if (disposed) return
    if (isBoomhillGlb(id)) {
      const def = PRODUCT_TYPES[id] || {}
      const g = charGroups[id]
      if (g) {
        lastDrawn = id
        // 모델 실제 크기(높이·너비)에 맞춰 화면을 잡는다 — 높이만 보면 케피(균)처럼 넓은 캐릭터의 귀가 잘리고,
        // 발밑이 잘리던 문제도 이걸로 같이 해결된다. 아래쪽은 안내 문구 자리를 비워 둔다.
        const sz = g.userData.size || { h: def.top || 1.15, w: def.top || 1.15 }
        const fov = 24
        const span = Math.max(sz.h * 1.3, (sz.w || sz.h) * 1.12)
        const d = span / (2 * Math.tan((fov * Math.PI) / 360))
        drawGroup(g, yaw, { fov, y: sz.h * 0.42, d })
        return
      }
      if (!charPending[id]) {
        charPending[id] = true
        createBoomhillModel(id).then((grp) => {
          if (disposed) return
          if (grp) charGroups[id] = grp
          charPending[id] = false
          if (lastDrawn === id) draw(id, yaw)
        })
      }
      return
    }
    lastDrawn = id
    for (const k of PRODUCT_IDS) if (groups[k]) groups[k].visible = k === id
    groups[id].rotation.y = yaw
    const h = PRODUCT_TYPES[id].top
    cam.position.set(0, h * 0.62 + 0.35, 3.4)
    cam.lookAt(0, h * 0.5, 0)
    renderer.render(scene, cam)
  }
  // 인형 말고 다른 3D 그룹(캐릭터)을 그린다: 같은 렌더러·장면을 빌려 쓴다(새 WebGL 컨텍스트를 만들지 않음). 그린 뒤 장면에서 뗀다
  let lastDrawn = null
  function drawGroup(group, yaw, view = {}) {
    if (disposed) return
    for (const k of PRODUCT_IDS) if (groups[k]) groups[k].visible = false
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
  // 다 쓰면 반납: 캔버스를 떼고 GPU 자원을 돌려준다. forceContextLoss 는 부르지 않는다 (전역 webglcontextlost 경로가 새로고침을 부른다)
  function dispose() {
    if (disposed) return
    disposed = true
    try {
      canvas.remove()
    } catch {}
    try {
      renderer.setAnimationLoop(null)
      renderer.dispose()
    } catch {}
    for (const k of Object.keys(groups)) groups[k] = null
    for (const k of Object.keys(charGroups)) delete charGroups[k]
  }
  return { canvas, resize, draw, drawGroup, dispose, get renderer() { return renderer }, get size() { return sized } }
}