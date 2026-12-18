"""Pixel layers for the small studio in daylight."""

from PIL import Image, ImageDraw

ROOM_SIZE = (160, 416)
FRONT_SIZE = (160, 320)
WALL = '#e5dbc8'
FLOOR_NEAR = -245
ROOM_LEFT, ROOM_RIGHT = -170, 220
BACK_WALL = 184
SUN_X, SUN_DEPTH = .42, -.94
TABLE_LEFT, TABLE_RIGHT = 1, 119
TABLE_NEAR, TABLE_BACK, TABLE_TOP = 15, 91, 28
TABLE_UNDERSIDE = TABLE_TOP - 5
LEG_SIZE = 6
LEG_X = (TABLE_LEFT + 5, TABLE_RIGHT - 5 - LEG_SIZE)
LEG_DEPTH = (TABLE_NEAR + 5, TABLE_BACK - 5 - LEG_SIZE)


def project(x, depth, height=0):
    scale = 390 / (390 + .425 * x + .905 * depth)
    return round(83 + (-31 + .905 * x - .425 * depth) * scale), round(33 + (210 - height) * scale)


def face(draw, points, color):
    draw.polygon([project(*point) for point in points], fill=color)


def surface(draw, left, near, right, far, height, color):
    face(draw, ((left, near, height), (right, near, height),
                (right, far, height), (left, far, height)), color)


def box(draw, left, near, right, far, bottom, top, colors):
    side, front, lid = colors
    face(draw, ((left, far, bottom), (left, near, bottom),
                (left, near, top), (left, far, top)), side)
    face(draw, ((left, near, bottom), (right, near, bottom),
                (right, near, top), (left, near, top)), front)
    surface(draw, left, near, right, far, top, lid)


def wall_panel(draw, left, right, bottom, top, color, depth=BACK_WALL):
    face(draw, ((left, depth, bottom), (right, depth, bottom),
                (right, depth, top), (left, depth, top)), color)


def draw_window(draw, furnished=True):
    glass_depth = BACK_WALL + 8
    # The sash sits back in the opening. Both reveals terminate on the sill.
    wall_panel(draw, 30, 140, 73, 176, '#abb3a6')
    face(draw, ((33, BACK_WALL, 76), (36, glass_depth, 80),
                (36, glass_depth, 170), (33, BACK_WALL, 173)), '#afb7a9')
    face(draw, ((134, glass_depth, 80), (137, BACK_WALL, 76),
                (137, BACK_WALL, 173), (134, glass_depth, 170)), '#c3c6b5')
    wall_panel(draw, 36, 134, 80, 170, '#b6d4dc', glass_depth)
    wall_panel(draw, 36, 134, 80, 131, '#d4e2da', glass_depth)
    face(draw, ((37, glass_depth, 142), (51, glass_depth, 145), (55, glass_depth, 151),
                (65, glass_depth, 151), (71, glass_depth, 146), (80, glass_depth, 144),
                (78, glass_depth, 141), (52, glass_depth, 140)), '#e9ece0')
    buildings = ((36, 50, 107, '#96afa9'), (52, 70, 103, '#b3beb0'),
                 (72, 92, 125, '#a1b6b6'), (96, 117, 109, '#a9bbb5'),
                 (119, 134, 116, '#9bb4b5'))
    for left, right, top, color in buildings:
        wall_panel(draw, left, right, 80, top, color, glass_depth)
        wall_panel(draw, left, left + 2, 80, top, '#bfcfc5', glass_depth)
        for x in range(left + 5, right - 1, 7):
            for h in range(top - 8, 83, -9):
                wall_panel(draw, x, x + 2, h, h + 2, '#d4dcd1', glass_depth)
    box(draw, 82, glass_depth - 3, 86, glass_depth, 80, 170,
        ('#a3afa4', '#c2cabe', '#d3d6c6'))
    wall_panel(draw, 83, 85, 107, 117, '#a2aba1', glass_depth - 3)
    wall_panel(draw, 36, 134, 76, 80, '#aab8aa', glass_depth)
    box(draw, 28, 170, 143, glass_depth, 71, 76, ('#a4a99a', '#b7b09a', '#e4decc'))
    if not furnished:
        return
    for x, width in ((38, 8), (62, 7), (111, 10)):
        surface(draw, x, 177, x + width, 180, 76, '#bcb19a')

    # A pale curtain picks up both warm indoor light and the cool window reflection.
    for left, right, hem, color in ((101, 113, 52, '#a4b5a3'), (113, 127, 46, '#b9c7b2'),
                                    (127, 141, 45, '#9fad99'), (141, 156, 48, '#b2c0aa')):
        face(draw, ((left, 176, 180), (right, 176, 180), (right + 3, 168, hem),
                    (left - 4, 166, hem + 4)), color)
    face(draw, ((111, 172, 90), (121, 172, 81), (129, 172, 86),
                (132, 168, 53), (120, 168, 48), (113, 168, 50)), '#a6b49c')
    for x, height in ((113, 53), (122, 48), (137, 49), (154, 51)):
        draw.line((project(x, 168, height + 5), project(x - 1, 167, height - 3)), fill='#95a28e')
    box(draw, 25, 173, 161, 177, 178, 182, ('#9ba898', '#a1ab9a', '#c4c5b1'))


def draw_wall_wear(draw):
    for left, right, bottom, top, color in (
        (5, 26, 49, 53, '#c8b79f'), (16, 34, 55, 57, '#cfbda5'),
        (38, 52, 22, 26, '#c5b49d'), (48, 61, 20, 22, '#ccbaa3'),
        (168, 178, 98, 102, '#c2af98'), (177, 186, 103, 105, '#c9b59d'),
        (196, 217, 61, 64, '#c2af99'), (205, 219, 55, 57, '#cfbda4'),
        (156, 163, 144, 151, '#eddfcb'), (211, 218, 130, 136, '#e7dac8'),
    ):
        wall_panel(draw, left, right, bottom, top, color)


def draw_floor(draw, furnished=True):
    # All boards run in the same direction as the short edges of the desk.
    # Stagger their end joints, including where a board disappears under furniture.
    surface(draw, ROOM_LEFT, FLOOR_NEAR, ROOM_RIGHT, BACK_WALL, 0, '#c4aa8e')
    boards = ('#d0b597', '#d4ba9a', '#cfb395', '#d1b698', '#cdb294')
    offsets = (0, 61, 30, 94, 47)
    for lane, left in enumerate(range(ROOM_LEFT, ROOM_RIGHT, 30)):
        right = min(left + 30, ROOM_RIGHT)
        start = FLOOR_NEAR - offsets[lane % len(offsets)]
        for index, joint in enumerate(range(start, BACK_WALL, 112)):
            near, far = max(joint, FLOOR_NEAR), min(joint + 112, BACK_WALL)
            surface(draw, left, near, right, far, 0, boards[(lane * 2 + index) % len(boards)])
            draw.line((project(left, near), project(right, near)), fill='#c4aa8e')
        draw.line((project(left, FLOOR_NEAR), project(left, BACK_WALL)), fill='#c2a88b')

    for left, right in ((36, 82), (87, 99)):
        face(draw, [(x + SUN_X * h, BACK_WALL + SUN_DEPTH * h, 0)
                    for x, h in ((left, 80), (right, 80), (right, 170), (left, 170))],
             (252, 230, 188, 86))

    if not furnished:
        return
    for left, near, right, far, color in (
        (23, -22, 37, -20, '#ba9e80'), (51, -43, 67, -41, '#bea283'),
        (72, -60, 84, -59, '#d7bc98'), (115, -25, 129, -23, '#b89e82'),
        (33, -109, 38, -84, '#c7aa89'), (3, -124, 5, -103, '#c3a787'),
        (-27, -75, -24, -60, '#c8ad8c'), (-81, -75, -79, -52, '#bea58a'),
        (66, -145, 68, -114, '#cfb491'), (110, -142, 111, -129, '#c1a585'),
    ):
        surface(draw, left, near, right, far, 0, color)


def draw_table_shadow(room):
    # One light source makes one silhouette. Keep the plank joints visible through it.
    mask = Image.new('L', room.size)
    draw = ImageDraw.Draw(mask)

    def cast(left, near, right, far, bottom, top):
        corners = ((left, near, bottom), (left, far, bottom), (right, far, bottom),
                   (right, far, top), (right, near, top), (left, near, top))
        face(draw, [(x + SUN_X * h, d + SUN_DEPTH * h, 0) for x, d, h in corners], 54)

    cast(TABLE_LEFT, TABLE_NEAR, TABLE_RIGHT, TABLE_BACK, TABLE_UNDERSIDE, TABLE_TOP)
    for x in LEG_X:
        for depth in LEG_DEPTH:
            cast(x, depth, x + LEG_SIZE, depth + LEG_SIZE, 0, TABLE_UNDERSIDE)
    room.paste((103, 81, 62), (0, 0), mask)


def draw_room(draw, furnished=True):
    wall_panel(draw, ROOM_LEFT, ROOM_RIGHT, 0, 300, '#e5d9c5')
    face(draw, ((ROOM_RIGHT, BACK_WALL, 0), (ROOM_RIGHT, FLOOR_NEAR, 0),
                (ROOM_RIGHT, FLOOR_NEAR, 300), (ROOM_RIGHT, BACK_WALL, 300)), '#d2c6b3')
    box(draw, ROOM_LEFT, BACK_WALL - 2, ROOM_RIGHT, BACK_WALL, 0, 5,
        ('#ac9f88', '#b9ac94', '#d1c3ab'))
    box(draw, ROOM_RIGHT - 2, FLOOR_NEAR, ROOM_RIGHT, BACK_WALL - 2, 0, 5,
        ('#b1a48e', '#ada08a', '#c7baa3'))
    if not furnished:
        draw_window(draw, furnished=False)
        return
    draw_wall_wear(draw)
    # The boxed-in support belongs to the window wall. Its skirting returns
    # to that wall on both sides, well behind the desk and clothes basket.
    box(draw, 0, 166, 11, BACK_WALL, 0, 300, ('#cbbda8', '#ded1bb', '#e5d9c5'))
    box(draw, -1, 164, 12, BACK_WALL - 2, 0, 5, ('#ada18b', '#bbad95', '#d1c3ab'))
    draw_window(draw)
    wall_panel(draw, 173, 196, 102, 128, '#bda891')
    wall_panel(draw, 171, 192, 104, 130, '#f0e0c8')
    wall_panel(draw, 177, 185, 129, 132, '#b3a58b')
    for h in (110, 114, 120):
        wall_panel(draw, 175, 186, h, h + 1, '#b3a38e')
    wall_panel(draw, 204, 216, 21, 28, '#e6d9c7')
    wall_panel(draw, 212, 214, 23, 25, '#9a8e83')


def draw_bedding(draw):
    surface(draw, 112, 29, 218, 172, 0, '#b3a28b')
    box(draw, 120, 30, 217, 174, 0, 9, ('#b9a891', '#aa9a8a', '#d5c4aa'))
    face(draw, ((129, 137, 10), (205, 140, 10), (209, 169, 10), (141, 170, 10)), '#e7d9bf')
    box(draw, 124, 146, 177, 168, 10, 19, ('#bcb4a0', '#d1bfa5', '#e9d8bd'))
    face(draw, ((126, 166, 19), (136, 168, 19), (168, 165, 19), (174, 162, 19),
                (160, 163, 19), (138, 162, 19), (131, 160, 19)), '#f5e6ce')
    face(draw, ((127, 149, 19), (145, 150, 19), (161, 148, 19),
                (170, 151, 19), (149, 153, 19), (132, 152, 19)), '#d3c6ae')

    # The blanket is diagonal, with one edge spilling over the foot of the mattress.
    face(draw, ((120, 123, 10), (149, 111, 13), (161, 129, 13), (200, 119, 13),
                (219, 94, 11), (217, 39, 10), (180, 23, 10), (141, 28, 10),
                (116, 52, 8), (113, 98, 9)), '#9eafa0')
    face(draw, ((116, 52, 8), (141, 28, 10), (158, 27, 10), (174, 19, 10),
                (184, 23, 10), (219, 39, 10), (217, 39, 4), (183, 22, 2),
                (167, 24, 3), (140, 28, 4), (118, 45, 3)), '#82968c')
    face(draw, ((121, 123, 10), (149, 111, 13), (161, 129, 13), (191, 121, 13),
                (188, 114, 13), (161, 120, 14), (145, 104, 14), (119, 116, 12)), '#c0ccb5')
    face(draw, ((154, 91, 12), (178, 83, 14), (204, 92, 12), (200, 101, 12),
                (178, 95, 14), (154, 100, 12), (132, 88, 11), (121, 88, 10),
                (122, 78, 11), (135, 80, 11)), '#aebdaa')
    face(draw, ((126, 62, 10), (151, 64, 11), (165, 51, 12), (200, 54, 11),
                (193, 48, 10), (166, 45, 11), (149, 57, 12), (130, 55, 10)), '#b5c4af')
    face(draw, ((132, 107, 12), (139, 105, 12), (149, 89, 12),
                (148, 73, 12), (141, 81, 12), (142, 94, 12)), '#8d9d90')
    face(draw, ((176, 112, 14), (186, 107, 14), (183, 75, 12),
                (191, 57, 11), (184, 53, 11), (175, 78, 12)), '#91a594')
    draw.line((project(192, 95, 12), project(195, 83, 13), project(208, 75, 11)), fill='#cdd4bb')
    face(draw, ((130, 57, 11), (150, 61, 11), (157, 57, 12), (178, 64, 12),
                (185, 61, 12), (178, 52, 11), (163, 49, 11), (154, 45, 11),
                (137, 47, 10), (137, 51, 10)), '#9daba0')
    face(draw, ((143, 55, 11), (152, 59, 11), (161, 54, 12),
                (173, 56, 11), (169, 51, 11), (153, 49, 11)), '#aebbaa')


def draw_paper(draw, x, d, size, height, color, crease):
    face(draw, ((x, d + 2, height), (x + size * .87, d, height), (x + size, d + 5, height),
                (x + size * .7, d + 10, height), (x + size * .36, d + 13, height),
                (x + 1, d + 9, height)), color)
    face(draw, ((x + 1, d + 9, height), (x + size * .36, d + 13, height),
                (x + size * .47, d + 8, height), (x + size * .24, d + 5, height)), crease)


def draw_bag(draw, x, d, colors, size=1, base=0):
    shadow, body, face_light, crease, tie = colors

    def fold(points, color):
        face(draw, [(x + a * size, d + b * size, base + h * size) for a, b, h in points], color)

    fold(((-13, -11, 0), (19, -11, 0), (19, 10, 0), (-13, 10, 0)), '#a99983')
    fold(((-10, -6, 0), (14, -6, 0), (16, 0, 6), (13, 4, 16), (6, 5, 22), (1, 6, 24),
          (-8, 3, 19), (-13, -1, 10)), shadow)
    fold(((-10, -6, 1), (7, -7, 2), (12, -2, 12), (7, 4, 20), (0, 5, 24),
          (-6, 3, 18), (-11, -1, 10)), body)
    fold(((-9, -4, 4), (-6, -2, 13), (0, 4, 22), (3, 4, 21), (-1, 1, 14), (-3, -5, 8)), face_light)
    fold(((4, -5, 3), (10, -3, 7), (6, 1, 18), (3, 2, 21), (3, -1, 10)), crease)
    fold(((-5, 5, 25), (0, 5, 24), (5, 6, 29), (7, 5, 25), (3, 5, 22), (-2, 5, 23)), tie)


def draw_hanging_clothes(draw):
    # The casters fit between the back of the laundry basket and the window wall.
    depth, rail_height = 168, 154
    left, right = 36, 115
    foot_near, foot_far = depth - 10, depth + 11
    metal = ('#8b9790', '#a2afa4', '#cdd1bf')
    for x in (right, left):
        surface(draw, x - 2, foot_near - 2, x + 6, foot_far, 0, '#b1a58e')
        for wheel_depth in (foot_far - 2, foot_near + 2):
            box(draw, x - 1, wheel_depth - 2, x + 4, wheel_depth + 2, 0, 4,
                ('#80867e', '#8e9187', '#a7aa9c'))
        box(draw, x - 2, foot_near, x + 3, foot_far, 4, 7, metal)
    box(draw, left, depth - 1, right, depth + 2, 11, 14, metal)
    for x in (left, right):
        box(draw, x - 1, depth - 2, x + 2, depth + 2, 6, rail_height, metal)
        for h in (10, 114):
            box(draw, x - 2, depth - 2, x + 3, depth + 2, h, h + 3,
                ('#818e87', '#99a49a', '#b9c1b1'))
        # A small socket joins the rail to the post; the pipe ends remain visible.
        box(draw, x - 2, depth - 3, x + 3, depth + 3, rail_height - 7,
            rail_height - 2, ('#89958d', '#9ba89c', '#bec7ba'))
    box(draw, left - 4, depth - 2, right + 4, depth + 2,
        rail_height - 3, rail_height, metal)
    for x in (left - 4, right + 4):
        draw.line((project(x, depth, rail_height), project(x, depth, rail_height - 3)),
                  fill='#89948a')
    # Pattern coordinates run along the rail and down from it. Distant folds
    # and hems follow the same projection as the hangers and their supports.
    dress, top, skirt_hook = (12, 0), (33, 0), (51, 0)
    skirt = (skirt_hook[0] - 7, skirt_hook[1] + 10)

    def cloth_points(anchor, points):
        return [project(left + (anchor[0] + dx) * 1.44, depth,
                        rail_height - (anchor[1] + dy) * 1.30) for dx, dy in points]

    def fabric(anchor, color, *points):
        draw.polygon(cloth_points(anchor, points), fill=color)

    def seam(anchor, color, *points):
        draw.line(cloth_points(anchor, points), fill=color)

    def hanger(anchor, span):
        seam(anchor, '#908d85', (-2, 0), (-2, -1), (0, -1), (1, 0),
             (1, 2), (-1, 4), (-1, 5))
        seam(anchor, '#b9a38c', (-span, 9), (-1, 5), (span, 8), (span, 9), (-span, 9))

    # The pleats pull the plaid off the horizontal at each fold.
    seam(skirt_hook, '#858d87', (-2, 0), (-2, -1), (0, -1), (1, 0),
         (1, 2), (-1, 4), (-1, 8))
    seam(skirt, '#a69c87', (-2, -2), (12, -4))
    fabric(skirt, '#81818a', (-2, 1), (12, -2), (13, 4), (17, 19),
           (11, 21), (7, 20), (3, 22), (-3, 21), (-8, 22), (-7, 16))
    fabric(skirt, '#73747d', (2, 4), (4, 4), (1, 20), (-3, 21))
    fabric(skirt, '#74747c', (8, 4), (10, 3), (12, 20), (9, 20))
    for path in (
        ((-1, 5), (-3, 11), (-6, 20)), ((5, 4), (3, 20)),
        ((10, 3), (11, 12), (13, 19)),
        ((-4, 9), (0, 9), (3, 8), (7, 7), (10, 7), (13, 6)),
        ((-6, 15), (-2, 15), (1, 14), (4, 14), (8, 13), (11, 13), (15, 12)),
    ):
        seam(skirt, '#a09ca2', *path)
    seam(skirt, '#929198', (-7, 17), (-2, 17), (2, 16), (5, 16), (9, 15), (15, 14))
    fabric(skirt, '#6d7077', (-2, 1), (12, -2), (12, 1), (-2, 4))
    for clip in (skirt, (skirt[0] + 11, skirt[1] - 2)):
        seam(clip, '#b89f86', (0, -1), (0, 3))
        seam(clip, '#cebaa0', (-1, -1), (-1, 1))

    # The open shoulders of the knit show the curtain through the narrow straps.
    hanger(top, 8)
    fabric(top, '#696c73', (-9, 9), (-4, 6), (-3, 8), (2, 8), (3, 6),
           (8, 8), (7, 16), (5, 20), (6, 27), (2, 27), (-2, 29), (-8, 28), (-7, 18))
    fabric(top, '#777981', (-7, 10), (-4, 9), (-3, 12), (3, 16),
           (-1, 16), (-5, 13), (-5, 19), (-7, 23))
    fabric(top, '#666972', (-12, 17), (-9, 16), (-8, 19), (-10, 25),
           (-10, 29), (-12, 33), (-16, 31), (-15, 25))
    fabric(top, '#74767e', (9, 15), (12, 14), (13, 19), (15, 25),
           (14, 29), (11, 29), (9, 23))
    for path in (((-9, 9), (-11, 11), (-8, 13), (-12, 15), (-11, 18)),
                 ((8, 8), (10, 9), (8, 11), (11, 13), (10, 16))):
        seam(top, '#707279', *path)
    seam(top, '#82838b', (-15, 29), (-13, 30), (-11, 30))
    seam(top, '#9e9d9f', (-4, 9), (-3, 11), (0, 13), (3, 10))
    seam(top, '#acaaa7', (0, 13), (0, 15))

    # Dusty pink puff sleeves, a bow at the collar, and a two-tier pinafore.
    hanger(dress, 9)
    fabric(dress, '#cfaeb0', (-11, 10), (-6, 7), (-3, 7), (-2, 9), (2, 9),
           (4, 7), (8, 8), (12, 10), (15, 16), (16, 24), (15, 28),
           (11, 29), (9, 24), (7, 17), (7, 24), (-8, 25), (-9, 17),
           (-11, 23), (-13, 28), (-17, 27), (-17, 24), (-15, 16))
    fabric(dress, '#d9bdbb', (-12, 12), (-10, 11), (-10, 15), (-13, 19),
           (-15, 24), (-16, 24), (-15, 17))
    fabric(dress, '#ba9c9f', (10, 12), (12, 13), (14, 22), (15, 25),
           (12, 26), (10, 21))
    seam(dress, '#b99b9e', (-17, 25), (-13, 26))
    seam(dress, '#d9bdbb', (11, 27), (15, 26))
    fabric(dress, '#e1c8c1', (-6, 7), (-3, 8), (0, 10), (-3, 13), (-6, 12), (-8, 9))
    fabric(dress, '#dec3bd', (1, 10), (4, 7), (7, 8), (6, 11), (3, 13))
    fabric(dress, '#79727c', (-5, 10), (-4, 10), (-1, 12), (2, 10), (3, 10),
           (3, 13), (1, 14), (-1, 13), (-4, 14), (-5, 13))
    seam(dress, '#79727c', (-1, 13), (-3, 16))
    seam(dress, '#79727c', (0, 13), (2, 16))
    seam(dress, '#ae9e9f', (-1, 12), (0, 12))
    fabric(dress, '#827a80', (-11, 9), (-10, 8), (-8, 8), (-8, 12), (-10, 11))
    fabric(dress, '#827a80', (8, 8), (10, 7), (11, 8), (10, 10), (8, 12))
    for path in (((-10, 9), (-9, 14), (-7, 21)), ((9, 9), (8, 14), (7, 21))):
        seam(dress, '#79757c', *path)
    fabric(dress, '#6e6c75', (-8, 21), (-2, 20), (7, 20), (7, 25),
           (10, 30), (14, 38), (14, 40), (10, 41), (6, 41), (2, 43),
           (-3, 42), (-8, 43), (-13, 41), (-15, 40), (-12, 32), (-9, 26))
    fabric(dress, '#817c85', (-8, 26), (-4, 26), (-5, 33), (-6, 39),
           (-10, 39), (-13, 38), (-11, 32))
    fabric(dress, '#77737c', (-3, 26), (4, 25), (8, 31), (12, 37),
           (8, 39), (2, 39), (0, 34))
    fabric(dress, '#88828a', (1, 27), (3, 27), (6, 33), (9, 38), (5, 38))
    seam(dress, '#c2a5ab', (-14, 38), (-9, 40), (-5, 40), (-3, 39),
         (2, 40), (6, 39), (10, 39), (13, 38))
    for dx in (-6, 4):
        seam(dress, '#c8acaf', (dx, 21), (dx + 2, 23), (dx, 25))
        seam(dress, '#b59ca4', (dx + 2, 21), (dx, 23), (dx + 2, 25))


def draw_sill_clutter(draw):
    # Books and a loose note are wedged along the sill.
    draw_paper(draw, 29, 172, 17, 77, '#e2d0b1', '#bfa886')
    box(draw, 32, 174, 39, 181, 76, 96, ('#a49281', '#b9a082', '#e3d1b7'))
    face(draw, ((39, 174, 76), (46, 174, 76), (49, 175, 91),
                (42, 175, 94)), '#9baca1')
    face(draw, ((42, 175, 94), (49, 175, 91), (49, 180, 92),
                (42, 180, 95)), '#e0dac5')
    draw_paper(draw, 55, 174, 24, 77, '#d7c0a4', '#b2a18a')


def draw_laundry_basket(draw):
    # The basket and its low, uneven spill sit directly behind the cushion.
    surface(draw, 1, 122, 54, 162, 0, '#b6a48e')
    face(draw, ((4, 157, 43), (4, 129, 43), (8, 134, 0), (8, 153, 0)), '#9fa59b')
    face(draw, ((4, 129, 43), (39, 129, 43), (34, 134, 0), (8, 134, 0)), '#b5bcab')
    surface(draw, 4, 129, 39, 157, 43, '#dbddc7')
    surface(draw, 7, 133, 37, 154, 43, '#909b91')
    for h in (9, 21, 33):
        for x in (12, 21, 30):
            face(draw, ((x, 130, h), (x + 5, 130, h), (x + 5, 130, h + 4),
                        (x, 130, h + 4)), '#a0a79b')
    face(draw, ((5, 138, 44), (11, 148, 57), (22, 149, 62), (31, 153, 57),
                (37, 149, 48), (41, 140, 43), (29, 130, 47), (18, 126, 40),
                (8, 130, 37)), '#b4a3ae')
    face(draw, ((11, 142, 52), (16, 148, 63), (23, 148, 62), (26, 145, 57),
                (20, 144, 54), (15, 138, 53), (9, 136, 44), (7, 132, 38),
                (7, 127, 28), (3, 128, 27), (2, 131, 37), (5, 136, 47)), '#dfc8b1')
    face(draw, ((19, 138, 54), (24, 143, 64), (31, 144, 66), (36, 141, 58),
                (33, 136, 56), (39, 131, 51), (39, 126, 40), (36, 125, 32),
                (29, 128, 34), (28, 133, 43), (20, 130, 41), (16, 132, 45)), '#a49aaa')
    face(draw, ((24, 142, 61), (31, 144, 66), (35, 141, 59), (30, 141, 58),
                (29, 136, 53), (33, 131, 49), (28, 131, 46), (25, 136, 52)), '#c3b0bf')
    draw_paper(draw, 31, 117, 20, 1, '#ddc8ad', '#b7a289')
    draw_paper(draw, 13, 120, 19, 1, '#d2c6b7', '#a69b91')


def draw_bedside_pile(draw):
    # The parcels sit beside the pillow, behind the seated plush.
    box(draw, 179, 143, 214, 167, 10, 21, ('#b49a7c', '#cbb08d', '#d9bd96'))
    box(draw, 182, 147, 211, 165, 21, 29, ('#ada193', '#c3b097', '#d8c5a6'))
    face(draw, ((188, 147, 29), (194, 147, 29), (194, 147, 23), (188, 147, 23)), '#e6d5b4')
    draw_bag(draw, 194, 155, ('#92998c', '#b3b5a3', '#cdcebd', '#a4a58f', '#e0d7be'), size=.76, base=29)
    box(draw, 160, 83, 191, 103, 11, 17, ('#aba596', '#c6bdab', '#dcd2bb'))
    box(draw, 163, 87, 189, 106, 17, 23, ('#ac9d8b', '#c5b496', '#dfd0b0'))
    face(draw, ((163, 106, 23), (189, 106, 23), (189, 111, 34),
                (163, 110, 32)), '#ece0c5')
    draw_paper(draw, 152, 77, 20, 11, '#e1d1c8', '#bbaa9d')
    box(draw, 170, 68, 193, 83, 11, 15, ('#ad9e9d', '#bcaba9', '#dac3ba'))
    surface(draw, 174, 70, 188, 82, 15, '#e5d1c0')
    face(draw, ((166, 48, 10), (180, 44, 10), (193, 47, 10), (187, 56, 10),
                (171, 57, 10)), '#e6d7ba')
    face(draw, ((166, 48, 10), (171, 57, 10), (181, 55, 10), (176, 48, 10)), '#c7b79e')

    # A crumpled sweatshirt spreads over the quilt with packages caught in its folds.
    face(draw, ((136, 71, 12), (143, 80, 15), (151, 79, 18), (158, 74, 23),
                (163, 78, 25), (174, 75, 26), (181, 67, 24), (194, 65, 20),
                (197, 54, 13), (184, 48, 12), (175, 56, 16), (164, 47, 11),
                (152, 46, 11), (150, 55, 15), (139, 59, 13)), '#a297ae')
    face(draw, ((142, 69, 15), (151, 72, 18), (160, 69, 21), (166, 76, 25),
                (174, 72, 24), (181, 65, 22), (174, 62, 21), (166, 66, 20),
                (160, 59, 15), (150, 57, 14), (149, 62, 15)), '#b9abc0')
    face(draw, ((161, 72, 22), (165, 77, 26), (174, 75, 26), (178, 69, 25),
                (172, 68, 24), (168, 71, 23), (164, 68, 22)), '#9286a1')
    face(draw, ((148, 49, 14), (169, 41, 11), (178, 48, 14),
                (155, 58, 16)), '#d9bbad')
    face(draw, ((148, 49, 14), (152, 51, 15), (173, 45, 12), (169, 41, 11)), '#b6948b')
    face(draw, ((152, 51, 15), (157, 54, 15), (164, 52, 14), (159, 49, 14)), '#e6cab5')


def draw_bed_plush(draw):
    # An oversized plush sits on the quilt, with cool shade away from the window.
    x, y = project(168, 114, 12)
    # The bedding reflects warm light even into the dark satin folds.
    pink = '#c5ada9'
    lit_pink = '#cfbab2'
    shaded_pink = '#b6a09f'
    cream = '#dacdbf'
    lit_cream = '#e1d6c7'
    ribbon_edge = '#81767a'
    ribbon_fold = '#918489'
    ribbon_light = '#a09395'

    def fabric(points, color):
        draw.polygon([(x + dx, y + dy) for dx, dy in points], fill=color)

    def oval(left, top, right, bottom, color):
        draw.ellipse((x + left, y + top, x + right, y + bottom), fill=color)

    # The quilt still shows through the contact shadow below the plush.
    oval(-30, -7, 30, 10, (90, 76, 83, 34))
    oval(-24, -3, 25, 7, (79, 64, 75, 40))

    fabric(((-27, -9), (-26, -20), (-23, -30), (-18, -38), (-9, -43),
            (4, -44), (13, -40), (18, -33), (21, -22), (21, -13),
            (23, -6), (20, 0), (13, 4), (1, 6), (-13, 5), (-22, 2),
            (-26, -3)), pink)
    fabric(((14, -34), (19, -29), (21, -22), (21, -13), (23, -6),
            (20, 0), (13, 4), (1, 6), (-13, 5), (-21, 2), (-16, -1),
            (-3, 2), (10, -1), (16, -9), (16, -22)), shaded_pink)
    oval(-18, -34, 14, -4, cream)
    oval(-16, -33, 10, -11, lit_cream)
    fabric(((-21, -35), (-12, -41), (9, -40), (15, -34), (9, -28),
            (0, -26), (-13, -27), (-20, -30)), shaded_pink)

    oval(-29, -29, -15, -12, pink)
    oval(-27, -27, -19, -17, lit_pink)
    oval(12, -35, 24, -9, shaded_pink)
    oval(14, -33, 21, -15, lit_pink)
    oval(15, -16, 23, -8, cream)
    oval(-24, -8, -8, 5, pink)
    oval(-23, -7, -12, 1, lit_pink)
    oval(6, -8, 23, 7, shaded_pink)
    oval(7, -7, 22, 5, lit_pink)
    oval(11, -4, 19, 3, cream)
    draw.line((x + 11, y + 5, x + 16, y + 6), fill=shaded_pink)

    # Rounded ear tips and their inset fabric panels share the same light.
    fabric(((-22, -59), (-26, -65), (-29, -72), (-29, -79), (-26, -84),
            (-21, -87), (-16, -87), (-12, -84), (-9, -78), (-9, -70),
            (-11, -63), (-15, -57)), pink)
    fabric(((-25, -77), (-24, -81), (-21, -84), (-17, -84), (-14, -81),
            (-12, -75), (-12, -69), (-14, -65), (-18, -66), (-22, -70)), lit_pink)
    fabric(((-15, -79), (-12, -76), (-12, -70), (-14, -65), (-18, -66),
            (-19, -68), (-16, -68), (-15, -72)), lit_pink)
    fabric(((3, -64), (7, -71), (12, -76), (18, -79), (23, -79),
            (24, -76), (23, -71), (20, -66), (15, -61), (9, -58)), pink)
    fabric(((8, -65), (12, -72), (17, -76), (21, -77), (22, -75),
            (20, -70), (16, -66), (11, -63)), lit_pink)
    fabric(((15, -65), (20, -70), (23, -75), (23, -71), (20, -66),
            (15, -61), (9, -58), (9, -61)), shaded_pink)

    fabric(((-31, -48), (-30, -55), (-27, -61), (-22, -66), (-15, -70),
            (-7, -71), (3, -70), (12, -67), (18, -62), (22, -55),
            (23, -48), (22, -41), (18, -34), (12, -30), (4, -27),
            (-6, -27), (-15, -29), (-23, -33), (-28, -38), (-31, -43)), pink)
    fabric(((-29, -51), (-27, -58), (-22, -64), (-16, -68), (-8, -69),
            (2, -68), (9, -65), (1, -65), (-10, -66), (-19, -62),
            (-25, -57)), lit_pink)
    fabric(((17, -60), (21, -54), (22, -48), (22, -41), (18, -34),
            (12, -30), (4, -27), (-6, -27), (-15, -29), (-19, -32),
            (-11, -31), (1, -31), (10, -34), (16, -40), (18, -48)), shaded_pink)
    fabric(((-25, -49), (-23, -54), (-19, -58), (-13, -61), (-6, -62),
            (2, -61), (9, -58), (14, -53), (17, -47), (17, -42),
            (14, -37), (8, -33), (0, -31), (-8, -32), (-15, -34),
            (-21, -38), (-24, -43)), cream)
    fabric(((-24, -48), (-22, -54), (-17, -58), (-11, -60), (-4, -60),
            (-7, -57), (-15, -55), (-20, -51)), lit_cream)
    fabric(((13, -51), (16, -47), (17, -42), (14, -37), (8, -33),
            (0, -31), (-8, -32), (-15, -34), (-17, -36), (-9, -35),
            (-1, -34), (8, -36), (13, -40), (14, -45)), '#cdbfaf')
    oval(-19, -45, -13, -41, '#cbb3ad')
    oval(6, -44, 12, -40, '#cbb3ad')
    fabric(((-14, -49), (-12, -49), (-11, -47), (-8, -47), (-7, -48),
            (-7, -46), (-10, -45), (-12, -46)), '#908384')
    fabric(((2, -48), (4, -48), (5, -46), (8, -46), (9, -47),
            (9, -45), (6, -44), (4, -45)), '#908384')
    oval(-5, -43, -2, -41, '#b39c89')
    for dx, dy in ((20, -49), (20, -46), (19, -43), (18, -40)):
        draw.point((x + dx, y + dy), fill=lit_pink)

    # Separate satin loops turn into a rounded knot and two finished ends.
    oval(-24, -73, 1, -65, shaded_pink)
    fabric(((-16, -71), (-11, -69), (-14, -65), (-17, -62),
            (-21, -64), (-19, -67)), ribbon_edge)
    fabric(((-12, -71), (-8, -69), (-6, -66), (-3, -64),
            (-8, -62), (-12, -65), (-14, -68)), ribbon_edge)
    fabric(((-15, -70), (-13, -69), (-16, -65), (-18, -64),
            (-19, -65)), ribbon_fold)
    fabric(((-8, -67), (-6, -65), (-5, -64), (-8, -64), (-10, -66)), ribbon_fold)
    fabric(((-14, -73), (-19, -77), (-24, -78), (-27, -76), (-28, -73),
            (-26, -69), (-22, -67), (-19, -67), (-14, -69)), ribbon_edge)
    fabric(((-15, -73), (-19, -76), (-23, -77), (-26, -75), (-26, -72),
            (-24, -70), (-19, -70)), ribbon_fold)
    fabric(((-25, -75), (-23, -76), (-20, -75), (-17, -73), (-21, -74),
            (-24, -73)), ribbon_light)
    fabric(((-11, -73), (-8, -76), (-3, -77), (0, -75), (1, -72),
            (-1, -68), (-5, -67), (-8, -68), (-12, -70)), ribbon_edge)
    fabric(((-11, -73), (-7, -75), (-3, -76), (-1, -74), (-1, -72),
            (-4, -70), (-7, -70)), ribbon_fold)
    fabric(((-7, -74), (-3, -75), (-2, -74), (-4, -73), (-7, -73)), ribbon_light)
    oval(-16, -74, -10, -68, ribbon_edge)
    oval(-15, -74, -11, -70, ribbon_fold)
    draw.line((x - 15, y - 72, x - 13, y - 73), fill=ribbon_light)


def draw_entry_clutter(draw):
    # The corner of the woven mat is curled up on the threshold.
    face(draw, ((-67, -78, 0), (-31, -78, 0), (-27, -30, 0),
                (-61, -31, 0)), '#b49d85')
    face(draw, ((-66, -73, 1), (-33, -76, 1), (-33, -57, 1), (-28, -47, 3),
                (-32, -31, 2), (-63, -30, 1)), '#9d9f8b')
    face(draw, ((-64, -68, 1), (-35, -70, 1), (-36, -58, 1), (-30, -45, 2),
                (-35, -34, 2), (-61, -35, 1)), '#afb19c')
    face(draw, ((-41, -37, 1), (-37, -45, 1), (-28, -47, 3),
                (-32, -31, 2)), '#babba3')
    for x, length in ((-63, 4), (-57, 5), (-51, 3), (-44, 4), (-37, 4)):
        draw.line((project(x, -73, 1), project(x - 1, -73 - length, 0)), fill='#969a88')

    # A loose charging lead curls out from behind a carton.
    cable = ((2, -32, 0), (0, -44, 0), (3, -52, 0), (12, -52, 0),
             (16, -58, 0), (12, -64, 0), (4, -64, 0), (0, -59, 0),
             (4, -55, 0), (12, -58, 0), (20, -67, 0), (19, -75, 0))
    draw.line([project(*point) for point in cable], fill='#a59784')
    box(draw, 16, -79, 21, -74, 0, 2, ('#a39e8f', '#b8b2a2', '#d0c5ad'))

    # One slipper was left halfway across the worn planks.
    face(draw, ((11, -70, 0), (19, -77, 0), (32, -73, 0), (45, -61, 0),
                (42, -55, 0), (32, -56, 0), (20, -62, 0)), '#b29c87')
    face(draw, ((11, -69, 3), (19, -73, 2), (31, -70, 2), (42, -60, 2),
                (42, -55, 3), (33, -53, 3), (20, -58, 3), (12, -64, 3)), '#9e8e9d')
    face(draw, ((14, -68, 4), (20, -70, 4), (30, -67, 4), (39, -59, 4),
                (38, -56, 4), (33, -55, 4), (23, -60, 4)), '#c4b3b8')
    face(draw, ((23, -59, 4), (28, -56, 9), (36, -54, 9), (42, -56, 6),
                (40, -62, 4), (33, -65, 4), (29, -60, 7)), '#b6a2ae')
    face(draw, ((28, -56, 9), (35, -54, 9), (39, -56, 8),
                (35, -57, 8), (30, -58, 8)), '#d4c3c6')

    # A folded flyer has slipped under the edge of the button area.
    face(draw, ((62, -79, 0), (82, -78, 0), (87, -70, 0), (82, -66, 0),
                (67, -66, 0)), '#b79f84')
    face(draw, ((63, -78, 1), (81, -77, 1), (86, -68, 1),
                (80, -65, 1), (67, -65, 1)), '#e0d1b9')
    face(draw, ((72, -75, 1), (80, -75, 1), (82, -70, 1), (74, -70, 1)), '#9bada7')
    face(draw, ((64, -77, 1), (70, -75, 3), (72, -71, 2),
                (67, -73, 1)), '#eee0c8')


def draw_floor_clutter(draw):
    draw_entry_clutter(draw)

    # A crushed carton and some laundry have slid under the left edge of the desk.
    box(draw, -11, 44, 28, 69, 0, 8, ('#b3987a', '#c6a47f', '#d6b991'))
    surface(draw, -8, 46, 25, 63, 8, '#a9896d')
    face(draw, ((-11, 69, 8), (28, 69, 8), (23, 76, 16), (-13, 78, 13)), '#e0c49d')
    face(draw, ((-12, 44, 8), (28, 44, 8), (32, 38, 5), (-8, 36, 4)), '#cfb38d')
    draw_paper(draw, 2, 48, 20, 8, '#e9dbc3', '#cbbbac')
    draw_bag(draw, -11, 34, ('#9d9d90', '#b4b4a5', '#d4d0bf', '#a7a897', '#e5dbc6'))
    face(draw, ((-8, 15, 0), (3, 21, 6), (10, 25, 11), (19, 21, 14),
                (26, 18, 7), (38, 15, 6), (41, 7, 2), (33, 4, 2),
                (23, 10, 5), (16, 4, 3), (4, 2, 3)), '#a4a598')
    face(draw, ((-6, 15, 2), (9, 22, 9), (13, 24, 12), (21, 21, 13),
                (22, 13, 8), (15, 9, 5), (15, 4, 3), (6, 4, 3)), '#c1c1af')
    face(draw, ((25, 13, 6), (36, 13, 5), (39, 7, 3),
                (34, 4, 3), (29, 6, 4), (31, 10, 6)), '#d0d0b9')
    # A zip pouch lies half under the front carton.
    face(draw, ((33, -8, 1), (48, -8, 1), (55, -5, 2), (56, 1, 3),
                (49, 6, 4), (33, 3, 3)), '#8fa99f')
    face(draw, ((33, -5, 4), (51, -5, 4), (55, -2, 4), (50, 3, 5),
                (33, 2, 5)), '#b2c5b8')
    draw.line((project(38, -5, 4), project(51, -5, 4), project(55, -2, 4)), fill='#76968c')
    surface(draw, 49, -6, 53, -4, 4, '#d4d7bd')

    # Slumped clothes and a notebook collect at the foot of the bedding.
    face(draw, ((136, 24, 1), (145, 36, 4), (164, 33, 3), (170, 19, 5),
                (185, 15, 3), (188, 4, 1), (167, 1, 3), (155, 8, 5),
                (144, 4, 2), (134, 11, 1)), '#a09bab')
    face(draw, ((138, 19, 2), (150, 31, 5), (166, 27, 5), (168, 20, 5),
                (158, 20, 7), (155, 13, 5), (146, 15, 4), (143, 7, 2)), '#b7b3c3')
    face(draw, ((168, 19, 5), (182, 15, 4), (188, 4, 1), (174, 7, 2),
                (173, 12, 4), (162, 12, 5)), '#aaa6b7')
    box(draw, 117, 6, 142, 27, 0, 3, ('#9c9b99', '#c6b8ad', '#aab4ab'))
    face(draw, ((119, 7, 3), (134, 7, 3), (134, 25, 3), (119, 25, 3)), '#bec6b9')


def draw_foreground_heap(draw):
    # A slumped tote, with the loose handle folded back over its rim.
    face(draw, ((-43, -14, 0), (-18, -14, 0), (-5, -7, 0), (-16, 6, 0),
                (-38, 9, 0), (-45, 0, 0)), '#ac9e89')
    face(draw, ((-41, -8, 3), (-39, 4, 17), (-38, 10, 34), (-32, 11, 37),
                (-26, 5, 34), (-16, 3, 32), (-12, -2, 15), (-9, -7, 3),
                (-19, -11, 0), (-35, -13, 1)), '#aca899')
    face(draw, ((-38, -7, 3), (-32, 1, 18), (-32, 11, 37), (-26, 5, 34),
                (-16, 3, 32), (-19, -2, 24), (-23, -8, 10), (-28, -11, 2)), '#c9c5b1')
    face(draw, ((-41, -8, 3), (-38, 2, 14), (-34, 5, 24), (-35, -2, 12),
                (-32, -9, 4), (-35, -13, 1)), '#999a8b')
    face(draw, ((-34, 2, 12), (-27, 0, 14), (-21, -1, 13),
                (-24, -3, 8), (-32, -4, 7)), '#9ea999')
    face(draw, ((-37, 9, 33), (-32, 11, 37), (-25, 6, 34), (-19, 5, 34),
                (-20, 5, 30), (-29, 5, 30)), '#e1d7be')
    draw.line([project(*p) for p in ((-35, 8, 33), (-34, 6, 28), (-29, 3, 25),
                                      (-24, 2, 26), (-20, 5, 32))], fill='#ac9e88', width=2)

    # The shopping bag sits forward of the table. Its handles clear the wooden lip.
    draw.line([project(*p) for p in ((-35, -21, 30), (-33, -21, 36), (-27, -21, 38),
                                     (-22, -21, 36), (-21, -21, 30))], fill='#ad9379')
    face(draw, ((-42, -19, 30), (-43, -35, 27), (-42, -35, 1), (-40, -20, 1)), '#af967d')
    face(draw, ((-42, -19, 30), (-40, -28, 21), (-42, -35, 1), (-40, -20, 1)), '#bba489')
    face(draw, ((-42, -35, 1), (-43, -35, 27), (-17, -35, 29), (-16, -34, 2)), '#c3a281')
    face(draw, ((-43, -35, 27), (-42, -19, 30), (-16, -19, 32), (-17, -35, 29),
                (-23, -32, 28), (-35, -33, 29)), '#dfc9a7')
    face(draw, ((-39, -22, 29), (-20, -21, 31), (-20, -30, 29), (-35, -31, 28)), '#a78d74')
    face(draw, ((-42, -35, 26), (-36, -35, 27), (-36, -35, 10), (-29, -35, 5),
                (-31, -35, 2), (-42, -35, 1)), '#d4be9e')
    draw.line([project(*p) for p in ((-37, -35, 27), (-36, -35, 34), (-30, -35, 36),
                                     (-25, -35, 34), (-24, -35, 28))], fill='#977e65')
    face(draw, ((1, -28, 0), (31, -30, 0), (43, -23, 0), (39, -14, 0),
                (8, -15, 0)), '#b39b80')
    box(draw, 2, -20, 36, 4, 0, 12, ('#b79a79', '#caad89', '#e0c49f'))
    surface(draw, 5, -17, 33, 2, 12, '#a68e74')
    face(draw, ((2, 4, 12), (36, 4, 12), (31, 10, 23), (6, 13, 22)), '#e1c7a0')
    face(draw, ((2, -20, 12), (36, -20, 12), (32, -26, 7),
                (27, -24, 5), (25, -30, 6), (9, -29, 4)), '#d0b18a')
    face(draw, ((4, -14, 12), (11, -16, 12), (20, -13, 12), (16, -9, 15),
                (10, -6, 16), (4, -8, 14)), '#c6c6b0')
    face(draw, ((5, -10, 15), (10, -6, 16), (16, -9, 15), (12, -12, 15),
                (8, -12, 15)), '#ded9c4')
    # A sweater slouches over the front edge, with an empty sleeve on the floor.
    face(draw, ((15, -3, 12), (19, -6, 22), (28, -6, 24), (33, -10, 20),
                (32, -17, 12), (37, -18, 6), (42, -22, 3), (42, -27, 1),
                (36, -26, 1), (31, -23, 5), (25, -19, 9), (21, -10, 16)), '#a19eae')
    face(draw, ((17, -4, 14), (19, -6, 22), (28, -6, 24), (31, -9, 21),
                (26, -12, 18), (24, -16, 13), (21, -10, 16)), '#c0b8c4')
    face(draw, ((30, -20, 10), (32, -17, 12), (38, -19, 5), (41, -23, 3),
                (38, -24, 2), (34, -22, 6)), '#b7acbc')
    face(draw, ((39, -22, 3), (42, -22, 3), (42, -27, 1),
                (39, -27, 1)), '#9691a6')


def draw_floor_belongings(draw):
    # A half-open book and its ribbon lie beside the bed.
    face(draw, ((84, -21, 0), (111, -24, 0), (120, -13, 0),
                (104, 4, 0), (87, -2, 0)), '#b39e84')
    box(draw, 85, -18, 113, 2, 0, 4, ('#91a49a', '#9fb3a5', '#7f9d93'))
    surface(draw, 87, -16, 112, 0, 4, '#e4d8bc')
    face(draw, ((87, -16, 4), (97, -15, 7), (101, -16, 4),
                (101, -1, 4), (95, 4, 8), (87, 3, 7)), '#e9e0c8')
    face(draw, ((101, -16, 4), (111, -16, 4), (113, -1, 5),
                (107, 4, 7), (101, -1, 4)), '#d6cbb0')
    draw.line((project(101, -2, 4), project(101, -16, 4), project(105, -24, 0)), fill='#b8848d')


def draw_floor_plush(draw):
    def fabric(points, color):
        draw.polygon([(x + dx, y + dy) for dx, dy in points], fill=color)

    # The rabbit is sprawled sideways, with its ears bent along the floor.
    x, y = project(65, -48)
    fabric(((-17, -3), (-14, -9), (-4, -10), (13, -6), (19, -2),
            (17, 2), (-5, 3), (-15, 0)), '#b29a86')
    fabric(((0, -12), (9, -12), (13, -9), (16, -8), (18, -4), (16, 0),
            (10, 0), (7, -2), (0, -1), (-8, -4), (-8, -9)), '#b093a5')
    fabric(((0, -11), (8, -11), (13, -8), (14, -5), (11, -3),
            (5, -4), (2, -2), (-4, -4), (-5, -7)), '#cfb3bf')
    fabric(((10, -4), (13, -5), (17, -3), (18, -1), (15, 1),
            (11, 0)), '#d9c1c8')
    fabric(((-13, -11), (-19, -15), (-21, -19), (-20, -21),
            (-16, -21), (-12, -18), (-9, -13)), '#c8abb7')
    fabric(((-17, -19), (-15, -19), (-12, -16), (-12, -14),
            (-15, -16)), '#e1b7b8')
    fabric(((-10, -14), (-14, -21), (-13, -24), (-10, -24),
            (-8, -21), (-6, -15)), '#d7bcc7')
    fabric(((-16, -11), (-13, -15), (-7, -17), (-2, -15), (1, -12),
            (1, -7), (-2, -4), (-9, -3), (-14, -5), (-16, -8)), '#dbc2cb')
    fabric(((-14, -9), (-11, -10), (-8, -8), (-4, -8), (-3, -5),
            (-8, -4), (-13, -6)), '#ead7d7')
    draw.rectangle((x - 13, y - 12, x - 12, y - 11), fill='#725f68')
    draw.rectangle((x - 6, y - 13, x - 5, y - 12), fill='#725f68')
    draw.line((x - 10, y - 9, x - 8, y - 9), fill='#a67884')
    draw.point((x - 9, y - 8), fill='#92737c')
    fabric(((-7, -4), (-3, -5), (0, -3), (-1, 0), (-5, 0),
            (-8, -2)), '#e1c9d0')
    fabric(((14, -7), (17, -8), (18, -6), (16, -5)), '#eadcc6')

    # A smaller duck has landed against the flap of the carton.
    x, y = project(-10, -37)
    fabric(((-8, -1), (-5, -6), (7, -7), (11, -4), (10, 1),
            (4, 2), (-5, 1)), '#b09c83')
    fabric(((-7, -4), (-6, -9), (1, -10), (6, -8), (9, -10), (10, -7),
            (8, -5), (9, -3), (7, 0), (1, 1), (-5, -1)), '#d7bc87')
    fabric(((-5, -11), (-2, -14), (2, -14), (5, -11), (4, -7),
            (1, -6), (-5, -8), (-7, -9)), '#ead6a0')
    fabric(((-7, -11), (-9, -11), (-10, -9), (-7, -8), (-5, -9)), '#c49368')
    fabric(((0, -6), (5, -6), (6, -3), (4, -1), (0, -2), (-2, -4)), '#e2c991')
    draw.point((x - 4, y - 11), fill='#786a5c')


def draw_low_table(draw):
    left, right, near, back = TABLE_LEFT, TABLE_RIGHT, TABLE_NEAR, TABLE_BACK
    x0, x1 = LEG_X
    d0, d1 = LEG_DEPTH
    underside = TABLE_UNDERSIDE
    legs = ('#98836e', '#b1987d', '#c9b195')
    rails = ('#9d8974', '#b49b81', '#c3ad93')
    for x in (x1, x0):
        box(draw, x, d1, x + LEG_SIZE, d1 + LEG_SIZE, 0, underside, legs)
    box(draw, x0 + LEG_SIZE, d1 + 1, x1, d1 + 4, underside - 5, underside, rails)
    for x in (x1, x0):
        box(draw, x + 1, d0 + LEG_SIZE, x + 4, d1, underside - 5, underside, rails)
        box(draw, x, d0, x + LEG_SIZE, d0 + LEG_SIZE, 0, underside, legs)
    box(draw, x0 + LEG_SIZE, d0 + 1, x1, d0 + 4, underside - 5, underside, rails)
    box(draw, left, near, right, back, underside, TABLE_TOP,
        ('#a9937b', '#c1a68a', '#dac9b1'))
    # The same window light that reaches the floor is clipped by the tabletop.
    light_near = BACK_WALL + SUN_DEPTH * (170 - TABLE_TOP)

    def light_edge(depth):
        return 36 + (depth - BACK_WALL) * SUN_X / SUN_DEPTH

    face(draw, ((light_edge(back), back, TABLE_TOP), (right, back, TABLE_TOP),
                (right, light_near, TABLE_TOP), (light_edge(light_near), light_near, TABLE_TOP)),
         '#e8dcc6')
    draw.line((project(left, back, TABLE_TOP), project(left, near, TABLE_TOP),
               project(right, near, TABLE_TOP)), fill='#e5d2b9')
    for x, depth, length in ((15, 28, 8), (54, 18, 12), (88, 41, 8), (98, 26, 10)):
        draw.line((project(x, depth, TABLE_TOP), project(x + length, depth, TABLE_TOP)), fill='#d1bda4')


def laptop_deck(u, v):
    return 61 + 25 * u + 31 * v, 82 - 49 * u + 7 * v, TABLE_TOP + 1 + 2 * v

def draw_laptop_base(draw):
    back, front = laptop_deck(1, 1), laptop_deck(1, 0)
    face(draw, (back, front, (*front[:2], TABLE_TOP), (*back[:2], TABLE_TOP)), '#9ba8a4')
    front_left = laptop_deck(0, 0)
    face(draw, (front_left, front, (*front[:2], TABLE_TOP), (*front_left[:2], TABLE_TOP)), '#acbab1')
    face(draw, (laptop_deck(0, 0), laptop_deck(1, 0),
                laptop_deck(1, 1), laptop_deck(0, 1)), '#d0d7d3')
    for row in range(3):
        for col in range(8):
            u, v = .10 + col * .104, .37 + row * .145
            face(draw, (laptop_deck(u, v), laptop_deck(u + .064, v),
                        laptop_deck(u + .064, v + .08), laptop_deck(u, v + .08)), '#879590')
    face(draw, (laptop_deck(.36, .06), laptop_deck(.67, .06), laptop_deck(.67, .27),
                laptop_deck(.36, .27)), '#b5c2ba')


def draw_laptop_screen(draw):
    def display(u, v):
        x, depth, hinge = laptop_deck(u, 1)
        return x + 9 * v, depth + 4 * v, hinge + 37 * v

    def panel(left, bottom, right, top, color):
        face(draw, (display(left, bottom), display(right, bottom),
                    display(right, top), display(left, top)), color)

    panel(0, 0, 1, 1, '#92a4a1')
    panel(.033, .065, .971, .959, '#edf0e8')
    panel(.064, .79, .94, .934, '#c9dad5')
    panel(.10, .85, .34, .89, '#8ca5a1')
    panel(.09, .18, .93, .20, '#cbd9d1')
    panel(.09, .44, .93, .46, '#cbd9d1')
    plot = ((.13, .61), (.24, .59), (.32, .63), (.44, .47), (.55, .54),
            (.64, .41), (.74, .42), (.82, .31), (.9, .36))
    draw.line([project(*display(u, v)) for u, v in plot], fill='#b4646a')


def draw_table_clutter(draw):
    # A tissue box with one sheet pulled loose sits at the far corner.
    surface(draw, 7, 47, 39, 76, TABLE_TOP, '#c5b49e')
    box(draw, 8, 52, 36, 75, TABLE_TOP, 37, ('#9ba294', '#b4beb0', '#d3d8c2'))
    face(draw, ((13, 52, 31), (26, 52, 31), (26, 52, 34),
                (13, 52, 34)), '#d9dac1')
    surface(draw, 15, 60, 32, 67, 37, '#9ba99b')
    face(draw, ((16, 61, 37), (24, 62, 38), (31, 63, 37), (29, 68, 43),
                (33, 76, 45), (24, 74, 46), (18, 69, 48), (14, 70, 44)), '#f0e9d8')
    face(draw, ((16, 61, 37), (24, 62, 38), (29, 68, 43),
                (24, 74, 46), (23, 68, 43), (18, 67, 42)), '#dcd8c7')

    # Loose tissues and a paper pad are scattered between the box and the keyboard.
    face(draw, ((20, 29, 29), (28, 25, 29), (36, 28, 31), (43, 27, 29),
                (42, 37, 29), (34, 37, 30), (28, 43, 30), (20, 38, 29)), '#f0e6d4')
    face(draw, ((23, 32, 30), (27, 37, 32), (34, 35, 30), (42, 37, 29),
                (35, 32, 31), (28, 31, 31)), '#d6cbb9')
    face(draw, ((56, 24, 29), (65, 23, 29), (72, 28, 31), (77, 27, 29),
                (77, 35, 29), (68, 36, 33), (61, 34, 31)), '#e9e0d0')
    face(draw, ((61, 34, 31), (68, 36, 33), (76, 35, 29),
                (66, 34, 31), (65, 30, 32)), '#cdc4b5')
    box(draw, 39, 35, 61, 51, TABLE_TOP, 31, ('#aa929a', '#c9bbae', '#d5b5b5'))
    surface(draw, 43, 40, 56, 47, 31, '#ddd1bf')
    draw.line((project(47, 31, 29), project(57, 23, 29)), fill='#83978b', width=2)
    draw.point(project(57, 23, 29), fill='#d2bba5')

    box(draw, 91, 19, 116, 29, TABLE_TOP, 33, ('#a19baa', '#b7aab7', '#cdbfc7'))
    draw.line((project(93, 19, 32), project(114, 19, 32)), fill='#8d899d')
    surface(draw, 101, 22, 111, 27, 33, '#e4d2cd')


def draw_comet_mark(draw, x, y, sideways=False):
    # One four-point spark with an open orbit, printed on both cans.
    def point(u, v):
        if sideways:
            return x + round(.94 * v - .34 * u), y - round(.94 * u + .34 * v)
        return x + u, y + v

    spark = ((0, -3), (1, -1), (3, -1), (1, 1), (0, 3), (-1, 1), (-3, 1), (-1, -1))
    draw.polygon([point(*p) for p in spark], fill='#775363')
    orbit = ((-3, 3), (-3, 4), (-1, 4), (2, 2), (4, -1), (4, -2))
    draw.line([point(*p) for p in orbit], fill='#f1d9c8')


def draw_desk_can(draw):
    x, y = project(28, 24, TABLE_TOP)
    draw.ellipse((x - 4, y - 1, x + 8, y + 2), fill='#beab96')
    draw.ellipse((x - 4, y - 1, x + 4, y + 1), fill='#a59082')
    draw.polygon(((x - 3, y - 15), (x + 3, y - 15), (x + 5, y - 12),
                  (x + 5, y - 3), (x + 3, y), (x - 3, y), (x - 5, y - 2),
                  (x - 5, y - 13)), fill='#a76f86')
    draw.polygon(((x - 4, y - 14), (x + 2, y - 14), (x + 3, y - 12),
                  (x + 2, y - 3), (x, y - 2), (x - 4, y - 3)), fill='#cf899c')
    draw.line((x - 4, y - 12, x - 4, y - 5), fill='#e2abb5')
    draw_comet_mark(draw, x - 1, y - 8)
    draw.line((x - 3, y - 1, x + 3, y - 1), fill='#c5b7ae')
    draw.ellipse((x - 4, y - 18, x + 4, y - 14), fill='#949c98')
    draw.ellipse((x - 4, y - 18, x + 4, y - 15), fill='#d9d9cb')
    draw.line((x - 3, y - 14, x + 3, y - 14), fill='#a8aaa3')
    draw.line((x - 1, y - 17, x + 1, y - 17), fill='#89918e')
    draw.point((x, y - 16), fill='#afb8ae')


def draw_empty_can(draw):
    x, y = project(69, 4)
    draw.ellipse((x - 7, y - 3, x + 10, y + 1), fill='#b49a84')
    draw.ellipse((x - 6, y - 3, x + 5, y), fill='#a88e7d')
    # The side is dented; the near end shows the open tab against the silver lid.
    draw.polygon(((x - 8, y - 6), (x - 5, y - 9), (x - 1, y - 9),
                  (x + 4, y - 12), (x + 7, y - 12), (x + 9, y - 9),
                  (x + 9, y - 6), (x + 7, y - 4), (x + 2, y - 3),
                  (x, y - 4), (x - 4, y - 1), (x - 6, y - 1)), fill='#ad7c8d')
    draw.polygon(((x - 6, y - 8), (x - 2, y - 9), (x, y - 8),
                  (x + 4, y - 10), (x + 6, y - 11), (x + 8, y - 9),
                  (x + 7, y - 7), (x + 1, y - 5), (x - 4, y - 3)), fill='#c6909f')
    draw.line(((x + 6, y - 12), (x + 8, y - 11), (x + 9, y - 9),
               (x + 9, y - 7)), fill='#c3b7ac')
    draw_comet_mark(draw, x + 2, y - 7, sideways=True)
    draw.ellipse((x - 9, y - 8, x - 4, y - 1), fill='#a2a59c')
    draw.ellipse((x - 9, y - 8, x - 5, y - 2), fill='#d9d5c4')
    draw.line(((x - 8, y - 6), (x - 7, y - 6), (x - 7, y - 4)), fill='#737970')
    draw.point((x - 6, y - 4), fill='#a6aaa0')


def draw_phone_tripod(draw):
    # A low stand in front of the rabbit. The nearest leg comes towards the viewer.
    x, depth = 62, -64
    hub_height = 30
    cx, hub = project(x, depth, hub_height)
    feet = [project(x + dx, depth + dd) for dx, dd in ((-10, 11), (15, 1), (-5, -12))]
    cast = project(x + SUN_X * hub_height, depth + SUN_DEPTH * hub_height)
    for fx, fy in feet:
        draw.line(((fx, fy), cast), fill=(105, 83, 73, 53), width=2)
        draw.rectangle((fx - 1, fy, fx + 3, fy + 1), fill='#ad9986')

    rubber, shade, metal, light = '#706d70', '#858286', '#a5a1a1', '#cbc7c0'
    for fx, fy in feet:
        # Slim aluminium tubes, with a collar at each telescoping joint.
        for offset, color in ((1, shade), (0, metal), (-1, light)):
            draw.line((cx + offset, hub, fx + offset, fy - 1), fill=color)
        jx, jy = round(cx + .57 * (fx - cx)), round(hub + .57 * (fy - hub))
        draw.rectangle((jx - 1, jy, jx + 1, jy + 1), fill=shade)
        draw.rectangle((fx - 1, fy - 2, fx + 1, fy), fill=rubber)

    def part(left, top, right, bottom, color):
        draw.rectangle((cx + left, hub + top, cx + right, hub + bottom), fill=color)

    part(-1, -21, 1, -2, metal)
    part(-1, -20, -1, -3, light)
    part(1, -21, 1, -2, shade)
    part(-2, -9, 2, -7, shade)
    part(-3, -3, 3, 1, shade)
    part(-3, -3, 1, -2, metal)
    part(-1, 0, 1, 2, rubber)
    part(-2, -22, 2, -19, rubber)
    part(-3, -24, 2, -21, shade)
    part(-2, -24, 1, -23, light)
    part(3, -23, 4, -22, rubber)

    # Empty spring mount. Leave daylight between the two padded jaws.
    for left, top in ((-7, -26), (-2, -27), (3, -28)):
        part(left, top, left + 4, top + 2, shade)
        part(left, top, left + 4, top, light)
        part(left, top + 1, left + 4, top + 1, metal)
    for left, top, pad in ((-8, -33, -6), (6, -35, 6)):
        part(left, top, left + 2, top + 8, shade)
        part(left, top, left + 1, top + 6, metal)
        part(pad, top + 1, pad, top + 6, rubber)
        part(left, top, left + 2, top, light)
        tip = -5 if pad < 0 else 5
        part(tip, top + 1, tip, top + 2, rubber)


def draw_foreground(draw):
    draw_laptop_screen(draw)
    draw_table_clutter(draw)
    draw_desk_can(draw)
    draw_foreground_heap(draw)
    draw_floor_belongings(draw)
    draw_empty_can(draw)
    draw_floor_plush(draw)
    draw_phone_tripod(draw)


def home_desk_layers():
    room = Image.new('RGB', ROOM_SIZE, WALL)
    draw = ImageDraw.Draw(room, 'RGBA')
    draw_floor(draw)
    draw_table_shadow(room)
    draw_room(draw)
    draw_sill_clutter(draw)
    draw_hanging_clothes(draw)
    box(draw, 40, 104, 87, 145, 0, 5, ('#a2a0ab', '#b4adba', '#d0c6c8'))
    surface(draw, 44, 107, 83, 139, 5, '#c4b9c0')
    draw_laundry_basket(draw)
    draw_bedding(draw)
    draw_bedside_pile(draw)
    draw_bed_plush(draw)
    draw_floor_clutter(draw)
    draw_low_table(draw)
    draw_laptop_base(draw)

    foreground = Image.new('RGBA', FRONT_SIZE)
    draw_foreground(ImageDraw.Draw(foreground))
    return room, foreground


def plain_home_room():
    room = Image.new('RGB', ROOM_SIZE, WALL)
    draw = ImageDraw.Draw(room, 'RGBA')
    draw_floor(draw, furnished=False)
    draw_table_shadow(room)
    draw_room(draw, furnished=False)
    draw_low_table(draw)
    draw_laptop_base(draw)
    draw_laptop_screen(draw)
    return room
