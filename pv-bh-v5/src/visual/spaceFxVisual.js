// 우주 신규 기믹 2종(화성 매몰·토성 낙하 조각)의 화면 표시 전용 보조 (렌더 전용, 물리 영향 없음).
// 달 부양은 인형 자체가 실제로 움직이므로 별도 그림이 필요 없다(spaceFx.js 의 물리만으로 충분).
// 2026-11-17 사용자 지시: "우주맵 출구에서 빨아들이는게 제대로 안되는것 같은데 빨아들이는 모션 + 실제 효과가
// 잘 나오게 해" — 출구 흡입(applyExitSuction, 우주 4행성 전체 공통)은 그동안 화면 표시가 전혀 없어서 뭔가
// 당겨지고 있는지 체감이 안 됐다. 아래 exitSuctionVisual 로 출구 중심에 "빨려 들어가는" 소용돌이 입자를
// 상시 그린다(인형이 근처에 있든 없든 출구가 살아있다는 걸 보여주는 연출 — storm 과 달리 항상 돈다).
// InstancedMesh 시스템(productVisual.js)에 손대지 않고, scene 에 독립된 작은 메시를 직접 올렸다 내렸다 한다.
import * as THREE from 'three'

export function createSpaceFxVisual(scene) {
  const sandGeo = new THREE.BoxGeometry(1, 0.22, 1)
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xc08a4e, transparent: true, opacity: 0.72, roughness: 1 })
  const chunkGeo = new THREE.IcosahedronGeometry(0.16, 0)
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.9, roughness: 0.25, metalness: 0.05 })

  const sandPool = new Map() // product → mesh (매몰 표시)
  const chunkPool = new Map() // chunk → mesh (낙하 조각)

  // 목성 소용돌이 표시: 중심 주위를 도는 먼지 입자 8개(빙글빙글 도는 고정 반경 링). 세기(intensity)에 따라 반경·밝기·회전 속도가 바뀐다.
  const STORM_N = 8
  const stormGeo = new THREE.IcosahedronGeometry(0.1, 0)
  const stormMat = new THREE.MeshStandardMaterial({ color: 0xd9865a, transparent: true, opacity: 0, roughness: 0.6, emissive: 0x3a1a08, emissiveIntensity: 0.3 })
  const stormMeshes = Array.from({ length: STORM_N }, () => {
    const m = new THREE.Mesh(stormGeo, stormMat.clone())
    m.visible = false
    scene.add(m)
    return m
  })
  let stormSpin = 0

  // 출구 흡입 소용돌이 입자(드레인 모션): 바깥 반경에서 시작해 안쪽으로 나선형으로 빨려 들어가다 중심에 닿으면
  // 다시 바깥으로 리셋 — "빨려 들어간다"는 반복 루프. 인형이 근처에 있든 없든 출구가 항상 도는 걸 보여준다.
  const SUCTION_N = 10
  const suctionGeo = new THREE.IcosahedronGeometry(0.07, 0)
  const suctionMat = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0, roughness: 0.2, metalness: 0.1, emissive: 0x1a6b7a, emissiveIntensity: 0.6 })
  const suctionMeshes = Array.from({ length: SUCTION_N }, (_, i) => {
    const m = new THREE.Mesh(suctionGeo, suctionMat.clone())
    m.visible = false
    m.userData.phase = i / SUCTION_N // 0~1, 입자마다 다른 시작 위상(동시에 안 빨려들어가게)
    scene.add(m)
    return m
  })

  function syncPool(pool, geo, mat, activeKeys) {
    for (const key of Array.from(pool.keys())) {
      if (!activeKeys.has(key)) {
        scene.remove(pool.get(key))
        pool.delete(key)
      }
    }
    for (const key of activeKeys) {
      if (!pool.has(key)) {
        const m = new THREE.Mesh(geo, mat)
        scene.add(m)
        pool.set(key, m)
      }
    }
  }

  // exitPos:{x,z} 출구 중심, tSec: 경과 시간, radius: spaceFx.js EXIT_SUCTION_DEFAULTS.radius 와 맞춤
  function updateExitSuction(exitPos, tSec, radius = 1.35) {
    if (!exitPos) { for (const m of suctionMeshes) m.visible = false; return }
    const cycle = 1.6 // 초, 한 바퀴(바깥→중심) 도는 데 걸리는 시간
    for (const m of suctionMeshes) {
      const u = ((tSec / cycle + m.userData.phase) % 1 + 1) % 1 // 0(바깥)→1(중심) 반복
      const r = radius * (1 - u) // 중심에 가까워질수록 반경이 줄어든다(빨려 들어가는 느낌)
      const a = u * Math.PI * 6 + m.userData.phase * Math.PI * 2 // 나선형으로 돌면서 들어감
      m.position.set(exitPos.x + Math.cos(a) * r, 0.04 + 0.1 * (1 - u), exitPos.z + Math.sin(a) * r)
      m.material.opacity = 0.15 + 0.55 * u // 중심에 가까워질수록(빨려들어갈수록) 더 밝게
      m.scale.setScalar(0.4 + 0.5 * u)
      m.visible = true
    }
  }

  // products: 화성 매몰 표시 대상(p.buried 인 것들에 모래 더미 표시). chunks: 토성 낙하 조각(스테이지에 있을 때만).
  // storm: 목성 소용돌이 { active, intensity(0~1), center:{x,z}, radius } (없으면 입자 숨김).
  // exit: { pos:{x,z}, tSec, radius } 출구 흡입 소용돌이(우주 전체 공통, 없으면 입자 숨김)
  function update(products, chunks, storm, exit) {
    const buried = products.filter((p) => p.buried)
    syncPool(sandPool, sandGeo, sandMat, new Set(buried))
    for (const p of buried) {
      const t = p.body.translation()
      const m = sandPool.get(p)
      m.position.set(t.x, Math.max(0.03, t.y - 0.15), t.z)
      m.scale.setScalar(0.8 * (p.scale || 1))
    }

    syncPool(chunkPool, chunkGeo, chunkMat, new Set(chunks || []))
    for (const c of chunks || []) {
      const m = chunkPool.get(c)
      m.position.set(c.x, c.y, c.z)
      m.visible = true
    }

    if (storm && storm.active && storm.intensity > 0.02) {
      stormSpin += 0.01 + storm.intensity * 0.12 // 세기가 강할수록 더 빨리 돈다
      const rr = storm.radius * (0.4 + 0.4 * storm.intensity)
      for (let i = 0; i < STORM_N; i++) {
        const m = stormMeshes[i]
        const a = stormSpin + (i / STORM_N) * Math.PI * 2
        m.position.set(storm.center.x + Math.cos(a) * rr, 0.1 + 0.03 * Math.sin(a * 2 + stormSpin), storm.center.z + Math.sin(a) * rr)
        m.material.opacity = 0.25 + 0.5 * storm.intensity
        m.scale.setScalar(0.6 + 0.5 * storm.intensity)
        m.visible = true
      }
    } else {
      for (const m of stormMeshes) m.visible = false
    }

    if (exit && exit.pos) updateExitSuction(exit.pos, exit.tSec ?? 0, exit.radius)
    else for (const m of suctionMeshes) m.visible = false
  }

  function dispose() {
    for (const m of sandPool.values()) scene.remove(m)
    for (const m of chunkPool.values()) scene.remove(m)
    for (const m of stormMeshes) { scene.remove(m); m.material.dispose() }
    for (const m of suctionMeshes) { scene.remove(m); m.material.dispose() }
    sandPool.clear()
    chunkPool.clear()
    sandGeo.dispose(); sandMat.dispose(); chunkGeo.dispose(); chunkMat.dispose(); stormGeo.dispose(); suctionGeo.dispose(); suctionMat.dispose()
  }

  return { update, dispose }
}
