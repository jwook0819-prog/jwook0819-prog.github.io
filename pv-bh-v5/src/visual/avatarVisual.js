// 캐릭터 3D 조립 입구: 외형 설정 + 착용 아이템 → THREE.Group. 아이템 시각은 avatarItems_*.js 파일들이 맡는다(없어도 몸만 그려진다).
// 계약: 각 avatarItems_*.js 는 `export const ITEM_VISUALS = { '<아이템id>': (av, helpers) => ({ covers: [...], dispose?: fn }) | void }`
import { mergeItemModules } from './avatarRegistry.js?v=25'
import { buildWith, ITEM_HELPERS } from './avatarBuild.js?v=25'

export { ITEM_HELPERS }
// 파일이 없거나 늘어도 깨지지 않는다 (빌드 때 glob 이 모은다)
const MODS = { './avatarItems_basic.js': await import('./avatarItems_basic.js?v=25'), './avatarItems_boomhill.js': await import('./avatarItems_boomhill.js?v=25'), './avatarItems_country.js': await import('./avatarItems_country.js?v=25'), './avatarItems_fancy.js': await import('./avatarItems_fancy.js?v=25'), './avatarItems_fun.js': await import('./avatarItems_fun.js?v=25') }
let REG = null
export const itemRegistry = () => (REG ||= mergeItemModules(MODS))

// state = 저장 s.avatar (body·skin·hair·hairColor·equip). opts.registry 로 시험용 레지스트리를 넣을 수 있다.
export const buildFromState = (state, opts = {}) => buildWith(state, opts.registry || itemRegistry())
