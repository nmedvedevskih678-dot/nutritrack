from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "public" / "icons"
SPLASH = ROOT / "public" / "splash"
RESOURCES = ROOT / "resources"
ICONS.mkdir(parents=True, exist_ok=True)
SPLASH.mkdir(parents=True, exist_ok=True)
RESOURCES.mkdir(parents=True, exist_ok=True)

BG = (11, 15, 13, 255)
GREEN = (110, 231, 168, 255)
DARK = (7, 19, 12, 255)


def draw_logo(size: int) -> Image.Image:
    scale = 4
    s = size * scale
    image = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    cx = cy = s // 2
    radius = int(s * 0.34)
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=GREEN)

    fork_w = int(s * 0.038)
    draw.rounded_rectangle(
        (cx - fork_w // 2, int(cy - s * 0.02), cx + fork_w // 2, int(cy + s * 0.22)),
        radius=fork_w // 2,
        fill=DARK,
    )
    draw.rounded_rectangle(
        (int(cx - s * 0.115), int(cy + s * 0.14), int(cx + s * 0.115), int(cy + s * 0.19)),
        radius=int(s * 0.022),
        fill=DARK,
    )
    for offset in (-0.082, 0.0, 0.082):
        x = int(cx + s * offset)
        draw.rounded_rectangle(
            (x - fork_w // 2, int(cy - s * 0.155), x + fork_w // 2, int(cy + s * 0.14)),
            radius=fork_w // 2,
            fill=DARK,
        )
    return image.resize((size, size), Image.Resampling.LANCZOS)


def draw_mark(size: int, rounded: bool) -> Image.Image:
    scale = 4
    s = size * scale
    image = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if rounded:
        draw.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.23), fill=BG)
    else:
        draw.rectangle((0, 0, s - 1, s - 1), fill=BG)

    logo = draw_logo(size)
    image.alpha_composite(logo.resize((s, s), Image.Resampling.LANCZOS))
    return image.resize((size, size), Image.Resampling.LANCZOS)


def draw_splash(width: int, height: int) -> Image.Image:
    image = Image.new("RGB", (width, height), BG)
    logo_size = int(min(width, height) * 0.3)
    logo = draw_logo(logo_size)
    x = (width - logo_size) // 2
    y = (height - logo_size) // 2
    image.paste(logo, (x, y), logo)
    return image


draw_mark(192, True).save(ICONS / "icon-192.png")
draw_mark(512, True).save(ICONS / "icon-512.png")
draw_mark(512, False).save(ICONS / "maskable-512.png")
draw_mark(180, True).save(ICONS / "apple-touch-icon.png")
draw_mark(167, True).save(ICONS / "apple-touch-icon-167.png")
draw_mark(152, True).save(ICONS / "apple-touch-icon-152.png")
draw_mark(120, True).save(ICONS / "apple-touch-icon-120.png")

draw_logo(1024).save(RESOURCES / "logo.png")
draw_logo(1024).save(RESOURCES / "logo-dark.png")

SPLASHES = {
    "apple-splash-750x1334.png": (750, 1334),
    "apple-splash-828x1792.png": (828, 1792),
    "apple-splash-1125x2436.png": (1125, 2436),
    "apple-splash-1170x2532.png": (1170, 2532),
    "apple-splash-1179x2556.png": (1179, 2556),
    "apple-splash-1206x2622.png": (1206, 2622),
    "apple-splash-1242x2208.png": (1242, 2208),
    "apple-splash-1242x2688.png": (1242, 2688),
    "apple-splash-1284x2778.png": (1284, 2778),
    "apple-splash-1290x2796.png": (1290, 2796),
    "apple-splash-1320x2868.png": (1320, 2868),
}

for name, (width, height) in SPLASHES.items():
    draw_splash(width, height).save(SPLASH / name, optimize=True)

print("Icons written to", ICONS)
print("Splash screens written to", SPLASH)
