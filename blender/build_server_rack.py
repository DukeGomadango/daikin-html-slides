"""データセンターのサーバーラック(1台)を作り、.blend と .glb を書き出す。

使い方(リポジトリのルートで):
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python blender/build_server_rack.py

出力:
  blender/server_rack.blend
  assets/models/server-rack.glb

寸法は一般的な42Uラックの目安(幅0.6m・奥行1.07m・高さ2.0m)。前面(-Y)にサーバーが並び、ランプが光る。
"""
import os
import random

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_OUT = os.path.join(ROOT, "blender", "server_rack.blend")
GLB_OUT = os.path.join(ROOT, "assets", "models", "server-rack.glb")

W, D, H = 0.6, 1.07, 2.0
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def mat(name, color, rough=0.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        nodes.clear()
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")
        out = nodes.new("ShaderNodeOutputMaterial")
        m.node_tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*hex_rgb(color), 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*hex_rgb(color), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


M = {
    "frame": mat("Frame", "#1f242b", 0.45, 0.4),
    "server": mat("Server", "#3a424d", 0.4, 0.5),
    "vent": mat("Vent", "#141820", 0.7),
    "led_g": mat("LedGreen", "#38e07b", 0.3, emit=4.0),
    "led_b": mat("LedBlue", "#4cb8ff", 0.3, emit=4.0),
}

root = bpy.data.objects.new("ServerRack", None)
scene.collection.objects.link(root)


def box(name, material, center, size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    o.scale = size
    o.parent = root
    return o


# 枠(天板・底板・左右の側板・背面)
box("Top", M["frame"], (0, 0, H - 0.02), (W, D, 0.04))
box("Bottom", M["frame"], (0, 0, 0.05), (W, D, 0.1))
for i, x in enumerate([-W / 2 + 0.015, W / 2 - 0.015]):
    box(f"Side{i}", M["frame"], (x, 0, H / 2), (0.03, D, H))
box("Back", M["vent"], (0, D / 2 - 0.01, H / 2), (W - 0.03, 0.02, H - 0.1))

# 前面のサーバー(2U相当を18台)と、通気口・ランプ
front = -D / 2 + 0.02
u = 0.0889   # 2Uの高さ
for k in range(18):
    z = 0.16 + k * (u + 0.012) + u / 2
    box(f"Server{k}", M["server"], (0, front, z), (W - 0.07, 0.04, u))
    box(f"Vent{k}", M["vent"], (-0.06, front - 0.021, z), (0.34, 0.004, u * 0.55))
    led = M["led_g"] if random.random() > 0.3 else M["led_b"]
    for j in range(2):
        box(f"Led{k}_{j}", led, (0.19 + j * 0.035, front - 0.022, z + 0.015), (0.014, 0.004, 0.014))

os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(filepath=GLB_OUT, export_format="GLB", export_apply=True, export_yup=True)
print("EXPORTED", GLB_OUT, os.path.getsize(GLB_OUT), "bytes")
