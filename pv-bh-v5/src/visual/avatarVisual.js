// 캐릭터 3D 조립 입구: 외형 설정 + 착용 아이템 → THREE.Group. 아이템 시각은 avatarItems_*.js 파일들이 맡는다(없어도 몸만 그려진다).
// 계약: 각 avatarItems_*.js 는 `export const ITEM_VISUALS = { '<아이템id>': (av, helpers) => ({ covers: [...], dispose?: fn }) | void }`
import { mergeItemModules, attachItems } from './avatarRegistry.js?v=38'
import { buildWith, ITEM_HELPERS } from './avatarBuild.js?v=38'
import { buildGlbAvatar } from './avatarGlb.js?v=38'

export { ITEM_HELPERS }
// 파일이 없거나 늘어도 깨지지 않는다 (빌드 때 glob 이 모은다)
const MODS = { './avatarItems_basic.js': await import('./avatarItems_basic.js?v=38'), './avatarItems_boomhill.js': await import('./avatarItems_boomhill.js?v=38'), './avatarItems_country.js': await import('./avatarItems_country.js?v=38'), './avatarItems_fancy.js': await import('./avatarItems_fancy.js?v=38'), './avatarItems_fun.js': await import('./avatarItems_fun.js?v=38') }
let REG = null
export const itemRegistry = () => (REG ||= mergeItemModules(MODS))

// state = 저장 s.avatar (body·skin·hair·hairColor·equip). opts.registry 로 시험용 레지스트리를 넣을 수 있다.
export const buildFromState = (state, opts = {}) => buildWith(state, opts.registry || itemRegistry())

// 2026-12-03: 유저 캐릭터는 넥슨 공식 3D GLB 몸으로 그린다(다오·배찌·디지니·마리드·케피·우니).
//  GLB 는 비동기로 읽으므로 await 해서 쓴다. 실패하면 예전 몸(buildFromState)으로 대신해 화면이 비지 않게 한다.
export async function buildFromStateAsync(state, opts = {}) {
  const built = await buildGlbAvatar(state, { attachItems, registry: opts.registry || itemRegistry(), helpers: ITEM_HELPERS })
  if (!built) return buildFromState(state, opts)
  return { av: built.av, applied: built.applied, glb: true, update: built.update, pose: built.pose, dispose: built.dispose }
}
