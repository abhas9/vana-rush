import * as T from 'three'
import { landmarks, type Landmark } from './bill'
import { landmarkAt } from './finale'
import { lapsPerLevel, levelsPerChapter } from './levels'
import { bend, heading, type Event, type Run } from './run'
import { fissures, looseFinishes, type LooseFinish } from './routeArt'

const { smoothstep } = T.MathUtils
const indigo = 0x30384b, enamel = 0x2b7470, ochre = 0xffbc46, ivory = 0xffedce, rustred = 0xc9492f
const haze: Record<Landmark, number> = { flyover: 0xdcc6af, toll: 0xdfc99e, sluice: 0xc6dcd8, gantry: 0xd0a98f, hall: 0xb39388, rockfall: 0xeadcc6 }
type Shape = 'box' | 'drum' | 'rock'

interface Chunk {
  mesh: T.InstancedMesh
  slot: number
  home: T.Vector3
  size: T.Vector3
  turn: T.Quaternion
  // Stands on the road, so even a small Rex goes through it.
  barrier: boolean
  p: T.Vector3
  v: T.Vector3
  q: T.Quaternion
  spin: T.Vector3
  state: 'fixed' | 'waiting' | 'falling' | 'rest'
  wait: number
  kick: number
}

type Put = (m: LooseFinish, shape: Shape, x: number, y: number, z: number, w: number, h: number, d: number,
  colour?: number, turn?: [number, number, number], barrier?: boolean) => void

// Coursed blocks with every other row offset, like the masonry it stands beside.
function masonry(put: Put, m: LooseFinish, x: number, y0: number, y1: number, z: number, w: number, d: number, high: number, colour = 0xffffff) {
  const rows = Math.max(1, Math.round((y1 - y0) / high)), h = (y1 - y0) / rows
  for (let i = 0; i < rows; i++) {
    const y = y0 + h * (i + .5), cut = w > 1.7 ? (i % 2 ? .36 : .64) : 1
    put(m, 'box', x - w * (1 - cut) / 2, y, z, w * cut, h, d, colour)
    if (cut < 1) put(m, 'box', x + w * cut / 2, y, z, w * (1 - cut), h, d, colour)
  }
}

function barrier(put: Put, half: number, colours: [number, number]) {
  const n = Math.round(half * 2 / 1.75), w = half * 2 / n
  for (let i = 0; i < n; i++) {
    const x = -half + w * (i + .5)
    put('concrete', 'box', x, .5, 1.5, w * .97, 1, .92, colours[i % 2], [0, .03 * Math.sin(i * 7), 0], true)
    put('plaster', 'box', x, 1.12, 1.5, w * .97, .26, .55, colours[(i + 1) % 2], undefined, true)
  }
  for (const y of [1.75, 2.45]) for (let i = 0; i < 3; i++) {
    put('wood', 'box', (i - 1) * half * .66, y, 1.35, half * .68, .34, .13, 0xffd9a0, [0, 0, .05 * Math.sin(i * 5 + y)], true)
  }
}

function coach(put: Put, y: number, half: number, colour: number) {
  const n = 4, w = half * 1.7 / n
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w
    put('iron', 'box', x, y + .5, 0, w * .98, 1, 2.6, colour)
    put('light', 'box', x, y + 1.42, 0, w * .84, .74, 2.52, 0x5a4a38)
    put('iron', 'box', x - w * .46, y + 1.42, 0, .2, .8, 2.62, colour)
    put('iron', 'box', x, y + 2.05, 0, w * .98, .5, 2.6, ivory)
    put('iron', 'drum', x, y - .12, .9, .34, .3, .34, indigo, [Math.PI / 2, 0, 0])
  }
}

function flyover(put: Put, k: number) {
  const half = 6.3 + .45 * k, top = 8.2 + k
  for (const s of [-1, 1]) {
    masonry(put, 'concrete', s * half, -.6, top - 1.5, 0, 2.2, 2.5, 1.5, 0xe6e2d8)
    put('plaster', 'box', s * half, 2.1, 0, 2.32, .5, 2.62, 0x7fabb6)
    put('concrete', 'box', s * half, top - 1.1, 0, 3.6, .8, 2.9)
    put('concrete', 'box', s * half, top - .35, 0, 5, .72, 3.1)
  }
  const deck = (y: number, reach: number) => {
    const n = 8 + k, w = reach * 2 / n
    for (let i = 0; i < n; i++) {
      const x = -reach + w * (i + .5)
      for (const z of [-1, 1]) put('concrete', 'box', x, y + .75, z * 1.03, w * .995, 1.5, 2.05, i % 3 ? 0xffffff : 0xe4ddd0)
      put('concrete', 'box', x, y + 1.86, 1.86, w * .995, .74, .36, i % 2 ? ochre : indigo)
      put('concrete', 'box', x, y + 1.86, -1.86, w * .995, .74, .36)
      if (i % 2) put('iron', 'box', x, y - .22, .9, w * 1.96, .46, .3, 0x797b7f)
    }
  }
  deck(top, half + 3.4)
  if (k > 1) {
    for (const s of [-1, 1]) masonry(put, 'concrete', s * half * .62, top + 1.5, top + 4.1, 0, 1.3, 1.7, 1.3, 0xd7d4cc)
    deck(top + 4.1, half + 1.6)
  }
  const roof = top + (k > 1 ? 5.6 : 1.5)
  for (const s of [-1, 1]) {
    put('iron', 'drum', s * (half - 2.2), roof + 1.7, -1.4, .1, 3.4, .1, enamel)
    put('light', 'box', s * (half - 2.7), roof + 3.4, -1.4, 1.3, .18, .42, 0xffe5ac)
  }
  if (k > 3) coach(put, roof + .3, half, 0x3d8f93)
  barrier(put, half - 1.3, [rustred, ivory])
}

function toll(put: Put, k: number) {
  const half = 7.6 + .35 * k, top = 6.6 + .85 * k
  const posts = [-1, -.36, .36, 1]
  for (const u of posts) {
    masonry(put, 'concrete', u * half, -.5, top, -.4, 1.05, 1.1, 1.35)
    if (Math.abs(u) === 1) put('iron', 'box', u * (half - .8), top - .9, -.4, 2.1, .24, .3, enamel, [0, 0, u * .75])
  }
  for (const u of [-.68, 0, .68]) {
    const x = u * half
    put('plaster', 'box', x, .6, .3, 1.7, 1.25, 2.1, 0x70b9a0, undefined, true)
    put('light', 'box', x, 1.7, .3, 1.56, .95, 1.96, 0x243f44, undefined, true)
    for (const s of [-1, 1]) put('plaster', 'box', x + s * .78, 1.7, 1.3, .16, .98, .16, ivory, undefined, true)
    put('iron', 'box', x, 2.32, .3, 2.1, .24, 2.6, ochre, undefined, true)
    put('light', 'box', x, 2.6, 1.3, .8, .26, .16, u ? 0xff6a45 : 0x62f3d3, undefined, true)
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    put('iron', 'box', s * (half * .34 + (i - 2) * .52), 1.15, 1.5, .52, .17, .17, i % 2 ? rustred : ivory, undefined, true)
  }
  const n = 9 + k, reach = half + 2, w = reach * 2 / n
  for (let level = 0; level < (k > 2 ? 2 : 1); level++) {
    const y = top + level * 2.7, r = level ? .72 : 1
    for (let i = 0; i < n; i++) {
      const x = (-reach + w * (i + .5)) * r
      for (const z of [-1, 1]) put('iron', 'box', x, y + .2, z * 1.55 - .3, w * r * .99, .4, 3.05, i % 2 ? enamel : 0x357f7a)
      put('plaster', 'box', x, y + .85, 2.72, w * r * .99, 1.3, .3, i % 2 ? ivory : ochre)
      put('light', 'box', x, y - .06, 1.8, w * r * .66, .1, .24, ivory)
      if (level) put('iron', 'box', x, y - 1.1, -.6, .16, 2.3, .16, indigo)
    }
  }
  if (k > 1) for (const s of [-1, 1]) {
    put('iron', 'drum', s * half * .5, top + 2.6, -1.2, .1, 4.4, .1, enamel)
    put('cloth', 'box', s * (half * .5 - s * .95), top + 3.8, -1.2, 1.8, 1.2, .08, s > 0 ? 0xff7655 : 0x61cec9)
  }
}

function sluice(put: Put, k: number) {
  const half = 5.4 + .45 * k, top = 8.4 + 1.05 * k
  for (const s of [-1, 1]) {
    masonry(put, 'concrete', s * (half + 1.3), -.6, top, 0, 2.7, 3.1, 1.6, 0xd9e0da)
    put('concrete', 'box', s * (half + 1.3), top + .3, 0, 3.4, .6, 3.7)
    put('iron', 'drum', s * half * .5, top + 2.1, .4, .95, .34, .95, enamel, [Math.PI / 2, 0, 0])
    put('iron', 'drum', s * half * .5, top + 2.1, .7, .3, .5, .3, ochre, [Math.PI / 2, 0, 0])
    for (let i = 0; i < 3 + k; i++) put('iron', 'box', s * half * .5, top - .6 - i * 1.1, .55, .2, 1.05, .2, 0x8a9492)
  }
  const n = Math.round(half * 2 / 1.15), w = half * 2 / n, rows = 2 + Math.floor((k + 1) / 2), h = (top - 1.4) / rows
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    put('wood', 'box', -half + w * (i + .5), h * (j + .5), 0, w * .96, h * .99, .55, [0xffd19a, 0xe7bd8e, 0xf3c795][(i + j) % 3], undefined, h * (j + .5) < 2.7)
  }
  for (let j = 0; j <= rows; j++) for (let i = 0; i < 4; i++) {
    put('iron', 'box', (i - 1.5) * half * .5, Math.max(.35, h * j - .1), .4, half * .5, .34, .2, enamel, undefined, j === 0)
  }
  const m = 7 + k, c = (half + 2.6) * 2 / m
  for (let i = 0; i < m; i++) {
    const x = (i - (m - 1) / 2) * c
    put('concrete', 'box', x, top + .9, 0, c * .99, .62, 2.7)
    if (i % 2) put('iron', 'box', x, top + 1.75, 1.2, .1, 1.1, .1, ochre)
    put('iron', 'box', x, top + 2.25, 1.2, c, .1, .1, ochre)
  }
  if (k > 2) for (const s of [-1, 1]) {
    masonry(put, 'plaster', s * (half + 1.3), top + .6, top + 3.6, -.2, 2.4, 2.4, 1, 0xc6d9d3)
    put('iron', 'box', s * (half + 1.3), top + 3.8, -.2, 3, .3, 3, rustred)
  }
}

function gantry(put: Put, k: number) {
  const half = 7 + .4 * k, top = 7.6 + .9 * k
  const truss = (y: number, deep: number, colour: number) => {
    const n = 8 + k, w = (half * 2 + 1.2) / n
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w
      for (const z of [-.75, .75]) {
        put('iron', 'box', x, y, z, w * .99, .3, .3, colour)
        put('iron', 'box', x, y + deep, z, w * .99, .3, .3, colour)
        put('iron', 'box', x, y + deep / 2, z, .17, Math.hypot(w, deep) * .94, .17, colour, [0, 0, (i % 2 ? 1 : -1) * Math.atan(w / deep)])
      }
      put('wood', 'box', x, y + .24, 0, w * .96, .14, 1.3, 0xe5c69f)
    }
  }
  for (const s of [-1, 1]) {
    const n = Math.round(top / 1.7), h = top / n
    masonry(put, 'concrete', s * half, -.5, .9, 0, 2, 2.2, 1.4)
    for (let i = 0; i < n; i++) {
      const y = .9 + (top - .9) * (i + .5) / n
      for (const z of [-.7, .7]) for (const e of [-.5, .5]) put('iron', 'box', s * half + e, y, z, .26, h, .26, 0x9d5b45)
      put('iron', 'box', s * half, y, .7, .14, h * 1.18, .14, 0x9d5b45, [0, 0, (i % 2 ? 1 : -1) * .75])
    }
  }
  truss(top, 1.7, 0x9d5b45)
  if (k > 1) {
    for (const s of [-1, 1]) for (const e of [-.5, .5]) put('iron', 'box', s * half * .7 + e, top + 2.9, 0, .28, 2.2, .28, indigo)
    truss(top + 4, 1.5, indigo)
  }
  const heads = 3 + Math.floor(k / 2)
  for (let i = 0; i < heads; i++) {
    const x = (i - (heads - 1) / 2) * half * 1.25 / Math.max(1, heads - 1) * 2 * .62
    put('iron', 'box', x, top - 1.35, .95, 1.05, 2.5, .6, 0x232a31)
    for (const [j, colour] of [0xff4a30, 0xffb63c, 0x3fe39a].entries()) {
      put('light', 'drum', x, top - .6 - j * .76, 1.3, .27, .14, .27, j === (i + k) % 3 ? colour : 0x33403c, [Math.PI / 2, 0, 0])
    }
    put('iron', 'box', x, top + .1, .95, .2, .6, .2, indigo)
  }
  if (k > 3) coach(put, top + 5.9, half, 0x8e3a33)
  barrier(put, half - 1.2, [rustred, ivory])
}

function hall(put: Put, k: number) {
  const half = 8 + .3 * k, floors = 1 + Math.ceil(k / 2), first = 4.9
  for (const u of [-1, -.34, .34, 1]) {
    masonry(put, 'brick', u * half, -.5, first, 0, 1.15, 1.7, 1.1, 0xffdcc6)
    put('plaster', 'box', u * half, first + .1, .1, 1.6, .5, 2.1, ivory)
  }
  for (const u of [-.67, 0, .67]) {
    const w = half * .55
    for (let j = 0; j < 9; j++) put('rust', 'box', u * half, .26 + j * .5, .2, w, .48, .16, [0x7fa9a3, 0xc06a4a, 0x7f93b4][u < 0 ? 0 : u ? 2 : 1], undefined, j < 5)
    for (let j = 0; j < 4; j++) put('cloth', 'box', u * half + (j - 1.5) * w / 4, first - .3, 1.7, w / 4 * .98, .1, 2.3, j % 2 ? 0xe8b33f : 0xbd4337, [.32, 0, 0])
  }
  const n = 6 + Math.ceil(k / 2), w = (half * 2 + 1.4) / n
  for (let f = 0; f <= floors; f++) {
    const y = first + .6 + f * 3.1
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w
      put('plaster', 'box', x, y, .15, w * .99, .42, 2, ivory)
      if (f === floors) {
        if (i % 2 === 0) put('brick', 'box', x, y + .7, .1, w * .7, .95, 1.1, 0xffd2b4)
        else put('plaster', 'box', x, y + .42, .1, w * .99, .4, .9, 0xe5b07f)
        continue
      }
      const lit = (i * 7 + f * 3 + k) % 3
      for (const s of [-1, 1]) for (const v of [0, 1]) put('brick', 'box', x + s * w * .37, y + .9 + v * 1.2, 0, w * .25, 1.2, 1.5, v ? 0xffd2b4 : 0xf3c6ac)
      put('light', 'box', x, y + 1.35, -.05, w * .5, 1.7, 1, lit ? 0xffa943 : 0x2b2a3a)
      put('wood', 'box', x, y + 1.35, .5, .1, 1.7, .1, 0x5e8f86)
      put('brick', 'box', x, y + 2.5, .05, w * .5, .5, 1.6, 0xffc9a4)
    }
  }
  for (let i = 0; i < 15 + k * 2; i++) {
    const u = i / (14 + k * 2) * 2 - 1
    put('light', 'drum', u * (half + .3), first + 1.5 - .8 * (1 - (u * 2 % 1) ** 2), 1.4, .13, .24, .13, [0xffcf5c, 0xff7a59, 0x6fe3d6][i % 3])
  }
}

function rockfall(put: Put, k: number) {
  const half = 8.2 + .3 * k, rows = 4 + Math.ceil(k * .8)
  let seed = 5 + k
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let j = 0; j < rows; j++) {
    const n = Math.max(2, 7 - Math.floor(j * .72)), wide = half * (1 - .62 * j / rows)
    for (let i = 0; i < n; i++) for (const z of j < rows - 1 ? [.2, -2] : [-.8]) {
      const size = 2.6 + roll() * 1.35 + (z < 0 ? .5 : 0)
      const x = (n === 1 ? 0 : i / (n - 1) * 2 - 1) * wide + (roll() - .5) * .8 + (j % 2 ? .5 : -.4)
      put((i + j) % 3 === 1 ? 'earth' : 'marble', 'rock', x, 1 + j * 1.72 + roll() * .4, z + roll() * .7, size * 1.12, size * .92, size,
        (i + j) % 3 === 1 ? 0xd8b896 : [0xf4ece0, 0xe2d6c8, 0xffffff][i % 3], [roll() * 6, roll() * 6, roll() * 6], j === 0)
    }
  }
  for (let i = 0; i < 4 + k; i++) {
    const x = (i / (3 + k) * 2 - 1) * half * .72
    put('wood', 'drum', x, 1.8 + roll() * (2 + k), 1.7, .26, 4.2, .26, 0xd8b088, [.5 + roll() * .5, 0, roll() * 3 - 1.5], i % 2 === 0)
  }
}

const plans: Record<Landmark, (put: Put, scale: number) => void> = { flyover, toll, sluice, gantry, hall, rockfall }

// A lamp somewhere behind dirty glass, not a sheet of colour.
function pane() {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  canvas.width = canvas.height = 128
  const lamp = c.createRadialGradient(70, 44, 4, 62, 62, 92)
  lamp.addColorStop(0, '#ffffff')
  lamp.addColorStop(.3, '#d9cdb8')
  lamp.addColorStop(1, '#574a40')
  c.fillStyle = lamp
  c.fillRect(0, 0, 128, 128)
  let seed = 11
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
  // Runs of grime, a few smears, and dirt gathered along the sill and frame.
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `rgba(38,30,26,${.05 + roll() * .13})`
    const x = roll() * 128, h = 20 + roll() * 100
    c.fillRect(x, roll() < .5 ? 0 : 128 - h, 1 + roll() * 6, h)
  }
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(30,25,24,${.06 + roll() * .12})`
    c.beginPath()
    c.ellipse(roll() * 128, 128 - roll() ** 2 * 128, 4 + roll() * 16, 3 + roll() * 9, roll() * 3, 0, 7)
    c.fill()
  }
  for (let i = 0; i < 9; i++) {
    c.strokeStyle = 'rgba(26,21,20,.17)'
    c.strokeRect(i, i, 128 - 2 * i, 128 - 2 * i)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createLandmark(scene: T.Scene, maps: Record<string, T.Texture>, stone: T.BufferGeometry, glow: T.Texture, low: boolean) {
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const finishes = looseFinishes(maps)
  finishes.light.map = pane()
  finishes.light.userData.lamp = true
  const drum = new T.CylinderGeometry(1, 1, 1, 12)
  const shapes: Record<Shape, T.BufferGeometry> = { box: new T.BoxGeometry(), drum, rock: stone }
  const batches = new Map<string, { mesh: T.InstancedMesh; home: T.InstancedBufferAttribute }>()
  const tint = new T.Color(), axis = new T.Vector3(), delta = new T.Quaternion(), pose = new T.Matrix4(), euler = new T.Euler(), up = new T.Vector3(0, 1, 0)
  const most = new Map<string, number>()
  for (const plan of Object.values(plans)) for (let k = 0; k < levelsPerChapter; k++) {
    const used = new Map<string, number>()
    plan((m, shape) => {
      const key = `${m}/${shape}`, n = (used.get(key) ?? 0) + 1
      used.set(key, n)
      most.set(key, Math.max(most.get(key) ?? 0, n))
    }, k)
  }
  function batch(m: LooseFinish, shape: Shape) {
    const key = `${m}/${shape}`
    let entry = batches.get(key)
    if (entry) return entry
    const capacity = most.get(key)!
    const home = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    // Share the buffers; only the per-piece attribute is new.
    const geometry = new T.BufferGeometry().copy(shapes[shape]).setAttribute('home', home)
    const mesh = new T.InstancedMesh(geometry, finishes[m], capacity)
    mesh.setColorAt(0, tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = !low && m !== 'light'
    mesh.receiveShadow = m !== 'light'
    mesh.count = 0
    group.add(mesh)
    entry = { mesh, home }
    batches.set(key, entry)
    return entry
  }
  // Everything any landmark uses, so nothing compiles as the player arrives.
  for (const key of most.keys()) batch(...key.split('/') as [LooseFinish, Shape])

  const dust = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    map: glow, transparent: true, depthWrite: false, opacity: .5,
  }), low ? 54 : 90)
  dust.setColorAt(0, tint)
  dust.frustumCulled = false
  dust.count = 0
  dust.renderOrder = 2
  group.add(dust)
  const puffs = Array.from({ length: dust.instanceMatrix.count }, () => ({
    p: new T.Vector3(), v: new T.Vector3(), size: 1, life: 0, max: 1, turn: 0,
  }))
  let nextPuff = 0
  function puff(x: number, y: number, z: number, size: number, life: number, dx = 0, dy = 1, dz = 0) {
    const d = puffs[nextPuff++ % puffs.length]
    d.p.set(x, y, z)
    d.v.set(dx, dy, dz)
    d.size = size
    d.life = d.max = life
    d.turn = Math.random() * 6
  }

  let chunks: Chunk[] = []
  let current: Run | undefined
  let half = 8, tall = 10, settled = true, smoke = 0
  const kindOf = (run: Run) => landmarks[run.chapter]

  function build(run: Run) {
    current = run
    chunks = []
    settled = true
    for (const { mesh } of batches.values()) mesh.count = 0
    for (const d of puffs) d.life = 0
    half = tall = 0
    plans[kindOf(run)]((m, shape, x, y, z, w, h, d, colour = 0xffffff, turn, onRoad = false) => {
      const { mesh, home } = batch(m, shape)
      const slot = mesh.count++
      const q = new T.Quaternion()
      if (turn) q.setFromEuler(euler.set(...turn))
      const p = new T.Vector3(x, y, z)
      const size = shape === 'rock' ? new T.Vector3(w / 2, h / 2, d / 2) : new T.Vector3(w, h, d)
      home.setXYZ(slot, x, y, z)
      home.needsUpdate = true
      mesh.setColorAt(slot, tint.setHex(colour))
      chunks.push({ mesh, slot, home: p.clone(), size, turn: q.clone(), barrier: onRoad, p, v: new T.Vector3(), q, spin: new T.Vector3(), state: 'fixed', wait: 0, kick: 0 })
      half = Math.max(half, Math.abs(x))
      tall = Math.max(tall, y + h / 2)
    }, run.finale!.scale)
    for (const chunk of chunks) write(chunk, 0, 0)
    group.position.set(bend(landmarkAt), run.ground(landmarkAt, 0), -landmarkAt)
    group.rotation.y = heading(landmarkAt)
    flush()
  }

  function flush() {
    for (const { mesh } of batches.values()) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  function write(c: Chunk, damage: number, clock: number) {
    axis.copy(c.p)
    if (c.state === 'fixed' || c.state === 'waiting') {
      // Blows open the joints: nothing has fallen yet, but nothing sits true either.
      const seed = c.home.x * 12.9 + c.home.y * 78.2 + c.home.z * 37.7, open = damage * damage * .13 + c.kick * .12
      axis.x += Math.sin(seed) * open
      axis.y += Math.min(0, Math.sin(seed * 1.7)) * open
      axis.z += Math.sin(seed * 2.3) * open + c.kick * .16 * Math.sin(clock * 70 + seed)
    }
    c.mesh.setMatrixAt(c.slot, pose.compose(axis, c.q, c.size))
  }

  function release(c: Chunk, dx: number, dy: number, dz: number, wait = 0) {
    c.state = wait ? 'waiting' : 'falling'
    c.wait = wait
    c.v.set(dx, dy, dz)
    if (c.mesh.material === finishes.light) {
      // Knocked loose, it goes out.
      c.mesh.getColorAt(c.slot, tint)
      c.mesh.setColorAt(c.slot, tint.multiplyScalar(.2))
      c.mesh.instanceColor!.needsUpdate = true
    }
    const turn = 5 / Math.max(.7, c.size.length())
    c.spin.set((Math.random() - .5) * turn * 2, (Math.random() - .5) * turn, (Math.random() - .5) * turn * 2)
    settled = false
  }

  // While nobody can see, what came down becomes a bank behind him, each piece on a side it could lie on.
  function clear() {
    for (const c of chunks) {
      const { x, y, z } = c.size, flat = x <= y && x <= z ? 0 : y <= z ? 1 : 2
      axis.set(0, 0, 0).setComponent(flat, 1).applyQuaternion(c.q)
      if (axis.y < 0) axis.negate()
      c.q.premultiply(delta.setFromUnitVectors(axis, up)).premultiply(delta.setFromEuler(euler.set((Math.random() - .5) * .5, 0, (Math.random() - .5) * .5)))
      if (c.p.z < 1) c.p.z = 1.2 + Math.random() * 6.5
      // He came through the middle of it.
      if (Math.abs(c.p.x) < 2.6) c.p.x = (c.p.x < 0 ? -1 : 1) * (2.6 + Math.random() * 4)
      const big = c.mesh.geometry.attributes.position.count > 200 ? 1.1 : .5
      c.p.y = big * c.size.getComponent(flat) + (Math.random() < .3 ? .7 : 0)
      c.state = 'rest'
      write(c, 0, 0)
    }
    for (const d of puffs) d.life = 0
    smoke = 0
    flush()
  }

  function cue(run: Run, { cue, side = 1, at = 0, blow, combo }: Event) {
    if (cue === 'reveal' && current === run) clear()
    if (!run.finale || (cue !== 'ram' && cue !== 'pound' && cue !== 'topple' && cue !== 'through')) return
    if (current !== run) build(run)
    const reach = Math.min(tall * .72, 1.55 * run.size + 1.2)
    if (cue === 'ram') {
      // Straight through the middle: everything in front of him goes, the rest jumps in its joints.
      settled = false
      const wide = 1.1 + 1.25 * run.size, high = 1 + 2 * run.size
      for (const c of chunks) {
        if (c.state !== 'fixed') continue
        const d = Math.hypot((c.home.x - run.x) / wide, Math.max(0, c.home.y - high * .5) / high)
        c.kick = Math.max(c.kick, 1.5 * Math.max(0, 1 - d / 3.4))
        if (d < 1 || c.barrier) release(c, (c.home.x - run.x) * 2 + (Math.random() - .5) * 6, 2 + Math.random() * 7, -6 - Math.random() * 13)
      }
      for (let i = 0; i < 12; i++) puff(run.x + (Math.random() * 2 - 1) * wide * 1.3, Math.random() * high, 1.4, 2.4 + run.size * .7, .8 + Math.random() * .5, Math.random() * 10 - 5, 1.6, 3)
      smoke = .5
      return
    }
    if (cue === 'pound') {
      settled = false
      // It gives way where he hit it: a whip takes the side, an uppercut the top, a slam the base.
      const wide = Math.min(half - 2, 2.2 * run.size), low = blow === 'down', high = blow === 'up'
      const x = blow === 'left' || blow === 'right' ? side * (.5 * half + .4 * wide * Math.random()) : side * (low || high ? .3 : 1) * (.9 + Math.random() * wide)
      const y = low ? .6 + Math.random() : high ? Math.min(tall * .96, reach * 1.35) : reach * (.45 + .55 * Math.random())
      const near = chunks.filter(c => c.state === 'fixed').map(c => ({ c, d: Math.hypot(c.home.x - x, c.home.y - y) + (c.barrier ? 0 : .4) })).sort((a, b) => a.d - b.d)
      const shake = combo ? 11 : low ? 8 : 5
      for (const { c, d } of near) if (d < shake) c.kick = Math.max(c.kick, (combo ? 1.5 : 1) * (1 - d / shake))
      const loose = Math.floor(at * .34 * chunks.length) - chunks.filter(c => c.state !== 'fixed').length
      for (const { c } of near.slice(0, combo ? Math.max(9, loose) : Math.max(blow && blow !== 'bite' ? 3 : 1, Math.min(loose, 9)))) {
        release(c, (c.home.x - x) * 1.7 + (Math.random() - .5) * 4, (high ? 5 : 1.5) + Math.random() * (combo ? 8 : 4.5), combo ? -4 - Math.random() * 9 : 2 + Math.random() * 5)
      }
      for (let i = 0; i < (combo ? 12 : 5); i++) puff(x + Math.random() * 2 - 1, y + Math.random() - .5, 1.6, 1.7 + Math.random() * 1.6, .55 + Math.random() * .3, Math.random() * 4 - 2, 1, 2.4)
      return
    }
    const all = cue === 'topple'
    for (const c of chunks) {
      if (c.state !== 'fixed' || (!all && !c.barrier)) continue
      if (all) {
        // The middle goes first and drags the ends in after it.
        const wait = .02 + .3 * Math.abs(c.home.x) / half + .2 * (1 - c.home.y / tall) + Math.random() * .12
        release(c, c.home.x * .16 + (Math.random() - .5) * 3, -Math.random() * 1.5, (Math.random() < .16 ? 3 : -2.6) + (Math.random() - .5) * 4, wait)
      } else release(c, c.home.x * .9 + (Math.random() - .5) * 4, 2 + Math.random() * 4, -5 - Math.random() * 6)
    }
    smoke = all ? 1 : .35
    for (let i = 0; i < (all ? 14 : 6); i++) puff((Math.random() * 2 - 1) * half, Math.random() * 3, Math.random() * 3 - 1, 3.4, 1.2, Math.random() * 6 - 3, 1.4, 2)
  }

  function update(run: Run, dt: number, clock: number, idle: boolean, reduced: boolean) {
    const finale = run.finale
    group.visible = !!finale && !idle && run.lap % lapsPerLevel === lapsPerLevel - 1 && run.at > landmarkAt - 98
    if (!group.visible) return
    if (current !== run) build(run)
    const damage = finale!.damage
    // They are the monument's. Out in the open nothing else is about to give way.
    fissures.value = finale!.blows && !run.field ? .35 + .65 * damage : 0
    if (settled && !dust.count) return
    settled = true
    const nose = Math.max(3.2, landmarkAt - run.at - .4 * run.size)
    for (const c of chunks) {
      if (c.kick > .01) { c.kick *= Math.exp(-dt * 9); settled = false } else c.kick = 0
      if (c.state === 'waiting' && (c.wait -= dt) <= 0) c.state = 'falling'
      if (c.state === 'waiting') settled = false
      if (c.state === 'falling') {
        settled = false
        c.v.y -= 21 * dt
        c.p.addScaledVector(c.v, dt)
        const turn = c.spin.length()
        if (turn > .01) c.q.premultiply(delta.setFromAxisAngle(axis.copy(c.spin).divideScalar(turn), turn * dt))
        if (c.p.z > nose) { c.p.z = nose; c.v.z *= -.3 }
        const floor = run.ground(landmarkAt - c.p.z, c.p.x) - group.position.y + .42 * Math.min(c.size.x, c.size.y, c.size.z) * (c.mesh.geometry.attributes.position.count > 200 ? 1.8 : 1)
        if (c.p.y < floor) {
          c.p.y = floor
          if (c.v.y < -9 && Math.random() < (low ? .16 : .26)) puff(c.p.x, floor + .4, c.p.z, 2.4 + Math.random() * 2, .8 + Math.random() * .5, c.v.x * .4, 1.3, c.v.z * .3 + 1)
          if (c.v.y > -2.4) { c.state = 'rest'; c.spin.set(0, 0, 0) }
          c.v.set(c.v.x * .55, c.v.y * -.24, c.v.z * .55)
          c.spin.multiplyScalar(.45)
        }
      }
      write(c, damage, reduced ? 0 : clock)
    }
    if (smoke > 0 && dt > 0) {
      smoke = Math.max(0, smoke - dt * .9)
      if (Math.random() < dt * 34 * smoke) puff((Math.random() * 2 - 1) * half, Math.random() * 2, Math.random() * 4 - 1.5, 3.5 + Math.random() * 3, 1.4 + Math.random(), Math.random() * 5 - 2.5, 1.7, 1.6)
    }
    let n = 0
    const colour = haze[kindOf(run)]
    for (const d of puffs) {
      if (d.life <= 0) continue
      d.life -= dt
      d.p.addScaledVector(d.v, dt)
      d.v.multiplyScalar(Math.exp(-dt * 1.6))
      const u = 1 - Math.max(0, d.life / d.max), grow = d.size * (.7 + 1.5 * Math.sqrt(u)) * smoothstep(1 - u, 0, .55)
      euler.set(0, -group.rotation.y, d.turn + u * .6)
      dust.setMatrixAt(n, pose.compose(d.p, delta.setFromEuler(euler), axis.set(grow, grow * .82, 1)))
      dust.setColorAt(n++, tint.setHex(colour))
    }
    dust.count = n
    dust.visible = n > 0
    if (n) dust.instanceMatrix.needsUpdate = dust.instanceColor!.needsUpdate = true
    for (const { mesh } of batches.values()) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
  }
  return { cue, update, reset() { current = undefined; smoke = 0; fissures.value = 0 } }
}
