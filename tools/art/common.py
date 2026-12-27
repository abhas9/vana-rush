"""Shared helpers for the street kit. Run through Blender 5: see tools/art/README.md."""
import bpy, math, random
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 20
    s.cycles.use_denoising = False
    s.world = bpy.data.worlds.new('w')
    return s

def select(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def load(path, length, axis=0, turn=0.0):
    """Import, join, face -Y, rest on z=0 and scale so the given axis measures `length` metres."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    fresh = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in fresh if o.type == 'MESH']
    for o in meshes:
        world = o.matrix_world.copy(); o.parent = None; o.matrix_world = world
    for o in fresh:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    select(*meshes)
    if len(meshes) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.transform(Matrix.Rotation(turn, 4, 'Z'))
    settle(o, length, axis)
    return o

def bounds(o):
    p = [v.co for v in o.data.vertices]
    return [Vector(f(v[i] for v in p) for i in range(3)) for f in (min, max)]

def settle(o, length=None, axis=0):
    lo, hi = bounds(o)
    k = length / (hi - lo)[axis] if length else 1
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
    o.data.update()

def decimate(o, target):
    # Scans arrive with every triangle loose. Weld first, or the reducer tears them apart.
    lo, hi = bounds(o); select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=(hi - lo).length * .0004); bpy.ops.object.mode_set(mode='OBJECT')
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris > target:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / tris; m.use_collapse_triangulate = True
        select(o); bpy.ops.object.modifier_apply(modifier='d')

def weather(mat, image, rust=.4, dust=.5, moss=.25, tint=(1, 1, 1)):
    """Replace the material with an emission of its own colour, aged by rust, dust, moss and AO."""
    if not mat.use_nodes: mat.use_nodes = True
    t = mat.node_tree; n, l = t.nodes, t.links
    shader = next((x for x in n if x.type == 'BSDF_PRINCIPLED'), None)
    base = shader.inputs['Base Color'] if shader else None
    source = base.links[0].from_socket if base and base.is_linked else None
    if not source:
        c = n.new('ShaderNodeRGB'); c.outputs[0].default_value = tuple(base.default_value) if base else (.4, .4, .4, 1); source = c.outputs[0]
    geo, pos = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeTexCoord')
    def noise(scale, stretch=1.0, detail=6):
        m = n.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = (1, 1, stretch); l.new(pos.outputs['Object'], m.inputs[0])
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; l.new(m.outputs[0], x.inputs['Vector']); return x.outputs[0]
    def ramp(v, a, b, gain):
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = b; r.inputs[4].default_value = gain; l.new(v, r.inputs[0]); return r.outputs[0]
    def math_(op, a, b):
        m = n.new('ShaderNodeMath'); m.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): m.inputs[i].default_value = v
            else: l.new(v, m.inputs[i])
        return m.outputs[0]
    def mix(fac, a, b, blend='MIX'):
        m = n.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend
        if isinstance(fac, (int, float)): m.inputs[0].default_value = fac
        else: l.new(fac, m.inputs[0])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, tuple): m.inputs[i].default_value = (*v, 1)
            else: l.new(v, m.inputs[i])
        return m.outputs[2]
    up = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Normal'], up.inputs[0]); up = up.outputs[2]
    col = mix(1.0, source, tint, 'MULTIPLY')
    col = mix(ramp(noise(2.6), .52, .66, rust), col, (.21, .075, .028))
    col = mix(ramp(noise(9, .12), .55, .72, rust * .8), col, (.11, .05, .026))
    col = mix(math_('MULTIPLY', ramp(up, .25, .9, dust), ramp(noise(1.7), .3, .6, 1)), col, (.33, .25, .16))
    col = mix(math_('MULTIPLY', ramp(up, -.1, .8, moss), ramp(noise(4.4), .5, .62, 1)), col, (.075, .12, .028))
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .7; ao.samples = 12
    col = mix(1.0, col, mix(math_('POWER', ao.outputs['AO'], 1.35), (.2, .19, .21), (1, 1, 1)), 'MULTIPLY')
    e = n.new('ShaderNodeEmission'); l.new(col, e.inputs[0])
    out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); l.new(e.outputs[0], out.inputs['Surface'])
    target = n.new('ShaderNodeTexImage'); target.image = image; n.active = target
    for x in n: x.select = x == target

def bake(o, size, path, **age):
    """Re-unwrap into one square tile and bake the weathered colour into it."""
    image = bpy.data.images.new(o.name, size, size); image.generated_color = (.2, .17, .13, 1)
    for slot in o.material_slots:
        if slot.material: slot.material = slot.material.copy(); weather(slot.material, image, **age)
    old = o.data.uv_layers.active
    if old: old.active_render = True
    for m in {s.material for s in o.material_slots if s.material}:
        for x in m.node_tree.nodes:   # Keep source textures on their original map once a second one exists.
            if x.type == 'TEX_IMAGE' and x.image != image and not x.inputs[0].is_linked and old:
                u = m.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = old.name; m.node_tree.links.new(u.outputs[0], x.inputs[0])
    o.data.uv_layers.new(name='tile'); o.data.uv_layers.active = o.data.uv_layers['tile']
    select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.006, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=False)
    image.filepath_raw = path; image.file_format = 'PNG'; image.save()
    for name in [u.name for u in o.data.uv_layers if u.name != 'tile']: o.data.uv_layers.remove(o.data.uv_layers[name])
    o.data.materials.clear()

def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)

def paint(o, name):
    o.data.materials.clear(); o.data.materials.append(material(name))

class Build:
    """Boxes, beams and cylinders with metre-scaled UVs, merged into one mesh per material."""
    def __init__(self): self.v, self.f, self.uv, self.m, self.names = [], [], [], [], []
    def _mat(self, name):
        if name not in self.names: self.names.append(name)
        return self.names.index(name)
    def face(self, pts, uvs, mat):
        i = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(tuple(range(i, i + len(pts)))); self.uv.append(uvs); self.m.append(self._mat(mat))
    def box(self, c, d, mat, turn=None, scale=.25, fronts=None, skip=()):
        """`fronts` maps a side (-y, +x, -x, +y) to a (material, u0, v0, u1, v1) picture."""
        x, y, z = (k / 2 for k in d); m = turn or Matrix(); c = Vector(c)
        sides = {'-y': [(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)], '+y': [(x, y, -z), (-x, y, -z), (-x, y, z), (x, y, z)],
                 '+x': [(x, -y, -z), (x, y, -z), (x, y, z), (x, -y, z)], '-x': [(-x, y, -z), (-x, -y, -z), (-x, -y, z), (-x, y, z)],
                 '+z': [(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], '-z': [(-x, y, -z), (x, y, -z), (x, -y, -z), (-x, -y, -z)]}
        for side, pts in sides.items():
            if side in skip: continue
            w = d[1] if 'x' in side else d[0]; h = d[1] if 'z' in side else d[2]
            pic = (fronts or {}).get(side)
            if pic: name, a, b, e, f = pic; uvs = [(a, b), (e, b), (e, f), (a, f)]
            else: name = mat; a, b = c.x * scale * .37, c.z * scale * .61; uvs = [(a, b), (a + w * scale, b), (a + w * scale, b + h * scale), (a, b + h * scale)]
            self.face([c + (m @ Vector(p)) for p in pts], uvs, name)
    def beam(self, a, b, w, mat, scale=.4):
        a, b = Vector(a), Vector(b); d = b - a
        self.box((a + b) / 2, (w, w, d.length), mat, d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), scale, skip=('+z', '-z'))
    def tube(self, base, r, h, mat, n=10, top=None, scale=.25, caps=True):
        top = r if top is None else top; b = Vector(base)
        ring = lambda q, z: [b + Vector((q * math.cos(k * math.tau / n), q * math.sin(k * math.tau / n), z)) for k in range(n + 1)]
        lo, hi = ring(r, 0), ring(top, h); turn = max(1, round(math.tau * r * scale))
        for k in range(n): self.face([lo[k], lo[k + 1], hi[k + 1], hi[k]], [(k / n * turn, 0), ((k + 1) / n * turn, 0), ((k + 1) / n * turn, h * scale), (k / n * turn, h * scale)], mat)
        if caps: self.face(hi[:n], [(p.x * scale, p.y * scale) for p in hi[:n]], mat)
    def vines(self, spots, seed=1):
        """Hanging or lying creeper cards: (centre, outward normal, width, height)."""
        r = random.Random(seed)
        for c, normal, w, h in spots:
            normal = Vector(normal).normalized(); side = Vector((0, 0, 1)).cross(normal)
            side = Vector((1, 0, 0)) if side.length < .1 else side.normalized(); up = normal.cross(side)
            c = Vector(c) + normal * (.05 + r.random() * .08); flip = r.random() > .5
            pts = [c - side * w / 2 - up * h / 2, c + side * w / 2 - up * h / 2, c + side * w / 2 + up * h / 2, c - side * w / 2 + up * h / 2]
            self.face(pts, [(1, 0), (0, 0), (0, 1), (1, 1)] if flip else [(0, 0), (1, 0), (1, 1), (0, 1)], 'Vine')
    def object(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f)
        for m in self.names: me.materials.append(material(m))
        layer = me.uv_layers.new(name='tile')
        for p, uvs, m in zip(me.polygons, self.uv, self.m):
            p.material_index = m
            for loop, uv in zip(p.loop_indices, uvs): layer.data[loop].uv = uv
        me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def overgrow(o, count, seed, size=(.8, 1.6)):
    """Lay creepers over the upper surfaces of a scanned model and let some hang down its sides."""
    r = random.Random(seed); lo, hi = bounds(o); h = hi.z - lo.z; b = Build(); spots = []
    tops = [p for p in o.data.polygons if p.normal.z > .55 and p.center.z > lo.z + h * .45] or list(o.data.polygons)
    for _ in range(max(1, count // 3)):
        p = r.choice(tops); s = r.uniform(*size) * .8; spots.append((p.center, p.normal, s, s))
    sides = [p for p in o.data.polygons if abs(p.normal.z) < .35 and p.center.z > lo.z + h * .5]
    for _ in range(count * 2 // 3 if sides else 0):
        p = r.choice(sides); w = r.uniform(*size); spots.append((p.center - Vector((0, 0, w * .35)), p.normal, w * .8, w * 1.25))
    b.vines(spots, seed); v = b.object(o.name + '_vine'); select(o, v); bpy.ops.object.join(); return o
