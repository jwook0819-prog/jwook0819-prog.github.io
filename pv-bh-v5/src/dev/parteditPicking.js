export function choosePickedPart(hits) {
  if (!hits.length) return null
  const near = hits.filter((hit) => hit.distance <= hits[0].distance + 0.16)
  near.sort((a, b) => {
    const ar = a.object.userData.pickRadius ?? Infinity
    const br = b.object.userData.pickRadius ?? Infinity
    const ratio = Math.max(ar, br) / Math.max(0.001, Math.min(ar, br))
    if (ratio >= 1.5) return ar - br
    return a.distance - b.distance
  })
  return near[0].object.userData.partIndex
}
