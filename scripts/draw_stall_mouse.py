"""A mouse sneaks out from behind the toilet and gets pulled under the partition."""

from PIL import Image, ImageChops, ImageDraw

from draw_public_stall import LEFT, NEAR, PANEL_BOTTOM, SIZE, WALL_TOP, side_band

# Placed on the same floor tiles by .pov-stall-mouse and covered by the toilet.
CROP = (73, 184, 145, 220)
MOUSE_SCALE = 0.8
COAT, BELLY, EAR, NOSE, EYE = '#a39786', '#6c6b60', '#c6ac97', '#b08b79', '#423c36'
GINGER, STRIPE, CREAM = '#dbb27e', '#ac8059', '#f1d4a2'


def draw_mouse(art, x, y, step=0, sniff=0, tilt=0):
    """The feet stay on the tile while the nose lifts during a sniff."""
    def pixel(along, height):
        return x + round(along * MOUSE_SCALE), y - round((height + tilt * along) * MOUSE_SCALE)

    def shape(points, color):
        art.polygon([pixel(s, h) for s, h in points], fill=color)

    def line(points, color):
        art.line([pixel(s, h) for s, h in points], fill=color)

    line([(-5, 3), (-8, 3), (-10, 4 + step), (-12, 4 + step), (-14, 3)], NOSE)
    line([(-3, 3), (-5 + step, 1), (-5 + step, 0), (-4 + step, 0)], BELLY)
    line([(2, 3), (3 + step, 1), (4 + step, 0), (5 + step, 0)], BELLY)
    shape([(-7, 3), (-7, 5), (-5, 7), (-3, 8), (0, 8), (3, 6), (6, 4),
           (5, 2), (1, 1), (-4, 1)], BELLY)
    shape([(-7, 4), (-6, 6), (-3, 8), (0, 8), (3, 6), (6, 4),
           (4, 3), (-3, 2), (-5, 3)], COAT)
    shape([(1, 6), (3, 7), (5, 6 + sniff), (7 + sniff, 4 + sniff),
           (8 + sniff, 3 + sniff), (6, 2 + sniff), (3, 2), (1, 4)], COAT)
    shape([(0, 7), (1, 9), (3, 9), (4, 8), (3, 6), (1, 6)], EAR)
    art.point(pixel(2, 8), fill=NOSE)
    art.point(pixel(5, 5 + sniff), fill=EYE)
    art.point(pixel(8 + sniff, 3 + sniff), fill='#926f60')


def paw(tip_x, tip_y):
    """A broad mitten, with two short toe creases and a narrower striped wrist."""
    layer = Image.new('RGBA', SIZE)
    d = ImageDraw.Draw(layer)

    def shape(points, color):
        d.polygon([(tip_x + x, tip_y + y) for x, y in points], fill=color)

    shape([(0, -2), (1, -4), (4, -5), (6, -4), (8, -3), (9, -1), (14, 1),
           (27, 4), (27, 8), (19, 7), (10, 4), (6, 5), (3, 4), (2, 3),
           (0, 3), (-1, 2), (-1, 0), (0, -1)], STRIPE)
    shape([(0, -2), (1, -4), (4, -5), (6, -4), (8, -3), (9, -1), (14, 1),
           (27, 4), (27, 7), (19, 6), (10, 3), (6, 4), (3, 3), (2, 2),
           (0, 2), (-1, 1), (-1, 0), (0, -1)], GINGER)
    shape([(11, 0), (13, 1), (12, 3), (11, 3)], STRIPE)
    shape([(16, 1), (18, 2), (17, 4), (16, 4)], STRIPE)
    shape([(0, -2), (2, -4), (4, -4), (3, -2), (1, -1)], CREAM)
    d.line((tip_x, tip_y - 1, tip_x + 2, tip_y - 2), fill=STRIPE)
    d.line((tip_x, tip_y + 2, tip_x + 2, tip_y + 1), fill=STRIPE)
    return layer


def mouse_visit():
    frames, timing = [], []
    opening = Image.new('L', SIZE, 255)
    panel = side_band(LEFT, WALL_TOP, PANEL_BOTTOM, 1, NEAR)
    ImageDraw.Draw(opening).polygon([(SIZE[0] - 1 - x, y) for x, y in panel], fill=0)

    def frame(image, ms, target=()):
        # Match the lower edge of the foreground partition as the paw retracts.
        image.putalpha(ImageChops.multiply(image.getchannel('A'), opening))
        frames.append(image.crop(CROP))
        timing.append((ms, *target))

    def on_floor(x, y, ms, step=0, sniff=0, reach=None, catchable=True):
        layer = Image.new('RGBA', SIZE)
        art = ImageDraw.Draw(layer)
        art.polygon([(x - 6, y), (x, y - 1), (x + 7, y), (x + 5, y + 1),
                     (x - 4, y + 1)], fill=(54, 73, 61, 58))
        draw_mouse(art, x, y, step=step, sniff=sniff)
        if reach is not None:
            layer.alpha_composite(paw(*reach))
        target = (x + 1 - CROP[0], y - 4 - CROP[1]) if catchable else ()
        frame(layer, ms, target)

    def walk(start, end, ms_per_pixel):
        distance = end[0] - start[0]
        for offset in range(1, distance + 1):
            y = round(start[1] + (end[1] - start[1]) * offset / distance)
            on_floor(start[0] + offset, y, ms_per_pixel, step=(offset // 2) % 2)

    frame(Image.new('RGBA', SIZE), 110)
    sniff_spot = (99, 201)
    catch_spot = (110, 206)
    walk((84, 195), sniff_spot, 110)
    for lift, ms in [(0, 200), (1, 135), (0, 150), (1, 135), (0, 185)]:
        on_floor(*sniff_spot, ms, sniff=lift)
    walk(sniff_spot, catch_spot, 75)
    on_floor(*catch_spot, 125)

    # The neighbor grabs the mouse on the tiles, then pulls it back under the divider.
    for x, y, ms in [(125, 202, 36), (117, 201, 35), (111, 200, 32)]:
        on_floor(*catch_spot, ms, reach=(x, y), catchable=x > 111)
    for shift, lift, ms in [(0, 0, 105), (1, 1, 75), (3, 1, 58), (6, 2, 48),
                            (10, 3, 45), (15, 4, 44), (22, 5, 42)]:
        tip, y = catch_spot[0] - 3 + shift, catch_spot[1] - 6 - lift
        layer = paw(tip, y)
        art = ImageDraw.Draw(layer)
        draw_mouse(art, tip + 3, y + 6, step=1, tilt=.13)
        art.polygon([(tip, y), (tip + 2, y - 2), (tip + 5, y - 2), (tip + 6, y),
                     (tip + 5, y + 2), (tip + 1, y + 2)], fill=GINGER)
        art.line((tip + 1, y + 1, tip + 3, y), fill=CREAM)
        frame(layer, ms)
    frame(Image.new('RGBA', SIZE), 130)
    return frames, timing


def mouse_catch():
    """Three poses centered on the spot the player tapped, in the same floor palette."""
    width, height = CROP[2] - CROP[0], CROP[3] - CROP[1]
    frames = []
    for lift, stretch, ms in [(1, 0, 100), (3, 2, 320), (0, 1, 190)]:
        frame = Image.new('RGBA', (width, height))
        art = ImageDraw.Draw(frame)
        x, floor = width // 2, height // 2 + 4
        y = floor - lift
        art.polygon([(x-5, floor), (x, floor-1), (x+5, floor), (x+3, floor+1),
                     (x-4, floor+1)], fill=(54, 73, 61, 58))
        # The tail curls up and the little forepaws lift off the tiles.
        art.line([(x-3,y-2), (x-6,y-3), (x-8,y-5-stretch),
                  (x-10,y-5-stretch), (x-11,y-4-stretch)], fill=NOSE)
        art.polygon([(x-5,y-1), (x-5,y-5), (x-2,y-8-stretch), (x+2,y-8-stretch),
                     (x+4,y-5), (x+2,y-1), (x+1,y), (x-3,y)], fill=BELLY)
        art.polygon([(x-4,y-2), (x-4,y-5), (x-2,y-8-stretch), (x+1,y-9-stretch),
                     (x+4,y-8-stretch), (x+6,y-6-stretch), (x+3,y-5), (x+1,y-2)], fill=COAT)
        art.rectangle((x-2,y-11-stretch,x,y-8-stretch), fill=EAR)
        art.point((x-1,y-10-stretch), fill=NOSE)
        art.point((x+3,y-8-stretch), fill=EYE)
        art.point((x+6,y-7-stretch), fill=NOSE)
        art.line([(x+4,y-6-stretch), (x+5,y-6-stretch)], fill=EYE)
        art.line([(x+1,y-4), (x+3,y-4), (x+4,y-5)], fill=EAR)
        art.line([(x-2,y), (x-3,y+1), (x-4,y+1)], fill=EAR)
        frames.append((frame, ms))
    return frames
