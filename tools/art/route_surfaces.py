"""Bake repeating Safar finishes from the shipped street and terrain maps."""
from pathlib import Path

import numpy as np
from PIL import Image

root = Path('public')
rng = np.random.default_rng(719)
size = 512
y, x = np.indices((size, size)) / size
tau = np.pi * 2


def noise(w, h):
    # Interpolate across a wrapped border, not a mirrored seam.
    values = rng.standard_normal((h, w)).astype('float32')
    return np.asarray(Image.fromarray(np.pad(values, 2, mode='wrap')).resize(
        (size, size), Image.Resampling.BICUBIC, box=(2, 2, w+2, h+2)))


def grain(name):
    src = Image.open(root / (name + '.webp')).convert('L')
    a = np.asarray(src.resize((size, size)), dtype=float)
    return (a - a.mean()) / a.std()


def mix(a, b, amount):
    f = np.clip(amount, 0, 1)[..., None]
    return a * (1-f) + b * f


def bake(name, rgb, light, resolution):
    a = np.clip(rgb * light[..., None], 0, 255).astype('uint8')
    Image.fromarray(a).resize((resolution, resolution), Image.Resampling.LANCZOS).save(
        root / ('kit-' + name + '.webp'), quality=76, method=6)


rock, soot = grain('rock'), grain('basalt')
rust, chips = grain('kit-rust'), grain('kit-plaster')
grit, dust = noise(size, size), noise(7, 6)
runoff = .52 * noise(34, 4) + .28 * noise(108, 3) + .2 * rust

# Shuttering joints, tie holes, rain streaks and exposed aggregate.
panel = np.minimum(x % .5, .5-x % .5)
joint = np.minimum(y % .25, .25-y % .25)
holes = np.hypot(panel-.065, joint-.056)
wash = mix([163, 156, 140], [83, 85, 64], (.73*runoff - .24*chips + .17*grit - .26)*1.6)
slab = (.98 + .09*chips + .08*soot + .06*grit + .057*dust + .04*grain('kit-concrete')
        - .39*(np.minimum(panel, joint) < .003) - .52*(holes < .008) + .19*(holes < .012))
bake('slab', wash, slab, 384)

# Neutral painted sheet metal. Keep the rust in the pits and around fasteners.
edge = np.minimum(panel, np.minimum(y, 1-y))
bolts = np.hypot(panel-.036, joint-.048)
pits = -rust*.63 - .31*chips + .28*grit + .19*dust + 1.16*np.exp(-edge*47)
paint = mix([205, 204, 188], [107, 62, 34], (pits-.85)*2.6)
bake('alloy', paint, .98 + .09*runoff + .08*grit + .06*soot - .53*(edge<.005)
     - .45*(bolts<.017) + .68*(np.hypot(panel-.032, joint-.044)<.011), 320)

# Colour comes from each awning. Weave, soft folds, stitch holes and faded seams remain.
fold = x*7 + .045*noise(6, 4) + .13*np.sin(tau*y)
weave = np.cos(tau*112*x) * np.cos(tau*91*y)
thread = (abs(panel-.018)<.003) * (np.cos(tau*62*y)>0)
bake('canvas', np.array([221, 211, 190]), .94 + .085*weave + .068*noise(160, 7)
     + .12*np.sin(tau*fold) + .045*chips + .063*grit - .25*(panel<.009) + .31*thread, 320)

# Bent strata and branching mineral seams, not the chipped brickwork on town walls.
bed = 3*y + x + .19*noise(5, 4) + .043*noise(22, 16) + .032*rock
fault = np.abs(np.sin(tau*bed))
veins = np.exp(-fault*10) + .38*np.exp(-np.abs(np.sin(tau*(bed*3 + .09*soot)))*7)
stone = mix([200, 199, 187], [113, 129, 127], .25 + .24*noise(7, 5) - .31*rock)
stone = mix(stone, [108, 86, 64], veins*.8 + .35*np.maximum(0, -rock-1.5))
bake('marble', stone, .99 + .084*soot + .054*grit + .072*rock + .057*dust, 384)
