"""Pack the runtime textures. usage: textures.py WORK REPO/public"""
import sys, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
W, P = sys.argv[1:3]; ph = lambda n, k='Diffuse': Image.open(f'{W}/raw/ph/{n}/{k}.jpg').convert('RGB')
os.makedirs(f'{P}/start', exist_ok=True); made = []
def save(im, name, small, q=80, sq=66):
    im.save(f'{P}/{name}.webp', quality=q, method=6, alpha_quality=100); s = im.resize(small, Image.LANCZOS)
    if name == 'kit-walls': s.putalpha(im.getchannel('A').resize(small, Image.NEAREST))
    s.save(f'{P}/start/{name}.webp', quality=sq, method=6, alpha_quality=100)
    made.append((name, im.size, os.path.getsize(f'{P}/{name}.webp') // 1024, os.path.getsize(f'{P}/start/{name}.webp') // 1024))

# Skies. Four carried painted squiggles along the bottom edge; trim that strip.
for n in ('delhi', 'highway', 'baoli', 'chambal', 'indore', 'narmada', 'shivalik'):
    im = Image.open(f'{W}/art/sky/{n}.jpg').convert('RGB')
    if n in ('highway', 'baoli', 'indore', 'narmada'): im = im.crop((0, 0, 2016, 800)).resize((2016, 864), Image.LANCZOS)
    save(im, f'sky-{n}', (1008, 432), 82, 62)

# Wall atlas. The regions match the UV constants in structures.py.
wall = Image.new('RGB', (2048, 2048), (92, 84, 72))
def put(im, box): wall.paste(im.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
src = {n: Image.open(f'{W}/art/wall/{n}.jpg').convert('RGB') for n in ('flats', 'bazaar', 'office', 'shops', 'steps', 'station')}
b = src['bazaar']; patch = b.crop((330, 470, 460, 560)); mask = Image.new('L', patch.size, 0); ImageDraw.Draw(mask).ellipse((12, 10, 118, 80), fill=255); mask = mask.filter(ImageFilter.GaussianBlur(9))
b.paste(patch, (446, 480), mask); b.paste(b.crop((0, 700, 56, 800)), (0, 770))
put(src['flats'].crop((22, 20, 1002, 990)), (0, 0, 1024, 1024)); put(b, (1024, 0, 2048, 1024)); put(src['office'].crop((10, 14, 1014, 1010)), (0, 1024, 1024, 2048))
put(src['shops'].crop((14, 330, 1010, 822)), (1030, 1150, 2042, 1540)); put(src['station'], (1024, 1536, 1536, 2048)); put(src['steps'], (1536, 1536, 2048, 2048))
wall = ImageEnhance.Brightness(wall).enhance(1.12)
r2 = random.Random(8); glass = Image.new('L', wall.size, 255); g = ImageDraw.Draw(glass)
def panes(x0, y0, x1, y1, rects):   # Fractions of one picture; the alpha of each pane is its number, solid wall stays opaque.
    for a, b, c, d in rects: g.rectangle((x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, x0 + (x1 - x0) * c, y0 + (y1 - y0) * d), fill=r2.randrange(9) * 25 + 6)
panes(0, 0, 1024, 1024, [(x, y, x + w, y + .066) for y in (.125, .315, .505, .7, .885) for x, w in ((.2, .06), (.405, .055), (.53, .055), (.735, .06))])
panes(1024, 0, 2048, 1024, [(x, y, x + .15, y + h) for x in (.09, .425, .765) for y, h in ((.14, .055), (.215, .19))] + [(x, .645, x + .25, .663) for x in (.07, .35, .69)])
panes(0, 1024, 1024, 2048, [(.012 + c * .0853, .085 + r * .098, .012 + c * .0853 + .066, .085 + r * .098 + .052) for r in range(9) for c in range(12) if (r * 5 + c * 3) % 4])
panes(1024, 1536, 1536, 2048, [(x, y, x + .13, y + .3) for x in (.12, .43, .73) for y in (.15, .62)])
wall.putalpha(glass); save(wall, 'kit-walls', (1024, 1024), 78, 60)

# Prop atlas: one baked tile per scanned model, in the slots listed in assemble.py.
props = Image.new('RGB', (2048, 2048), (60, 52, 44))
for n, (x, y, s) in {'truck': (0, 0, 1024), 'auto': (1024, 0, 512), 'tuk': (1536, 0, 512), 'ambassador': (1024, 512, 512),
                     'coach': (0, 1024, 512), 'house': (512, 1024, 512), 'paan': (1024, 1024, 512)}.items():
    props.paste(Image.open(f'{W}/kit/{n}.png').convert('RGB').resize((s, s), Image.LANCZOS), (x, y))
save(ImageEnhance.Brightness(props).enhance(1.22), 'kit-props', (1024, 1024), 82, 64)
save(Image.open(f'{W}/art/signs.png').convert('RGB'), 'kit-signs', (512, 512), 82, 62)
tree = Image.open(f'{W}/art/banyan.png').convert('RGBA'); tree = tree.crop(tree.getchannel('A').getbbox()).resize((1024, 980), Image.LANCZOS)
rgb = ImageEnhance.Color(ImageEnhance.Brightness(tree.convert('RGB')).enhance(1.05)).enhance(.78); tree = Image.merge('RGBA', (*rgb.split(), tree.getchannel('A'))); save(tree, 'banyan', (512, 490), 80, 62)

def grime(im, amount=.35, seed='concrete_wall_004'):
    g = ph(seed).convert('L').resize(im.size); lo, hi = g.getextrema(); g = g.point(lambda v: int(255 * (1 - amount) + amount * 255 * (v - lo) / max(1, hi - lo)))
    return ImageChops.multiply(im, Image.merge('RGB', (g, g, g)))
for n, s, k in (('concrete', 'cracked_concrete', 1.05), ('rust', 'rusty_metal_02', .62), ('plaster', 'damaged_plaster', .92), ('brick', 'brick_wall_10', 1.25), ('stone', 'sandstone_blocks_05', .92)):
    base = Image.blend(ph('concrete_wall_004'), ph(s), .3) if n == 'concrete' else ph(s)
    save(ImageEnhance.Brightness(grime(base)).enhance(k).resize((512, 512), Image.LANCZOS), f'kit-{n}', (256, 256), 78, 60)

# Road surfaces, one per chapter. Lane paint and broken edges are drawn by the trail shader.
def road(name, base, k=1.0, tint=(1, 1, 1), over=None):
    im = ph(base)
    if over: im = Image.blend(im, ph(over[0]), over[1])
    im = Image.merge('RGB', [c.point(lambda v, t=t: min(255, int(v * t * k))) for c, t in zip(grime(im, .25).split(), tint)]); save(im, f'road-{name}', (512, 512), 78, 60)
road('delhi', 'asphalt_02', 1.15, (1, 1.02, 1.06)); road('highway', 'asphalt_02', 1.35, (1.12, 1.03, .9), ('gravel_road', .22))
road('baoli', 'old_sandstone_02', 1.05, (1, 1, .95), ('sandstone_blocks_05', .45)); road('chambal', 'gravel_floor_02', .72, (1.12, 1, .84), ('gravel_road', .25))
road('indore', 'brick_pavement_03', 1.05, (1.06, 1, .96)); road('narmada', 'damp_sand', 1.1, (1.04, 1.05, 1.05), ('gravel_floor_02', .3)); road('shivalik', 'gravel_road', 1.05, (1, .98, .92), ('asphalt_02', .5))

# Night lights for the new foothill panorama: R lit windows, G open sky, B keeps the NASA Moon.
old = Image.open(f'{P}/valley-lights.webp').convert('RGB'); sky = Image.open(f'{W}/art/sky/shivalik.jpg').convert('RGB'); r = random.Random(4)
m = sky.convert('L').filter(ImageFilter.GaussianBlur(3)); clear = Image.new('L', sky.size, 0); px, cp = m.load(), clear.load()
for x in range(sky.width):
    for y in range(int(sky.height * .5)):
        if px[x, y] < 104: break
        cp[x, y] = 255
clear = clear.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(2)); lamp = Image.new('L', sky.size, 0); d = ImageDraw.Draw(lamp)
for x0, y0, x1, y1, n in ((458, 196, 508, 236, 7), (520, 182, 580, 214, 8), (600, 176, 652, 200, 7), (708, 170, 820, 236, 16), (806, 222, 944, 298, 18), (678, 262, 800, 336, 14), (508, 292, 688, 360, 12), (372, 36, 440, 60, 6), (180, 150, 330, 215, 9)):
    for _ in range(n):
        x, y = r.uniform(x0, x1) * 2.1, r.uniform(y0, y1) * 2.1; s = r.uniform(1.4, 3.4); d.rectangle((x - s, y - s, x + s, y + s * 1.2), fill=r.randint(150, 255))
lamp = ImageChops.lighter(lamp, lamp.filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, v * 3)))
Image.merge('RGB', (lamp, clear, old.getchannel('B'))).save(f'{P}/valley-lights.webp', quality=88, method=6)
for row in made: print(*row)
print('total full KB', sum(m[2] for m in made), 'start KB', sum(m[3] for m in made))
