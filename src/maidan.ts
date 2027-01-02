import type { Good } from './bill.ts'
import type { Blow, Combo } from './fight.ts'
import { levelsPerChapter } from './levels.ts'
import { clamp, step, type Run } from './run.ts'

// What is behind the monument: an open place where he can go anywhere, and a
// crowd that had set it up nicely. Everything here is laid out by hand, moves on
// the same clock as the run, and plays the same way for the same thumbs.
// Distances are metres along the road he arrived on, which is flat from here on.

export type Kind = 'stall' | 'pots' | 'crates' | 'drums' | 'cart' | 'bench' | 'tank' | 'tower' | 'hay' | 'charpai' | 'scarecrow' | 'pump'
  | 'stumps' | 'board' | 'pillar' | 'arch' | 'sluice' | 'wheel' | 'signal' | 'stop' | 'tent' | 'stage' | 'gate' | 'lights' | 'chairs' | 'brazier'
  | 'rack' | 'logs' | 'table' | 'tuk' | 'auto' | 'ambassador' | 'truck' | 'coach' | 'boat' | 'paan'

export interface Make {
  // How much room it takes up: a radius, and a length for anything long.
  r: number
  long?: number
  hp: number
  size: 1 | 2 | 3
  good: Good
  // How many of them are in the pile.
  lot?: number
  // Too heavy to come apart. It goes sliding instead, and takes whatever is in the way.
  slides?: number
  // It comes down whole, this far, on whoever is standing there.
  topples?: number
  // It was full of water.
  floods?: number
}

export const makes: Record<Kind, Make> = {
  pots: { r: .9, hp: 1.5, size: 1, good: 'clay', lot: 14 }, crates: { r: .95, hp: 1.5, size: 1, good: 'wood', lot: 6 }, drums: { r: .9, hp: 2, size: 1, good: 'drums', lot: 3 },
  bench: { r: .55, long: 1.6, hp: 1.5, size: 1, good: 'bench' }, stumps: { r: .4, hp: .5, size: 1, good: 'stumps' }, chairs: { r: .8, hp: 1.5, size: 1, good: 'chairs' },
  charpai: { r: .6, long: 1.5, hp: 1.5, size: 1, good: 'charpai' }, scarecrow: { r: .5, hp: 1, size: 1, good: 'scarecrow' }, pump: { r: .5, hp: 2.5, size: 1, good: 'pump', floods: 2.6 },
  brazier: { r: .8, hp: 1.5, size: 1, good: 'brazier' }, table: { r: .7, long: 1.2, hp: 1.5, size: 1, good: 'table' }, stop: { r: .8, hp: 4, size: 2, good: 'stop' },
  cart: { r: .9, long: 1.7, hp: 2.5, size: 2, good: 'cart' }, hay: { r: 1.5, hp: 3, size: 2, good: 'hay' }, tank: { r: .8, hp: 3, size: 2, good: 'water', floods: 4.2 },
  logs: { r: .9, long: 2.6, hp: 4, size: 2, good: 'logs' }, rack: { r: .5, long: 3.2, hp: 2.5, size: 2, good: 'rack' }, wheel: { r: 1.3, hp: 4.5, size: 2, good: 'wheel' },
  stall: { r: 1.25, long: 1.6, hp: 4.5, size: 2, good: 'stall' }, board: { r: .7, long: 3.6, hp: 5, size: 2, good: 'board', topples: 3.6 },
  signal: { r: .45, hp: 3.5, size: 2, good: 'signal', topples: 5 }, lights: { r: .4, hp: 2, size: 2, good: 'lights', topples: 4 },
  pillar: { r: .7, hp: 4.5, size: 2, good: 'pillar', topples: 5 }, gate: { r: .6, long: 5.4, hp: 4, size: 2, good: 'gateway' },
  tower: { r: 1.4, hp: 7, size: 3, good: 'tanker', topples: 7, floods: 6.5 }, tent: { r: 2.1, long: 2.2, hp: 7, size: 3, good: 'tent' },
  stage: { r: 1.7, long: 5, hp: 9, size: 3, good: 'stage' }, arch: { r: 1, long: 5, hp: 8, size: 3, good: 'archway' }, sluice: { r: .9, long: 6, hp: 8, size: 3, good: 'shutter', floods: 7 },
  tuk: { r: 1.05, long: 1, hp: 2, size: 2, good: 'tuk', slides: 1 }, auto: { r: 1.05, long: 1, hp: 2, size: 2, good: 'tuk', slides: 1 }, ambassador: { r: 1.1, long: 2.1, hp: 4, size: 2, good: 'ambassador', slides: .8 },
  paan: { r: 1.1, hp: 3, size: 2, good: 'paan', slides: .7 }, boat: { r: 1.05, long: 3.2, hp: 4, size: 2, good: 'boat', slides: .8 },
  truck: { r: 1.5, long: 4, hp: 7, size: 3, good: 'truck', slides: .6 }, coach: { r: 1.6, long: 9.4, hp: 9, size: 3, good: 'coach', slides: .55 },
}

export interface Mess {
  kind: Kind
  x: number
  d: number
  // Which way it faces. 0 is towards the near end, where he comes in.
  turn: number
  hp: number
  state: 'up' | 'sliding' | 'falling' | 'down'
  // When it last changed, when it was last hit, and which way that sent it.
  at: number
  hit: number
  dx: number
  dd: number
  vx: number
  vd: number
  // Its own number from 0 to 1.
  seat: number
}

// Across, from -1 to 1, along, from 0 to 1, and which way it faces in degrees.
type Put = readonly [kind: Kind, across: number, along: number, turn?: number, from?: number]
type Spot = readonly [x: number, d: number, lookX: number, lookD: number]
interface Plan {
  // The last number is the first size of field it appears in.
  things: readonly Put[]
  // Where the n-th of them is, and what it is looking at, before anyone notices him.
  spot(i: number, n: number, r: () => number, half: number, deep: number): Spot
}

const plans: readonly Plan[] = [
  // Dilli. A match, and a market round it.
  {
    things: [
      ['stumps', 0, .3], ['stumps', 0, .7], ['stall', -.9, .3, 90], ['tuk', .88, .3, -80], ['tuk', .9, .46, -96], ['pots', -.58, .13], ['crates', .52, .14, 20], ['cart', .62, .8, 30],
      ['bench', -.62, .66, 80], ['bench', .58, .58, -84], ['drums', -.84, .86], ['stall', -.9, .54, 90],
      ['board', -.34, .98, 0, 1], ['tower', .86, .9, 0, 1], ['stall', -.92, .74, 84, 2], ['auto', .9, .62, -70, 2], ['crates', -.24, .1, -14, 2], ['pots', .8, .15, 0, 2],
      ['cart', -.55, .9, -50, 3], ['bench', .58, .42, -96, 3], ['tuk', .88, .17, -100, 3], ['drums', .3, .94, 0, 3], ['ambassador', -.86, .14, 62, 4], ['stall', .36, .99, 0, 4], ['bench', -.62, .5, 92, 4],
    ],
    // Fielders, and a crowd along both ropes.
    spot: (i, n, r, half, deep) => i < 11 ? [[0, .33], [0, .67], [.05, .74], [-.3, .5], [.34, .46], [-.2, .24], [.24, .25], [-.42, .72], [.4, .7], [.02, .1], [-.05, .9]].map(([u, v]) => [u * half, v * deep, 0, .5 * deep] as const)[i]
      : [(i % 2 ? 1 : -1) * half * (.66 + .1 * r()), deep * (.16 + .74 * (i - 11) / Math.max(1, n - 11)), 0, deep * .5],
  },
  // Purani Highway. The crop is nearly ready, and the dhaba is open.
  {
    things: [
      ['stall', -.84, .16, 62], ['charpai', -.5, .15, 20], ['charpai', -.44, .29, -70], ['hay', .66, .3], ['hay', -.68, .6], ['scarecrow', .16, .52], ['pots', -.72, .33], ['cart', .32, .17, 50], ['pump', .5, .66],
      ['hay', .2, .88], ['scarecrow', -.34, .78], ['crates', .74, .13, 30], ['truck', .84, .52, -14, 1], ['charpai', -.68, .46, 84, 1], ['hay', -.84, .88, 0, 1], ['drums', .82, .2, 0, 2], ['tower', .88, .88, 0, 2],
      ['ambassador', -.9, .36, 100, 2], ['hay', .52, .9, 0, 3], ['scarecrow', .62, .46, 0, 3], ['cart', -.1, .3, -30, 3], ['truck', -.86, .72, 170, 4], ['hay', -.2, .58, 0, 4], ['tank', .44, .4, 0, 4], ['charpai', -.24, .12, 64, 4],
    ],
    // At the tables, and in among the stalks.
    spot: (i, n, r, half, deep) => i % 3 ? [half * (r() * 1.7 - .85), deep * (.35 + .58 * r()), half * (r() - .5), deep * r()] : [half * (-.56 + .34 * (r() - .5)), deep * (.2 + .24 * (r() - .5)), -half * .5, deep * .2],
  },
  // Baoli. The floor of the well, ankle deep, on a washing day.
  {
    things: [
      ['pillar', -.5, .28], ['pillar', .5, .28], ['pillar', -.5, .6], ['pillar', .5, .6], ['pots', -.36, .12], ['pots', .78, .2], ['tank', -.82, .22], ['wheel', .84, .46, -90], ['crates', .4, .13, 30], ['cart', -.8, .5, 70],
      ['arch', 0, .97], ['tank', .2, .82], ['pots', -.3, .8, 0, 1], ['wheel', -.86, .74, 90, 1], ['pillar', -.5, .88, 0, 2], ['pillar', .5, .88, 0, 2], ['sluice', .78, .97, 0, 2], ['pots', .1, .46, 0, 2],
      ['sluice', -.78, .97, 0, 3], ['tank', .84, .72, 0, 3], ['crates', -.8, .36, -20, 3], ['charpai', .3, .42, 50, 4], ['tank', -.24, .36, 0, 4], ['pots', .8, .88, 0, 4], ['cart', .82, .32, -60, 4],
    ],
    // Swimming lessons: three circles of them.
    spot: (i, n, r, half, deep) => { const c = i % 3, a = i * 2.4, q = 1.6 + 2.2 * r(), x = [0, -.62, .6][c] * half, d = [.5, .44, .66][c] * deep; return [x + Math.cos(a) * q, d + Math.sin(a) * q, x - Math.sin(a) * 9, d + Math.cos(a) * 9] },
  },
  // Aakhri Train. Everything that was waiting to be loaded.
  {
    things: [
      ['coach', -.72, .56, 4], ['signal', -.34, .2], ['signal', .4, .2], ['drums', .74, .16], ['crates', .18, .28, 12], ['crates', .34, .33, -30], ['cart', .1, .6, 64], ['bench', .56, .46, -88], ['stop', -.74, .1], ['drums', -.3, .78],
      ['crates', .46, .84, 20], ['signal', .42, .64], ['tower', .84, .88, 0, 1], ['crates', -.22, .46, 40, 1], ['coach', .78, .5, -3, 2], ['bench', .5, .62, -94, 2], ['stop', .78, .12, 0, 2], ['signal', -.36, .7, 0, 2],
      ['cart', -.1, .9, -24, 3], ['drums', .3, .12, 0, 3], ['crates', -.04, .74, 0, 3], ['tuk', .2, .96, 30, 3], ['coach', .02, 1, 90, 4], ['tank', -.48, .9, 0, 4], ['cart', .5, .1, 96, 4],
    ],
    // Queues, all of them for the same train.
    spot: (i, n, r, half, deep) => { const row = i % 4, j = Math.floor(i / 4); return [half * [-.34, -.2, .24, .38][row] + .2 * r(), deep * .14 + j * 1.05, half * [-.34, -.2, .24, .38][row], -deep] },
  },
  // Raat ka Bazaar. The wedding.
  {
    things: [
      ['gate', 0, .012], ['lights', -.62, .22], ['lights', .62, .22], ['lights', -.62, .52], ['lights', .62, .52], ['tent', -.66, .78, 20], ['stall', .86, .34, -90], ['brazier', -.86, .2], ['brazier', -.84, .36], ['chairs', -.28, .36], ['chairs', .28, .36],
      ['stage', 0, .97], ['paan', .86, .14, -70], ['chairs', -.28, .54], ['chairs', .28, .54], ['tent', .68, .8, -20, 1], ['lights', -.3, .8, 0, 1], ['lights', .3, .8, 0, 1], ['stall', .88, .56, -90, 2], ['table', -.44, .2, 30, 2], ['brazier', -.86, .52, 0, 2],
      ['stall', -.9, .62, 90, 3], ['chairs', -.28, .7, 0, 3], ['chairs', .28, .7, 0, 3], ['tuk', .4, .12, 60, 3], ['table', .46, .3, -20, 3], ['stall', -.88, .92, 110, 4], ['stall', .9, .94, -110, 4], ['paan', -.64, .1, 60, 4],
    ],
    // In rows, facing the stage.
    spot: (i, n, r, half, deep) => i % 5 ? [half * (-.46 + .92 * ((i * 7) % 12) / 11) + .3 * r(), deep * (.3 + .5 * (i / n)), 0, deep] : [half * (.7 + .12 * r()) * (i % 2 ? 1 : -1), deep * (.16 + .6 * r()), half * (i % 2 ? 1 : -1), deep * .4],
  },
  // Narmada. Boats up on the bank, nets out to dry, and something by the water they'd rather he didn't see.
  {
    things: [
      ['boat', .66, .2, -34], ['boat', .82, .48, 20], ['rack', -.2, .24, 14], ['logs', .34, .16, 70], ['hay', -.78, .62], ['lights', -.4, .44], ['lights', .36, .58], ['table', .16, .4, 20], ['crates', .52, .38, 14], ['pots', -.46, .1], ['cart', -.16, .6, -40],
      ['boat', .64, .8, 104], ['rack', -.72, .86, -20, 1], ['tent', -.82, .28, 66, 1], ['table', -.36, .76, -12, 2], ['logs', -.82, .47, 20, 2], ['pots', .9, .08, 0, 2], ['hay', -.5, .58, 0, 3], ['boat', -.36, .98, 84, 3], ['lights', .1, .22, 0, 3],
      ['rack', .36, .74, 50, 3], ['crates', -.84, .12, 0, 4], ['tank', -.88, .95, 0, 4], ['logs', .2, .55, -64, 4], ['cart', .56, .08, 30, 4],
    ],
    spot: (i, n, r, half, deep) => { const a = i * 2.4, q = half * (.24 + .7 * Math.sqrt((i + .5) / n)); return [Math.cos(a) * q, deep * .56 + Math.sin(a) * q * .7, 0, deep * .9] },
  },
]

// Where everything starts out, in metres from the middle of the near edge. Every other level in a
// chapter comes at the place from the other side, so its left is the last one's right.
export function layout(level: number) {
  const chapter = Math.floor(level / levelsPerChapter), scale = level % levelsPerChapter, half = [12, 14, 16, 18, 20][scale], deep = [25, 28, 32, 36, 39][scale], flip = scale % 2 ? -1 : 1
  const things = plans[chapter].things.filter(([, , , , from = 0]) => from <= scale).map(([kind, across, along, turn = 0], i) => ({ kind, x: across * half * flip, d: along * deep, turn: turn * flip * Math.PI / 180, seat: i * .618 % 1 }))
  return { chapter, scale, half, deep, flip, things }
}

interface Dash {
  x: number
  d: number
  from: number
  until: number
  speed: number
  power: number
  // Only a lunge. He snaps at one of them, and the rest get out of the way.
  light: boolean
  // Each thing is hit once a charge.
  seen: Set<Mess>
}

export class Field {
  readonly half: number
  readonly deep: number
  readonly lap: number
  // The near edge, just past what is left of the monument.
  readonly near: number
  readonly y: number
  readonly things: Mess[] = []
  readonly scale: number
  readonly chapter: number
  readonly flip: number
  yaw = 0
  vx = 0
  vd = 0
  dash?: Dash
  // Somewhere to run to, or a direction to run in. Both last only as long as the thumb does.
  goal?: { x: number; d: number }
  push?: { x: number; d: number }
  // Which way the last swipe really went, before it was called left or right.
  aimed?: { x: number; d: number; at: number }
  wrecked = 0
  // How much he has been told to charge, and to run. Somebody new is shown both.
  charged = 0
  ran = 0
  private bumped = -9
  private readonly level: number
  private seed: number

  constructor(run: Run, lap: number, near: number, y: number) {
    this.level = run.level
    ;({ chapter: this.chapter, scale: this.scale, half: this.half, deep: this.deep, flip: this.flip } = layout(run.level))
    this.lap = lap
    this.near = near
    this.y = y
    this.seed = 31 + run.level * 771
    this.restore()
  }

  random() {
    this.seed = this.seed * 16807 % 2147483647
    return this.seed / 2147483647
  }

  // As it was this morning.
  restore() {
    this.things.length = this.wrecked = 0
    this.dash = this.goal = this.push = this.aimed = undefined
    this.vx = this.vd = this.yaw = 0
    for (const t of layout(this.level).things) this.things.push({ ...t, d: this.near + t.d, hp: makes[t.kind].hp, state: 'up', at: -9, hit: -9, dx: 0, dd: 0, vx: 0, vd: 0 })
  }

  spot(i: number, n: number, r: () => number): Spot {
    const [x, d, lookX, lookD] = plans[this.chapter].spot(i, n, r, this.half, this.deep)
    return [clamp(x, -this.half, this.half) * this.flip, this.near + clamp(d, 1, this.deep), lookX * this.flip, this.near + lookD]
  }

  // How far a point is from the nearest part of it.
  gap(t: Mess, x: number, d: number) {
    const { r, long = 0 } = makes[t.kind], cos = Math.cos(t.turn), sin = Math.sin(t.turn), dx = x - t.x, dd = d - t.d
    // Long things are long across the way they face, except the ones with wheels or a keel.
    const along = makes[t.kind].slides ? dx * -sin + dd * cos : dx * cos + dd * sin, u = clamp(along, -long / 2, long / 2)
    return (makes[t.kind].slides ? Math.hypot(dx + sin * u, dd - cos * u) : Math.hypot(dx - cos * u, dd - sin * u)) - r
  }

  // His chest, which is well in front of his hips.
  nose(run: Run, reach = .62) { return { x: run.x + Math.sin(this.yaw) * reach * run.size, d: run.distance + Math.cos(this.yaw) * reach * run.size } }

  // A charge. `way` is where; by default where the thumb went.
  charge(run: Run, way: { x: number; d: number }, far: number, power: number, quick = 25, light = false) {
    const r = Math.hypot(way.x, way.d) || 1
    this.yaw = Math.atan2(way.x / r, way.d / r)
    this.dash = { x: way.x / r, d: way.d / r, from: run.time, until: run.time + far / quick, speed: quick, power, light, seen: new Set() }
  }

  // The closest thing that is still standing.
  nearest(run: Run, within: number) {
    const from = this.nose(run)
    let best: Mess | undefined, gap = within
    for (const t of this.things) if (t.state === 'up') {
      const g = this.gap(t, from.x, from.d)
      if (g < gap) { gap = g; best = t }
    }
    return best && { t: best, gap }
  }

  // Everything within reach of a blow that stays where it is.
  blast(run: Run, x: number, d: number, reach: number, power: number) {
    let n = 0
    for (const t of this.things) if (t.state === 'up' && this.gap(t, x, d) < reach) {
      this.hurt(run, t, power, t.x - x, t.d - d)
      n++
    }
    return n
  }

  hurt(run: Run, t: Mess, power: number, dx: number, dd: number) {
    if (t.state !== 'up') return false
    const r = Math.hypot(dx, dd) || 1
    t.hp -= power
    t.hit = run.time
    t.dx = dx / r
    t.dd = dd / r
    const { size, slides, topples, good, lot = 1 } = makes[t.kind], broke = t.hp <= 0
    run.events.push({ cue: 'wreck', mess: t, at: size, heavy: broke, side: Math.sign(t.x - run.x) || 1 })
    if (!broke) return false
    t.at = run.time
    t.state = slides ? 'sliding' : topples ? 'falling' : 'down'
    if (slides) {
      const v = (9 + 2.6 * run.size) * slides
      t.vx = t.dx * v
      t.vd = t.dd * v
    }
    this.wrecked++
    run.bill?.add(good, lot)
    run.flock!.feed([0, .028, .06, .15][size])
    if (!topples) this.land(run, t)
    return true
  }

  private land(run: Run, t: Mess) {
    const { floods, topples = 0 } = makes[t.kind]
    if (topples) {
      // Whoever was standing where it came down.
      for (let i = 1; i <= 4; i++) {
        const x = t.x + t.dx * topples * i / 4, d = t.d + t.dd * topples * i / 4
        run.flock!.shock(run, x, d, 1.5, 9)
        for (const o of this.things) if (o !== t && o.state === 'up' && this.gap(o, x, d) < .7) this.hurt(run, o, 3.5, o.x - t.x, o.d - t.d)
      }
      run.events.push({ cue: 'fell', mess: t, at: makes[t.kind].size })
    }
    if (floods) {
      run.flock!.shock(run, t.x + t.dx * topples, t.d + t.dd * topples, floods, 11)
      run.events.push({ cue: 'flood', mess: t, at: floods })
    }
  }

  // One input. Every swipe goes somewhere, and a tap goes for whatever is nearest.
  act(run: Run, blow: Blow, move?: Combo) {
    const S = run.size, fresh = this.aimed && run.time - this.aimed.at < .4 ? this.aimed : undefined
    const ahead = { x: Math.sin(this.yaw), d: Math.cos(this.yaw) }, way = fresh ?? { left: { x: -1, d: 0 }, right: { x: 1, d: 0 }, up: { x: 0, d: 1 }, down: { x: 0, d: -1 }, bite: ahead, ram: ahead }[blow]
    // The press that began the swipe bites first. It mustn't use up where the swipe was going.
    if (blow !== 'bite') { this.aimed = undefined; this.charged++ }
    let hit = 0
    if (blow === 'bite' && !move) {
      const prey = run.flock!.prey(run, 9 + S), thing = this.nearest(run, 7 + S), reach = 1.1 + .55 * S
      const to = thing && (!prey || thing.gap < prey.gap - 1.5) ? { x: thing.t.x, d: thing.t.d, gap: thing.gap } : prey
      if (!to) return 0
      const dx = to.x - run.x, dd = to.d - run.distance
      if (to.gap > reach) this.charge(run, { x: dx, d: dd }, Math.min(6, to.gap - .4 * reach), 1.2 + .6 * S, 21, true)
      else {
        if (Math.hypot(dx, dd) > .3) this.yaw = Math.atan2(dx, dd)
        const jaw = this.nose(run, 1.15)
        hit += this.blast(run, jaw.x, jaw.d, .55 + .3 * S, 1.3 + .65 * S)
      }
      return hit + 1
    }
    if (move === 'Battering Ram') this.charge(run, this.goal ? { x: this.goal.x - run.x, d: this.goal.d - run.distance } : way, 15, 14, 27)
    else if (move) {
      // Everything round him, and he travels a little with it.
      this.charge(run, way, move === 'Jaw Breaker' ? 6 : 3.4, 4 + 2 * S, move === 'Jaw Breaker' ? 13 : 12)
      hit += this.blast(run, run.x, run.distance, { 'Jaw Breaker': 2.6, 'Double Whip': 3, Chakri: 3.2, Meteor: 4 }[move] + 1.1 * S, 3.5 + 2 * S)
    } else if (blow === 'ram') this.charge(run, way, 9 + S, 3 + 1.5 * S, 26)
    else this.charge(run, way, blow === 'up' ? 7.5 + S : 6 + 1.1 * S, 2.1 + 1.2 * S, blow === 'up' ? 15 : 26)
    return hit
  }

  step(run: Run, hurry = 1) {
    const S = run.size, body = .42 + .4 * S, { time } = run, far = this.near + this.deep
    const active = !!this.dash && time < this.dash.until
    if (this.dash && !active) { this.vx = this.dash.x * 8; this.vd = this.dash.d * 8; this.dash = undefined }
    let speed = 0
    if (active) {
      const { dash } = this, u = (time - dash!.from) / (dash!.until - dash!.from)
      speed = dash!.speed * (1.15 - .5 * u)
      this.vx = dash!.x * speed
      this.vd = dash!.d * speed
    } else {
      let x = this.push?.x ?? 0, d = this.push?.d ?? 0
      if (this.goal) { x = this.goal.x - run.x; d = this.goal.d - run.distance; if (Math.hypot(x, d) < .9 + .3 * S) x = d = 0 }
      const r = Math.hypot(x, d), top = r ? (8.4 + 1.3 * S) * hurry : 0, ease = r ? .13 : .2
      this.vx += ((r ? x / r * top : 0) - this.vx) * ease
      this.vd += ((r ? d / r * top : 0) - this.vd) * ease
      speed = Math.hypot(this.vx, this.vd)
      if (speed > 1.5) this.face(Math.atan2(this.vx, this.vd), .17)
    }
    run.x = clamp(run.x + this.vx * step, -this.half, this.half)
    run.distance = clamp(run.distance + this.vd * step, this.near + .6 * S, far)
    // Off his feet for a moment, he goes over the top.
    const over = run.y > 1.2, front = this.nose(run)
    for (const t of this.things) {
      if (t.state !== 'up' || over) continue
      const g = this.gap(t, front.x, front.d) - body
      if (g > 0) continue
      const away = Math.hypot(t.x - front.x, t.d - front.d) || 1, dx = (t.x - front.x) / away, dd = (t.d - front.d) / away
      const { dash } = this
      if (active && dash && !dash.seen.has(t)) {
        dash.seen.add(t)
        if (this.hurt(run, t, dash.power, this.vx, this.vd)) { dash.speed *= .93; continue }
        // It held. He stops dead.
        this.dash = undefined
        this.vx = -dx * 5
        this.vd = -dd * 5
      } else if (!active && speed > 5 && time - this.bumped > .32) {
        this.bumped = time
        if (this.hurt(run, t, .9 + .75 * S, this.vx, this.vd)) continue
        this.vx *= -.4
        this.vd *= -.4
      }
      run.x = clamp(run.x + dx * g * .5, -this.half, this.half)
      run.distance = clamp(run.distance + dd * g * .5, this.near + .6 * S, far)
    }
    if (speed > 5 && !over) run.flock!.trample(run, front.x, front.d, body + .1, active && !this.dash?.light)
    this.slide(run)
    return speed
  }

  face(yaw: number, ease: number) { this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * ease }

  // Whatever is still going.
  private slide(run: Run) {
    for (const t of this.things) {
      if (t.state === 'falling' && run.time - t.at > .5) { t.state = 'down'; this.land(run, t) }
      if (t.state !== 'sliding') continue
      t.x += t.vx * step
      t.d += t.vd * step
      const v = Math.hypot(t.vx, t.vd), { r, long = 0 } = makes[t.kind]
      if (v > 4) {
        run.flock!.shock(run, t.x, t.d, r + .25 * long + .3, 7 + .4 * v)
        for (const o of this.things) if (o !== t && o.state === 'up' && this.gap(o, t.x, t.d) < r) { this.hurt(run, o, 4.5, t.vx, t.vd); t.vx *= .8; t.vd *= .8 }
      }
      t.vx *= .972
      t.vd *= .972
      if (v < .8 || Math.abs(t.x) > this.half + 5 || t.d > this.near + this.deep + 5 || t.d < this.near - 2) { t.state = 'down'; t.at = run.time; t.vx = t.vd = 0 }
    }
  }
}
