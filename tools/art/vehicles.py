"""Scanned and hand-modelled vehicles and shops: reduce, weather, bake one tile each."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
raw, out = sys.argv[sys.argv.index('--') + 1:][:2]; only = sys.argv[sys.argv.index('--') + 3:]
jobs = {
    # name: (file, metres, axis, turn, triangles, tile, ageing, vines)
    'auto': ('auto/auto.glb', 3.1, 1, 0, 3600, 512, dict(rust=.45, dust=.55, moss=.35), 7),
    'tuk': ('auto2/auto2.glb', 3.1, 1, 0, 3600, 512, dict(rust=.6, dust=.5, moss=.3), 5),
    'ambassador': ('ambassador/ambassador.glb', 4.5, 1, math.pi / 2, 3800, 512, dict(rust=.75, dust=.6, moss=.35, tint=(1.5, 1.5, 1.4)), 7),
    'truck': ('truck/full.glb', 8.6, 1, 0, 8200, 1024, dict(rust=.4, dust=.45, moss=.3), 9),
    'coach': ('coach/coach.glb', 23.5, 1, math.pi / 2, 5200, 512, dict(rust=.8, dust=.5, moss=.45), 26),
    'house': ('house/house.glb', 9.5, 0, 0, 5200, 512, dict(rust=0, dust=.15, moss=.5), 9),
    'paan': ('paan/paan.glb', 2.9, 0, 0, 400, 512, dict(rust=.3, dust=.4, moss=.4), 4),
}
for name, (file, metres, axis, turn, tris, tile, age, vines) in jobs.items():
    if only and name not in only: continue
    reset(); o = load(f'{raw}/{file}', metres, axis, turn); o.name = name
    if name == 'coach':
        # Glass was modelled in the same white as the body. White panels inside the red band are the windows.
        names = [m.name for m in o.data.materials]; red, white = names.index('material'), names.index('white')
        band = [p.center.z for p in o.data.polygons if p.material_index == red and abs(p.normal.x) > .8]
        lo, hi = min(band), max(band); dark = bpy.data.materials.new('glass'); dark.use_nodes = True
        dark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.018, .024, .03, 1); o.data.materials.append(dark)
        n = 0
        for p in o.data.polygons:
            if p.material_index == white and abs(p.normal.x) > .8 and lo + .12 < p.center.z < hi - .12: p.material_index = len(names); n += 1
        print('KIT coach windows', n)
    decimate(o, tris); bake(o, tile, f'{out}/{name}.png', **age); paint(o, 'Props')
    for p in o.data.polygons: p.use_smooth = name not in ('paan',)
    select(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)) if name != 'paan' else None
    o = overgrow(o, vines, len(name) * 7, (1.2, 2.6) if metres > 7 else (.6, 1.2))
    lo, hi = bounds(o); print('KIT', name, [round(v, 2) for v in hi - lo], sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}.blend')
