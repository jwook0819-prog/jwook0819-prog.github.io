// 개발 전용 인형 시트 (dollsheet.html). 도감 상세와 같은 뷰어(createProductViewer)로 인형마다 여러 각도를 그려 한 장에 모은다.
// 파라미터: ids=쉼표 목록(기본 전체 신규 나라), yaws=각도(도) 목록, cell=칸 한 변 px, pitch=위아래 기울기 보정(뷰어 카메라는 고정이라 무시됨)
import { createProductViewer } from '../visual/productVisual.js?v=18'
import { PRODUCT_TYPES } from '../products.js?v=18'

const q = new URLSearchParams(location.search)
const ids = (q.get('ids') || Object.keys(PRODUCT_TYPES).join(',')).split(',').filter((id) => PRODUCT_TYPES[id])
const yaws = (q.get('yaws') || '0,60,120,180,240,300').split(',').map(Number)
const cell = Number(q.get('cell') || 260)

const viewer = createProductViewer()
viewer.resize(cell)
const sheet = document.getElementById('sheet')
for (const id of ids) {
  const row = document.createElement('div')
  row.className = 'row'
  const lab = document.createElement('div')
  lab.className = 'lab'
  lab.textContent = id
  row.appendChild(lab)
  for (const yawDeg of yaws) {
    const c = document.createElement('canvas')
    c.width = c.height = cell
    viewer.draw(id, (yawDeg * Math.PI) / 180)
    c.getContext('2d').drawImage(viewer.canvas, 0, 0, cell, cell) // 그린 직후(같은 작업 안)에 복사해야 WebGL 버퍼가 남아 있다
    row.appendChild(c)
  }
  sheet.appendChild(row)
}
window.__sheetDone = true
