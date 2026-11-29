"""ビル用マルチエアコンの室外機(VRV7 の写真を参考にした簡略モデル)を作り、.blend と .glb を書き出す。

使い方(リポジトリのルートで):
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python blender/build_outdoor_unit.py

出力:
  blender/outdoor_unit.blend
  assets/models/outdoor-unit.glb   (天面のファンが回るアニメーション付き)

寸法は実機の目安(幅約1.24m・奥行約0.77m・高さ約1.66m)に合わせた。細部は省略している。

分解図(1枚目の「中を見る」)のため、部品ごとに空のオブジェクトでまとめている。
スライド側は名前(TopPanel / Fans / FrontPanel / LeftPanel / HeatExchanger / Compressor / ControlBox)で取り出して動かす。
組み立てた状態の見た目は、中身のない箱だった版と同じになるようにしている。
中の部品(圧縮機・電装品箱)は、一般的な室外機の構成をもとにした模式で、実機の内部の配置や形は写していない。
"""
import math
import os

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_OUT = os.path.join(ROOT, "blender", "outdoor_unit.blend")
GLB_OUT = os.path.join(ROOT, "assets", "models", "outdoor-unit.glb")
LOGO = os.path.join(ROOT, "assets", "official", "daikin-logo.png")

W, D, H = 1.24, 0.77, 1.66      # 幅(X)・奥行(Y)・高さ(Z)
BASE = 0.08                      # 下の架台の高さ

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, 60


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def mat(name, color, rough=0.6, metal=0.0):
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
    return m, bsdf


M = {
    "body": mat("Body", "#d8cfb8", 0.55)[0],       # ベージュの外板
    "seam": mat("Seam", "#857b64", 0.7)[0],        # パネルの継ぎ目・取っ手のくぼみ
    "base": mat("Base", "#4a4a48", 0.6)[0],        # 架台
    "fin": mat("Fin", "#8e959d", 0.4, 0.5)[0],    # 熱交換器のフィン(アルミ)
    "grille": mat("Grille", "#3a3a3a", 0.5, 0.3)[0],
    "fan": mat("Fan", "#2b2b2b", 0.45)[0],
    "comp": mat("Compressor", "#2f3a46", 0.4, 0.3)[0],   # 圧縮機(模式)
    "box": mat("ControlBox", "#9aa5b1", 0.5)[0],         # 電装品箱(模式)
    "pcb": mat("Board", "#2f8f5b", 0.6)[0],
    "pipe": mat("Copper", "#c27a45", 0.35, 0.8)[0],
}

root = bpy.data.objects.new("OutdoorUnit", None)
scene.collection.objects.link(root)


def tag(o, name, material, parent=root):
    o.name = name
    o.data.materials.clear()
    o.data.materials.append(material)
    o.parent = parent
    return o


def box(name, material, center, size, parent=root):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = tag(bpy.context.object, name, material, parent)
    o.scale = size
    return o


def group(name):
    """分解図で一緒に動く部品のまとまり。原点に置くので、子の位置はそのまま"""
    g = bpy.data.objects.new(name, None)
    scene.collection.objects.link(g)
    g.parent = root
    return g


G = {n: group(n) for n in ["TopPanel", "Fans", "FrontPanel", "LeftPanel", "HeatExchanger", "Compressor", "ControlBox"]}

# ---------- 架台と本体(外板は面ごとに分ける) ----------
box("Base", M["base"], (0, 0, BASE / 2), (W, D, BASE))
body_h = H - BASE
T = 0.03                          # 外板の厚み
wall_h = body_h - 0.04            # 天面の縁の下まで
wall_z = BASE + wall_h / 2
box("FrontWall", M["body"], (0, -D / 2 + T / 2, wall_z), (W, T, wall_h), G["FrontPanel"])
box("LeftWall", M["body"], (-W / 2 + T / 2, T / 2, wall_z), (T, D - T, wall_h), G["LeftPanel"])
# 右側面と背面の板は、熱交換器と一緒に動く(フィンの裏の板)
box("RightWall", M["body"], (W / 2 - T / 2, T / 2, wall_z), (T, D - T, wall_h), G["HeatExchanger"])
box("BackWall", M["body"], (0, D / 2 - T / 2, wall_z), (W - 2 * T, T, wall_h), G["HeatExchanger"])
# 天面の縁(少し張り出す)。天板を兼ねる
box("TopLip", M["body"], (0, 0, H - 0.02), (W + 0.02, D + 0.02, 0.04), G["TopPanel"])

# ---------- 中の部品(模式) ----------
# 圧縮機: 機械室の下に、縦長の円柱と小さな円柱(アキュムレーター)
for i, (x, y, r, h) in enumerate([(0.22, -0.02, 0.15, 0.5), (0.45, 0.12, 0.07, 0.36)]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=h, location=(x, y, BASE + 0.02 + h / 2))
    tag(bpy.context.object, f"CompShell{i}", M["comp"], G["Compressor"])
# 圧縮機から出る配管(銅管)
bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.014, major_segments=24, minor_segments=8,
                                 location=(0.34, 0.05, BASE + 0.56), rotation=(math.pi / 2, 0, 0))
tag(bpy.context.object, "CompPipe", M["pipe"], G["Compressor"])
# 電装品箱: 前面パネルの裏の上の方。基板が手前を向く
box("CtrlBox", M["box"], (-0.28, -D / 2 + 0.14, 1.12), (0.46, 0.12, 0.36), G["ControlBox"])
box("CtrlBoard", M["pcb"], (-0.28, -D / 2 + 0.075, 1.12), (0.38, 0.012, 0.28), G["ControlBox"])

# ---------- 右側面と背面の熱交換器(フィンを並べる) ----------
def fin_row(name, start, step, count, size, axis, spread=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=start)
    fin = tag(bpy.context.object, name, M["fin"], G["HeatExchanger"])
    fin.scale = size
    mod = fin.modifiers.new("Array", "ARRAY")
    mod.count = count
    mod.use_relative_offset = False
    mod.use_constant_offset = True
    # 配列のずらし幅は、拡大前(ローカル)の長さで効く。そのまま step を渡すとフィンが拡大率ぶん縮んで重なり、1枚に見える。
    # spread=True のときは拡大率で割って、step どおりに並べる。
    # 外側の2列(CoilRight / CoilBack)は、1枚目・15枚目の見た目を変えないよう、今は False のまま
    mod.constant_offset_displace = tuple(d / k for d, k in zip(step, size)) if spread else step
    return fin

coil_bottom = BASE + 0.12
coil_h = body_h - 0.32
# 右側面(+X): 奥行方向にフィンが並ぶ
fin_row("CoilRight", (W / 2 + 0.006, -D / 2 + 0.03, coil_bottom + coil_h / 2),
        (0, 0.018, 0), 40, (0.012, 0.006, coil_h), "Y")
# 背面(+Y): 幅方向にフィンが並ぶ
fin_row("CoilBack", (-W / 2 + 0.03, D / 2 + 0.006, coil_bottom + coil_h / 2),
        (0.018, 0, 0), 66, (0.006, 0.012, coil_h), "X")

# 分解したときに内側から見えるフィン(組み立てた状態では外板の内側に隠れる)
fin_row("CoilRightInner", (W / 2 - T - 0.006, -D / 2 + T + 0.03, coil_bottom + coil_h / 2),
        (0, 0.018, 0), 37, (0.012, 0.006, coil_h), "Y", spread=True)
fin_row("CoilBackInner", (-W / 2 + T + 0.03, D / 2 - T - 0.006, coil_bottom + coil_h / 2),
        (0.018, 0, 0), 62, (0.006, 0.012, coil_h), "X", spread=True)

# ---------- 前面(-Y)のパネルの継ぎ目と取っ手 ----------
front_y = -D / 2 - 0.004
for i, z in enumerate([BASE + body_h * 0.36, BASE + body_h * 0.62]):
    box(f"SeamH{i}", M["seam"], (0, front_y, z), (W * 0.96, 0.02, 0.018), G["FrontPanel"])
box("SeamV", M["seam"], (W * 0.18, front_y, BASE + body_h * 0.5), (0.018, 0.02, body_h * 0.95), G["FrontPanel"])
# 取っ手のくぼみ(斜めの小窓)
for i, (x, z) in enumerate([(-0.25, BASE + body_h * 0.50), (0.32, BASE + body_h * 0.50), (-0.25, BASE + body_h * 0.22)]):
    h = box(f"Handle{i}", M["seam"], (x, front_y, z), (0.22, 0.02, 0.06), G["FrontPanel"])
    h.rotation_euler = (0, math.radians(8), 0)
# 下部の配管口
for i, x in enumerate([-0.42, 0.25]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.05, depth=0.01,
                                        location=(x, front_y, BASE + 0.1), rotation=(math.pi / 2, 0, 0))
    tag(bpy.context.object, f"Port{i}", M["seam"], G["FrontPanel"])

# ---------- ロゴ(前面の左上に貼る板) ----------
img = bpy.data.images.load(LOGO)
logo_mat, bsdf = mat("Logo", "#ffffff", 0.5)
tex = logo_mat.node_tree.nodes.new("ShaderNodeTexImage")
tex.image = img
logo_mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
logo_mat.node_tree.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
logo_w = 0.26
logo_h = logo_w * img.size[1] / img.size[0]
bpy.ops.mesh.primitive_plane_add(size=1, location=(-W / 2 + 0.06 + logo_w / 2, front_y - 0.003, H - 0.1),
                                 rotation=(math.pi / 2, 0, 0))
logo = tag(bpy.context.object, "Logo", logo_mat, G["FrontPanel"])
logo.scale = (logo_w, logo_h, 1)

# ---------- 天面のファン(2基)。ガードの中で羽根が回る ----------
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
fan_r = 0.27
for fi, x in enumerate([-W / 4, W / 4]):
    cz = H + 0.005
    # ガードの輪
    for ri, r in enumerate([fan_r, fan_r * 0.66, fan_r * 0.33]):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.007, major_segments=48, minor_segments=6,
                                         location=(x, 0, cz + 0.03))
        tag(bpy.context.object, f"Guard{fi}_{ri}", M["grille"], G["TopPanel"])
    # ガードの放射状の棒
    for bi in range(6):
        a = bi * math.pi / 6
        b = box(f"GuardBar{fi}_{bi}", M["grille"], (x, 0, cz + 0.03), (fan_r * 2, 0.008, 0.008), G["TopPanel"])
        b.rotation_euler = (0, 0, a)
    # 羽根の軸(回転するのはこの空のオブジェクト)
    hub = bpy.data.objects.new(f"FanHub{fi}", None)
    scene.collection.objects.link(hub)
    hub.parent = G["Fans"]
    hub.location = (x, 0, cz)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.05, depth=0.03, location=(0, 0, 0))
    tag(bpy.context.object, f"FanCap{fi}", M["fan"], hub)
    for k in range(4):
        bl = box(f"Blade{fi}_{k}", M["fan"], (0, 0, 0), (fan_r * 0.85, 0.09, 0.008), hub)
        bl.location = (math.cos(k * math.pi / 2) * fan_r * 0.45, math.sin(k * math.pi / 2) * fan_r * 0.45, 0)
        bl.rotation_euler = (math.radians(18), 0, k * math.pi / 2)
    # 60フレームで1回転(2基とも同じ向きに回す)
    hub.rotation_euler = (0, 0, 0)
    hub.keyframe_insert("rotation_euler", index=2, frame=1)
    hub.rotation_euler = (0, 0, -2 * math.pi)
    hub.keyframe_insert("rotation_euler", index=2, frame=61)

# 原点は足元の中央(床に置く前提)

os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(filepath=GLB_OUT, export_format="GLB", export_apply=True,
                          export_animations=True, export_yup=True)
print("EXPORTED", GLB_OUT, os.path.getsize(GLB_OUT), "bytes")
