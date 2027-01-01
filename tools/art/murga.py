"""Builds the three chickens for Safar, from nothing but primitives.

Run:  blender -b --python tools/art/murga.py -- WORK
then: python3 tools/art/murga_paint.py WORK public

Each vertex carries a rig value: which joint moves it, and how much. The game
bends legs, wings, neck and tail in the vertex shader, so a crowd is one draw.
  0 body  1 left leg  2 right leg  3 left wing  4 right wing  5 neck and head
  6 tail  7 comb and wattles (moves with the head)
Faces +Y here and +Z in the game, feet at zero, about one unit tall.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

WORK = sys.argv[sys.argv.index('--') + 1]
os.makedirs(WORK, exist_ok=True)
TAU = math.tau


def wipe():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me


def blob(name, balls, voxel, smooth=6):
    """Overlapping ellipsoids, fused into one skin."""
    bm = bmesh.new()
    for at, radii, *turn in balls:
        m = Matrix.Translation(at) @ Matrix.Rotation(turn[0] if turn else 0, 4, 'X') @ Matrix.Diagonal((*radii, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1, matrix=m)
    o = obj(name, bm)
    r = o.modifiers.new('r', 'REMESH')
    r.mode = 'VOXEL'
    r.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH')
    s.iterations = smooth
    s.factor = .6
    apply(o)
    return o


def reduce(o, faces):
    n = len(o.data.polygons) * 2
    if n <= faces:
        return
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = faces / n
    d.use_symmetry = True
    d.symmetry_axis = 'X'
    apply(o)


def tube(name, path, radii, sides=6):
    """A bent tube through the given points."""
    bm = bmesh.new()
    rings = []
    pts = [Vector(p) for p in path]
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = t.cross(Vector((1, 0, 0)) if abs(t.x) < .9 else Vector((0, 1, 0))).normalized()
        b = t.cross(a)
        r = radii[i]
        rings.append([bm.verts.new(p + (a * math.cos(k * TAU / sides) + b * math.sin(k * TAU / sides)) * r) for k in range(sides)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm)


def plume(name, base, rise, back, width, lean, rows, droop=.62, thick=.012):
    """One curved tail feather, thin but solid so it catches light on both sides."""
    bm = bmesh.new()
    left, right, top = [], [], []
    for k in range(rows + 1):
        t = k / rows
        y = base[1] - back * (.35 * t + .75 * t * t)
        z = base[2] + rise * (1.25 * t - droop * t ** 3)
        x = base[0] + math.sin(lean) * math.hypot(rise, back) * t * .8
        w = width * math.sin(math.pi * min(.985, .14 + .85 * t)) ** .8
        left.append(bm.verts.new((x - w * math.cos(lean), y, z - w * math.sin(lean) - .25 * w)))
        right.append(bm.verts.new((x + w * math.cos(lean), y, z + w * math.sin(lean) - .25 * w)))
        top.append(bm.verts.new((x, y - thick, z + thick)))
    for k in range(rows):
        for a, b in ((left, top), (top, right), (right, left)):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm)


def slab(name, points, x=0, thick=.016):
    """A flat outline with depth: combs, keels."""
    bm = bmesh.new()
    n = len(points)
    a = [bm.verts.new((x - thick, y, z)) for y, z in points]
    b = [bm.verts.new((x + thick, y, z)) for y, z in points]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(n):
        bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return obj(name, bm)


def ball(name, at, r, seg=10):
    bm = bmesh.new()
    radii = r if isinstance(r, tuple) else (r, r, r)
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(5, seg - 3), radius=1, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*radii, 1)))
    return obj(name, bm)


def cone(name, a, b, r, sides=6):
    return tube(name, [a, b], [r, r * .08], sides)


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# Tones, read by the painter.
BODY, NECK, WING, TAIL, LEG, RED, BEAK, EYE, PUPIL, THIGH, SKIN, BONE, GLOW, TOOTH = range(14)
parts = []


def put(o, joint, tone, weight=None, flat=False):
    """A joint, how strongly each vertex follows it, and the paint."""
    me = o.data
    rig = me.attributes.new('rig', 'FLOAT_VECTOR', 'POINT')
    for v in me.vertices:
        rig.data[v.index].vector = (joint, 1 if weight is None else max(0, min(1, weight(v.co))), tone)
    for p in me.polygons:
        p.use_smooth = not flat
    parts.append(o)


def eyes(y, z, x, r, low):
    for s in (-1, 1):
        put(ball('eye', (s * x, y, z), r, 7 if low else 10), 5, EYE)
        put(ball('pupil', (s * (x + r * .42), y + r * .32, z + r * .1), r * .66, 6 if low else 8), 5, PUPIL)


def desi(low):
    n = .45 if low else 1
    # Body, breast and neck are one skin, so the neck bends out of the shoulders.
    o = blob('body', [
        ((0, -.03, .47), (.2, .27, .19), .22), ((0, .12, .47), (.175, .17, .19)), ((0, -.2, .56), (.115, .16, .1), -.5),
        ((0, .21, .6), (.118, .11, .15), -.5), ((0, .285, .74), (.082, .078, .13), -.25), ((0, .315, .87), (.066, .068, .1)),
        ((0, .335, .955), (.07, .084, .07)),
    ], .022, 5)
    reduce(o, int(820 * n))
    put(o, 5, BODY, lambda v: smooth(.5, .78, v.z + .5 * (v.y - .18)) if v.y > .05 else 0)
    put(tube('beak', [(0, .395, .95), (0, .445, .945), (0, .49, .925)], [.034, .025, .004], 6 if low else 8), 5, BEAK)
    put(tube('beak2', [(0, .395, .928), (0, .46, .915)], [.022, .004], 5), 5, BEAK)
    put(slab('comb', [(.44, .985), (.455, 1.035), (.425, 1.03), (.415, 1.09), (.375, 1.055), (.345, 1.12), (.315, 1.06), (.275, 1.105), (.265, 1.045), (.215, 1.055), (.245, .99), (.33, .985)]), 7, RED)
    for s in (-1, 1):
        put(ball('wattle', (s * .03, .405, .865), (.019, .032, .052), 6 if low else 9), 7, RED)
        put(ball('lobe', (s * .066, .315, .915), (.01, .022, .03), 5 if low else 8), 7, RED)
    eyes(.368, .975, .06, .02, low)
    for s, joint in ((-1, 2), (1, 1)):
        arm = 4 if s < 0 else 3
        wing = blob('wing', [((s * .195, .06, .53), (.05, .12, .105)), ((s * .212, -.06, .5), (.042, .15, .1), .2), ((s * .2, -.2, .485), (.028, .13, .062), .3)], .022, 3)
        reduce(wing, int(190 * n))
        put(wing, arm, WING)
        # Flight feathers under the wing, seen when it opens.
        for k in range(3 if low else 5):
            put(plume('flight', (s * (.215 - .008 * k), -.06 - .05 * k, .44 + .012 * k), -.02, .2, .034, s * .08, 2, .2), arm, TAIL)
        thigh = blob('thigh', [((s * .09, -.01, .31), (.066, .085, .1)), ((s * .09, 0, .225), (.036, .042, .06))], .022, 3)
        reduce(thigh, int(120 * n))
        put(thigh, joint, THIGH, lambda v: smooth(.4, .3, v.z))
        put(tube('shank', [(s * .09, .005, .22), (s * .09, -.012, .12), (s * .09, .002, .02)], [.019, .0155, .018], 5 if low else 7), joint, LEG)
        for a, l in ((-.5, .12), (0, .14), (.5, .12), (math.pi, .07)):
            put(tube('toe', [(s * .09, .005, .018), (s * .09 + math.sin(a) * l * .6, .005 + math.cos(a) * l * .6, .02), (s * .09 + math.sin(a) * l, .005 + math.cos(a) * l, .004)], [.014, .0125, .003], 4 if low else 5), joint, LEG)
        put(cone('spur', (s * .078, -.012, .1), (s * .07, -.055, .115), .009, 4), joint, LEG)
    sickles = [(0, .5, .34, 0), (-.03, .47, .37, -.16), (.03, .47, .37, .16), (-.05, .4, .36, -.32), (.05, .4, .36, .32), (-.06, .31, .33, -.5), (.06, .31, .33, .5), (-.04, .22, .3, -.7), (.04, .22, .3, .7)]
    for x, rise, back, lean in sickles[:7 if low else 9]:
        put(plume('sickle', (x, -.25, .575), rise, back, .05, lean, 4 if low else 6), 6, TAIL)


def saur(low):
    """Halfway back. The same bird, leaning into it."""
    n = .5 if low else 1
    o = blob('body', [
        ((0, -.08, .6), (.19, .31, .18), .05), ((0, .14, .61), (.16, .19, .175)), ((0, -.36, .635), (.1, .2, .09), -.1), ((0, -.6, .68), (.055, .2, .05), -.12),
        ((0, .3, .7), (.1, .13, .13), -.7), ((0, .4, .82), (.078, .09, .12), -.5), ((0, .475, .93), (.074, .1, .078)), ((0, .58, .925), (.056, .1, .05)), ((0, .66, .915), (.038, .06, .034)),
    ], .024, 5)
    reduce(o, int(950 * n))
    put(o, 5, BODY, lambda v: smooth(.62, .9, v.z + .45 * (v.y - .26)) if v.y > .1 else 0)
    jaw = blob('jaw', [((0, .53, .868), (.046, .1, .02)), ((0, .62, .866), (.034, .07, .016))], .016, 2)
    reduce(jaw, int(90 * n))
    put(jaw, 5, SKIN)
    for s in (-1, 1):
        for k in range(4 if low else 6):
            y = .7 - k * .034
            put(cone('tooth', (s * (.022 + .006 * k), y, .9), (s * (.024 + .006 * k), y + .004, .868), .0085, 4), 5, TOOTH)
    put(slab('comb', [(.56, .965), (.55, 1.02), (.515, 1.0), (.49, 1.075), (.455, 1.02), (.42, 1.09), (.39, 1.02), (.35, 1.05), (.36, .98), (.45, .97)]), 7, RED)
    for s in (-1, 1):
        put(ball('wattle', (s * .026, .55, .825), (.016, .028, .042), 6 if low else 8), 7, RED)
    eyes(.505, .958, .064, .021, low)
    for s, joint in ((-1, 2), (1, 1)):
        # A wing that has remembered its claws.
        arm = 4 if s < 0 else 3
        put(tube('arm', [(s * .15, .2, .62), (s * .23, .1, .5), (s * .21, .24, .46), (s * .2, .31, .44)], [.05, .034, .024, .016], 6), arm, WING)
        for k in range(3):
            put(cone('claw', (s * (.19 + .014 * k), .31, .44), (s * (.185 + .02 * k), .375, .405), .01, 4), arm, BEAK)
        for k in range(4 if low else 6):
            put(plume('flight', (s * .225, .17 - .045 * k, .49 + .006 * k), -.05, .24, .036, s * .2, 2, .2), arm, TAIL)
        thigh = blob('thigh', [((s * .115, -.05, .49), (.08, .13, .14), .25), ((s * .115, .04, .36), (.045, .06, .09))], .024, 3)
        reduce(thigh, int(150 * n))
        put(thigh, joint, THIGH, lambda v: smooth(.6, .46, v.z))
        put(tube('shank', [(s * .115, .05, .33), (s * .115, -.07, .17), (s * .115, 0, .025)], [.032, .022, .026], 6), joint, LEG)
        for a, l in ((-.45, .15), (0, .18), (.45, .15)):
            put(tube('toe', [(s * .115, 0, .024), (s * .115 + math.sin(a) * l * .65, math.cos(a) * l * .65, .026), (s * .115 + math.sin(a) * l, math.cos(a) * l, .004)], [.02, .017, .004], 5), joint, LEG)
        put(cone('sickle claw', (s * .095, .04, .05), (s * .09, .1, .1), .012, 4), joint, BEAK)
    for k in range(5 if low else 8):
        side = k % 2 * 2 - 1
        put(plume('fan', (side * .012, -.5 - .03 * k, .69), .1 - .02 * (k % 3), .46 - .02 * k, .06, side * (.25 + .12 * k), 3, .5), 6, TAIL)
    for k in range(4 if low else 6):
        put(cone('ridge', (0, .1 - .12 * k, .775 - .012 * k), (0, .06 - .12 * k, .84 - .016 * k), .022, 4), 0, TAIL)


def bones(low):
    """Somebody who was asleep in the rock. Also a chicken."""
    sides = 5 if low else 6
    put(tube('spine', [(0, -.26, .6), (0, -.1, .62), (0, .06, .58), (0, .17, .57)], [.016, .024, .024, .02], sides), 0, BONE)
    for k in range(4 if low else 6):
        t = k / (3 if low else 5)
        put(cone('process', (0, -.2 + .34 * t, .61), (0, -.22 + .34 * t, .675), .014, 4), 0, BONE)
    for k in range(4 if low else 5):
        y = -.06 + k * (.27 / (3 if low else 4))
        w = .15 - .012 * abs(k - 1.5) * 2
        for s in (-1, 1):
            put(tube('rib', [(0, y, .59), (s * w * .8, y + .01, .56), (s * w, y + .03, .46), (s * w * .6, y + .05, .37), (s * .02, y + .06, .335)], [.012, .012, .011, .01, .008], 4), 0, BONE)
    put(slab('keel', [(.24, .36), (.2, .33), (-.02, .3), (-.1, .36), (.05, .345)], 0, .01), 0, BONE, flat=True)
    hip = blob('hip', [((0, -.18, .56), (.085, .1, .055)), ((0, -.26, .6), (.05, .06, .04))], .024, 2)
    reduce(hip, 60 if low else 110)
    put(hip, 0, BONE)
    for k in range(4 if low else 6):
        put(ball('tail', (0, -.29 - .045 * k, .62 + .035 * k), .024 - .0025 * k, 5), 6, BONE)
    put(slab('pygostyle', [(-.5, .78), (-.55, .9), (-.6, .88), (-.56, .76)], 0, .012), 6, BONE, flat=True)
    neck = [(0, .17, .57), (0, .25, .63), (0, .27, .73), (0, .285, .83), (0, .31, .9)]
    for k in range(7 if low else 10):
        t = k / (6 if low else 9) * 4
        i = min(3, int(t))
        p = Vector(neck[i]).lerp(Vector(neck[i + 1]), t - i)
        put(ball('vertebra', p, (.03, .024, .024), 5 if low else 6), 5, BONE, lambda v, a=smooth(0, 1.4, t): a)
    skull = blob('skull', [((0, .325, .955), (.064, .08, .062)), ((0, .4, .945), (.035, .06, .028))], .018, 2)
    reduce(skull, 100 if low else 200)
    put(skull, 5, BONE)
    put(tube('beak', [(0, .42, .95), (0, .47, .945), (0, .515, .92)], [.026, .018, .003], sides), 5, BONE)
    put(tube('beak2', [(0, .34, .9), (0, .42, .9), (0, .49, .89)], [.014, .013, .003], sides), 5, BONE)
    for s in (-1, 1):
        put(ball('socket', (s * .052, .36, .972), .024, 6), 5, PUPIL)
        put(ball('glow', (s * .064, .366, .975), .0115, 6), 5, GLOW)
    put(slab('comb', [(.42, .985), (.43, 1.03), (.405, 1.02), (.395, 1.07), (.36, 1.035), (.335, 1.09), (.31, 1.035), (.275, 1.075), (.265, 1.02), (.24, .99)], 0, .01), 7, BONE, flat=True)
    for s, joint in ((-1, 2), (1, 1)):
        j = 4 if s < 0 else 3
        put(tube('humerus', [(s * .1, .13, .57), (s * .19, -.04, .5)], [.018, .016], sides), j, BONE)
        put(tube('ulna', [(s * .19, -.04, .5), (s * .2, .12, .47)], [.015, .012], sides), j, BONE)
        put(tube('hand', [(s * .2, .12, .47), (s * .2, .0, .44), (s * .2, -.12, .43)], [.013, .01, .004], sides), j, BONE)
        put(ball('elbow', (s * .19, -.04, .5), .021, 5), j, BONE)
        put(tube('femur', [(s * .08, -.14, .55), (s * .1, .04, .4)], [.02, .018], sides), joint, BONE, lambda v: smooth(.56, .42, v.z))
        put(ball('knee', (s * .1, .04, .4), .026, 5 if low else 7), joint, BONE)
        put(tube('tibia', [(s * .1, .04, .4), (s * .095, -.03, .2)], [.019, .014], sides), joint, BONE)
        put(ball('hock', (s * .095, -.03, .2), .021, 5), joint, BONE)
        put(tube('tarsus', [(s * .095, -.03, .2), (s * .09, 0, .02)], [.014, .015], sides), joint, BONE)
        for a, l in ((-.5, .12), (0, .14), (.5, .12), (math.pi, .07)):
            put(tube('toe', [(s * .09, 0, .018), (s * .09 + math.sin(a) * l * .6, math.cos(a) * l * .6, .02), (s * .09 + math.sin(a) * l, math.cos(a) * l, .004)], [.012, .011, .003], 4), joint, BONE)


def export(name, make, low):
    wipe()
    parts.clear()
    make(low)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.modifiers.new('t', 'TRIANGULATE')
    apply(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.006, area_weight=.35)
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data
    me.calc_loop_triangles()
    rig, uv, normals = me.attributes['rig'].data, me.uv_layers.active.data, me.corner_normals
    data = {'position': [], 'normal': [], 'uv': [], 'rig': []}
    for tri in me.loop_triangles:
        for loop, v in zip(tri.loops, tri.vertices):
            p, q, r, t = me.vertices[v].co, normals[loop].vector, rig[v].vector, uv[loop].uv
            # y up and facing +z: both swaps together keep it right-handed.
            data['position'] += [round(-p.x, 4), round(p.z, 4), round(p.y, 4)]
            data['normal'] += [round(-q.x, 3), round(q.z, 3), round(q.y, 3)]
            data['uv'] += [round(t.x, 4), round(t.y, 4)]
            data['rig'] += [int(r.x), round(r.y, 2), int(r.z)]
    with open(os.path.join(WORK, name + ('-low' if low else '') + '.json'), 'w') as f:
        json.dump(data, f)
    print('MURGA', name, 'low' if low else 'high', len(me.loop_triangles), 'triangles')


for name, make in (('desi', desi), ('saur', saur), ('bones', bones)):
    for low in (False, True):
        export(name, make, low)
