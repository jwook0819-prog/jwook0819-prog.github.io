// 캐릭터 만들기 화면(screens/avatarmake.js)의 단계 로직. 순수 파일(DOM·three 없음) → node 에서 그대로 시험. 기획서 §5-1·§9-2
import { validateName, NAME_MAX_HANGUL, NAME_MAX_LATIN } from './avatar.js?v=25'
import { STARTER_IDS, SKIN_DEFAULT, HAIR_COLOR_DEFAULT, HAIR_COLOR_IDS, BODIES, BOOMHILL_LOOK_IDS, BOOMHILL_CHARS, BODY_COLOR_IDS, BODY_COLOR_DEFAULT } from './avatarData.js?v=25'

// 1 이름 · 2 성별 · 3 붐힐 캐릭터(다오·배찌…) · 4 피부색 · 5 헤어(머리형+머리색). 환영·완성(선물) 화면 없음: 마지막 단계의 [완료]가 저장한다
// 2026-12: 붐힐마을 캐릭터 스타일을 기본으로 고를 수 있게 'char' 단계를 넣었다(직접 만들기 = look 없음).
export const STEPS = ['name', 'gender', 'char', 'skin', 'hair']
export const STEP_COUNT = STEPS.length
export const STEP_NAME = 0
export const STEP_CHAR = 2
export const STEP_LAST = 4
export const NAME_INPUT_MAX = 20 // 입력칸에서 받는 글자 수(너무 길면 "길어요"라고 알려 주기 위해 검증 한도보다 넉넉히)

// 기본값이 미리 골라져 있다 → [다음]만 눌러도 끝까지 간다 (건너뛰기 버튼 없음)
// 2026-12: 처음엔 다오(무료 캐릭터)가 골라진 채로 시작한다 — 직접 만들기·배찌도 바로 고를 수 있다
export const newMake = () => ({ step: 0, body: 'm', skin: SKIN_DEFAULT, hair: 0, hairColor: HAIR_COLOR_DEFAULT, look: 'dao', bodyColor: BODY_COLOR_DEFAULT, name: '' })

// ---------- 이름 실시간 안내 ----------
// 입력 중 호출: { ok, name, reason(chars|long|bad|private|null), empty, count, max, msg('ok'|'empty'|'chars'|'long'|'bad') }
//  - 금칙어·개인정보 패턴은 어떤 단어인지 알려 주지 않고 'bad' 하나로만 안내한다(§9-2)
export function nameStatus(raw) {
  const text = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : ''
  const v = validateName(raw)
  const latinOnly = /^[0-9A-Za-z ]*$/.test(text)
  const max = latinOnly ? NAME_MAX_LATIN : NAME_MAX_HANGUL
  let msg = 'ok'
  if (!text) msg = 'empty'
  else if (!v.ok) msg = v.reason === 'chars' ? 'chars' : v.reason === 'long' ? 'long' : 'bad'
  return { ok: v.ok, name: v.name, reason: v.reason, empty: !text, count: text.length, max, msg }
}

// ---------- 단계 이동 ----------
export const canNext = (m) => (m.step === STEP_NAME ? nameStatus(m.name).ok : true)
// 붐힐 캐릭터를 고른 경우: 피부·머리는 그 캐릭터의 얼굴·후드를 쓰므로 '캐릭터' 단계가 마지막이다
export const isCharLook = (m) => !!m.look
export const isLast = (m) => m.step === STEP_LAST || (isCharLook(m) && m.step >= STEP_CHAR)
export function next(m) {
  if (isLast(m) || !canNext(m)) return false
  m.step++
  return true
}
export function prev(m) {
  if (m.step <= 0) return false
  m.step--
  return true
}
// 안드로이드 백 버튼: 첫 단계는 무시, 그 외는 이전 단계. 만들기를 우회해 나갈 수 없다
export function back(m) {
  return prev(m)
}

// ---------- 고르기 ----------
export function setBody(m, body) {
  if (!BODIES.includes(body)) return false
  if (m.body !== body) { m.body = body; m.hair = 0 } // 성별이 바뀌면 그 성별의 머리형 1번부터
  return true
}
export function setSkin(m, n) {
  if (!Number.isInteger(n) || n < 0 || n > 5) return false
  m.skin = n
  return true
}
export function setHair(m, n) {
  if (!Number.isInteger(n) || n < 0 || n > 3) return false
  m.hair = n
  return true
}
export function setHairColor(m, id) {
  if (!HAIR_COLOR_IDS.includes(id)) return false
  m.hairColor = id
  return true
}
// 붐힐마을 캐릭터 고르기: 후드 색·옷 색·피부색을 그 캐릭터 기본값으로 맞춘다. '' = 직접 만들기(머리)
export function setLook(m, id) {
  if (id !== '' && !BOOMHILL_LOOK_IDS.includes(id)) return false
  m.look = id
  const c = BOOMHILL_CHARS.find((x) => x.id === id)
  if (c) {
    m.hairColor = c.hood
    m.bodyColor = c.suit
    m.skin = c.skin
  }
  return true
}
export function setBodyColor(m, id) {
  if (!BODY_COLOR_IDS.includes(id)) return false
  m.bodyColor = id
  return true
}
export function setName(m, raw) {
  m.name = typeof raw === 'string' ? raw.slice(0, NAME_INPUT_MAX) : ''
}

// ---------- 그림 / 확정 ----------
// 미리보기 상태(buildFromState 입력). 기본 아이템은 장착하지 않으므로 처음부터 끝까지 속옷 차림 몸(착용 없음)
const naked = () => ({ hat: '', top: '', bottom: '', shoes: '', acc: '' })
export const previewState = (m) => ({ body: m.body, skin: m.skin, hair: m.hair, hairColor: m.hairColor, look: m.look, bodyColor: m.bodyColor, equip: naked() })
// 성별 단계용 남/여 한 쌍 그림 상태 (피부·머리는 기본값)
export const pairState = (body) => previewState({ ...newMake(), body })

// avatar.js finishMake 에 넘길 선택값
export const toChoice = (m) => ({ body: m.body, skin: m.skin, hair: m.hair, hairColor: m.hairColor, look: m.look, bodyColor: m.bodyColor, name: nameStatus(m.name).name })
export const giftIds = () => STARTER_IDS.slice()

// 완료 로딩 시간(ms): 깜빡임 방지 최소 표시 / 홈 그림 만들기를 기다리는 최대
export const LOAD_MIN_MS = 400
export const LOAD_MAX_MS = 6000

// ---------- 표시 시점 ----------
const isObj = (v) => !!v && typeof v === 'object'
// 기존 이용자(튜토리얼을 마쳤거나 한국 1번을 깬 적 있음)인가
export const isExisting = (s) => !!s && (s.tutorialDone === true || (isObj(s.progress) && isObj(s.progress.korea) && Array.isArray(s.progress.korea.stars) && s.progress.korea.stars[0] > 0))
// 만들기가 아직 남았다 (켜져 있고 미완료). 출석 팝업 같은 자동 팝업은 이 동안 미룬다
export const makePending = (s, on) => !!on && !!s && !(isObj(s.avatar) && s.avatar.made === true)
// 지금 만들기 화면을 띄울 차례: 미완료 + 튜토리얼 이후(신규) 또는 기존 이용자
export const makeDue = (s, on) => makePending(s, on) && isExisting(s)

// 만들기 팝업을 오늘(today = 게임 날짜, 시계 보류 중이면 기기 날짜) 이미 보여 줬나. 하루 한 번 [나중에] 뒤에도 다음 날 다시 제공한다
export const offerShownToday = (s, today) => isObj(s.avatar) && typeof s.avatar.offerDay === 'string' && s.avatar.offerDay !== '' && s.avatar.offerDay === today
// 이번 접속(앱을 켠 뒤)에 이미 팝업을 보여 줬나: 자정을 넘겨 켜 둬도 접속당 한 번만
let offeredThisBoot = false
export const noteOfferShown = () => { offeredThisBoot = true }

// 이번 접속에서 홈이 할 일: 미완료 시 'flow'(캐릭터 만들기 흐름으로 즉시 연결) · 완료 시 'none'
// earlyNew: 마을(홈 대용)에서는 신규도 튜토리얼 전에 캐릭터부터 만든다(필수) — 끝나야 집에서 시작
export function makeAction(s, on, existing, today = '', earlyNew = false) {
  if (!makePending(s, on)) return 'none'
  if (!isExisting(s) && !earlyNew) return 'wait' // 신규, 튜토리얼 전: 만들기·출석 팝업 모두 미룸
  if (!existing) return 'flow' // 신규가 튜토리얼 직후: 팝업 없이 바로 만들기 흐름
  if (offeredThisBoot || offerShownToday(s, today)) return 'none' // 기존 이용자: 접속당·하루 한 번만 팝업
  return 'offer'
}
// 출석 같은 자동 팝업을 미뤄야 하나: 흐름·팝업·튜토리얼 대기 중이면 true
export const makeBlocks = (s, on, existing, today = '') => makeAction(s, on, existing, today) !== 'none'

// 이번 접속을 시작할 때의 상태로 신규/기존을 정한다(튜토리얼을 마친 직후에도 "신규"로 맞이 문구를 쓰기 위해). app.js start() 에서 한 번 부른다
let bootExisting = false
export const noteBoot = (s) => { bootExisting = isExisting(s); offeredThisBoot = false }
export const wasExistingAtBoot = () => bootExisting
