"""Dress each registered player pose with the coats from the profile portraits.

Markings are drawn in whole pixels in the local coordinates of each moving part.
Only fur is repainted, so tears, glasses, tissue, phone and porcelain keep their layers.
"""
from itertools import groupby
from pathlib import Path
import re
from xml.etree import ElementTree as ET

from PIL import Image, ImageChops, ImageDraw
from draw_pixel_animals import GUIDE_CATS

ART = Path(__file__).resolve().parents[1] / 'public/art/player'
SVG = '{http://www.w3.org/2000/svg}'
ET.register_namespace('', SVG[1:-1])

# Inclusive rectangles aligned to the bridge of the nose in each expression.
FACE_ORIGIN = {4: (4, 6), 6: (20, 11)}
SMOKE_FACE = ((0,-2,3,3), (13,-2,20,3), (16,4,20,6), (17,8,21,13), (15,12,17,14))
CALICO_LEFT = ((-2,-2,5,6), (-2,7,4,8), (-2,9,2,11), (0,12,3,13))
CALICO_RIGHT = ((12,-2,22,4), (15,5,22,9), (16,10,22,12), (15,12,19,13))
TUXEDO_BLAZE = ((8,6,9,8), (8,9,10,10), (5,11,13,13), (6,14,12,15))
TUXEDO_FACE_ORIGIN = {4: (3,5), 6: (23,12)}
TUXEDO_BODY = {
    1: ((2,18,6,21), (7,19,10,21)),
    2: ((4,5,9,9), (4,10,7,11), (2,18,6,21), (7,19,10,21)),
    3: ((1,15,10,17), (19,16,22,17)),
    4: ((1,34,9,37), (11,34,19,37)),
    5: ((0,14,4,17), (28,15,35,17)),
    6: ((11,33,16,37), (25,33,31,37), (25,23,29,26)),
}
TUXEDO_PAWS = {'gripping-paw': ((25,16,31,21),), 'wiping-paw': ((4,17,10,21),)}
# Place the shoulder patch and the dark rump/tail patch on each body's own grid.
CALICO_BODY = {
    1: (((13,5,18,9), (14,10,20,11), (16,12,20,12)), ((19,15,23,18), (21,5,27,8))),
    2: (((13,5,18,9), (14,10,20,11), (16,12,20,12)), ((19,15,23,18), (25,9,28,13))),
    3: (((13,3,20,6), (14,7,18,8)), ((23,7,30,10), (25,11,30,13))),
    4: (((4,24,10,29), (5,30,9,31)), ((0,31,5,35), (2,35,6,36))),
    5: (((12,2,18,5), (14,6,19,7)), ((4,8,10,11), (3,12,8,13))),
    6: (((11,5,18,10), (10,10,17,12), (12,13,15,14)), ((0,24,5,31), (0,30,4,33), (23,16,28,19))),
}

# The reclining head uses the full seat grid so its markings follow the tilted ears.
LOUNGING_FACE = {
    'smoke': (((18,5,21,9),(29,10,34,15),(28,16,33,21)),),
    'calico': (((15,5,19,19),(19,5,21,9)), ((29,10,34,21),(27,15,30,18))),
    'tuxedo': (((20,14,23,20),(23,13,24,17),(22,19,26,21)),),
}
TUXEDO_HOME_PAWS = {
    'lounging-body': ((3,25,8,29),(18,21,22,24)),
    'lounging-phone': ((3,26,7,28),),
    'lounging-far-arm': ((24,20,27,22),),
    'supporting-paw': ((8,26,11,28),),
    'scrolling-paw': ((7,22,10,25),),
    'tapping-paw': ((8,23,11,25),),
}
CALICO_RECLINING_BODY = (
    ((12,27,16,31),(17,26,19,29)),
    ((27,19,32,26),(26,25,29,28)),
)
HOME_TONES = {
    'smoke': {'#D8AA76':'#82949f', '#EBC898':'#a7b4ba', '#D19D76':'#71828c'},
    'calico': {'#D8AA76':'#e1c8a9', '#EBC898':'#f4e3cc', '#D19D76':'#c39275'},
    'tuxedo': {'#D8AA76':'#525d64', '#EBC898':'#6b747a', '#D19D76':'#69585c'},
}


def silhouette(commands):
    """Sample pixel centres, as SVG fills exclude the far edge of a rectangle."""
    mask = Image.new('1', (96, 96))
    draw = ImageDraw.Draw(mask)
    x = y = 0
    for op, args in re.findall(r'([mMhHvVzZ])([^mMhHvVzZ]*)', commands):
        values = [int(n) for n in re.findall(r'-?\d+', args)]
        if op.upper() == 'M':
            x, y = values
            points = []
        elif op.upper() == 'H':
            x = values[0] + (x if op == 'h' else 0)
        elif op.upper() == 'V':
            y = values[0] + (y if op == 'v' else 0)
        else:
            draw.polygon(points, fill=1)
            continue
        points.append((2*x, 2*y))
    return mask.resize((48, 48), Image.Resampling.NEAREST)


def patches(shape, rectangles, offset, color):
    mask = Image.new('1', shape.size)
    draw = ImageDraw.Draw(mask)
    dx, dy = offset
    for x1,y1,x2,y2 in rectangles:
        draw.rectangle((x1+dx, y1+dy, x2+dx, y2+dy), fill=1)
    mask = ImageChops.logical_and(mask, shape)
    # Merge adjacent rows with the same run into one rectangular path.
    runs = {}
    for y in range(mask.height):
        for _, pixels in groupby(enumerate(x for x in range(mask.width) if mask.getpixel((x,y))), lambda pair:pair[1]-pair[0]):
            row = [x for _,x in pixels]
            runs.setdefault((row[0],len(row)), []).append(y)
    commands = []
    for (x,width), rows in runs.items():
        for _,chunk in groupby(enumerate(rows),lambda pair:pair[1]-pair[0]):
            ys = [y for _,y in chunk]
            commands.append(f'M{x} {ys[0]}h{width}v{len(ys)}h-{width}Z')
    if commands:
        return ET.Element(SVG+'path', {'fill':color, 'd':' '.join(commands)})


def markings(number, part, coat):
    name, ident = part.get('data-part'), part.get('id')
    calico = coat.pattern == 'calico'
    if name in ('head', 'eyelids'):
        if ident == 'lounging-head':
            colors = {
                'smoke': (coat.shade,),
                'calico': (coat.shade, coat.muzzle),
                'tuxedo': (coat.muzzle,),
            }[coat.pattern]
            return zip(LOUNGING_FACE[coat.pattern], colors), (0,0)
        if coat.pattern == 'tuxedo':
            return [(TUXEDO_BLAZE, coat.muzzle)], TUXEDO_FACE_ORIGIN.get(number, (0,0))
        marks = [(CALICO_LEFT,coat.shade),(CALICO_RIGHT,coat.muzzle)] if calico else [(SMOKE_FACE,coat.shade)]
        return marks, FACE_ORIGIN.get(number, (0,0))
    if coat.pattern == 'tuxedo':
        rects = TUXEDO_BODY[number] if name == 'body' else TUXEDO_PAWS[name]
        return [(TUXEDO_HOME_PAWS.get(ident, rects),coat.muzzle)], (0,0)
    if calico and name == 'body':
        shoulder, rump = CALICO_RECLINING_BODY if ident == 'lounging-body' else CALICO_BODY[number]
        return [(shoulder,coat.shade), (rump,coat.muzzle)], (0,0)
    if calico and name == 'gripping-paw':
        return [(((23,16,32,19),),coat.shade)], (0,0)
    return [], (0,0)


def fur_paths(part):
    for child in part:
        if child.tag == SVG+'path':
            yield part, child
        elif child.get('opacity') == 'var(--home-idle-tail,1)' and not child.get('data-part'):
            # The tail is hidden during the reaction. Its patches must stay in the same group.
            for path in child.findall(SVG+'path'):
                yield child, path


def draw_pose(number, coat):
    root = ET.parse(ART/f'pose-{number}.svg')
    calico, tuxedo = coat.pattern == 'calico', coat.pattern == 'tuxedo'
    tones = HOME_TONES[coat.pattern]
    for part in root.iter(SVG+'g'):
        name = part.get('data-part')
        if name not in ('head', 'body', 'gripping-paw', 'wiping-paw', 'eyelids', 'brow', 'teeth'):
            continue
        paths = list(fur_paths(part))
        muzzle = next((path for _, path in paths if path.get('fill') == '#F1D4A2'),None)
        eyes = next((path for _, path in paths if path.get('fill') == '#423633'),None)
        for layer, path in paths:
            fill = path.get('fill')
            if fill == '#AC8059':
                if name == 'head':
                    layer.remove(path)  # Cheeks and ears have coat-specific markings.
                else:
                    path.set('fill', coat.shade)
            elif name == 'brow' and fill == '#956752':
                path.set('fill', coat.shade)
            elif fill in tones:
                path.set('fill', tones[fill])
            elif fill == '#F1D4A2':
                tooth = name == 'teeth' or (name == 'head' and path is not muzzle)
                path.set('fill', '#f4e7d3' if calico or tooth else coat.muzzle)
            elif fill == '#C3986B':
                path.set('fill', '#c4ae96' if calico else coat.shade if tuxedo else '#70828d')
            elif tuxedo and path is eyes and ((number in (2,4) and name in ('head','eyelids'))
                                              or part.get('id') == 'home-adjust'):
                path.set('fill', coat.eyes)
            elif tuxedo and fill == '#484C46':
                path.set('fill', '#252b2c')
            elif fill == '#DBB27E':
                path.set('fill', coat.coat)
                marks, origin = markings(number, part, coat)
                if marks:
                    shape = silhouette(path.get('d'))
                    at = list(layer).index(path)+1
                    for rects, color in marks:
                        mark = patches(shape, rects, origin, color)
                        if mark is not None:
                            layer.insert(at,mark)
                            at += 1
    return root


if __name__ == '__main__':
    for ident in ('avatar-1','avatar-2','avatar-3'):
        coat = GUIDE_CATS[ident]
        out = ART/coat.pattern
        out.mkdir(exist_ok=True)
        for number in range(1,7):
            root = draw_pose(number,coat)
            # Keep one element per line without indentation in the served sprite.
            ET.indent(root, space='')
            root.write(out/f'pose-{number}.svg', encoding='utf-8')
