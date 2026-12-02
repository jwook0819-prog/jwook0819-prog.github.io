"""Blender 헤드리스로 HDRI 해상도를 줄여 용량을 압축한다.
사용법: blender --background --python tools/_resize_hdri.py -- <in.hdr> <out.hdr> <width> <height>
PMREM(환경 반사/조명)용으로만 쓸 거라 원본 해상도가 필요 없음 — 작게 줄여도 품질 차이가 거의 없다.
"""
import bpy, sys

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst, w, h = argv[0], argv[1], int(argv[2]), int(argv[3])

img = bpy.data.images.load(src)
img.scale(w, h)
img.filepath_raw = dst
img.file_format = 'HDR'
img.save()
print(f"saved {dst} {w}x{h}")
