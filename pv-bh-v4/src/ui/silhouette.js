// 도감 미획득 칸용 실루엣: 썸네일(크림 바탕)에서 바탕과 이어진 크림색을 투명하게 하고 나머지를 보라색 단색으로 칠한다. 한 번 만들면 캐시.
const cache = {}
const BG = [0xff, 0xf6, 0xe5]
const FILL = [0x5b, 0x4a, 0x8a]

function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export async function silhouette(id, src) {
  if (cache[id]) return cache[id]
  const img = await load(src)
  const w = img.naturalWidth
  const hgt = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = hgt
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0)
  const data = g.getImageData(0, 0, w, hgt)
  const px = data.data
  const dist = (i) => Math.abs(px[i] - BG[0]) + Math.abs(px[i + 1] - BG[1]) + Math.abs(px[i + 2] - BG[2])
  // 가장자리에서 시작해 바탕색과 가까운 칸을 따라 퍼진다 (바깥 바탕만 지움)
  const bg = new Uint8Array(w * hgt)
  const stack = []
  const push = (x, y) => {
    const k = y * w + x
    if (!bg[k] && dist(k * 4) < 36) {
      bg[k] = 1
      stack.push(k)
    }
  }
  for (let x = 0; x < w; x++) {
    push(x, 0)
    push(x, hgt - 1)
  }
  for (let y = 0; y < hgt; y++) {
    push(0, y)
    push(w - 1, y)
  }
  while (stack.length) {
    const k = stack.pop()
    const x = k % w
    const y = (k - x) / w
    if (x > 0) push(x - 1, y)
    if (x < w - 1) push(x + 1, y)
    if (y > 0) push(x, y - 1)
    if (y < hgt - 1) push(x, y + 1)
  }
  for (let k = 0; k < w * hgt; k++) {
    const i = k * 4
    px[i] = FILL[0]
    px[i + 1] = FILL[1]
    px[i + 2] = FILL[2]
    px[i + 3] = bg[k] ? 0 : 255
  }
  g.putImageData(data, 0, 0)
  cache[id] = c.toDataURL('image/png')
  return cache[id]
}
