"""Bake the breakables from the street kit. Run: python3 tools/art/smash.py public"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

root = Path(sys.argv[1])
rng = np.random.default_rng(42)
size = 256
y, x = np.indices((size, size)) / size


def image(a):
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))


def noise(w, h):
    data = rng.standard_normal((h, w)).astype('float32')
    return np.asarray(Image.fromarray(data).resize((size, size), Image.Resampling.BICUBIC))


def texture(name):
    return Image.open(root / (name + '.webp')).convert('RGB')


def layer(name):
    a = np.asarray(texture(name).convert('L').resize((size, size)), dtype=float)
    return (a - a.mean()) / max(1, a.std())


def blend(a, b, weight):
    f = np.clip(weight, 0, 1)[:, :, None]
    return np.array(a) * (1 - f) + np.array(b) * f


def patina(base, grain):
    return image(np.array(base) * np.maximum(.25, grain[:, :, None]))


grit = noise(256, 256)
soot = layer('basalt')
chips = layer('kit-plaster')
rust = layer('kit-rust')
dust = noise(10, 8)

# Wheel-thrown clay with an uneven slip band and hand-painted rice triangles.
clay = Image.new('RGB', (size, size), '#b9512e')
brush = ImageDraw.Draw(clay)
for h, width, ink in [(12, 7, '#783919'), (16, 3, '#f2b05c'), (29, 3, '#81331b'),
                      (42, 5, '#ebba78'), (101, 3, '#832e1b'), (110, 3, '#f4c384'),
                      (150, 3, '#f4c384'), (157, 6, '#84351d'), (213, 5, '#82311e')]:
    brush.line([(i, h + 1.3 * np.sin(.049 * i + h)) for i in range(256)], ink, width)
for i in range(0, 256, 16):
    v = int(rng.integers(116, 121))
    brush.line([(i, 144), (i+8, v), (i+16, 144)], '#ffdb92', 2)
    brush.ellipse((i+6, 133, i+10, 140), fill='#81301b')
for start in [13, 97, 168]:
    pts = [(start + int(rng.integers(-4, 5)), h) for h in range(16, int(rng.integers(66, 172)), 15)]
    brush.line(pts, '#552114', 1)
clay = patina(clay, .97 + .07*soot + .06*grit + .07*dust + .055*noise(2, 169) - .28*y**4)

# The stripes wobble longitudinally and close up at the stem.
wave = np.cos(2*np.pi*(9*x + .12*noise(7, 5) + .05*noise(48, 20) + .023*grit))
rind = blend([35, 76, 32], [152, 178, 66], .36 + .7*wave + .1*soot)
rind = blend(rind, [223, 176, 78], .62 - 13*((x-.36)**2 + (y-.77)**2))
melon = patina(rind, .94 + .12*chips + .06*grit + .08*noise(24, 12) - .33*y**7)

# Stencilled water drops; repeat around the tank so it can turn in the scene.
drum = Image.new('RGB', (size, size), '#237781')
brush = ImageDraw.Draw(drum)
for h, width, ink in [(19, 9, '#17444c'), (48, 6, '#d59c45'), (58, 3, '#eddfaa'),
                      (191, 4, '#eddfaa'), (201, 7, '#dd9937'), (235, 9, '#133f44')]:
    brush.line((0, h, 255, h), ink, width)
for i in (32, 96, 160, 224):
    brush.polygon([(i, 83), (i+10, 132), (i-10, 132)], '#eedfb7')
    brush.ellipse((i-10, 110, i+10, 166), '#eedfb7')
    brush.arc((i-7, 121, i+7, 157), 12, 105, '#27737a', 2)
wear = -rust + .27*grit + 1.2*y**4 + .15*noise(60, 6)
drum = patina(blend(drum, [122, 63, 32], (wear-1.53)*2.8), .95 + .09*grit + .09*chips + .06*dust)

reed = x*32 + .033*noise(8, 12)
weft = y*18 + .056*noise(8, 4)
weave = np.cos(reed*np.pi)*np.cos(weft*np.pi)
wicker = patina([179, 116, 56], .78 + .33*weave + .14*np.sin(weft*6.28) + .12*grit)
bamboo = patina([185, 158, 73], .9 + .17*noise(38, 3) + .12*noise(104, 7) + .12*soot + .06*grit)
rope = patina([198, 156, 92], .74 + .23*np.sin(2*np.pi*(26*x+2*y)) + .16*noise(140, 10) + .11*grit)
brass = patina([194, 127, 54], .89 + .16*rust + .11*grit + .07*noise(3, 120))
powder = patina([231, 228, 216], .93 + .11*soot + .12*noise(50, 31) + .17*grit)

# Reuse the timber on the existing carts. Nail heads are baked into each batten.
board = texture('plank').resize((size, size))
plank = patina(board, 1.49 + .16*dust + .13*soot)
trim = image(blend(plank, [208, 146, 56], .84 + .26*chips - .2*grit))
brush = ImageDraw.Draw(trim)
for i in (12, 128, 244):
    brush.ellipse((i-5, 98, i+5, 171), '#502d19')
    brush.ellipse((i-3, 100, i+3, 146), '#b79a6c')
trim = patina(trim, .92 + .11*rust + .08*grit - .18*(np.abs(y-.5)>.42))
metal = patina([196, 192, 183], .95 + .18*rust + .11*chips + .08*grit)
garland = texture('marigold')
petals = ImageOps.fit(garland.crop((24, 28, 120, 125)), (size, size)).convert('L')
flower = ImageOps.autocontrast(petals, cutoff=1).point(lambda p: 113 + p*.55).convert('RGB')

# Order matches propTile in materials.ts. Replicate 6 px around each UV island.
atlas = Image.new('RGB', (4*size, 3*size))
for i, tile in enumerate((clay, melon, drum, wicker, bamboo, rope, brass, powder, plank, trim, metal, flower)):
    inner = tile.resize((244, 244), Image.Resampling.LANCZOS)
    atlas.paste(Image.fromarray(np.pad(np.asarray(inner), ((6, 6), (6, 6), (0, 0)), 'edge')),
                (i % 4 * size, i // 4 * size))
atlas.resize((768, 576), Image.Resampling.LANCZOS).save(root / 'kit-smash.webp', quality=74, method=6)
