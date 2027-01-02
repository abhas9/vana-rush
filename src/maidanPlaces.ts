import { bulbs, type Put } from './maidanProps'

// What is round the edge of each field: the same buildings, trees and walls that
// lined the road there, turned to look in. None of it can be reached.
// Everything is in metres, across from the middle and along from the near edge.

export type Place = (name: string, x: number, d: number, turn: number, scale?: number, sink?: number) => void
export interface Site {
  // Ground that isn't covered: bare earth, chalk, and paving, each from 0 to 1.
  paint(c: Dabs, half: number, deep: number): void
  round(place: Place, put: Put, half: number, deep: number, k: number): void
  // Whether something grows here, how tall, and what. 0 is nothing.
  grows(x: number, d: number, half: number, deep: number): number
  crop: 'mustard' | 'grass' | 'none'
  leaf: number
  // Linear colour of the ground itself, and how brown the bare parts are.
  tone: readonly [number, number, number]
  soil: readonly [number, number, number]
  water?: 'floor' | 'river'
}
export interface Dabs {
  earth(x: number, d: number, r: number, much?: number): void
  paving(x: number, d: number, r: number, much?: number): void
  // Where water meets something standing in it.
  lap(x: number, d: number, r: number): void
  strip(kind: 'earth' | 'chalk' | 'paving', x0: number, d0: number, x1: number, d1: number, wide: number, much?: number): void
  ring(x: number, d: number, rx: number, rd: number, wide: number, much?: number): void
  // Somewhere feet have gone often enough: wider here, fainter there, and no edge to it.
  path(x0: number, d0: number, x1: number, d1: number, wide: number, much?: number): void
}

const sides = [-1, 1] as const
// Anything from -1 to 1 that doesn't look planned.
const odd = (n: number) => (Math.sin(n * 127.1 + 3.7) * 43758.5453 % 1 + 1) % 1 * 2 - 1

// A low wall with a pier every few metres, and the odd piece missing.
function wall(put: Put, x0: number, d0: number, x1: number, d1: number, colour: number, cap: number, high = .8) {
  const far = Math.hypot(x1 - x0, d1 - d0), n = Math.max(1, Math.round(far / 1.9)), turn = Math.atan2(d1 - d0, x1 - x0)
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = x0 + (x1 - x0) * u, d = d0 + (d1 - d0) * u, miss = odd(i * 3 + x0 + d1)
    if (miss > .84) continue
    const h = high * (miss > .5 ? .6 : 1)
    put('brick', 'box', x, h / 2, -d, far / n * .99, h, .34, colour, [0, turn, 0])
    if (h === high) put('plaster', 'box', x, h + .05, -d, far / n * 1.01, .12, .46, cap, [0, turn, 0])
    if (i % 3 === 0) put('brick', 'box', x - .9 * Math.cos(turn), high * .62, -d + .9 * Math.sin(turn), .5, high * 1.24, .5, colour, [0, turn, 0])
  }
}

function fence(put: Put, x0: number, d0: number, x1: number, d1: number) {
  const far = Math.hypot(x1 - x0, d1 - d0), n = Math.max(1, Math.round(far / 2.3)), turn = Math.atan2(d1 - d0, x1 - x0)
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, d = d0 + (d1 - d0) * u
    put('glaze', 'cane', x, .62, -d, .12, 1.3, .12, 0xe8cf94, [.08 * odd(i), 0, .1 * odd(i + 9)])
    if (i < n && odd(i * 5 + d0) < .7) for (const y of [.45, .95]) put('glaze', 'cane', x + (x1 - x0) / n / 2, y + .05 * odd(i + y), -d - (d1 - d0) / n / 2, .08, far / n * 1.06, .08, 0xdcc084, [0, turn, Math.PI / 2 + .04 * odd(i * 2 + y)])
  }
}

function boulders(put: Put, x: number, d: number, n: number, s: number, colour: number) {
  for (let i = 0; i < n; i++) {
    const r = s * (.6 + .4 * odd(i * 7 + x + d) ** 2)
    put(i % 3 ? 'marble' : 'earth', 'rock', x + odd(i * 3 + d) * s * 1.1, r * .3, -d - odd(i * 5 + x) * s * 1.1, r * 1.3, r, r * 1.15, colour, [i * 2.1, i * 3.7 + x, i])
  }
}

export const sites: readonly Site[] = [
  // Dilli: a colony ground, flats on every side of it.
  {
    crop: 'grass', leaf: 0xd6cf94, tone: [.155, .17, .068], soil: [1.02, .92, .76],
    paint(c, half, deep) {
      c.strip('earth', 0, deep * .24, 0, deep * .76, 3.4)
      for (const u of [.3, .7]) { c.strip('chalk', -1.5, deep * u + .6, 1.5, deep * u + .6, .16); c.strip('chalk', -1.1, deep * u - .5, 1.1, deep * u - .5, .13) }
      for (const u of [.2, .8]) c.earth(0, deep * u, 3, .7)
      c.ring(0, deep * .5, half * .8, deep * .47, .2)
      // Where people have been standing, and the way in.
      for (let i = 0; i < 9; i++) for (const s of sides) c.earth(s * half * (.95 + .05 * odd(i)), deep * i / 8, 2.6 + odd(i * 3 + s), .8)
      c.earth(0, 0, 5, .9)
      c.path(0, 0, half * .4, deep * .2, 1.5, .8)
      for (let i = 0; i < 14; i++) c.earth(odd(i) * half * .7, (.5 + .45 * odd(i * 9)) * deep, .8 + Math.abs(odd(i * 4)), .45)
    },
    round(place, put, half, deep, k) {
      for (let i = 0; i < 4; i++) for (const s of sides) place(['flats', 'office', 'flats', 'shops'][(i + (s > 0 ? 2 : 0)) % 4], s * (half + 13.5 + 3.6 * Math.abs(odd(i * 3 + s))), 2 + i * 15.5 + 1.6 * odd(i + s), -s * (90 + 7 * odd(i * 7 + s)), .96 + .14 * odd(i * 5 + s), .4)
      // Two rows at the far end, the back one higher, so no gap is only sky.
      for (let i = 0; i < 4; i++) place(['flats', 'shops', 'flats', 'flats'][(i + k) % 4], (i - 1.5) * 16 + 2 * odd(i + k), deep + 15 + 4 * Math.abs(odd(i * 3 + k)), 6 * odd(i * 9 + k), 1 + .12 * odd(i * 5 + k), .4)
      for (let i = 0; i < 3; i++) place(i % 2 ? 'flats' : 'office', (i - 1) * 21 + 5, deep + 31, 4 * odd(i), 1.05, .4)
      for (const s of sides) {
        for (const [i, u] of [.1, .5, .92].entries()) place('banyan', s * (half + 5 + odd(i + s)), deep * u, i * 60, .5 + .07 * odd(i * 4 + s), .2)
        place('lamp', s * (half + 2.4), deep * .32, -s * 90, .72)
        place('lamp', s * (half + 2.4), deep * .78, -s * 90, .72)
        wall(put, s * (half + 2.9), -5, s * (half + 2.9), deep + 3, 0xffdcc6, 0xffe6bb)
      }
      for (const [i, x] of [-.94, -.34, .2, .74].entries()) place('banyan', x * half, deep + 6.4 + 1.6 * odd(i * 3 + k), 30 * i, .5 + .1 * odd(i + k), .2)
      wall(put, -half - 2.9, deep + 3, half + 2.9, deep + 3, 0xffdcc6, 0xffe6bb)
    },
    grows: (x, d, half, deep) => {
      const r = Math.hypot(x / half / .8, (d / deep - .5) / .47)
      return r < .96 || Math.abs(x) < 2.4 && d < 6 ? 0 : r < 1.1 ? .5 : .8
    },
  },
  // Purani Highway: behind the dhaba, in the mustard.
  {
    crop: 'mustard', leaf: 0xb8b57c, tone: [.25, .2, .05], soil: [1.24, 1.06, .8],
    paint(c, half, deep) {
      // The yard, and where the tractor turns.
      c.earth(-half * .6, deep * .18, half * .55, 1)
      c.earth(-half * .5, deep * .32, half * .4, 1)
      c.earth(0, 0, 6.5, 1)
      for (const x of [.24, .34]) { c.path(half * x, -5, half * x, deep * .4, .74, 1); c.path(half * x, deep * .4, half * (x - .1), deep + 5, .7, 1) }
      for (const [x, d] of [[.66, .3], [-.68, .6], [.5, .66], [.2, .88], [-.84, .88], [.84, .52], [-.86, .72], [.88, .88]]) c.earth(half * x, deep * d, 2.7, .95)
      c.path(-half * .3, deep * .3, half * .25, deep * .36, 1.2, .9)
    },
    round(place, put, half, deep, k) {
      place('house', -half - 8.5, deep * .2, 74, .86, .2)
      place('dhaba_sign', -half - 1, -1.5, 28, 1.2)
      for (const [x, d, s] of [[-half - 6.5, deep * .55, .66], [half + 7, deep * .28, .72], [half + 9, deep * .85, .84], [-half - 9, deep * .95, .8], [-half * .5, deep + 10, .86], [half * .72, deep + 13, .9]]) place('banyan', x, d, d * 31, s, .3)
      for (const [i, x] of [-1.5, .9].entries()) place('pylon', half * x, deep + 21 + 5 * i, 8, 1, .5)
      place('tank', half * .1 * (k - 2), deep + 24, 20, .8, .4)
      place('truck', half + 6, deep * .58, 12, 1)
      for (const s of sides) fence(put, s * (half + 1.6), deep * .1, s * (half + 1.6), deep + 1.6)
      fence(put, -half - 1.6, deep + 1.8, half + 1.6, deep + 1.8)
    },
    grows: (x, d, half, deep) => {
      if (x < -half * .04 && d < deep * .44 && x > -half - 5) return 0
      if (d < 4.5 && Math.abs(x) < 7) return 0
      if (d < deep * .42 ? Math.abs(x - half * .29) < 1.7 : Math.abs(x - half * .24) < 1.4) return 0
      for (const [px, pd] of [[.66, .3], [-.68, .6], [.5, .66], [.2, .88], [-.84, .88], [.84, .52], [-.86, .72], [.88, .88]]) if (Math.hypot(x - half * px, d - deep * pd) < 2.3) return 0
      return .74
    },
  },
  // Baoli: the floor of the well, with the steps going up on three sides.
  {
    crop: 'none', leaf: 0xffffff, tone: [.13, .135, .09], soil: [.72, .74, .62], water: 'floor',
    paint(c, half, deep) {
      for (let x = -half - 5; x <= half + 5; x += 4) for (let d = -5; d <= deep + 5; d += 4) c.paving(x, d, 4.6, 1)
      for (let i = 0; i < 16; i++) c.earth(odd(i * 3) * half, (.5 + .5 * odd(i * 7 + 1)) * deep, 1.6 + odd(i), .5)
    },
    round(place, put, half, deep) {
      for (const s of sides) for (let i = 0; i < 5; i++) {
        place('terrace', s * (half + 6.2), -3 + i * 11.9, -s * 90, 1, .9)
        place('terrace', s * (half + 13), 2 + i * 11.9, -s * 90, 1, -7.4)
      }
      const n = Math.ceil((half + 6) / 11.9) * 2
      for (let i = 0; i < n; i++) {
        place('terrace', (i - (n - 1) / 2) * 11.9, deep + 6.2, 0, 1, .9)
        place('terrace', (i - (n - 1) / 2) * 11.9 + 3, deep + 13, 0, 1, -7.4)
      }
      for (const [x, d] of [[-half - 20, deep * .3], [half + 20, deep * .62], [-half * .7, deep + 20], [half * .5, deep + 21]]) place('banyan', x, d, d * 17, .9, -13)
      for (const s of sides) for (let i = 0; i < 4; i++) boulders(put, s * (half + 2.2 + .5 * odd(i)), deep * (.1 + .27 * i), 2, .9, 0xc9c2a6)
      // What the rain has brought down from above, going round and round.
      for (let i = 0; i < 46; i++) {
        const x = odd(i * 3 + 1) * half * 1.05, d = (.5 + .5 * odd(i * 7 + 2)) * deep, near = .5 * odd(i * 11)
        if (i % 3) put('glaze', 'bloom', x + near, .2, -d, .34, .1, .34, i % 2 ? 0xff9a24 : 0xffc23a, [0, i, 0])
        else put('glaze', 'bale', x + near, .19, -d, .5, .03, .22, i % 2 ? 0x8a9a3c : 0xb98a3c, [0, i * 2, .05])
      }
    },
    grows: () => 0,
  },
  // Aakhri Train: the yard.
  {
    crop: 'grass', leaf: 0xf0cf8c, tone: [.25, .165, .088], soil: [1.02, .82, .66],
    paint(c, half, deep) {
      for (const x of [-.72, .78]) { c.strip('earth', half * x, -6, half * x, deep + 6, 4.6, .8) }
      for (let d = -4; d < deep + 4; d += 2.6) c.paving(0, d, half * .36, .8)
      for (const s of sides) c.strip('chalk', s * half * .44, -4, s * half * .44, deep * .86, .2, .7)
      for (let i = 0; i < 12; i++) c.earth(odd(i * 3) * half * .8, (.5 + .5 * odd(i * 7)) * deep, 1.3 + odd(i), .6)
    },
    round(place, put, half, deep, k) {
      for (const x of [-.72, .78]) for (let i = -1; i < 10; i++) place('track', half * x, i * 6, 90, 1, .1)
      for (let i = 0; i < 3; i++) {
        place('coach', -half - 7.5, 4 + i * 25, 2, 1, .05)
        place('station', half + 14, 3 + i * 17, -90, .94, .3)
      }
      for (let i = 0; i < 3; i++) place('station', (i - 1) * 15.5, deep + 17, 0, .94, .3)
      place('gantry_south', half * .03, deep + 6.5, 0, 1.25)
      place('tank', -half - 13, deep * .8, 0, .84, .3)
      for (const [x, d, s] of [[-half - 15, deep * .3, .78], [half + 5.5, deep * .84, .6], [-half * .8, deep + 9, .66]]) place('banyan', x, d, d * 13, s, .3)
      for (const s of sides) for (const u of [.16, .6]) place('lamp', s * (half + 3.4), deep * u, -s * 90, .84)
      for (const s of sides) for (let i = 0; i < 5; i++) if (odd(i + s * 3 + k) > -.4) place(i % 2 ? 'rubble' : 'slab', s * (half + 3 + odd(i)), deep * (.05 + .22 * i), i * 77, .8, .1)
      place('station_sign', -half * .2, deep + 3, 8, 1.3)
    },
    grows: (x, d, half) => {
      if (Math.abs(x) < half * .5) return 0
      for (const t of [-.72, .78]) if (Math.abs(x - half * t) < 2.5) return Math.sin(x * 9 + d * 7) > .7 ? .4 : 0
      return Math.sin(x * 2.3) * Math.sin(d * 1.7) > .1 ? .8 : 0
    },
  },
  // Raat ka Bazaar: a square with the shops lit, and a wedding in it.
  {
    crop: 'none', leaf: 0xffffff, tone: [.13, .11, .1], soil: [.86, .76, .7],
    paint(c, half, deep) {
      for (let x = -half - 5; x <= half + 5; x += 4) for (let d = -5; d <= deep + 5; d += 4) c.paving(x, d, 4.6, 1)
      for (let i = 0; i < 12; i++) c.earth(odd(i * 3) * half, (.5 + .5 * odd(i * 7)) * deep, 1.2 + .8 * odd(i), .4)
    },
    round(place, put, half, deep) {
      for (const s of sides) for (let i = 0; i < 5; i++) place(['bazaar', 'bazaar', 'shops', 'bazaar', 'bazaar'][(i + (s > 0 ? 3 : 0)) % 5], s * (half + 7.4), 1 + i * 11.2, -s * 90, 1, .5)
      const n = Math.ceil(half / 11) * 2 + 1
      for (let i = 0; i < n; i++) place('bazaar', (i - (n - 1) / 2) * 11.2, deep + 9.5, 0, 1.05, .5)
      place('tank', half * .7, deep + 24, 0, 1, .3)
      for (const s of sides) for (const u of [.12, .44, .76]) place('lamp', s * (half + 1.9), deep * u, -s * 90, .62)
      for (const s of sides) for (let i = 0; i < 4; i++) if (i !== 1) place(i % 2 ? 'chaat_sign' : 'paan', s * (half + 2), deep * (.2 + .22 * i), -s * 90, .9)
      // The carpet, from the gate to the stage.
      for (let d = 1.2; d < deep * .9; d += 1.9) put('cloth', 'box', 0, .025, -d, 2.9, .05, 1.88, 0xb02f2b)
      for (const s of sides) for (let d = 1.2; d < deep * .9; d += 1.9) put('cloth', 'box', s * 1.5, .03, -d, .16, .06, 1.88, 0xf0b545)
      // Lamps along the roofs on either side, and across the far end behind the stage. None over the
      // square itself, where they would be a line across whatever he is doing.
      for (const s of sides) for (let i = 0; i < 3; i++) {
        const d = deep * (.02 + .34 * i), to = d + deep * .33, x = s * (half + 1.7)
        for (let j = 0; j <= 9; j++) {
          const u = j / 9, y = 5.4 - 1.5 * 4 * u * (1 - u) * .5
          put('light', 'globe', x, y - .1, -(d + (to - d) * u), .2, .24, .2, [0xffd77a, 0xff8e66, 0xffe9b8][j % 3])
          if (j < 9) put('iron', 'box', x, y, -(d + (to - d) * (u + .055)), .025, .025, (to - d) / 9 * 1.04, 0x3a332c)
        }
      }
      for (const row of [0, 1]) bulbs(put, -half - 3.4, 7.4 + 1.2 * row, half + 3.4, 7.8 + 1.2 * row, -deep - 2.5 - 2 * row, 1.5, 26)
    },
    grows: () => 0,
  },
  // Narmada: a meadow where the river turns, with red rock behind it and the water on two sides.
  {
    crop: 'grass', leaf: 0xf2f2b4, tone: [.145, .165, .058], soil: [1.5, 1.24, .9], water: 'river',
    paint(c, half, deep) {
      for (let d = -8; d < deep + 8; d += 1.6) c.earth(half * .7 + Math.sin(d * .3) * .8, d, 3.4 + .8 * odd(d), 1)
      for (let d = -8; d < deep + 12; d += 3) for (let x = half * .8; x < half + 15; x += 4) c.earth(x, d, 4.5, 1)
      for (let x = -half - 14; x < half + 15; x += 1.8) { c.earth(x, deep + 1.4 + Math.sin(x * .4) * .6, 3 + .7 * odd(x), 1); c.earth(x, deep + 6, 5, 1); c.earth(x, deep + 11, 5, 1) }
      c.path(0, -5, half * .1, deep * .4, 1.7, 1)
      c.path(half * .1, deep * .4, 0, deep * .95, 1.4, 1)
      c.path(half * .1, deep * .4, half * .66, deep * .5, 1.2, .9)
      c.earth(0, deep * .86, 4, .9)
      // The water round the boats that are out on it.
      for (const [x, d] of [[half + 8, deep * .2], [half + 5, deep * .66], [-half * .5, deep + 8], [half * .4, deep + 11]]) c.lap(x, d, 2.9)
      for (let i = 0; i < 10; i++) c.earth(odd(i * 3) * half * .7, (.5 + .45 * odd(i * 7)) * deep, .8 + .6 * odd(i), .5)
    },
    round(place, put, half, deep, k) {
      // Ledges of it down the left, trees growing out of the gaps.
      const ledge = (x: number, d: number, w: number, h: number, i: number) => {
        for (let j = 0; j < 3; j++) put('earth', 'rock', x - j * 1.3 + .8 * odd(i + j), h * (.14 + .3 * j), -d + odd(i * 3 + j), w * (1 - .16 * j), h * .62, w * .84 * (1 - .12 * j), [0xffc9a0, 0xf2b088, 0xe8a27c][(i + j) % 3], [.2 * odd(i + j * 2), i * 1.7 + j, .16 * odd(i * 5 + j)])
      }
      for (let i = 0; i < 5; i++) ledge(-half - 6.4 - 1.6 * odd(i * 3), i * deep / 4, 8.5 + 1.8 * odd(i), 5 + 1.6 * odd(i * 7), i)
      for (let i = 0; i < 4; i++) place('banyan', -half - 11 - 2.5 * (i % 2), i * 12 + 3, i * 50, .84 + .1 * odd(i), .3)
      place('house', -half - 4.6, deep * .68, 76, .7, .3)
      // The other bank.
      for (let i = 0; i < 7; i++) place('banyan', (i - 3) * 9.5 + 3 * odd(i), deep + 30 + 4 * odd(i * 3), i * 40, .8 + .14 * odd(i * 5), .3)
      for (let i = 0; i < 4; i++) ledge((i - 1.5) * 17 + 4 * odd(i * 3), deep + 27, 9, 3.6, i + 9)
      for (const [i, [x, d]] of [[half + 8, deep * .2], [half + 5, deep * .66], [-half * .5, deep + 8], [half * .4, deep + 11]].entries()) place('boat', x, d, 40 + 65 * i, .9, .34)
      if (k < 4) place('mast', -half - 15, deep + 32, 20, 1, .5)
      for (let i = 0; i < 6; i++) boulders(put, half * (.8 + .1 * odd(i * 3)) + 2, deep * (.04 + .19 * i), 2, 1, 0xf0c8a4)
      for (let i = 0; i < 4; i++) boulders(put, (i - 1.5) * half * .56, deep + 2.8 + odd(i * 3), 2, 1.2, 0xf0c8a4)
      fence(put, -half - 1.4, deep * .5, -half - 1.4, deep)
    },
    grows: (x, d, half, deep) => {
      if (x > half * .56 || d > deep - .5) return x < half * .7 && d < deep + .6 && Math.sin(d * 2.1 + x * 1.7) > .76 ? .8 : 0
      if (Math.abs(x - half * .1 * Math.sin(Math.min(1, d / deep) * 3.14)) < 1.4 || Math.hypot(x, d - deep * .86) < 3.2) return 0
      return Math.sin(x * .8 + 1.3 * Math.sin(d * .5)) * Math.cos(d * .62) > -.12 ? 1.1 : .55
    },
  },
]
