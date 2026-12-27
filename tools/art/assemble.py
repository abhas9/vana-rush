"""Collect every piece into one GLB. usage: blender -b --python assemble.py -- KIT_DIR OUT.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
kit, out = sys.argv[sys.argv.index('--') + 1:]
tiles = {'truck': (0, 0, .5), 'auto': (.5, 0, .25), 'tuk': (.75, 0, .25), 'ambassador': (.5, .25, .25), 'coach': (0, .5, .25), 'house': (.25, .5, .25), 'paan': (.5, .5, .25)}
reset(); total = 0
for f in (*tiles, 'structures'):
    with bpy.data.libraries.load(f'{kit}/{f}.blend') as (a, b): b.objects = [n for n in a.objects]
    for o in b.objects:
        if o is None or o.type != 'MESH': continue
        bpy.context.scene.collection.objects.link(o)
        for s in o.material_slots: s.material = material(s.material.name.split('.')[0])
        if f in tiles:
            x, y, k = tiles[f]; uv = o.data.uv_layers['tile'].data
            for p in o.data.polygons:
                if o.material_slots[p.material_index].material.name != 'Props': continue
                for i in p.loop_indices: u, v = uv[i].uv; uv[i].uv = (x + u * k, 1 - y - k + v * k)
        total += sum(len(p.vertices) - 2 for p in o.data.polygons)
for m in bpy.data.materials: m.use_nodes = False
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT', export_animations=False, export_normals=True)
print('KIT', len(bpy.context.scene.objects), 'objects', total, 'triangles')
