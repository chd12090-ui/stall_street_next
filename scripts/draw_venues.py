"""Paint the black-market alley and AI glasses."""

from pathlib import Path

from PIL import Image, ImageDraw

from draw_black_market import draw_black_market
from draw_pixel_scenes import box, slab, stroke


ART = Path(__file__).resolve().parents[1] / 'public/art'


def draw_glasses():
    image = Image.new('RGBA', (24, 24))
    d = ImageDraw.Draw(image)
    frame, edge, shadow = '#aa3d4c', '#eb8990', '#592c37'
    glass, glow, scan = '#448783', '#caf4d9', '#83bfac'
    # Stepped temples tuck in behind the two lenses.
    slab(d, [(2, 8), (2, 6), (4, 6), (4, 5), (7, 5), (7, 6), (6, 6), (6, 7), (5, 7), (5, 9)], frame)
    box(d, (4, 5, 7, 5), edge)
    slab(d, [(18, 8), (18, 7), (19, 7), (19, 6), (22, 6), (22, 7), (23, 7), (23, 11), (21, 11), (21, 13), (19, 13)], shadow)
    box(d, (20, 7, 22, 9), frame)
    box(d, (21, 7, 22, 7), '#e5be76')
    box(d, (11, 9, 12, 12), shadow)
    box(d, (11, 9, 12, 9), edge)
    for x in (1, 12):
        slab(d, [(x, 8), (x+9, 8), (x+9, 9), (x+10, 9), (x+10, 15),
                 (x+9, 15), (x+9, 17), (x+1, 17), (x+1, 16), (x, 16)], shadow)
        box(d, (x+1, 8, x+9, 8), edge)
        box(d, (x, 9, x, 14), frame)
        box(d, (x+1, 10, x+9, 14), glass)
        box(d, (x+2, 15, x+8, 15), glass)
        box(d, (x+1, 9, x+9, 9), frame)
    # One lens shows a scan and the other has a small focus reticle.
    stroke(d, [(3, 14), (5, 12), (7, 12), (8, 11)], scan)
    box(d, (8, 11, 9, 11), glow)
    stroke(d, [(15, 12), (15, 11), (16, 11)], glow)
    stroke(d, [(19, 13), (19, 14), (18, 14)], glow)
    box(d, (17, 12, 17, 13), glow)
    box(d, (21, 10, 22, 11), shadow)
    box(d, (21, 10, 21, 10), glow)
    return image


def draw_venues():
    for directory in ('pixel', 'shop'):
        (ART / directory).mkdir(parents=True, exist_ok=True)
    draw_black_market(ART / 'pixel')
    draw_glasses().save(ART / 'shop' / 'ai-glasses.webp', lossless=True, method=6)


if __name__ == '__main__':
    draw_venues()
