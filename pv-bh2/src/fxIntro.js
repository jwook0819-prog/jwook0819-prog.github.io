// 나라 기믹 안내 틀 (신규 나라 공통 UI, 기획서 3-5). 순수 데이터 + 계산만 있다 (화면·저장은 screens/fxintro.js, startpopup.js, storage.js).
// 새 나라(뉴질랜드·캐나다·싱가포르·멕시코)는 아래 GIMMICK·INTRO 에 데이터만 더하면 된다. 문구는 { ko, en }.
//   GIMMICK[type]   기믹 종류(stage.fx.type 또는 'rhythm') → 이름·아이콘 글자. 시작 팝업 '특별 규칙' 줄에 "이름 · N초마다" 로 쓴다 (period 가 있을 때만 주기 표시)
//   INTRO[country]  첫 등장 카드 { gimmick, auto, title, body }. auto = 기믹 스테이지에 처음 들어갈 때 자동으로 띄울지 (브라질은 안 띄우고 줄을 눌러 볼 때만)
// 기믹 첫 스테이지(3번) 입장 직후 나라당 1회: 기믹이 있는 스테이지에 들어갔고 아직 안 본 나라면 띄운다 (번호를 따로 두지 않아 순서가 바뀌어도 맞다).

// 기믹 종류별 이름·아이콘 글자
export const GIMMICK = {
  pad: { icon: '⤴', name: { ko: '깡충 패드', en: 'Hop pads' } }, // 호주
  rhythm: { icon: '♪', name: { ko: '리듬 바닥', en: 'Rhythm floor' } }, // 브라질 (src/rhythm.js, 안 B: 안내만)
  wind: { icon: '≋', name: { ko: '산들바람', en: 'Breezy wind' } }, // 뉴질랜드 (집게에만 부는 바람, src/fx.js wind)
  ice: { icon: '❄', name: { ko: '얼음 바닥', en: 'Ice floor' }, note: { ko: '미끄러워요', en: 'slippery' } }, // 캐나다 (마찰 낮은 얼음판, src/fx.js ice. 주기가 없어 줄에는 note 를 붙인다)
  // durian(싱가포르) · butterfly(멕시코) 는 해당 나라 때 여기에 추가
}

// 나라별 첫 등장 카드 문구 (호주는 기획서 4-1 그대로)
export const INTRO = {
  australia: {
    gimmick: 'pad',
    auto: true,
    title: { ko: '깡충 패드!', en: 'Hop pads!' },
    body: {
      ko: '패드 위 인형은 박자마다 화살표 쪽으로 톡 튀어요. 패드가 밝아지면 곧 튀어요.',
      en: 'Plushies on a pad hop toward the arrow on every beat. When the pad lights up, get ready!',
    },
  },
  newzealand: {
    gimmick: 'wind',
    auto: true,
    title: { ko: '산들바람!', en: 'Breezy!' },
    body: {
      ko: '풍향 자루가 부풀면 바람이 집게를 살짝 밀어요. 잡은 인형은 바람에 떨어지지 않아요.',
      en: "When the windsock puffs up, the wind nudges your claw. It never knocks out a plushie you've grabbed.",
    },
  },
  canada: {
    gimmick: 'ice',
    auto: true,
    title: { ko: '꽁꽁 언 얼음!', en: 'Slippery ice!' },
    body: {
      ko: '반짝이는 얼음 위 인형은 쭉 미끄러져요. 살짝 밀어서 출구로 보내 보세요.',
      en: 'Plushies slide a long way on the shiny ice. Try nudging one toward the chute!',
    },
  },
  brazil: {
    gimmick: 'rhythm',
    auto: false, // 기존 나라는 첫 입장 카드 없이, 시작 팝업 줄을 눌렀을 때만
    title: { ko: '리듬 바닥!', en: 'Rhythm floor!' },
    body: {
      ko: '바닥이 박자마다 살짝 흔들려 인형이 출구 쪽으로 조금씩 움직여요.',
      en: 'The floor shakes on every beat and nudges plushies a little toward the exit.',
    },
  },
}

// 다음에 나올 나라 예고 (세계 지도 "곧 출발", 날짜 약속 없음). 이미 COUNTRIES 에 들어온 나라는 건너뛴다
export const NEXT_COUNTRIES = [
  { id: 'newzealand', name: { ko: '뉴질랜드', en: 'New Zealand' } },
  { id: 'canada', name: { ko: '캐나다', en: 'Canada' } },
  { id: 'singapore', name: { ko: '싱가포르', en: 'Singapore' } },
  { id: 'mexico', name: { ko: '멕시코', en: 'Mexico' } },
]
export const nextCountry = (openIds) => NEXT_COUNTRIES.find((c) => !openIds.includes(c.id)) || null

// 스테이지의 기믹: { type, period|null } 또는 없음(null). 브라질은 rhythm 필드, 새 나라는 fx 필드
export function gimmickOf(stage) {
  if (stage?.fx && stage.fx.type && GIMMICK[stage.fx.type]) return { type: stage.fx.type, period: Number(stage.fx.period) > 0 ? Number(stage.fx.period) : null }
  if (stage?.rhythm) return { type: 'rhythm', period: Number(stage.rhythm.period) > 0 ? Number(stage.rhythm.period) : null }
  return null
}

const pick = (o, lang) => (o && (o[lang] || o.ko)) || ''
const num = (n) => String(Math.round(n * 10) / 10) // 2.4 → "2.4", 3 → "3"

// 시작 팝업 '특별 규칙' 줄: { type, icon, text, country } 또는 null. everyFmt(lang, n) 는 "{n}초마다" 문구 (i18n)
export function ruleLine(stage, lang, everyFmt) {
  const g = gimmickOf(stage)
  if (!g) return null
  const name = pick(GIMMICK[g.type].name, lang)
  return { type: g.type, icon: GIMMICK[g.type].icon, text: g.period ? `${name} · ${everyFmt(num(g.period))}` : GIMMICK[g.type].note ? `${name} · ${pick(GIMMICK[g.type].note, lang)}` : name, country: stage.countryId }
}

// 이 나라 카드를 지금 자동으로 띄울까: 기믹 스테이지이고 auto 이며 아직 안 본 나라
export function shouldShowIntro(seen, countryId, stage) {
  const it = INTRO[countryId]
  return !!(it && it.auto && gimmickOf(stage) && !(seen || []).includes(countryId))
}

// 본 나라 목록에 추가한 새 목록 (중복 없음, 원본은 그대로)
export const withSeen = (seen, countryId) => ((seen || []).includes(countryId) ? [...seen] : [...(seen || []), countryId])

// 카드 내용 { icon, title, body } (없으면 null)
export function introCard(countryId, lang) {
  const it = INTRO[countryId]
  if (!it) return null
  return { icon: GIMMICK[it.gimmick]?.icon || '', title: pick(it.title, lang), body: pick(it.body, lang) }
}
