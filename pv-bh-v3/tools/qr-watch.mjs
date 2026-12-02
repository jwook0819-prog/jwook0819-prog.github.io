// 이 PC의 IPv4 주소를 감시하다가 바뀌면 QR(png)과 안내 페이지(html)를 다시 만든다.
// 사용: node tools/qr-watch.mjs [포트]   (기본 4173)
import { networkInterfaces } from 'node:os';
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import QRCode from 'qrcode';

const port = process.argv[2] || '4173';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pngPath = join(root, 'phone-test-qr.png');
const htmlPath = join(root, 'phone-test-qr.html');

// 가상 어댑터(WSL, Hyper-V, VPN 등)보다 사설망 주소를 우선한다
function findIp() {
  const found = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal || i.address.startsWith('169.254.')) continue;
      if (/vEthernet|WSL|VirtualBox|VMware|Hyper-V|Loopback/i.test(name)) continue;
      found.push(i.address);
    }
  }
  return found.find((a) => a.startsWith('192.168.')) ?? found.find((a) => a.startsWith('10.')) ?? found[0] ?? null;
}

// cloudflared 가 로그에 남긴 터널 주소(https://xxxx.trycloudflare.com)가 있으면 그것을 우선 쓴다
function findTunnel() {
  try {
    const log = readFileSync(join(root, 'tools', 'tunnel.log'), 'utf8');
    const all = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g);
    return all ? all[all.length - 1] : null;
  } catch {
    return null;
  }
}

async function render(target) {
  const url = target.startsWith('http') ? target : `http://${target}:${port}`;
  await QRCode.toFile(pngPath, url, { width: 480, margin: 2 });
  const svg = await QRCode.toString(url, { type: 'svg', margin: 2 });
  // 페이지가 3초마다 스스로 새로고침되므로 열어 둔 QR 창도 자동으로 최신 주소가 된다
  writeFileSync(
    htmlPath,
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="refresh" content="3">` +
      `<title>아이폰 테스트 QR</title><style>body{font-family:sans-serif;text-align:center;margin:24px}` +
      `svg{width:360px;height:360px}code{font-size:22px}</style></head><body>` +
      `<h2>아이폰 카메라로 찍으세요</h2>${svg}<p><code>${url}</code></p>` +
      `<small>주소가 바뀌면 이 화면이 자동으로 갱신됩니다.</small></body></html>`,
  );
  console.log(`[QR] ${new Date().toLocaleTimeString()} 주소: ${url}`);
}

let current = null;
async function tick() {
  const ip = findTunnel() ?? findIp();
  if (ip === current) return;
  current = ip;
  if (ip) await render(ip);
  else console.log('[QR] 네트워크 연결을 기다리는 중...');
}

await tick();
setInterval(() => tick().catch((e) => console.log('[QR] 오류:', e.message)), 3000);
