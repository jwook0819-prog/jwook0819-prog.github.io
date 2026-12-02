// 오픈소스 라이선스 목록 (설정 > 문의하기 > 오픈소스 라이선스 화면). 새 라이브러리·폰트를 넣으면 여기와 public/assets/CREDITS.md 에 함께 적는다.
// copyright 는 선택 항목(저장소 LICENSE 의 Copyright 줄, 있으면 화면에 표시). admob·revenuecat 은 2026-10-20 GitHub LICENSE 로 확인함.
// verified: false 인 항목은 이 PC 에서 패키지의 LICENSE 를 직접 열어 보지 못한 값이다(화면에 [확인 필요]로 표시됨).
// TODO(출시 전): 대표 PC 에서 node_modules/<패키지>/package.json 의 "license" 와 LICENSE 파일을 확인하고 verified 를 true 로 바꾼다.
//   (출시 게이트 check-release 엄격 모드는 licenses.js 에 verified:false 가 남아 있으면 막는다)
export const LICENSES = [
  { name: 'three', license: 'MIT', url: 'https://github.com/mrdoob/three.js', verified: true },
  { name: '@dimforge/rapier3d-compat', license: 'Apache-2.0', url: 'https://github.com/dimforge/rapier.js', verified: true },
  { name: '@capacitor/core, @capacitor/android', license: 'MIT', url: 'https://github.com/ionic-team/capacitor', verified: true },
  { name: '@capacitor-community/admob', license: 'MIT', copyright: 'Copyright (c) 2021 Capacitor Community', url: 'https://github.com/capacitor-community/admob', verified: true },
  { name: '@revenuecat/purchases-capacitor', license: 'MIT', copyright: 'Copyright (c) 2023 RevenueCat, Inc.', url: 'https://github.com/RevenueCat/purchases-capacitor', verified: true },
  { name: 'Jua (주아)', license: 'SIL OFL 1.1', url: 'https://fonts.google.com/specimen/Jua', verified: true },
  { name: 'Pretendard', license: 'SIL OFL 1.1', url: 'https://github.com/orioncactus/pretendard', verified: true },
]
