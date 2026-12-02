// 캐릭터 만들기 단계 로직 단위 시험 (node:test)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as F from '../src/avatar/makeFlow.js'
import { defaultAvatar, finishMake, sanitizeAvatar } from '../src/avatar/avatar.js'
import { readFileSync } from 'node:fs'
import { viewAvatar } from '../src/avatar/tryon.js'
import { STARTER_IDS } from '../src/avatar/avatarData.js'

test('순서는 이름 → 성별 → 피부색 → 헤어, 기본값만으로 [다음] 3번이면 마지막(환영·완성 화면 없음)', () => {
  assert.deepEqual(F.STEPS, ['name', 'gender', 'skin', 'hair'])
  const m = F.newMake()
  assert.equal(m.step, F.STEP_NAME) // 첫 화면이 바로 이름
  for (let i = 0; i < 3; i++) assert.ok(F.next(m))
  assert.ok(F.isLast(m))
  assert.equal(F.next(m), false)
  assert.ok(F.nameStatus(m.name).ok)
})
test('이름 단계: 부적합이면 다음 불가, 고치면 가능', () => {
  const m = F.newMake()
  m.step = F.STEP_NAME
  for (const [raw, msg] of [['ㅋㅋㅋ', 'chars'], ['이름😀', 'chars'], ['가나다라마바사아자', 'long'], ['abcdefghijklm', 'long'], ['시발', 'bad'], ['a@b', 'chars'], ['12345678', 'bad']]) {
    F.setName(m, raw)
    assert.equal(F.nameStatus(raw).msg, msg, raw)
    assert.equal(F.canNext(m), false, raw)
    assert.equal(F.next(m), false)
  }
  F.setName(m, '  콩이  ')
  assert.ok(F.canNext(m))
  assert.equal(F.nameStatus('콩이').msg, 'ok')
  assert.equal(F.nameStatus('').msg, 'empty')
  assert.equal(F.nameStatus('abcdefghijkl').ok, true) // 영문 12
  assert.equal(F.nameStatus('abcdefghijkl').max, 12)
  assert.equal(F.nameStatus('가나다라마바사아').ok, true) // 한글 8
})
test('백 버튼: 첫 단계 무시, 그 외 이전 단계', () => {
  const m = F.newMake()
  assert.equal(F.back(m), false)
  F.next(m); F.next(m)
  assert.ok(F.back(m))
  assert.equal(m.step, 1)
})
test('성별을 바꾸면 머리형이 1번으로, 범위 밖 값은 거부', () => {
  const m = F.newMake()
  F.setHair(m, 3)
  F.setBody(m, 'f')
  assert.equal(m.hair, 0)
  assert.equal(F.setSkin(m, 6), false)
  assert.equal(F.setHair(m, 4), false)
  assert.equal(F.setHairColor(m, 'x'), false)
  assert.equal(F.setBody(m, 'z'), false)
})
test('미리보기: 모든 단계에서 아무것도 입지 않은 속옷 차림 몸', () => {
  const m = F.newMake()
  assert.deepEqual(Object.values(F.previewState(m).equip), ['', '', '', '', ''])
  assert.deepEqual(Object.values(F.pairState('f').equip), ['', '', '', '', ''])
})
test('확정: finishMake + 선물은 보유만(장착 없음) 한 번만, 이름은 검증된 값', () => {
  const s = { coins: 0, paid: [], avatar: defaultAvatar() }
  const m = F.newMake()
  F.setBody(m, 'f'); F.setName(m, ' 콩 이 ')
  const r = finishMake(s, F.toChoice(m))
  assert.ok(r.ok && r.gifted && s.avatar.made && s.avatar.name === '콩 이')
  assert.equal(finishMake(s, F.toChoice(m)).gifted, false)
  assert.deepEqual(s.avatar.owned.sort(), STARTER_IDS.slice().sort())
  assert.deepEqual(Object.values(s.avatar.equip), ['', '', '', '', ''])
})
test('표시 시점: 꺼짐=항상 아님, 신규는 튜토리얼 뒤, 기존은 바로, 완료 후 아님', () => {
  const base = () => ({ tutorialDone: false, progress: { korea: { stars: [0] } }, avatar: defaultAvatar() })
  assert.equal(F.makePending(base(), false), false)
  assert.equal(F.makeDue(base(), false), false)
  assert.equal(F.makePending(base(), true), true) // 출석 팝업은 미룬다
  assert.equal(F.makeDue(base(), true), false) // 아직 튜토리얼 전
  const a = base(); a.tutorialDone = true
  assert.equal(F.makeDue(a, true), true)
  const b = base(); b.progress.korea.stars[0] = 2 // 튜토리얼 표시 없는 옛 저장
  assert.equal(F.makeDue(b, true), true)
  a.avatar.made = true
  assert.equal(F.makeDue(a, true), false)
  assert.equal(F.makePending(a, true), false)
})
test('홈이 할 일: 신규는 튜토리얼 뒤 바로 흐름, 기존은 팝업(하루 한 번 재제공), 만들면 안 뜸', () => {
  const base = () => ({ tutorialDone: false, progress: { korea: { stars: [0] } }, avatar: defaultAvatar() })
  const D1 = '2026-11-08', D2 = '2026-11-09'
  F.noteBoot(base())
  assert.equal(F.makeAction(base(), false, true, D1), 'none') // 기능 꺼짐
  assert.equal(F.makeAction(base(), true, false, D1), 'wait') // 신규, 튜토리얼 전: 출석 팝업도 미룸
  assert.equal(F.makeAction(base(), true, false, D1, true), 'flow') // 마을(홈 대용)에서는 신규도 튜토리얼 전에 캐릭터 만들기가 먼저(필수)
  assert.equal(F.makeAction({ ...base(), avatar: { made: true } }, true, false, D1, true), 'none') // 만든 뒤에는 다시 안 뜬다
  const nw = base(); nw.tutorialDone = true
  assert.equal(F.makeAction(nw, true, false, D1), 'flow') // 신규가 튜토리얼 직후: 팝업 없이 바로(건너뛰기 없음)
  const old = base(); old.tutorialDone = true
  assert.equal(F.makeAction(old, true, true, D1), 'offer') // 기존 이용자: 팝업
  assert.equal(F.makeBlocks(old, true, true, D1), true)
  old.avatar.offerDay = D1 // 오늘 팝업을 보여 줌([만들기]든 [나중에]든)
  assert.equal(F.makeAction(old, true, true, D1), 'none') // 같은 날 다시 접속: 안 뜸
  assert.equal(F.makeBlocks(old, true, true, D1), false) // 출석 팝업이 이어서 뜰 수 있다
  assert.equal(F.makeAction(old, true, true, D2), 'offer') // 다음 날 [나중에] 뒤에도 다시 제공
  assert.equal(old.avatar.made, false) // 홈 캐릭터 칸은 '만들어 보세요' 상태로 남는다
  F.noteOfferShown() // 이번 접속에서 이미 보여 줌: 자정을 넘겨도 접속당 한 번
  assert.equal(F.makeAction(old, true, true, D2), 'none')
  F.noteBoot(old) // 다시 켬(다음 접속)
  assert.equal(F.makeAction(old, true, true, D2), 'offer')
  old.avatar.made = true // 만든 뒤: 다시는 안 뜸
  assert.equal(F.makeAction(old, true, true, D2), 'none')
  assert.equal(F.makeAction(old, true, true, '2026-12-01'), 'none')
  const done = base(); done.tutorialDone = true; done.avatar.made = true
  assert.equal(F.makeAction(done, true, true, D1), 'none')
})
test('구버전 저장(avatar 필드 없음, tutorialDone true)도 첫 홈에서 팝업 대상', () => {
  F.noteBoot({})
  const s = { tutorialDone: true, progress: { korea: { stars: [0] } } }
  assert.equal(F.makeAction(s, true, true, '2026-11-08'), 'offer')
  sanitizeAvatar(s)
  assert.equal(s.avatar.offerDay, '')
  assert.equal(F.makeAction(s, true, true, '2026-11-08'), 'offer')
})
test('offerDay 는 저장 정리를 거쳐도 유지되고, 이전 저장엔 없어도 빈 값', () => {
  const s = { avatar: { offerDay: '2026-11-08' } }
  sanitizeAvatar(s)
  assert.equal(s.avatar.offerDay, '2026-11-08')
  const t = { avatar: { made: true } }
  sanitizeAvatar(t)
  assert.equal(t.avatar.offerDay, '')
})
test('상점에는 캐릭터 만들기 진입점이 없다(소스에 avatarmake 이동·만들기 버튼 문구 없음)', () => {
  const src = (f) => readFileSync(new URL('../src/screens/' + f, import.meta.url), 'utf8')
  for (const f of ['shopChar.js', 'shopItemPopup.js', 'shop.js']) {
    const x = src(f)
    assert.ok(!/avatarmake/.test(x), f + ' 에 avatarmake 이동이 있음')
    assert.ok(!/scMakeGo|scMakeFirst|scMakeSoon/.test(x), f + ' 에 만들기 문구가 있음')
  }
  assert.ok(/avatarmake/.test(src('charpage.js')) && /avatarmake/.test(src('homeAvatar.js'))) // 홈·캐릭터 페이지는 유지
})
test('만들기 전 상점 미리보기용 몸은 기본 몸(m)·속옷 차림, 저장은 안 바뀜', () => {
  const a = defaultAvatar()
  const v = viewAvatar(a)
  assert.equal(v.body, 'm'); assert.equal(a.body, '')
  assert.deepEqual(Object.values(v.equip), ['', '', '', '', ''])
  assert.equal(viewAvatar(undefined).body, 'm')
})
test('로딩 시간: 최소 0.4초, 최대 6초', () => {
  assert.equal(F.LOAD_MIN_MS, 400)
  assert.equal(F.LOAD_MAX_MS, 6000)
})
