import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Bird, Boss } from './flock.ts'
import { bend, clamp, length, type Event, type Run } from './run.ts'
import type { Breed, Prop } from './murge.ts'
import type { createStreet } from './street.ts'

export interface MurgaKit { geometry: Record<Breed, T.BufferGeometry>; map: T.Texture }

const breeds = ['desi', 'saur', 'bones'] as const
// Where each skeleton bends: hips, shoulders, the base of the neck and of the tail.
const joints: Record<Breed, { hip: [number, number]; arm: [number, number, number]; neck: [number, number]; tail: [number, number]; head: [number, number]; top: number; beak: [number, number] }> = {
  desi: { hip: [.35, -.01], arm: [.15, .57, .05], neck: [.54, .15], tail: [.56, -.24], head: [.955, .335], top: 1.03, beak: [.935, .5] },
  saur: { hip: [.55, -.02], arm: [.15, .62, .2], neck: [.66, .25], tail: [.69, -.48], head: [.94, .48], top: 1.01, beak: [.9, .7] },
  bones: { hip: [.55, -.13], arm: [.1, .57, .13], neck: [.57, .17], tail: [.62, -.28], head: [.955, .33], top: 1.02, beak: [.93, .52] },
}

// See tools/art/murga_paint.py for the layout.
export async function loadMurge(low: boolean, url: (file: string) => string): Promise<MurgaKit> {
  const tag = low ? '-low' : ''
  const [data, map] = await Promise.all([
    fetch(url(`murga${tag}.bin`)).then(r => { if (!r.ok) throw new Error('No chickens'); return r.arrayBuffer() }),
    new T.TextureLoader().loadAsync(url(`murga${tag}.webp`)),
  ])
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = low ? 2 : 4
  const size = new DataView(data).getUint32(0, true)
  const head: { name: Breed; vertices: number; indices: number }[] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)))
  const all = head.reduce((n, h) => n + h.vertices, 0), every = head.reduce((n, h) => n + h.indices, 0)
  let at = 4 + size
  const position = new Int16Array(data, at, all * 3), uv = new Uint16Array(data, at += all * 6, all * 2), index = new Uint16Array(data, at += all * 4, every)
  const normal = new Int8Array(data, at += every * 2, all * 3), rig = new Uint8Array(data, at += all * 3, all * 2)
  const geometry = {} as MurgaKit['geometry']
  let v = 0, i = 0
  for (const [tile, { name, vertices, indices }] of head.entries()) {
    const g = new T.BufferGeometry(), p = new Float32Array(vertices * 3), t = new Float32Array(vertices * 2), r = new Float32Array(vertices * 2)
    for (let k = 0; k < p.length; k++) p[k] = position[v * 3 + k] / 16384 * 1.6
    for (let k = 0; k < vertices; k++) {
      t[k * 2] = (uv[(v + k) * 2] / 65535 + tile) / head.length
      t[k * 2 + 1] = uv[(v + k) * 2 + 1] / 65535
      r[k * 2] = rig[(v + k) * 2]
      r[k * 2 + 1] = rig[(v + k) * 2 + 1] / 100
    }
    g.setAttribute('position', new T.BufferAttribute(p, 3))
    g.setAttribute('normal', new T.BufferAttribute(normal.slice(v * 3, (v + vertices) * 3), 3, true))
    g.setAttribute('uv', new T.BufferAttribute(t, 2))
    g.setAttribute('rig', new T.BufferAttribute(r, 2))
    g.setIndex(new T.BufferAttribute(index.slice(i, i + indices), 1))
    geometry[name] = g
    v += vertices
    i += indices
  }
  return { geometry, map }
}

// `mood` is phase, pace, wings and peck. `hen` is 1 for a small tail and comb.
function rigged(breed: Breed) {
  const j = joints[breed], f = (n: number) => n.toFixed(3)
  return (shader: { vertexShader: string }) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 rig; attribute vec4 mood; attribute float hen;
      vec2 swing(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      vec3 flesh(vec3 p, float solid){
        float w=rig.y, side=position.x<0.?-1.:1.;
        if(rig.x>5.5&&rig.x<6.5){ vec2 o=vec2(${f(j.tail[0])},${f(j.tail[1])})*solid; p.x*=mix(1.,.8,hen); p.yz=(p.yz-o)*mix(1.,.56,hen)+o;
          p.yz=swing(p.yz-o,-.1*sin(mood.x*2.)*mood.y-.25*mood.z)+o; }
        if(rig.x>6.5){ vec2 o=vec2(${f(j.head[0])},${f(j.head[1])})*solid; p=vec3(p.x,(p.yz-o)*mix(1.,.68,hen)+o); }
        if(rig.x>.5&&rig.x<2.5){ vec2 o=vec2(${f(j.hip[0])},${f(j.hip[1])})*solid; float t=mood.x+(rig.x<1.5?0.:3.1416);
          p.yz=swing(p.yz-o,-sin(t)*.92*mood.y*w)+o; p.y+=max(0.,cos(t))*.1*mood.y*w*solid; }
        if(rig.x>2.5&&rig.x<4.5){ vec2 o=vec2(side*${f(j.arm[0])},${f(j.arm[1])})*solid; float a=mood.z*(1.05+.85*sin(mood.x*2.3));
          p.xy=swing(p.xy-o,side*a)+o; p.z+=.05*mood.z*solid; }
        if(rig.x>4.5&&rig.x<5.5||rig.x>6.5){ vec2 o=vec2(${f(j.neck[0])},${f(j.neck[1])})*solid;
          p.yz=swing(p.yz-o,mood.w*w)+o; p.z+=.05*sin(mood.x*2.)*mood.y*w*solid; }
        p.y+=.03*abs(sin(mood.x))*mood.y*solid;
        return p;
      }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = flesh(normal, 0.);')
      .replace('#include <begin_vertex>', 'vec3 transformed = flesh(position, 1.);')
  }
}

const tint = new T.Color()
function dyed(g: T.BufferGeometry, hex: number, shade = 0) {
  const geo = g.index ? g.toNonIndexed() : g, n = geo.attributes.position.count, c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    tint.setHex(hex).multiplyScalar(1 - shade * (.5 + .5 * Math.sin(i * 12.9 + geo.attributes.position.getY(i) * 40)))
    tint.toArray(c, i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(c, 3))
  if (!geo.attributes.normal) geo.computeVertexNormals()
  for (const key of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(key)) geo.deleteAttribute(key)
  return geo
}
const merge = (...list: T.BufferGeometry[]) => mergeGeometries(list)!
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d)
const rod = (r: number, l: number, sides = 6, r2 = r) => new T.CylinderGeometry(r2, r, l, sides)

// What they carry. Head things sit on the crown, beak things at the beak, the rest about the body.
function props(low: boolean) {
  const round = low ? 9 : 16
  const list: Record<Exclude<Prop, 'auto'>, { at: 'head' | 'beak' | 'over' | 'front' | 'under' | 'side' | 'whole'; geometry: T.BufferGeometry; shine?: 'steel' | 'brass' | 'light' }> = {
    kadhai: { at: 'head', shine: 'steel', geometry: merge(
      dyed(new T.SphereGeometry(.13, round, 5, 0, 7, 0, 1.42).translate(0, -.075, 0), 0xb9bec0),
      dyed(new T.TorusGeometry(.129, .012, 4, round).rotateX(Math.PI / 2).translate(0, -.055, 0), 0xd9dcdc),
      ...[-1, 1].map(x => dyed(new T.TorusGeometry(.028, .009, 4, 7).rotateX(Math.PI / 2).translate(x * .155, -.055, 0), 0xd9dcdc))) },
    cap: { at: 'head', geometry: merge(
      dyed(rod(.1, .05, round, .135).translate(0, .01, 0), 0xf4f1e6), dyed(rod(.103, .028, round).translate(0, -.022, 0), 0x22201d),
      dyed(new T.SphereGeometry(.1, 7, 3, 0, Math.PI, 0, 1.3).scale(1, .16, 1).rotateX(.25).translate(0, -.03, .05), 0x161514)) },
    shades: { at: 'head', geometry: merge(...[-1, 1].flatMap(x => [
      dyed(box(.012, .052, .085).translate(x * .078, -.055, .035), 0x0a0a0f), dyed(box(.01, .012, .12).translate(x * .08, -.04, -.05), 0xff3d9a)]),
      dyed(box(.17, .016, .014).translate(0, -.035, .085), 0xff3d9a)) },
    lamp: { at: 'head', shine: 'light', geometry: merge(
      dyed(rod(.06, .05, 7).translate(0, .01, 0), 0x3b2a1c), dyed(rod(.032, .62, 7).translate(0, .36, 0), 0xffffff), dyed(rod(.04, .05, 7).translate(0, .67, 0), 0xb8b8b0)) },
    trumpet: { at: 'beak', shine: 'brass', geometry: merge(
      dyed(rod(.013, .3, 6).rotateX(Math.PI / 2).translate(0, 0, .15), 0xffc94e), dyed(new T.CylinderGeometry(.016, .105, .17, round, 1, true).rotateX(-Math.PI / 2).translate(0, 0, .37), 0xffd77a),
      dyed(new T.TorusGeometry(.055, .012, 4, 10).scale(1, 1, 1.9).rotateY(Math.PI / 2).translate(0, -.035, .17), 0xe9ad35)) },
    bat: { at: 'beak', geometry: merge(dyed(rod(.018, .18, 6).rotateZ(Math.PI / 2).translate(.06, 0, .01), 0x2a2320), dyed(box(.44, .095, .035).translate(.36, 0, .01), 0xe0bd84, .12)) },
    umbrella: { at: 'over', geometry: (() => {
      const top = new T.ConeGeometry(.58, .24, 8, 1, true).translate(0, 1.72, 0)
      return merge(dyed(top, 0xffffff), dyed(top.clone().scale(.985, 1, .985).translate(0, -.006, 0), 0x6a6a6a), dyed(rod(.012, .95, 5).translate(0, 1.32, 0), 0x8b8478), dyed(rod(.02, .1, 5).translate(0, .87, 0), 0x5b3b22))
    })() },
    charpai: { at: 'front', geometry: merge(
      ...[-.4, .4].map(x => dyed(rod(.032, 1.12, 6).translate(x, .58, 0), 0x6b4226, .2)), ...[.06, 1.1].map(y => dyed(rod(.03, .86, 6).rotateZ(Math.PI / 2).translate(0, y, 0), 0x6b4226, .2)),
      ...[[-.4, .06], [.4, .06], [-.4, 1.1], [.4, 1.1]].map(([x, y]) => dyed(rod(.034, .3, 6).rotateX(Math.PI / 2).translate(x, y, .12), 0x7c4e2c, .2)),
      ...Array.from({ length: 7 }, (_, i) => dyed(box(.76, .1, .014).translate(0, .15 + i * .145, 0), i % 2 ? 0xd9c39a : 0xb94a3a, .1))) },
    door: { at: 'under', geometry: merge(dyed(box(.72, .07, 1.62), 0x2f8f8a, .1), ...[-.38, .38].map(z => dyed(box(.5, .09, .6).translate(0, 0, z), 0x3fa9a0, .1)), dyed(new T.SphereGeometry(.035, 6, 5).translate(.28, .06, .05), 0xd8a53c)) },
    bag: { at: 'side', geometry: merge(dyed(box(.1, .2, .28).translate(.28, .36, .02), 0x8a5a30, .12), dyed(box(.104, .03, .284).translate(.28, .42, .02), 0x4a2f1a), dyed(new T.TorusGeometry(.06, .01, 4, 9).rotateY(Math.PI / 2).translate(.28, .47, .02), 0x4a2f1a)) },
    drum: { at: 'whole', geometry: merge(
      dyed(new T.CylinderGeometry(.2, .2, .5, round, 3).rotateZ(Math.PI / 2).translate(0, .42, .33), 0xb3352a, .08),
      ...[-.25, .25].flatMap(x => [dyed(rod(.19, .015, round).rotateZ(Math.PI / 2).translate(x * 1.03, .42, .33), 0xf3e6c8), dyed(new T.TorusGeometry(.2, .018, 4, round).rotateY(Math.PI / 2).translate(x, .42, .33), 0xe2b34a)])) },
    parcel: { at: 'whole', geometry: merge(dyed(box(1.15, 1, 1.15).translate(0, .5, 0), 0xb98a55, .07), ...[0, Math.PI / 2].map(a => dyed(box(1.17, 1.02, .1).rotateY(a).translate(0, .5, 0), 0xdccba4)),
      dyed(box(.3, .22, .02).translate(.25, .62, .585), 0xf5efdf)) },
  }
  return list
}

export function createMurge(scene: T.Scene, kit: MurgaKit, maps: Record<string, T.Texture>, glow: T.Texture, street: ReturnType<typeof createStreet>, low: boolean) {
  const group = new T.Group(), rand = Math.random
  group.visible = false
  scene.add(group)
  const pose = new T.Object3D(), local = new T.Matrix4(), held = new T.Matrix4(), turn = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0)
  const colour = new T.Color()
  function instanced(geometry: T.BufferGeometry, material: T.Material, most: number, shadow = false) {
    const mesh = new T.InstancedMesh(geometry, material, most)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, colour.setHex(0xffffff))
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = shadow && !low
    mesh.count = 0
    group.add(mesh)
    return mesh
  }
  const flesh = {} as Record<Breed, { mesh: T.InstancedMesh; mood: T.InstancedBufferAttribute; hen: T.InstancedBufferAttribute; most: number }>
  for (const breed of breeds) {
    const most = { desi: 380, saur: 160, bones: 180 }[breed], geometry = kit.geometry[breed]
    const mood = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(T.DynamicDrawUsage), hen = new T.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('mood', mood)
    geometry.setAttribute('hen', hen)
    const material = new T.MeshStandardMaterial({ map: kit.map, bumpMap: kit.map, bumpScale: low ? .7 : 1.1, roughness: breed === 'bones' ? .82 : .7 })
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
    material.onBeforeCompile = depth.onBeforeCompile = rigged(breed)
    material.customProgramCacheKey = depth.customProgramCacheKey = () => `murga-${breed}`
    const mesh = instanced(geometry, material, most, true)
    mesh.receiveShadow = true
    mesh.customDepthMaterial = depth
    flesh[breed] = { mesh, mood, hen, most }
  }
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide })
  const finish = {
    steel: new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .36, side: T.DoubleSide }),
    brass: new T.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .3, emissive: 0x4a2c06, side: T.DoubleSide }),
    light: new T.MeshBasicMaterial({ vertexColors: true }),
  }
  const wear = props(low), gear = Object.fromEntries(Object.entries(wear).map(([name, { geometry, shine }]) =>
    [name, instanced(geometry, shine ? finish[shine] : cloth, name === 'parcel' || name === 'drum' ? 48 : 150, true)])) as Record<Exclude<Prop, 'auto'>, T.InstancedMesh>
  const blob = instanced(new T.PlaneGeometry().rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, color: 0x150d08, opacity: .8 }), 420)
  blob.renderOrder = 1
  const shell = new T.SphereGeometry(.5, low ? 10 : 16, low ? 8 : 12)
  {
    const p = shell.attributes.position
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = .76 * (1 - .24 * y); p.setXYZ(i, p.getX(i) * w, y, p.getZ(i) * w) }
    shell.computeVertexNormals()
  }
  const freckle = new T.CanvasTexture((() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')!
    x.fillStyle = '#f6ead2'
    x.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(150,92,48,${.15 + rand() * .4})`; x.beginPath(); x.arc(rand() * 64, rand() * 64, .5 + rand() * 1.5, 0, 7); x.fill() }
    return c
  })())
  freckle.colorSpace = T.SRGBColorSpace
  const eggs = instanced(shell, new T.MeshStandardMaterial({ map: freckle, roughness: .42 }), 48, true)
  const yolk = instanced(merge(dyed(new T.CircleGeometry(.62, 11).rotateX(-Math.PI / 2), 0xfff6e4), dyed(new T.SphereGeometry(.2, 9, 4, 0, 7, 0, 1.5).scale(1, .4, 1), 0xffb01f)), new T.MeshStandardMaterial({ vertexColors: true, roughness: .25 }), 24)
  const sparks = instanced(box(.05, .05, 1), new T.MeshBasicMaterial({ color: 0xbff4ff }), 90)
  const paper = instanced((() => {
    const g = new T.PlaneGeometry(.5, 2.1, 1, 9), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, .07 * Math.sin(y * 4.3) + .1 * Math.max(0, Math.abs(y) - .8)) }
    g.rotateX(-Math.PI / 2).computeVertexNormals()
    return dyed(g, 0xfffaf0)
  })(), cloth, 2)
  const inkLines = instanced(dyed(box(.3, .004, .035), 0x3b342c), cloth, 24)
  // Loose feathers.
  const plumes = low ? 260 : 620
  const fluff = instanced((() => {
    const g = new T.PlaneGeometry(.1, .32, 1, 3), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (y > .1 ? .25 : y < -.1 ? .3 : 1)); p.setZ(i, .5 * y * y) }
    g.computeVertexNormals()
    return g
  })(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 }), plumes)
  const loose = Array.from({ length: plumes }, () => ({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: 0, life: 0, c: new T.Color(), s: 1 }))
  let nextPlume = 0
  const dyes = { desi: [0xd98a3c, 0xf3e3c6, 0x8f3a14, 0xffffff, 0x1f4a40], saur: [0xb5541a, 0x1e6a5d, 0x2b1611, 0xd99a52], bones: [0xf1e4c4, 0xa08a66, 0xffffff] }
  function burst(x: number, y: number, z: number, n: number, breed: Breed, dx = 0, dz = 0, wide = .8) {
    for (let i = 0; i < n; i++) {
      const f = loose[nextPlume++ % plumes]
      f.p.set(x + (rand() - .5) * wide, y + rand() * wide, z + (rand() - .5) * wide)
      f.v.set((rand() - .5) * 7 + dx, 1.5 + rand() * 5.5, (rand() - .5) * 7 + dz)
      f.r.set(rand() * 6, rand() * 6, rand() * 6)
      f.w = (rand() - .5) * 12
      f.life = 1.3 + rand() * 1.7
      f.s = .7 + rand() * .9
      f.c.setHex(dyes[breed][Math.floor(rand() * dyes[breed].length)])
    }
  }

  // Autos they have borrowed, and the train.
  function fitted(name: string, long: number) {
    const model = street.model(name), frame = new T.Group(), size = new T.Box3().setFromObject(model), span = size.getSize(new T.Vector3())
    model.scale.setScalar(long / span.z)
    model.position.set(-(size.min.x + size.max.x) / 2, -size.min.y, -(size.min.z + size.max.z) / 2).multiplyScalar(long / span.z)
    frame.add(model)
    frame.visible = false
    group.add(frame)
    return { frame, high: span.y * long / span.z, wide: span.x * long / span.z }
  }
  const autos = Array.from({ length: low ? 5 : 7 }, () => fitted('tuk', 2.75))
  let train: ReturnType<typeof fitted> | undefined
  // The home-made dinosaur. A box, some sacks, a great deal of rope.
  const puppet = new T.Group()
  {
    const sack = new T.MeshStandardMaterial({ map: maps.canvas, color: 0xd8b98a, roughness: .95 }), card = new T.MeshStandardMaterial({ map: maps.plank, color: 0xffd9a0, roughness: .9 })
    const tarp = new T.MeshStandardMaterial({ map: maps.canvas, color: 0x3f7fb0, roughness: .6, side: T.DoubleSide }), plain = cloth
    const add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const mesh = new T.Mesh(g, m)
      mesh.position.set(x, y, z)
      mesh.rotation.set(rx, ry, rz)
      mesh.castShadow = !low
      puppet.add(mesh)
      return mesh
    }
    add(new T.SphereGeometry(.5, 12, 9).scale(.92, .86, 1.5), sack, 0, .98, -.1, -.12)
    add(new T.CylinderGeometry(.3, .44, .8, 9), sack, 0, 1.45, .58, .62)
    add(new T.SphereGeometry(.52, 11, 6, 0, 7, 0, 1.25).scale(1, .9, 1.45), tarp, 0, 1.02, -.16, -.12)
    for (let i = 0; i < 4; i++) add(new T.CylinderGeometry(.2 - .04 * i, .25 - .045 * i, .42, 8), i % 2 ? tarp : sack, .05 * i, .98 + .05 * i, -.95 - .36 * i, 1.5)
    const head = new T.Group(), jaw = new T.Mesh(box(.5, .12, .74).translate(0, -.06, .37), card)
    const skull = new T.Mesh(box(.56, .42, .84).translate(0, .21, .36), card)
    skull.rotation.z = .05
    jaw.name = 'jaw'
    jaw.rotation.x = .3
    head.add(skull, jaw)
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const [y, flip, on] of [[0, Math.PI, skull], [0, 0, jaw]] as const) {
      const tooth = new T.Mesh(dyed(new T.ConeGeometry(.045, .12, 3).rotateX(flip).translate(0, y, 0), 0xfff8ea), plain)
      tooth.position.set(s * .25, flip ? -.05 : .05, .12 + i * .12)
      on.add(tooth)
    }
    // Two eyes, not a pair.
    for (const [s, r, y] of [[-1, .11, .36], [1, .085, .31]] as const) {
      const eye = new T.Mesh(merge(dyed(rod(r, .03, 14).rotateZ(Math.PI / 2), 0xffffff), dyed(rod(r * .48, .04, 10).rotateZ(Math.PI / 2).translate(0, -.02, .03), 0x111111)), plain)
      eye.position.set(s * .295, y, .26)
      head.add(eye)
    }
    for (let i = 0; i < 3; i++) { const spike = new T.Mesh(dyed(new T.ConeGeometry(.09, .24, 4), 0xf4efe2), plain); spike.position.set(0, .5, .1 - i * .2); spike.rotation.x = -.4; head.add(spike) }
    head.position.set(0, 1.78, .86)
    head.name = 'head'
    puppet.add(head)
    for (const s of [-1, 1]) add(dyed(box(.06, .3, .06), 0xb98a55), plain, s * .42, 1.14, .62, -.7)
    for (let i = 0; i < 4; i++) add(dyed(new T.TorusGeometry(.5 - .02 * i, .018, 4, 16).scale(.96, .92, 1), 0xa8824c), plain, 0, .99, .4 - i * .34, 0, 0, .1 * (i - 1.5))
    puppet.visible = false
    group.add(puppet)
  }
  // Points spread evenly over the big one's skin: a chicken on each makes Mahamurga, a mirror on each makes Disco Didi.
  const skin = (() => {
    const g = kit.geometry.desi, p = g.attributes.position, n = g.attributes.normal, ix = g.index!, rigs = g.attributes.rig, areas: number[] = []
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
    let total = 0
    for (let i = 0; i < ix.count; i += 3) {
      const joint = rigs.getX(ix.getX(i))
      a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2))
      total += joint === 0 || joint === 5 || joint > 2.5 && joint < 6.5 ? b.sub(a).cross(c.sub(a)).length() : 0
      areas.push(total)
    }
    return Array.from({ length: low ? 230 : 460 }, (_, k) => {
      const at = ((k + .5) / (low ? 230 : 460)) * total
      let i = areas.findIndex(x => x >= at)
      if (i < 0) i = areas.length - 1
      // Somewhere inside the triangle, so a big one isn't all corners.
      const u = (k * .7549) % 1, w = (k * .5698) % 1, [e, f] = u + w > 1 ? [1 - u, 1 - w] : [u, w], on = new T.Vector3(), out = new T.Vector3()
      for (const [j, part] of [1 - e - f, e, f].entries()) {
        const t = ix.getX(i * 3 + j)
        on.addScaledVector(a.fromBufferAttribute(p, t), part)
        out.addScaledVector(a.fromBufferAttribute(n, t), part)
      }
      return { p: on, n: out.normalize(), seat: Math.sin(k * 91.7) * .5 + .5 }
    })
  })()
  const mirrors = instanced(box(.056, .056, .01), new T.MeshBasicMaterial({}), skin.length)

  const counts = { desi: 0, saur: 0, bones: 0 }
  // Chickens of every colour a village has.
  function plumage(b: { seat: number; breed: Breed }) {
    const k = b.seat * 97.3 % 1, l = b.seat * 31.7 % 1
    if (b.breed === 'bones') return colour.setScalar(.86 + .28 * k)
    if (b.breed === 'saur') return colour.setRGB(.86 + .34 * k, .86 + .3 * l, .8 + .3 * k)
    if (k < .24) return colour.setRGB(2.5, 3.1, 4.4)
    if (k < .36) return colour.setRGB(.34, .3, .32)
    if (k < .48) return colour.setRGB(1.35, 1.6, 1.8)
    return colour.setRGB(.9 + .4 * l, .88 + .36 * l, .84 + .3 * k)
  }
  function put(breed: Breed, matrix: T.Matrix4, seat: number, phase: number, pace: number, wings: number, peck: number, dye?: T.Color, hen = seat * 13.7 % 1 < .56 ? 1 : 0) {
    const f = flesh[breed], i = counts[breed]
    if (i >= f.most) return
    counts[breed]++
    f.mesh.setMatrixAt(i, matrix)
    f.mesh.setColorAt(i, dye ?? plumage({ seat, breed }))
    f.mood.setXYZW(i, phase, pace, wings, peck)
    f.hen.setX(i, hen)
  }
  function wearing(prop: Exclude<Prop, 'auto'>, matrix: T.Matrix4, breed: Breed, peck: number, dye = 0xffffff) {
    const mesh = gear[prop], j = joints[breed]
    if (mesh.count >= mesh.instanceMatrix.count) return
    const { at } = wear[prop]
    if (at === 'head' || at === 'beak') {
      // Follow the neck exactly as the shader bends it.
      const [y, z] = at === 'head' ? [j.top, j.head[1]] : j.beak
      v.set(0, y - j.neck[0], z - j.neck[1]).applyAxisAngle(axisX, peck)
      held.compose(v.set(0, v.y + j.neck[0], v.z + j.neck[1]), q.setFromAxisAngle(axisX, peck), one)
    } else if (at === 'front') held.makeTranslation(0, 0, .56)
    else if (at === 'under') held.makeTranslation(0, -.04, 0)
    else held.identity()
    mesh.setMatrixAt(mesh.count, held.premultiply(matrix))
    mesh.setColorAt(mesh.count++, colour.setHex(dye))
  }
  const axisX = new T.Vector3(1, 0, 0), brollies = [0x1c1c22, 0x1c1c22, 0xb3352a, 0x1f5f6b, 0xe0a63a]
  function dark(x: number, y: number, z: number, size: number, high: number) {
    if (blob.count >= 420) return
    pose.position.set(x, y + .055, z)
    pose.rotation.set(0, 0, 0)
    pose.scale.setScalar(size * clamp(1.5 - high * .14, .4, 1.5))
    pose.updateMatrix()
    blob.setMatrixAt(blob.count++, pose.matrix)
  }
  const floor = (run: Run, d: number, x: number) => {
    const s = run.at + d - run.distance
    // Past the seam the next stretch has its own hills; the run knows both.
    return run.ground(s, clamp(x, -5.6, 5.6))
  }

  function bird(run: Run, b: Bird, place: (d: number, x: number) => number) {
    if (b.state === 'come' && b.wait > 0) return
    const s = run.at + b.d - run.distance, gap = b.d - run.distance
    if (gap > 78 || gap < -24 || b.y < -1.25) return
    const ground = floor(run, b.d, b.x), x = place(s, b.x), y = ground + b.y, shrink = b.state === 'flee' && run.arrived ? clamp((3 - b.at) * 1.4, 0, 1) : 1
    const size = b.size * shrink
    if (size < .05) return
    const air = b.state === 'air', down = b.state === 'down'
    if (b.prop === 'auto') {
      const auto = autos.find(a => !a.frame.visible)
      if (auto) {
        auto.frame.visible = true
        auto.frame.position.set(x, y, -s)
        auto.frame.rotation.set(air ? b.tumble * .5 : .02 * Math.sin(run.time * 23 + b.seat * 9), Math.PI - b.yaw + (air ? b.tumble * .3 : 0), air ? b.tumble * .7 : .04 * Math.sin(run.time * 17 + b.seat * 7), 'YXZ')
        auto.frame.updateMatrix()
        // One at the handlebar, and the rest hanging out of it.
        for (const [dx, dy, dz, look] of [[0, .62, .42, 0], [-.66, .5, -.35, -.9], [.66, .5, -.3, .9], [0, 1.72, -.3, 0]] as const) {
          local.compose(v.set(dx, dy, dz), q.setFromAxisAngle(up, look), one).premultiply(auto.frame.matrix)
          put('desi', local, (b.seat + dx + dy) % 1, run.time * 9 + dx, 0, dx ? .6 : .1, .25 * Math.sin(run.time * 8 + dx * 9))
        }
        dark(x, ground, -s, 3.2, b.y)
        return
      }
    }
    pose.position.set(x, y, -s)
    if (air || down) {
      // Over and over about its middle, then flat on its side.
      pose.rotation.set(air ? b.tumble : 0, Math.PI - b.yaw, down ? (b.seat < .5 ? -1 : 1) * 1.42 : b.tumble * .35, 'YXZ')
      pose.scale.setScalar(size)
      pose.updateMatrix()
      pose.matrix.multiply(turn.makeTranslation(0, down ? -.3 : -.5, 0))
      if (air) pose.matrix.elements[13] += .5 * size
      if (down) pose.matrix.elements[13] += .16 * size
    } else {
      pose.rotation.set(b.way === 'surf' || b.enter === 'surf' && b.state === 'come' ? -.12 : 0, Math.PI - b.yaw, b.way === 'float' ? .4 * Math.sin(run.time + b.seat * 9) : 0, 'YXZ')
      pose.scale.setScalar(size)
      pose.updateMatrix()
    }
    if (b.prop === 'parcel' && !air) {
      wearing('parcel', pose.matrix, b.breed, 0)
      dark(x, ground, -s, 2.2, b.y)
      return
    }
    put(b.breed, pose.matrix, b.seat, b.phase, b.pace, b.wings, b.peck)
    if (b.prop && b.prop !== 'auto') wearing(b.prop, pose.matrix, b.breed, b.peck, b.prop === 'umbrella' ? brollies[Math.floor(b.seat * 50) % brollies.length] : 0xffffff)
    dark(x, ground, -s, size * 1.3, Math.max(0, b.y))
  }

  // A point on its skin, once its head has moved.
  function nod(p: T.Vector3, peck: number) {
    v.copy(p)
    return v.y > .6 && v.z > .1 ? v.set(v.x, v.y - .54, v.z - .15).applyAxisAngle(axisX, peck).add(shoulder) : v
  }
  const shoulder = new T.Vector3(0, .54, .15)

  function giant(run: Run, boss: Boss, place: (d: number, x: number) => number) {
    const s = run.at + boss.d - run.distance, x = place(s, boss.x), ground = floor(run, boss.d, boss.x), { time } = run, t = boss.at, S = boss.size
    const hurt = Math.max(0, 1 - (time - boss.hitAt) * 6), face = Math.PI - Math.atan2(run.x - boss.x, run.distance + .3 * run.size - boss.d)
    const wind = boss.state === 'wind' ? clamp(t / .5, 0, 1) : boss.state === 'strike' ? clamp(1 - t * 6, 0, 1) : 0, strike = boss.state === 'strike' ? Math.sin(clamp(t / .5, 0, 1) * Math.PI) : 0
    const dizzy = boss.state === 'stun' ? 1 : 0, over = boss.state === 'down' ? clamp(t / .8, 0, 1) ** 2 : 0, land = boss.state === 'idle' ? Math.exp(-t * 5) * Math.sin(t * 22) * .12 : 0
    pose.position.set(x, ground + boss.y, -s)
    pose.rotation.set(-.3 * wind + .45 * strike + .09 * hurt, face + .25 * Math.sin(time * 1.6) * (1 - wind) + dizzy * .5 * Math.sin(time * 6), .05 * Math.sin(time * 2.3) + dizzy * .22 * Math.sin(time * 4) + over * 1.5, 'YXZ')
    pose.scale.set(S * (1 + land), S * (1 - land), S * (1 + land))
    pose.updateMatrix()
    const peck = -.55 * wind + 1.35 * strike + .3 * dizzy * Math.sin(time * 5) + .08 * Math.sin(time * 2.6), wings = clamp(.1 + .85 * wind + .5 * hurt + .6 * dizzy + over, 0, 1)
    const phase = time * (7 + 9 * wind), sink = boss.state === 'down' ? clamp((3 - t) * 1.2, 0, 1) : 1
    if (sink < 1) pose.matrix.scale(v.setScalar(Math.max(.01, sink)))
    const big = pose.matrix.clone(), small = 1.2 / S
    dark(x, ground, -s, S * (boss.kind === 'mail' ? .9 : .62), boss.y)
    if (boss.kind === 'hawaldar' || boss.kind === 'bada' || boss.kind === 'disco') {
      colour.setRGB(1 + 1.4 * hurt, 1 + hurt, 1 + hurt)
      if (boss.kind === 'disco') colour.setRGB(.5, .46, .75)
      put('desi', big, .2, phase, .12, wings, peck, colour.clone(), boss.kind === 'disco' ? 1 : 0)
      if (boss.kind === 'hawaldar') wearing('cap', big, 'desi', peck)
      if (boss.kind === 'disco') {
        wearing('shades', big, 'desi', peck)
        for (const [i, m] of skin.entries()) {
          const flash = Math.sin(time * 7 + m.seat * 40) > .55
          local.compose(nod(m.p, peck).addScaledVector(m.n, .008), q.setFromUnitVectors(forward, m.n), one).premultiply(big)
          mirrors.setMatrixAt(i, local)
          mirrors.setColorAt(i, flash ? colour.setHSL((m.seat + time * .15) % 1, .8, .66).multiplyScalar(1.25) : colour.setHSL(.6 + .16 * m.seat, .3, .1 + .2 * m.seat))
        }
        mirrors.count = skin.length
      }
    } else if (boss.kind === 'mahamurga') {
      // Everyone holding on to everyone.
      const all = low ? 110 : 170, most = Math.round(all * (boss.state === 'down' ? clamp(1 - t * 2.4, 0, 1) : .55 + .45 * boss.hp / boss.max))
      colour.setRGB(.34, .2, .13)
      put('desi', local.copy(big).multiply(turn.makeScale(.9, .96, .9)), .2, phase, .12, wings * .8, peck, colour.clone(), 0)
      for (let i = 0; i < most; i++) {
        const m = skin[Math.floor((i * 7 % all) * skin.length / all)]
        nod(m.p, peck)
        q.setFromUnitVectors(up, m.n).multiply(new T.Quaternion().setFromAxisAngle(up, m.seat * 6.3))
        const k = (.13 + .05 * m.seat) * (1 + .1 * Math.sin(time * 9 + m.seat * 30))
        local.compose(v, q, new T.Vector3(k, k, k)).premultiply(big)
        put('desi', local, m.seat, time * 11 + m.seat * 9, .3, .35 + .4 * hurt + .5 * wind, .3 * Math.sin(time * 7 + m.seat * 20))
      }
    } else if (boss.kind === 'puppet') {
      puppet.visible = true
      puppet.matrix.copy(big)
      puppet.matrixAutoUpdate = false
      puppet.matrixWorldNeedsUpdate = true
      const head = puppet.getObjectByName('head')!, jaw = puppet.getObjectByName('jaw')!
      head.rotation.set(.1 - .5 * wind + .8 * strike + .05 * Math.sin(time * 5), .2 * Math.sin(time * 1.7), .06 * Math.sin(time * 3.1))
      jaw.rotation.x = .2 + .3 * Math.abs(Math.sin(time * 4)) + .5 * wind
      // Twenty legs, none of them in step, and some of the crew looking out.
      for (let i = 0; i < 18; i++) {
        local.compose(v.set((i % 3 - 1) * .27 + .05 * Math.sin(i * 5), 0, .6 - .22 * Math.floor(i / 3)), q.setFromAxisAngle(up, .1 * Math.sin(i * 7)), new T.Vector3(small, small * 1.25, small)).premultiply(big)
        put('desi', local, i * .37 % 1, time * 13 + i * 2.1, .9, 0, .9)
      }
      for (const [i, [px, py, pz, ry]] of ([[.38, 1, .3, 1.3], [-.4, 1.02, -.1, -1.4], [.3, 1.22, -.5, 1.1], [0, 1.52, 1.05, 0]] as const).entries()) {
        local.compose(v.set(px, py - .7 * small, pz), q.setFromAxisAngle(up, ry), new T.Vector3(small, small, small)).premultiply(big)
        put('desi', local, i * .29 + .05, time * 8 + i, 0, .25 + .6 * hurt, .3 * Math.sin(time * 9 + i * 2))
      }
    } else {
      train ??= fitted('coach', 2.6)
      train.frame.visible = true
      train.frame.matrixAutoUpdate = false
      train.frame.matrix.copy(big).multiply(turn.makeTranslation(0, .26 + .012 * Math.sin(time * 19), -.15))
      train.frame.matrixWorldNeedsUpdate = true
      // The last train has left. On its own feet.
      for (let i = 0; i < (low ? 20 : 28); i++) {
        local.compose(v.set((i % 2 ? 1 : -1) * .16, 0, 1.12 - (low ? .25 : .178) * Math.floor(i / 2)), q.identity(), new T.Vector3(small, small * 1.3, small)).premultiply(big)
        put('desi', local, i * .31 % 1, time * 15 + i * .9, 1, 0, .9)
      }
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1
        local.compose(v.set(side * train.wide * .44, .26 + train.high * .42, .75 - .4 * Math.floor(i / 2)), q.setFromAxisAngle(up, side * 1.45), new T.Vector3(small, small, small)).premultiply(big)
        put('desi', local, i * .17 % 1, time * 7 + i, 0, .2 + .7 * hurt, .3 * Math.sin(time * 8 + i * 3))
      }
      local.compose(v.set(0, .26 + train.high, .82), q.identity(), new T.Vector3(small * 1.6, small * 1.6, small * 1.6)).premultiply(big)
      put('desi', local, .2, time * 6, 0, wings, peck, undefined, 0)
      wearing('cap', local, 'desi', peck)
    }
  }
  const forward = new T.Vector3(0, 0, 1)

  // One of them walks up, puts the bill at his feet, looks at him, and runs.
  function billing(run: Run, place: (d: number, x: number) => number) {
    const finale = run.finale!
    if (finale.state !== 'bill' && !(finale.state === 'done' && run.arrived && !run.flock!.final)) return
    const rest = finale.desk, near = Math.hypot(run.x - rest.x, run.distance - rest.d) || 1, to = { x: (run.x - rest.x) / near, d: (run.distance - rest.d) / near }, turned = Math.PI - Math.atan2(to.x, to.d), hand = Math.sign(rest.x - run.x) || 1, u = finale.state === 'bill' ? run.time - finale.since : 9
    const walk = clamp(u / 1.05, 0, 1), away = clamp((u - 1.75) / .9, 0, 1), side = hand * (6.5 * (1 - walk) + 11 * away * away)
    const d = rest.d + .5 * (1 - walk), x = rest.x + side, s = run.at + d - run.distance, size = 1.25
    const drop = u > 1.1
    if (u < 2.65) {
      pose.position.set(place(s, x), floor(run, d, x), -s)
      pose.rotation.set(0, away > 0 ? 1.57 * hand : walk < 1 ? -1.57 * hand : turned, 0)
      pose.scale.setScalar(size)
      pose.updateMatrix()
      const peck = drop && !away ? -.35 : u > .95 && !away ? .9 : 0
      put('desi', pose.matrix, .41, run.time * (away ? 26 : 15), walk < 1 || away ? 1 : 0, away ? 1 : 0, peck, undefined, 0)
      dark(pose.position.x, pose.position.y, pose.position.z, size * 1.3, 0)
    }
    const at = drop ? { d: rest.d + 1.25 * to.d, x: rest.x + 1.25 * to.x } : { d: d, x: x - .5 * hand }, sb = run.at + at.d - run.distance
    pose.position.set(place(sb, at.x), floor(run, at.d, at.x) + (drop ? .07 : .86 * size), -sb)
    pose.rotation.set(0, drop ? turned + .25 : 1.57, 0)
    pose.scale.setScalar(size * 1.3)
    pose.updateMatrix()
    paper.setMatrixAt(0, pose.matrix)
    paper.setColorAt(0, colour.setHex(0xffffff))
    paper.count = 1
    for (let i = 0; i < 12; i++) {
      const z = -.85 + i * .15
      local.makeTranslation(i % 4 === 3 ? .08 : -.05, .07 * Math.sin(-z * 4.3) + .012, z).premultiply(pose.matrix)
      inkLines.setMatrixAt(i, local)
      inkLines.setColorAt(i, colour.setHex(i === 11 ? 0xff5533 : 0xffffff))
    }
    inkLines.count = 12
  }

  function update(run: Run, dt: number, clock: number, idle: boolean, reduced: boolean) {
    const flock = run.flock
    group.visible = !!flock && !idle
    if (!flock || idle) return
    counts.desi = counts.saur = counts.bones = 0
    for (const mesh of [blob, eggs, yolk, sparks, paper, inkLines, mirrors, fluff, ...Object.values(gear)]) mesh.count = 0
    for (const a of autos) a.frame.visible = false
    puppet.visible = false
    if (train) train.frame.visible = false
    // The road bends round the chickens as it does round everything else.
    const place = (s: number, x: number) => bend(s) + x
    for (const b of flock.birds) bird(run, b, place)
    if (flock.boss) giant(run, flock.boss, place)
    for (const e of flock.eggs) {
      if (eggs.count >= 48) break
      const s = run.at + e.d - run.distance, y = floor(run, e.d, e.x) + e.y, size = e.kind === 'roll' ? e.size : e.kind === 'hatch' ? 1.15 + .05 * Math.sin(clock * 30) * clamp(e.at - .5, 0, 1) : e.kind === 'ball' ? .46 : .52
      pose.position.set(place(s, e.x), y + .48 * size, -s)
      pose.rotation.set(e.kind === 'roll' ? (e.back ? -1 : 1) * e.at * 9 : e.kind === 'hatch' ? 0 : e.at * 9, 0, e.kind === 'roll' ? 1.57 : e.kind === 'hatch' ? .12 * Math.sin(clock * 24) * clamp(e.at - .4, 0, 1) : e.at * 5, 'YXZ')
      pose.scale.setScalar(size)
      pose.updateMatrix()
      eggs.setMatrixAt(eggs.count, pose.matrix)
      eggs.setColorAt(eggs.count++, colour.setHex(e.kind === 'ball' ? 0xffd0c4 : 0xffffff))
      dark(pose.position.x, y - e.y, -s, size * 1.1, e.y)
    }
    for (const m of flock.marks) {
      if (m.kind !== 'yolk' || yolk.count >= 24) continue
      const s = run.at + m.d - run.distance, age = run.time - m.at, size = (.7 + .35 * Math.abs(Math.sin(m.d * 9))) * clamp(age * 12, .2, 1)
      if (s < run.at - 12 || age > 9) continue
      pose.position.set(place(s, m.x), floor(run, m.d, m.x) + .05, -s)
      pose.rotation.set(Math.atan((floor(run, m.d + .5, m.x) - floor(run, m.d - .5, m.x))), m.d * 3, 0)
      pose.scale.set(size, size * clamp(9 - age, 0, 1), size)
      pose.updateMatrix()
      yolk.setMatrixAt(yolk.count, pose.matrix)
      yolk.setColorAt(yolk.count++, colour.setHex(0xffffff))
    }
    for (const z of flock.sparks) {
      // Three crooked pieces between one chicken and the next.
      const from = new T.Vector3(place(0, z.a.x), 0, 0), to = new T.Vector3(place(0, z.b.x), 0, 0)
      for (const [b, p] of [[z.a, from], [z.b, to]] as const) p.set(place(run.at + b.d - run.distance, b.x), floor(run, b.d, b.x) + b.y + .6, -(run.at + b.d - run.distance))
      let last = from
      for (let i = 1; i < 4 && sparks.count < 90; i++) {
        const next = i === 3 ? to : from.clone().lerp(to, i / 3).add(v.set((rand() - .5) * .8, (rand() - .2) * .9, (rand() - .5) * .8))
        local.lookAt(last, next, up)
        local.setPosition(last.x / 2 + next.x / 2, last.y / 2 + next.y / 2, last.z / 2 + next.z / 2)
        sparks.setMatrixAt(sparks.count, local.multiply(turn.makeScale(1, 1, last.distanceTo(next))))
        sparks.setColorAt(sparks.count++, colour.setHex(0xffffff))
        last = next
      }
    }
    if (run.arrived) billing(run, place)
    for (const f of loose) {
      if (f.life <= 0) continue
      f.life -= dt
      f.v.y += (-1.5 - f.v.y) * Math.min(1, dt * 2.6)
      f.v.x *= 1 - Math.min(1, dt * 2.2)
      f.v.z *= 1 - Math.min(1, dt * 2.2)
      f.p.addScaledVector(f.v, dt)
      f.p.x += Math.sin(clock * 5 + f.w) * dt * .7
      if (!reduced) { f.r.x += f.w * dt * .5; f.r.z += f.w * dt * .35 }
      pose.position.copy(f.p)
      pose.rotation.copy(f.r)
      pose.scale.setScalar(f.s * clamp(f.life * 2, 0, 1))
      pose.updateMatrix()
      fluff.setMatrixAt(fluff.count, pose.matrix)
      fluff.setColorAt(fluff.count++, f.c)
    }
    for (const breed of breeds) {
      const { mesh, mood, hen } = flesh[breed]
      mesh.count = counts[breed]
      if (mesh.count) mood.needsUpdate = hen.needsUpdate = true
    }
    for (const mesh of [blob, eggs, yolk, sparks, paper, inkLines, mirrors, fluff, ...Object.values(gear), ...breeds.map(b => flesh[b].mesh)]) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  let lastLap = 0
  function cue(run: Run, { cue, at = 0, side = 1, boss, heavy }: Event) {
    const flock = run.flock
    if (!flock) return
    // Feathers hang in the world, so bring them along when the world starts again at a seam.
    if (run.lap !== lastLap) { if (run.lap === lastLap + 1) for (const f of loose) f.p.z += length; lastLap = run.lap }
    const S = run.size, here = bend(run.at) + run.x, z = -run.at, y = run.ground(run.at, run.x)
    if (cue === 'fowl') {
      const n = Math.min(low ? 26 : 60, (low ? 4 : 7) * at)
      burst(here + side * (.6 + .5 * S), y + .6 + .4 * S, z - 1.2 - S, n, flock.birds.find(b => b.state === 'air')?.breed ?? 'desi', side * (heavy ? 5 : 2), run.arrived ? -2 : -run.speed * .7, 1.2 + .9 * S)
    } else if (cue === 'bump') burst(here, y + .8, z - .6, 4, 'desi')
    else if (cue === 'flap') burst(here, y + 1.3 * S, z, low ? 4 : 8, 'desi', 0, 0, S)
    else if (cue === 'boss' && flock.boss) {
      const b = flock.boss, x = bend(run.at) + b.x, bz = -(run.at + b.d - run.distance)
      burst(x, y + .5 * b.size, bz, boss === 'down' ? (low ? 90 : 220) : boss === 'wind' ? 6 : low ? 18 : 40, 'desi', 0, 0, b.size)
    } else if (cue === 'crack') for (const e of flock.birds) if (e.enter === 'hatch' && e.at < .1) burst(bend(run.at) + e.x, y + .5, -(run.at + e.d - run.distance), 4, 'bones')
  }
  return { cue, update, group, reset() { for (const f of loose) f.life = 0; lastLap = 0 } }
}
