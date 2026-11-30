"""A mouse on the bathroom partition and a tabby's paw from the stall next door."""
from math import atan2, cos, hypot, pi, sin

from PIL import Image, ImageChops, ImageDraw

from draw_public_stall import LEFT, NEAR, PANEL_BOTTOM, SIZE, WALL_TOP, draw_partition, project, side_band

# The home overlay occupies the rightmost 35% and upper 70% of the room plate.
CROP = (104, 0, 160, 224)
MOUSE_SCALE = 0.8
COAT, BELLY, EAR, NOSE, EYE = '#a39786', '#6c6b60', '#c6ac97', '#b08b79', '#423c36'
GINGER, STRIPE, CREAM = '#dbb27e', '#ac8059', '#f1d4a2'


def rim(scale):
    x, y = project(LEFT, WALL_TOP, scale)
    return SIZE[0] - 1 - x, y


def rim_columns():
    """First panel pixel against the ceiling on each row, including the two bracket caps."""
    back_x, back_y = rim(1)
    front_x, front_y = rim(NEAR)
    # Continue the same edge above the picture while the mouse enters the frame.
    columns = {y: round(back_x + (y - back_y) * (front_x - back_x) / (front_y - back_y))
               for y in range(front_y, 0)}
    panel = Image.new('1', SIZE)
    draw_partition(ImageDraw.Draw(panel), LEFT, 1, 1, 1, 1)
    for y in range(back_y + 1):
        right = panel.crop((0, y, SIZE[0], y + 1)).getbbox()[2]
        columns[y] = SIZE[0] - right  # The displayed room is mirrored.
    return columns


def draw_mouse(art, x, y, forward, up, step=0, sniff=0, rail=None):
    """One native-pixel drawing, with its long axis pointing where the mouse is going."""
    def pixel(along, height):
        px = x + round(MOUSE_SCALE * (along * forward[0] + height * up[0]))
        py = y + round(MOUSE_SCALE * (along * forward[1] + height * up[1]))
        if height == 0 and rail is not None:
            px = rail[py]  # Each planted toe touches its own step on the bright lip.
        return px, py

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
    frames, durations = [], []
    # The paw and its catch disappear behind the actual mirrored lower trim.
    opening = Image.new('L', SIZE, 255)
    panel = side_band(LEFT, WALL_TOP, PANEL_BOTTOM, 1, NEAR)
    ImageDraw.Draw(opening).polygon([(SIZE[0] - 1 - x, y) for x, y in panel], fill=0)

    def frame(image, ms):
        frames.append(image.crop(CROP))
        durations.append(ms)

    rail = rim_columns()
    back_x, back_y = rim(1)
    front_x, front_y = rim(NEAR)
    length = hypot(front_x - back_x, front_y - back_y)
    dx, dy = (front_x - back_x) / length, (front_y - back_y) / length
    toward_front, toward_back, above_rim = (dx, dy), (-dx, -dy), (dy, -dx)

    def on_rim(y, facing, step, sniff, ms):
        layer = Image.new('RGBA', SIZE)
        art = ImageDraw.Draw(layer)
        # A few shaded pixels just inside the lit strip join the feet to the surface.
        art.line([(rail[row] + 1, row) for row in range(y - 3, y + 4)], fill=(85, 105, 88, 58))
        draw_mouse(art, rail[y], y, facing, above_rim, step, sniff, rail)
        frame(layer, ms)

    def walk(start, end, ms_per_row):
        direction = 1 if end > start else -1
        facing = toward_back if direction > 0 else toward_front
        for i, y in enumerate(range(start + direction, end + direction, direction)):
            on_rim(y, facing, (i // 3) % 2, 0, ms_per_row)

    def smell(y, facing):
        for lift, ms in [(0, 180), (1, 115), (0, 125), (1, 140), (0, 180)]:
            on_rim(y, facing, 0, lift, ms)

    sniff_y = rim(1.71)[1]
    turn_y = back_y - 4  # Room for both feet before the far end of the diagonal.
    slip_y = rim(1.73)[1]
    walk(rim(2.14)[1], sniff_y, 46)
    smell(sniff_y, toward_back)
    walk(sniff_y, turn_y, 46)
    smell(turn_y, toward_back)
    walk(turn_y, slip_y, 38)
    on_rim(slip_y, toward_front, 0, 1, 160)
    on_rim(slip_y, toward_back, 0, 0, 120)

    tip_x, tip_y = 117, 212
    landing_x, floor_y = tip_x + 3, tip_y + 3
    start_angle = atan2(-dy, -dx)
    for i in range(1, 30):
        t = i / 30
        # Slip inwards, accelerate down, then turn the feet towards the tiles.
        x = round(rail[slip_y] + (landing_x - rail[slip_y]) * (1 - (1 - t) ** 2))
        y = round(slip_y + (floor_y - slip_y) * t * t)
        angle = start_angle + (pi - start_angle) * max(0, (t - .72) / .28)
        fx, fy = cos(angle), sin(angle)
        layer = Image.new('RGBA', SIZE)
        draw_mouse(ImageDraw.Draw(layer), x, y, (fx, fy), (-fy, fx), (i // 3) % 2)
        frame(layer, 32)

    def floor_frame(ms, grip=None, carrying=False, compression=1):
        layer = Image.new('RGBA', SIZE)
        if not carrying:
            art = ImageDraw.Draw(layer)
            art.polygon([(landing_x - 5, floor_y), (landing_x, floor_y - 1),
                         (landing_x + 7, floor_y), (landing_x + 4, floor_y + 1),
                         (landing_x - 4, floor_y + 1)], fill=(54, 73, 61, 55))
            draw_mouse(art, landing_x, floor_y, (-1, 0), (0, -compression))
        if grip is not None:
            tip, lift = grip
            reach = Image.new('RGBA', SIZE)
            art = ImageDraw.Draw(reach)
            art.polygon([(tip + 1, lift + 4), (tip + 5, lift + 3), (tip + 22, lift + 7),
                         (tip + 20, lift + 9), (tip + 7, lift + 7)], fill=(54, 73, 61, 52))
            reach.alpha_composite(paw(tip, lift))
            if carrying:
                draw_mouse(art, tip + 3, lift + 1, (-1, 0), (0, -.9))
                art.polygon([(tip, lift), (tip + 2, lift - 2), (tip + 5, lift - 2),
                             (tip + 6, lift), (tip + 4, lift + 1), (tip + 1, lift + 1)], fill=GINGER)
            reach.putalpha(ImageChops.multiply(reach.getchannel('A'), opening))
            layer.alpha_composite(reach)
        frame(layer, ms)

    # Let the landing register on its own. Only then does the paw cross the gap.
    floor_frame(92, compression=.65)
    floor_frame(88)
    floor_frame(32, grip=(130, 215))
    floor_frame(26, grip=(123, 213))
    floor_frame(70, grip=(tip_x, tip_y), carrying=True)
    for shift, drop, ms in [(-1, -1, 75), (0, 0, 95), (2, 1, 65), (5, 2, 50),
                            (10, 3, 45), (16, 4, 45), (23, 5, 50)]:
        floor_frame(ms, grip=(tip_x + shift, tip_y + drop), carrying=True)
    frame(Image.new('RGBA', SIZE), 100)
    return frames, durations
