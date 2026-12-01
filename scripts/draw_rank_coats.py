"""Build transparent, pixel-aligned coat layers for occupants of the ranking painting."""
from pathlib import Path
from json import dumps
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[1] / "public/art/pixel"

# Each outline follows exposed fur in the original 144 × 216 painting. The
# source palette inside it supplies the shading; dark facial ink stays visible.
SEATS = [
    ([(16,68),(21,62),(29,60),(38,53),(38,68),(37,77),(35,84),(29,85),(26,79),(20,76),(16,73)], []),
    ([(59,64),(66,57),(71,56),(74,59),(79,56),(85,60),(85,72),(82,76),(76,78),(69,78),(62,74),(59,71)], []),
    ([(90,58),(96,59),(101,63),(102,54),(106,55),(112,63),(113,70),(111,75),(104,80),(100,80),(96,77),(95,72),(91,65)], []),
    ([(39,83),(42,76),(51,70),(54,72),(54,77),(59,74),(63,71),(64,84),(63,91),(60,96),(54,98),(54,103),(49,103),(49,98),(44,96),(40,92)], []),
    ([(76,86),(78,76),(84,80),(94,80),(100,83),(102,91),(105,96),(102,101),(97,104),(83,104),(78,101),(76,97)], [[(83,106),(88,104),(94,105),(97,109),(94,113),(90,113),(88,110),(85,114),(83,114)]]),
    ([(111,88),(111,83),(117,86),(118,79),(122,82),(124,86),(131,87),(132,92),(129,99),(124,103),(119,102),(113,98)], []),
    ([(17,96),(21,91),(27,86),(31,85),(31,92),(36,89),(39,89),(39,98),(36,103),(34,107),(31,109),(25,108),(19,104),(17,100)], [[(25,111),(29,110),(32,111),(34,109),(38,110),(38,114),(30,114),(25,115)]]),
    ([(6,122),(12,118),(19,113),(21,116),(25,117),(27,117),(25,123),(27,128),(26,133),(22,135),(17,136),(11,132),(6,128)], []),
    ([(94,120),(96,107),(100,107),(105,112),(108,104),(112,104),(120,112),(126,118),(126,125),(121,130),(115,133),(109,135),(103,133),(97,131),(94,126)], [
        [(105,133),(113,133),(112,136),(107,141),(103,144),(100,144),(101,138)],
        [(87,144),(93,141),(101,141),(99,146),(94,151),(86,151)],
        [(111,150),(116,146),(122,146),(125,149),(125,153),(119,152),(118,156),(112,157)],
        [(72,174),(76,169),(78,167),(81,167),(82,172),(79,178),(77,182),(74,185),(69,186),(65,185),(67,181)],
        [(90,181),(97,180),(98,182),(97,189),(94,194),(92,197),(85,196),(85,192),(90,190)]]),
    ([(38,136),(40,131),(51,122),(57,122),(56,130),(61,127),(68,126),(67,131),(65,135),(65,140),(63,147),(61,151),(52,152),(47,150),(42,146),(38,142)], [
        [(54,174),(57,173),(62,176),(66,179),(66,183),(62,184),(57,181),(52,178)]]),
]

# Warm, muted versions of the portrait palettes for the indoor painting.
# The first three ramps follow left, center and right patches; the last is the muzzle.
COATS = [
    [('967150','c99968','deba89')]*3 + [('b99a74','dfbf93','ead2ab')],
    [('58616a','7b8385','9da2a0')]*3 + [('88897e','acac9d','c3c2ad')],
    [('926648','b08460','c89973'),('b09b80','d7c1a1','e6d2b6'),('585058','73676a','918286'),('bba487','d7c1a1','e6d2b6')],
    [('363b3d','47494a','5a5752')]*3 + [('ad9f87','cbbc9f','e3d4b7')],
]
INK = {'49312c','51332e','553b32'}
# Keep garments, frame timbers, foliage and gaps out of the fur masks.
EXCLUDE = [
    {'7f8262','858564','a4946e','66513e'}, {'7f8262','858564','a4946e','65463a','624439'},
    {'7f8262','858564','a4946e','c48458'}, set(), {'a04340','6c3532'}, {'9e413f','6c3532'},
    {'66513e','8f7e62','9e413f'}, {'66513e','876c4f','67473b'},
    {'9e413f','a04340','6c3532','654539','65463a','67473b','624439','604136','77493a','664a3d','5e3e34'},
    {'654539','65463a','67473b','624439','604136','664a3d','e0b891','dfbd99','dbb793'},
]


def sprite(source, index, head, paws):
    mask = Image.new('1', source.size)
    draw = ImageDraw.Draw(mask)
    draw.polygon(head, fill=1)
    for paw in paws:
        draw.polygon(paw, fill=1)
    x0, y0 = map(min, zip(*head))
    x1, y1 = map(max, zip(*head))
    bounds = mask.getbbox()
    blocked = INK | EXCLUDE[index]
    pixels = {}
    for y in range(bounds[1], bounds[3]):
        for x in range(bounds[0], bounds[2]):
            if not mask.getpixel((x,y)):
                continue
            r,g,b = source.getpixel((x,y))
            if ('%02x%02x%02x' % (r,g,b)) in blocked:
                continue
            pixels[x,y] = (r*3+g*6+b)/10
    shades = sorted(set(pixels.values()))
    shadow, light = shades[len(shades)//3], shades[len(shades)*2//3]
    variants = []
    for skin,ramps in enumerate(COATS):
        layer = Image.new('RGBA', (bounds[2]-bounds[0], bounds[3]-bounds[1]))
        for (x,y), luma in pixels.items():
            nx,ny = (x-x0)/(x1-x0), (y-y0)/(y1-y0)
            if ny > 1 or (.63 < ny and .23 < nx < .76) or (skin == 3 and .33 < ny < .68 and .43 < nx < .56):
                patch = 3
            elif nx < .36+(ny//.16 % 2)*.06:
                patch = 0
            elif nx > .62+(ny//.21 % 2)*.08:
                patch = 2
            else:
                patch = 1
            shade = 0 if luma < shadow else 1 if luma < light else 2
            color = bytes.fromhex(ramps[patch][shade])
            layer.putpixel((x-bounds[0], y-bounds[1]), (*color,255))
        variants.append(layer)
    return bounds, variants


if __name__ == '__main__':
    source = Image.open(ART/'rank-mural.webp').convert('RGB')
    layers = [sprite(source,i,*seat) for i,seat in enumerate(SEATS)]
    width = max(images[0].width for _,images in layers)
    height = sum(images[0].height for _,images in layers)
    atlas = Image.new('RGBA', (width*len(COATS),height))
    cells = []
    top = 0
    for (x,y,_,_),images in layers:
        w,h = images[0].size
        for skin,image in enumerate(images):
            atlas.paste(image,(skin*width,top))
        cells.append([x,y,w,h,top])
        top += h
    atlas.save(ART/'rank-coats.webp',lossless=True,method=6)
    manifest = ART.parents[2]/'src/game/rank-coats.mjs'
    manifest.write_text(
        '// Native pixel coordinates generated by scripts/draw_rank_coats.py.\n'
        f'export const coatColumnWidth={width}, coatSheetHeight={height};\n'
        'export const muralCoatCells=[\n'+''.join('  '+dumps(cell)+',\n' for cell in cells)+'];\n'
    )
