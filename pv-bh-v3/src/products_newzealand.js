// 월드투어 7 뉴질랜드 상품 6종 (오리지널 가칭): 키위 열매 쿠션(★1, 털 보송한 달걀형 통째 열매, 세운 모양, 꼭지·잎이 집게에 걸림) · 뭉치양(★1, 뭉실한 털뭉치·처진 긴 귀) · 꼬마펭귄(★2, 곧게 선 달걀형·매끈) · 투아타라 인형(★2, 웅크린 몸 + 몸을 감은 꼬리 고리) · 카카포 인형(★3, 무겁고 통통하게 선 몸) · 키위새(★4, 보스 대왕판, 서 있는 서양배 몸 + 아주 긴 부리가 집게 발에 걸림)
// products.js 의 PRODUCT_TYPES / config.js 의 PRODUCT_TUNING 에 합쳐 쓴다 (아래 두 export 를 spread). 그림은 visual/products_newzealand_visual.js (치수는 충돌체와 같게 맞춘다)
// 기믹이 '산들바람'(집게에 바람, src/fx.js wind)이라 인형은 바람의 영향을 받지 않는다. 꼬마펭귄만 구름 저항을 낮추고(매끈) 카카포는 밀도를 높인다. 반발 0
// 금지: 마오리 문양·하카·마오리어 꾸밈말(종 이름 제외), 지진·화산·간헐천 연상, 'Kiwi' 구두약 상표 연상(노란 원통 통·붉은 글자), 유명 클레이 애니메이션 양(검은 얼굴·큰 눈), 유명 펭귄 캐릭터(고글·헬멧)
export const PRODUCT_TYPES_NEWZEALAND = {
  kiwifruit: {
    id: 'kiwifruit', name: { ko: '키위 열매 쿠션', en: 'Kiwifruit Cushion' }, grade: 1, top: 1.0, aimR: 0.36,
    colliders: [
      { shape: 'capsule', halfH: 0.1, r: 0.32, y: 0.42, massShare: 0.88 }, // 털 보송한 달걀형 열매 몸통 (높이 0.84)
      { shape: 'ball', r: 0.07, y: 0.93, massShare: 0.12 }, // 꼭지·잎 (집게 발이 걸린다)
    ],
  },
  sheep: {
    id: 'sheep', name: { ko: '뭉치양', en: 'Puffy Sheep' }, grade: 1, top: 0.95, aimR: 0.45,
    colliders: [
      { shape: 'ball', r: 0.4, y: 0.42, massShare: 0.46 }, // 구름 털뭉치 몸 (아래)
      { shape: 'ball', r: 0.33, y: 0.6, z: -0.04, massShare: 0.18 }, // 털뭉치 몸 (위)
      { shape: 'ball', r: 0.19, y: 0.58, z: 0.46, massShare: 0.15 }, // 둥근 얼굴 (몸 앞으로 나옴)
      { shape: 'ball', r: 0.07, x: -0.27, y: 0.46, z: 0.44, massShare: 0.04 }, // 처진 귀 (집게 발이 걸린다)
      { shape: 'ball', r: 0.07, x: 0.27, y: 0.46, z: 0.44, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: -0.17, y: 0.1, z: 0.19, massShare: 0.0325 }, // 통통한 발굽 다리 4개
      { shape: 'ball', r: 0.1, x: 0.17, y: 0.1, z: 0.19, massShare: 0.0325 },
      { shape: 'ball', r: 0.1, x: -0.17, y: 0.1, z: -0.18, massShare: 0.0325 },
      { shape: 'ball', r: 0.1, x: 0.17, y: 0.1, z: -0.18, massShare: 0.0325 },
    ],
  },
  penguin: {
    id: 'penguin', name: { ko: '꼬마펭귄', en: 'Little Blue Penguin' }, grade: 2, top: 0.93, aimR: 0.3,
    colliders: [
      { shape: 'capsule', halfH: 0.13, r: 0.26, y: 0.39, massShare: 0.66 }, // 달걀형 곧은 몸
      { shape: 'ball', r: 0.18, y: 0.75, z: 0.03, massShare: 0.2 }, // 머리
      { shape: 'cuboid', hx: 0.04, hy: 0.16, hz: 0.1, x: -0.28, y: 0.43, z: -0.02, massShare: 0.07 }, // 지느러미 날개
      { shape: 'cuboid', hx: 0.04, hy: 0.16, hz: 0.1, x: 0.28, y: 0.43, z: -0.02, massShare: 0.07 },
    ],
  },
  tuatara: {
    id: 'tuatara', name: { ko: '투아타라 인형', en: 'Tuatara Buddy' }, grade: 2, top: 0.8, aimR: 0.42,
    colliders: [
      { shape: 'ball', r: 0.3, y: 0.34, z: -0.03, massShare: 0.36 }, // 웅크린 통통한 몸
      { shape: 'ball', r: 0.1, y: 0.6, z: 0.4, massShare: 0.04 }, // 주둥이
      { shape: 'ball', r: 0.17, y: 0.64, z: 0.2, massShare: 0.16 }, // 넓은 머리 (몸 위 앞)
      { shape: 'ball', r: 0.1, x: -0.192, y: 0.1, z: 0.251, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: -0.33, y: 0.1, z: 0.052, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: -0.301, y: 0.1, z: -0.187, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: -0.121, y: 0.1, z: -0.348, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: 0.121, y: 0.1, z: -0.348, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: 0.301, y: 0.1, z: -0.187, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: 0.33, y: 0.1, z: 0.052, massShare: 0.04 },
      { shape: 'ball', r: 0.1, x: 0.192, y: 0.1, z: 0.251, massShare: 0.04 },
      // ↑ 몸 둘레를 감은 꼬리 고리 (집게 발이 걸린다)
      { shape: 'ball', r: 0.085, x: -0.29, y: 0.25, z: -0.03, massShare: 0.04 }, // 위 고리 (꼬리 둘째 바퀴)
      { shape: 'ball', r: 0.085, x: 0.29, y: 0.25, z: -0.03, massShare: 0.04 },
      { shape: 'ball', r: 0.085, x: 0, y: 0.25, z: -0.32, massShare: 0.04 },
    ],
  },
  kakapo: {
    id: 'kakapo', name: { ko: '카카포 인형', en: 'Kākāpō Buddy' }, grade: 3, top: 1.05, aimR: 0.4,
    colliders: [
      { shape: 'capsule', halfH: 0.06, r: 0.35, y: 0.4, massShare: 0.6 }, // 무겁고 통통하게 선 몸
      { shape: 'ball', r: 0.25, y: 0.8, z: 0.06, massShare: 0.26 }, // 올빼미 같은 둥근 얼굴
      { shape: 'ball', r: 0.09, y: 0.68, z: 0.32, massShare: 0.03 }, // 크고 굽은 연한 부리
      { shape: 'ball', r: 0.07, y: 0.15, z: -0.34, massShare: 0.02 }, // 뒤로 나온 짧은 꼬리깃
      { shape: 'ball', r: 0.09, x: -0.13, y: 0.06, z: 0.2, massShare: 0.045 }, // 튼튼한 발
      { shape: 'ball', r: 0.09, x: 0.13, y: 0.06, z: 0.2, massShare: 0.045 },
    ],
  },
  kiwibird: {
    id: 'kiwibird', name: { ko: '키위새', en: 'Kiwi Bird' }, bossName: { ko: '대왕 키위새', en: 'Giant Kiwi Bird' }, grade: 4, top: 0.84, aimR: 0.42,
    colliders: [
      { shape: 'ball', r: 0.33, y: 0.36, massShare: 0.7 }, // 몸을 모은 둥근 달걀형 몸
      { shape: 'ball', r: 0.15, y: 0.68, z: 0.14, massShare: 0.1 }, // 작은 머리
      { shape: 'cuboid', hx: 0.03, hy: 0.03, hz: 0.12, y: 0.62, z: 0.33, massShare: 0.04 }, // 짧고 살짝 휜 부리 (집게 발이 걸린다, 끝 z 0.45)
      { shape: 'ball', r: 0.08, x: -0.14, y: 0.08, z: 0.1, massShare: 0.08 }, // 통통한 발
      { shape: 'ball', r: 0.08, x: 0.14, y: 0.08, z: 0.1, massShare: 0.08 },
    ],
  },
}

// 꼬마펭귄은 매끈해서 잘 구르고(구름 저항 낮음), 키위 열매 쿠션은 달걀형이라 잘 구르며(마찰 높임), 카카포는 무겁다. 반발 0
export const PRODUCT_TUNING_NEWZEALAND = {
  kiwifruit: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  sheep: { dens: 0.9, friction: 1.6, restitution: 0, angularDamping: 3.5 }, // 털뭉치라 마찰 큼
  penguin: { dens: 0.9, friction: 0.9, restitution: 0, angularDamping: 1.4 },
  tuatara: { dens: 1.2, friction: 1.2, restitution: 0, angularDamping: 3.5 },
  kakapo: { dens: 1.4, friction: 1.4, restitution: 0, angularDamping: 3.5 },
  kiwibird: { dens: 1.0, friction: 1.4, restitution: 0, angularDamping: 3.5 }, // 대왕판은 부피 비례로 무겁다
}

export const PRODUCT_DESC_NEWZEALAND = {
  kiwifruit: { ko: '털이 보송한 통째 키위 열매 쿠션. 잘라 연 초록 단면에 웃는 얼굴이 있어요. 꼭지와 잎을 노려 보세요!', en: 'A fuzzy whole kiwifruit cushion with a smiling face on its bright green cut side. Aim for the stem and leaves!' },
  sheep: { ko: '구름 같은 양털 뭉치에 긴 귀가 처진 뭉치양. 부드럽고 커서 잡기 쉬워요.', en: 'A puffy sheep with a cloud-like fleece and long drooping ears. Big and cuddly, so it is easy to grab.' },
  penguin: { ko: '남색 등에 하얀 배를 가진 작고 매끈한 꼬마펭귄. 잘 미끄러지니 단단히 잡아요.', en: 'A small, sleek little blue penguin with a navy back and white tummy. It slips away easily, so grab it firmly!' },
  tuatara: { ko: '등에 톱니 볏이 있고 꼬리를 몸에 둘둘 만 투아타라. 꼬리 고리에 집게를 걸어 보세요.', en: 'A tuatara with a spiky ridge on its back and its tail coiled around its body. Hook the tail ring with your claw!' },
  kakapo: { ko: '이끼색 얼룩 깃털에 올빼미 같은 얼굴의 카카포. 세계에서 가장 무거운 앵무새예요.', en: 'A moss-green, mottled Kākāpō with an owl-like face. It is the heaviest parrot in the world!' },
  kiwibird: { ko: '털 같은 갈색 깃털 몸에 아주 긴 부리! 부리에 집게를 걸어 보자. 뉴질랜드 편의 마지막 도전!', en: 'A shaggy brown body with a very long beak! Hook the beak with your claw. The final challenge of New Zealand!' },
}
