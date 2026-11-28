"""Иконка LinkVault: тёмный скруглённый квадрат с акцентной «сеткой ссылок».

Запуск: python scripts/make_icons.py
Нужен Pillow (есть в рабочем окружении DSH).
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src-tauri" / "icons"
SIZE = 1024


def rounded(size: int, radius_ratio: float, fill) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * radius_ratio), fill=fill)
    return image


def make_icon(size: int = SIZE) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    # Фон с мягким вертикальным градиентом.
    background = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gradient = ImageDraw.Draw(background)
    for y in range(size):
        t = y / size
        color = (
            int(24 + 12 * t),
            int(26 + 14 * t),
            int(38 + 34 * t),
            255,
        )
        gradient.line([(0, y), (size, y)], fill=color)
    mask = rounded(size, 0.22, (255, 255, 255, 255)).split()[3]
    canvas.paste(background, (0, 0), mask)

    # Плитки-«ссылки» в сетке 2×2: три заливки и одна контурная, как индикатор избранного.
    accent = (99, 102, 241, 255)
    accent_soft = (129, 140, 248, 255)
    light = (232, 234, 240, 255)
    pad = int(size * 0.2)
    gap = int(size * 0.055)
    cell = (size - pad * 2 - gap) // 2
    radius = int(cell * 0.28)

    tiles = [
        (pad, pad, accent),
        (pad + cell + gap, pad, light),
        (pad, pad + cell + gap, light),
        (pad + cell + gap, pad + cell + gap, accent_soft),
    ]
    for x, y, color in tiles:
        draw.rounded_rectangle((x, y, x + cell, y + cell), radius=radius, fill=color)

    # Центральная «закладка»: маленький ромб в акцентном квадрате.
    cx, cy = pad + cell // 2, pad + cell // 2
    r = int(cell * 0.17)
    draw.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill=(10, 11, 15, 255))
    return canvas


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    icon = make_icon()
    targets = {
        "32x32.png": 32,
        "128x128.png": 128,
        "128x128@2x.png": 256,
        "256x256.png": 256,
        "512x512.png": 512,
        "icon.png": 512,
    }
    for name, size in targets.items():
        icon.resize((size, size), Image.LANCZOS).save(OUT / name, "PNG")

    # Windows .ico со всеми размерами.
    icon.save(OUT / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

    # macOS .icns: Pillow умеет писать напрямую.
    icon.resize((512, 512), Image.LANCZOS).save(OUT / "icon.icns", sizes=[(16, 16), (32, 32), (64, 64), (128, 128), (256, 256), (512, 512)])
    print("Иконки готовы:", OUT)


if __name__ == "__main__":
    main()
