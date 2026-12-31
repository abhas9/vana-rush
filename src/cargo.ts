import { lapsPerLevel } from './levels.ts'
import type { Run } from './run.ts'
import type { Piece } from './smash.ts'

type Reaction = 'tyre' | 'spill' | 'water' | 'market'
export type Shot = 'Straight Drive' | 'Carrom Cut' | 'Gully Six' | 'Drop Shot'
const followUps = {
  'Straight Drive': 'Spin Shot', 'Carrom Cut': 'Boomerang',
  'Gully Six': 'Fruit Storm', 'Drop Shot': 'Shockwave',
} as const
export type Finisher = typeof followUps[Shot]
const quickFinish: Record<Reaction, Finisher> = {
  tyre: 'Spin Shot', spill: 'Fruit Storm', water: 'Shockwave', market: 'Boomerang',
}
// Near shelf, overhead sling, opposite shelf. Start each hit before Rex
// reaches it, even at sprint speed.
const delays: Record<Finisher, [number, number, number]> = {
  'Spin Shot': [.08, .24, .45], Boomerang: [.2, .31, .05],
  'Fruit Storm': [.17, .09, .34], Shockwave: [.08, .19, .08],
}
type Load = {
  s: number
  side: number
  reaction: Reaction
  pieces: Piece[]
  decks: { s: number; depth: number; last: Piece; double: boolean }[]
  taken: number
  sling?: Load
  shortcut?: Finisher
  bank?: Load
  bonus?: 'sling' | 'bank'
  runway?: number
}
type Press = 'light' | 'heavy' | 'hold'
type Rally = { load: Load; phase: 'hub' | 'low' | 'high'; since: number; until: number; count: number }
type Wave = {
  load: Load
  origin: number
  front: number
  next: number
  end: number
  speed: number
  heavy: boolean
  shot?: Shot
  finisher?: Finisher
  relay?: boolean
  delayUntil?: number
  flight?: { start: number; duration: number; s: number; side: number; height: number }
}
type Hit = { count: number; target: Piece; wave: Wave }
export type Sweep = { side: number; count: number; heavy: boolean; landing: boolean; target?: Piece; shot?: Shot; lift?: boolean; finisher?: Finisher }

// These are props, never Run.things. Even the rolling tyre cannot touch a
// scoring cart, an obstacle, the player's Guard or the real shortcut wheel.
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

export class Cargo {
  readonly loads: Load[] = []
  readonly extras: Load[] = []
  readonly waves: Wave[] = []
  rally?: Rally
  followUp?: { load: Load; name: Finisher; until: number; count: number }
  special?: { name: Finisher; start: number; side: number; count: number; slow: boolean }
  slowMotion = true
  private slowAt = -10
  lastShot?: Shot
  shotAt = -1
  broken = 0
  beat = 0
  swung = -1
  side = 1
  private taps: Press[] = []
  private landing?: 'single' | 'both'
  private promised = false
  private ploughAt = 0
  private volleyed = false
  private primedUntil = -1
  private buffered?: boolean

  interrupt() {
    this.rally = undefined
    this.followUp = this.special = undefined
    this.taps.length = 0
    this.buffered = this.landing = undefined
    this.promised = false
    this.volleyed = false
    this.primedUntil = -1
  }

  // Place the shelves in the negative space between decisions. A paired
  // landing gets first pick; the regular rows and the quiet ending keep theirs.
  stock(run: Run) {
    this.loads.length = this.waves.length = this.extras.length = 0
    this.interrupt()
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
    const obstacles = reserved.slice()
    const room = (s: number, span = 18) => s + span < end && !reserved.some(([a, b]) => s <= b && s + span >= a)
    const place = (s: number, paired = false, compact = false) => {
      const side = segment.side * (this.loads.length % 2 ? -1 : 1)
      const feature = segment.feature
      const reaction = feature === 'market' ? 'market' : feature === 'water' || feature === 'river' || feature === 'roof'
        ? 'water' : feature === 'slope' || feature === 'canyon' || (feature === 'street' && this.loads.length % 3 === 1)
          ? 'spill' : 'tyre'
      // Keep the opening 1 + 5 + 25 demonstration intact.
      this.loads.push(load(s, side, reaction, part >= 2, compact, run.lap !== 0 || s !== 58))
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
    for (const pile of this.loads) {
      // Paired loads follow jumps. Resolve the landing there instead of
      // requiring three more inputs in a fraction of a second.
      if (this.loads.some(o => o !== pile && o.s === pile.s)) continue
      const next = this.loads.find(o => o.s > pile.s)
      const across = next && next.s - pile.s <= 48 && next.side !== pile.side &&
        !run.things.some(o => o.s > pile.s && o.s < next.s &&
          ['low', 'arch', 'rock', 'fork', 'gap', 'blessing', 'tape'].includes(o.kind)) &&
        !(run.kuan && pile.s < run.kuan.well.s && next.s > run.kuan.well.s) &&
        !(segment.ramp && pile.s < 66 && next.s > 66)
      if (!across && this.loads.some(o => o.bank === pile)) continue
      const span = pile.decks.at(-1)!.s - pile.s
      // The rear carts can coast with the wheel, but never into the
      // next load, a smash row or the player's next decision.
      const stop = Math.min(end, next?.s ?? end, ...obstacles.map(([start]) => start > pile.s ? start : end))
      pile.runway = Math.max(0, stop - pile.s - span - 3)
      pile.sling = sling(pile.s + span - 1.54, pile.side)
      pile.shortcut = quickFinish[pile.reaction]
      this.extras.push(pile.sling)
      if (across) pile.bank = next
      else {
        // A facing tray gives isolated carts a real cross-lane target.
        const tray = load(pile.s + span - 9.5, -pile.side, 'tyre', false, true, false)
        tray.bonus = 'bank'
        pile.bank = tray
        this.extras.push(tray)
      }
    }
  }

  tap(heavy = false) { this.taps.push(heavy ? 'heavy' : 'light') }
  // A thumb left on the glass: finish whatever that press just hit.
  hold() { this.taps.push('hold') }
  land(wide: boolean) { this.landing = wide ? 'both' : 'single' }
  // A tap that comes too early for a trick is kept for the landing.
  promise() { this.promised = true }

  // The first handcart bursts just ahead of the feet. Reserve its real
  // pieces now so the normal landing wave can't hit them a second time.
  leadVolley(run: Run) {
    if (this.volleyed || run.nearCollapse || run.nearWell || run.branch) return
    const rack = this.loads.find(l => l.reaction === 'spill' && !l.taken && l.s >= run.at && l.s < run.at + 15)
    if (!rack) return
    const lead = this.send(rack, run.at, run.titan ? 5 : 6, false)
    if (lead) {
      lead.wave.speed = 20
      this.volleyed = true
    }
  }

  // Scale wall time, not the size of a simulation step.
  focus(time: number) {
    const t = time - this.slowAt
    if (!this.slowMotion || !this.special?.slow || t < 0 || t >= .5) return 0
    const u = Math.min(1, t / .07, (.5 - t) / .2)
    return u * u * (3 - 2 * u)
  }

  // A strike never moves his feet, so an obstacle ahead is no reason to
  // ignore a thumb. Prompts still wait for a clear road.
  private safe(run: Run) {
    return !run.swing && !run.launched && !(run.level === 29 && run.storyDistance > 1675)
  }

  clear(run: Run) {
    return !run.nearCollapse && !(run.kuan && Math.abs(run.at - run.kuan.well.s) < 27) &&
      !run.things.some(o => !o.used && !o.gold && o.s > run.at && o.s - run.at < Math.max(25, run.speed * .86) &&
        (o.kind === 'low' || o.kind === 'arch' || o.kind === 'rock' || o.kind === 'fork'))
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

  ready(run: Run, reach = 32) {
    if (run.y || run.diving || !this.safe(run) || !this.clear(run)) return
    return this.rally?.load ?? this.target(run, reach)
  }

  shortcutCart(run: Run) {
    if (run.y || run.diving || this.rally || this.followUp || this.waves.some(w => w.relay)) return
    const pile = this.target(run, 32)
    if (pile?.shortcut && !pile.taken) return pile
  }

  private send(pile: Load, at: number, amount: number, heavy: boolean): Hit | undefined {
    // Never award a missed pot behind the camera. The surviving shelf is
    // still fair game if the player only started tapping as it drew level.
    let next = pile.taken
    while (next < pile.pieces.length && pile.pieces[next].s < at - .5) next++
    const end = Math.min(pile.pieces.length, next + amount)
    if (next === end) return
    const origin = pile.pieces[next].s
    const wave: Wave = { load: pile, next, end, origin, front: origin, speed: heavy ? 36 : 25, heavy }
    this.waves.push(wave)
    pile.taken = end
    return { count: end - next, target: pile.pieces[next], wave }
  }

  private coast(run: Run, load: Load) {
    if (!load.runway || this.waves.some(w => w.load === load)) return
    const d = Math.min(load.runway, run.at + 3 - load.s)
    if (d <= 0) return
    load.runway -= d
    for (const rack of [load, load.sling, load.bank?.bonus ? load.bank : undefined]) {
      if (!rack) continue
      rack.s += d
      for (let i = rack.taken; i < rack.pieces.length; i++) rack.pieces[i].s += d
      for (const deck of rack.decks) if (!deck.last.broken) deck.s += d
    }
  }

  private swing(run: Run, hit: Hit | undefined, heavy: boolean, landing = false, lift = false) {
    this.swung = run.time
    this.side = hit?.target.side ?? -this.side
    run.events.push({ cue: 'sweep', sweep: {
      side: this.side, count: hit?.count ?? 0, heavy: heavy && !!hit, landing, target: hit?.target, shot: hit?.wave.shot, lift,
    } })
  }

  private finish(run: Run, name?: Shot) {
    const { load: pile, phase, count } = this.rally!
    this.rally = undefined
    const far = name === 'Carrom Cut' ? pile.bank : name === 'Gully Six' ? pile.sling : undefined
    // A bank into another marked cart opens its hub instead of consuming
    // the entire rack. Only the impact can start that second string.
    const relay = far?.sling && !far.taken
    let hit = far && this.send(far, run.at, relay ? (run.titan ? 5 : 1) : far.pieces.length, true)
    if (hit && relay) hit.wave.relay = true
    if (!hit) {
      if (far) name = phase === 'high' ? 'Drop Shot' : 'Straight Drive'
      hit = this.send(pile, run.at, pile.pieces.length, true)
    }
    if (!hit) return false
    if (name) {
      const { wave, target } = hit
      wave.shot = this.lastShot = name
      this.shotAt = run.time
      // A live relay already owns the next input, even before its impact.
      if (!wave.relay && !run.y && !run.diving) {
        this.followUp = { load: pile, name: followUps[name], until: run.time + 1.1, count: count + hit.count }
      }
      if (name === 'Drop Shot') wave.speed = 86
      if (name !== 'Straight Drive') {
        const duration = Math.min(.48, (target.s - run.at - 1) / (run.speed + 21))
        if (duration > 0) wave.flight = {
          start: run.time, duration, s: run.at + 3, side: pile.side, height: phase === 'high' ? 3.3 : .9,
        }
      }
    }
    this.swing(run, hit, true)
    return true
  }

  private unleash(run: Run, pile: Load, name: Finisher) {
    const previous = this.followUp?.count ?? (this.rally?.load === pile ? this.rally.count : 0)
    this.followUp = this.rally = undefined
    this.primedUntil = -1
    // Reserve all remaining targets together. A fourth tap can overlap
    // the third hit, but each piece can only belong to one wave.
    let count = 0
    let target: Piece | undefined
    const targets = [pile, pile.sling, pile.bank]
    for (const [index, rack] of targets.entries()) {
      if (!rack) continue
      const hit = this.send(rack, run.at, rack.pieces.length, true)
      if (!hit) continue
      count += hit.count
      target ??= hit.target
      const { wave } = hit
      wave.finisher = name
      if (rack === pile.sling) wave.shot = 'Gully Six'
      const delay = delays[name][index]
      wave.delayUntil = run.time + Math.min(delay, Math.max(0, wave.origin - run.at - 2) / (run.speed + 5))
      wave.speed = name === 'Shockwave' ? 85 : 53
    }
    if (!count) return false
    for (const wave of this.waves) {
      if (wave.heavy && targets.includes(wave.load) && !wave.finisher) {
        if (wave.load === pile) wave.speed = Math.max(63, wave.speed)
        if (name === 'Boomerang') wave.flight = undefined
        wave.finisher = name
      }
    }
    this.side = pile.side
    this.swung = run.time
    const slow = this.slowMotion && !run.udaan?.carrying && run.time - this.slowAt >= 6 && !run.nearWell
    this.special = { name, start: run.time, side: pile.side, count: count + previous, slow }
    if (slow) this.slowAt = run.time
    run.events.push({ cue: 'sweep', sweep: { side: pile.side, count, heavy: true, landing: false, target, finisher: name } })
    return true
  }

  private follow(run: Run, heavy: boolean) {
    const rally = this.rally!
    if (rally.phase === 'low') return this.finish(run, heavy ? 'Carrom Cut' : 'Straight Drive')
    if (rally.phase === 'high') return this.finish(run, heavy ? 'Drop Shot' : 'Gully Six')
    const hit = this.send(rally.load, run.at, run.titan ? 10 : 5, false)
    if (!hit) { this.rally = undefined; return false }
    rally.count += hit.count
    rally.phase = heavy ? 'high' : 'low'
    rally.since = run.time
    rally.until = run.time + 1.2
    this.swing(run, hit, false, false, heavy)
    return true
  }

  private strike(run: Run, landing: boolean, wide: boolean, buffered = false) {
    const pile = this.target(run, landing ? 38 : 32)
    const opener = !landing && pile?.sling && !pile.taken && pile.s >= run.at - 1
    const heavy = (!opener && this.beat === 2) || wide
    const light = this.beat === 1 ? (run.titan ? 10 : 5) : (run.titan ? 5 : 1)
    const hit = pile && this.send(pile, run.at, heavy ? pile.pieces.length : landing ? 6 : light, heavy)
    if (pile && hit) {
      this.followUp = undefined
      if (wide || (heavy && run.titan)) {
        const other = this.loads.find(p => p !== pile && p.side !== pile.side && p.taken < p.pieces.length &&
          p.s >= pile.s && p.s - run.at <= 39)
        if (other) hit.count += this.send(other, run.at, other.pieces.length, true)?.count ?? 0
      }
      if (opener) this.open(pile, run.time, hit.count)
      else this.beat = (this.beat + 1) % 3
      this.primedUntil = -1
    } else if (!buffered) {
      const rolling = this.waves.find(w => w.heavy)
      if (rolling) rolling.speed = Math.max(63, rolling.speed)
      else if (!landing && this.target(run, 39)) this.primedUntil = run.time + .3
    } else return
    this.swing(run, hit, heavy, landing)
  }

  private open(load: Load, time: number, count: number) {
    this.rally = { load, phase: 'hub', since: time, until: time + 1.2, count }
  }

  // Rush does the smashing for him: carts go up in one hit, shelves as he
  // draws level. Speed and wreckage come from the same thumb.
  private plough(run: Run) {
    if (this.rally || run.time < this.ploughAt || this.waves.some(w => w.relay)) return
    const cart = this.shortcutCart(run)
    if (cart?.shortcut) {
      if (cart.s - run.at < (15 + run.size) * run.gear) this.unleash(run, cart, cart.shortcut)
      return
    }
    if (this.followUp) {
      if (run.time - this.shotAt > .2) this.unleash(run, this.followUp.load, this.followUp.name)
      return
    }
    if (!this.target(run, 11 + 2 * run.size)) return
    this.ploughAt = run.time + .24
    this.strike(run, false, false, true)
  }

  private play(run: Run) {
    if (this.followUp && (run.time > this.followUp.until || run.y || run.diving)) this.followUp = undefined
    if (this.special && run.time - this.special.start > 1) this.special = undefined
    if (this.rally) this.coast(run, this.rally.load)
    if (this.rally && run.time > this.rally.until + 1e-9) {
      if (this.rally.phase === 'hub') {
        if (!this.beat) this.beat = 1
        this.rally = undefined
      } else this.finish(run)
    }
    if (this.rally && run.events.some(e => e.cue === 'jump')) {
      this.rally.phase = 'high'
      this.rally.since = run.time
      this.rally.until = run.time + 1.2
    }
    if (run.events.some(e => e.cue === 'stomp')) {
      if (this.rally) this.finish(run, 'Drop Shot')
      else if (this.landing === 'both') this.strike(run, true, true)
    } else if (this.rally && run.events.some(e => e.tail === 'windup')) this.finish(run, 'Gully Six')
    else if (run.y || run.diving) this.primedUntil = -1
    else if (this.landing) this.strike(run, true, this.landing === 'both')
    else if (this.taps.length) {
      for (const press of this.taps) {
        const heavy = press !== 'light'
        if (this.waves.some(w => w.relay)) this.buffered ??= heavy
        else if (press === 'hold' && this.rally?.phase === 'hub') this.unleash(run, this.rally.load, this.rally.load.shortcut!)
        else if (this.rally) {
          if (!this.follow(run, heavy)) this.strike(run, false, false)
        } else if (this.followUp) {
          if (!this.unleash(run, this.followUp.load, this.followUp.name)) this.strike(run, false, false)
        } else {
          const cart = heavy ? this.shortcutCart(run) : undefined
          if (cart?.shortcut) this.unleash(run, cart, cart.shortcut)
          else if (press !== 'hold') this.strike(run, false, false)
        }
      }
    } else if (run.time <= this.primedUntil) this.strike(run, false, false, true)
    else if (run.sprinting) this.plough(run)
  }

  update(run: Run, dt: number) {
    if (!this.rally && !this.followUp && !this.special && !this.taps.length && !this.landing &&
      run.time > this.primedUntil && !this.waves.length && !this.promised && !run.sprinting) return
    if (this.promised && !run.y) {
      this.promised = false
      if (!run.diving) this.landing ??= 'single'
    }
    const safe = this.safe(run) && !run.events.some(e => e.cue === 'blocked' || e.cue === 'graze' || e.cue === 'shatter')
    if (safe) this.play(run)
    else {
      this.interrupt()
      for (const wave of this.waves) wave.relay = false
    }
    this.taps.length = 0
    if (!run.y) this.volleyed = false
    this.landing = undefined
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i]
      if (wave.delayUntil !== undefined) {
        if (run.time < wave.delayUntil) continue
        wave.delayUntil = undefined
      }
      if (wave.flight) {
        if (run.time - wave.flight.start < wave.flight.duration) continue
        wave.flight = undefined
      }
      const pieces = wave.load.pieces
      if (wave.shot === 'Gully Six' && wave.front === wave.origin) {
        run.events.push({ cue: 'snap', side: wave.load.side, at: wave.origin })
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
        const last = wave.heavy && !wave.relay && wave.next === wave.end - 1
        if (p.s + (last ? 3.6 : 0) > wave.front) break
        p.broken = true
        p.brokeAt = run.time
        wave.next++
        this.broken++
        run.events.push({ cue: 'burst', piece: p })
        if (wave.relay) {
          wave.relay = false
          if (safe && !run.y) {
            this.open(wave.load, run.time, wave.end - wave.next + 1)
            if (this.buffered !== undefined) this.tap(this.buffered)
          }
          this.buffered = undefined
        }
      }
      if (wave.next === wave.end) this.waves.splice(i, 1)
    }
  }
}
