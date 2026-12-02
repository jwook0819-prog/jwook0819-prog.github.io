// 설정 팝업: 그래픽(높음/낮음) · 언어(한국어/English) · 진동 · 데이터 초기화(확인) · 버전
import * as store from '../storage.js'
import { h, vibrate } from '../ui/dom.js'
import { t, getLang, setLang, LANGS } from '../ui/i18n.js'
import { refresh as refreshAudio, sfx, setAudioMode, audioDebugLine } from '../audio.js'
import { isIOSDevice, getAudioMode, nextAudioMode, AUDIO_MODES } from '../audioPlan.js' // 시험용
import { popupShell } from '../ui/popup.js'
import { requestReplay } from '../tutorial.js'
import { isAdult, personalizedOn, setPersonalized } from '../age.js'
import { refreshAdPersonalization } from '../ads.js'
import { NOTICE_URL, SUPPORT_URL, HOME_URL } from '../supportConfig.js'
import { registerContactScreens } from './contact.js'
import { registerRefundScreens } from './refund.js'
import { SERVER_ON } from '../server/config.js'
import { IS_TESTING } from '../adConfig.js'
import { getUid } from '../server/auth.js'

export function settingsPopup(ctx) {
  registerContactScreens(ctx) // 문의하기 안쪽 화면(문의·회사 정보·오픈소스 라이선스) 등록 (한 번만)
  registerRefundScreens(ctx) // 구매·환불 안내 / 환불 신청서 등록 (한 번만)
  return () => {
    const mark = (wrap, val) => [...wrap.children].forEach((b, i) => b.classList.toggle('on', wrap._vals[i] === val))
    const seg = (options, current, onPick) => {
      const wrap = h('div', { class: 'seg' })
      wrap._vals = options.map((o) => o[0])
      for (const [val, label] of options) {
        wrap.append(
          h(
            'button',
            {
              type: 'button',
              class: `seg-btn${val === current ? ' on' : ''}`,
              onclick: () => {
                onPick(val)
                mark(wrap, val)
              },
            },
            label,
          ),
        )
      }
      return wrap
    }
    const row = (label, ctl) => h('div', { class: 'set-row' }, h('span', { class: 'set-label' }, label), ctl)
    // 언어: 언어가 7개라 세그먼트(버튼 80px×7)는 좁은 화면에서 넘친다. 네이티브 드롭다운을 쓴다 (선택지 이름은 각 언어의 자체 표기)
    function langSelect() {
      const sel = h('select', {
        class: 'set-select',
        'aria-label': t('setLang'),
        onchange: (e) => {
          setLang(e.target.value)
          rebuild()
        },
      })
      for (const l of LANGS) sel.append(h('option', { value: l.id, selected: l.id === getLang() ? true : null }, l.label))
      return sel
    }

    function toggleVibe(btn) {
      const on = !store.get().settings.vibration
      store.update((s) => (s.settings.vibration = on))
      btn.classList.toggle('on', on)
      btn.setAttribute('aria-checked', String(on))
      vibrate(30, on)
    }
    // 배경음악·효과음 켜기/끄기 (저장 + 바로 반영)
    function toggleSound(key, btn) {
      const on = store.get().settings[key] === false
      store.update((s) => (s.settings[key] = on))
      btn.classList.toggle('on', on)
      btn.setAttribute('aria-checked', String(on))
      refreshAudio()
      if (on && key === 'sfx') sfx.tap()
    }
    function askReset() {
      ctx.nav.push('confirm', {
        title: t('resetAsk'),
        text: t('resetBody'),
        okText: t('resetDo'),
        danger: true,
        onOk: () => {
          store.reset()
          ctx.toast(t('setResetDone'))
        },
      })
    }

    // 문의하기: 안쪽 화면을 연다 (메일 보내기 · 회사 정보 · 오픈소스 라이선스. 메일에는 이용자번호·기기·앱 버전·최근 주문번호가 붙는다. screens/contact.js)
    function openContact() {
      ctx.nav.push('contact')
    }
    // 약관·방침·환불 링크: 주소가 비어 있으면 '준비 중' 토스트. 도움말·정보 안의 작은 텍스트 버튼(글씨 14px, 누르는 영역 높이 44px)
    const mini = (text, onclick, cls = '') => h('button', { type: 'button', class: `set-mini${cls ? ` ${cls}` : ''}`, onclick }, text)
    const miniLink = (key, url) => mini(t(key), () => (url ? window.open(url, '_blank') : ctx.toast(t('setLinkSoon'))), url ? '' : 'soon')

    // 버전 줄. 비공개 테스트 빌드(IS_TESTING)에서만 5번 연속 탭(각 탭 간격 1.2초 이내)하면 FPS 오버레이가 켜지고 꺼진다. 출시 빌드에서는 평범한 글자
    function versionLine() {
      const line = h('div', { class: 'set-version' }, `${t('setVersion')} v${ctx.version}`)
      if (IS_TESTING) {
        let taps = 0
        let lastTap = 0
        line.addEventListener('click', () => {
          const now = Date.now()
          taps = now - lastTap < 1200 ? taps + 1 : 1
          lastTap = now
          if (taps >= 5) {
            taps = 0
            ctx.toast(ctx.togglePerfHud() ? 'FPS ON' : 'FPS OFF')
          }
        })
      }
      return line
    }

    // "▸ 도움말·정보" 접힘 영역 (기본 접힘, 한 번 눌러 펼침 — 두 단계 이상 숨기지 않는다). <details>/<summary> 라 키보드·낭독 접근성이 기본 제공된다.
    // 문의하기(판매자 정보·불만 접수·환불 요청 경로)는 맨 위. 언어를 바꿔 다시 그릴 때도 펼침 상태를 유지한다 (설정을 다시 열면 접힘)
    let helpOpen = false
    function helpInfo() {
      const d = h(
        'details',
        { class: 'set-help' },
        h('summary', { class: 'set-help-sum' }, t('setHelp')),
        h(
          'div',
          { class: 'set-help-body' },
          mini(t('setContact'), openContact),
          mini(t('setPurchases'), () => ctx.nav.push('purchases')),
          miniLink('setNotice', NOTICE_URL),
          miniLink('setSupportWeb', SUPPORT_URL),
          miniLink('setHomepage', HOME_URL),
          // 방침·이용약관·환불정책·환불 신청서는 '약관·정책 안내' 안쪽에 둔다 (설정 > 도움말·정보 > 약관·정책 안내 > 구매·환불 안내 > 환불 신청서)
          mini(t('setLegal'), () => ctx.nav.push('legalinfo')),
          h(
            'div',
            { class: 'set-nexon-replay', style: 'margin-top:14px;padding:12px;background:rgba(255,255,255,0.06);border-radius:12px;font-size:11px;line-height:1.5;color:rgba(255,255,255,0.85);text-align:left' },
            h('div', { style: 'font-weight:bold;color:#fff;margin-bottom:4px' }, 'NEXON REPLAY Lab Track (Beta)'),
            h('div', { style: 'color:#38b0ff;font-weight:600;margin-bottom:6px' }, 'REPLAY No. RL-XXG-BH-XXXXX-X'),
            h('div', { style: 'margin-bottom:6px' }, '본 콘텐츠는 ㈜넥슨코리아의 IP를 활용하여 제작된 2차 창작물이며, ㈜넥슨코리아의 공식적인 입장을 대변하지 않습니다.'),
            h('div', { style: 'opacity:0.75' }, '© 2026 NEXON Korea Corporation & NJ Studio All Rights Reserved.'),
          ),
          h('p', { class: 'set-notice' }, t('dataNotice')),
          // 서버 모드에서는 코인·진행도가 서버에 있어 기기 데이터 초기화 버튼을 숨긴다 (계정 삭제는 다음 작업)
          SERVER_ON ? null : mini(t('setReset'), askReset, 'danger'),
          versionLine(),
          SERVER_ON ? h('div', { class: 'set-version' }, `${t('setAccount')} ${getUid().slice(0, 8) || '-'}`) : null,
        ),
      )
      d.open = helpOpen
      d.addEventListener('toggle', () => (helpOpen = d.open))
      return d
    }

    // ===== [시험용: 결과 확정 후 제거/고정] 아이폰 소리 방식 시험 줄 (iOS 에서만 보임) =====
    // 누를 때마다 A→B→C→D. 일반 문자열(i18n 미사용). 설정 > 맨 아래
    function audioTestRow() {
      if (!isIOSDevice(navigator.userAgent || '', navigator.maxTouchPoints || 0)) return null
      const btn = h('button', { type: 'button', class: 'set-mini' })
      const info = h('div', { class: 'set-version' })
      const paint = () => {
        const m = getAudioMode()
        btn.textContent = `소리 방식 시험용: ${m} ${AUDIO_MODES[m].sessionType} ▸`
        info.textContent = audioDebugLine()
      }
      btn.onclick = () => {
        const m = nextAudioMode(getAudioMode())
        setAudioMode(m)
        paint()
        ctx.toast(`시험용 소리 방식 ${m}: ${AUDIO_MODES[m].desc}`)
        setTimeout(paint, 600) // resume 뒤 상태 갱신
      }
      paint()
      return h('div', { class: 'set-audiotest' }, btn, info)
    }
    // ===== 시험용 끝 =====

    function build() {
      const s = store.get().settings
      const soundSwitch = (key) => {
        const on = s[key] !== false
        const b = h('button', { type: 'button', class: `switch${on ? ' on' : ''}`, role: 'switch', 'aria-checked': String(on), onclick: () => toggleSound(key, b) }, h('i', {}))
        return b
      }
      const persSwitch = () => {
        const on = personalizedOn()
        const b = h('button', { type: 'button', class: `switch${on ? ' on' : ''}`, role: 'switch', 'aria-checked': String(on), onclick: () => {
          const next = !personalizedOn()
          setPersonalized(next)
          b.classList.toggle('on', next)
          b.setAttribute('aria-checked', String(next))
          refreshAdPersonalization()
        } }, h('i', {}))
        return b
      }
      const vibe = h('button', { type: 'button', class: `switch${s.vibration ? ' on' : ''}`, role: 'switch', 'aria-checked': String(s.vibration), onclick: () => toggleVibe(vibe) }, h('i', {}))
      return [
        row(t('setGraphics'), seg([['auto', t('gfxAuto')], ['high', t('high')], ['low', t('low')]], ctx.currentQuality(), (q) => ctx.setQuality(q))),
        row(t('setLang'), langSelect()),
        row(t('setVibe'), vibe),
        row(t('setMusic'), soundSwitch('music')),
        row(t('setSfx'), soundSwitch('sfx')),
        // 맞춤형 광고: 만 14세 이상(adult)에게만 보인다. 끄면 다음 광고 요청부터 npa:true
        isAdult() ? row(t('setPersAds'), persSwitch()) : null,
        isAdult() ? h('div', { class: 'set-version' }, t('setPersAdsHint')) : null,
        h('div', { class: 'set-version' }, t('setRotHint')),
        // 튜토리얼 다시 보기: 보조(작은) 버튼
        h('button', { type: 'button', class: 'btn btn-sub set-tut', onclick: () => { requestReplay(); ctx.toast(t('tutReplayToast')) } }, t('setTutorial')),
        helpInfo(),
        audioTestRow(),
        // [닫기]는 시트 아래에 붙어(스크롤돼도) 항상 닿는다
        h('div', { class: 'set-foot' }, h('button', { type: 'button', class: 'btn btn-sub pp-btn', onclick: () => ctx.nav.back() }, t('close'))),
      ].filter(Boolean)
    }

    const title = h('div', { class: 'ribbon tone-purple' }, h('span', {}, t('settings')))
    const list = h('div', { class: 'set-list' }, build())
    const ui = popupShell({ onBackdrop: () => ctx.nav.back(), cls: 'settings-sheet' })
    ui.sheet.append(title, list)
    function rebuild() {
      title.firstChild.textContent = t('settings')
      list.replaceChildren(...build())
      ctx.relabel() // 아래 화면(홈 등)도 글자를 다시 채우게
    }
    return { el: ui.el, show: () => rebuild() }
  }
}
