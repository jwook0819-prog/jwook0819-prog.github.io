// 사용 개시 기록을 저장소에 남기는 얇은 연결부 (판정 규칙은 usage.js). 처음 남길 때는 앱이 곧 꺼져도 사라지지 않게 즉시 저장한다.
import * as store from './storage.js?v=25'
import { recordEnter, recordAdSkip } from './usage.js?v=25'

export function noteStageEnter(cid) {
  const first = !((store.get().usage || {}).enter || {})[cid]?.first
  store.update((s) => (s.usage = recordEnter(s.usage, cid)))
  if (first) store.save()
}
export function noteAdSkipped() {
  const first = !((store.get().usage || {}).adSkip || {}).first
  store.update((s) => (s.usage = recordAdSkip(s.usage)))
  if (first) store.save()
}
