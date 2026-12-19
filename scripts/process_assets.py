import glob
import json
import os
from collections import deque
from PIL import Image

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


def remove_magenta_bg(img: Image.Image, strict_flood: bool = False) -> Image.Image:
    """
    Removes solid #FF00FF magenta chroma background cleanly with edge defringing
    so zero pink halo remains on sunlit or dark backgrounds.
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_magenta_score(r: int, g: int, b: int) -> float:
        # Pure magenta has high R, high B, very low G
        rb_min = min(r, b)
        diff = rb_min - g
        balance = abs(r - b)
        if rb_min < 110 or diff < 30 or balance > 85:
            return 0.0
        # Normalized score 0..1
        score = (diff - 30) / 95.0
        if score > 1.0:
            score = 1.0
        return score

    if strict_flood:
        visited = [[False] * w for _ in range(h)]
        q = deque()
        # Seed from all edges
        for x in range(w):
            for y in (0, h - 1):
                r, g, b, a = px[x, y]
                if is_magenta_score(r, g, b) > 0.35:
                    visited[y][x] = True
                    q.append((x, y))
        for y in range(h):
            for x in (0, w - 1):
                if not visited[y][x]:
                    r, g, b, a = px[x, y]
                    if is_magenta_score(r, g, b) > 0.35:
                        visited[y][x] = True
                        q.append((x, y))
        while q:
            cx, cy = q.popleft()
            px[cx, cy] = (0, 0, 0, 0)
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                    r, g, b, a = px[nx, ny]
                    if is_magenta_score(r, g, b) > 0.25:
                        visited[ny][nx] = True
                        q.append((nx, ny))
        # Soft defringe pass on neighbors of transparent pixels
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    sc = is_magenta_score(r, g, b)
                    if sc > 0.08:
                        new_a = int(a * max(0.0, 1.0 - sc * 1.4))
                        # Suppress magenta spill
                        nr = min(r, g + 24)
                        nb = min(b, g + 24)
                        px[x, y] = (nr, g, nb, new_a)
    else:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                sc = is_magenta_score(r, g, b)
                if sc >= 0.72:
                    px[x, y] = (0, 0, 0, 0)
                elif sc > 0.06:
                    # Convert magenta AA rim into clean dark ink edge
                    new_a = int(a * max(0.0, 1.0 - sc * 1.25))
                    lum = int(g * 0.65)
                    px[x, y] = (lum, lum, lum, new_a)

    # Extra 1px outline cleanup: remove any lingering pinkish hue on pixels touching transparency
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
    """Converts pure-black VFX sprite sheet to smooth glowing RGBA alpha."""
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
                # Un-premultiply slightly to preserve bright glow
                scale = 255.0 / max(1, alpha)
                nr = min(255, int(r * min(1.4, scale)))
                ng = min(255, int(g * min(1.4, scale)))
                nb = min(255, int(b * min(1.4, scale)))
                px[x, y] = (nr, ng, nb, alpha)
    return rgba


def trim_and_normalize(
    img: Image.Image,
    max_w: int,
    max_h: int,
    pad: int = 6,
    bottom_align: bool = True,
) -> Image.Image:
    """Trims transparent borders, rescales crisply preserving aspect ratio, and normalizes baseline."""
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
    paste_x = pad
    paste_y = (out_h - pad - nh) if bottom_align else pad
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def crop_box(img: Image.Image, x0: float, y0: float, x1: float, y1: float) -> Image.Image:
    w, h = img.size
    return img.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1)))


def make_mirror_seamless(img: Image.Image, target_w: int = 1600) -> Image.Image:
    """Creates a 100% mathematically seamless horizontal loop via mirror-stitching."""
    half_w = target_w // 2
    h = img.height
    left = img.resize((half_w, h), Image.Resampling.LANCZOS)
    right = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    out = Image.new("RGBA", (target_w, h))
    out.paste(left, (0, 0))
    out.paste(right, (half_w, 0))
    return out


def make_seamless_horizontal(img: Image.Image, blend_ratio: float = 0.08) -> Image.Image:
    """Cross-blends left and right margins smoothly so horizontal parallax loops with zero seam."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    bw = max(8, int(w * blend_ratio))
    # Shift image by w//2, blend seam at center, then shift back? Even cleaner: blend left edge into right edge.
    src = rgba.load()
    out = rgba.copy()
    dst = out.load()
    for y in range(h):
        for i in range(bw):
            t = i / float(bw)  # 0 at extreme edge -> 1 inside
            lx = i
            rx = w - bw + i
            r1, g1, b1, a1 = src[lx, y]
            r2, g2, b2, a2 = src[rx, y]
            # Blend near right edge toward left edge so x=w-1 matches x=0
            nr = int(r2 * (1.0 - t) + r1 * t)
            ng = int(g2 * (1.0 - t) + g1 * t)
            nb = int(b2 * (1.0 - t) + b1 * t)
            na = int(a2 * (1.0 - t) + a1 * t)
            dst[rx, y] = (nr, ng, nb, na)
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

    # 1. Parallax Backgrounds (Mirror-seamless skies + global chroma-key for trusses/rails!)
    sky = Image.open(find_artifact("bg_canyon_sky")).convert("RGBA").resize((1024, 576), Image.Resampling.LANCZOS)
    sky = make_mirror_seamless(sky, 1600)
    save_sprite(sky, "bg_canyon_sky", manifest, pivot=(0.0, 0.0))

    mesas_raw = Image.open(find_artifact("bg_canyon_mesas")).resize((1024, 576), Image.Resampling.LANCZOS)
    mesas = remove_magenta_bg(mesas_raw, strict_flood=False)
    mesas = make_mirror_seamless(mesas, 1600)
    save_sprite(mesas, "bg_canyon_mesas", manifest, pivot=(0.0, 1.0))

    highway_raw = Image.open(find_artifact("bg_canyon_highway")).resize((1024, 576), Image.Resampling.LANCZOS)
    highway = remove_magenta_bg(highway_raw, strict_flood=False)
    # Trim top empty sky off highway so only guardrail/poles + road remain
    hbbox = highway.getbbox()
    if hbbox:
        highway = highway.crop((0, max(0, hbbox[1] - 4), highway.width, highway.height))
    highway = make_mirror_seamless(highway, 1600)
    save_sprite(highway, "bg_canyon_highway", manifest, pivot=(0.0, 1.0))

    # Extra 3 Biome Skies from triptych (mirror-seamless)
    biomes_img = Image.open(find_artifact("bg_biomes_skies")).convert("RGBA")
    biome_slices = [
        ("bg_coastal_sky", 0.01, 0.315),
        ("bg_volcanic_sky", 0.345, 0.655),
        ("bg_orbital_sky", 0.685, 0.99),
    ]
    for bname, y0, y1 in biome_slices:
        strip = crop_box(biomes_img, 0.0, y0, 1.0, y1).resize((1024, 420), Image.Resampling.LANCZOS)
        strip = make_mirror_seamless(strip, 1600)
        save_sprite(strip, bname, manifest, pivot=(0.0, 0.0))

    # 2. Convoy Modular War Cars (3 top + 2 bottom)
    cars_img = remove_magenta_bg(Image.open(find_artifact("convoy_cars_sheet")), strict_flood=False)
    car_regions = [
        ("car_gatling", 0.0, 0.05, 0.34, 0.52),
        ("car_missile", 0.34, 0.05, 0.67, 0.52),
        ("car_repair", 0.67, 0.05, 1.0, 0.52),
        ("car_shield", 0.12, 0.52, 0.50, 0.98),
        ("car_railgun", 0.48, 0.52, 0.92, 0.98),
    ]
    for cname, x0, y0, x1, y1 in car_regions:
        part = crop_box(cars_img, x0, y0, x1, y1)
        norm = trim_and_normalize(part, 320, 220, pad=6, bottom_align=True)
        save_sprite(norm, cname, manifest, pivot=(0.5, 1.0))

    # 3. Rotating Turrets & Repair Drone (5 across)
    turrets_img = remove_magenta_bg(Image.open(find_artifact("convoy_turrets_sheet")), strict_flood=False)
    turret_regions = [
        ("turret_autocannon", 0.0, 0.18, 0.22, 0.80, (0.38, 0.62)),
        ("turret_gatling", 0.22, 0.18, 0.42, 0.80, (0.38, 0.62)),
        ("turret_missile", 0.41, 0.18, 0.58, 0.80, (0.45, 0.68)),
        ("turret_railgun", 0.57, 0.18, 0.82, 0.80, (0.34, 0.60)),
        ("repair_drone", 0.81, 0.18, 1.0, 0.80, (0.50, 0.50)),
    ]
    for tname, x0, y0, x1, y1, piv in turret_regions:
        part = crop_box(turrets_img, x0, y0, x1, y1)
        norm = trim_and_normalize(part, 200, 150, pad=4, bottom_align=False)
        save_sprite(norm, tname, manifest, pivot=piv)

    # 4. Air Enemies & Supply Cargo Drone (2 side-by-side)
    air_img = remove_magenta_bg(Image.open(find_artifact("enemies_air_sheet")), strict_flood=False)
    for aname, x0, x1 in [("enemy_drone", 0.0, 0.50), ("supply_drone", 0.50, 1.0)]:
        part = crop_box(air_img, x0, 0.10, x1, 0.90)
        norm = trim_and_normalize(part, 260, 190, pad=6, bottom_align=False)
        save_sprite(norm, aname, manifest, pivot=(0.5, 0.5))

    # 5. Colossal Chase Bosses (3 stacked rows)
    boss_img = remove_magenta_bg(Image.open(find_artifact("bosses_sheet")), strict_flood=False)
    boss_rows = [
        ("boss_juggernaut", 0.0, 0.34),
        ("boss_leviathan", 0.33, 0.67),
        ("boss_drill", 0.66, 1.0),
    ]
    for bname, y0, y1 in boss_rows:
        part = crop_box(boss_img, 0.15, y0, 0.85, y1)
        norm = trim_and_normalize(part, 460, 300, pad=6, bottom_align=True)
        save_sprite(norm, bname, manifest, pivot=(0.5, 1.0))

    # 6. VFX Sprites (5 across on pure black -> alpha)
    vfx_img = black_to_alpha(Image.open(find_artifact("vfx_sheet")))
    vfx_cols = [
        ("vfx_muzzle", 0.0, 0.21, (0.15, 0.50)),
        ("vfx_explosion", 0.21, 0.41, (0.50, 0.50)),
        ("vfx_nitro", 0.41, 0.625, (0.88, 0.50)),
        ("vfx_shield", 0.625, 0.79, (0.50, 0.50)),
        ("vfx_emp", 0.785, 1.0, (0.50, 0.50)),
    ]
    for vname, x0, x1, piv in vfx_cols:
        part = crop_box(vfx_img, x0, 0.20, x1, 0.82)
        norm = trim_and_normalize(part, 220, 220, pad=6, bottom_align=False)
        save_sprite(norm, vname, manifest, pivot=piv)

    # 7. UI Tactical Icons (3x3 grid)
    icons_img = remove_magenta_bg(Image.open(find_artifact("ui_icons_sheet")), strict_flood=False)
    icon_names = [
        ["icon_scrap", "icon_core", "icon_blueprint"],
        ["icon_nitro", "icon_salvo", "icon_emp"],
        ["icon_repair", "icon_shield", "icon_trophy"],
    ]
    for r in range(3):
        for c in range(3):
            part = crop_box(icons_img, c / 3.0, r / 3.0, (c + 1) / 3.0, (r + 1) / 3.0)
            norm = trim_and_normalize(part, 128, 128, pad=6, bottom_align=False)
            # Center into square 128x128 icon canvas
            sq = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
            sq.paste(norm, ((128 - norm.width) // 2, (128 - norm.height) // 2), norm)
            save_sprite(sq, icon_names[r][c], manifest, pivot=(0.5, 0.5), folder=ICONS_DIR)

    # 8. Normalize Blender-rendered Flagship Rigs & Ground Enemies (bottom-aligned)
    blender_sprites = [
        ("rig_t1", 360, 230),
        ("rig_t2", 380, 240),
        ("rig_t3", 410, 250),
        ("enemy_buggy", 240, 170),
        ("enemy_rammer", 250, 175),
        ("enemy_artillery", 290, 200),
        ("enemy_mech", 250, 260),
    ]
    for sname, mw, mh in blender_sprites:
        p = os.path.join(SPRITES_DIR, f"{sname}.png")
        if os.path.exists(p):
            img = Image.open(p).convert("RGBA")
            norm = trim_and_normalize(img, mw, mh, pad=4, bottom_align=True)
            save_sprite(norm, sname, manifest, pivot=(0.5, 1.0))

    # 9. Game Splash Artwork & Android Adaptive Icon Pack
    splash = Image.open(find_artifact("game_splash_logo")).convert("RGB")
    splash = splash.resize((720, 1280), Image.Resampling.LANCZOS)
    splash.save(os.path.join(BRAND_DIR, "splash_game.jpg"), "JPEG", quality=92, optimize=True)
    print("PROCESSED: splash_game.jpg (720x1280)")

    app_icon = Image.open(find_artifact("app_icon_512")).convert("RGBA")
    app_icon.resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(BRAND_DIR, "app_icon_512.png"), "PNG", optimize=True)
    # Generate Android mipmap densities for Capacitor Android
    densities = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    for folder_name, px_size in densities.items():
        d_dir = os.path.join(ANDROID_ICON_STAGE, folder_name)
        os.makedirs(d_dir, exist_ok=True)
        resized = app_icon.resize((px_size, px_size), Image.Resampling.LANCZOS)
        resized.save(os.path.join(d_dir, "ic_launcher.png"), "PNG", optimize=True)
        resized.save(os.path.join(d_dir, "ic_launcher_round.png"), "PNG", optimize=True)
        # Adaptive foreground (108dp scale with safe inset padding)
        fg_size = int(px_size * 2.25)
        fg_canvas = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        inner = int(fg_size * 0.72)
        fg_inner = app_icon.resize((inner, inner), Image.Resampling.LANCZOS)
        fg_canvas.paste(fg_inner, ((fg_size - inner) // 2, (fg_size - inner) // 2), fg_inner)
        fg_canvas.save(os.path.join(d_dir, "ic_launcher_foreground.png"), "PNG", optimize=True)
    print("PROCESSED: Android icon mipmaps (mdpi..xxxhdpi + adaptive foreground)")

    # Write manifest.json
    manifest_path = os.path.join(SPRITES_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"WROTE MANIFEST: {manifest_path} ({len(manifest)} entries)")


if __name__ == "__main__":
    main()
