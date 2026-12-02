#!/usr/bin/env python3
"""크리스마스 리브랜딩 자산 생성기 (2026-11). 원본: branding/xmas/*.png  →  Android 런처 아이콘·iOS 아이콘/스플래시·웹 로딩 배경.
사용: python3 tools/make_xmas_brand.py   (game 폴더에서)   필요: Pillow
스토어 등록정보(store/assets)는 건드리지 않는다 — 플레이스토어 512 아이콘·피처 그래픽은 이미 라이브라서.
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

G = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(G, 'branding', 'xmas')
RES = os.path.join(G, 'android', 'app', 'src', 'main', 'res')
IOS = os.path.join(G, 'ios', 'App', 'App', 'Assets.xcassets')
PUB = os.path.join(G, 'public', 'loading')
icon = Image.open(os.path.join(SRC, 'icon-ko-1024.png')).convert('RGB')
LANC = Image.LANCZOS

def rounded_mask(size, radius_frac, feather=0):
    s = size * 4
    m = Image.new('L', (s, s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * radius_frac), fill=255)
    m = m.resize((size, size), LANC)
    if feather: m = m.filter(ImageFilter.GaussianBlur(feather))
    return m

def circle_mask(size):
    s = size * 4
    m = Image.new('L', (s, s), 0)
    ImageDraw.Draw(m).ellipse((0, 0, s - 1, s - 1), fill=255)
    return m.resize((size, size), LANC)

DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in DENS.items():
    out = os.path.join(RES, f'mipmap-{d}')
    os.makedirs(out, exist_ok=True)
    n = int(48 * k)
    base = icon.resize((n, n), LANC)
    sq = base.convert('RGBA'); sq.putalpha(rounded_mask(n, 0.18))        # 구형 런처: 둥근 네모
    sq.save(os.path.join(out, 'ic_launcher.png'))
    rd = base.convert('RGBA'); rd.putalpha(circle_mask(n))                 # 둥근 아이콘
    rd.save(os.path.join(out, 'ic_launcher_round.png'))
    N = int(108 * k)                                                       # 적응형 108dp: 가운데 72dp 만 보인다
    # 배경: 그림 가장자리 색(진홍→분홍빛 가운데)을 따라 만든 부드러운 방사 그라데이션. 그림을 흐려 쓰면 글자·인형 색이 번져 지저분해서 따로 만든다
    bgim = Image.radial_gradient('L').resize((N, N), LANC)                 # 가운데 0 → 바깥 255
    c0, c1 = (255, 96, 140), (240, 22, 70)
    bgc = Image.composite(Image.new('RGB', (N, N), c1), Image.new('RGB', (N, N), c0), bgim.point(lambda v: min(255, int(v * 1.15))))
    bgc.save(os.path.join(out, 'ic_launcher_background.png'))
    # 전경: 그림 전체를 60% 로 줄여(글자가 원형 마스크에 안 잘리게) 가장자리를 부드럽게 지워 배경과 이어 붙인다
    fg = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    s = int(N * 0.60)
    ic = icon.resize((s, s), LANC).convert('RGBA')
    ic.putalpha(rounded_mask(s, 0.22, feather=max(1, s * 0.05)))
    fg.paste(ic, ((N - s) // 2, (N - s) // 2), ic)
    fg.save(os.path.join(out, 'ic_launcher_foreground.png'))

# iOS 앱 아이콘 (1024, 투명 없음 — 앱스토어 규칙)
ap = os.path.join(IOS, 'AppIcon.appiconset', 'AppIcon-512@2x.png')
icon.save(ap, optimize=True)

# iOS 시작 화면: 세로 1080x1920 한 장을 1x/2x/3x 에 같이 쓴다 (aspect-fill)
sp = Image.open(os.path.join(SRC, 'splash-ko-1080x1920.png')).convert('RGB')
si = os.path.join(IOS, 'Splash.imageset')
for fn in os.listdir(si):
    if fn.endswith('.png'): os.remove(os.path.join(si, fn))
sp.save(os.path.join(si, 'Splash-1080x1920.png'), optimize=True)
with open(os.path.join(si, 'Contents.json'), 'w') as f:
    f.write('{\n  "images" : [\n' + ',\n'.join(
        '    {\n      "idiom" : "universal",\n      "filename" : "Splash-1080x1920.png",\n      "scale" : "%s"\n    }' % sc for sc in ('1x', '2x', '3x')
    ) + '\n  ],\n  "info" : {\n    "version" : 1,\n    "author" : "xcode"\n  }\n}\n')

# 웹 로딩 배경 (한국어 / 그 외 영어)
os.makedirs(PUB, exist_ok=True)
for lg in ('ko', 'en'):
    Image.open(os.path.join(SRC, f'splash-{lg}-1080x1920.png')).convert('RGB').save(os.path.join(PUB, f'splash-{lg}.webp'), 'WEBP', quality=84, method=6)
print('done')
