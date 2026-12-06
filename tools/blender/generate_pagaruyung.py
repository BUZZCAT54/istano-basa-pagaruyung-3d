"""
Blender 5.2+ procedural architectural generator & Cycles lightmap baker
for Istano Basa Pagaruyung 3D.

Produces:
  - tools/blender/pagaruyung_source.blend (editable source scene)
  - public/models/pagaruyung_baked.glb (Draco-compressed + WebP baked glTF)

Coordinate contract:
  Three.js world coordinates (X right, Y up, Z forward toward courtyard)
  are converted to Blender Z-up via V(x, y, z) = Vector((x, -z, y))
  which corresponds exactly to glTF export_yup=True (det = +1).
"""

import math
import os
import sys
import time
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
import numpy as np


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
BLEND_OUT = os.path.join(SCRIPT_DIR, "pagaruyung_source.blend")
GLB_OUT = os.path.join(PROJECT_ROOT, "public", "models", "pagaruyung_baked.glb")


def V(x: float, y: float, z: float) -> Vector:
    """Convert Three.js (x, y_up, z_forward) to Blender (x, y, z_up)."""
    return Vector((x, -z, y))


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name: str, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col) -> None:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def make_empty(name: str, col, parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = 1.0
    link_obj(empty, col)
    if parent is not None:
        empty.parent = parent
    return empty


def create_mesh_object(name: str, bm: bmesh.types.BMesh, col, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, col)
    if parent is not None:
        obj.parent = parent
    return obj


def assign_material_to_bm(bm: bmesh.types.BMesh, mat_idx: int, faces=None) -> None:
    target = bm.faces if faces is None else faces
    for f in target:
        f.material_index = mat_idx


def add_box_uv_layer(bm: bmesh.types.BMesh, scale: float = 0.28) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def add_flared_box(
    bm: bmesh.types.BMesh,
    center_x: float,
    y_bot: float,
    center_z: float,
    w_bot: float,
    d_bot: float,
    w_top: float,
    d_top: float,
    height: float,
    mat_idx: int,
    uv_scale: float = 0.25,
    yaw_rad: float = 0.0,
):
    """Add a Minangkabau flared rectangular volume in Three.js world space."""
    bw, bd = w_bot * 0.5, d_bot * 0.5
    tw, td = w_top * 0.5, d_top * 0.5
    cy, sy = math.cos(yaw_rad), math.sin(yaw_rad)

    def pt(lx: float, ly_rel: float, lz: float) -> Vector:
        rx = lx * cy + lz * sy
        rz = -lx * sy + lz * cy
        return V(center_x + rx, y_bot + ly_rel, center_z + rz)

    pts = [
        pt(-bw, 0.0, bd),
        pt(bw, 0.0, bd),
        pt(bw, 0.0, -bd),
        pt(-bw, 0.0, -bd),
        pt(-tw, height, td),
        pt(tw, height, td),
        pt(tw, height, -td),
        pt(-tw, height, -td),
    ]
    verts = [bm.verts.new(p) for p in pts]
    faces_idx = [
        (0, 1, 5, 4),
        (2, 3, 7, 6),
        (1, 2, 6, 5),
        (3, 0, 4, 7),
        (4, 5, 6, 7),
        (3, 2, 1, 0),
    ]
    uv_layer = bm.loops.layers.uv.verify()
    new_faces = []
    for quad in faces_idx:
        f = bm.faces.new([verts[i] for i in quad])
        f.material_index = mat_idx
        new_faces.append(f)

    # Clean planar UVs mapped directly to box faces
    for f in new_faces:
        coords = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        edge_len_u = (f.loops[1].vert.co - f.loops[0].vert.co).length * uv_scale
        edge_len_v = (f.loops[2].vert.co - f.loops[1].vert.co).length * uv_scale
        for idx, loop in enumerate(f.loops):
            loop[uv_layer].uv = (coords[idx][0] * edge_len_u, coords[idx][1] * edge_len_v)
    return new_faces


def add_cylinder(
    bm: bmesh.types.BMesh,
    cx: float,
    y_bot: float,
    cz: float,
    r_bot: float,
    r_top: float,
    height: float,
    segs: int,
    mat_idx: int,
    axis: str = "Y",
    uv_scale: float = 0.5,
):
    """Add cylinder/pillar along Three.js Y (vertical) or X (horizontal drum)."""
    uv_layer = bm.loops.layers.uv.verify()
    ring_bot = []
    ring_top = []
    for i in range(segs):
        ang = (i / segs) * math.pi * 2.0
        ca, sa = math.cos(ang), math.sin(ang)
        if axis == "Y":
            p0 = V(cx + ca * r_bot, y_bot, cz + sa * r_bot)
            p1 = V(cx + ca * r_top, y_bot + height, cz + sa * r_top)
        else:
            # Horizontal along X centered at (cx, y_bot, cz), length = height
            p0 = V(cx - height * 0.5, y_bot + ca * r_bot, cz + sa * r_bot)
            p1 = V(cx + height * 0.5, y_bot + ca * r_top, cz + sa * r_top)
        ring_bot.append(bm.verts.new(p0))
        ring_top.append(bm.verts.new(p1))

    created = []
    for i in range(segs):
        ni = (i + 1) % segs
        f = bm.faces.new([ring_bot[i], ring_bot[ni], ring_top[ni], ring_top[i]])
        f.material_index = mat_idx
        f.smooth = True
        u0 = (i / segs) * (2.0 * math.pi * max(r_bot, 0.2) * uv_scale)
        u1 = ((i + 1) / segs) * (2.0 * math.pi * max(r_bot, 0.2) * uv_scale)
        v1 = height * uv_scale
        f.loops[0][uv_layer].uv = (u0, 0.0)
        f.loops[1][uv_layer].uv = (u1, 0.0)
        f.loops[2][uv_layer].uv = (u1, v1)
        f.loops[3][uv_layer].uv = (u0, v1)
        created.append(f)

    f_cap0 = bm.faces.new(list(reversed(ring_bot)))
    f_cap0.material_index = mat_idx
    f_cap1 = bm.faces.new(ring_top)
    f_cap1.material_index = mat_idx
    for fc in (f_cap0, f_cap1):
        for loop in fc.loops:
            loop[uv_layer].uv = (loop.vert.co.x * uv_scale, loop.vert.co.y * uv_scale)
    created.extend([f_cap0, f_cap1])
    return created


def add_gonjong_roof(
    bm: bmesh.types.BMesh,
    cx: float,
    base_y: float,
    cz: float,
    half_span: float,
    half_depth: float,
    center_dip: float,
    horn_height: float,
    horn_flare: float,
    thickness: float,
    left_scale: float,
    right_scale: float,
    yaw_rad: float,
    mat_ijuk: int,
    mat_singok: int,
    mat_gold: int,
    u_segs: int = 24,
    v_segs: int = 8,
    add_finials: bool = True,
):
    """Build closed curved Minangkabau gonjong saddle roof with singok gables & golden finials."""
    uv_layer = bm.loops.layers.uv.verify()
    cy, sy = math.cos(yaw_rad), math.sin(yaw_rad)

    def xform(lx: float, ly_rel: float, lz: float) -> Vector:
        rx = lx * cy + lz * sy
        rz = -lx * sy + lz * cy
        return V(cx + rx, base_y + ly_rel, cz + rz)

    def eval_pt(u_norm: float, v_norm: float, y_off: float):
        au = abs(u_norm)
        av = abs(v_norm)
        h_scale = left_scale if u_norm < 0 else right_scale
        local_h = center_dip + (horn_height - center_dip) * h_scale
        # Smooth upward buffalo-horn saddle curve + subtle stepped ijuk ridge ribs
        rib_step = 0.03 * math.sin(av * math.pi * 6.0) * (1.0 - au * 0.5)
        ridge_y = center_dip + (local_h - center_dip) * (au ** 2.15)
        flare = horn_flare * h_scale * (au ** 2.35)
        x_local = u_norm * (half_span + flare * (1.0 - 0.62 * av))
        z_ext = half_depth * (1.0 - 0.54 * (au ** 1.8))
        z_local = v_norm * z_ext
        y_local = ridge_y * ((1.0 - av) ** 1.28) + y_off + rib_step
        return xform(x_local, y_local, z_local)

    top_grid = []
    bot_grid = []
    for iu in range(u_segs + 1):
        u_norm = (iu / u_segs) * 2.0 - 1.0
        col_t = []
        col_b = []
        for iv in range(v_segs + 1):
            v_norm = (iv / v_segs) * 2.0 - 1.0
            col_t.append(bm.verts.new(eval_pt(u_norm, v_norm, 0.0)))
            col_b.append(bm.verts.new(eval_pt(u_norm, v_norm, -thickness)))
        top_grid.append(col_t)
        bot_grid.append(col_b)

    def make_quad(va, vb, vc, vd, u0, u1, v0, v1, m_idx, smooth=True):
        f = bm.faces.new([va, vb, vc, vd])
        f.material_index = m_idx
        f.smooth = smooth
        f.loops[0][uv_layer].uv = (u0, v0)
        f.loops[1][uv_layer].uv = (u1, v0)
        f.loops[2][uv_layer].uv = (u1, v1)
        f.loops[3][uv_layer].uv = (u0, v1)
        return f

    # Top & bottom ijuk surfaces
    for iu in range(u_segs):
        u0 = (iu / u_segs) * (half_span * 0.55)
        u1 = ((iu + 1) / u_segs) * (half_span * 0.55)
        for iv in range(v_segs):
            v0 = (iv / v_segs) * (half_depth * 0.8)
            v1 = ((iv + 1) / v_segs) * (half_depth * 0.8)
            make_quad(
                top_grid[iu][iv],
                top_grid[iu + 1][iv],
                top_grid[iu + 1][iv + 1],
                top_grid[iu][iv + 1],
                u0,
                u1,
                v0,
                v1,
                mat_ijuk,
                True,
            )
            make_quad(
                bot_grid[iu][iv + 1],
                bot_grid[iu + 1][iv + 1],
                bot_grid[iu + 1][iv],
                bot_grid[iu][iv],
                u0,
                u1,
                v1,
                v0,
                mat_ijuk,
                True,
            )

    # Front/back eave trim (gold/wood fascia)
    for iu in range(u_segs):
        u0 = iu / u_segs * 3.0
        u1 = (iu + 1) / u_segs * 3.0
        make_quad(
            top_grid[iu][0],
            bot_grid[iu][0],
            bot_grid[iu + 1][0],
            top_grid[iu + 1][0],
            u0,
            u0,
            0.0,
            0.25,
            mat_gold,
            False,
        )
        make_quad(
            top_grid[iu + 1][v_segs],
            bot_grid[iu + 1][v_segs],
            bot_grid[iu][v_segs],
            top_grid[iu][v_segs],
            u1,
            u1,
            0.0,
            0.25,
            mat_gold,
            False,
        )

    # Left/right gable rim
    for iv in range(v_segs):
        v0 = iv / v_segs
        v1 = (iv + 1) / v_segs
        make_quad(
            top_grid[0][iv + 1],
            bot_grid[0][iv + 1],
            bot_grid[0][iv],
            top_grid[0][iv],
            v1,
            v1,
            0.0,
            0.25,
            mat_gold,
            False,
        )
        make_quad(
            top_grid[u_segs][iv],
            bot_grid[u_segs][iv],
            bot_grid[u_segs][iv + 1],
            top_grid[u_segs][iv + 1],
            v0,
            v0,
            0.0,
            0.25,
            mat_gold,
            False,
        )

    # Ornate carved singok gables under left and right horns
    for sign, h_scale in ((-1.0, left_scale), (1.0, right_scale)):
        if h_scale < 0.25:
            continue
        peak_y = center_dip + (horn_height - center_dip) * h_scale - 0.06
        peak_x = sign * (half_span + horn_flare * h_scale * 0.92)
        base_x = sign * (half_span + horn_flare * h_scale * 0.30)
        eave_z = half_depth * 0.48
        # Thick carved singok wedge (front/back faces)
        p_back = bm.verts.new(xform(base_x, 0.0, -eave_z))
        p_front = bm.verts.new(xform(base_x, 0.0, eave_z))
        p_peak = bm.verts.new(xform(peak_x, peak_y, 0.0))
        p_in = bm.verts.new(xform(base_x - sign * 0.28, 0.0, 0.0))

        for tri_verts, uv_pts in [
            ((p_back, p_front, p_peak), ((0.0, 0.0), (1.0, 0.0), (0.5, 1.0))),
            ((p_front, p_in, p_peak), ((0.0, 0.0), (0.5, 0.0), (0.5, 1.0))),
            ((p_in, p_back, p_peak), ((0.5, 0.0), (1.0, 0.0), (0.5, 1.0))),
        ]:
            try:
                f = bm.faces.new(tri_verts)
                f.material_index = mat_singok
                for idx, lp in enumerate(f.loops):
                    lp[uv_layer].uv = uv_pts[idx]
            except ValueError:
                pass

        if add_finials:
            fx = sign * (half_span + horn_flare * h_scale)
            fy_base = peak_y + 0.02
            r_fin = 0.095
            fin_h = 0.72 + 0.35 * h_scale
            # Transform center to world space for finial cone
            rx = fx * cy
            rz = -fx * sy
            add_cylinder(
                bm,
                cx + rx,
                base_y + fy_base,
                cz + rz,
                r_fin,
                0.012,
                fin_h,
                6,
                mat_gold,
                axis="Y",
                uv_scale=1.0,
            )


def generate_textures():
    """Create procedural Minangkabau PBR images using numpy."""
    imgs = {}

    def to_blender_image(name: str, rgba: np.ndarray, colorspace: str = "sRGB"):
        h, w, _ = rgba.shape
        img = bpy.data.images.new(name, width=w, height=h, alpha=True, float_buffer=False)
        img.colorspace_settings.name = colorspace
        flat = np.clip(rgba, 0.0, 1.0).astype(np.float32).reshape(-1)
        img.pixels.foreach_set(flat)
        img.pack()
        return img

    # 1. Minangkabau Ukiran Wood Texture (512x512)
    W = 512
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32)
    u = xx / W
    v = yy / W

    # Vertical plank seams + wood grain
    plank = np.abs(np.sin(u * math.pi * 16.0)) ** 0.25
    grain = 0.5 + 0.5 * np.sin(v * 95.0 + np.sin(u * 28.0) * 1.8)
    base_col = np.zeros((W, W, 4), dtype=np.float32)
    base_col[..., 0] = 0.14 + 0.05 * grain * plank
    base_col[..., 1] = 0.08 + 0.03 * grain * plank
    base_col[..., 2] = 0.05 + 0.02 * grain * plank
    base_col[..., 3] = 1.0

    # Pucuak rabuang / Itiak pulang patang horizontal carved bands
    band_tri = ((v > 0.12) & (v < 0.28)) | ((v > 0.72) & (v < 0.88))
    saw = np.abs(((u * 16.0) % 1.0) * 2.0 - 1.0)
    tri_mask = band_tri & ((np.abs(((v * 6.25) % 1.0) - 0.5) * 2.0) < saw)

    band_mid = (v > 0.42) & (v < 0.58)
    wave = 0.5 + 0.35 * np.sin(u * math.pi * 24.0)
    rosette = (np.sin(u * math.pi * 16.0) ** 2) * (np.sin(v * math.pi * 16.0) ** 2)
    gold_carve = tri_mask | (band_mid & (rosette > 0.48))
    crimson_band = ((v > 0.06) & (v < 0.11)) | ((v > 0.89) & (v < 0.94)) | (band_mid & ~gold_carve & (wave > 0.4))

    base_col[crimson_band, 0] = 0.42
    base_col[crimson_band, 1] = 0.07
    base_col[crimson_band, 2] = 0.08

    base_col[gold_carve, 0] = 0.62
    base_col[gold_carve, 1] = 0.44
    base_col[gold_carve, 2] = 0.14

    bump_ukiran = 0.35 + 0.25 * plank + 0.15 * grain
    bump_ukiran[crimson_band] += 0.15
    bump_ukiran[gold_carve] = 0.92
    bump_ukiran_rgba = np.stack([bump_ukiran, bump_ukiran, bump_ukiran, np.ones_like(bump_ukiran)], axis=-1)

    imgs["ukiran_col"] = to_blender_image("tex_ukiran_col", base_col, "sRGB")
    imgs["ukiran_bump"] = to_blender_image("tex_ukiran_bump", bump_ukiran_rgba, "Non-Color")

    # 2. Ornate Singok Gable Texture (512x512)
    singok_col = np.zeros((W, W, 4), dtype=np.float32)
    singok_col[..., 0] = 0.16
    singok_col[..., 1] = 0.08
    singok_col[..., 2] = 0.05
    singok_col[..., 3] = 1.0
    dx = u - 0.5
    dy = v
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    lattice = (np.sin(u * math.pi * 22.0) * np.sin(v * math.pi * 22.0)) > 0.28
    sun_rays = np.sin(ang * 24.0) > 0.35
    border = (u < 0.08) | (u > 0.92) | (v < 0.08) | (np.abs(rad - 0.35) < 0.03)
    maroon_fill = (rad < 0.55) & ~lattice & ~border
    gold_fill = lattice | border | (sun_rays & (rad < 0.28))

    singok_col[maroon_fill, :3] = [0.46, 0.08, 0.09]
    singok_col[gold_fill, :3] = [0.76, 0.56, 0.20]
    bump_singok = np.where(gold_fill, 0.9, np.where(maroon_fill, 0.45, 0.25))
    bump_singok_rgba = np.stack([bump_singok, bump_singok, bump_singok, np.ones_like(bump_singok)], axis=-1)

    imgs["singok_col"] = to_blender_image("tex_singok_col", singok_col, "sRGB")
    imgs["singok_bump"] = to_blender_image("tex_singok_bump", bump_singok_rgba, "Non-Color")

    # 3. Ijuk Palm-Fiber Thatch Texture (512x512)
    rng = np.random.default_rng(42)
    fiber_noise = rng.uniform(0.0, 1.0, (W, W)).astype(np.float32)
    # Stretch vertically along roof slope
    fiber_streak = np.zeros_like(fiber_noise)
    for shift in range(-4, 5):
        fiber_streak += np.roll(fiber_noise, shift, axis=0) / 9.0
    course = 0.5 + 0.5 * np.sin(v * math.pi * 26.0)
    ijuk_val = 0.075 + 0.052 * fiber_streak + 0.025 * course
    ijuk_col = np.stack([ijuk_val * 1.04, ijuk_val * 0.99, ijuk_val * 1.04, np.ones_like(ijuk_val)], axis=-1)
    ijuk_bump_val = 0.28 + 0.48 * fiber_streak + 0.22 * course
    ijuk_bump = np.stack([ijuk_bump_val, ijuk_bump_val, ijuk_bump_val, np.ones_like(ijuk_val)], axis=-1)

    imgs["ijuk_col"] = to_blender_image("tex_ijuk_col", ijuk_col, "sRGB")
    imgs["ijuk_bump"] = to_blender_image("tex_ijuk_bump", ijuk_bump, "Non-Color")

    # 4. Weathered Andesite Stone Plaza Texture (512x512)
    tiles_u = 10.0
    tiles_v = 10.0
    row_idx = np.floor(v * tiles_v)
    u_stagger = (u * tiles_u + (row_idx % 2) * 0.5) % 1.0
    v_cell = (v * tiles_v) % 1.0
    grout = (u_stagger < 0.045) | (u_stagger > 0.955) | (v_cell < 0.045) | (v_cell > 0.955)
    tile_seed = np.sin(np.floor(u * tiles_u + (row_idx % 2) * 0.5) * 12.9898 + row_idx * 78.233)
    tile_var = 0.5 + 0.5 * np.sin(tile_seed * 43758.54)
    micro = rng.uniform(0.0, 1.0, (W, W)).astype(np.float32)
    moss = (np.sin(u * math.pi * 6.0) * np.cos(v * math.pi * 6.0) + 0.35 * micro) > 0.72

    stone_col = np.zeros((W, W, 4), dtype=np.float32)
    base_grey = 0.22 + 0.065 * tile_var + 0.035 * micro
    stone_col[..., 0] = base_grey * 0.92
    stone_col[..., 1] = base_grey * 0.98
    stone_col[..., 2] = base_grey * 1.12
    stone_col[moss, 0] *= 0.80
    stone_col[moss, 1] *= 1.16
    stone_col[moss, 2] *= 0.78
    stone_col[grout, :3] = [0.06, 0.07, 0.085]
    stone_col[..., 3] = 1.0

    stone_bump_v = np.where(grout, 0.12, 0.55 + 0.25 * micro + 0.12 * tile_var)
    stone_rough_v = np.where(grout, 0.95, np.where(moss, 0.88, 0.48 + 0.26 * tile_var))
    imgs["stone_col"] = to_blender_image("tex_stone_col", stone_col, "sRGB")
    imgs["stone_bump"] = to_blender_image(
        "tex_stone_bump",
        np.stack([stone_bump_v, stone_bump_v, stone_bump_v, np.ones_like(stone_bump_v)], axis=-1),
        "Non-Color",
    )
    imgs["stone_rough"] = to_blender_image(
        "tex_stone_rough",
        np.stack([stone_rough_v, stone_rough_v, stone_rough_v, np.ones_like(stone_rough_v)], axis=-1),
        "Non-Color",
    )

    return imgs


def make_pbr_materials(imgs):
    """Build Cycles source materials for architectural modeling + baking."""
    mats = {}

    def build_tex_mat(name, img_col, img_bump=None, img_rough=None, rough=0.65, metal=0.0, bump_dist=0.04, emit_col=None, emit_str=0.0):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal

        tc = nt.nodes.new("ShaderNodeTexCoord")
        n_col = nt.nodes.new("ShaderNodeTexImage")
        n_col.image = img_col
        nt.links.new(tc.outputs["UV"], n_col.inputs["Vector"])
        nt.links.new(n_col.outputs["Color"], bsdf.inputs["Base Color"])

        if img_bump is not None:
            n_bmp = nt.nodes.new("ShaderNodeTexImage")
            n_bmp.image = img_bump
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.65
            bump.inputs["Distance"].default_value = bump_dist
            nt.links.new(tc.outputs["UV"], n_bmp.inputs["Vector"])
            nt.links.new(n_bmp.outputs["Color"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        if img_rough is not None:
            n_r = nt.nodes.new("ShaderNodeTexImage")
            n_r.image = img_rough
            nt.links.new(tc.outputs["UV"], n_r.inputs["Vector"])
            nt.links.new(n_r.outputs["Color"], bsdf.inputs["Roughness"])

        if emit_col is not None and emit_str > 0.0:
            bsdf.inputs["Emission Color"].default_value = (*emit_col, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emit_str

        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    def build_solid_mat(name, color, rough=0.5, metal=0.0, emit=None, emit_str=0.0):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if emit is not None and emit_str > 0.0:
            bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emit_str
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return mat

    mats["ukiran"] = build_tex_mat("Mat_Ukiran", imgs["ukiran_col"], imgs["ukiran_bump"], rough=0.58, bump_dist=0.04)
    mats["singok"] = build_tex_mat("Mat_Singok", imgs["singok_col"], imgs["singok_bump"], rough=0.45, metal=0.22, bump_dist=0.05)
    mats["ijuk"] = build_tex_mat("Mat_Ijuk", imgs["ijuk_col"], imgs["ijuk_bump"], rough=0.88, bump_dist=0.06)
    mats["stone"] = build_tex_mat("Mat_Stone", imgs["stone_col"], imgs["stone_bump"], imgs["stone_rough"], rough=0.65, bump_dist=0.03)
    mats["timber"] = build_solid_mat("Mat_TimberDark", (0.11, 0.065, 0.04), rough=0.68)
    mats["marawa_red"] = build_solid_mat("Mat_MarawaRed", (0.44, 0.065, 0.075), rough=0.48)
    mats["gold"] = build_solid_mat("Mat_GonjongGold", (0.76, 0.57, 0.19), rough=0.28, metal=0.82)
    mats["window_warm"] = build_solid_mat("Mat_WindowWarm", (0.18, 0.09, 0.04), rough=0.42, emit=(0.82, 0.36, 0.08), emit_str=0.36)
    mats["rangkiang_glow"] = build_solid_mat("Mat_RangkiangGlow", (0.28, 0.13, 0.04), rough=0.45, emit=(0.92, 0.44, 0.10), emit_str=0.58)
    mats["lantern_glow"] = build_solid_mat("Mat_LanternGlow", (1.0, 0.68, 0.28), rough=0.25, emit=(1.0, 0.58, 0.20), emit_str=1.6)
    mats["tabuah_skin"] = build_solid_mat("Mat_TabuahSkin", (0.72, 0.62, 0.48), rough=0.62)
    return mats


def assign_materials(obj, mat_list) -> None:
    for m in mat_list:
        obj.data.materials.append(m)


def build_istano(col, zone_istano, mat_list, idx):
    """Build Istano Utama split strictly into SPOT_LANTAI_1, SPOT_LANTAI_2, SPOT_LANTAI_3."""

    # ------------------------------------------------------------------
    # SPOT_LANTAI_1: Plinth, kolong stilts, L1 hall, grand portico & stairs
    # ------------------------------------------------------------------
    bm1 = bmesh.new()
    # Stone palace podium
    add_flared_box(bm1, 0.0, 0.0, 0.0, 34.4, 13.6, 34.0, 13.2, 0.45, idx["stone"], uv_scale=0.18)

    # 54 carved stilt columns (kolong) under Lantai 1
    xs_stilts = [-14.8, -11.8, -8.8, -5.8, -3.2, 3.2, 5.8, 8.8, 11.8, 14.8]
    zs_stilts = [-4.6, -1.6, 1.6, 4.6]
    for sx in xs_stilts:
        for sz in zs_stilts:
            add_flared_box(bm1, sx, 0.45, sz, 0.56, 0.56, 0.48, 0.48, 0.18, idx["stone"], uv_scale=0.4)
            add_cylinder(bm1, sx, 0.62, sz, 0.19, 0.17, 1.44, 10, idx["timber"], axis="Y", uv_scale=0.4)

    # Lower carved skirting apron & deck slab
    add_flared_box(bm1, 0.0, 1.92, 0.0, 32.0, 10.8, 32.3, 11.0, 0.34, idx["ukiran"], uv_scale=0.35)
    add_flared_box(bm1, 0.0, 2.24, 0.0, 32.3, 11.0, 32.5, 11.1, 0.16, idx["marawa_red"], uv_scale=0.35)

    # Lantai 1 main flared hall walls (left/right/back + front bays leaving portico center [-2.4, 2.4] open)
    # Back wall & main core behind front veranda
    add_flared_box(bm1, 0.0, 2.4, -1.2, 31.6, 7.6, 32.4, 8.2, 3.35, idx["ukiran"], uv_scale=0.22)
    # Left & right front wall wings flanking central open portico (|x| in [2.6, 15.6])
    for side in (-1.0, 1.0):
        add_flared_box(bm1, side * 9.2, 2.4, 3.8, 13.0, 2.4, 13.3, 2.6, 3.35, idx["ukiran"], uv_scale=0.24)
        # Carved pilasters & recessed latticed windows along front facade
        for bx in (4.5, 7.5, 10.5, 13.5):
            wx = side * bx
            add_flared_box(bm1, wx - side * 1.4, 2.4, 5.05, 0.28, 0.24, 0.28, 0.24, 3.35, idx["timber"])
            # Window frame + dim warm glowing interior lattice
            add_flared_box(bm1, wx, 3.35, 5.04, 1.38, 0.16, 1.38, 0.16, 1.55, idx["timber"])
            add_flared_box(bm1, wx, 3.45, 5.09, 1.05, 0.08, 1.05, 0.08, 1.32, idx["window_warm"])
            add_flared_box(bm1, wx, 4.08, 5.13, 1.12, 0.06, 1.12, 0.06, 0.07, idx["timber"])
            add_flared_box(bm1, wx, 3.45, 5.13, 0.07, 0.06, 0.07, 0.06, 1.32, idx["timber"])

    # Front grand portico deck & open archway (x in [-2.6, 2.6], z in [4.6, 7.9]) -> UNOBSTRUCTED for SPOT_LANTAI_1 POV
    add_flared_box(bm1, 0.0, 1.98, 6.2, 6.4, 3.5, 6.4, 3.5, 0.28, idx["stone"], uv_scale=0.3)
    # 4 carved portico columns (outside [-2.1, 2.1] so center corridor is completely clear)
    for sx in (-2.55, 2.55):
        for sz in (5.6, 7.65):
            add_cylinder(bm1, sx, 2.26, sz, 0.18, 0.16, 3.25, 10, idx["timber"], axis="Y")
            add_flared_box(bm1, sx, 5.15, sz, 0.5, 0.5, 0.65, 0.65, 0.35, idx["gold"])

    # Balustrades flanking portico terrace
    for side in (-1.0, 1.0):
        add_flared_box(bm1, side * 3.1, 2.26, 6.4, 0.18, 3.0, 0.18, 3.0, 0.72, idx["ukiran"], uv_scale=0.4)
        add_flared_box(bm1, side * 3.1, 2.98, 6.4, 0.24, 3.1, 0.24, 3.1, 0.1, idx["marawa_red"])

    # Grand ceremonial stone staircase (z = 7.95 to 11.45)
    num_steps = 11
    for i in range(num_steps):
        t0 = i / num_steps
        step_y = 0.08 + t0 * 1.92
        step_z = 11.35 - t0 * 3.4
        add_flared_box(bm1, 0.0, step_y, step_z, 5.0, 0.42, 5.0, 0.42, 0.20, idx["stone"], uv_scale=0.35)
    # Stepped stone cheek walls & ornamental stone pedestals at bottom of stairs
    for side in (-1.0, 1.0):
        for i in range(num_steps):
            t0 = i / num_steps
            add_flared_box(bm1, side * 2.68, 0.08, 11.35 - t0 * 3.4, 0.42, 0.42, 0.42, 0.42, 0.55 + t0 * 1.95, idx["stone"])
        # Ornate stair-foot stone urn/pedestal
        add_flared_box(bm1, side * 3.15, 0.08, 11.65, 0.78, 0.78, 0.62, 0.62, 0.72, idx["stone"])
        add_cylinder(bm1, side * 3.15, 0.80, 11.65, 0.22, 0.32, 0.35, 10, idx["gold"])

    # Portico Gonjong #7 (projecting forward +Z over stairs, peak <= 9.15m so Lantai 3 sees cleanly over it!)
    # High portico beam at y=5.45m keeps Lantai 1 POV (y=3.55m) completely unobstructed!
    add_flared_box(bm1, 0.0, 5.35, 6.3, 6.2, 3.8, 6.5, 4.1, 0.32, idx["ukiran"], uv_scale=0.4)
    add_gonjong_roof(
        bm1,
        cx=0.0,
        base_y=5.65,
        cz=6.55,
        half_span=2.85,
        half_depth=2.7,
        center_dip=1.25,
        horn_height=3.45,
        horn_flare=0.65,
        thickness=0.14,
        left_scale=1.0,
        right_scale=1.0,
        yaw_rad=math.pi * 0.5,  # pointing forward along +Z!
        mat_ijuk=idx["ijuk"],
        mat_singok=idx["singok"],
        mat_gold=idx["gold"],
        u_segs=22,
        v_segs=8,
    )

    obj_l1 = create_mesh_object("SPOT_LANTAI_1", bm1, col, parent=zone_istano)
    assign_materials(obj_l1, mat_list)

    # ------------------------------------------------------------------
    # SPOT_LANTAI_2: Upper gallery, open West & East Anjuang balconies,
    #                8 sweeping wing & lower-tier gonjong roofs
    # ------------------------------------------------------------------
    bm2 = bmesh.new()
    # Continuous carved frieze & floor overhang
    add_flared_box(bm2, 0.0, 5.70, 0.0, 32.8, 11.2, 33.4, 11.6, 0.28, idx["gold"], uv_scale=0.4)
    add_flared_box(bm2, 0.0, 5.98, -0.5, 32.6, 8.8, 33.6, 9.4, 3.55, idx["ukiran"], uv_scale=0.22)

    # Front central gallery facade (|x| <= 8.4) leaving west & east wings open as balconies
    add_flared_box(bm2, 0.0, 5.98, 4.1, 16.8, 1.8, 17.2, 2.0, 3.55, idx["ukiran"], uv_scale=0.25)
    for bx in (-6.6, -3.6, 0.0, 3.6, 6.6):
        add_flared_box(bm2, bx, 6.85, 5.06, 1.32, 0.16, 1.32, 0.16, 1.55, idx["timber"])
        add_flared_box(bm2, bx, 6.95, 5.11, 1.0, 0.08, 1.0, 0.08, 1.32, idx["window_warm"])
        add_flared_box(bm2, bx, 7.60, 5.15, 1.06, 0.06, 1.06, 0.06, 0.07, idx["timber"])
        add_flared_box(bm2, bx, 6.95, 5.15, 0.07, 0.06, 0.07, 0.06, 1.32, idx["timber"])

    # West Anjuang Peranginan (SPOT_LANTAI_2 POV at [-10.8, 7.42, 4.75]) & East Anjuang Balcony
    # Open floor deck y=5.85m, front rail y=5.98..6.72m (below camera eye level 7.42m!)
    for side in (-1.0, 1.0):
        # Outer pavilion wall behind balcony (z < 3.6)
        add_flared_box(bm2, side * 12.2, 5.98, 1.2, 7.8, 4.6, 8.2, 4.9, 3.55, idx["ukiran"], uv_scale=0.25)
        # Balcony floor slab extending to z=6.1m
        add_flared_box(bm2, side * 12.2, 5.75, 4.85, 7.8, 2.5, 7.9, 2.5, 0.22, idx["timber"])
        # Carved Marawa railing (front & outer edge)
        add_flared_box(bm2, side * 12.2, 5.97, 6.02, 7.6, 0.14, 7.6, 0.14, 0.68, idx["ukiran"], uv_scale=0.45)
        add_flared_box(bm2, side * 12.2, 6.65, 6.02, 7.75, 0.22, 7.75, 0.22, 0.10, idx["marawa_red"])
        add_flared_box(bm2, side * 16.02, 5.97, 4.85, 0.14, 2.45, 0.14, 2.45, 0.68, idx["ukiran"], uv_scale=0.45)
        add_flared_box(bm2, side * 16.02, 6.65, 4.85, 0.22, 2.55, 0.22, 2.55, 0.10, idx["marawa_red"])
        # Corner balcony columns (at x = +-8.35 and +-15.9, clear for SPOT_LANTAI_2 POV)
        add_cylinder(bm2, side * 8.35, 5.97, 5.95, 0.16, 0.14, 3.55, 10, idx["timber"], axis="Y")
        add_cylinder(bm2, side * 15.92, 5.97, 5.95, 0.16, 0.14, 3.55, 10, idx["timber"], axis="Y")

    # 8 sweeping wing & lower-tier gonjong roofs (forming Istano's stepped crown!)
    # Outer Far-West & Far-East tall sweeping roofs (Gonjong #1, #2 and #3, #4)
    for side in (-1.0, 1.0):
        # Outer sweeping wing roof (tallest outer horn curving steeply skyward)
        add_gonjong_roof(
            bm2,
            cx=side * 14.3,
            base_y=9.45,
            cz=0.2,
            half_span=4.35,
            half_depth=5.4,
            center_dip=1.7,
            horn_height=6.2 if side > 0 else 6.2,
            horn_flare=1.25,
            thickness=0.18,
            left_scale=1.08 if side < 0 else 0.78,
            right_scale=0.78 if side < 0 else 1.08,
            yaw_rad=0.0,
            mat_ijuk=idx["ijuk"],
            mat_singok=idx["singok"],
            mat_gold=idx["gold"],
            u_segs=24,
            v_segs=10,
        )
        # Inner mid-bay stepped roof connecting outer wing to Mahligai (Gonjong #5, #6)
        add_gonjong_roof(
            bm2,
            cx=side * 7.8,
            base_y=9.65,
            cz=0.0,
            half_span=4.1,
            half_depth=5.6,
            center_dip=2.0,
            horn_height=6.7,
            horn_flare=1.0,
            thickness=0.18,
            left_scale=0.92 if side < 0 else 0.72,
            right_scale=0.72 if side < 0 else 0.92,
            yaw_rad=0.0,
            mat_ijuk=idx["ijuk"],
            mat_singok=idx["singok"],
            mat_gold=idx["gold"],
            u_segs=22,
            v_segs=10,
        )
        # Forward-facing Anjuang gable roof over L2 balconies (Gonjong #8, #9)
        add_gonjong_roof(
            bm2,
            cx=side * 12.2,
            base_y=9.35,
            cz=4.2,
            half_span=2.85,
            half_depth=2.7,
            center_dip=1.15,
            horn_height=3.65,
            horn_flare=0.65,
            thickness=0.14,
            left_scale=1.0,
            right_scale=1.0,
            yaw_rad=math.pi * 0.5,
            mat_ijuk=idx["ijuk"],
            mat_singok=idx["singok"],
            mat_gold=idx["gold"],
            u_segs=20,
            v_segs=8,
        )

    obj_l2 = create_mesh_object("SPOT_LANTAI_2", bm2, col, parent=zone_istano)
    assign_materials(obj_l2, mat_list)

    # ------------------------------------------------------------------
    # SPOT_LANTAI_3: Mahligai Puncak (Lantai 3) + top twin Mahligai gonjong (#10, #11)
    # ------------------------------------------------------------------
    bm3 = bmesh.new()
    # Mahligai deck & carved fascia
    add_flared_box(bm3, 0.0, 9.65, 0.2, 11.4, 8.6, 11.8, 9.0, 0.30, idx["gold"], uv_scale=0.45)
    # Rear pavilion core (z in [-2.8, 2.7]), leaving front balcony open at z in [2.7, 4.7]
    add_flared_box(bm3, 0.0, 9.95, -0.2, 10.6, 5.4, 11.2, 5.8, 3.25, idx["ukiran"], uv_scale=0.25)

    for bx in (-3.2, 0.0, 3.2):
        add_flared_box(bm3, bx, 10.72, 2.72, 1.25, 0.16, 1.25, 0.16, 1.45, idx["timber"])
        add_flared_box(bm3, bx, 10.82, 2.77, 0.94, 0.08, 0.94, 0.08, 1.22, idx["window_warm"])

    # Open Mahligai viewing terrace at y=9.95m, front rail y=10.68m (clear for camera [0, 11.45, 4.05])
    add_flared_box(bm3, 0.0, 9.95, 4.55, 10.8, 0.14, 10.8, 0.14, 0.65, idx["ukiran"], uv_scale=0.45)
    add_flared_box(bm3, 0.0, 10.60, 4.55, 10.95, 0.22, 10.95, 0.22, 0.10, idx["marawa_red"])
    for sx in (-5.1, -2.55, 2.55, 5.1):
        add_cylinder(bm3, sx, 9.95, 4.48, 0.15, 0.13, 3.25, 10, idx["timber"], axis="Y")

    # Upper Mahligai sweeping roof (Gonjong #10 & #11 — highest central horns)
    add_gonjong_roof(
        bm3,
        cx=0.0,
        base_y=13.15,
        cz=-0.1,
        half_span=5.8,
        half_depth=4.8,
        center_dip=1.85,
        horn_height=5.95,
        horn_flare=1.15,
        thickness=0.18,
        left_scale=1.0,
        right_scale=1.0,
        yaw_rad=0.0,
        mat_ijuk=idx["ijuk"],
        mat_singok=idx["singok"],
        mat_gold=idx["gold"],
        u_segs=26,
        v_segs=10,
    )
    # Central forward Mahligai dormer gable facing +Z (iconic center peak in reference image!)
    add_gonjong_roof(
        bm3,
        cx=0.0,
        base_y=13.05,
        cz=2.65,
        half_span=2.3,
        half_depth=2.4,
        center_dip=1.05,
        horn_height=3.45,
        horn_flare=0.55,
        thickness=0.13,
        left_scale=1.0,
        right_scale=1.0,
        yaw_rad=math.pi * 0.5,
        mat_ijuk=idx["ijuk"],
        mat_singok=idx["singok"],
        mat_gold=idx["gold"],
        u_segs=18,
        v_segs=8,
    )

    obj_l3 = create_mesh_object("SPOT_LANTAI_3", bm3, col, parent=zone_istano)
    assign_materials(obj_l3, mat_list)

    return obj_l1, obj_l2, obj_l3


def build_rangkiang_unit(
    name: str,
    cx: float,
    cz: float,
    yaw_rad: float,
    six_pillars: bool,
    col,
    parent,
    mat_list,
    idx,
):
    """Build a detailed Minangkabau Rangkiang granary with glowing timber slats & curved gonjong."""
    bm = bmesh.new()
    cy, sy = math.cos(yaw_rad), math.sin(yaw_rad)

    def xform(lx: float, lz: float):
        return cx + lx * cy + lz * sy, cz - lx * sy + lz * cy

    # Stone plinth pad
    add_flared_box(bm, cx, 0.08, cz, 4.4, 3.8, 4.2, 3.6, 0.22, idx["stone"], uv_scale=0.35, yaw_rad=yaw_rad)

    # Stilts (4 or 6) with stone umpak bases & crossbeams
    pxs = [-1.45, 0.0, 1.45] if six_pillars else [-1.35, 1.35]
    pzs = [-1.1, 1.1]
    for px in pxs:
        for pz in pzs:
            wx, wz = xform(px, pz)
            add_flared_box(bm, wx, 0.30, wz, 0.44, 0.44, 0.38, 0.38, 0.16, idx["stone"], yaw_rad=yaw_rad)
            add_cylinder(bm, wx, 0.45, wz, 0.14, 0.125, 1.45, 10, idx["timber"], axis="Y")

    # Flared granary body with warm interior glowing slats + carved ukiran upper frieze
    add_flared_box(bm, cx, 1.88, cz, 3.0, 2.5, 3.65, 3.05, 1.48, idx["ukiran"], uv_scale=0.38, yaw_rad=yaw_rad)
    # Warm glowing slatted recessed panels on front/back/sides (rich amber lantern look from reference)
    for sign in (-1.0, 1.0):
        fx, fz = xform(0.0, sign * 1.40)
        add_flared_box(bm, fx, 2.02, fz, 2.3, 0.12, 2.65, 0.12, 1.05, idx["rangkiang_glow"], yaw_rad=yaw_rad)
        for sl in (-1.05, -0.70, -0.35, 0.0, 0.35, 0.70, 1.05):
            sx_w, sz_w = xform(sl, sign * 1.45)
            add_flared_box(bm, sx_w, 1.98, sz_w, 0.11, 0.09, 0.11, 0.09, 1.18, idx["timber"], yaw_rad=yaw_rad)
    for side in (-1.0, 1.0):
        sx_w, sz_w = xform(side * 1.65, 0.0)
        add_flared_box(bm, sx_w, 2.05, sz_w, 0.12, 1.85, 0.12, 2.15, 0.98, idx["rangkiang_glow"], yaw_rad=yaw_rad)
        for sz_sl in (-0.84, -0.42, 0.0, 0.42, 0.84):
            rx_sl, rz_sl = xform(side * 1.71, sz_sl)
            add_flared_box(bm, rx_sl, 2.00, rz_sl, 0.09, 0.11, 0.09, 0.11, 1.10, idx["timber"], yaw_rad=yaw_rad)

    add_flared_box(bm, cx, 3.36, cz, 3.68, 3.08, 3.78, 3.16, 0.18, idx["gold"], uv_scale=0.5, yaw_rad=yaw_rad)

    # Curved ijuk gonjong roof
    add_gonjong_roof(
        bm,
        cx=cx,
        base_y=3.52,
        cz=cz,
        half_span=2.15,
        half_depth=2.05,
        center_dip=0.92,
        horn_height=2.95,
        horn_flare=0.55,
        thickness=0.12,
        left_scale=1.0,
        right_scale=1.0,
        yaw_rad=yaw_rad,
        mat_ijuk=idx["ijuk"],
        mat_singok=idx["singok"],
        mat_gold=idx["gold"],
        u_segs=20,
        v_segs=8,
    )

    obj = create_mesh_object(name, bm, col, parent=parent)
    assign_materials(obj, mat_list)
    return obj


def build_tabuah_pavilion(cx: float, cz: float, yaw_rad: float, col, parent, mat_list, idx):
    """Build open 4-pillar Tabuah Larangan pavilion with hanging red-gold ceremonial drum."""
    bm = bmesh.new()
    cy, sy = math.cos(yaw_rad), math.sin(yaw_rad)

    def xform(lx: float, lz: float):
        return cx + lx * cy + lz * sy, cz - lx * sy + lz * cy

    add_flared_box(bm, cx, 0.08, cz, 4.6, 3.8, 4.4, 3.6, 0.24, idx["stone"], uv_scale=0.35, yaw_rad=yaw_rad)

    for px in (-1.55, 1.55):
        for pz in (-1.2, 1.2):
            wx, wz = xform(px, pz)
            add_flared_box(bm, wx, 0.32, wz, 0.42, 0.42, 0.36, 0.36, 0.16, idx["stone"], yaw_rad=yaw_rad)
            add_cylinder(bm, wx, 0.48, wz, 0.15, 0.135, 2.75, 10, idx["timber"], axis="Y")

    # Roof tie beams
    add_flared_box(bm, cx, 3.12, cz, 3.65, 2.85, 3.78, 2.98, 0.28, idx["ukiran"], uv_scale=0.45, yaw_rad=yaw_rad)
    add_flared_box(bm, cx, 3.38, cz, 3.78, 2.98, 3.84, 3.04, 0.12, idx["gold"], yaw_rad=yaw_rad)

    # Hanging ceremonial bedug drum (aligned horizontally along local X)
    # Build drum rotated by yaw_rad cleanly via local bmesh then transform
    drum_bm = bmesh.new()
    add_cylinder(drum_bm, 0.0, 1.85, 0.0, 0.64, 0.56, 2.25, 16, idx["marawa_red"], axis="X")
    # Gold hoops & leather drumheads
    for ox in (-0.82, 0.0, 0.82):
        add_cylinder(drum_bm, ox, 1.85, 0.0, 0.66, 0.66, 0.09, 16, idx["gold"], axis="X")
    for ox in (-1.15, 1.15):
        add_cylinder(drum_bm, ox, 1.85, 0.0, 0.55, 0.55, 0.06, 16, idx["tabuah_skin"], axis="X")
    for rx in (-0.65, 0.65):
        add_cylinder(drum_bm, rx, 2.40, 0.0, 0.04, 0.04, 0.78, 6, idx["gold"], axis="Y")

    rot_mat = Matrix.Translation(V(cx, 0.0, cz)) @ Matrix.Rotation(-yaw_rad, 4, "Z")
    bmesh.ops.transform(drum_bm, matrix=rot_mat, verts=drum_bm.verts)
    # Merge drum_bm into main bm
    temp_mesh = bpy.data.meshes.new("_tmp_drum")
    drum_bm.to_mesh(temp_mesh)
    drum_bm.free()
    bm.from_mesh(temp_mesh)
    bpy.data.meshes.remove(temp_mesh)

    add_gonjong_roof(
        bm,
        cx=cx,
        base_y=3.48,
        cz=cz,
        half_span=2.35,
        half_depth=2.05,
        center_dip=0.92,
        horn_height=2.85,
        horn_flare=0.52,
        thickness=0.12,
        left_scale=1.0,
        right_scale=1.0,
        yaw_rad=yaw_rad,
        mat_ijuk=idx["ijuk"],
        mat_singok=idx["singok"],
        mat_gold=idx["gold"],
        u_segs=20,
        v_segs=8,
    )

    obj = create_mesh_object("SPOT_TABUAH", bm, col, parent=parent)
    assign_materials(obj, mat_list)
    return obj


def build_courtyard_plaza(col, mat_list, idx):
    """Build weathered andesite stone plaza, perimeter stone walls, processional walkway & bollard bases."""
    bm = bmesh.new()
    # Main stone courtyard (z from -9 to 37, x from -22.5 to 22.5)
    add_flared_box(bm, 0.0, -0.06, 14.0, 45.0, 46.0, 45.0, 46.0, 0.14, idx["stone"], uv_scale=0.16)
    # Raised central processional walkway
    add_flared_box(bm, 0.0, 0.08, 24.5, 5.4, 28.0, 5.3, 28.0, 0.05, idx["stone"], uv_scale=0.22)
    # Outer approach causeway extending beyond front gate (z = 37..54)
    add_flared_box(bm, 0.0, -0.04, 45.5, 6.2, 17.5, 6.2, 17.5, 0.12, idx["stone"], uv_scale=0.20)

    # Low stone perimeter walls bordering courtyard like the reference photo!
    # Left & right side walls
    for side in (-1.0, 1.0):
        add_flared_box(bm, side * 22.1, 0.08, 14.0, 0.65, 45.8, 0.55, 45.8, 0.68, idx["stone"], uv_scale=0.3)
        # Front courtyard parapet walls leaving central gate x in [-3.4, 3.4] open
        add_flared_box(bm, side * 12.9, 0.08, 36.7, 18.8, 0.65, 18.8, 0.55, 0.68, idx["stone"], uv_scale=0.3)
        # Gate pillar stone posts
        add_flared_box(bm, side * 3.55, 0.08, 36.7, 0.95, 0.95, 0.85, 0.85, 1.25, idx["stone"], uv_scale=0.4)
        add_flared_box(bm, side * 3.55, 1.33, 36.7, 1.05, 1.05, 0.45, 0.45, 0.35, idx["gold"], uv_scale=0.5)

    # Back retaining stone curb behind palace
    add_flared_box(bm, 0.0, 0.08, -8.8, 44.8, 0.65, 44.8, 0.55, 0.68, idx["stone"], uv_scale=0.3)

    # Stone path bollard lantern pillars along central walkway & courtyard corners
    lantern_coords = [
        (-3.2, 13.5), (3.2, 13.5),
        (-3.2, 19.0), (3.2, 19.0),
        (-3.2, 24.5), (3.2, 24.5),
        (-3.2, 30.0), (3.2, 30.0),
        (-3.2, 35.5), (3.2, 35.5),
    ]
    for lx, lz in lantern_coords:
        add_flared_box(bm, lx, 0.10, lz, 0.36, 0.36, 0.28, 0.28, 0.72, idx["stone"], uv_scale=0.6)
        add_flared_box(bm, lx, 0.82, lz, 0.26, 0.26, 0.26, 0.26, 0.22, idx["lantern_glow"])
        add_flared_box(bm, lx, 1.04, lz, 0.42, 0.42, 0.06, 0.06, 0.20, idx["timber"])

    obj = create_mesh_object("COMPLEX_PLAZA", bm, col)
    assign_materials(obj, mat_list)
    return obj


def setup_cycles_lighting(col):
    """Configure blue-hour twilight sky + architectural 2700K uplighting for Cycles bake."""
    scene = bpy.context.scene
    world = bpy.data.worlds.new("TwilightWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.075, 0.125, 0.22, 1.0)
    bg.inputs["Strength"].default_value = 1.85
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    def add_light(name, ltype, loc, rot_deg, energy, color, size=1.5, spot_deg=95.0):
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == "AREA":
            ldata.size = size
        elif ltype == "SPOT":
            ldata.spot_size = math.radians(spot_deg)
            ldata.spot_blend = 0.65
            ldata.shadow_soft_size = size
        elif ltype == "POINT":
            ldata.shadow_soft_size = size
        elif ltype == "SUN":
            ldata.angle = math.radians(14.0)
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = loc
        lobj.rotation_euler = Euler([math.radians(a) for a in rot_deg], "XYZ")
        link_obj(lobj, col)
        return lobj

    # Blue-hour moonlight fill illuminating roofs, stone plaza & courtyard walls
    add_light("Twilight_Moon_Sun", "SUN", (0, 0, 40), (50, 22, -28), 1.45, (0.58, 0.74, 1.0))

    # Warm 2700K ground architectural uplights washing Istano facade, kolong stilts & stone edge
    uplight_xs = [-14.0, -10.5, -7.0, -3.6, 0.0, 3.6, 7.0, 10.5, 14.0]
    for i, ux in enumerate(uplight_xs):
        add_light(
            f"Uplight_Facade_{i}",
            "SPOT",
            V(ux, 0.45, 6.4),
            (130, 0, 0),
            920.0,
            (1.0, 0.56, 0.20),
            size=0.45,
            spot_deg=92.0,
        )
        add_light(
            f"Uplight_Kolong_{i}",
            "POINT",
            V(ux, 1.05, 3.8),
            (0, 0, 0),
            165.0,
            (1.0, 0.52, 0.16),
            size=0.45,
        )

    # Extra grand portico & Mahligai L2/L3 warm uplights
    add_light("Uplight_Portico_Center", "SPOT", V(0.0, 2.3, 8.0), (138, 0, 0), 980.0, (1.0, 0.58, 0.22), size=0.5, spot_deg=94.0)
    add_light("Uplight_Stairs_Wash", "POINT", V(0.0, 1.4, 9.6), (0, 0, 0), 220.0, (1.0, 0.55, 0.20), size=0.6)
    add_light("Uplight_Anjuang_West", "SPOT", V(-12.2, 6.1, 6.0), (140, 0, 0), 360.0, (1.0, 0.58, 0.22), size=0.45, spot_deg=92.0)
    add_light("Uplight_Anjuang_East", "SPOT", V(12.2, 6.1, 6.0), (140, 0, 0), 360.0, (1.0, 0.58, 0.22), size=0.45, spot_deg=92.0)
    add_light("Uplight_Mahligai_L3", "SPOT", V(0.0, 10.1, 4.4), (142, 0, 0), 420.0, (1.0, 0.60, 0.24), size=0.45, spot_deg=92.0)

    # Side wall uplights
    for side in (-1.0, 1.0):
        add_light(f"Uplight_Side_{int(side)}", "POINT", V(side * 17.5, 1.4, 0.5), (0, 0, 0), 280.0, (1.0, 0.56, 0.22), size=0.6)

    # Rangkiang & Tabuah warm golden interior + undercroft stone-wash lights
    rangkiang_lights = [
        ("Sitinjau", -12.6, 20.2),
        ("Sibayau", -5.6, 26.2),
        ("Sitangguang", 5.6, 26.2),
        ("Tabuah", 12.6, 20.2),
    ]
    for rname, rx, rz in rangkiang_lights:
        add_light(f"Glow_{rname}_In", "POINT", V(rx, 2.65, rz), (0, 0, 0), 240.0, (1.0, 0.55, 0.18), size=0.45)
        add_light(f"Glow_{rname}_Under", "POINT", V(rx, 1.05, rz), (0, 0, 0), 280.0, (1.0, 0.54, 0.17), size=0.55)

    # Soft walkway bollard pool lights
    for idx_b, bz in enumerate((13.5, 19.0, 24.5, 30.0, 35.5)):
        for side in (-1.0, 1.0):
            add_light(f"PathLamp_{idx_b}_{int(side)}", "POINT", V(side * 3.2, 1.05, bz), (0, 0, 0), 42.0, (1.0, 0.60, 0.24), size=0.25)


def bake_object_atlas(obj, res: int, bake_mat_name: str, samples: int = 32) -> None:
    """Create a fresh UV atlas, bake Cycles COMBINED lighting, and swap to clean glTF-ready baked PBR material."""
    scene = bpy.context.scene
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Create dedicated UVMap_Bake for non-overlapping lightmap atlas while source materials keep UVMap
    mesh = obj.data
    if "UVMap" not in mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_bake = mesh.uv_layers.new(name="UVMap_Bake")
    mesh.uv_layers.active = uv_bake
    uv_bake.active_render = True

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Source UV stays active for existing procedural PBR image sampling during bake
    uv_src = mesh.uv_layers["UVMap"]
    for mat in mesh.materials:
        if mat and mat.use_nodes:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_COORD":
                    # Inject UVMap explicitly if needed via UVMap node
                    pass

    # Add UVMap node to procedural materials so they read UVMap even while UVMap_Bake is active bake target
    for mat in mesh.materials:
        if mat and mat.use_nodes:
            nt = mat.node_tree
            uv_nodes = [n for n in nt.nodes if n.type == "UVMAP"]
            if not uv_nodes:
                tc_nodes = [n for n in nt.nodes if n.type == "TEX_COORD"]
                if tc_nodes:
                    uvm = nt.nodes.new("ShaderNodeUVMap")
                    uvm.uv_map = "UVMap"
                    for tc in tc_nodes:
                        for link in list(nt.links):
                            if link.from_node == tc and link.from_socket.name == "UV":
                                to_sock = link.to_socket
                                nt.links.remove(link)
                                nt.links.new(uvm.outputs["UV"], to_sock)

    bake_img = bpy.data.images.new(f"{bake_mat_name}_Img", width=res, height=res, alpha=False, float_buffer=False)
    bake_img.colorspace_settings.name = "sRGB"

    # Insert target Image Texture node into every material on this object & mark active
    temp_nodes = []
    for mat in mesh.materials:
        if mat and mat.use_nodes:
            nt = mat.node_tree
            img_node = nt.nodes.new("ShaderNodeTexImage")
            img_node.image = bake_img
            img_node.select = True
            nt.nodes.active = img_node
            temp_nodes.append((nt, img_node))

    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.bake.margin = 4
    scene.render.bake.use_clear = True
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_diffuse = True
    scene.render.bake.use_pass_glossy = False
    scene.render.bake.use_pass_emit = True

    t0 = time.time()
    bpy.ops.object.bake(type="COMBINED")
    bake_img.pack()
    dt = time.time() - t0
    print(f"[BAKE] {obj.name} ({res}x{res}, {samples} spp) finished in {dt:.1f}s")

    # Clean up temporary bake nodes
    for nt, node in temp_nodes:
        nt.nodes.remove(node)

    # Remove old source UVMap so glTF uses UVMap_Bake cleanly as TEXCOORD_0
    mesh.uv_layers.remove(mesh.uv_layers["UVMap"])
    mesh.uv_layers[0].name = "UVMap"

    # Replace object material slots with a single clean baked glTF material
    baked_mat = bpy.data.materials.new(bake_mat_name)
    baked_mat.use_nodes = True
    nt = baked_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.65
    bsdf.inputs["Metallic"].default_value = 0.04

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bake_img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.94
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    mesh.materials.clear()
    mesh.materials.append(baked_mat)


def main() -> None:
    t_start = time.time()
    reset_scene()

    col_arch = ensure_collection("Architecture")
    col_lights = ensure_collection("Lighting")

    print("[BUILD] Generating procedural Minangkabau PBR textures...")
    imgs = generate_textures()
    mats = make_pbr_materials(imgs)
    mat_names = list(mats.keys())
    mat_list = [mats[k] for k in mat_names]
    idx = {k: i for i, k in enumerate(mat_names)}

    zone_istano = make_empty("HIT_ZONE_ISTANO", col_arch)
    zone_rangkiang = make_empty("HIT_ZONE_RANGKIANG", col_arch)

    print("[BUILD] Constructing Istano Basa Pagaruyung (11 Gonjong, 3 Tiers)...")
    l1, l2, l3 = build_istano(col_arch, zone_istano, mat_list, idx)

    print("[BUILD] Constructing Laman Rangkiang, Tabuah Larangan & Stone Plaza...")
    r_sitinjau = build_rangkiang_unit(
        "SPOT_RANGKIANG_SITINJAU",
        -12.6,
        20.2,
        math.radians(8.0),
        False,
        col_arch,
        zone_rangkiang,
        mat_list,
        idx,
    )
    r_sibayau = build_rangkiang_unit(
        "SPOT_RANGKIANG_SIBAYAU",
        -5.6,
        26.2,
        math.radians(4.0),
        True,
        col_arch,
        zone_rangkiang,
        mat_list,
        idx,
    )
    r_sitangguang = build_rangkiang_unit(
        "SPOT_RANGKIANG_SITANGGUANG",
        5.6,
        26.2,
        math.radians(-4.0),
        False,
        col_arch,
        zone_rangkiang,
        mat_list,
        idx,
    )
    r_tabuah = build_tabuah_pavilion(
        12.6,
        20.2,
        math.radians(-8.0),
        col_arch,
        zone_rangkiang,
        mat_list,
        idx,
    )
    plaza = build_courtyard_plaza(col_arch, mat_list, idx)

    print("[BUILD] Setting up Cycles Blue-Hour Twilight & 2700K Uplighting...")
    setup_cycles_lighting(col_lights)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 1
    scene.cycles.transparent_max_bounces = 2
    scene.view_settings.view_transform = "Standard"

    # Count total triangles
    total_tris = 0
    for o in (l1, l2, l3, r_sitinjau, r_sibayau, r_sitangguang, r_tabuah, plaza):
        tris = sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
        total_tris += tris
        print(f"  - {o.name}: {tris} tris")
    print(f"[STATS] Total triangles: {total_tris}")

    # Save pre-bake editable source .blend first
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"[SAVE] Source .blend saved: {BLEND_OUT}")

    # Bake Cycles COMBINED lightmap atlases onto all 8 mesh groups
    bake_targets = [
        (l1, 1024, "Baked_Istano_L1", 28),
        (l2, 1024, "Baked_Istano_L2", 28),
        (l3, 768, "Baked_Istano_L3", 28),
        (r_sitinjau, 768, "Baked_Rangkiang_Sitinjau", 28),
        (r_sibayau, 768, "Baked_Rangkiang_Sibayau", 28),
        (r_sitangguang, 768, "Baked_Rangkiang_Sitangguang", 28),
        (r_tabuah, 768, "Baked_Tabuah", 28),
        (plaza, 1024, "Baked_Courtyard_Plaza", 24),
    ]
    for obj, res, mname, spp in bake_targets:
        bake_object_atlas(obj, res, mname, samples=spp)

    # Clean up unused source lights/textures before export
    os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (zone_istano, zone_rangkiang, l1, l2, l3, r_sitinjau, r_sibayau, r_sitangguang, r_tabuah, plaza):
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=86,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )

    size_mb = os.path.getsize(GLB_OUT) / (1024.0 * 1024.0)
    print(f"[EXPORT] GLB exported: {GLB_OUT} ({size_mb:.2f} MB) in {time.time() - t_start:.1f}s")


if __name__ == "__main__":
    main()
