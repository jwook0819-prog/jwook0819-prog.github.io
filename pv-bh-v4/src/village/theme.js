// 크리스마스 테마 설정 (순수 파일: DOM·three 없음 → node 에서 그대로 시험).
//  - 테마는 여기 한 곳에서 켜고 끈다. 꺼지면 마을·집은 예전 모습 그대로다.
//  - 시즌: 12월 1일 ~ 1월 10일(기기 시간). 테스트 빌드는 항상 켜짐(주소에 ?noxmas 가 있으면 끔 — 비교용).
//  - 크리스마스 장식 중 걸어서 부딪히는 것(큰 트리·눈사람·가로등)은 XMAS_PROPS 로 layout.js 의 장애물에 같이 들어간다.

export const XMAS_START = { m: 11, d: 1 } // 월은 0 시작(11 = 12월)
export const XMAS_END = { m: 0, d: 10 } // 1월 10일까지(그날 끝까지)

export function inXmasSeason(now = Date.now()) {
  const t = new Date(now)
  const m = t.getMonth(), d = t.getDate()
  return m === XMAS_START.m || (m === XMAS_END.m && d <= XMAS_END.d)
}

// 큰 트리(광장 오른쪽 위), 눈사람 둘(남쪽 큰길 양옆), 가로등 넷(큰길). x,z = 중심, r = 부딪히는 반지름
export const XMAS_PROPS = [
  { id: 'bigtree', kind: 'tree', x: 4.9, z: -3.9, r: 1.5 },
  { id: 'snowman1', kind: 'snowman', x: 3.0, z: 10.4, r: 0.55 },
  { id: 'snowman2', kind: 'snowman', x: -3.1, z: 11.6, r: 0.55 },
  { id: 'lamp1', kind: 'lamp', x: 2.1, z: 6.6, r: 0.3 },
  { id: 'lamp2', kind: 'lamp', x: -2.1, z: 6.6, r: 0.3 },
  { id: 'lamp3', kind: 'lamp', x: 2.1, z: 15.4, r: 0.3 },
  { id: 'lamp4', kind: 'lamp', x: -2.1, z: 15.4, r: 0.3 },
]

// 우편함 선물(이벤트 산타 모자)
export const XMAS_GIFT_ID = 'hat_event_santa'
export const XMAS_OUTFIT_IDS = ['top_event_santa', 'bottom_event_santa'] // 산타 옷(윗옷·바지) 선물

// 집 안 장식: 트리(뒤 오른쪽 모서리) · 벽난로(오른쪽 벽, 옷장과 화분 사이). 부딪히는 자리는 layout.js 가 켜졌을 때만 장애물로 넣는다
export const XMAS_HOUSE = {
  tree: { x: -1.0, z: -5.9, r: 0.85 }, // 캐릭터 바로 뒤, 뒤 벽 창문(x -1.0) 앞
  fireplace: { z: 2.4, box: { id: 'fireplace', x0: 7.35, x1: 8.3, z0: 1.3, z1: 3.5 } },
}
export const XMAS_BGM = 'assets/xmas/wintery_loop.m4a' // 겨울 BGM (CC0, public/assets/CREDITS.md 참고)
