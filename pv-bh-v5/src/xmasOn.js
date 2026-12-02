// 크리스마스 테마·우편함을 지금 켤지 (화면 쪽 판단. 순수 규칙은 village/theme.js · mailbox.js)
//  - 시즌(12/1~1/10)이거나, 테스트 빌드(항상 켜짐)이면 켠다. 주소에 ?noxmas 가 있으면 끈다(예전 모습과 비교용).
import { isUnlimited } from './testMode.js?v=10'
import { inXmasSeason } from './village/theme.js?v=10'

const off = () => typeof location !== 'undefined' && (location.search || '').includes('noxmas')
export const xmasAlways = () => !off() && isUnlimited() // 기간과 무관하게 열어 두는 경우(테스트 빌드)
export const xmasOn = () => !off() && (inXmasSeason() || isUnlimited())
