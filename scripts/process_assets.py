import glob
import json
import os
from collections import deque
from PIL import Image, ImageEnhance, ImageFilter

ARTIFACT_DIR = r"C:\Users\FAJAR\.gemini\antigravity\brain\17c3f33a-f13e-4572-8802-be342061c14e"
SPRITES_DIR = r"d:\Convoy Idle\public\assets\sprites"
BRAND_DIR = r"d:\Convoy Idle\public\assets\brand"
ICONS_DIR = r"d:\Convoy Idle\public\assets\icons"
ANDROID_ICON_STAGE = r"d:\Convoy Idle\raw_assets\android_icons"

os.makedirs(SPRITES_DIR, exist_ok=True)
os.makedirs(BRAND_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)
os.makedirs(ANDROID_ICON_STAGE, exist_ok=True)


def find_artifact(prefix: str) -> str:
    matches = sorted(glob.glob(os.path.join(ARTIFACT_DIR, f"{prefix}_*.jpg")))
    if not matches:
        matches = sorted(glob.glob(os.path.join(ARTIFACT_DIR, f"{prefix}_*.png")))
    if not matches:
        raise FileNotFoundError(f"Could not find artifact matching {prefix}_*")
    return matches[-1]


def remove_magenta_bg(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_magenta_score(r: int, g: int, b: int) -> float:
        rb_min = min(r, b)
        diff = rb_min - g
        balance = abs(r - b)
        if rb_min < 110 or diff < 30 or balance > 85:
            return 0.0
        return min(1.0, (diff - 30) / 95.0)

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            sc = is_magenta_score(r, g, b)
            if sc >= 0.72:
                px[x, y] = (0, 0, 0, 0)
            elif sc > 0.06:
                new_a = int(a * max(0.0, 1.0 - sc * 1.25))
                lum = int(g * 0.65)
                px[x, y] = (lum, lum, lum, new_a)

    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if (
                px[x - 1, y][3] < 40
                or px[x + 1, y][3] < 40
                or px[x, y - 1][3] < 40
                or px[x, y + 1][3] < 40
            ):
                if r > g + 16 and b > g + 16:
                    ink = min(56, g)
                    px[x, y] = (ink, ink, ink, a)
    return rgba


def black_to_alpha(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            mx = max(r, g, b)
            if mx < 16:
                px[x, y] = (0, 0, 0, 0)
            else:
                alpha = min(255, int((mx - 12) * 1.15))
                scale = min(1.4, 255.0 / max(1, alpha))
                px[x, y] = (min(255, int(r * scale)), min(255, int(g * scale)), min(255, int(b * scale)), alpha)
    return rgba


def crisp_unify_sprite(img: Image.Image, contrast: float = 1.14, sat: float = 1.08, sharp_pct: int = 145) -> Image.Image:
    """
    Applies razor-sharp comic-ink clarity (UnsharpMask) and matched contrast/saturation
    preserving clean alpha so Blender & Nano Banana sprites blend 100% seamlessly!
    """
    rgba = img.convert("RGBA")
    r, g, b, a = rgba.split()
    rgb = Image.merge("RGB", (r, g, b))
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.1, percent=sharp_pct, threshold=3))
    nr, ng, nb = rgb.split()
    return Image.merge("RGBA", (nr, ng, nb, a))


def tint_sky(img: Image.Image, r_mult: float, g_mult: float, b_mult: float, sat: float = 1.0, contrast: float = 1.08) -> Image.Image:
    rgb = img.convert("RGB")
    r, g, b = rgb.split()
    r = r.point(lambda v: min(255, int(v * r_mult)))
    g = g.point(lambda v: min(255, int(v * g_mult)))
    b = b.point(lambda v: min(255, int(v * b_mult)))
    out = Image.merge("RGB", (r, g, b))
    out = ImageEnhance.Color(out).enhance(sat)
    out = ImageEnhance.Contrast(out).enhance(contrast)
    return out.convert("RGBA")


def trim_and_normalize(img: Image.Image, max_w: int, max_h: int, pad: int = 5, bottom_align: bool = True) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    scale = min((max_w - pad * 2) / cw, (max_h - pad * 2) / ch, 1.0)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    out_w = nw + pad * 2
    out_h = nh + pad * 2
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    canvas.paste(resized, (pad, (out_h - pad - nh) if bottom_align else pad), resized)
    return canvas


def crop_box(img: Image.Image, x0: float, y0: float, x1: float, y1: float) -> Image.Image:
    w, h = img.size
    return img.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1)))


def make_mirror_seamless(img: Image.Image, target_w: int = 1600) -> Image.Image:
    half_w = target_w // 2
    h = img.height
    left = img.resize((half_w, h), Image.Resampling.LANCZOS)
    right = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    out = Image.new("RGBA", (target_w, h))
    out.paste(left, (0, 0))
    out.paste(right, (half_w, 0))
    return out


def save_sprite(img: Image.Image, name: str, manifest: dict, pivot=(0.5, 1.0), folder=SPRITES_DIR):
    out_path = os.path.join(folder, f"{name}.png")
    img.save(out_path, "PNG", optimize=True)
    manifest[name] = {
        "file": f"{name}.png",
        "width": img.width,
        "height": img.height,
        "pivotX": pivot[0],
        "pivotY": pivot[1],
    }
    print(f"PROCESSED: {name}.png ({img.width}x{img.height})")


def main():
    manifest = {}

    # 1. Seamless Parallax Biomes (8 Biomes!)
    canyon_base = Image.open(find_artifact("bg_canyon_sky")).convert("RGBA").resize((1024, 576), Image.Resampling.LANCZOS)
    save_sprite(make_mirror_seamless(canyon_base, 1600), "bg_canyon_sky", manifest, pivot=(0.0, 0.0))

    # Dustbowl Salt Flats (warm bleached desert-gold sunlit sky)
    dustbowl = tint_sky(canyon_base, 1.08, 1.01, 0.86, sat=0.82, contrast=1.10)
    save_sprite(make_mirror_seamless(dustbowl, 1600), "bg_dustbowl_sky", manifest, pivot=(0.0, 0.0))

    mesas = remove_magenta_bg(Image.open(find_artifact("bg_canyon_mesas")).resize((1024, 576), Image.Resampling.LANCZOS))
    save_sprite(make_mirror_seamless(mesas, 1600), "bg_canyon_mesas", manifest, pivot=(0.0, 1.0))

    highway = remove_magenta_bg(Image.open(find_artifact("bg_canyon_highway")).resize((1024, 576), Image.Resampling.LANCZOS))
    hbbox = highway.getbbox()
    if hbbox:
        highway = highway.crop((0, max(0, hbbox[1] - 4), highway.width, highway.height))
    save_sprite(make_mirror_seamless(highway, 1600), "bg_canyon_highway", manifest, pivot=(0.0, 1.0))

    biomes_img = Image.open(find_artifact("bg_biomes_skies")).convert("RGBA")
    coastal_base = crop_box(biomes_img, 0.0, 0.01, 1.0, 0.315).resize((1024, 420), Image.Resampling.LANCZOS)
    volcanic_base = crop_box(biomes_img, 0.0, 0.345, 1.0, 0.655).resize((1024, 420), Image.Resampling.LANCZOS)
    orbital_base = crop_box(biomes_img, 0.0, 0.685, 1.0, 0.99).resize((1024, 420), Image.Resampling.LANCZOS)

    save_sprite(make_mirror_seamless(coastal_base, 1600), "bg_coastal_sky", manifest, pivot=(0.0, 0.0))
    save_sprite(make_mirror_seamless(volcanic_base, 1600), "bg_volcanic_sky", manifest, pivot=(0.0, 0.0))
    save_sprite(make_mirror_seamless(orbital_base, 1600), "bg_orbital_sky", manifest, pivot=(0.0, 0.0))

    # 3 Additional Rich Biome Skies (Frozen Tundra, Neon Industrial Dam, Stratosphere Ring)
    tundra = tint_sky(coastal_base, 0.86, 0.98, 1.16, sat=0.72, contrast=1.14)
    save_sprite(make_mirror_seamless(tundra, 1600), "bg_tundra_sky", manifest, pivot=(0.0, 0.0))

    neon_dam = tint_sky(volcanic_base, 0.72, 0.86, 1.32, sat=1.22, contrast=1.18)
    save_sprite(make_mirror_seamless(neon_dam, 1600), "bg_neon_sky", manifest, pivot=(0.0, 0.0))

    stratosphere = tint_sky(orbital_base, 1.12, 0.96, 1.20, sat=1.28, contrast=1.20)
    save_sprite(make_mirror_seamless(stratosphere, 1600), "bg_stratosphere_sky", manifest, pivot=(0.0, 0.0))

    # 2. Nano Banana Convoy Cars & Turrets (unified subtle sharpness!)
    cars_img = remove_magenta_bg(Image.open(find_artifact("convoy_cars_sheet")))
    for cname, x0, y0, x1, y1 in [
        ("car_gatling", 0.0, 0.05, 0.34, 0.52),
        ("car_missile", 0.34, 0.05, 0.67, 0.52),
        ("car_repair", 0.67, 0.05, 1.0, 0.52),
        ("car_shield", 0.12, 0.52, 0.50, 0.98),
        ("car_railgun", 0.48, 0.52, 0.92, 0.98),
    ]:
        part = trim_and_normalize(crop_box(cars_img, x0, y0, x1, y1), 320, 220, pad=5, bottom_align=True)
        save_sprite(crisp_unify_sprite(part, contrast=1.05, sat=1.04, sharp_pct=95), cname, manifest, pivot=(0.5, 1.0))

    turrets_img = remove_magenta_bg(Image.open(find_artifact("convoy_turrets_sheet")))
    for tname, x0, y0, x1, y1, piv in [
        ("turret_autocannon", 0.0, 0.18, 0.22, 0.80, (0.38, 0.62)),
        ("turret_gatling", 0.22, 0.18, 0.42, 0.80, (0.38, 0.62)),
        ("turret_missile", 0.41, 0.18, 0.58, 0.80, (0.45, 0.68)),
        ("turret_railgun", 0.57, 0.18, 0.82, 0.80, (0.34, 0.60)),
        ("repair_drone", 0.81, 0.18, 1.0, 0.80, (0.50, 0.50)),
    ]:
        part = trim_and_normalize(crop_box(turrets_img, x0, y0, x1, y1), 200, 150, pad=4, bottom_align=False)
        save_sprite(crisp_unify_sprite(part, contrast=1.05, sat=1.04, sharp_pct=95), tname, manifest, pivot=piv)

    # 3. Air Enemies & Bosses (Nano Banana)
    air_img = remove_magenta_bg(Image.open(find_artifact("enemies_air_sheet")))
    for aname, x0, x1 in [("enemy_drone", 0.0, 0.50), ("supply_drone", 0.50, 1.0)]:
        part = trim_and_normalize(crop_box(air_img, x0, 0.10, x1, 0.90), 260, 190, pad=5, bottom_align=False)
        save_sprite(crisp_unify_sprite(part, contrast=1.05, sat=1.04, sharp_pct=95), aname, manifest, pivot=(0.5, 0.5))

    boss_img = remove_magenta_bg(Image.open(find_artifact("bosses_sheet")))
    for bname, y0, y1 in [("boss_juggernaut", 0.0, 0.34), ("boss_leviathan", 0.33, 0.67), ("boss_drill", 0.66, 1.0)]:
        part = trim_and_normalize(crop_box(boss_img, 0.15, y0, 0.85, y1), 460, 300, pad=6, bottom_align=True)
        save_sprite(crisp_unify_sprite(part, contrast=1.05, sat=1.05, sharp_pct=95), bname, manifest, pivot=(0.5, 1.0))

    # 4. VFX & UI Icons
    vfx_img = black_to_alpha(Image.open(find_artifact("vfx_sheet")))
    for vname, x0, x1, piv in [
        ("vfx_muzzle", 0.0, 0.21, (0.15, 0.50)),
        ("vfx_explosion", 0.21, 0.41, (0.50, 0.50)),
        ("vfx_nitro", 0.41, 0.625, (0.88, 0.50)),
        ("vfx_shield", 0.625, 0.79, (0.50, 0.50)),
        ("vfx_emp", 0.785, 1.0, (0.50, 0.50)),
    ]:
        part = trim_and_normalize(crop_box(vfx_img, x0, 0.20, x1, 0.82), 220, 220, pad=6, bottom_align=False)
        save_sprite(part, vname, manifest, pivot=piv)

    icons_img = remove_magenta_bg(Image.open(find_artifact("ui_icons_sheet")))
    icon_names = [
        ["icon_scrap", "icon_core", "icon_blueprint"],
        ["icon_nitro", "icon_salvo", "icon_emp"],
        ["icon_repair", "icon_shield", "icon_trophy"],
    ]
    for r in range(3):
        for c in range(3):
            part = trim_and_normalize(crop_box(icons_img, c / 3.0, r / 3.0, (c + 1) / 3.0, (r + 1) / 3.0), 128, 128, pad=6, bottom_align=False)
            sq = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
            sq.paste(part, ((128 - part.width) // 2, (128 - part.height) // 2), part)
            save_sprite(crisp_unify_sprite(sq, contrast=1.06, sat=1.06, sharp_pct=90), icon_names[r][c], manifest, pivot=(0.5, 0.5), folder=ICONS_DIR)

    # 5. Unified Weathered & Sharpened Blender 4.5 Vehicles, New Cars, Enemies & Bosses (21 Sprites!)
    blender_sprites = [
        ("rig_t1", 360, 230, True),
        ("rig_t2", 380, 240, True),
        ("rig_t3", 410, 250, True),
        ("car_flamer", 320, 220, True),
        ("car_flak", 320, 220, True),
        ("car_mortar", 330, 225, True),
        ("car_tesla", 320, 240, True),
        ("car_cryo", 320, 220, True),
        ("car_orbital", 330, 240, True),
        ("enemy_buggy", 240, 170, True),
        ("enemy_rammer", 250, 175, True),
        ("enemy_artillery", 290, 200, True),
        ("enemy_mech", 250, 260, True),
        ("enemy_trike", 230, 165, True),
        ("enemy_apc", 290, 195, True),
        ("enemy_jammer", 250, 180, False),
        ("enemy_tank", 310, 200, True),
        ("enemy_gunship", 290, 190, False),
        ("boss_train", 460, 240, True),
        ("boss_behemoth", 460, 290, True),
        ("boss_omega", 480, 250, False),
    ]
    for sname, mw, mh, b_align in blender_sprites:
        p = os.path.join(SPRITES_DIR, f"{sname}.png")
        if os.path.exists(p):
            img = Image.open(p).convert("RGBA")
            norm = trim_and_normalize(img, mw, mh, pad=4, bottom_align=b_align)
            # Razor-sharp ink + matched contrast/saturation so Blender & Nano Banana match 1:1!
            unified = crisp_unify_sprite(norm, contrast=1.18, sat=1.12, sharp_pct=165)
            save_sprite(unified, sname, manifest, pivot=(0.5, 1.0 if b_align else 0.5))

    manifest_path = os.path.join(SPRITES_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"WROTE MANIFEST: {manifest_path} ({len(manifest)} entries)")


if __name__ == "__main__":
    main()
