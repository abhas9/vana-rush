"""Paints and packs the chickens that murga.py built.

python3 tools/art/murga_paint.py WORK public   (needs NumPy and Pillow)

Every texel is coloured from its place on the bird, so feathers run from the
beak to the tail across seams. Writes murga.bin and murga.webp, and a lighter
pair for phones. The three birds sit side by side: desi, saur, bones.
"""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageFilter

WORK, OUT = sys.argv[1], sys.argv[2]
BODY, NECK, WING, TAIL, LEG, RED, BEAK, EYE, PUPIL, THIGH, SKIN, BONE, GLOW, TOOTH = range(14)
BIRDS = ('desi', 'saur', 'bones')
rng = np.random.default_rng(7)


def rgb(h):
    return np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])


def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None]
    return a * (1 - t) + b * t


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(p, scale, seed=0):
    """Cheap smooth value noise in three dimensions."""
    q = p * scale + seed * 17.3
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    total = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 2147483647 + seed * 97
                h = (h ^ (h >> 13)) * 1274126177
                v = ((h ^ (h >> 16)) & 0xffff) / 65535
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                total = total + v * w
    return total


def scales(along, around, rows, cols):
    """Overlapping feathers, tips towards the tail. Returns shade, rim and quill."""
    best = np.zeros_like(along)
    rim = np.zeros_like(along)
    quill = np.zeros_like(along)
    done = np.zeros_like(along, bool)
    # The row that starts latest lies on top, so look from the tail forwards.
    for k in range(0, 3):
        r = np.floor(along * rows) - k
        v = along * rows - r
        c = around * cols + .5 * (r % 2)
        u = (c - np.floor(c) - .5) * 2
        length = 1.72 + .2 * np.sin(r * 12.9 + np.floor(c) * 78.2)
        edge = (v / length) ** 2.4 + np.abs(u * .96) ** 2.6
        here = (edge < 1) & ~done if k else (edge < 1)
        t = v / length
        best = np.where(here, .5 + .5 * t - .22 * (1 - t) ** 3, best)
        rim = np.where(here, step(.66, 1, edge), rim)
        quill = np.where(here, np.exp(-(u * 9) ** 2) * step(.05, .3, t), quill)
        done |= here
    return best, rim, quill


def paint(bird, p, n, tone):
    """p: three's axes, +z forwards, y up."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    out = np.zeros((len(p), 3))
    grain = noise(p, 46, 1) * .5 + noise(p, 110, 2) * .5
    broad = noise(p, 9, 3)
    saur = bird == 'saur'
    # Distance from the beak, down the neck and along the back.
    neck = step(.5, .74, y + .35 * (z - .15)) if not saur else step(.66, .9, y + .35 * (z - .25))
    along = np.where(neck > .5, (1.02 - y) * .9, .42 + (.3 - z) * .8)
    axis = np.where(neck > .5, .29 if not saur else .42, 0)
    around = np.where(neck > .5, np.arctan2(x, z - axis), np.arctan2(x, y - (.47 if not saur else .6)))
    shade, rim, quill = scales(along * 1.0, around / np.pi * .5, 30 if not saur else 27, 22)
    fine, frim, fquill = scales(along, around / np.pi * .5, 44, 30)

    body = mix(rgb(0x8e3412), rgb(0xc8641c), step(.34, .66, y) * .8 + .35 * broad)
    breast = step(.02, .3, z) * step(.62, .36, y)
    body = mix(body, rgb(0x3a1d14), breast * .72)
    if saur:
        stripe = step(.12, .5, np.sin(z * 34 + 2.4 * broad + np.abs(x) * 9)) * step(.5, .72, y)
        body = mix(body, rgb(0x2b1611), stripe * .8)
        body = mix(body, rgb(0xd99a52), step(.55, .42, y) * .55)
    gold = mix(rgb(0xe08a22), rgb(0xffc65a), step(.62, .95, y) * .7 + .4 * broad)
    col = mix(body, gold, neck)
    s = np.where(neck > .5, fine, shade)
    r = np.where(neck > .5, frim, rim)
    q = np.where(neck > .5, fquill, quill)
    feathered = col * (.5 + .62 * s)[:, None]
    feathered = mix(feathered, col * 1.22 + .03, r * .55)
    feathered = mix(feathered, col * .5, q * .35)
    face = step(.9, .935, y) * step(.3, .36, z) if not saur else step(.56, .6, z) * step(.84, .87, y)
    skin = mix(rgb(0xb7352a), rgb(0xd9624a), grain) if not saur else mix(rgb(0x8a4a30), rgb(0xc98a5c), grain)
    feathered = mix(feathered, skin, face)
    m = (tone == BODY) | (tone == NECK)
    out[m] = feathered[m]

    ws, wr, wq = scales((.22 - z) * 1.1, (y - .3) * 1.5, 17, 7)
    wing = mix(rgb(0x6b2410), rgb(0xb5541a), step(.42, .62, y))
    band = step(.0, .03, .04 - np.abs(z + .03 + (y - .5) * .3))
    wing = mix(wing, rgb(0x1f4f47), band * .85)
    wing = mix(wing, rgb(0x2a1712), step(-.12, -.24, z) * .7)
    wing = wing * (.5 + .66 * ws)[:, None]
    wing = mix(wing, wing * 1.5 + .04, wr * .6)
    wing = mix(wing, wing * .55, wq * .5)
    m = tone == WING
    out[m] = wing[m]

    barb = .5 + .5 * np.sin((y * .7 - z) * 260 + np.abs(x) * 190)
    tail = mix(rgb(0x0c1f1d), rgb(0x1e6a5d), step(.35, .9, noise(p, 7, 5)) * .7 + .25 * n[:, 1])
    tail = mix(tail, rgb(0x33407f), step(.5, .9, noise(p, 11, 8)) * .55)
    if saur:
        tail = mix(tail, rgb(0xb5541a), step(.1, .6, np.sin(z * 42 + np.abs(x) * 12)) * .75)
    tail = tail * (.72 + .5 * barb * .6 + .2 * grain)[:, None]
    m = tone == TAIL
    out[m] = tail[m]

    th, tr, tq = scales((.5 - y) * 1.1, np.arctan2(np.abs(x) - .09, z) / np.pi * .5, 30, 9)
    thigh = mix(rgb(0x7c2c10), rgb(0xa84a17), broad) * (.5 + .6 * th)[:, None]
    thigh = mix(thigh, thigh * 1.4, tr * .5)
    m = tone == THIGH
    out[m] = thigh[m]

    plates = .5 + .5 * np.sin(y * 330)
    leg = mix(rgb(0xb97a1f), rgb(0xf2c14e), .45 * plates + .4 * grain + .2 * n[:, 1])
    if saur:
        leg = mix(rgb(0x6d4a2c), rgb(0xb98a4f), .5 * plates + .5 * grain)
    m = tone == LEG
    out[m] = leg[m]

    red = mix(rgb(0x9c0f12), rgb(0xec2e22), .25 + .6 * grain + .25 * n[:, 1])
    m = tone == RED
    out[m] = red[m]
    horn = mix(rgb(0x6f4a22), rgb(0xf0c46a), step(-.02, .05, .5 - z if not saur else .36 - y) * .9 + .2 * grain)
    m = tone == BEAK
    out[m] = horn[m]
    m = tone == EYE
    out[m] = mix(rgb(0xff8a12), rgb(0xffd24a), grain)[m]
    m = tone == PUPIL
    out[m] = (rgb(0x050403) + np.clip(n[:, 1:2] - .72, 0, 1) * 2.4)[m]
    m = tone == SKIN
    out[m] = mix(rgb(0x7a3526), rgb(0xc27a55), grain)[m]
    m = tone == TOOTH
    out[m] = mix(rgb(0xd8c49a), rgb(0xfff4d8), step(.895, .87, y))[m]

    stone = mix(rgb(0xa08a66), rgb(0xf1e4c4), .35 + .5 * noise(p, 22, 4) + .3 * n[:, 1])
    crack = np.abs(noise(p, 30, 11) - .5) < .022
    stone = mix(stone, rgb(0x4c3b28), crack * .75 + step(.62, .9, noise(p, 15, 12)) * .5)
    stone = mix(stone, rgb(0x6a7a3e), step(.6, .85, noise(p, 9, 13)) * step(.2, .9, n[:, 1]) * .55)
    m = tone == BONE
    out[m] = stone[m]
    m = tone == GLOW
    out[m] = rgb(0xffd36a)
    return np.clip(out, 0, 1)


def bake(bird, mesh, size):
    uv = np.array(mesh['uv']).reshape(-1, 3, 2)
    pos = np.array(mesh['position']).reshape(-1, 3, 3)
    nor = np.array(mesh['normal']).reshape(-1, 3, 3)
    tone = np.array(mesh['rig']).reshape(-1, 3, 3)[:, 0, 2].astype(int)
    P, N = np.zeros((size, size, 3)), np.zeros((size, size, 3))
    K = np.full((size, size), -1)
    for t in range(len(uv)):
        a, b, c = uv[t] * size
        lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0)
        hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2, size)
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9:
            continue
        u = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / d
        v = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / d
        w = 1 - u - v
        slack = -.9 / max(1, np.sqrt(abs(d)))
        inside = (u >= slack) & (v >= slack) & (w >= slack)
        if not inside.any():
            continue
        iy, ix = np.nonzero(inside)
        bc = np.stack([u[inside], v[inside], w[inside]], 1)
        iy, ix = iy + lo[1], ix + lo[0]
        firm = (bc.min(1) >= 0) | (K[iy, ix] < 0)
        iy, ix, bc = iy[firm], ix[firm], bc[firm]
        P[iy, ix], N[iy, ix], K[iy, ix] = bc @ pos[t], bc @ nor[t], tone[t]
    img = np.zeros((size, size, 3))
    m = K >= 0
    n = N[m] / np.maximum(np.linalg.norm(N[m], axis=1, keepdims=True), 1e-6)
    img[m] = paint(bird, P[m], n, K[m])
    # Bleed colour past the seams so mipmaps never pick up black.
    for _ in range(14):
        empty = ~m
        if not empty.any():
            break
        acc, cnt = np.zeros_like(img), np.zeros((size, size))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            s = np.roll(m, (dy, dx), (0, 1))
            acc += np.roll(img, (dy, dx), (0, 1)) * s[..., None]
            cnt += s
        fill = empty & (cnt > 0)
        img[fill] = acc[fill] / cnt[fill][:, None]
        m = m | fill
    img[~m] = img[m].mean(0)
    return Image.fromarray((img[::-1] * 255).astype(np.uint8))


def pack(meshes):
    """Header, then shared arrays for all three. Positions are in 1/16384 of 1.6 units."""
    head, blobs = [], [[], [], [], [], []]
    for bird, mesh in zip(BIRDS, meshes):
        cols = np.concatenate([
            np.round(np.array(mesh['position']).reshape(-1, 3) / 1.6 * 16384), np.round(np.array(mesh['normal']).reshape(-1, 3) * 127),
            np.round(np.array(mesh['uv']).reshape(-1, 2) * 65535), np.array(mesh['rig']).reshape(-1, 3)[:, :2] * [1, 100]], 1).astype(np.int64)
        rows, index = np.unique(cols, axis=0, return_inverse=True)
        index = index.reshape(-1)
        head.append({'name': bird, 'vertices': len(rows), 'indices': len(index)})
        blobs[0].append(rows[:, :3].astype('<i2').tobytes())
        blobs[1].append(rows[:, 6:8].astype('<u2').tobytes())
        blobs[2].append(index.astype('<u2').tobytes())
        blobs[3].append(rows[:, 3:6].astype('i1').tobytes())
        blobs[4].append(rows[:, 8:10].astype('u1').tobytes())
    h = json.dumps(head).encode()
    h += b' ' * (-len(h) % 4)
    return struct.pack('<I', len(h)) + h + b''.join(b''.join(b) for b in blobs)


for low, tile in ((False, 640), (True, 384)):
    tag = '-low' if low else ''
    meshes = [json.load(open(os.path.join(WORK, b + tag + '.json'))) for b in BIRDS]
    open(os.path.join(OUT, 'murga' + tag + '.bin'), 'wb').write(pack(meshes))
    sheet = Image.new('RGB', (tile * 3, tile))
    for i, (bird, mesh) in enumerate(zip(BIRDS, meshes)):
        sheet.paste(bake(bird, mesh, tile * 2).resize((tile, tile), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)), (i * tile, 0))
    path = os.path.join(OUT, 'murga' + tag + '.webp')
    sheet.save(path, quality=84, method=6)
    print(path, os.path.getsize(path) // 1024, 'KB,', os.path.getsize(path[:-4] + 'bin') // 1024, 'KB')
