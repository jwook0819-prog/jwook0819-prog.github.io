// 작은 팝업 모음: 준비 중 · 확인 대화상자 · 종료 확인 · 일시정지(나가기 확인)
import * as store from '../storage.js?v=32'
import { h } from '../ui/dom.js?v=32'
import { t } from '../ui/i18n.js?v=32'
import { popupShell } from '../ui/popup.js?v=32'

const body = (text) => h('p', { class: 'pp-body' }, text)

// 준비 중 시트 (퀘스트·도감·상점·세계 지도: 다음 작업에서 구현)
export function soonPopup(ctx) {
  return ({ title, text }) => {
    const ui = popupShell(
      { title: title || t('soonTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'small-sheet' },
      h('div', { class: 'soon-face' }, h('span', {}, '…')),
      body(text || t('soonBody')),
      h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, t('ok')),
    )
    return { el: ui.el }
  }
}

// 확인 대화상자: onOk 를 부르기 전에 팝업을 닫는다
export function confirmPopup(ctx) {
  return ({ title, text, okText, danger, onOk, details }) => {
    const ok = h(
      'button',
      {
        type: 'button',
        // 구매 확인 등 일반 확인창은 [취소]와 [확인/구매하기]를 같은 클래스(btn-sub)로 둬 크기·강조가 같다(구매를 더 눈에 띄게 하지 않음). 위험 작업(초기화)만 빨간 버튼.
        class: `btn pp-btn ${danger ? 'btn-danger' : 'btn-sub'}`,
        onclick: () => {
          ctx.nav.back()
          setTimeout(() => onOk && onOk(), 30)
        },
      },
      okText || t('ok'),
    )
    const ui = popupShell(
      { title, tone: danger ? 'coral' : 'purple', onBackdrop: () => ctx.nav.back(), cls: 'small-sheet' },
      body(text),
      h('div', { class: 'pp-btns' }, h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('cancel')), ok),
      // 부가 안내(details)는 버튼 아래 접힘 토글에 둔다 (구매 확인창 글을 줄이려는 용도)
      details ? h('details', { class: 'pp-more' }, h('summary', {}, t('shopDetails')), h('p', {}, details)) : null,
    )
    return { el: ui.el }
  }
}

// 스테이지 리셋 확인: 열려 있는 동안 게임을 멈춘다. [리셋]을 누르면 멈춤을 풀고 바로 배치를 새로 깐다
export function resetStagePopup(ctx) {
  return () => {
    const ui = popupShell(
      { title: t('stageResetAsk'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'small-sheet' },
      body(t('stageResetBody')),
      h(
        'div',
        { class: 'pp-btns' },
        h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('cancel')),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-danger pp-btn', // 배치가 처음으로 돌아가는 되돌릴 수 없는 동작 → 위험(빨강) 버튼
            onclick: () => {
              ctx.pauseGame(false)
              ctx.resetStage()
              ctx.nav.back()
            },
          },
          t('stageResetDo'),
        ),
      ),
    )
    return {
      el: ui.el,
      show: () => ctx.pauseGame(true),
      destroy: () => ctx.pauseGame(false),
    }
  }
}

// 홈에서 뒤로 가기: 종료 확인 (history 칸 없는 팝업 → 취소하면 nav.cancelExit)
export function exitPopup(ctx) {
  return () => {
    const ui = popupShell(
      { title: t('exitAsk'), tone: 'purple', onBackdrop: () => ctx.nav.cancelExit(), cls: 'small-sheet' },
      body(t('exitBody')),
      h(
        'div',
        { class: 'pp-btns' },
        h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.cancelExit() }, t('cancel')),
        h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.exitApp() }, t('exitDo')),
      ),
    )
    return { el: ui.el }
  }
}

// 플레이 중 [나가기]·뒤로 가기: 계속하기 / 나가기 (나가면 넣어 둔 코인은 돌려받고 인형 배치는 처음으로)
export function pausePopup(ctx) {
  return () => {
    const ui = popupShell(
      { title: t('pauseTitle'), tone: 'purple', onBackdrop: () => ctx.nav.back(), cls: 'small-sheet' },
      body(ctx.playsLeft() > 0 ? t('pauseBodyN', { n: ctx.playsLeft() }) : t('pauseBody')),
      h(
        'div',
        { class: 'pp-btns' },
        h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.leavePlay() }, t('leave')),
        h('button', { type: 'button', class: 'btn btn-primary pp-btn', onclick: () => ctx.nav.back() }, t('resume')),
      ),
    )
    return {
      el: ui.el,
      show: () => ctx.pauseGame(true),
      destroy: () => ctx.pauseGame(false),
    }
  }
}
