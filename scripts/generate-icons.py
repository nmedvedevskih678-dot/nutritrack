from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "public" / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

BG = (11, 15, 13, 255)
GREEN = (110, 231, 168, 255)
DARK = (7, 19, 12, 255)


def draw_mark(size: int, rounded: bool) -> Image.Image:
    scale = 4
    s = size * scale
    image = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if rounded:
        draw.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.23), fill=BG)
    else:
        draw.rectangle((0, 0, s - 1, s - 1), fill=BG)

    cx = cy = s // 2
    radius = int(s * 0.31)
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=GREEN)

    # Stylized fork
    fork_w = int(s * 0.035)
    draw.rounded_rectangle(
        (cx - fork_w // 2, int(cy - s * 0.02), cx + fork_w // 2, int(cy + s * 0.21)),
        radius=fork_w // 2,
        fill=DARK,
    )
    draw.rounded_rectangle(
        (int(cx - s * 0.105), int(cy + s * 0.13), int(cx + s * 0.105), int(cy + s * 0.18)),
        radius=int(s * 0.02),
        fill=DARK,
    )
    for offset in (-0.075, 0.0, 0.075):
        x = int(cx + s * offset)
        draw.rounded_rectangle(
            (x - fork_w // 2, int(cy - s * 0.145), x + fork_w // 2, int(cy + s * 0.135)),
            radius=fork_w // 2,
            fill=DARK,
        )
    return image.resize((size, size), Image.Resampling.LANCZOS)


draw_mark(192, True).save(ICONS / "icon-192.png")
draw_mark(512, True).save(ICONS / "icon-512.png")
draw_mark(512, False).save(ICONS / "maskable-512.png")
draw_mark(180, True).save(ICONS / "apple-touch-icon.png")

print("Icons written to", ICONS)
