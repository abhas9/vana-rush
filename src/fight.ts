import type { Reach } from './cargo.ts'
import { clamp, type Run, type Thing } from './run.ts'
import type { Piece } from './smash.ts'

// Every gesture is a blow, and each one still does its old job on the road:
// up jumps, down ducks or Stomps, a hold is Rush.
export type Blow = 'bite' | 'left' | 'right' | 'up' | 'down' | 'ram'
export const combos = [
  { name: 'Jaw Breaker', string: ['bite', 'bite', 'up'], does: 'Throws a cart or a car into the air. Keep hitting it.' },
  { name: 'Double Whip', string: ['bite', 'left', 'right'], does: 'Clears both sides of the road.' },
  { name: 'Battering Ram', string: ['bite', 'bite', 'ram'], does: 'Carries the wreck into whatever is next.' },
  { name: 'Chakri', string: ['left', 'right', 'left'], does: 'A full spin. Everything around him goes.' },
  { name: 'Meteor', string: ['up', 'bite', 'down'], does: 'Comes down with a shockwave.' },
] as const satisfies readonly { name: string; string: readonly Blow[]; does: string }[]
export type Combo = typeof combos[number]['name']

// How long his body takes over each one.
export const beats: Record<Blow | Combo, number> = {
  bite: .25, left: .36, right: .36, up: .44, down: .38, ram: .5,
  'Jaw Breaker': .56, 'Double Whip': .58, 'Battering Ram': 1.15, Chakri: .6, Meteor: .5,
}
// How long a string stays open for the next input.
const patience = .95
const mirror: Partial<Record<Blow, Blow>> = { left: 'right', right: 'left' }
const gravityLine = .35

interface Entry { blow: Blow; time: number; used: boolean; landed: boolean }

// Something he has knocked into the air. It travels with him, so a string can
// be as long as he can keep it up, however fast the road is going by.
export interface Prop {
  kind: 'pot' | 'cart' | 'car'
  // A real wreck or parked car off the road, or a cart of goods from beside it.
  item?: Thing
  pieces: Piece[]
  total: number
  hits: number
  // The last blow: when it landed, where the thing was, and where it is going.
  since: number
  air: number
  from: { ds: number; x: number; y: number }
  rise: number
  side: number
  turn: number
  carried?: boolean
  // Kicked up because there was nothing better. It flies, but it isn't worth anything.
  spare?: boolean
  // On its way down into something else.
  thrown?: { to: number; x: number }
}

function crate(run: Run): Piece[] {
  const size = clamp(.3 + .13 * run.size, .34, .7)
  return [0, 1, 2].map(index => ({ kind: 'wood', side: 1, s: run.at + 1.6 + 1.9 * run.size, x: run.x, lift: 0, thickness: 1, index, broken: false, cargo: { scale: size, held: true } }))
}

export class Fight {
  // What he has thrown in this string, oldest first.
  readonly string: Entry[] = []
  hits = 0
  best = 0
  until = -1
  act?: { blow: Blow; at: number; side: number; move?: Combo }
  move?: { name: Combo; at: number; side: number; hits: number }
  prop?: Prop
  slowMotion = true
  // Bites in a row. Three of them are a whole string on their own.
  private bites = 0
  // When the third one brings down whatever is left, unless that thumb turns into something else first.
  private rest = 0
  // The count drops a moment after the last blow that found something.
  private hot = -1
  private slowAt = -10
  private slowFor = 0
  private charge = -1
  private slam?: 'down' | Combo
  private readonly queue: { blow: Blow; upgrade: boolean }[] = []

  get charging() { return this.charge > 0 }
  get live() { return this.string.length > 0 }
  counting(time: number) { return this.hits > 0 && (time < this.hot || !!this.prop) }

  // `upgrade`: the thumb that just bit has turned into a swipe or a hold.
  press(blow: Blow, upgrade = false) { this.queue.push({ blow, upgrade }) }

  // A hold on its own is only Rush. At the end of a string it is a headbutt.
  winding(upgrade: boolean) {
    return (!!this.prop && !this.prop.carried && !this.prop.thrown) || this.string.filter(e => !e.used).length + this.queue.length > (upgrade ? 2 : 1)
  }

  // Scale wall time, not the size of a simulation step.
  focus(time: number) {
    const t = time - this.slowAt
    if (!this.slowMotion || t < 0 || t >= this.slowFor) return 0
    const u = Math.min(1, t / .03, (this.slowFor - t) / .1)
    return u * u * (3 - 2 * u)
  }

  private linger(time: number, seconds: number) {
    if (time - this.slowAt < 1.6) return
    this.slowAt = time
    this.slowFor = seconds
  }

  interrupt() {
    this.queue.length = this.string.length = this.hits = this.bites = 0
    this.until = this.charge = this.hot = -1
    this.rest = 0
    this.slam = undefined
    if (this.prop?.item) this.prop.item.tossed = 'gone'
    this.prop = undefined
  }

  // How far into a string he is, for the one prompt that teaches it.
  progress(string: readonly Blow[], time: number) {
    if (time > this.until && !this.prop) return 0
    for (let n = Math.min(string.length - 1, this.string.length); n; n--) {
      const tail = this.string.slice(-n)
      if (tail.some(e => e.used)) continue
      if ([false, true].some(flip => tail.every((e, i) => e.blow === (flip ? mirror[string[i]] ?? string[i] : string[i])))) return n
    }
    return 0
  }

  private match(): Combo | undefined {
    for (const { name, string } of combos) {
      const tail = this.string.slice(-string.length)
      // A launcher can open the next move as well as close the last.
      if (tail.length < string.length || tail.some((e, i) => e.used && (i || e.blow !== 'up'))) continue
      for (const flip of [false, true]) {
        if (string.every((blow: Blow, i) => tail[i].blow === (flip ? mirror[blow] ?? blow : blow))) return name
      }
    }
  }

  private strike(run: Run, blow: Blow, upgrade: boolean) {
    // There is one thing he won't swing at.
    if (run.finale?.state === 'hush') return run.flock!.fidget()
    if (run.time > this.until && !this.prop) this.string.length = this.hits = this.bites = 0
    if (!this.counting(run.time)) this.hits = 0
    const last = this.string.at(-1)
    const swap = upgrade && !!last && last.blow === 'bite' && !last.used && run.time - last.time < .5
    if (swap) {
      last.blow = blow
      last.time = run.time
    } else this.string.push({ blow, time: run.time, used: false, landed: false })
    if (this.string.length > 16) this.string.shift()
    if (blow !== 'bite') this.bites = 0
    else if (this.bites++ === 3) {
      this.bites = 1
      // The count only keeps climbing if he mixes it up.
      if (!this.prop && !run.arrived) this.hits = 0
    }
    const entry = this.string.at(-1)!, again = swap && entry.landed
    if (swap) this.rest = 0
    else if (this.rest) this.finish(run)
    const side = blow === 'left' ? -1 : blow === 'right' ? 1 : -(this.act?.side ?? -1)
    const move = this.match()
    this.act = { blow, at: run.time, side, move }
    let landed: boolean
    if (run.arrived) landed = run.finale!.blow(run, blow, side, swap, move)
    else if (move) landed = this.perform(run, move, side, again)
    else landed = this.basic(run, blow, side, again)
    if (landed) this.hot = run.time + patience
    if (landed && !again) this.hits++
    entry.landed ||= landed
    this.best = Math.max(this.best, this.hits)
    this.until = run.time + patience
    if (!move) return
    for (const e of this.string) e.used = true
    // A move is named for what it did, so it has to do something. A Meteor hasn't landed yet.
    if (landed && this.slam !== move) this.name(run, move, side)
  }

  private name(run: Run, name: Combo, side: number) {
    this.move = { name, at: run.time, side, hits: this.hits }
    const variety = new Set(this.string.map(e => e.blow)).size, paid = !this.prop?.spare
    if (paid) run.energy = Math.min(1, run.energy + .1)
    run.events.push({ cue: 'combo', combo: name, side, at: paid ? this.hits * variety : 0 })
    if (!run.arrived) this.linger(run.time, name === 'Battering Ram' ? .16 : .26)
  }

  private swing(run: Run, blow: Blow, side: number, hit: { count: number; target?: Piece }, strong = false) {
    run.events.push({ cue: 'sweep', sweep: { side, count: hit.count, heavy: hit.count > 7 || strong, landing: false, target: hit.target, blow, strong } })
    return hit.count > 0
  }

  // The carts beside the road, and on the endless road whatever stands on it as well.
  private blow(run: Run, swing: Reach) {
    const hit = run.cargo!.blow(run, swing), { count, side } = run.batter(swing), birds = run.flock?.swat(run, swing) ?? 0
    return { count: hit.count + count + birds, target: hit.target, side: hit.target?.side ?? side }
  }

  private finish(run: Run) {
    this.rest = 0
    if (run.y || run.launched || this.prop) return
    this.swing(run, 'bite', this.act?.side ?? 1, this.blow(run, { reach: 38, amount: 99, speed: 44, every: run.titan, high: 'too', wait: .05 }))
  }

  private basic(run: Run, blow: Blow, side: number, again: boolean): boolean {
    const cargo = run.cargo!, { prop } = this
    const struck = run.things.some(o => o.struck && !o.used && o.s > run.at)
    if (blow === 'ram') {
      if (prop?.carried || prop?.thrown) return false
      this.charge = run.time + .7
      if (prop) this.carry(prop, run)
      this.swing(run, blow, side, { count: 0 }, true)
      return !!prop || struck
    }
    if (prop && !prop.thrown && blow !== 'down') {
      this.juggle(run, prop, blow, side, again)
      return true
    }
    if (blow === 'down' && run.y) {
      this.slam = 'down'
      return !!prop
    }
    if (run.launched) return false
    if (blow === 'up') {
      if (this.toss(run, side, false)) return true
      return this.swing(run, blow, side, run.y ? { count: 0 } : this.blow(run, { reach: 26, amount: 30, speed: 40, high: 'only' })) || struck
    }
    if (run.y) return false
    if (blow === 'down') {
      if (prop) this.hurl(run, prop)
      return this.swing(run, blow, side, this.blow(run, { reach: 26, amount: 9, speed: 62, every: true })) || !!prop || struck
    }
    // One, two, and the third takes everything that is left. Tapping alone gets you that far.
    // The press that starts a swipe or a hold bites too, so it mustn't eat what they were meant for.
    if (blow === 'bite' && this.bites === 3) this.rest = run.time + .26
    const hit = blow === 'bite' ? this.blow(run, { reach: 38, amount: run.titan ? 8 : 5, speed: 30 })
      : this.blow(run, { reach: 36, amount: 14, speed: 42, side })
    return this.swing(run, blow, hit.side ?? side, hit) || struck
  }

  private perform(run: Run, move: Combo, side: number, again: boolean): boolean {
    const cargo = run.cargo!, { prop } = this, blow = this.act!.blow
    if (move === 'Meteor' && run.y) {
      this.slam = move
      return true
    }
    if (move === 'Jaw Breaker') {
      if (prop) this.juggle(run, prop, 'up', side, again)
      const up = prop ? true : this.toss(run, side, true)
      const hit = run.launched ? { count: 0 } : this.blow(run, { reach: 30, amount: 40, speed: 46, high: up ? undefined : 'only' })
      return this.swing(run, blow, side, hit, true) || up
    }
    if (move === 'Battering Ram') {
      this.charge = run.time + beats[move]
      if (!prop && !run.y && !run.launched) this.toss(run, side, true)
      if (this.prop && !this.prop.carried && !this.prop.thrown) this.carry(this.prop, run)
      this.swing(run, blow, side, { count: 0 }, true)
      return !!this.prop
    }
    if (prop && !prop.thrown) this.juggle(run, prop, blow, side, again)
    if (run.y || run.launched) return this.swing(run, blow, side, { count: 0 }, true) || !!prop
    const hit = move === 'Double Whip'
      ? [-1, 1].map(way => this.blow(run, { reach: 42, amount: 99, speed: 58, side: way, wait: way === side ? .12 : 0 }))
        .reduce((a, b) => ({ ...a, count: a.count + b.count, target: a.target ?? b.target }))
      : this.blow(run, { reach: move === 'Chakri' ? 34 : 48, amount: 99, speed: 66, every: true, high: 'too', wait: .05 })
    return this.swing(run, blow, side, hit, true) || !!prop
  }

  // Get something off the ground: a car if there is one in front of him,
  // otherwise the next cart beside the road.
  private toss(run: Run, side: number, strong: boolean, reach = strong ? 22 + run.speed * .8 : 8 + run.speed * .55) {
    if (this.prop) return true
    const near = 3 + run.size + run.speed * .42
    const item = run.things.find(o => !o.used && o.s > run.at && o.s - run.at < near && Math.abs(o.x - run.x) < o.half + 1.4 + .6 * run.size &&
      ((o.vehicle && run.size >= .8) || (o.gold && o.kind === 'rock')))
    const base = { hits: 0, since: run.time, air: strong ? 1.3 : 1.1, rise: (strong ? 1.5 : 1) * (.9 + .42 * run.size), side, turn: run.time }
    if (item) {
      run.fling(item)
      item.tossed = 'up'
      this.prop = { ...base, kind: 'car', item, pieces: [], total: 0, from: { ds: item.s - run.at, x: item.x - run.x, y: .2 - run.y } }
    } else {
      const small = run.size < .8
      // A launcher always launches. With no cart in reach he kicks up a crate.
      const goods = run.cargo!.scoop(run, reach, small ? 1 : 15), pieces = goods ?? (strong && !run.launched && !run.arrived ? crate(run) : undefined)
      if (!pieces) return false
      const [first] = pieces
      this.prop = { ...base, kind: small || !goods ? 'pot' : 'cart', spare: !goods, pieces, total: pieces.length,
        from: { ds: first.s - run.at, x: first.x - run.x, y: .3 - run.y } }
    }
    run.events.push({ cue: 'toss', side, item, at: run.size })
    this.linger(run.time, .2)
    return true
  }

  // Measured from his feet, so it goes up and down with his jumps.
  place(run: Run, prop = this.prop!) {
    const t = run.time - prop.since, { size } = run
    // Off his shoulder and up by his head, where he can see it and so can you.
    const ahead = 1.3 + 2 * size, beside = .9 + .84 * size
    if (prop.carried) {
      const k = clamp(t / .12, 0, 1)
      return { ds: prop.from.ds + (1.2 + 2.3 * size - prop.from.ds) * k, x: prop.from.x + (prop.side * .62 * size - prop.from.x) * k, y: prop.from.y + (.4 + 1.3 * size - prop.from.y) * k }
    }
    const u = clamp(t / prop.air, 0, 1), { from } = prop
    if (prop.thrown) {
      const at = run.distance + from.ds + (prop.thrown.to - run.distance - from.ds) * u
      return { ds: at - run.distance, x: from.x + (prop.thrown.x - run.x - from.x) * u, y: Math.max(0, from.y * (1 - u * u)) - run.y * u }
    }
    // Up by `rise`, then all the way down to the road.
    const drop = Math.max(.1, from.y - gravityLine)
    const rise = Math.max(prop.rise, 1.1 + 1.75 * size - from.y)
    const a = 2 * rise + 2 * Math.sqrt(rise * (rise + drop))
    // The further off it was, the longer it takes to reach him.
    const k = clamp(t / (.26 + .007 * Math.max(0, from.ds - 18)), 0, 1), ease = k * k * (3 - 2 * k)
    return { ds: from.ds + (ahead - from.ds) * ease, x: from.x + (prop.side * beside - from.x) * ease, y: from.y + a * u - (a + drop) * u * u }
  }

  private shed(run: Run, prop: Prop, count: number) {
    const at = this.place(run, prop)
    for (let i = 0; i < count && prop.pieces.length; i++) {
      const p = prop.pieces.shift()!
      p.s = run.at + at.ds + (i % 3 - 1) * .5
      p.x = clamp(run.x + at.x + (i % 2 ? .4 : -.4), -5.8, 5.8)
      p.lift = Math.max(0, at.y + run.y + .3 * (i % 3))
      run.cargo!.shatter(run, p)
    }
  }

  // `again`: the bite that began this swipe has already counted. This only sends it somewhere else.
  private juggle(run: Run, prop: Prop, blow: Blow, side: number, again: boolean) {
    const from = this.place(run, prop)
    if (!again) prop.hits++
    prop.carried = false
    const spin = run.time - prop.since
    Object.assign(prop, { from: { ...from, y: Math.max(.5, from.y) }, since: run.time, air: blow === 'up' ? 1.3 : 1.08,
      rise: (blow === 'up' ? 1.35 : .7) * (.9 + .42 * run.size), side, turn: prop.turn + spin * .4 })
    if (blow !== 'bite') this.swing(run, blow, side, { count: 0 })
    if (again) return
    run.events.push({ cue: 'juggle', side, at: from.y + run.y, item: prop.item, blow })
    if (prop.kind !== 'pot') this.shed(run, prop, Math.max(1, Math.ceil(prop.total * (blow === 'bite' ? .12 : .2))))
    // It only takes so much. The last one sends it on its way.
    if (prop.hits >= (prop.kind === 'pot' ? 4 : prop.kind === 'cart' ? 8 : 10)) this.hurl(run, prop)
  }

  private carry(prop: Prop, run: Run) {
    prop.from = this.place(run, prop)
    prop.since = run.time
    prop.carried = true
    prop.thrown = undefined
  }

  // Into the next thing along, or the road if there isn't one.
  private hurl(run: Run, prop: Prop) {
    const from = this.place(run, prop), next = run.cargo!.next(run, 12 + run.speed * .8)
    prop.from = from
    prop.since = run.time
    prop.carried = false
    const ds = next ? Math.max(5, next.s + 1.5 - run.at) : 5 + run.speed * .35
    prop.air = clamp(ds / (run.speed + 30), .16, .5)
    prop.thrown = { to: run.distance + ds, x: next ? next.side * 4.3 : run.x }
  }

  private land(run: Run, prop: Prop) {
    const at = this.place(run, prop), s = run.at + at.ds, hard = !!prop.thrown || !!prop.carried
    this.prop = undefined
    if (prop.item) prop.item.tossed = 'gone'
    const x = run.x + at.x
    this.shed(run, prop, prop.pieces.length)
    run.events.push({ cue: 'slam', side: x, at: s, item: prop.item, lift: at.y + run.y, heavy: hard })
    if (hard && !run.y) this.swing(run, 'down', Math.sign(x) || 1, this.blow(run, { reach: Math.max(20, at.ds + 9), amount: 60, speed: 74, every: true, high: 'too' }), true)
  }

  private fly(run: Run) {
    const { prop } = this
    if (!prop) return
    const t = run.time - prop.since
    if (prop.carried) {
      const next = run.cargo!.next(run, 7 + run.size)
      if (run.time > this.charge || (t > .28 && next)) {
        if (next) this.land(run, prop)
        else this.hurl(run, prop)
      }
    } else if (t >= prop.air) this.land(run, prop)
  }

  update(run: Run) {
    if (run.events.some(e => e.cue === 'blocked' || e.cue === 'graze')) {
      this.interrupt()
      return
    }
    for (const { blow, upgrade } of this.queue) this.strike(run, blow, upgrade)
    this.queue.length = 0
    if (this.rest && run.time >= this.rest) this.finish(run)
    if (this.slam && !run.y && !run.diving) {
      // Both feet and everything he was carrying.
      const { slam } = this, side = this.act?.side ?? 1, named = slam !== 'down'
      this.slam = undefined
      const { prop } = this
      if (prop && !prop.thrown) this.hurl(run, prop)
      const hit = this.blow(run, { reach: named ? 48 : 30, amount: named ? 99 : 14, speed: 80, every: true, high: named ? 'too' : undefined })
      this.act = { blow: 'down', at: run.time, side, move: named ? slam : undefined }
      // A log jam or a pool is as good as a cart.
      const landed = this.swing(run, 'down', side, hit, named) || !!prop || run.events.some(e => e.cue === 'shatter' || e.cue === 'axle')
      if (landed) this.hot = run.time + patience
      if (landed && !named) this.hits++
      if (landed && named) this.name(run, slam, side)
      this.best = Math.max(this.best, this.hits)
      this.until = run.time + patience
    }
    this.fly(run)
    if (this.charge > 0 && run.time > this.charge) this.charge = -1
    if (this.live && run.time > this.until && !this.prop) this.string.length = 0
  }
}
