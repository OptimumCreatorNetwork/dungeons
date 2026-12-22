"""Optimum Dungeon: recolours the interface (window frames, toolbar, status pane) into the Optimum look.

The original's grey-green stone becomes a navy-to-lavender stone; each pixel keeps its brightness, so all the
shading and detail stay. Colourful pixels (the red health bar, gold, icons) and the parchment scroll are left alone.

Run: python3 tools/art/ui.py   (needs Pillow and numpy)
Part of Optimum Dungeon, GPL-3.
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'original', 'pixel-dungeon', 'assets')
OUT = os.path.join(ROOT, 'art')

# brightness → colour, dark navy through violet slate to a pale lavender
STOPS = [(0.00, (0x07, 0x05, 0x1a)), (0.22, (0x17, 0x11, 0x36)), (0.42, (0x2e, 0x25, 0x5c)),
         (0.62, (0x55, 0x47, 0x8f)), (0.80, (0x92, 0x80, 0xcf)), (1.00, (0xee, 0xe6, 0xff))]

# areas to leave as they are, per file: (x0, y0, x1, y1)
KEEP = {
    'chrome.png': [(32, 32, 64, 64)],   # the parchment scroll
    'status_pane.png': [],
    'toolbar.png': [],
}


# red parts that become Optimum pink, per file
PINK = {'chrome.png': [(58, 0, 64, 6)], 'status_pane.png': [(112, 0, 128, 16)]}


def ramp(l):
    xs = np.array([s[0] for s in STOPS]); out = np.zeros(l.shape + (3,))
    for c in range(3):
        out[..., c] = np.interp(l, xs, [s[1][c] for s in STOPS])
    return out


def recolour(name):
    im = np.array(Image.open(os.path.join(SRC, name)).convert('RGBA')).astype(float)
    rgb = im[..., :3] / 255
    hi, lo = rgb.max(-1), rgb.min(-1)
    sat = np.where(hi > 0, (hi - lo) / np.maximum(hi, 1e-6), 0)
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    # stretch a little so the stone reads clearly against the dark dungeon
    l2 = np.clip((lum - 0.04) / 0.9, 0, 1) ** 0.95
    stone = (sat < 0.32) & (im[..., 3] > 0)
    for (x0, y0, x1, y1) in KEEP.get(name, []):
        stone[y0:y1, x0:x1] = False
    new = ramp(l2)
    im[..., :3] = np.where(stone[..., None], new, im[..., :3])
    # buttons: the original's red becomes Optimum pink, keeping the shading
    for (x0, y0, x1, y1) in PINK.get(name, []):
        sub = im[y0:y1, x0:x1]; l = (sub[..., :3] / 255) @ np.array([0.299, 0.587, 0.114])
        pink = np.stack([np.interp(l, [0, 0.3, 0.55, 1], c) for c in ([0x2a, 0xb0, 0xff, 0xff], [0x04, 0x10, 0x2d, 0xd0], [0x22, 0x5a, 0x95, 0xec])], -1)
        sub[..., :3] = np.where((sub[..., 3] > 0)[..., None], pink, sub[..., :3])
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name))
    return stone.sum()


if __name__ == '__main__':
    for n in ('chrome.png', 'toolbar.png', 'status_pane.png'):
        print(n, recolour(n), 'pixels recoloured')
