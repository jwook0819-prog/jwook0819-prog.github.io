// bootstrap: 앱 시작 때 호출. 계정 생성 + 시작 코인 1회 + 시간 충전 + KST 일일 리셋 + 점검/버전/공지 + 남은 활성 세션 정리.
// 순수 함수: 읽은 문서를 받아 { wallet, save, entries, closeSid, changed, response } 를 돌려준다. 쓰기는 handlers 가 한다.
import { SHARED, compareVersion, isPlainObject } from './base.js'
import { newWallet, applyRefill, applyDailyReset, credit, publicWallet } from './wallet.js'
import { newSave, ensureSave, publicSave } from './save.js'
import { ensureQuestsToday } from './quests.js'

export const DEFAULT_CONFIG = { minClientVersion: '0.0.0', maintenance: false, notice: null }

// config/app 문서를 안전한 모양으로. 없거나 이상하면 기본값
export function normalizeConfig(doc) {
  const c = isPlainObject(doc) ? doc : {}
  return {
    minClientVersion: typeof c.minClientVersion === 'string' ? c.minClientVersion : DEFAULT_CONFIG.minClientVersion,
    maintenance: c.maintenance === true,
    notice: c.notice == null ? null : isPlainObject(c.notice) || typeof c.notice === 'string' ? c.notice : null,
  }
}

// walletDoc/saveDoc: 기존 문서(없으면 null), configDoc: config/app, now: 서버 시각(ms)
export function runBootstrap({ walletDoc, saveDoc, configDoc, clientVersion, now, testUnlimited = false }) {
  const config = normalizeConfig(configDoc)
  const upgradeRequired = compareVersion(clientVersion, config.minClientVersion) < 0
  const blocked = config.maintenance ? 'maintenance' : upgradeRequired ? 'upgrade' : null
  const cfgOut = { minClientVersion: config.minClientVersion, maintenance: config.maintenance, notice: config.notice, upgradeRequired }

  // 점검·강제 업데이트 중에는 계정을 만들거나 바꾸지 않는다 (있는 값만 보여 준다)
  if (blocked) {
    const w = walletDoc ? structuredClone(walletDoc) : null
    return {
      changed: false,
      wallet: w,
      save: saveDoc ? ensureSave(saveDoc, now) : null,
      entries: [],
      closeSid: null,
      response: { blocked, serverTime: now, rev: w?.rev ?? 0, created: false, startGrant: 0, dailyReset: false, gained: 0, wallet: w ? publicWallet(w, now) : null, save: saveDoc ? publicSave(ensureSave(saveDoc, now)) : null, config: cfgOut, testUnlimited },
    }
  }

  const created = !walletDoc
  const wallet = walletDoc ? structuredClone(walletDoc) : newWallet(now)
  const save = saveDoc ? ensureSave(saveDoc, now) : newSave(now)
  const before = JSON.stringify([wallet, save])
  const entries = []

  let startGrant = 0
  if (!wallet.startGranted) {
    wallet.startGranted = true
    startGrant = SHARED.COIN_START
    credit(wallet, entries, { id: 'start_grant', type: 'start_grant', amount: startGrant, now, ref: {} })
  }
  const gained = applyRefill(wallet, now)
  const dailyReset = applyDailyReset(wallet, now)
  ensureQuestsToday(save, now) // 일일 퀘스트도 KST 자정에 새 날 목록으로

  // 남은 활성 세션: 앱을 새로 켰다는 건 이전 판이 끝났다는 뜻 → 정산 안 된 세션은 버린다 (낸 판 코인은 이미 차감됨, 획득 목록은 서버가 모름)
  const closeSid = wallet.activeSid || null
  wallet.activeSid = null

  const changed = created || JSON.stringify([wallet, save]) !== before
  if (changed) {
    wallet.rev += 1
    wallet.updatedAt = now
    save.rev = wallet.rev
    save.updatedAt = now
  }
  return {
    changed,
    wallet,
    save,
    entries,
    closeSid,
    response: { blocked: null, serverTime: now, rev: wallet.rev, created, startGrant, dailyReset, gained, wallet: publicWallet(wallet, now), save: publicSave(save), config: cfgOut, testUnlimited },
  }
}
