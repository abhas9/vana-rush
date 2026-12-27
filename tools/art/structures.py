"""Buildings and infrastructure made from scratch. Fronts face -Y (towards the road once placed)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
out = sys.argv[sys.argv.index('--') + 1]
reset()
H = .5
# Pictures in the 2048 px wall atlas: u0, v0, u1, v1.
FLATS, BAZAAR, OFFICE = (.012, .515, .488, .985), (.505, .505, .995, .995), (.005, .005, .495, .495)
SHOPS, STATION, STEPS = (.512, .255, .988, .43), (.502, .002, .748, .248), (.752, .002, .998, .248)
wall = lambda r: ('Walls', *r)
part = lambda r, a, b: ('Walls', r[0] + (r[2] - r[0]) * a, r[1], r[0] + (r[2] - r[0]) * b, r[3])
made = []
def done(b, name): made.append(b.object(name))
R = random.Random(11)

def drape(x0, x1, y, top, drop, n, normal=(0, -1, 0)):
    return [((R.uniform(x0, x1), y, top - drop * R.uniform(.25, .6)), normal, R.uniform(1.4, 3), drop * R.uniform(.6, 1.2)) for _ in range(n)]

def tanks(b, z, spots):
    for x, y in spots:
        b.tube((x, y, z), .62, 1.25, 'Dark', 9); b.tube((x, y, z + 1.25), .62, .28, 'Dark', 9, top=.2)

# Government flats: a picture on the wall, real balconies and tanks in front of it.
b = Build(); w, d, h = 14, 9, 14.6
b.box((0, 0, h / 2), (w, d, h), 'Concrete', fronts={'-y': wall(FLATS), '+x': part(FLATS, .02, .62), '-x': part(FLATS, .4, 1), '+y': wall(FLATS)}, skip=('-z',))
for i, v in enumerate((.19, .385, .58, .775)):
    z = v * h; b.box((0, -d / 2 - .45, z), (w - .3, .9, .2), 'Concrete'); b.box((0, -d / 2 - .88, z + .5), (w - .3, .05, .05), 'Rust')
    for k in range(13): b.box((-w / 2 + .5 + k * 1.08, -d / 2 - .88, z + .28), (.045, .045, .5), 'Rust')
b.box((0, 0, h + .3), (w + .5, d + .5, .5), 'Concrete'); tanks(b, h + .5, [(-4.6, 1), (-3.1, 1.6), (4, -1)])
b.beam((2, 0, h + .4), (2.3, 0, h + 3.6), .06, 'Rust'); b.vines(drape(-6, 6, -d / 2 - .95, h, 4.5, 7) + drape(-6, 6, -d / 2 - .95, 8, 3.5, 5), 3); done(b, 'flats')

b = Build(); w, d, h = 15, 13, 32
b.box((0, 0, h / 4), (w, d, h / 2), 'Concrete', fronts={k: wall(OFFICE) for k in ('-y', '+y')} | {'+x': part(OFFICE, 0, .85), '-x': part(OFFICE, .15, 1)}, skip=('-z', '+z'))
b.box((0, 0, h * .75), (w, d, h / 2), 'Concrete', fronts={k: wall(OFFICE) for k in ('-y', '+y')} | {'+x': part(OFFICE, 0, .85), '-x': part(OFFICE, .15, 1)}, skip=('-z',))
b.box((0, 0, h + .4), (w + .6, d + .6, .9), 'Concrete'); b.box((3, 1, h + 2.2), (5, 5, 3), 'Concrete')
for x in (-w / 2, w / 2): b.box((x, -d / 2, h / 2), (.8, .8, h), 'Concrete', skip=('+z', '-z'))
b.vines(drape(-7, 7, -d / 2 - .1, h, 12, 7), 5); done(b, 'office')

b = Build(); w, d, h = 9.6, 8, 10.4
b.box((0, 0, h / 2), (w, d, h), 'Plaster', fronts={'-y': wall(BAZAAR), '+x': part(BAZAAR, 0, .84), '-x': part(BAZAAR, .16, 1)}, skip=('-z',))
z = h * .505
for x in (-3.15, 0, 3.15):   # Wooden jharokha balconies over the shutters.
    b.box((x, -d / 2 - .5, z), (2.3, 1, .16), 'Wood'); b.box((x, -d / 2 - .55, h * .87), (2.6, 1.25, .13), 'Wood', Matrix.Rotation(.16, 4, 'X'))
    for s in (-1.05, 1.05): b.box((x + s, -d / 2 - .92, z + 1.95), (.13, .13, 3.75), 'Wood')
    b.box((x, -d / 2 - .95, z + .92), (2.2, .08, .1), 'Wood')
    for k in range(7): b.box((x - .96 + k * .32, -d / 2 - .95, z + .47), (.055, .055, .85), 'Wood')
b.box((0, -d / 2 - .8, h * .37), (w + .2, 1.7, .07), 'Rust', Matrix.Rotation(.24, 4, 'X')); b.box((0, 0, h + .25), (w + .4, d + .4, .45), 'Plaster')
tanks(b, h + .4, [(-2.6, .6)]); b.vines(drape(-4, 4, -d / 2 - 1.1, h + .4, 3, 5), 7); done(b, 'bazaar')

b = Build(); w, d, h = 13, 5, 4.8
b.box((0, 0, h / 2), (w, d, h), 'Plaster', fronts={'-y': wall(SHOPS)}, skip=('-z',)); b.box((0, -d / 2 - .8, 3.02), (w + .3, 1.8, .14), 'Concrete')
b.vines(drape(-6, 6, -d / 2 - 1.75, 3.6, 1.6, 6) + drape(-6, 6, -d / 2 - .1, 5, 1.6, 4), 9); done(b, 'shops')

b = Build(); w, d, h = 12, 6, 11
b.box((0, 0, h / 2), (w, d, h), 'Brick', fronts={'-y': wall(STATION), '+x': part(STATION, 0, .5), '-x': part(STATION, .5, 1), '+y': wall(STATION)}, skip=('-z',)); b.box((0, 0, h + .25), (w + .7, d + .7, .5), 'Plaster')
for x in (-5.2, 0, 5.2): b.tube((x, -d / 2 - 3.4, 0), .16, 4.6, 'Rust', 8); b.beam((x, -d / 2 - 3.4, 4.1), (x, -d / 2, 5.1), .13, 'Rust')
b.box((0, -d / 2 - 1.9, 4.95), (w + 1, 4.3, .12), 'Rust', Matrix.Rotation(.13, 4, 'X')); b.vines(drape(-5, 5, -d / 2 - 4, 4.8, 2, 6), 13); done(b, 'station')

# One bay of a stepwell: three terraces, each with real flights of stairs crossing the wall.
b = Build(); w = 12
for t in range(3):
    y, z = t * 2.2, t * 3.1
    b.box((0, y + 1.6, z + 1.55), (w, 3.2, 3.1), 'Stone', fronts={'-y': ('Walls', STEPS[0], STEPS[1] + .082 * t, STEPS[2], STEPS[1] + .082 * (t + 1))}, skip=('-z', '+y'))
    for side in (-1, 1):
        for k in range(9): b.box((side * (.35 + k * .62), y - .34, z + 3.1 - (k + .5) * .34 + .1), (.62, .68, .34), 'Stone', skip=('+y',))
b.vines(drape(-5, 5, -.75, 3, 1.6, 3) + drape(-5, 5, 1.45, 6.2, 1.6, 3), 15); done(b, 'terrace')

b = Build()   # Overhead water tank, the skyline of every Indian town.
for k in range(6):
    a = k * math.tau / 6; p = (3.1 * math.cos(a), 3.1 * math.sin(a)); q = (3.1 * math.cos(a + math.tau / 6), 3.1 * math.sin(a + math.tau / 6))
    b.tube((*p, 0), .34, 12.6, 'Concrete', 7, caps=False)
    for z in (4, 8.3, 12.4): b.beam((*p, z), (*q, z), .36, 'Concrete')
b.tube((0, 0, 12.4), 2.4, 1.6, 'Concrete', 18, top=4.5); b.tube((0, 0, 14), 4.5, 4.2, 'Concrete', 18); b.tube((0, 0, 18.2), 4.5, 1.2, 'Concrete', 18, top=.6)
for k in range(18): a = k * math.tau / 18; b.box((4.95 * math.cos(a), 4.95 * math.sin(a), 14.5), (.05, .05, 1), 'Rust')
b.tube((0, 0, 0), .2, 12.5, 'Rust', 6); b.vines([((4.6 * math.cos(a), 4.6 * math.sin(a), 15.4), (math.cos(a), math.sin(a), 0), 2.8, 4.6) for a in (.4, 1.9, 3.1, 4.5, 5.5)], 17); done(b, 'tank')

def lattice(b, h, base, top, w, mat, bays):
    q = lambda k, z: ((base + (top - base) * z / h) * (1 if k in (0, 3) else -1), (base + (top - base) * z / h) * (1 if k < 2 else -1), z)
    z = 0
    for i in range(bays):
        n = h * (1 - (1 - (i + 1) / bays) ** 1.25)
        for k in range(4): b.beam(q(k, z), q(k, n), w * 1.5, mat); b.beam(q(k, z), q((k + 1) % 4, n), w, mat); b.beam(q((k + 1) % 4, n), q(k, n), w, mat)
        z = n
b = Build(); lattice(b, 23, 2.6, .5, .12, 'Rust', 7)
for z, r in ((16, 4.4), (19, 3.8), (22, 3)):
    for s in (-1, 1): b.beam((0, 0, z + .5), (s * r, 0, z), .16, 'Rust'); b.beam((0, 0, z - .5), (s * r, 0, z), .1, 'Rust'); b.tube((s * r, 0, z - 1.1), .12, 1.1, 'Dark', 6)
b.vines([((0, -2, 3), (0, -1, .2), 3.6, 5), ((2, 0, 4), (1, 0, .2), 3, 5)], 19); done(b, 'pylon')
b = Build(); lattice(b, 30, 1.7, .45, .11, 'Rust', 9); b.tube((0, 0, 30), .09, 4, 'Rust', 6)
for z, a in ((24, .5), (26, 2.4), (21, 4)): b.tube((.8 * math.cos(a), .8 * math.sin(a), z), .85, .3, 'Plaster', 12)
b.vines([((0, -1.4, 3), (0, -1, .1), 2.8, 5)], 21); done(b, 'mast')

# Elevated metro. `metro` runs alongside; `overpass` carries it across the road.
def girder(b, x0, x1, y, z, along):
    L = x1 - x0; c = (x0 + x1) / 2
    def at(u, v, w_, size): b.box((c + u, y + v, z + w_) if along == 'x' else (y + v, c + u, z + w_), size if along == 'x' else (size[1], size[0], size[2]), 'Concrete')
    at(0, 0, 0, (L, 3.2, 1.5)); at(0, 0, .95, (L, 7.4, .4))
    for s in (-1, 1): at(0, s * 3.6, 1.6, (L, .22, 1.1)); at(0, s * .8, 1.23, (L, .16, .16))
b = Build(); girder(b, -9, 9, 0, 9.4, 'x'); b.tube((0, 0, 0), .95, 7.2, 'Concrete', 14, caps=False); b.box((0, 0, 7.9), (2, 6, 1.5), 'Concrete')
b.vines(drape(-8, 8, -3.75, 10.9, 4.5, 6) + [((0, -1, 3), (0, -1, 0), 2, 6)], 23); done(b, 'metro')
b = Build(); girder(b, -17, 17, 0, 9.4, 'x')
for x in (-9.4, 9.4): b.tube((x, 0, -4), .95, 11.2, 'Concrete', 14, caps=False); b.box((x, 0, 7.9), (2, 6, 1.5), 'Concrete')
b.vines([s for y, n in ((3.8, 1), (-3.8, -1)) for s in drape(-15, 15, y, 10.9, 3.6, 9, (0, n, 0))], 25); done(b, 'overpass')

def board(b, x, y, z, w, h, k):   # Sign pictures: a 2 x 6 sheet in the sign texture.
    u, v = (k % 2) / 2, 1 - (k // 2 + 1) / 6
    b.box((x, y, z), (w, .1, h), 'Rust', fronts={'-y': ('Signs', u + .004, v + .006, u + .496, v + 1 / 6 - .006)})
def gantry(name, signs, seed):
    b = Build()
    for x in (-7.7, 7.7):
        for y in (-.35, .35): b.beam((x, y, -3), (x, y, 8.2), .17, 'Rust')
        for k in range(8): b.beam((x, -.35 if k % 2 else .35, k), (x, .35 if k % 2 else -.35, k + 1), .07, 'Rust')
    for z in (7.2, 8.2):
        for y in (-.35, .35): b.beam((-7.7, y, z), (7.7, y, z), .13, 'Rust')
    for k in range(14): b.beam((-7.7 + k * 1.1, -.35, 7.2 if k % 2 else 8.2), (-6.6 + k * 1.1, -.35, 8.2 if k % 2 else 7.2), .07, 'Rust')
    board(b, -3.7, -.5, 7.75, 6.2, 2.05, signs[0]); board(b, 3.7, -.5, 7.75, 6.2, 2.05, signs[1])
    b.vines(drape(-7, 7, -.62, 8.4, 2, 3) + [((-7.7, -.45, 3), (0, -1, 0), 1.6, 6), ((7.7, -.45, 4.4), (0, -1, 0), 1.6, 6.5)], seed); done(b, name)
for i, (name, signs) in enumerate((('gantry_delhi', (0, 1)), ('gantry_highway', (2, 3)), ('gantry_south', (4, 5)))): gantry(name, signs, 31 + i)
for name, k in (('dhaba_sign', 6), ('radio_sign', 7), ('caution', 8), ('station_sign', 9), ('chaat_sign', 10)):
    b = Build()
    for x in (-1.2, 1.2): b.tube((x, .1, -1), .06, 3.4, 'Rust', 6)
    board(b, 0, 0, 2.6, 3.3, 1.1, k); b.vines([((-1.3, -.1, .9), (0, -1, 0), 1, 2.2)], k); done(b, name)

b = Build()   # Duck under this: a fallen sign truss on oil drums, clear to 2.4 m like the stone lintel.
for y in (-.4, .4):
    for z in (2.52, 3.42): b.beam((-6.7, y, z), (6.7, y, z), .15, 'Rust')
for k in range(12): b.beam((-6.7 + k * 1.117, -.4, 2.52 if k % 2 else 3.42), (-5.583 + k * 1.117, -.4, 3.42 if k % 2 else 2.52), .08, 'Rust')
for x in (-6.25, 6.25):
    b.box((x, 0, 1.22), (1, 1.1, 2.45), 'Concrete')
b.vines([((x, -.55, 3.0), (0, -1, 0), 1.7, .9) for x in (-5.4, 0, 5.2)], 41); done(b, 'truss')

b = Build(); b.tube((0, 0, 0), .11, 8.6, 'Rust', 7, top=.07); b.beam((0, 0, 8.5), (0, -1.9, 9), .08, 'Rust'); b.box((0, -2.1, 8.98), (.3, .7, .13), 'Dark'); b.vines([((0, -.1, 2.6), (0, -1, 0), .9, 4.6)], 43); done(b, 'lamp')
b = Build(); b.box((0, 0, 3.9), (.26, .2, 7.8), 'Concrete')   # Roadside electric pole with a transformer.
for z in (7, 7.6): b.box((0, 0, z), (2.3, .1, .1), 'Rust')
for x in (-1, -.4, .4, 1): b.tube((x, 0, 7.65), .07, .24, 'Dark', 6)
b.box((0, -.45, 4.6), (.8, .55, .95), 'Dark'); b.vines([((0, -.2, 2.4), (0, -1, 0), 1.2, 4.6)], 47); done(b, 'pole')
b = Build()   # Six metres of siding.
for s in (-.82, .82): b.box((0, s, .3), (6, .09, .18), 'Rust')
for k in range(9): b.box((-2.7 + k * .67, 0, .1), (.26, 2.7, .2), 'Concrete')
done(b, 'track')
b = Build(); n = 9   # Narmada country boat, drawn up on the bank.
hull = [(x, .95 * math.sqrt(max(0, 1 - (abs(x) / 3.4) ** 2.4)), .75 + .1 * x * x * .55) for x in [(-3.4 + 6.8 * k / n) for k in range(n + 1)]]
for s in (-1, 1):
    for p, q in zip(hull, hull[1:]):
        pts = [(p[0], s * p[1], p[2]), (q[0], s * q[1], q[2]), (q[0] * .9, s * q[1] * .5, .05), (p[0] * .9, s * p[1] * .5, .05)]
        b.face(pts if s > 0 else pts[::-1], [(p[0] * .2, 1), (q[0] * .2, 1), (q[0] * .2, .5), (p[0] * .2, .5)], 'Wood'); b.face(pts[::-1] if s > 0 else pts, [(0, 0), (.2, 0), (.2, .4), (0, .4)], 'Wood')
b.box((0, 0, .5), (4.4, 1.3, .06), 'Wood'); b.box((-.9, 0, .8), (.3, 1.75, .06), 'Wood'); b.box((1, 0, .8), (.3, 1.75, .06), 'Wood'); done(b, 'boat')
b = Build()   # Concrete divider blocks with a few tyres.
for x, a in ((-1.05, .1), (1.1, -.16)): m = Matrix.Rotation(a, 4, 'Z'); b.box((x, 0, .16), (2, .62, .32), 'Concrete', m); b.box((x, 0, .62), (2, .3, .66), 'Concrete', m)
for x, y, z in ((-.1, -.7, 0), (-.05, -.72, .24), (.75, -.9, 0)): b.tube((x, y, z), .42, .23, 'Dark', 11)
done(b, 'divider')
b = Build()   # A heap of broken concrete, brick and reinforcing bar.
for k in range(17):
    r = R.random() ** .7 * 1.35; a = R.uniform(0, math.tau); d = R.uniform(.35, 1.05)
    m = Matrix.Rotation(R.uniform(0, 3), 4, 'Z') @ Matrix.Rotation(R.uniform(-.8, .8), 4, 'X')
    b.box((r * math.cos(a), r * math.sin(a) * .8, .12 + (1.35 - r) * .55 * R.random()), (d, d * R.uniform(.5, .9), d * R.uniform(.25, .5)), R.choice(('Concrete', 'Concrete', 'Brick')), m)
for k in range(6): a = R.uniform(0, math.tau); b.beam((.5 * math.cos(a), .4 * math.sin(a), .4), (1.2 * math.cos(a), math.sin(a), R.uniform(.9, 1.7)), .035, 'Rust')
b.vines([((.2, -.7, .55), (0, -1, .8), 1.4, 1)], 51); done(b, 'rubble')
b = Build()   # Road slabs heaved up when the ground gave way.
for x, y, a, t, w in ((-1.1, 0, .2, .34, 2.1), (.9, .3, -.3, -.42, 1.9), (.1, -1.2, .7, .2, 1.4)):
    m = Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(t, 4, 'Y'); b.box((x, y, .38), (w, w * 1.25, .24), 'Concrete', m); b.box((x, y, .505), (.13, w * .8, .012), 'Yellow', m)
done(b, 'slab')
b = Build()   # Three metres of black and yellow kerb, the way every Indian road is edged.
for k in range(6):
    m = Matrix.Rotation(R.uniform(-.05, .05), 4, 'Z') @ Matrix.Rotation(R.uniform(-.07, .07), 4, 'X')
    b.box((-1.25 + k * .5, 0, .13 + R.uniform(-.04, .03)), (.48, .26, .38), 'Yellow' if k % 2 else 'Dark', m)
done(b, 'kerb')
for o in made: lo, hi = bounds(o); print('KIT', o.name, [round(v, 1) for v in hi - lo], sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials])
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/structures.blend')
