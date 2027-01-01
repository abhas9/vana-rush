import type { Blow } from './fight.ts'
import { recurringWell, wells } from './kuan.ts'
import { lapsPerLevel } from './levels.ts'
import { landscape, length, pool, terraces, type Run, type Terrain, type Thing } from './run.ts'
import type { Piece } from './smash.ts'

// How far into a lap he can see from the one before.
const opening = 50

type Reaction = 'tyre' | 'spill' | 'water' | 'market'
type Load = {
  s: number
  side: number
  reaction: Reaction
  pieces: Piece[]
  decks: { s: number; depth: number; last: Piece; double: boolean }[]
  taken: number
  // Hung over the road, and standing across it. An uppercut finds one and a whip the other.
  sling?: Load
  bank?: Load
  bonus?: 'sling' | 'bank'
}
type Wave = {
  load: Load
  origin: number
  front: number
  next: number
  end: number
  speed: number
  heavy: boolean
  delayUntil?: number
}
type Hit = { count: number; target?: Piece }
export type Reach = { reach: number; amount: number; speed: number; side?: number; every?: boolean; high?: 'too' | 'only'; wait?: number }
export type Sweep = { side: number; count: number; heavy: boolean; landing: boolean; target?: Piece; blow?: Blow; strong?: boolean }

// These are props, never Run.things. Nothing that breaks one can touch a
// scoring cart, an obstacle or the real shortcut wheel.
function load(s: number, side: number, reaction: Reaction, large: boolean, compact: boolean, double = true): Load {
  const pieces: Piece[] = []
  const decks: Load['decks'] = []
  function shelf(at: number, count: number, width: number, deep = false) {
    const first = pieces.length
    for (let i = 0; i < count + (deep ? width * 2 - 1 : 0); i++) {
      const inner = i >= count
      const slot = inner ? i - count : i
      const row = Math.floor(slot / width)
      const kind = reaction === 'spill' ? 'melon' : reaction === 'water' ? (row === 0 ? 'water' : 'flowers')
        : reaction === 'market' && row > 0 ? 'flowers' : 'clay'
      const scale = kind === 'clay' ? .94 : kind === 'water' ? .55 : .68
      const index = pieces.length
      pieces.push({
        kind, side, s: s + at + (slot % width) * .89 + row * .13, x: side * ((inner ? 3.84 : 4.73) - .07 * row),
        lift: (count > 1 ? .39 : 0) + row * .79, thickness: 1, index, broken: false, cargo: { scale },
        fill: kind === 'clay' ? (index % 5 === 0 ? 'gulal' : index % 3 === 0 ? 'flowers' : 'mango') : undefined,
      })
    }
    if (count > 1) {
      const last = pieces.slice(first).reduce((a, b) => a.s > b.s ? a : b)
      last.cargo!.deckEnd = true
      decks.push({ s: s + at + (width - 1) * .445, depth: width * .89, last, double: deep })
    }
  }
  shelf(0, large ? 5 : 1, 3)
  shelf(3, large ? 10 : 5, large ? 4 : 3)
  shelf(7.5, 12, 5, double)
  if (!compact) shelf(14, 13, 5, double)
  pieces.sort((a, b) => a.s - b.s)
  return { s, side, reaction, pieces, decks, taken: 0 }
}

// A sling sits over the shoulder, not across the running lane. Its fruit
// breaks from the cord outwards, without becoming collectible Run fruit.
function sling(s: number, side: number): Load {
  const pieces: Piece[] = []
  for (let row = 0; row < 2; row++) for (let i = 0; i < 5 - row; i++) for (const lane of [0, 1]) {
    pieces.push({
      kind: 'melon', s: s + (i + row * .5) * .77, x: side * (3.41 + lane * .81),
      side, lift: 3.68 + row * .63, thickness: 1, index: pieces.length, cargo: { scale: .63 }, broken: false,
    })
  }
  pieces.sort((a, b) => a.s - b.s)
  return { s, side, reaction: 'spill', pieces, decks: [], taken: 0, bonus: 'sling' }
}

// What the roadside is like on a lap of Endless, in the same terms as a level of Safar.
function wayside(lap: number, terrain: Terrain) {
  return { side: lap % 2 ? 1 : -1, blessing: undefined, ramp: true,
    feature: terrain === 'market' ? 'market' : terrain === 'steps' ? 'water' : terrain === 'chute' ? 'slope' : 'street' } as const
}

function shift(pile: Load, by: number) {
  pile.s += by
  for (const p of pile.pieces) p.s += by
  for (const deck of pile.decks) deck.s += by
}

export class Cargo {
  readonly loads: Load[] = []
  readonly extras: Load[] = []
  readonly waves: Wave[] = []
  broken = 0
  // The last swing that wasn't a blow of his own: a tail coming down out of a trick, or Rush.
  swung = -1
  side = 1
  private landing?: 'single' | 'both'
  private promised = false
  private ploughAt = 0
  private volleyed = false
  private early: Load[] = []

  interrupt() {
    this.landing = undefined
    this.promised = this.volleyed = false
  }

  stock(run: Run) {
    const { early } = this, { loads, extras } = this.lay(run, run.lap, run.things, run.terrain)
    this.interrupt()
    // What he could already see coming over the seam is still the same cart, hit or not.
    for (const pile of early) shift(pile, -length)
    const waves = this.waves.filter(w => early.includes(w.load))
    for (const wave of waves) {
      wave.origin -= length
      wave.front -= length
    }
    const after = (pile: Load) => !early.length || pile.s >= opening
    this.waves.splice(0, Infinity, ...waves)
    this.loads.splice(0, Infinity, ...early.filter(p => !p.bonus), ...loads.filter(after))
    this.extras.splice(0, Infinity, ...early.filter(p => p.bonus), ...extras.filter(after))
    this.early = []
  }

  // The endless road has carts right across the seam, so they have to be out before he gets there.
  private lookAhead(run: Run) {
    if (run.safar || this.early.length || run.at < length - 80 || !run.next.length) return
    const { loads } = this.lay(run, run.lap + 1, run.next, landscape(run.lap + 1)), near = loads.filter(p => p.s < opening)
    this.early = near.flatMap(p => [p, ...[p.sling, p.bank].filter(b => b?.bonus) as Load[]])
    for (const pile of this.early) shift(pile, length)
    this.loads.push(...near)
    this.extras.push(...this.early.filter(p => p.bonus))
  }

  // Place the shelves in the negative space between decisions. A paired
  // landing gets first pick; the regular rows and the quiet ending keep theirs.
  private lay(run: Run, lap: number, things: Thing[], terrain: Terrain) {
    const loads: Load[] = [], extras: Load[] = []
    const segment = run.segment ?? wayside(lap, terrain), row = run.smash?.pieces ?? []
    const part = run.safar ? lap % lapsPerLevel : Math.min(3, lap)
    const end = !run.safar || part !== lapsPerLevel - 1 ? 338 : run.level === 29 ? 210 : 320
    const reserved: number[][] = []
    for (const s of segment.blessing === undefined ? things.filter(o => o.kind === 'blessing').map(o => o.s) : [segment.blessing]) reserved.push([s - 10, s + 7])
    if (row.length) reserved.push([row[0].s - 4, row.at(-1)!.s + 4])
    // The verge falls away on both sides of a well. Endless opens with all three of them.
    for (const well of run.safar ? run.kuan ? [run.kuan.well] : [] : lap ? [wells[recurringWell(lap)]] : wells) reserved.push([well.s - (run.safar ? 32 : 27), well.s + 30])
    if (things.some(o => o.kind === 'fork')) reserved.push([120, 192])
    if (segment.ramp) reserved.push([49, 128])
    // He is in the air just past every lip, so a cart down there stands at the far end.
    if (!run.safar && terrain === 'steps') reserved.push(...terraces.map(s => [s + 2, s + 7]), [pool - 2, pool + 14])
    else if (terrain === 'steps' || terrain === 'chute') reserved.push([184, 270])
    for (const o of things) {
      if (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock') reserved.push([o.s - (o.train ? 37 : 16), o.s + 7])
      if (o.kind === 'tape') reserved.push([o.s - 5, o.s + 5])
    }
    const room = (s: number, span = 18) => s + span < end && !reserved.some(([a, b]) => s <= b && s + span >= a)
    // Endless scatters its own pots and stalls up to the edge of the road.
    const taken = run.safar ? [] : things.filter(o => Math.abs(o.x) + o.half > 3.5 && !['mango', 'guava', 'brush', 'moon', 'crown', 'blessing', 'low', 'arch', 'gap', 'fork'].includes(o.kind))
    const verge = (s: number, side: number, span: number) => !taken.some(o => o.x * side > 0 && o.s > s - 2 && o.s < s + span + 2)
    const place = (s: number, paired = false, compact = false) => {
      const turn = segment.side * (loads.length % 2 ? -1 : 1), span = compact ? 12 : 18
      const side = verge(s, turn, span) ? turn : -turn
      if (!verge(s, side, span)) return
      if (paired && !verge(s, -side, span)) paired = false
      const feature = segment.feature
      const reaction = feature === 'market' ? 'market' : feature === 'water' || feature === 'river' || feature === 'roof'
        ? 'water' : feature === 'slope' || feature === 'canyon' || (feature === 'street' && loads.length % 3 === 1)
          ? 'spill' : 'tyre'
      // Keep the opening 1 + 5 + 25 demonstration intact.
      loads.push(load(s, side, reaction, part >= 2, compact, lap !== 0 || s !== 58))
      if (paired) loads.push(load(s, -side, reaction, part >= 2, compact))
      reserved.push(compact && !run.safar ? [s - 9, s + 20] : [s - 15, s + 34])
    }
    for (const o of things) {
      if (o.kind !== 'low') continue
      const options = [24, 19, 14, 10].map(offset => o.s + offset)
      const s = options.find(at => room(at)) ?? options.find(at => room(at, 12))
      if (s !== undefined) place(s, true, !room(s))
    }
    if (!lap && room(58)) place(58)
    for (let s = !lap ? 94 : 22 + (lap * 5) % 7; s < end; s += 3) {
      if (room(s)) place(s)
    }
    if (loads.length < 2 || !run.safar) {
      for (let s = run.safar ? 22 : 7; s < end && (loads.length < 2 || !run.safar); s += run.safar ? 3 : 1) {
        if (room(s, 12)) place(s, false, true)
      }
    }
    loads.sort((a, b) => a.s - b.s)
    for (const pile of loads) {
      // Paired loads follow jumps. Resolve the landing there instead of
      // requiring three more inputs in a fraction of a second.
      if (loads.some(o => o !== pile && o.s === pile.s)) continue
      const next = loads.find(o => o.s > pile.s)
      const across = next && next.s - pile.s <= 48 && next.side !== pile.side &&
        !things.some(o => o.s > pile.s && o.s < next.s &&
          ['low', 'arch', 'rock', 'fork', 'gap', 'blessing', 'tape'].includes(o.kind)) &&
        !(run.kuan && pile.s < run.kuan.well.s && next.s > run.kuan.well.s) &&
        !(segment.ramp && pile.s < 66 && next.s > 66)
      if (!across && loads.some(o => o.bank === pile)) continue
      const span = pile.decks.at(-1)!.s - pile.s
      pile.sling = sling(pile.s + span - 1.54, pile.side)
      extras.push(pile.sling)
      if (across) pile.bank = next
      else {
        // A facing tray gives isolated carts a real cross-lane target.
        const tray = load(pile.s + span - 9.5, -pile.side, 'tyre', false, true, false)
        if (!verge(tray.s, tray.side, 12)) continue
        tray.bonus = 'bank'
        pile.bank = tray
        extras.push(tray)
      }
    }
    return { loads, extras }
  }

  land(wide: boolean) { this.landing = wide ? 'both' : 'single' }
  // A tap that comes too early for a trick is kept for the landing.
  promise() { this.promised = true }

  // The first handcart bursts just ahead of the feet. Reserve its real
  // pieces now so the normal landing wave can't hit them a second time.
  leadVolley(run: Run) {
    if (this.volleyed || run.nearCollapse || run.nearWell || run.branch) return
    const rack = this.loads.find(l => l.reaction === 'spill' && !l.taken && l.s >= run.at && l.s < run.at + 15)
    if (rack && this.send(rack, run.at, run.titan ? 5 : 6, 20)) this.volleyed = true
  }

  clear(run: Run) {
    return !run.nearCollapse && !(run.kuan && Math.abs(run.at - run.kuan.well.s) < 27) &&
      !run.things.some(o => !o.used && !o.gold && o.s > run.at && o.s - run.at < Math.max(25, run.speed * .86) &&
        (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock' || o.kind === 'fork')) &&
      (run.safar || !run.next.some(o => !o.gold && o.s + length - run.at < run.speed * .86 && (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock')))
  }

  private target(run: Run, range: number) {
    const reach = range * run.gear
    let best: Load | undefined, cost = Infinity
    const lean = run.x + run.vx * .25
    for (const pile of this.loads) {
      if (pile.taken === pile.pieces.length || pile.s - run.at > reach || pile.s + 7 < run.at) continue
      const distance = pile.s - run.at - pile.side * lean * 2
      if (distance < cost) { cost = distance; best = pile }
    }
    return best
  }

  // Worth prompting for: something to hit, and a clear road to hit it on.
  ready(run: Run, reach = 32) {
    if (run.y || run.diving || run.launched || run.swing || !this.clear(run)) return
    return this.target(run, reach)
  }

  next(run: Run, reach: number) {
    for (const pile of this.loads) {
      if (pile.taken < pile.pieces.length && pile.pieces.at(-1)!.s > run.at + 1 && pile.s - run.at < reach) return pile
    }
  }

  private send(pile: Load, at: number, amount: number, speed: number, wait = 0): Hit | undefined {
    // Never award a missed pot behind the camera. The surviving shelf is
    // still fair game if the player only started swinging as it drew level.
    let next = pile.taken
    while (next < pile.pieces.length && pile.pieces[next].s < at - .5) next++
    const end = Math.min(pile.pieces.length, next + amount)
    if (next >= end) return
    const origin = pile.pieces[next].s
    this.waves.push({ load: pile, next, end, origin, front: origin, speed, heavy: end - next > 7, delayUntil: wait || undefined })
    pile.taken = end
    return { count: end - next, target: pile.pieces[next] }
  }

  // One blow: what is in reach of it, nearest first.
  blow(run: Run, { reach, amount, speed, side, every, high, wait = 0 }: Reach): Hit {
    const far = run.at + reach * run.gear
    const lean = every || side ? 0 : run.x + run.vx * .25
    const within = (high === 'only' ? this.extras : [...this.loads, ...this.extras]).filter(p => p.taken < p.pieces.length && p.s <= far &&
      p.pieces.at(-1)!.s > run.at - .5 && (!side || p.side === side) && (p.bonus === 'sling' ? !!high : high !== 'only'))
      .sort((a, b) => a.s - a.side * lean * 2 - b.s + b.side * lean * 2)
    let count = 0, target: Piece | undefined
    for (const [i, pile] of within.entries()) {
      const hit = this.send(pile, run.at, amount, speed, wait ? run.time + wait * (i + 1) : 0)
      if (!hit) continue
      count += hit.count
      target ??= hit.target
      if (!every) break
    }
    return { count, target }
  }

  // Take the next cart off the road, goods and all. They break when he says so.
  scoop(run: Run, reach: number, most: number) {
    for (const pile of this.loads) {
      const { pieces } = pile
      let next = pile.taken
      while (next < pieces.length && pieces[next].s < run.at + 1) next++
      if (next === pieces.length || pieces[next].s - run.at > reach) continue
      let end = next + 1
      while (end < pieces.length && end - next < most && !pieces[end - 1].cargo!.deckEnd) end++
      pile.taken = end
      const held = pieces.slice(next, end)
      for (const p of held) p.cargo!.held = true
      return held
    }
  }

  shatter(run: Run, p: Piece) {
    p.broken = true
    p.brokeAt = run.time
    p.cargo!.held = false
    this.broken++
    run.events.push({ cue: 'burst', piece: p })
  }

  private sweep(run: Run, hit: Hit, landing: boolean) {
    this.swung = run.time
    this.side = hit.target?.side ?? -this.side
    run.events.push({ cue: 'sweep', sweep: { side: this.side, count: hit.count, heavy: hit.count > 7, landing, target: hit.target } })
  }

  update(run: Run, dt: number) {
    this.lookAhead(run)
    const safe = !run.swing && !run.launched && !run.events.some(e => e.cue === 'blocked' || e.cue === 'graze' || e.cue === 'shatter')
    if (!safe) this.interrupt()
    if (this.promised && !run.y) {
      this.promised = false
      if (!run.diving) this.landing ??= 'single'
    }
    if (!run.y) this.volleyed = false
    if (this.landing && !run.y) {
      const wide = this.landing === 'both'
      this.sweep(run, this.blow(run, { reach: 38, amount: wide ? 99 : 6, speed: 34, every: wide }), true)
    } else if (run.sprinting && safe && !run.y && !run.diving && run.time >= this.ploughAt && this.target(run, 11 + 2 * run.size)) {
      // Rush does the smashing for him, a whole stretch of road at a time.
      this.ploughAt = run.time + .24
      const hit = this.blow(run, { reach: 15 + 2 * run.size, amount: 99, speed: 48, every: true, high: 'too', wait: .04 })
      if (hit.count) this.sweep(run, hit, false)
    }
    this.landing = undefined
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]
      if (wave.delayUntil !== undefined) {
        if (run.time < wave.delayUntil) continue
        wave.delayUntil = undefined
      }
      const { pieces, bonus, side } = wave.load
      if (bonus === 'sling' && wave.front === wave.origin) {
        run.events.push({ cue: 'snap', side, at: wave.origin })
        // Only detach at contact. Stagger real impacts along the shoulder
        // rather than bursting a second copy of the fruit in midair.
        for (let j = wave.next; j < wave.end; j++) {
          const fruit = pieces[j]
          fruit.s = wave.origin + 6 + (j - wave.next) * .52
          fruit.x -= fruit.side * (.31 + j % 3 * .47)
          fruit.lift = 0
        }
      }
      // Wreckage has to outrun him at any size.
      wave.front += wave.speed * run.gear * dt
      while (wave.next < wave.end) {
        const p = pieces[wave.next]
        const last = wave.heavy && wave.next === wave.end - 1
        if (p.s + (last ? 3.6 : 0) > wave.front) break
        wave.next++
        this.shatter(run, p)
      }
      if (wave.next === wave.end) this.waves.splice(i, 1)
    }
  }
}
