
// 첫 실행 언어: 기기 언어로 지원 7개 언어 중 하나를 고른다(한국어가 아니면 영어로 시작하던 예전 동작을 넓힌다).
// zh 는 번체(대만·홍콩)만 지원하므로 간체(zh-CN)는 영어로 둔다
export function detectLang() {
  const l = String((typeof navigator !== 'undefined' && navigator.language) || 'ko').toLowerCase()
  if (l.startsWith('ko')) return 'ko'
  if (l.startsWith('ja')) return 'ja'
  if (l.startsWith('zh')) return /hant|tw|hk|mo/.test(l) ? 'zh-tw' : 'en'
  if (l.startsWith('es')) return 'es'
  if (l.startsWith('pt')) return 'pt'
  if (l.startsWith('ar')) return 'ar'
  return 'en'
}
// 저장소 한 곳 (storage v2). 화면 코드는 localStorage 를 직접 만지지 않고 여기만 쓴다.
//  - omg_save     : 게임 저장 JSON (아래 defaults 참고)   - omg_save_bak : 쓰기 직전의 이전 저장본 (깨짐 대비)
//  - 읽기 실패·파싱 실패 → 백업 → 그래도 실패면 새 저장(옛 omg.coins / omg.quality 값은 가져온다)
//  - 쓰기는 200ms 묶음(update 여러 번 → 한 번 저장). 앱이 백그라운드로 가면(visibilitychange/pagehide) 즉시 저장
// 나중에 Capacitor Preferences 로 바꿀 때는 이 파일 안만 고치면 된다. 개발용 값(흔들림 조절)은 아래 loadValue/saveValue 를 쓴다.
import { COIN_START } from './config.js?v=18'
import { TEST_MODE } from './testMode.js?v=18'
import { MAX_STAGES } from './rules.js?v=18'
import { sanitizeWallet, reconcile, migrateV4toV5 } from './wallet.js?v=18'
import { claimedTiers } from './dexTier.js?v=18'
import { cleanUsage } from './usage.js?v=18'
import { clampTier, clampUse } from './clawUpgrade.js?v=18'
import { defaultAvatar, sanitizeAvatar } from './avatar/avatar.js?v=18'

// 테스트 빌드(testmode)는 일반 저장과 섞이지 않게 별도 키를 쓴다 (같은 브라우저 저장소를 공유하므로)
const KEY = TEST_MODE ? 'omg_save_test' : 'omg_save'
const BAK = TEST_MODE ? 'omg_save_test_bak' : 'omg_save_bak'
export const SAVE_VERSION = 5
// 나라당 저장 칸 수 = 스테이지 수 상한(rules.js MAX_STAGES = 20). 실제 스테이지 수는 데이터 길이(stage.js stageCount)가 정한다.
// 옛 저장(별 10칸·stageKept 1~10번)은 sanitize 가 20칸으로 늘리고 없는 칸은 0 으로 채운다 → 마이그레이션 불필요, 데이터가 10→20개로 늘어도 기존 별·진행 그대로.
// (칸이 모자라면 그 번호의 별이 저장되지 않고 별 코인이 NaN 이 되므로 상한은 항상 실제 스테이지 수 이상이어야 한다 — tools/check_stages.mjs 가 검사)
export const STAGES_PER_COUNTRY = MAX_STAGES
export const KOREA_STAGES = STAGES_PER_COUNTRY // 호환용 별칭. 새 코드는 STAGES_PER_COUNTRY 를 쓴다
export const COUNTRY_IDS = ['boomhill', 'korea', 'japan', 'france', 'usa', 'brazil', 'australia', 'newzealand', 'canada'] // world.js COUNTRIES 와 같은 순서 (world.js 가 이 파일을 불러와서 여기에 둔다)
const perCountry = (f) => Object.fromEntries(COUNTRY_IDS.map((c) => [c, f()]))
// stages/space.js SPACE_PLANET_IDS 와 같은 목록. COUNTRY_IDS 와 같은 이유로 여기 따로 둔다(stages/space.js 가 이 파일을 불러와서 쓴다 — 순환 참조 방지)
const SPACE_PLANET_IDS = ['moon', 'mars', 'jupiter', 'saturn']

// 새 저장의 기본값 (무작위 없음)
function defaults(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    coins: COIN_START, // 코인 합계(무료 + 유료)
    paid: [], // 구매 코인 lot(구매 건별). 무료 코인 = coins - sum(lot.left) 로 계산하며 저장하지 않는다. 모양·규칙은 wallet.js
    inserted: 0, // 플레이 중 기계에 넣어 둔 코인 (나가면·결과가 나오면·앱을 다시 켜면 지갑으로 돌려준다)
    insertedFor: '', // inserted 가 들어 있는 스테이지 'cid:no' (앱이 꺼진 채 복구할 때 그 스테이지의 남은 횟수로 옮김)
    stageLeft: perCountry(() => ({})), // 스테이지를 벗어나며(나가기·클리어) 남긴 투입 횟수: { korea: { '스테이지번호': 남은 판 수 } }. 재입장 때 이어서 쓰고 다 쓰면 비운다. 데이터 초기화 시에도 비운다
    lastRefill: now, // 시간 충전 계산 기준 시각(ms). 충전 규칙은 economy.js
    progress: perCountry(() => ({ stars: Array(STAGES_PER_COUNTRY).fill(0) })), // stars[i] = 스테이지 i+1 의 최고 별(0~3)
    // 나라 클리어: cleared = 보스 첫 클리어, rewarded = 나라 클리어 코인 지급 완료, stamp = 여권 도장 연출을 봄
    countries: perCountry(() => ({ cleared: false, rewarded: false, stamp: false, clearedAt: 0 })),
    // 스테이지별로 이미 뽑아 둔 인형: { korea: { '스테이지번호': { 상품id: 개수 } } }. 나가도 유지, 클리어하면 그 스테이지 항목을 비운다
    stageKept: perCountry(() => ({})),
    // 유지된 개수가 있는 동안 이어 세는 판 수(별 계산용): { korea: { '스테이지번호': 판수 } }. stageKept 와 함께 비운다
    stagePlays: perCountry(() => ({})),
    // 도감: { 상품id: { count 획득 수, shards 조각, enhance 수령한 티어 단계 수 0~5(dexTier.js), seen 한 번이라도 얻음, new 아직 도감에서 안 봄 } }
    collection: {},
    dexClaimed: perCountry(() => false), // 나라 6종 완성 보상 수령
    // 퀘스트: date(기기 현지 날짜) · daily 오늘의 3개 id · progress 3개 진행 · claimed [3개 + 완료 보너스] · kinds 오늘 뽑은 상품 종류 · achievements 업적 분류별 받은 단계 수
    quests: { date: '', daily: [], progress: [0, 0, 0], claimed: [false, false, false, false], kinds: [], achievements: { dolls: 0, stages: 0, dex: 0, stars: 0, countries: 0, drops: 0 } },
    // 주간 퀘스트(weekly.js): week = 이번 주 월요일 날짜(YYYY-MM-DD, 기기 현지), progress/claimed = 퀘스트 id별 진행·수령, kinds = 이번 주 얻은 인형 종류, days = 이번 주 출석한 날짜. 옛 저장에는 없어 merge 가 기본값으로 채운다(버전 올림 불필요)
    weekly: { week: '', progress: {}, claimed: {}, kinds: [], days: [] },
    // 일일 출석(attendance.js): 실제 한 달 달력. 월 키·받은 날 번호 배열·마지막 수령 날짜. 옛 저장에는 없어 merge 가 기본값으로 채운다(버전 올림 불필요)
    // 개발자 후원(후원자의 섬·트로피): tiers = 후원 금액별(1천·5천·1만·10만 원) 누적 횟수, seen = 섬이 열리는 비행 연출을 본 적 있는지. 옛 저장에는 없어 merge 가 기본값으로 채운다
    // sup/supN = 개발자 후원 합계 금액(원)·횟수, buy/buyN = 그 밖의 구매 합계·횟수, seeded = 이전 구매 내역으로 buy 를 한 번 채웠는지. 트로피는 sup+buy 합산 금액으로 받는다
    supporter: { sup: 0, supN: 0, buy: 0, buyN: 0, seeded: false, seen: false, intro: false }, // intro = 비밀의 섬 첫 입장 설명 팝업을 봤는지(옛 저장은 merge 가 false 로 채움)
    attendance: { month: '', days: [], last: '', total: 0, plusDay: '', nudgeDay: '', lastBase: 0 }, // 한 달 달력: month = 'YYYY-MM', days = 이번 달 받은 일 번호(월이 바뀌면 비움), last = 마지막 수령 날짜(시계 되돌리기 방어), lastBase = 마지막 수령의 배수 전 코인(출석 플러스 차액용), plusDay = 플러스 보상·차액을 지급한 날짜(중복 방지), nudgeDay = 추천 배너를 닫은 날짜. 주간·월 보상 지급 여부는 days 로 계산
    // 권리형 상품 사용 개시 기록(usage.js, 환불 신청서 판정용): enter = 나라별 스테이지 첫/최근 입장 시각, adSkip = 광고 제거 상태에서 전면 광고 차례를 넘긴 첫/최근 시각. 옛 저장에는 없어 merge 가 기본값으로 채운다(버전 올림 불필요)
    usage: { enter: perCountry(() => ({ first: 0, last: 0 })), adSkip: { first: 0, last: 0 } },
    passPromoHideDay: '', // 상점 프리미엄 패스 소개 팝업의 '오늘 다시 보지 않기'를 누른 날짜(기기 현지 YYYY-MM-DD). 그 날짜와 같은 날에만 숨기고 자정이 지나면 다시 뜬다. 옛 저장에는 없어 merge 가 ''로 채운다(버전 올림 불필요)
    tutorialDone: false, // 첫 스테이지 입장 가이드·연습 게임(tutorial.js)을 봤거나 건너뛰었는가. 옛 저장에는 없어 merge 가 false 로 채운다(버전 올림 불필요). 설정의 [튜토리얼 다시 보기]가 false 로 되돌린다
    clawTier: 0, // 집게 업그레이드 단계 0~4(clawUpgrade.js, 4 = 4발 집게). 0 = 기본 집게. 옛 저장에는 없어 merge 가 0 으로 채운다(버전 올림 불필요)
    clawUse: -1, // 쓸 집게 단계: -1 = 자동(가진 최고 단계), 0~clawTier = 그 단계(캐릭터 페이지 [집게] 탭). 옛 저장에는 없어 merge 가 -1 로 채운다 = 이전과 같은 동작
    clawFingers: 4, // 전설(4단계) 보유자가 플레이 화면에서 고른 발 개수 3|4 (clawUpgrade.js). 옛 저장에는 없어 merge 가 4 로 채운다 = 이전과 같은 동작(버전 올림 불필요)
    avatar: defaultAvatar(), // 내 캐릭터·꾸미기(avatar/avatar.js, 기획서 §6-1): made 만들기 끝냄 · gift 기본 세트 선물 받음 · body/skin/hair/hairColor/name · equip 슬롯별 착용 · owned 보유 · fresh 새 아이템. 옛 저장에는 없어 merge 가 기본값으로 채운다(버전 올림 불필요)
    fxIntroSeen: [], // 나라 기믹 '첫 등장 카드'(fxIntro.js)를 본 나라 id 목록. 나라당 1회. 옛 저장에는 없어 merge 가 []로 채운다(버전 올림 불필요)
    // 우주 히든 스테이지(docs/planning/SPACE_STAGE_PLAN.md 9절): 나라 인프라(COUNTRY_IDS 등)와 완전히 분리된 자체 진행 저장.
    // key = `${planetId}:${스테이지 번호}` (예: 'moon:1'). kept = 유지된 인형 개수, plays = 이어 세는 판 수, stars = 최고 별(0~3).
    // left = 나가며 남긴 투입 횟수(나라의 stageLeft 와 같은 역할). planets = 행성별 완전 정복(보스 클리어) 기록(나라의 countries 와 같은 역할).
    // 옛 저장에는 없어 merge 가 기본값으로 채운다(버전 올림 불필요)
    space: { kept: {}, plays: {}, stars: {}, left: {}, planets: Object.fromEntries(SPACE_PLANET_IDS.map((id) => [id, { cleared: false, rewarded: false, stamp: false, clearedAt: 0 }])) },
    // quality: 'auto' | 'high' | 'low' · qualityManual: 사용자가 설정에서 직접 고른 값인가(아니면 자동 조정 대상) · perfLevel: 자동 조정이 내려간 성능 단계(-1 = 아직 없음, 0~3)
    settings: { quality: 'auto', qualityManual: false, perfLevel: -1, lang: detectLang(), vibration: true, music: true, sfx: true }, // lang: 첫 실행은 기기 언어로 고른다(detectLang)
    stats: { plays: 0, drops: 0, dolls: 0 }, // plays 낸 판 수 · drops 집게 내린 수 · dolls 인형 누적 획득
  }
}

// 이전 버전 저장을 한 칸씩 올린다. MIGRATIONS[n] = n → n+1 (지금은 v1 이 처음이라 비어 있음)
const MIGRATIONS = {
  // v1 → v2: 나라 클리어를 countries 로, 도감 NEW 표시(안 본 것), 누적 인형 수
  1: (o) => {
    const k = (o.progress && o.progress.korea) || {}
    o.countries = { korea: { cleared: !!k.cleared, rewarded: false, stamp: false, clearedAt: 0 } }
    delete k.cleared
    const cs = Object.values(o.collection || {})
    for (const c of cs) {
      c.new = c.seen !== true
      c.seen = true
    }
    o.stats = { ...o.stats, dolls: cs.reduce((a, c) => a + (c.count || 0), 0) }
    o.version = 2
    return o
  },
  // v2 → v3: 스테이지별로 뽑아 둔 인형 개수(stageKept)
  2: (o) => {
    o.stageKept = { korea: {} }
    o.version = 3
    return o
  },
  // v3 → v4: 유지된 개수와 함께 이어 세는 판 수(stagePlays)
  3: (o) => {
    o.stagePlays = { korea: {} }
    o.version = 4
    return o
  },
  // v4 → v5: 구매 코인 lot(paid). 기존 coins 는 전부 무료로 이관된다
  4: migrateV4toV5,
}

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v)
}

// 모르는 값·빠진 값을 기본값으로 메우며 합친다 (종류가 다른 값은 기본값 유지)
function merge(base, saved) {
  const out = { ...base }
  for (const k of Object.keys(saved)) {
    if (!(k in base)) out[k] = saved[k] // 새 키 (collection 의 상품 id 등)
    else if (isObj(base[k]) && isObj(saved[k])) out[k] = merge(base[k], saved[k])
    else if (typeof base[k] === typeof saved[k] && Array.isArray(base[k]) === Array.isArray(saved[k])) out[k] = saved[k]
  }
  return out
}

function sanitize(s) {
  sanitizeWallet(s, COIN_START) // coins(손상 시 COIN_START + 유료 잔량)와 paid(lot) 정리, 합계보다 큰 유료 잔량 보정
  s.inserted = Number.isFinite(s.inserted) ? Math.max(0, Math.floor(s.inserted)) : 0
  if (!Number.isFinite(s.lastRefill)) s.lastRefill = Date.now()
  const keptAll = {}
  const playsAll = {}
  for (const cid of COUNTRY_IDS) {
    const st = s.progress[cid].stars
    s.progress[cid].stars = Array.from({ length: STAGES_PER_COUNTRY }, (_, i) => Math.max(0, Math.min(3, Math.floor(st[i]) || 0)))
    // 스테이지별 유지 개수: 1~STAGES_PER_COUNTRY 번호만, 상품 id → 1 이상의 정수만
    const kept = {}
    for (let n = 1; n <= STAGES_PER_COUNTRY; n++) {
      const e = s.stageKept[cid][n]
      if (!isObj(e)) continue
      const clean = {}
      for (const [id, v] of Object.entries(e)) if (Math.floor(v) > 0) clean[id] = Math.floor(v)
      if (Object.keys(clean).length) kept[n] = clean
    }
    keptAll[cid] = kept
    const sp = {}
    for (const n of Object.keys(kept)) {
      const p = Math.floor(s.stagePlays[cid][n])
      if (p > 0) sp[n] = p // 유지된 개수가 없는 스테이지의 판 수는 버린다
    }
    playsAll[cid] = sp
  }
  if (typeof s.insertedFor !== 'string') s.insertedFor = ''
  const leftAll = {}
  for (const cid of COUNTRY_IDS) {
    const l = {}
    const src = isObj(s.stageLeft[cid]) ? s.stageLeft[cid] : {}
    for (let n = 1; n <= STAGES_PER_COUNTRY; n++) {
      const v = Math.floor(src[n])
      if (v > 0) l[n] = Math.min(v, 999)
    }
    leftAll[cid] = l
  }
  s.stageLeft = leftAll
  s.stageKept = keptAll
  s.stagePlays = playsAll
  for (const [id, c] of Object.entries(s.collection)) {
    // 도감 항목은 항상 같은 모양으로
    s.collection[id] = isObj(c)
      ? { count: Math.max(0, Math.floor(c.count) || 0), shards: Math.max(0, Math.floor(c.shards) || 0), enhance: claimedTiers(c.enhance), seen: c.seen === true, new: c.new === true }
      : { count: 0, shards: 0, enhance: 0, seen: false, new: false }
  }
  const q = s.quests
  q.progress = [0, 1, 2].map((i) => Math.max(0, Math.floor(q.progress[i]) || 0))
  q.claimed = [0, 1, 2, 3].map((i) => q.claimed[i] === true)
  q.daily = q.daily.filter((x) => typeof x === 'string').slice(0, 3)
  if (q.daily.length !== 3) {
    q.daily = []
    q.date = '' // 모양이 깨졌으면 다음 확인 때 새로 만든다
  }
  for (const k of Object.keys(q.achievements)) q.achievements[k] = Math.max(0, Math.floor(q.achievements[k]) || 0)
  const wk = s.weekly
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wk.week)) wk.week = ''
  const cleanMap = (m, f) => Object.fromEntries(Object.entries(isObj(m) ? m : {}).map(([k, v]) => [k, f(v)]))
  wk.progress = cleanMap(wk.progress, (v) => Math.min(1e6, Math.max(0, Math.floor(v) || 0)))
  wk.claimed = cleanMap(wk.claimed, (v) => v === true)
  wk.kinds = [...new Set((Array.isArray(wk.kinds) ? wk.kinds : []).filter((x) => typeof x === 'string'))]
  wk.days = [...new Set((Array.isArray(wk.days) ? wk.days : []).filter((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)))]
  const sp = s.supporter
  for (const k of ['sup', 'supN', 'buy', 'buyN']) sp[k] = Math.max(0, Math.min(1e9, Math.floor(sp[k]) || 0))
  sp.seeded = sp.seeded === true
  sp.seen = sp.seen === true
  sp.intro = sp.intro === true
  const at = s.attendance
  at.total = Math.max(0, Math.floor(at.total) || 0)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(at.last)) at.last = ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(at.plusDay)) at.plusDay = ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(at.nudgeDay)) at.nudgeDay = ''
  if (!/^\d{4}-\d{2}$/.test(at.month)) at.month = '' // 한 달 달력 구조: 월 키 YYYY-MM
  at.days = [...new Set((Array.isArray(at.days) ? at.days : []).map((x) => Math.floor(x)).filter((x) => x >= 1 && x <= 31))].sort((a, b) => a - b)
  at.lastBase = Math.min(100000, Math.max(0, Math.floor(at.lastBase) || 0))
  for (const k of ['next', 'streak', 'perfect', 'brokenSeen']) delete at[k] // 옛 연속식·누적식 항목은 버린다(이번 달 기록이 없으면 빈 달력에서 시작, 폭탄·중복 지급 없음)
  if (typeof s.passPromoHideDay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.passPromoHideDay)) s.passPromoHideDay = ''
  s.fxIntroSeen = [...new Set(s.fxIntroSeen.filter((x) => typeof x === 'string'))] // 기믹 카드를 본 나라 id: 문자열만, 중복 없이
  // 우주 히든 스테이지 저장 정리: key 는 'planetId:번호' 문자열만, kept 는 { 상품id: 1 이상 정수 }, plays·stars 는 0 이상 정수(별은 0~3)
  if (!isObj(s.space)) s.space = { kept: {}, plays: {}, stars: {} }
  const spKept = {}
  for (const [k, v] of Object.entries(isObj(s.space.kept) ? s.space.kept : {})) {
    if (!isObj(v)) continue
    const clean = {}
    for (const [id, n] of Object.entries(v)) if (Math.floor(n) > 0) clean[id] = Math.floor(n)
    if (Object.keys(clean).length) spKept[k] = clean
  }
  s.space.kept = spKept
  s.space.plays = Object.fromEntries(Object.entries(isObj(s.space.plays) ? s.space.plays : {}).filter(([k]) => spKept[k]).map(([k, v]) => [k, Math.max(0, Math.floor(v) || 0)]))
  s.space.stars = Object.fromEntries(Object.entries(isObj(s.space.stars) ? s.space.stars : {}).map(([k, v]) => [k, Math.max(0, Math.min(3, Math.floor(v) || 0))]))
  // 나가며 남긴 투입 횟수(나라의 stageLeft 와 같은 모양): 양의 정수만
  s.space.left = Object.fromEntries(Object.entries(isObj(s.space.left) ? s.space.left : {}).map(([k, v]) => [k, Math.max(0, Math.min(999, Math.floor(v) || 0))]).filter(([, v]) => v > 0))
  // 행성 완전 정복(보스 클리어) 기록: 알려진 행성 4개만, 모양 깨졌으면 기본값
  const planets = {}
  for (const id of SPACE_PLANET_IDS) {
    const p = isObj(s.space.planets) && isObj(s.space.planets[id]) ? s.space.planets[id] : {}
    planets[id] = { cleared: p.cleared === true, rewarded: p.rewarded === true, stamp: p.stamp === true, clearedAt: Number.isFinite(p.clearedAt) ? p.clearedAt : 0 }
  }
  s.space.planets = planets
  s.clawTier = clampTier(s.clawTier) // 정수 0~4 만 (깨진 값은 0)
  s.clawUse = clampUse(s.clawUse) // 정수 0~4 아니면 -1(자동)
  s.clawFingers = s.clawFingers === 3 ? 3 : 4 // 3 또는 4 만 (깨진 값은 4)
  sanitizeAvatar(s) // 캐릭터 값 정리(깨진 값은 기본값, 모르는 아이템 id 는 보유에 남김)
  s.usage = cleanUsage(s.usage, COUNTRY_IDS)
  if (!['auto', 'high', 'low'].includes(s.settings.quality)) s.settings.quality = 'auto'
  s.settings.qualityManual = s.settings.qualityManual === true
  if (!Number.isInteger(s.settings.perfLevel) || s.settings.perfLevel < -1 || s.settings.perfLevel > 3) s.settings.perfLevel = -1
  if (!['ko', 'en'].includes(s.settings.lang)) s.settings.lang = 'ko'
  return s
}

function parse(text) {
  if (!text) return null
  try {
    let obj = JSON.parse(text)
    if (!isObj(obj) || !Number.isFinite(obj.version)) return null
    while (obj.version < SAVE_VERSION) {
      const fn = MIGRATIONS[obj.version]
      if (!fn) return null
      obj = fn(obj)
    }
    return sanitize(merge(defaults(), obj))
  } catch {
    return null
  }
}

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)
  }
}

// 1.5단계까지 쓰던 값(omg.coins, omg.quality)을 새 저장으로 옮긴다
function fromLegacy() {
  const s = defaults()
  try {
    const coins = JSON.parse(read('omg.coins'))
    if (Number.isFinite(coins)) s.coins = Math.max(0, Math.floor(coins))
  } catch {
    // 무시
  }
  try {
    const q = JSON.parse(read('omg.quality'))
    if (q === 'high' || q === 'low') s.settings.quality = q
  } catch {
    // 무시
  }
  return s
}

let state = null
let timer = 0
const listeners = new Set()

export function load() {
  if (state) return state
  state = parse(read(KEY))
  if (!state) {
    // 본 저장이 없거나 깨짐 → 백업 → 옛 값. 복구한 내용은 바로 본 저장에 다시 쓴다
    state = parse(read(BAK)) || fromLegacy()
    save()
  }
  return state
}

export const get = () => state || load()

export function save() {
  clearTimeout(timer)
  timer = 0
  if (!state) return
  reconcile(state) // 방어: 유료 잔량이 합계를 넘은 채 디스크에 쓰이지 않게
  try {
    try {
      const prev = localStorage.getItem(KEY)
      if (prev && parse(prev)) localStorage.setItem(BAK, prev) // 멀쩡한 이전 저장본만 백업으로 (깨진 값이 백업을 덮지 않게)
    } catch {
      // 백업 쓰기 실패(용량 등)가 본 저장까지 막지 않게 따로 처리한다
    }
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // 저장 실패는 무시한다 (게임은 계속)
  }
}

// 변경 알림: 화면 쪽 리스너가 예외를 던져도 호출자(보상 정산 등)를 중단시키지 않는다
function notify() {
  for (const l of listeners) {
    try {
      l(state)
    } catch (e) {
      console.error('[저장소] 변경 알림 처리 실패', e)
    }
  }
}

// 값을 고치고 저장을 예약한다. fn(state) 안에서 직접 고치면 된다.
export function update(fn) {
  fn(get())
  reconcile(state) // 어디서 s.coins 를 직접 고쳐도 유료 잔량(paid)이 합계를 넘지 않게 맞춘다(오래된 lot 부터 깎음)
  clearTimeout(timer)
  timer = setTimeout(save, 200)
  notify()
}

export function onChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// 데이터 초기화: 언어 설정만 남기고 모두 새로 시작
export function reset() {
  const lang = get().settings.lang
  // 초기화로 사라지는 남은 유료 코인 기록을 별도 키에 남긴다(구매 내역의 '초기화로 사라짐' 표시·CS 확인용)
  try {
    const lost = (get().paid || []).filter((l) => l.left > 0).map((l) => ({ orderId: l.orderId, productId: l.productId, left: l.left, at: l.at, lostAt: Date.now() }))
    if (lost.length) {
      const prev = loadValue('lotsLost', [])
      saveValue('lotsLost', (Array.isArray(prev) ? prev : []).concat(lost).slice(-100))
    }
  } catch {
    // 기록 실패는 무시 (초기화는 계속)
  }
  state = defaults()
  state.settings.lang = lang
  // 이전 저장본(백업)도 함께 지운다: 본 저장이 손상됐을 때 초기화 전 진행·유료 코인이 되살아나지 않게
  try {
    localStorage.removeItem(BAK)
    localStorage.removeItem(KEY)
  } catch {
    // 지우기 실패는 무시
  }
  save()
  notify()
}

// ---- 우주 히든 스테이지 진행 (나라 인프라와 분리, docs/planning/SPACE_STAGE_PLAN.md 9절) ----
const spaceKey = (planetId, no) => `${planetId}:${no}`
export function spaceKept(planetId, no) {
  return { ...(get().space.kept[spaceKey(planetId, no)] || {}) }
}
export function spaceAcquire(planetId, no, id) {
  update((s) => {
    const k = spaceKey(planetId, no)
    const e = s.space.kept[k] || (s.space.kept[k] = {})
    e[id] = (e[id] || 0) + 1
  })
}
export function spacePlays(planetId, no) {
  return get().space.plays[spaceKey(planetId, no)] || 0
}
export function spaceSetPlays(planetId, no, n) {
  update((s) => (s.space.plays[spaceKey(planetId, no)] = Math.max(0, Math.floor(n) || 0)))
}
export function spaceClearProgress(planetId, no) {
  update((s) => {
    const k = spaceKey(planetId, no)
    delete s.space.kept[k]
    delete s.space.plays[k]
  })
}
export function spaceStars(planetId, no) {
  return get().space.stars[spaceKey(planetId, no)] || 0
}
export function spaceSetStars(planetId, no, n) {
  update((s) => {
    const k = spaceKey(planetId, no)
    if (n > (s.space.stars[k] || 0)) s.space.stars[k] = n
  })
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save()
  })
  window.addEventListener('pagehide', save)
}

// ---- 개발용 단순 값 (흔들림 조절 패널 등). 게임 저장과 별개 키 'omg.<key>' ----
const PREFIX = 'omg.'
export function loadValue(key, fallback) {
  const raw = read(PREFIX + key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}
export function saveValue(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // 무시
  }
}
