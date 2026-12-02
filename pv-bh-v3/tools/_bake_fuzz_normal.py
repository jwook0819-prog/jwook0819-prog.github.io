"""
Blender headless script: 절차적 펠트/보풀 노멀맵을 생성해서 PNG로 굽는다.
사용법: blender --background --python bake_fuzz_normal.py -- <output.png> [size]

파이프라인:
1. 평면 하나 만들고 Musgrave(노이즈) 텍스처 → Bump 노드로 높이 → 노멀 변환
2. Bake 타입 NORMAL 로 이미지에 구움 (Cycles)
3. seamless 타일 텍스처로 쓸 수 있게 UV 는 0..1 그대로
"""
import bpy
import sys
import os

argv = sys.argv
argv = argv[argv.index("--") + 1:] if "--" in argv else []
out_path = argv[0] if len(argv) > 0 else "/tmp/fuzz_normal.png"
size = int(argv[1]) if len(argv) > 1 else 1024

# 씬 초기화
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'

# 평면 생성 (UV 기본 0..1)
bpy.ops.mesh.primitive_plane_add(size=2)
obj = bpy.context.active_object

mat = bpy.data.materials.new("FuzzFelt")
mat.use_nodes = True
nt = mat.node_tree
nodes, links = nt.nodes, nt.links
for n in list(nodes):
    nodes.remove(n)

out = nodes.new("ShaderNodeOutputMaterial")
bsdf = nodes.new("ShaderNodeBsdfPrincipled")
tex_coord = nodes.new("ShaderNodeTexCoord")

# 1차: 작은 보풀 알갱이(고주파 노이즈)
noise1 = nodes.new("ShaderNodeTexNoise")
noise1.inputs['Scale'].default_value = 60.0
noise1.inputs['Detail'].default_value = 6.0
noise1.inputs['Roughness'].default_value = 0.75

# 2차: 더 거친 뭉침(저주파) — 두 노이즈를 섞어 펠트 특유의 불규칙한 뭉친 느낌
noise2 = nodes.new("ShaderNodeTexNoise")
noise2.inputs['Scale'].default_value = 14.0
noise2.inputs['Detail'].default_value = 3.0
noise2.inputs['Roughness'].default_value = 0.6

mix = nodes.new("ShaderNodeMix")
mix.data_type = 'FLOAT'
mix.inputs['Factor'].default_value = 0.55

bump = nodes.new("ShaderNodeBump")
bump.inputs['Strength'].default_value = 0.35
bump.inputs['Distance'].default_value = 0.012

links.new(tex_coord.outputs['UV'], noise1.inputs['Vector'])
links.new(tex_coord.outputs['UV'], noise2.inputs['Vector'])
links.new(noise1.outputs['Fac'], mix.inputs[2])
links.new(noise2.outputs['Fac'], mix.inputs[3])
links.new(mix.outputs[0], bump.inputs['Height'])
links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

obj.data.materials.append(mat)

# 구울 이미지 텍스처 노드 생성 + 활성화(선택)
img = bpy.data.images.new("FuzzNormalBake", width=size, height=size, alpha=False, float_buffer=False)
img_node = nodes.new("ShaderNodeTexImage")
img_node.image = img
nodes.active = img_node

# 조명(베이크 자체엔 필요 없지만 혹시 몰라 하나)
bpy.ops.object.light_add(type='SUN')

scene.cycles.samples = 32
scene.render.bake.use_selected_to_active = False
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = obj
obj.select_set(True)

bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')

img.filepath_raw = out_path
img.file_format = 'PNG'
img.save()

print(f"SAVED_OK {out_path} size={size}")
