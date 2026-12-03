"""Paint the black-market alley and AI glasses."""

from pathlib import Path

from PIL import Image, ImageDraw

from draw_black_market import draw_black_market
from draw_pixel_scenes import box, stroke


ART = Path(__file__).resolve().parents[1] / 'public/art'


def draw_glasses():
    image = Image.new('RGBA', (24, 24))
    d = ImageDraw.Draw(image)
    frame, glass, shine = '#d3b477', '#406565', '#91c2ad'
    box(d, (4, 21, 20, 22), '#2b312f')
    box(d, (2, 9, 21, 11), frame)
    box(d, (3, 10, 10, 16), frame)
    box(d, (13, 10, 20, 16), frame)
    box(d, (4, 11, 9, 15), glass)
    box(d, (14, 11, 19, 15), glass)
    stroke(d, [(5, 14), (7, 12), (8, 12)], shine)
    stroke(d, [(14, 14), (16, 12), (17, 13), (19, 11)], shine)
    box(d, (19, 6, 20, 7), '#d3c6a5')
    return image


def draw_venues():
    for directory in ('pixel', 'shop'):
        (ART / directory).mkdir(parents=True, exist_ok=True)
    draw_black_market(ART / 'pixel')
    draw_glasses().save(ART / 'shop' / 'ai-glasses.webp', lossless=True, method=6)


if __name__ == '__main__':
    draw_venues()
