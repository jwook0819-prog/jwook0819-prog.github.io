// 우주 스테이지를 실제 물리 세계에 올려 보는 프로브: 예외·사라진 인형 수를 본다.
//   실행: PLANET=moon NOS=8,9 node tools/probe_space_load.mjs   (vite ssr 로 불러와 import.meta.env 를 쓰는 모듈도 돈다)
import { createServer } from 'vite'
const s = await createServer({ root: process.cwd(), mode: 'testmode', server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const RAPIER = (await import('@dimforge/rapier3d-compat')).default
const L_ = (p) => s.ssrLoadModule(p)
const C = await L_('/src/config.js')
const { buildMachine } = await L_('/src/machine.js')
const { createClaw, CLAW_HOME } = await L_('/src/claw.js')
const { getSpaceStage, spaceStageCount } = await L_('/src/stages/space.js')
const { loadStage } = await L_('/src/stageLoad.js')
await RAPIER.init()
const planet = process.env.PLANET || 'moon'
const nos = process.env.NOS ? process.env.NOS.split(',').map(Number) : Array.from({ length: spaceStageCount(planet) }, (_, i) => i + 1)
for (const no of nos) {
  try {
    const st = getSpaceStage(planet, no)
    const world = new RAPIER.World({ x: 0, y: st.gravity ?? -9.81, z: 0 })
    world.timestep = C.STEP
    buildMachine(world, null)
    const claw = createClaw(world, null, CLAW_HOME.x, CLAW_HOME.z, st.hubTop)
    claw.setGripScale(st.gripScale ?? 1)
    const L = loadStage(world, st, { claw })
    console.log(planet, no, 'OK 배치', st.layout.length, '남음', L.products.length, '빠짐', L.lost)
  } catch (e) {
    console.log(planet, no, 'ERR', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)
  }
}
await s.close()
process.exit(0)
