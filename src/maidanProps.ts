import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { propTile, type PropTile } from './materials'
import type { Kind } from './maidan'
import type { LooseFinish } from './routeArt'
import { matka, turned } from './valley'

// Everything that stands in the open at the end of a level, in pieces. The same
// weathered finishes as the monuments, and the same clay, jute, cane and brass as
// the market. Each is built about its own middle, facing +z, with y up from the ground.

export type Skin = LooseFinish | 'glaze'
export type Form = 'box' | 'drum' | 'rock' | 'hoop' | 'swag' | 'sheet' | 'peak' | 'pot' | 'lota' | 'basket' | 'sack' | 'bale' | 'cane' | 'melon' | 'fruit' | 'tin' | 'vat' | 'bowl' | 'bloom' | 'globe'
type Turn = [number, number, number]
// Sizes are overall, and positions are the middle of the piece.
export type Put = (skin: Skin, form: Form, x: number, y: number, z: number, w: number, h: number, d: number, colour?: number, turn?: Turn) => void

const { PI } = Math
const indigo = 0x30384b, enamel = 0x2b7470, ochre = 0xffbc46, ivory = 0xffedce, rustred = 0xc9492f, teak = 0xf0cb98, sand = 0xe9d3ae
const straw = [0xf5d98a, 0xe6c46c, 0xfbe3a1], terracotta = [0xffffff, 0xf3c9a8, 0xe0a888, 0xffe2cb], produce = [0xff7b25, 0xe8402a, 0x8fb53a, 0xffc23a]

// Fill a one metre cube, whatever it was drawn at.
function fit(g: T.BufferGeometry) {
  g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new T.Vector3()), mid = g.boundingBox!.getCenter(new T.Vector3())
  return g.translate(-mid.x, -mid.y, -mid.z).scale(1 / size.x, 1 / size.y, 1 / size.z)
}

export function forms(stone: T.BufferGeometry, low: boolean): Record<Form, T.BufferGeometry> {
  const round = low ? 10 : 14, tiled = (g: T.BufferGeometry, tile: PropTile) => propTile(fit(g), tile)
  const swag = new T.BoxGeometry(1, 1, 1, 10), sheet = new T.BoxGeometry(1, 1, 1, 10, 3), p = swag.attributes.position, q = sheet.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * .34 * (1 - Math.abs(p.getX(i))) + 2.6 * p.getX(i) ** 2)
  // Cloth hangs in folds, deeper at the bottom.
  for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) * .2 + .4 * Math.sin(q.getX(i) * 17) * (1 - .5 * (q.getY(i) + .5)))
  const sack = new T.SphereGeometry(.5, round, 9), s = sack.attributes.position
  for (let i = 0; i < s.count; i++) {
    const y = s.getY(i), pinch = y > .36 ? .42 : 1 + .16 * Math.sin((y + .5) * 3)
    s.setXYZ(i, Math.sign(s.getX(i)) * Math.abs(s.getX(i) * 2) ** .8 * .5 * pinch, y > .36 ? y + .05 : Math.max(-.42, y), s.getZ(i) * pinch)
  }
  for (const g of [swag, sheet, sack]) g.computeVertexNormals()
  // Packed by hand, so its corners are soft and no side of it is quite flat.
  const bale = new T.BoxGeometry(1, 1, 1, 4, 3, 3), b = bale.attributes.position
  for (let i = 0; i < b.count; i++) {
    const x = b.getX(i), y = b.getY(i), z = b.getZ(i), k = 1 - .3 * Math.max(0, Math.hypot(x, y, z) - .62) - .02 * (1 + Math.sin(x * 21 + z * 17) * Math.cos(y * 19))
    b.setXYZ(i, x * k, y * k, z * k)
  }
  bale.computeVertexNormals()
  const spokes = Array.from({ length: 4 }, (_, i) => new T.BoxGeometry(.84, .07, .6).rotateZ(i * PI / 4))
  const nave = new T.CylinderGeometry(.11, .11, 1.3, 9).rotateX(PI / 2), rim = new T.TorusGeometry(.445, .055, 5, low ? 16 : 24).scale(1, 1, 7)
  return {
    box: new T.BoxGeometry(), drum: new T.CylinderGeometry(.5, .5, 1, round), rock: stone.clone().scale(.5, .5, .5), swag: fit(swag), sheet: fit(sheet),
    peak: fit(new T.CylinderGeometry(.06, .7071, 1, 4, 1).rotateY(PI / 4)), hoop: fit(mergeGeometries([rim, nave, ...spokes])),
    pot: fit(matka()), lota: tiled(turned([[.18, 0], [.3, .05], [.42, .22], [.4, .4], [.2, .56], [.19, .64], [.3, .74]], round), 'brass'),
    basket: tiled(turned([[.02, .03], [.3, 0], [.42, .18], [.5, .42], [.46, .42], [.36, .2], [.02, .12]], round), 'wicker'), sack: tiled(sack, 'jute'),
    bale: tiled(bale, 'jute'), cane: tiled(new T.CylinderGeometry(.5, .5, 1, 7), 'bamboo'), melon: tiled(new T.SphereGeometry(.5, round, 8), 'melon'),
    fruit: tiled(new T.SphereGeometry(.5, 9, 6), 'powder'), tin: tiled(new T.CylinderGeometry(.5, .5, 1, round), 'metal'),
    vat: tiled(turned([[.02, 0], [.49, 0], [.5, .04], [.5, .8], [.44, .88], [.2, .93], [.2, 1], [.02, 1]], round), 'tank'),
    bowl: tiled(turned([[.02, .03], [.28, .03], [.43, .2], [.5, .4], [.54, .42], [.54, .36], [.45, .16], [.28, 0], [.02, 0]], round), 'metal'), bloom: tiled(new T.SphereGeometry(.5, 8, 6), 'flower'), globe: new T.SphereGeometry(.5, 9, 7),
  }
}

const pick = <V>(list: readonly V[], i: number) => list[Math.floor(i) % list.length]

// A wooden box with its corners bound, and now and then the lid off.
function crate(put: Put, x: number, y: number, z: number, s: number, turn: number, open?: number) {
  const cos = Math.cos(turn), sin = Math.sin(turn), at = (dx: number, dz: number): [number, number] => [x + dx * cos + dz * sin, z - dx * sin + dz * cos]
  put('wood', 'box', x, y + s * .47, z, s * .9, s * .94, s * .9, 0xe3bd8c, [0, turn, 0])
  for (const [dx, dz] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) { const [px, pz] = at(dx * s, dz * s); put('wood', 'box', px, y + s * .5, pz, s * .13, s, s * .13, 0xffe2b4, [0, turn, 0]) }
  for (const v of [.1, .9]) put('wood', 'box', x, y + s * v, z, s * .97, s * .12, s * .97, 0xffe2b4, [0, turn, 0])
  if (open !== undefined) for (let i = 0; i < 5; i++) { const [px, pz] = at(.22 * s * Math.cos(i * 1.26), .22 * s * Math.sin(i * 1.26)); put('glaze', 'fruit', px, y + s * 1.03, pz, s * .32, s * .3, s * .32, produce[open]) }
}

function marigolds(put: Put, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag: number, n: number) {
  for (let i = 0; i <= n; i++) {
    const u = i / n
    put('glaze', 'bloom', x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - sag * 4 * u * (1 - u), z0 + (z1 - z0) * u, .2, .2, .2, i % 3 === 2 ? 0xfff0c8 : i % 2 ? 0xff8a1c : 0xffb52e)
  }
}

export function bulbs(put: Put, x0: number, y0: number, x1: number, y1: number, z: number, sag: number, n: number) {
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - sag * 4 * u * (1 - u), w = (i + 1) / n, nx = x0 + (x1 - x0) * w, ny = y0 + (y1 - y0) * w - sag * 4 * w * (1 - w)
    put('light', 'globe', x, y - .09, z, .15, .18, .15, [0xffd77a, 0xff8e66, 0xffe9b8][i % 3])
    if (i < n) put('iron', 'box', (x + nx) / 2, (y + ny) / 2, z, Math.hypot(nx - x, ny - y), .025, .025, 0x3a332c, [0, 0, Math.atan2(ny - y, nx - x)])
  }
}

function awning(put: Put, wide: number, y: number, z: number, deep: number, tilt: number, colours: readonly number[]) {
  const n = Math.max(5, Math.round(wide / .5)), w = wide / n
  for (let i = 0; i < n; i++) {
    const c = pick(colours, i), x = (i - (n - 1) / 2) * w
    put('cloth', 'box', x, y, z, w * .99, .06, deep, c, [tilt, 0, 0])
    put('cloth', 'box', x, y - Math.sin(tilt) * deep / 2 - .13, z + Math.cos(tilt) * deep / 2, w * .99, .26, .05, c)
  }
}

// `seat` is the thing's own number from 0 to 1, so no two stalls have the same cloth.
export const builds: Partial<Record<Kind, (put: Put, seat: number) => void>> = {
  pots(put, seat) {
    const one = (x: number, y: number, z: number, s: number, i: number, turn?: Turn) => put('glaze', 'pot', x, y + s * .48, z, s, s * .96, s, pick(terracotta, i + seat * 9), turn)
    for (let i = 0; i < 7; i++) one(.64 * Math.cos(i * .898), 0, .64 * Math.sin(i * .898), .58, i)
    one(0, 0, 0, .6, 2)
    for (let i = 0; i < 4; i++) one(.33 * Math.cos(i * 1.571 + .4), .5, .33 * Math.sin(i * 1.571 + .4), .54, i + 3)
    one(0, .96, 0, .5, 1)
    one(1.02, -.04, .3, .5, 2, [0, .4, 1.4])
  },
  crates(put, seat) {
    const f = Math.floor(seat * 4)
    crate(put, -.42, 0, -.3, .76, .1)
    crate(put, .44, 0, -.26, .8, -.14, f)
    crate(put, 0, 0, .5, .7, .5, (f + 1) % 4)
    crate(put, -.06, .78, -.28, .7, -.34, (f + 2) % 4)
    put('glaze', 'sack', .82, .36, .46, .6, .76, .54, 0xffe9c4, [0, .7, .1])
    put('glaze', 'sack', -.76, .34, .42, .58, .7, .54, 0xf1d3a4, [0, -.5, -.08])
  },
  drums(put, seat) {
    const paint = [[enamel, 0xd9702f, 0x5b7c94], [0xd59a2a, 0x3d6f86, 0xb5482f]][Math.floor(seat * 2)]
    for (const [i, [x, z]] of [[-.42, -.26], [.42, -.2], [.02, .5]].entries()) {
      if (i === 2) { put('iron', 'drum', .1, .36, z, .7, 1.05, .7, paint[2], [PI / 2, 0, 1.25]); continue }
      put('iron', 'drum', x, .56, z, .72, 1.1, .72, paint[i])
      for (const y of [.05, .4, .74, 1.1]) put('rust', 'drum', x, y, z, .77, .06, .77, 0xe2c9b4)
    }
    put('iron', 'drum', -.42, 1.15, -.26, .2, .07, .2, 0x59544e)
  },
  bench(put) {
    for (const s of [-1, 1]) {
      put('concrete', 'box', s * .82, .26, .05, .2, .52, .62, 0xe8ddca)
      put('concrete', 'box', s * .82, .78, -.28, .18, .62, .16, 0xe8ddca, [-.14, 0, 0])
    }
    for (let i = 0; i < 3; i++) put('wood', 'box', 0, .57, -.17 + i * .22, 2.1, .09, .19, pick([0x8fc2b6, 0x7fb3a8], i))
    for (let i = 0; i < 2; i++) put('wood', 'box', 0, .84 + i * .24, -.25 - i * .035, 2.1, .18, .07, pick([0x8fc2b6, 0x7fb3a8], i), [-.14, 0, 0])
  },
  stumps(put) {
    for (const x of [-.2, 0, .2]) put('wood', 'drum', x, .6, 0, .09, 1.2, .09, 0xffdfa8)
    for (const x of [-.1, .1]) put('wood', 'drum', x, 1.23, 0, .06, .22, .06, rustred, [0, 0, PI / 2])
  },
  chairs(put, seat) {
    const cloth = pick([0xc0392b, 0xd99a2b, 0x8f2f55], seat * 3)
    for (const [i, [x, z]] of [[-.46, -.4], [.46, -.42], [-.44, .46], [.48, .44]].entries()) {
      const a = .12 * Math.sin(i * 5 + seat * 9)
      for (const s of [-1, 1]) put('iron', 'box', x + s * .23, .25, z, .07, .5, .44, 0xe9d9bd, [0, a, 0])
      put('cloth', 'box', x, .53, z, .56, .13, .54, cloth, [0, a, 0])
      put('cloth', 'box', x, .9, z - .25, .54, .66, .1, cloth, [-.14, a, 0])
      put('cloth', 'sheet', x, .3, z + .26, .54, .42, .09, cloth, [0, a, 0])
      put('cloth', 'sheet', x, .62, z - .36, .56, 1, .1, cloth, [0, a, 0])
      put('iron', 'box', x, 1.25, z - .3, .58, .06, .08, ochre, [0, a, 0])
    }
  },
  charpai(put, seat) {
    for (const [x, z] of [[-1, -.48], [1, -.48], [-1, .48], [1, .48]]) {
      put('wood', 'drum', x, .36, z, .15, .72, .15, 0xd09a68)
      put('glaze', 'lota', x, .76, z, .15, .12, .15, 0xb07a4a)
    }
    for (const s of [-1, 1]) {
      put('wood', 'box', 0, .52, s * .48, 2, .11, .11, 0xdba878)
      put('wood', 'box', s, .52, 0, .11, .11, .96, 0xdba878)
    }
    for (let i = 0; i < 6; i++) put('glaze', 'bale', -.8 + i * .32, .53, 0, .31, .07, .9, i % 2 ? 0xffe7b6 : pick([0xd8664a, 0x5f9f9a], seat * 2))
    put('cloth', 'box', -.7, .67, 0, .46, .2, .74, 0xf6e6c9, [0, 0, .05])
  },
  scarecrow(put, seat) {
    put('glaze', 'cane', 0, .95, 0, .1, 1.9, .1, 0xffefc2)
    put('glaze', 'cane', 0, 1.36, 0, .08, 1.9, .08, 0xffefc2, [0, 0, PI / 2])
    const shirt = pick([0xd1553a, 0x3c8a86], seat * 2)
    put('cloth', 'box', 0, 1.14, 0, .62, .84, .32, shirt)
    for (const s of [-1, 1]) {
      put('cloth', 'box', s * .52, 1.36, 0, .5, .25, .26, shirt, [0, 0, s * -.08])
      put('glaze', 'bale', s * .84, 1.33, 0, .2, .16, .16, straw[1])
    }
    for (let i = 0; i < 4; i++) put('cloth', 'box', -.24 + i * .16, .62, .02 * (i % 2), .14, .3, .26, pick([shirt, 0xe9c17a], i), [0, 0, .06 * Math.sin(i * 7)])
    put('glaze', 'pot', 0, 1.98, 0, .54, .5, .54, 0xffe9d4, [PI, 0, 0])
    put('glaze', 'basket', 0, 2.26, 0, .86, .22, .86, 0xffe2a0, [PI, 0, .1])
  },
  pump(put) {
    put('concrete', 'box', 0, .09, .2, 1.3, .18, 1.5, 0xe5dccb)
    put('iron', 'drum', 0, .78, 0, .26, 1.3, .26, enamel)
    put('iron', 'drum', 0, 1.46, 0, .36, .16, .36, 0x59b0a6)
    put('iron', 'box', 0, 1.06, .32, .13, .13, .54, enamel, [.14, 0, 0])
    put('iron', 'box', 0, 1.66, -.42, .08, .08, 1.36, 0x8b9693, [.42, 0, 0])
    put('glaze', 'tin', 0, .36, .52, .36, .38, .36, 0xd6e2e6)
    put('glaze', 'pot', .44, .4, .46, .44, .42, .44)
  },
  brazier(put) {
    for (let i = 0; i < 7; i++) {
      const a = i * .898
      for (const y of [.16, .46]) put('brick', 'box', .5 * Math.cos(a), y, .5 * Math.sin(a), .46, .29, .25, y > .3 ? 0xffd3b5 : 0xe8b596, [0, PI / 2 - a, 0])
    }
    put('light', 'drum', 0, .5, 0, .8, .16, .8, 0xff7a22)
    put('glaze', 'bowl', 0, .86, 0, 1.5, .5, 1.5, 0x9a9a98)
    put('glaze', 'tin', 0, .97, 0, 1.18, .05, 1.18, 0xc98a2a)
    for (let i = 0; i < 6; i++) put('glaze', 'bloom', .36 * Math.cos(i * 1.05), 1.03, .36 * Math.sin(i * 1.05), .24, .12, .24, 0xffab34)
    put('wood', 'box', .68, 1.18, .1, .9, .05, .09, teak, [0, .3, .5])
  },
  table(put, seat) {
    for (const s of [-1, 1]) for (const e of [-1, 1]) put('wood', 'box', s * .78, .38, e * .26, .1, .8, .1, 0xd09a68, [e * .2, 0, 0])
    put('cloth', 'box', 0, .82, 0, 2, .08, .96, pick([0xfff3dd, 0xd9574a, 0x4f9d98], seat * 3))
    for (const s of [-1, 1]) put('cloth', 'sheet', 0, .6, s * .49, 1.96, .42, .1, pick([0xfff3dd, 0xd9574a, 0x4f9d98], seat * 3))
    put('glaze', 'lota', -.62, 1.06, .1, .36, .4, .36)
    put('glaze', 'lota', -.2, 1, -.18, .28, .3, .28)
    put('glaze', 'bowl', .38, .97, 0, .74, .24, .74, 0xe9c58a)
    for (let i = 0; i < 4; i++) put('glaze', 'fruit', .38 + .16 * Math.cos(i * 1.57), 1.1, .16 * Math.sin(i * 1.57), .24, .22, .24, pick(produce, i + seat * 4))
  },
  stop(put) {
    put('concrete', 'box', 0, .3, -.3, 2.1, .6, 1, 0xd9cfbe)
    for (const s of [-1, 1]) {
      put('rust', 'box', s * .72, .9, 0, .2, 1.9, .22, 0xd99a78)
      put('rust', 'box', s * .72, .72, -.62, .18, 1.8, .18, 0xd99a78, [.72, 0, 0])
      put('iron', 'drum', s * .72, 1.34, .34, .44, .22, .44, 0x69645e, [PI / 2, 0, 0])
    }
    for (let i = 0; i < 5; i++) put('wood', 'box', (i - 2) * .46, 1.34, .14, .46, .46, .18, i % 2 ? ivory : rustred)
    put('light', 'globe', 0, 1.72, .14, .3, .3, .3, 0xff5a3a)
  },
  cart(put, seat) {
    for (const s of [-1, 1]) {
      put('wood', 'hoop', s * .94, .62, 0, 1.24, 1.24, .2, 0xe8b582, [0, PI / 2, 0])
      put('wood', 'box', s * .4, .72, .5, .11, .13, 2.9, 0xd09a68)
      put('wood', 'box', s * .78, 1.14, 0, .1, .34, 1.9, pick([0x62a8a0, 0xe0924a], seat * 2))
    }
    put('iron', 'drum', 0, .62, 0, .12, 1.9, .12, 0x59544e, [0, 0, PI / 2])
    for (let i = 0; i < 5; i++) put('wood', 'box', 0, .86, -.76 + i * .38, 1.6, .1, .36, pick([teak, 0xe6bd8c], i))
    put('wood', 'box', 0, .74, 1.9, 1.3, .14, .16, 0xd09a68)
    if (seat < .5) for (let i = 0; i < 9; i++) put('glaze', 'melon', (i % 3 - 1) * .46, 1.13 + (i > 5 ? .3 : 0), (Math.floor(i / 3) % 2 - .5) * .62 + (i > 5 ? .3 : 0), .5, .46, .5, pick([0xffffff, 0xd9f0c0], i))
    else for (let i = 0; i < 6; i++) put('glaze', 'sack', (i % 2 - .5) * .74, 1.2 + (i > 3 ? .42 : 0), i > 3 ? 0 : (Math.floor(i / 2) - .5) * .84, .7, .56, .8, pick([0xffe9c4, 0xeecf9e, 0xffdca8], i), [0, .3 * Math.sin(i * 4), 0])
  },
  hay(put, seat) {
    const bale = (x: number, y: number, z: number, turn: number, i: number) => {
      put('glaze', 'bale', x, y, z, 1.34, .66, .78, pick(straw, i), [0, turn, 0])
      for (const s of [-1, 1]) put('glaze', 'bale', x + Math.cos(turn) * s * .34, y, z - Math.sin(turn) * s * .34, .07, .69, .81, 0xa9803f, [0, turn, 0])
    }
    for (const [i, [x, z, a]] of [[-.72, -.42, .05], [.72, -.4, -.06], [-.68, .44, .1], [.7, .46, .02]].entries()) bale(x, .33, z, a, i)
    bale(-.3, .99, -.2, 1.5 + .1 * seat, 1)
    bale(.56, .99, .06, 1.62, 2)
    bale(.12, 1.65, -.06, .3 + seat, 0)
    // Whatever wouldn't stay in.
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, up = i % 4
      put('glaze', 'cane', Math.cos(a) * (1.32 - .3 * up), .2 + up * .56, Math.sin(a) * (.88 - .2 * up), .035, .62, .035, straw[i % 3], [Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3 + .4 * Math.sin(i * 5)])
    }
  },
  tank(put) {
    for (let i = 0; i < 6; i++) put('brick', 'box', .58 * Math.cos(i * 1.047), .25, .58 * Math.sin(i * 1.047), .62, .5, .32, pick([0xffd3b5, 0xe8b596], i), [0, PI / 2 - i * 1.047, 0])
    put('concrete', 'drum', 0, .55, 0, 1.56, .12, 1.56, 0xe5dccb)
    put('glaze', 'vat', 0, 1.4, 0, 1.36, 1.6, 1.36)
    put('iron', 'box', 0, .84, .78, .1, .1, .3, 0x8b9693)
    put('glaze', 'tin', .1, .26, 1.02, .42, .46, .42, 0xd6e2e6)
  },
  logs(put) {
    for (let row = 0, i = 0; row < 3; row++) for (let j = 0; j < 4 - row; j++, i++) {
      const r = .56 + .05 * Math.sin(i * 5)
      put('wood', 'drum', .08 * Math.sin(i * 3), .29 + row * .49, (j - (3 - row) / 2) * .57, r, 3.9 + .5 * Math.sin(i * 2.3), r, pick([0xe3bd8c, 0xd2a676, 0xf0cda0], i), [0, 0, PI / 2])
    }
    for (const s of [-1, 1]) for (const e of [-1, 1]) put('glaze', 'cane', s * 1.3, .7, e * 1.16, .1, 1.5, .1, 0xffefc2, [e * .1, 0, 0])
  },
  rack(put, seat) {
    for (const s of [-1, 1]) for (const e of [-1, 1]) put('glaze', 'cane', s * 1.85, 1.1, e * .28, .1, 2.34, .1, 0xfff0c8, [e * -.24, 0, 0])
    put('glaze', 'cane', 0, 2.16, 0, .11, 4.3, .11, 0xffeab4, [0, 0, PI / 2])
    const dyes = [0xe2583c, 0xf3b13c, 0x3f9d98, 0xf7e7cb, 0xb44a78]
    for (let i = 0; i < 5; i++) {
      const long = 1.36 + .3 * Math.sin(i * 4 + seat * 9), x = (i - 2) * .76
      put('cloth', 'sheet', x, 2.14 - long / 2, .07, .7, long, .13, pick(dyes, i + seat * 5))
      put('cloth', 'box', x, 2.06 - long, .07, .7, .1, .07, pick([ochre, ivory, rustred], i))
    }
  },
  wheel(put) {
    for (const s of [-1, 1]) {
      put('wood', 'box', 0, .9, s * .42, .2, 1.9, .2, 0xd09a68)
      put('wood', 'box', 0, .12, s * .42, 2.2, .22, .24, 0xc08a5c)
      for (const e of [-1, 1]) put('wood', 'box', e * .5, .6, s * .42, .13, 1.34, .13, 0xd09a68, [0, 0, e * .66])
    }
    put('wood', 'hoop', 0, 1.7, 0, 2.5, 2.5, .34, 0xe8b582)
    put('iron', 'drum', 0, 1.7, 0, .2, 1.3, .2, 0x59544e, [PI / 2, 0, 0])
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6
      put('glaze', 'pot', 1.33 * Math.cos(a), 1.7 + 1.33 * Math.sin(a), 0, .42, .4, .42, pick(terracotta, i), [0, 0, a - PI / 2])
    }
  },
  stall(put, seat) {
    const cloth = pick([[0xd9482f, ivory], [0x2f8f8a, 0xf5c04a], [0xe08a2a, ivory], [0x8f2f55, 0xf5c04a]], seat * 4)
    for (const s of [-1, 1]) for (const [z, h] of [[-.9, 2.9], [.9, 2.36]]) put('glaze', 'cane', s * 1.42, h / 2, z, .13, h, .13, 0xffeab4)
    awning(put, 3.3, 2.62, .12, 2.4, .25, cloth)
    for (let i = 0; i < 4; i++) put('wood', 'box', (i - 1.5) * .74, .42, .74, .72, .84, .12, pick([0x8fb8ae, 0x7fa8a0], i))
    for (let i = 0; i < 3; i++) put('wood', 'box', 0, .88, .26 + i * .32, 3.05, .09, .31, pick([teak, 0xe6bd8c], i))
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .72, c = pick(produce, i + seat * 4)
      put('glaze', 'basket', x, 1.05, .56, .66, .26, .66, 0xffe2b0)
      for (let j = 0; j < 4; j++) put('glaze', 'fruit', x + (j ? .15 * Math.cos(j * 2.1) : 0), j ? 1.19 : 1.33, .56 + (j ? .15 * Math.sin(j * 2.1) : 0), .25, .23, .25, c)
    }
    for (let i = 0; i < 3; i++) put('glaze', 'sack', (i - 1) * .9, .4, -.5, .7, .84, .6, pick([0xffe9c4, 0xeecf9e], i), [0, i, .05])
    put('light', 'globe', 0, 2.1, .7, .26, .3, .26, 0xffd88a)
    marigolds(put, -1.4, 2.34, 1.24, 1.4, 2.34, 1.24, .26, 11)
  },
  board(put) {
    for (const x of [-1.9, 1.9]) {
      put('wood', 'box', x, 2, -.1, .2, 4, .2, 0xc08a5c)
      put('wood', 'box', x, 1.1, -.72, .14, 2.5, .14, 0xc08a5c, [.52, 0, 0])
    }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) put('wood', 'box', (i - 1.5) * 1.1, 1.66 + row * .78, .04, 1.09, .76, .12, pick([0x35463f, 0x3d5047], i + row))
    put('wood', 'box', 0, 4.02, .06, 4.6, .34, .2, ochre)
    // Tin numbers on hooks. Nobody has changed them for a while: 207 for 8, last man 0.
    for (const [x, y, n] of [[-1.34, 3, 2], [-.66, 3, 0], [.02, 3, 7], [1.34, 3, 8], [1.34, 1.9, 0], [-.66, 1.9, 4], [.02, 1.9, 3]]) {
      put('plaster', 'box', x, y, .13, .6, .86, .05, 0x1f2624)
      // The bars of a number: top, upper right, lower right, bottom, lower left, upper left, middle.
      const bars = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'][n]
      for (const [k, [bx, by, w, h]] of [[0, .33, .38, .09], [.17, .165, .1, .36], [.17, -.165, .1, .36], [0, -.33, .38, .09], [-.17, -.165, .1, .36], [-.17, .165, .1, .36], [0, 0, .36, .09]].entries()) if (bars[k] === '1') put('plaster', 'box', x + bx, y + by, .175, w, h, .04, 0xfff3d8)
    }
    for (const [x, y, w] of [[-.66, 3.58, 1.5], [1.34, 3.58, .6], [-1.5, 2.1, .5], [-1.5, 1.8, .7], [-.32, 1.36, .9]]) put('plaster', 'box', x, y, .115, w, .07, .02, 0xb9b08f)
  },
  signal(put, seat) {
    put('concrete', 'box', 0, .22, 0, .8, .44, .8, 0xd9cfbe)
    for (let i = 0; i < 4; i++) put('iron', 'box', 0, 1 + i * 1.2, 0, .24 - .02 * i, 1.22, .24 - .02 * i, i % 2 ? 0x59544e : 0xe7ded0)
    for (const [y, c] of [[4.5, rustred], [3.5, ochre]]) {
      put('wood', 'box', .72, y, .16, 1.3, .34, .08, c, [0, 0, seat * .5])
      put('wood', 'box', 1.12, y + .2 * seat, .2, .16, .35, .06, ivory, [0, 0, seat * .5])
      put('light', 'globe', -.02, y, .2, .32, .32, .2, c === ochre ? 0x54e6a0 : 0xff4a30)
    }
    for (let i = 0; i < 7; i++) put('iron', 'box', -.2, .7 + i * .54, -.2, .4, .05, .05, 0x9a958c)
    put('iron', 'drum', 0, 5.5, 0, .22, .36, .22, rustred)
  },
  lights(put, seat) {
    put('concrete', 'drum', 0, .18, 0, .62, .36, .62, 0xe5dccb)
    put('glaze', 'cane', 0, 2.3, 0, .16, 4.4, .16, 0xfff0c8)
    for (const y of [1.3, 2.4, 3.5]) put('cloth', 'drum', 0, y, 0, .22, .34, .22, pick([rustred, ochre, enamel], y + seat * 3))
    for (const s of [-1, 1]) {
      put('glaze', 'cane', s * .52, 4.2, 0, .07, 1.15, .07, 0xffeab4, [0, 0, s * -1.2])
      put('light', 'globe', s * 1, 4.22, 0, .44, .5, .44, pick([0xffd077, 0xff9a5c], seat * 2))
      put('glaze', 'tin', s * 1, 4.5, 0, .44, .12, .44, 0x8b6a3c)
      bulbs(put, 0, 3.9, s * 1, 4.1, .1, .28, 4)
    }
    put('light', 'globe', 0, 4.72, 0, .46, .5, .46, 0xffe2a0)
  },
  pillar(put, seat) {
    put('concrete', 'box', 0, .25, 0, 1.5, .5, 1.5, 0xe0c9a4)
    put('concrete', 'box', 0, .6, 0, 1.22, .24, 1.22, 0xd4ba92)
    for (let i = 0; i < 5; i++) put('marble', 'drum', .02 * Math.sin(i * 4 + seat * 9), 1.12 + i * .8, .02 * Math.cos(i * 3), .86 - .03 * i, .79, .86 - .03 * i, pick([sand, 0xdcc39b, 0xf0dcb9], i + seat * 3))
    put('concrete', 'box', 0, 4.8, 0, 1.1, .3, 1.1, 0xe0c9a4)
    put('concrete', 'box', 0, 5.1, 0, 1.46, .32, 1.46, 0xd4ba92)
  },
  gate(put) {
    for (const s of [-1, 1]) {
      const x = s * 2.8
      for (const [dx, dz] of [[-.42, -.34], [.42, -.34], [-.42, .34], [.42, .34]]) put('glaze', 'cane', x + dx, 1.9, dz, .12, 3.8, .12, 0xffeab4)
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) put('cloth', 'sheet', x, .5 + i * .95, e * .38, .92, .94, .1, i % 2 ? 0xf7dfae : 0xc8372f)
      put('cloth', 'peak', x, 4.3, 0, 1.24, .9, 1.1, 0xe2a02c)
      put('glaze', 'lota', x, 4.9, 0, .34, .44, .34)
      put('light', 'globe', x, 3.5, .5, .3, .36, .3, 0xffd077)
    }
    put('glaze', 'cane', 0, 3.72, 0, .16, 5.6, .16, 0xffeab4, [0, 0, PI / 2])
    for (let i = 0; i < 4; i++) put('cloth', 'swag', (i - 1.5) * 1.14, 3.34, .06, 1.16, .9, .2, i % 2 ? 0xf7dfae : 0xc8372f)
    marigolds(put, -2.4, 3.6, .22, 0, 3.5, .22, .7, 11)
    marigolds(put, 0, 3.5, .22, 2.4, 3.6, .22, .7, 11)
    bulbs(put, -2.5, 3.9, 2.5, 3.9, .1, .12, 12)
  },
  tower(put, seat) {
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      put('concrete', 'box', s * 1.06, .16, e * 1.06, .6, .32, .6, 0xe5dccb)
      for (let i = 0; i < 3; i++) put('iron', 'box', s * (1.06 - .07 * i), .9 + i * 1.34, e * (1.06 - .07 * i), .2, 1.36, .2, 0xa9624a, [e * -.05, 0, s * .05])
    }
    for (let i = 0; i < 2; i++) {
      const y = 1.5 + i * 1.5, w = 2.06 - .16 * i
      for (const e of [-1, 1]) {
        put('iron', 'box', 0, y, e * w / 2, w, .12, .12, 0x9d5b45)
        put('iron', 'box', e * w / 2, y, 0, .12, .12, w, 0x9d5b45)
        put('iron', 'box', 0, y + .72, e * w / 2, .09, 2.2, .09, 0x9d5b45, [0, 0, (i % 2 ? 1 : -1) * .84])
      }
    }
    for (let i = 0; i < 4; i++) put('wood', 'box', 0, 4.34, -1.08 + i * .72, 2.9, .14, .7, pick([teak, 0xe6bd8c], i))
    const paint = pick([0x8fc4c8, 0xe5c07a, 0xd9a08a], seat * 3)
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5
      for (const v of [0, 1]) put('rust', 'box', 1.16 * Math.cos(a), 4.98 + v * 1.1, 1.16 * Math.sin(a), .8, 1.09, .12, v ? paint : pick([paint, 0xffffff], i), [0, PI / 2 - a, 0])
    }
    for (const y of [4.5, 5.52, 6.56]) put('iron', 'drum', 0, y, 0, 2.56, .09, 2.56, 0x6b5146)
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4
      put('rust', 'box', .66 * Math.cos(a), 6.86, .66 * Math.sin(a), 1.06, .07, 1.3, pick([0xd9a08a, 0xc98a70], i), [.42 * Math.sin(a), 0, -.42 * Math.cos(a)])
    }
    put('glaze', 'tin', 0, 7.24, 0, .4, .3, .4, 0xd6b09a)
  },
  tent(put, seat) {
    const cloth = pick([[0xc8372f, 0xf7dfae], [0x2f8580, 0xf2b84a]], seat * 2)
    for (const s of [-1, 1]) for (const z of [-1.7, 1.7]) put('glaze', 'cane', s * 2.3, 1.4, z, .15, 2.8, .15, 0xffeab4)
    for (let i = 0; i < 8; i++) for (const e of [-1, 1]) put('cloth', 'box', (i - 3.5) * .6, 3.34, e * .92, .6, .07, 2.06, pick(cloth, i), [e * .58, 0, 0])
    put('glaze', 'cane', 0, 3.9, 0, .14, 5, .14, 0xffeab4, [0, 0, PI / 2])
    for (let i = 0; i < 8; i++) for (const e of [-1, 1]) put('cloth', 'swag', (i - 3.5) * .6, 2.6, e * 1.8, .6, .36, .07, pick(cloth, i + 1))
    for (let i = 0; i < 8; i++) put('cloth', 'sheet', (i - 3.5) * .58, 1.3, -1.72, .58, 2.5, .2, pick(cloth, i))
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put('cloth', 'sheet', s * 2.3, 1.3, -1.2 + i * .58, .58, 2.5, .2, pick(cloth, i), [0, PI / 2, 0])
    for (const x of [-1.2, 0, 1.2]) put('light', 'globe', x, 2.5, 1.5, .28, .32, .28, 0xffd077)
    put('wood', 'box', 0, .5, .2, 2.6, .12, 1, teak)
    for (const s of [-1, 1]) put('wood', 'box', s * 1.1, .24, .2, .14, .48, .8, 0xd09a68)
    for (let i = 0; i < 3; i++) put('glaze', 'lota', -.8 + i * .8, .78, .2, .42, .46, .42)
  },
  stage(put) {
    for (let i = 0; i < 9; i++) put('wood', 'box', (i - 4) * .76, .42, .2, .75, .84, 3.1, pick([0xe3bd8c, 0xd6ac7c], i))
    for (let i = 0; i < 9; i++) put('cloth', 'box', (i - 4) * .76, .87, .2, .75, .07, 3.1, 0xa92f2c)
    for (let i = 0; i < 9; i++) put('cloth', 'swag', (i - 4) * .76, .6, 1.8, .76, .44, .08, i % 2 ? 0xf2b84a : 0xf7e7cb)
    for (const s of [-1, 0, 1]) put('glaze', 'cane', s * 3.3, 2.7, -1.25, .16, 3.8, .16, 0xffeab4)
    for (let i = 0; i < 11; i++) put('cloth', 'sheet', (i - 5) * .62, 2.6, -1.2, .62, 3.4, .24, pick([0x8f2f55, 0xb5433f, 0xd98a2e], i))
    for (let i = 0; i < 5; i++) put('cloth', 'swag', (i - 2) * 1.34, 4, -1, 1.36, 1, .2, i % 2 ? 0xf7e7cb : 0xf2b84a)
    marigolds(put, -3.2, 4.4, -.84, 0, 4.4, -.84, .8, 13)
    marigolds(put, 0, 4.4, -.84, 3.2, 4.4, -.84, .8, 13)
    // Two big chairs, waiting for somebody.
    for (const s of [-1, 1]) {
      put('cloth', 'box', s * .72, 1.24, -.1, 1.02, .5, .9, 0xc8372f)
      put('cloth', 'box', s * .72, 1.94, -.5, 1, 1.2, .22, 0xc8372f)
      put('wood', 'box', s * .72, 2.6, -.5, 1.14, .16, .28, ochre)
      for (const e of [-1, 1]) put('wood', 'box', s * .72 + e * .54, 1.44, -.06, .13, .74, .96, ochre)
    }
    for (const s of [-1, 1]) {
      put('iron', 'box', s * 2.9, 1.5, .9, .8, 1.3, .6, 0x2f2e33)
      for (const y of [1.26, 1.8]) put('iron', 'drum', s * 2.9, y, 1.22, .42, .1, .42, 0x8b8f94, [PI / 2, 0, 0])
    }
    bulbs(put, -3.3, 4.66, 3.3, 4.66, -.9, .1, 16)
  },
  arch(put) {
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const cut = i % 2 ? .36 : .64
      put('concrete', 'box', s * 2.7 - .8 * (1 - cut), .5 + i * .86, 0, 1.6 * cut, .85, 1.5, pick([0xe0c9a4, 0xd4ba92, 0xead6b4], i))
      put('concrete', 'box', s * 2.7 + .8 * cut, .5 + i * .86, 0, 1.6 * (1 - cut), .85, 1.5, pick([0xd4ba92, 0xead6b4, 0xe0c9a4], i))
    }
    for (let i = 0; i < 9; i++) {
      const a = PI * (i + .5) / 9
      put('marble', 'box', 1.98 * Math.cos(a), 3.3 + 1.98 * Math.sin(a), .05, .8, .74, 1.5, pick([sand, 0xf0dcb9], i), [0, 0, a])
    }
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * .9
      if (Math.abs(x) > 1.5) put('concrete', 'box', x, 4.98, 0, .89, .7, 1.4, pick([0xe0c9a4, 0xd4ba92], i))
      put('concrete', 'box', x, 5.68, 0, .89, .7, 1.5, pick([0xead6b4, 0xe0c9a4], i))
      if (i % 2) put('concrete', 'box', x, 6.28, 0, .7, .52, 1.2, 0xd4ba92)
    }
    put('concrete', 'box', 0, 6.1, 0, 7.5, .16, 1.7, 0xe7d6b8)
  },
  sluice(put) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) put('concrete', 'box', s * 1.9, .6 + i * 1.1, 0, 1, 1.09, 1.5, pick([0xd9e0da, 0xc9d3cc], i))
      put('concrete', 'box', s * 1.9, 4.66, 0, 1.3, .34, 1.8, 0xe5e9e0)
    }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) put('wood', 'box', (i - 2) * .58, .62 + j * 1.12, 0, .57, 1.1, .3, pick([0xffd19a, 0xe7bd8e, 0xf3c795], i + j))
    for (const y of [.4, 1.5, 2.7]) put('iron', 'box', 0, y, .2, 2.9, .22, .14, enamel)
    put('concrete', 'box', 0, 4.6, 0, 2.9, .4, 1.2, 0xd9e0da)
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2 - Math.floor(i / 2); j++) put('concrete', 'box', s * (2.95 + i * 1.1), .55 + j * 1.06, -.1, 1.09, 1.05, 1, pick([0xc9d3cc, 0xd9e0da], i + j))
    for (let i = 0; i < 3; i++) put('concrete', 'box', (i - 1) * .96, .12, 1.1, .95, .24, 1.2, pick([0xc9d3cc, 0xd9e0da], i))
    put('iron', 'hoop', 0, 5.5, .3, 1.5, 1.5, .2, 0x59b0a6)
    for (const s of [-1, 1]) put('iron', 'box', s * .5, 5.2, 0, .14, 1, .14, 0x8a9492)
    put('iron', 'drum', 0, 3.9, 0, .18, 1.6, .18, 0x8a9492)
  },
}
