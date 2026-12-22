"""Optimum Dungeon: draws the title logo into art/banners.png (the original sheet with a new top banner).

Pixel-art style to match the original: chunky letters, a dark outline, a bevel and a soft shadow.
"Optimum" uses the Optimum colours (pink, violet, blue); "Dungeon" is cool stone with a violet tint.
Letters come from the Anton font (SIL Open Font License), drawn large and reduced to pixels.

Run: python3 tools/art/logo.py   (needs Pillow and numpy)
Part of Optimum Dungeon, GPL-3.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'original', 'pixel-dungeon', 'assets', 'banners.png')
OUT = os.path.join(ROOT, 'art', 'banners.png')
FONT = os.environ.get('OD_LOGO_FONT', '/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf')

W, H = 128, 70          # the title banner's area in the sheet
PINK, VIOLET, BLUE = (0xff, 0x2d, 0x95), (0xb0, 0x2c, 0xf0), (0x3a, 0x7b, 0xff)
OUTLINE = (0x12, 0x0a, 0x26)


def mask(text, height, max_w, spacing=1):
    """1-bit letters exactly `height` pixels tall (cap height), drawn at 8x and reduced"""
    S = 8
    font = ImageFont.truetype(FONT, height * S * 1.32)
    letters = []
    for ch in text:
        if ch == ' ':
            letters.append(np.zeros((height * S, int(height * S * 0.28)), np.uint8)); continue
        box = font.getbbox(ch)
        im = Image.new('L', (box[2] - box[0] + 4 * S, height * S * 2), 0)
        ImageDraw.Draw(im).text((2 * S - box[0], -box[1]), ch, font=font, fill=255)
        a = np.array(im)
        ys, xs = np.where(a > 0)
        if not len(ys):
            continue
        a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        letters.append(a)
    # scale every letter by the same factor so the tallest is `height` pixels
    tallest = max(a.shape[0] for a in letters if a.any())
    f = height / tallest
    out = []
    for a in letters:
        w = max(1, round(a.shape[1] * f)); h = max(1, round(a.shape[0] * f))
        small = np.array(Image.fromarray(a).resize((w, h), Image.BOX)) > 110 if a.any() else np.zeros((1, w), bool)
        out.append(small)
    total = sum(a.shape[1] for a in out) + spacing * (len(out) - 1)
    if total > max_w:   # squeeze sideways to fit
        k = (max_w - spacing * (len(out) - 1)) / sum(a.shape[1] for a in out)
        out = [np.array(Image.fromarray((a * 255).astype(np.uint8)).resize((max(1, round(a.shape[1] * k)), a.shape[0]), Image.BOX)) > 110 for a in out]
        total = sum(a.shape[1] for a in out) + spacing * (len(out) - 1)
    m = np.zeros((height, total), bool)
    x = 0
    for a in out:
        m[height - a.shape[0]:, x:x + a.shape[1]] |= a
        x += a.shape[1] + spacing
    return m


def shift(m, dx, dy):
    o = np.zeros_like(m)
    h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    return o


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def paint(m, colour_at, rng):
    """colours a letter mask: fill from colour_at(x, y), bevel light on top/left edges, dark on bottom/right, fine grain"""
    h, w = m.shape
    img = np.zeros((h, w, 4), float)
    top = m & ~shift(m, 0, 1)
    left = m & ~shift(m, 1, 0)
    bottom = m & ~shift(m, 0, -1)
    right = m & ~shift(m, -1, 0)
    for y in range(h):
        for x in range(w):
            if not m[y, x]:
                continue
            c = np.array(colour_at(x / max(1, w - 1), y / max(1, h - 1)), float)
            if top[y, x] or left[y, x]:
                c = c + (255 - c) * 0.45
            elif bottom[y, x] or right[y, x]:
                c = c * 0.62
            c = c * (0.93 + 0.1 * rng.random())
            img[y, x, :3] = np.clip(c, 0, 255)
            img[y, x, 3] = 255
    return img


def place(canvas, img, m, x0, y0, H=None, W=None):
    """outline + shadow + letters onto the banner"""
    h, w = m.shape
    H = H or canvas.shape[0]; W = W or canvas.shape[1]
    big = np.zeros((H, W), bool)
    big[y0:y0 + h, x0:x0 + w] = m
    outline = np.zeros_like(big)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            outline |= shift(big, dx, dy)
    shadow = shift(outline, 1, 2) & ~outline
    canvas[shadow] = np.maximum(canvas[shadow], [0, 0, 0, 0]) * 0 + [10, 4, 26, 150]
    canvas[outline & ~big] = [*OUTLINE, 255]
    sub = canvas[y0:y0 + h, x0:x0 + w]
    sub[m] = img[m]


def main():
    rng = np.random.default_rng(7)
    canvas = np.zeros((H, W, 4), float)

    top = mask('OPTIMUM', 24, 118, spacing=2)
    def brand(t, v):   # pink → violet → blue across, a little lighter at the top
        c = lerp(PINK, VIOLET, t * 2) if t < 0.5 else lerp(VIOLET, BLUE, (t - 0.5) * 2)
        return lerp(c, (255, 255, 255), 0.18 * (1 - v))
    img_top = paint(top, brand, rng)

    bottom = mask('DUNGEON', 26, 122, spacing=2)
    def stone(t, v):   # cool stone, a hint of violet
        return lerp((0xb9, 0xbd, 0xd8), (0x56, 0x55, 0x7a), v)
    img_bottom = paint(bottom, stone, rng)

    # bottom word first, top word over it (they touch, like the original)
    place(canvas, img_bottom, bottom, (W - bottom.shape[1]) // 2, 38)
    place(canvas, img_top, top, (W - top.shape[1]) // 2, 8)

    sheet = np.array(Image.open(SRC).convert('RGBA')).astype(float)
    sheet[:H, :W] = canvas

    # the pulsing shimmer drawn over the logo (rows 161-218 of the sheet, added on top with additive blending):
    # light along the top and left edges of the letters
    SH = 57
    glow = np.zeros((SH, W, 4), float)
    for m, x0, y0, strength in ((top, (W - top.shape[1]) // 2, 8, 1.0), (bottom, (W - bottom.shape[1]) // 2, 38, 0.55)):
        big = np.zeros((H, W), bool); big[y0:y0 + m.shape[0], x0:x0 + m.shape[1]] = m
        edge = big & (~shift(big, 0, 1) | ~shift(big, 1, 0))
        near = big & ~edge & (~shift(big, 0, 2))
        for mask_, a in ((edge, 230 * strength), (near, 90 * strength)):
            sel = mask_[:SH]
            glow[sel] = [255, 214, 240, a]
    sheet[161:161 + SH, :W] = glow

    # the other text banners, same style: (text, letter height, area top, area height, colours)
    def ember(t, v):   # game over: stone running into a deep pink-red
        return lerp((0xd8, 0xb8, 0xd0), (0x8a, 0x14, 0x4a), min(1, v * 1.3))
    for text, hgt, top_y, area_h, fn in (('SELECT YOUR HERO', 15, 140, 21, stone), ('GAME OVER', 24, 105, 35, ember)):
        m = mask(text, hgt, 124, spacing=1)
        # word gaps: the font's space is narrow at this size, so the mask already includes it
        area = np.zeros((area_h, W, 4), float)
        img = paint(m, fn, rng)
        place(area, img, m, (W - m.shape[1]) // 2, (area_h - hgt) // 2)
        sheet[top_y:top_y + area_h, :W] = area
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(sheet.astype(np.uint8), 'RGBA').save(OUT)
    Image.fromarray(sheet[:161].astype(np.uint8), 'RGBA').resize((W * 4, 161 * 4), Image.NEAREST).save('/tmp/logo4x.png')
    print('wrote', os.path.relpath(OUT, ROOT))


if __name__ == '__main__':
    main()
