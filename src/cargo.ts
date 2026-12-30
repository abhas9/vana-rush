import { lapsPerLevel } from './levels.ts'
import type { Run } from './run.ts'
import type { Piece } from './smash.ts'

type Reaction = 'tyre' | 'spill' | 'water' | 'market'
type Load = {
  s: number
  side: number
  reaction: Reaction
  pieces: Piece[]
  decks: { s: number; depth: number; last: Piece }[]
  taken: number
}
type Wave = {
  load: Load
  origin: number
  front: number
  next: number
  end: number
  speed: number
  heavy: boolean
}
export type Sweep = { side: number; count: number; heavy: boolean; landing: boolean; target?: Piece }

// These are props, never Run.things. Even the rolling tyre cannot touch a
// scoring cart, an obstacle, the player's Guard or the real shortcut wheel.
function load(s: number, side: number, reaction: Reaction, large: boolean, compact: boolean): Load {
  const pieces: Piece[] = []
  const decks: Load['decks'] = []
  function shelf(at: number, count: number, width: number) {
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / width)
      const kind = reaction === 'spill' ? 'melon' : reaction === 'water' ? (row === 0 ? 'water' : 'flowers')
        : reaction === 'market' && row > 0 ? 'flowers' : 'clay'
      const scale = kind === 'clay' ? .94 : kind === 'water' ? .55 : .68
      const index = pieces.length
      pieces.push({
        kind, side, s: s + at + (i % width) * .89 + row * .13, x: side * (4.65 - .07 * row),
        lift: (count > 1 ? .39 : 0) + row * .79, thickness: 1, index, broken: false, cargo: { scale },
        fill: kind === 'clay' ? (index % 5 === 0 ? 'gulal' : index % 3 === 0 ? 'flowers' : 'mango') : undefined,
      })
    }
    if (count > 1) {
      const last = pieces.slice(-count).reduce((a, b) => a.s > b.s ? a : b)
      last.cargo!.deckEnd = true
      decks.push({ s: s + at + (width - 1) * .445, depth: width * .89, last })
    }
  }
  shelf(0, large ? 5 : 1, 3)
  shelf(3, large ? 10 : 5, large ? 4 : 3)
  shelf(7.5, 12, 5)
  if (!compact) shelf(14, 13, 5)
  pieces.sort((a, b) => a.s - b.s)
  return { s, side, reaction, pieces, decks, taken: 0 }
}

export class Cargo {
  readonly loads: Load[] = []
  readonly waves: Wave[] = []
  broken = 0
  beat = 0
  swung = -1
  side = 1
  private taps = 0
  private landing?: 'single' | 'both'
  private primedUntil = -1

  // Place the shelves in the negative space between decisions. A paired
  // landing gets first pick; the regular rows and the quiet ending keep theirs.
  stock(run: Run) {
    this.loads.length = this.waves.length = 0
    this.primedUntil = -1
    const segment = run.segment!, row = run.smash!.pieces
    const part = run.lap % lapsPerLevel
    const end = part !== lapsPerLevel - 1 ? 338 : run.level === 29 ? 210 : 320
    const reserved: number[][] = [[segment.blessing - 10, segment.blessing + 7]]
    if (row.length) reserved.push([row[0].s - 4, row.at(-1)!.s + 4])
    if (run.kuan) reserved.push([run.kuan.well.s - 32, run.kuan.well.s + 30])
    if (run.fork) reserved.push([120, 192])
    if (segment.ramp) reserved.push([49, 128])
    if (run.terrain === 'steps' || run.terrain === 'chute') reserved.push([184, 270])
    for (const o of run.things) {
      if (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock') reserved.push([o.s - (o.train ? 37 : 16), o.s + 7])
      if (o.kind === 'tape') reserved.push([o.s - 5, o.s + 5])
    }
    const room = (s: number, span = 18) => s + span < end && !reserved.some(([a, b]) => s <= b && s + span >= a)
    const place = (s: number, paired = false, compact = false) => {
      const side = segment.side * (this.loads.length % 2 ? -1 : 1)
      const feature = segment.feature
      const reaction = feature === 'market' ? 'market' : feature === 'water' || feature === 'river' || feature === 'roof'
        ? 'water' : feature === 'slope' || feature === 'canyon' || (feature === 'street' && this.loads.length % 3 === 1)
          ? 'spill' : 'tyre'
      this.loads.push(load(s, side, reaction, part >= 2, compact))
      if (paired) this.loads.push(load(s, -side, reaction, part >= 2, compact))
      reserved.push([s - 15, s + 34])
    }
    for (const o of run.things) {
      if (o.kind !== 'low') continue
      const options = [24, 19, 14, 10].map(offset => o.s + offset)
      const s = options.find(at => room(at)) ?? options.find(at => room(at, 12))
      if (s !== undefined) place(s, true, !room(s))
    }
    if (!run.lap && room(58)) place(58)
    for (let s = !run.lap ? 94 : 22 + (run.lap * 5) % 7; s < end; s += 3) {
      if (room(s)) place(s)
    }
    if (this.loads.length < 2) {
      for (let s = 22; s < end && this.loads.length < 2; s += 3) {
        if (room(s, 12)) place(s, false, true)
      }
    }
    this.loads.sort((a, b) => a.s - b.s)
  }

  tap() { this.taps++ }
  land(wide: boolean) { this.landing = wide ? 'both' : 'single' }

  private clear(run: Run) {
    return !run.nearCollapse && !run.swing && !run.y && !run.diving && !run.launched && !run.branch &&
      !(run.level === 29 && run.levelDistance > 1675) &&
      !(run.kuan && Math.abs(run.at - run.kuan.well.s) < 27) &&
      !run.things.some(o => !o.used && o.s > run.at && o.s - run.at < Math.max(25, run.speed * .86) &&
        (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock' || o.kind === 'fork'))
  }

  private target(run: Run, reach: number) {
    let best: Load | undefined, cost = Infinity
    const lean = run.x + run.vx * .25
    for (const pile of this.loads) {
      if (pile.taken === pile.pieces.length || pile.s - run.at > reach || pile.s + 7 < run.at) continue
      const distance = pile.s - run.at - pile.side * lean * 2
      if (distance < cost) { cost = distance; best = pile }
    }
    return best
  }

  ready(run: Run) {
    return this.clear(run) && this.target(run, 32)
  }

  private send(pile: Load, at: number, amount: number, heavy: boolean) {
    // Never award a missed pot behind the camera. The surviving shelf is
    // still fair game if the player only started tapping as it drew level.
    let next = pile.taken
    while (next < pile.pieces.length && pile.pieces[next].s < at - .5) next++
    const end = Math.min(pile.pieces.length, next + amount)
    if (next === end) return
    const origin = pile.pieces[next].s
    this.waves.push({ load: pile, next, end, origin, front: origin, speed: heavy ? 36 : 25, heavy })
    pile.taken = end
    return { count: end - next, target: pile.pieces[next] }
  }

  private strike(run: Run, landing: boolean, wide: boolean, buffered = false) {
    const pile = this.target(run, landing ? 38 : 32)
    const heavy = this.beat === 2 || wide
    const strength = run.titan ? [5, 10] : [1, 5]
    const hit = pile && this.send(pile, run.at, heavy ? pile.pieces.length : landing ? 6 : strength[this.beat], heavy)
    if (pile && hit) {
      this.side = pile.side
      if (wide || (heavy && run.titan)) {
        const other = this.loads.find(p => p !== pile && p.side !== pile.side && p.taken < p.pieces.length &&
          p.s >= pile.s && p.s - run.at <= 39)
        if (other) hit.count += this.send(other, run.at, other.pieces.length, true)?.count ?? 0
      }
      this.beat = (this.beat + 1) % 3
      this.primedUntil = -1
    } else if (!buffered) {
      const rolling = this.waves.find(w => w.heavy)
      if (rolling) rolling.speed = 63
      else if (!landing && this.target(run, 39)) this.primedUntil = run.time + .3
      this.side = rolling?.load.side ?? -this.side
    } else return
    this.swung = run.time
    run.events.push({ cue: 'sweep', sweep: {
      side: this.side, count: hit?.count ?? 0, heavy: heavy && !!hit, landing, target: hit?.target,
    } })
  }

  update(run: Run, dt: number) {
    if (!this.taps && !this.landing && run.time > this.primedUntil && !this.waves.length) return
    if (this.clear(run) && !run.events.some(e => e.cue === 'blocked' || e.cue === 'graze' || e.cue === 'stomp' || e.cue === 'shatter')) {
      if (this.landing) this.strike(run, true, this.landing === 'both')
      else if (this.taps) {
        for (let i = 0; i < this.taps; i++) this.strike(run, false, false)
      } else if (run.time <= this.primedUntil) this.strike(run, false, false, true)
    } else this.primedUntil = -1
    this.taps = 0
    this.landing = undefined
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]
      const pieces = wave.load.pieces
      wave.front += wave.speed * dt
      while (wave.next < wave.end) {
        const p = pieces[wave.next]
        const last = wave.heavy && wave.next === wave.end - 1
        if (p.s + (last ? 3.6 : 0) > wave.front) break
        p.broken = true
        wave.next++
        this.broken++
        run.events.push({ cue: 'burst', piece: p })
      }
      if (wave.next === wave.end) this.waves.splice(i, 1)
    }
  }
}
