// 붐힐마을 세계지도 데이터 (2026-12): 실제 지구 지도 대신 붐힐마을 세계관 지도(assets/boomhill/map/boomhill-worldmap.png)를 쓴다.
// 그림(1536x1024, 가로) 위의 지역 좌표는 비율(0~1)이다. 지역을 누르면 그 구역의 스테이지 길로 들어간다.
export const BH_MAP_ASPECT = 1024 / 1536 // 높이 / 폭

// stages: 이 구역이 담당하는 스테이지 번호(붐힐마을 10개 스테이지를 다섯 구역으로 나눈다)
// chars: 이 마을의 메인 캐릭터(트레이·안내 아이콘은 assets/boomhill/ui/slot_<id>.png). 그 마을 스테이지에는
//        메인 캐릭터와 앞 마을 캐릭터 소량, 그 마을 물풍선만 나온다(stages/boomhill.js)
// gimmick: 이 마을 기믹 종류(src/fx.js 의 fx.type 또는 'rhythm'). null = 기믹 없음(1마을 기본 플레이).
//          2026-12-04 v39: 첫 마을말고 다음 마을부터 기믹을 배치했다(사용자 지시). 이전 나라에서 쓰던 기믹을 그대로 옮겼다.
//          이름·아이콘은 fxIntro.js GIMMICK 표를 그대로 쓴다(월드맵과 시작 팝업이 같은 말을 쓰게).
export const BOOMHILL_REGIONS = [
  {
    id: 'plaza',
    name: { ko: '붐힐 광장', en: 'Boomhill Plaza' },
    sub: { ko: '분수 광장과 낮잠 공원', en: 'Fountain plaza & nap park' },
    art: '⛲',
    x: 0.5,
    y: 0.42,
    stages: [1, 2],
    chars: ['dao', 'bazzi'],
    gimmick: null,
  },
  {
    id: 'arcade',
    name: { ko: '아케이드 거리', en: 'Arcade Street' },
    sub: { ko: '꽃밭과 리본 가게', en: 'Flower garden & ribbon shop' },
    art: '🎀',
    x: 0.255,
    y: 0.255,
    stages: [3, 4],
    chars: ['dizni', 'marid'],
    gimmick: 'rhythm',
  },
  {
    id: 'crazy',
    name: { ko: '크레이지파크', en: 'Crazy Park' },
    sub: { ko: '간식 창고와 장난감', en: 'Snack depot & toy room' },
    art: '🎡',
    x: 0.515,
    y: 0.145,
    stages: [5, 6],
    chars: ['kephi'],
    gimmick: 'pad',
  },
  {
    id: 'harbor',
    name: { ko: '버블 항구', en: 'Bubble Harbor' },
    sub: { ko: '물풍선과 버블 아레나', en: 'Water balloons & bubble arena' },
    art: '⛵',
    x: 0.5,
    y: 0.725,
    stages: [7, 8],
    chars: ['uni'],
    gimmick: 'wind',
  },
  {
    id: 'pirate',
    name: { ko: '해적의 만', en: 'Pirate Cove' },
    sub: { ko: '해적단과 대왕 로두마니', en: 'Pirates & King Lodumani' },
    art: '🏴‍☠️',
    x: 0.135,
    y: 0.675,
    stages: [9, 10],
    chars: ['lodumani'],
    gimmick: 'ice',
  },
]

// 지도 위 장식 라벨(그림에 그려진 랜드마크 이름). 좌표는 비율
export const BH_MAP_LABELS = [
  { id: 'steam', text: { ko: '스팀 공장', en: 'Steam Works' }, x: 0.7, y: 0.235 },
  { id: 'ruins', text: { ko: '고대 유적', en: 'Ancient Ruins' }, x: 0.885, y: 0.4 },
  { id: 'mine', text: { ko: '화산 광산', en: 'Volcano Mine' }, x: 0.685, y: 0.545 },
]
