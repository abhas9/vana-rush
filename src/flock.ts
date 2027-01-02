import { vehicleAt } from './bill.ts'
import type { Blow, Combo } from './fight.ts'
import { lapsPerLevel, levels, levelsPerChapter } from './levels.ts'
import { bossNames, everyone, mobs, type BossKind, type Breed, type Entrance, type Habit, type Manner, type Mob, type Prop } from './murge.ts'
import { clamp, length, step, type Event, type Run, type Thing } from './run.ts'
import { SmashLane } from './smash.ts'

// The chickens. Everything here is simulated on the same clock as the run, and
// every level has its own fixed seed, so a level always plays the same way.
// Distances are metres along the whole road, so nothing notices the lap seams.

export interface Bird {
  d: number
  x: number
  // Above the ground.
  y: number
  vd: number
  vx: number
  vy: number
  // 0 looks down the road, positive turns right.
  yaw: number
  tumble: number
  size: number
  breed: Breed
  prop?: Prop
  way: Manner | Habit
  state: 'wait' | 'watch' | 'come' | 'run' | 'cling' | 'air' | 'down' | 'flee' | 'stand' | 'carry'
  enter?: Entrance | 'hop'
  at: number
  wait: number
  // Its own number from 0 to 1, for everything that should differ between two chickens.
  seat: number
  hp: number
  group: number
  // How many of the crowd it stands for. An auto or a parcel has several inside.
  worth: number
  lives: number
  knocks: number
  cool: number
  on?: Thing
  lead?: Bird
  // For drawing: where its feet, wings and head are.
  phase: number
  pace: number
  wings: number
  peck: number
}

export interface Egg {
  kind: 'lob' | 'roll' | 'ball' | 'hatch'
  d: number
  x: number
  y: number
  vd: number
  vx: number
  vy: number
  size: number
  at: number
  back?: boolean
  from?: Bird
}

export interface Boss {
  kind: BossKind
  name: string
  d: number
  x: number
  y: number
  size: number
  hp: number
  max: number
  state: 'enter' | 'idle' | 'wind' | 'strike' | 'stun' | 'down'
  at: number
  hitAt: number
}

type Target = { reach: number; most: number; around?: boolean; shake?: boolean; shed?: number; lift?: number; force: number }

const beat = .4615
// How long he has to get off the ground once a boss winds up.
const warning = 1.05
const gravity = 21
const gentle = { rate: .74, crowd: .78 }
// What most people have smashed by the time they reach each landmark.
const usual = (level: number) => 9e5 + 4.2e4 * level

export class Flock {
  readonly birds: Bird[] = []
  readonly eggs: Egg[] = []
  // Where one just hit the road, and where a spark just jumped. For drawing only.
  readonly marks: { d: number; x: number; at: number; kind: 'yolk' | 'dust' }[] = []
  readonly sparks: { a: Bird; b: Bird; at: number }[] = []
  readonly mob: Mob
  boss?: Boss
  mode: 'road' | 'mob' | 'clear' | 'carried' | 'hush' = 'road'
  // How many a device can draw at once. The rest wait their turn, so the count is the same for everyone.
  cap = 150
  total = 0
  left = 0
  rattled = 0
  // What he has left. They take it, and smashing gives a little back.
  grit = 1
  tries = 0
  wowAt = -9
  // The last crowd: how long the thumb has been still.
  still = 0
  hopAt = -9
  since = 0
  // Where she is, behind all of them.
  private eggedAt = -9
  private bites = 0
  den?: { d: number; x: number }
  // Where a boss is about to land, and how wide. Anywhere else is fine.
  mark?: { d: number; x: number; r: number; at: number }
  // Nobody does anything until this. They are still looking at him.
  calm = 0
  private pending = 0
  private waves = 0
  private wave = 0
  private waveAt = -9
  private met = false
  private from?: { x: number; d: number }
  private laid = -1
  private groups = 0
  private rank = 7
  private start = 2.8
  private seed: number
  private readonly tail: number[] = []
  private side = 1

  readonly level: number
  constructor(level: number) {
    this.level = level
    this.mob = mobs[level]
    this.seed = 7001 + level * 977
  }

  private random() {
    this.seed = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed) + 0x6D2B79F5 | 0
    const t = this.seed ^ (this.seed + Math.imul(this.seed ^ (this.seed >>> 7), 61 | this.seed))
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  get clinging() { return this.birds.reduce((n, b) => n + Number(b.state === 'cling'), 0) }
  // How many it takes to cover him.
  get room() { return Math.round(5 + 3.4 * this.start) }
  get load() { return Math.min(1, this.clinging / this.room) }
  get jumpNow() { return this.boss?.state === 'wind' }
  get onBeat() { return (kind: Manner | Habit) => kind === 'beat' }

  private bird(d: number, x: number, way: Bird['way'], over: Partial<Bird> = {}): Bird {
    const { breed = 'desi' } = this.mob, r = () => this.random()
    const b: Bird = {
      d, x, y: 0, vd: 0, vx: 0, vy: 0, yaw: 0, tumble: 0, size: (.96 + r() * .34) * (r() < .07 ? 1.4 : 1), breed, way,
      state: 'run', at: 0, wait: 0, seat: r(), hp: 1, group: 0, worth: 1, lives: 0, knocks: 0, cool: 0,
      phase: r() * 9, pace: 0, wings: 0, peck: 0, ...over,
    }
    this.birds.push(b)
    return b
  }

  // --- On the road -------------------------------------------------------

  // Packs stand in the quiet stretches, a few to a lap, well clear of anything he has to dodge.
  lay(run: Run) {
    for (const [lap, things] of [[run.lap, run.things], [run.lap + 1, run.next]] as const) {
      if (lap <= this.laid || Math.floor(lap / lapsPerLevel) !== this.level || !things.length) continue
      this.laid = lap
      const segment = levels[this.level].sections[lap % lapsPerLevel], start = lap * length
      const last = lap % lapsPerLevel === lapsPerLevel - 1
      const lane = new SmashLane(lap, segment, undefined).pieces
      const busy: number[][] = [[320, 400]]
      if (last) busy.push([278, 400])
      if (segment.ramp) busy.push([54, 124])
      if (segment.well !== null) { const s = [48, 166, 291][segment.well]; busy.push([s - 24, s + 20]) }
      if (things.some(o => o.kind === 'fork')) busy.push([130, 194])
      if (segment.profile === 2 || segment.profile === 3) busy.push([184, 272])
      for (const o of things) {
        if (o.kind === 'rock') busy.push([o.s - (o.train ? 40 : 15), o.s + 6])
        else if (o.kind === 'low' || o.kind === 'arch' || o.kind === 'gap') busy.push([o.s - 15, o.s + 7])
        else if (o.kind === 'blessing' || o.kind === 'tape') busy.push([o.s - 6, o.s + 4])
      }
      if (this.mob.habit === 'ride') {
        for (const o of things) if (o.vehicle) this.aboard(run, o, start)
      }
      let after = lap % lapsPerLevel ? 24 : 60
      const habit: Habit = this.mob.habit === 'ride' ? 'stand' : this.mob.habit
      for (let s = after; s < 318; s += 4) {
        const span = habit === 'line' ? 9 : 7
        if (s < after || busy.some(([a, b]) => s < b && s + span > a)) continue
        const pots = lane.length && s + span > lane[0].s - 14 && s < lane.at(-1)!.s + 2
        this.pack(start + s, habit, pots ? (this.random() < .5 ? -1 : 1) * 3.1 : 0)
        after = s + 44 + this.random() * 16
      }
    }
  }

  private pack(d: number, habit: Habit, beside: number) {
    const group = ++this.groups, { props, share = 0 } = this.mob
    const n = this.level === 0 ? 5 : habit === 'stack' ? 6 : habit === 'line' ? 9 : 5 + Math.floor(this.random() * 4)
    const way = this.random() < .5 ? -1 : 1
    for (let i = 0; i < n; i++) {
      const wide = beside ? 1.1 : 3.3, r = this.random()
      let x = beside + (r * 2 - 1) * wide, at = d + this.random() * 6, y = 0
      const prop = props && this.random() < share ? props[i % props.length] : undefined
      switch (habit) {
        case 'line': x = (beside || way * 2.6) + .16 * Math.sin(i * 2.1); at = d + i * .95; break
        case 'march': x = beside + ((i % 3) - 1) * (beside ? .9 : 1.5); at = d + Math.floor(i / 3) * 1.5; break
        case 'stack': { const row = i < 3 ? 0 : i < 5 ? 1 : 2; x = (beside || way * 1.6) + (i - [1, 3.5, 5][row]) * .78; at = d + 2; y = row * .86; break }
        case 'throw': x = way * (3.5 + .9 * r); break
        case 'copy': case 'pack': x = (i % 2 ? 1 : -1) * (2.2 + 1.6 * r); break
      }
      this.bird(at, clamp(x, -4.7, 4.7), habit, { group, prop, y, state: 'wait', vx: habit === 'cross' ? way * (.9 + r) : 0 })
    }
  }

  private aboard(run: Run, item: Thing, start: number) {
    // At the wheel, and wherever else there was room.
    const truck = vehicleAt(run, item.s) === 'truck', seats = truck ? [[0, 2.5, -.7], [-.7, 2.7, .6], [.7, 2.7, 1.1], [0, 2.7, 2]] : [[-.1, 1.62, .1], [.42, 1.62, -.35]]
    for (const [x, y, d] of seats) this.bird(start + item.s + d, item.x + x, 'ride', { on: item, y, state: 'wait' })
  }

  private habits(run: Run) {
    const S = run.size, { distance: at, x } = run
    this.tail.push(run.y)
    if (this.tail.length > 16) this.tail.shift()
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i], gap = b.d - at
      if (gap < -14 || (b.state === 'flee' && b.at > 2.6)) { this.birds.splice(i, 1); continue }
      b.at += step
      b.cool -= step
      if (b.state !== 'run' && b.state !== 'wait') { this.tumbling(run, b); continue }
      if (gap > 72) continue
      const face = Math.atan2(x - b.x, at - b.d)
      b.pace = b.wings = 0
      b.peck = .12 * Math.sin(run.time * 3 + b.seat * 9)
      let look = gap < 34 ? face : b.seat * 6.3
      switch (b.way) {
        case 'ride':
          if (b.on!.used) { this.fling(run, b, 9 + 2 * S); this.rattle(run, b) }
          look = b.seat < .7 ? 0 : face
          break
        case 'cross':
          if (gap < 48) { b.x += b.vx * step; b.pace = .75; look = Math.sign(b.vx) * 1.57; if (Math.abs(b.x) > 4.5) b.vx *= -1 }
          break
        case 'march': if (gap < 46) { b.d -= 1.9 * step; b.pace = .7; look = Math.PI } break
        case 'drop':
          if (b.state === 'wait') { b.y = 11 + 4 * b.seat; if (gap < 20 + .5 * run.speed) b.state = 'run' }
          else if (b.y > 0) this.fall(b, 15)
          break
        case 'parachute':
          b.y = Math.max(0, (gap - 15 - 5 * b.seat) * .27)
          if (b.y > 0) { b.x += Math.sin(run.time * 1.7 + b.seat * 9) * .5 * step; b.wings = .2 } else b.prop = undefined
          break
        case 'rise': b.y = gap > 17 + 6 * b.seat ? -1.3 : Math.min(0, b.y + 7 * step); break
        case 'surf': if (gap < 46 && gap > -4) { b.d += .5 * run.speed * step; b.x += Math.sin(run.time * 2 + b.seat * 8) * .8 * step; look = 0 } break
        case 'throw':
          if (gap < 30 - 9 * b.seat && b.state === 'wait') {
            b.state = 'run'
            this.egg({ kind: 'lob', d: b.d, x: b.x, y: 1, vd: -(4 + 5 * b.seat), vx: (x * .5 - b.x) / .8, vy: 6.2, size: 1, from: b })
          }
          break
        case 'copy': case 'pack':
          if (gap < 7 && b.wait < 4) {
            // Alongside, doing whatever he does, a moment later.
            b.wait += step
            b.d += (clamp(at + .6 + 3.6 * b.seat * (b.way === 'pack' ? 1.3 : 1) - b.d, -.1, .1) + run.speed * step) * (b.wait > 3.6 ? .6 : 1)
            b.y = this.tail[0] * .8
            b.pace = 1
            look = 0
            if (b.way === 'pack') b.x += Math.cos(run.time * 2.3 + b.seat * 7) * 1.1 * step
          }
          break
        case 'float': b.y = .7 + .6 * Math.sin(run.time * 1.3 + b.seat * 9); b.tumble = .5 * Math.sin(run.time + b.seat * 7); b.wings = .5; break
      }
      b.yaw += Math.atan2(Math.sin(look - b.yaw), Math.cos(look - b.yaw)) * .12
      b.phase += step * (3 + 13 * b.pace)
      this.touch(run, b, gap, S)
    }
    this.eggsFly(run)
  }

  private touch(run: Run, b: Bird, gap: number, S: number) {
    const tall = b.y + 1.1 * b.size
    if (b.y < -.4 || run.y > tall || b.y > run.y + 1.6 * S + .3 || b.way === 'ride' || b.cool > 0) return
    const dx = run.x - b.x
    if (S < .8) {
      // Bigger than he is. He bounces off, and it has a look at him.
      if (Math.abs(dx) > .34 + .3 * S || gap < -.1 || gap > .42 + 1.5 * S) return
      const side = Math.sign(dx) || (b.seat < .5 ? -1 : 1)
      b.cool = 1.1
      b.wings = 1
      run.nudge(side)
      run.events.push({ cue: 'bump', side })
      return
    }
    if (Math.abs(dx) > .4 + .46 * S || gap < -.3 || gap > .5 + 1.6 * S) return
    this.fling(run, b, 7 + 2.2 * S, -Math.sign(dx) * .6, 1.1)
    this.rattle(run, b)
  }

  private rattle(run: Run, b: Bird) {
    this.rattled++
    run.events.push({ cue: 'fowl', at: 1, side: Math.sign(b.x - run.x) || 1 })
  }

  // One of his blows on the open road. Carts first; this takes whoever else is standing about.
  swat(run: Run, { reach, amount, side }: { reach: number; amount: number; side?: number }) {
    if (this.mode !== 'road') return 0
    const S = run.size, far = Math.min(reach, 4 + 2.6 * S + .22 * run.speed), most = amount > 20 ? 9 : amount > 8 ? 5 : 2
    const near = this.birds.filter(b => (b.state === 'run' || b.state === 'wait') && b.way !== 'ride' && b.y > -.4 && b.y < 3.4 + S && b.d - run.distance > -1 && b.d - run.distance < far &&
      (!side || (b.x - run.x) * side > -.7) && Math.abs(b.x - run.x) < 2.2 + 1.3 * S).sort((a, b) => a.d - b.d).slice(0, most)
    for (const b of near) {
      this.fling(run, b, 8 + 2.4 * S, side ?? 0, 1.1)
      this.rattle(run, b)
    }
    return near.length
  }

  // --- At the landmark ---------------------------------------------------

  // The more he smashed on the way, the more of them come out to complain.
  // Only the road counts: whatever stood at the end of it comes down for everybody.
  begin(run: Run, smashed: number) {
    const fuss = clamp(.7 + .3 * smashed / usual(this.level), .7, 1.25)
    this.reset(run, Math.round(this.mob.count * fuss))
    this.rank = Math.max(2.2, run.growth!.rank)
    this.start = Math.max(.5, run.size)
  }

  // Again, a little easier. Only the crowd starts over.
  rematch(run: Run) {
    this.tries++
    this.reset(run, Math.max(12, Math.round(this.total * gentle.crowd)))
    run.growth!.rank = this.rank = Math.max(this.rank, 5)
    this.start = run.size = run.growth!.size
  }

  private reset(run: Run, total: number) {
    this.birds.length = 0
    this.eggs.length = this.sparks.length = 0
    this.mode = 'mob'
    this.total = this.left = total
    this.grit = 1
    this.since = run.time
    this.wave = 0
    this.waves = Math.max(2, Math.round(total / (34 + .3 * this.level)))
    this.waveAt = run.time - 9
    this.boss = undefined
    this.met = false
    this.still = 0
    this.hopAt = -9
    this.mark = this.den = undefined
    this.calm = run.time + (this.tries ? .9 : 1.75)
    const field = run.field!
    if (this.final) this.den = { d: field.near + field.deep * .8, x: 0 }
    // They were all in the middle of something.
    const { enter, manner, props, share = 0, breed = 'desi' } = this.mob
    // Most of a crowd that arrives some other way is still on its way.
    const here = Math.round(Math.min(total, this.cap) * (['ring', 'stream', 'line'].includes(enter) ? 1 : enter === 'hatch' ? .7 : .55))
    this.pending = total - here
    for (let i = 0; i < here; i++) {
      const [x, d, lookX, lookD] = field.spot(i, here, () => this.random())
      this.bird(d, x, manner, {
        state: 'watch', yaw: Math.atan2(lookX - x, lookD - d), breed: this.final ? 'desi' : breed, prop: props && this.random() < share ? props[i % props.length] : undefined,
        ...(manner === 'big' ? { size: 1.9 + .8 * this.random(), hp: 3 } : manner === 'again' ? { lives: 1 } : {}) })
    }
  }

  private get harsh() { return (.84 - .03 * Math.floor(this.level / levelsPerChapter)) * gentle.rate ** this.tries }
  get final() { return this.level === mobs.length - 1 }

  private nextWave(run: Run) {
    const standing = this.birds.reduce((n, b) => n + Number(b.state === 'run' || b.state === 'come' || b.state === 'cling'), 0)
    const size = Math.ceil(this.total / this.waves), { boss } = this.mob
    if (run.time < this.calm || run.time - this.waveAt < 1.6) return
    const waiting = this.birds.filter(b => b.state === 'watch')
    // He may have been through them all before the boss thought to turn up.
    if (!this.pending && !waiting.length) { if (boss && !this.met) this.summon(run, boss); return }
    if (standing > Math.max(4, size * .7) && run.time - this.waveAt < 3.6) return
    const plan = this.final ? everyone[this.wave % everyone.length] : this.mob
    // Some are standing about already, and the rest are wherever they come from.
    const room = Math.min(this.pending, Math.max(0, this.cap - standing - waiting.length)), rouse = !this.final || plan.enter === 'ring' || room < 1
    let n = Math.min(size, room + (rouse ? waiting.length : 0))
    if (n < 1) return
    this.wave++
    this.waveAt = run.time
    this.side = -this.side
    run.events.push({ cue: 'crowd', at: n })
    const group = ++this.groups, { enter, manner, props, share = 0 } = plan
    if (rouse) for (const b of waiting.sort((p, q) => Math.hypot(p.x - run.x, p.d - run.distance) - Math.hypot(q.x - run.x, q.d - run.distance)).slice(0, n)) {
      Object.assign(b, { state: 'come', enter: 'ring', at: 0, wait: .4 * b.seat, group })
      n--
    }
    // Autos and parcels hold several each.
    const inside = enter === 'parcel' ? 4 : 0
    for (let i = 0; n > 0; i++) {
      const auto = manner === 'drive' && i < 2 && n >= 4, worth = auto ? 4 : inside ? Math.min(n, inside) : 1
      n -= worth
      this.pending -= worth
      const prop = auto ? 'auto' : inside ? 'parcel' : props && this.random() < share ? props[i % props.length] : undefined
      this.arrive(run, auto ? 'ring' : enter, manner, i, size, { group, prop, worth, breed: plan.breed ?? 'desi' })
    }
    if (boss && !this.met && this.wave >= Math.min(2, this.waves)) this.summon(run, boss)
  }

  private arrive(run: Run, enter: Entrance, way: Manner, i: number, of: number, over: Partial<Bird>) {
    const r = () => this.random(), S = this.start, at = run.distance + .3 * S
    const a = r() * Math.PI * 2, near = 2.2 + S * .8 + r() * 3.4
    let d = at + Math.cos(a) * near, x = run.x + Math.sin(a) * near
    const b: Partial<Bird> = { state: 'come', enter, wait: i * .035, hp: 1, lives: way === 'again' ? 1 : 0, ...over }
    if (way === 'big') Object.assign(b, { size: 1.9 + .8 * r(), hp: 3 })
    if (over.prop === 'auto') Object.assign(b, { hp: 2, size: 1, wait: i * .8 })
    if (b.prop === 'charpai') b.hp = 2
    switch (enter) {
      case 'ring': { const far = 10 + r() * 6; d = at + Math.cos(a) * far * .9 - 1; x = run.x + Math.sin(a) * far; break }
      case 'stream': d = at - 2 + r() * 5; x = run.x + this.side * (8.5 + r() * 2); b.wait = i * .085; break
      case 'tip': d = at + 4 + r() * 2; x = run.x + this.side * (6.5 + r()); b.wait = .2 + i * .03; break
      case 'drop': b.y = 9 + r() * 5; b.wait = i * .05; break
      case 'rain': b.y = 15 + r() * 12; b.wait = i * .05; break
      case 'parachute': b.y = 8 + r() * 9; b.wait = 0; break
      case 'rise': b.y = -1.5; b.wait = .15 + r() * .9; break
      case 'surf': d = at + 24 + r() * 16; x = run.x + (r() * 2 - 1) * 6.5; b.wait = i * .04; break
      case 'parcel': b.y = 11 + r() * 4; b.wait = i * .16; b.size = 1; break
      case 'line': d = at + 3.2 + S + i * .9; x = run.x - 3.4 - .42 * i; b.wait = i * .03; break
      case 'hatch': b.wait = 1.1 + r() * 1.3; break
    }
    const field = run.field!
    d = clamp(d, field.near + .5, field.near + field.deep)
    x = clamp(x, -field.half - 1, field.half + 1)
    this.bird(d, x, way, b)
    if (enter === 'hatch') this.egg({ kind: 'hatch', d, x, y: 0, vd: 0, vx: 0, vy: 0, size: 1.5, from: this.birds.at(-1) })
  }

  private egg(e: Omit<Egg, 'at'>) {
    if (this.eggs.length < 40) this.eggs.push({ ...e, at: 0 })
  }

  private fling(run: Run, b: Bird, force: number, side = 0, lift = 1, from: { x: number; d: number } = { x: run.x, d: run.distance }) {
    const dx = b.x - from.x, dd = b.d - from.d, r = Math.hypot(dx, dd) || 1, light = b.way === 'float' ? .5 : 1
    b.vx = (dx / r * (.6 + .7 * this.random()) + side * .55) * force
    b.vd = (dd / r * (.5 + .6 * this.random()) + .2) * force + (this.mode === 'road' ? run.speed * .92 : 0)
    b.vy = (4 + this.random() * force * .5) * lift * light
    b.tumble = 0
    b.state = 'air'
    b.at = 0
    b.knocks = this.mode === 'road' ? 0 : 3
    b.on = undefined
  }

  // Down goes one of the crowd. Returns what it was worth.
  private fell(run: Run, b: Bird, force: number, side = 0, lift = 1, from?: { x: number; d: number }) {
    this.wake(b)
    if (b.prop === 'parcel') {
      // Out they come, and now they are annoyed.
      for (let i = 0; i < b.worth; i++) {
        const a = i * 1.7 + b.seat * 6
        this.bird(b.d, b.x, this.mob.manner, { state: 'come', enter: 'hop', y: .4, vd: Math.cos(a) * 3.4, vx: Math.sin(a) * 3.4, vy: 5 + 2 * this.random(), breed: b.breed })
      }
      b.worth = 0
      this.fling(run, b, force, side, lift, from)
      return 0
    }
    const { worth } = b
    if (b.prop === 'auto') for (let i = 1; i < worth; i++) {
      const rider = this.bird(b.d, b.x, 'mob', { worth: 0, y: 1 })
      this.fling(run, rider, force * 1.1, side, 1.3)
    }
    b.worth = 0
    this.fling(run, b, force, side, lift, from)
    return worth
  }

  // Minding its own business until now.
  private wake(b: Bird) {
    if (b.state !== 'watch') return
    b.state = 'run'
    b.at = 0
  }

  private report(run: Run, down: number, x: number, extra: Partial<Event> = {}) {
    if (!down) return
    this.rattled += down
    this.feed(.0012 * down)
    run.events.push({ cue: 'fowl', at: down, side: Math.sign(x - run.x) || 1, ...extra })
  }

  // Smashing makes him bigger, and past where he started if he keeps at it.
  feed(amount: number) { if (this.mode === 'mob') this.grit = Math.min(1.35, this.grit + amount) }

  // Something lands, slides or bursts where they are standing.
  shock(run: Run, x: number, d: number, reach: number, force: number) {
    let down = 0
    for (const b of [...this.birds]) {
      if (!['run', 'watch', 'come'].includes(b.state) || (b.state === 'come' && b.wait > 0) || b.y > 2.6 || b.y < -.6 || Math.hypot(b.x - x, b.d - d) > reach) continue
      down += this.fell(run, b, force, 0, 1.1, { x, d })
    }
    this.report(run, down, x, { heavy: down > 7 })
  }

  // He went through them. At a charge nobody is quick enough; at a run about half of them are.
  trample(run: Run, x: number, d: number, reach: number, sure: boolean) {
    if (this.mode !== 'mob') return
    let down = 0
    for (const b of [...this.birds]) {
      if (!['run', 'watch', 'come'].includes(b.state) || (b.state === 'come' && b.wait > 0) || b.y > 1.9 || b.y < -.6 || b.cool > 0 || Math.hypot(b.x - x, b.d - d) > reach) continue
      const quick = !sure && b.seat > .5
      b.hp -= quick ? 0 : sure ? 2 : 1
      if (quick || b.hp > 0) {
        this.wake(b)
        if (b.prop === 'charpai' || b.prop === 'door') b.prop = undefined
        b.vx += Math.sign(b.x - x || 1) * 5
        b.cool = .5
        b.wings = 1
        continue
      }
      down += this.fell(run, b, sure ? 13 : 8, 0, 1)
    }
    this.report(run, down, x, { heavy: down > 7 })
    if (sure) this.batter(run, 5, reach)
  }

  // The nearest of them, for a tap.
  prey(run: Run, within: number) {
    const nose = run.field!.nose(run)
    let best: { x: number; d: number; gap: number } | undefined
    for (const b of this.birds) {
      if (!['run', 'watch', 'come', 'cling'].includes(b.state) || (b.state === 'come' && b.wait > 0) || b.y > 3) continue
      const gap = b.state === 'cling' ? .2 : Math.hypot(b.x - nose.x, b.d - nose.d)
      if (gap < (best?.gap ?? within)) best = { x: b.x, d: b.d, gap }
    }
    const { boss } = this, gap = boss && boss.state !== 'down' && boss.state !== 'enter' ? Math.max(0, Math.hypot(boss.x - nose.x, boss.d - nose.d) - .26 * boss.size) : 99
    return boss && gap < (best?.gap ?? within) + 1.5 ? { x: boss.x, d: boss.d, gap } : best
  }

  private batter(run: Run, much: number, reach: number) {
    const { boss } = this
    if (!boss || boss.state === 'enter' || boss.state === 'down' || run.time - boss.hitAt < .16) return 0
    const nose = run.field!.nose(run)
    if (Math.hypot(boss.x - nose.x, boss.d - nose.d) > reach + .26 * boss.size) return 0
    boss.hp -= much * (boss.state === 'stun' ? 2 : 1)
    boss.hitAt = run.time
    if (boss.hp <= 0) this.topple(run, boss)
    return 1
  }

  private aim(blow: Blow, side: number, move?: Combo): Target {
    const S = .45 * this.start + .55 * Math.max(.5, this.start * this.grit)
    switch (move) {
      case 'Jaw Breaker': return { reach: 3.4 + 1.5 * S, most: 10, lift: 1.9, force: 11, shake: true }
      case 'Double Whip': return { reach: 4 + 1.7 * S, most: 12 + Math.round(2 * S), around: true, force: 15, shake: true }
      case 'Chakri': return { reach: 4 + 1.6 * S, most: 12 + Math.round(2 * S), around: true, force: 15, shake: true }
      case 'Meteor': return { reach: 4.6 + 1.8 * S, most: 14 + Math.round(2.2 * S), around: true, lift: 1.5, force: 15, shake: true }
      case 'Battering Ram': return { reach: 3.2 + 1.3 * S, most: 10, around: true, force: 17, shake: true }
    }
    switch (blow) {
      case 'left': case 'right': case 'up': case 'down': return { reach: 1.7 + .9 * S, most: 3 + Math.round(.9 * S), around: true, force: 12, shed: .34 }
      case 'ram': return { reach: 2.4 + 1.1 * S, most: 6, around: true, force: 13, shed: .6 }
      default: return { reach: 2.9 + 1.3 * S, most: S > 1.5 && (this.level < 10 || this.bites % 2) ? 3 : 2, force: 10 }
    }
  }

  // Everything a swing of his lands on. Returns how many it put down.
  blow(run: Run, blow: Blow, side: number, move?: Combo) {
    // From the third chapter on, tapping alone is no longer quite enough.
    if (blow === 'bite') this.bites++
    if (blow === 'up') this.hopAt = run.time
    if (this.mode !== 'mob') return 0
    const t = this.aim(blow, side, move), { yaw } = run.field!, cos = Math.cos(yaw), sin = Math.sin(yaw), nose = .35 * this.start
    const onBeat = this.mob.manner === 'beat' && Math.abs((run.time + .1) % beat - .1) < .1
    let most = Math.round(t.most * (onBeat ? 2 : 1))
    const range = (b: Bird) => {
      if (b.state === 'cling') return t.shake || t.shed ? 0 : 1.3
      if (b.y > 3.6 + .9 * this.start || b.y < -.7) return 99
      const dx = b.x - run.x, dd = b.d - run.distance, across = dx * cos - dd * sin, ahead = dx * sin + dd * cos - nose
      // What is behind him is out of reach of his teeth.
      return Math.hypot(across, ahead) + (t.around || ahead > -.6 ? 0 : 1.6)
    }
    const near = this.birds.filter(b => ['run', 'cling', 'watch'].includes(b.state) || (b.state === 'come' && b.wait <= 0))
      .map(b => [b, range(b)] as const).filter(([, r]) => r < t.reach).sort((a, b) => a[1] - b[1])
    let down = 0, touched = 0, shed = Math.ceil((t.shed ?? 0) * this.clinging)
    for (const [b] of near) {
      if (b.state === 'cling' && t.shed) { if (shed-- <= 0) continue }
      else if (most <= 0 && !(t.shake && b.state === 'cling')) break
      // A bite only ever pulls one of them off him.
      most -= blow === 'bite' && !move && b.state === 'cling' ? 2 : 1
      down += this.strike(run, b, blow, t, side, move)
      touched++
    }
    // Whatever they threw at him goes back where it came from.
    for (const e of this.eggs) if (e.kind !== 'hatch' && !e.back && Math.hypot(e.x - run.x, e.d - run.distance - nose) < 2.6 + 1.5 * this.start + (e.kind === 'ball' ? 1.4 : 0)) {
      this.sendBack(run, e)
      touched++
    }
    touched += this.batter(run, (blow === 'bite' ? 1.6 : 2.2) + (move ? 5 : 0), t.reach)
    if (down) {
      this.report(run, down, run.x + side, { blow, combo: move, heavy: down > 7 })
      if (move) this.feed(.018)
      if (move && down > 7) this.wowAt = run.time
    }
    return down + touched
  }

  private strike(run: Run, b: Bird, blow: Blow, t: Target, side: number, move?: Combo): number {
    b.hp -= move ? 3 : blow === 'bite' ? 1 : 2
    if (b.hp > 0) {
      // Still up. A shield goes flying, or something big takes a step back.
      if (b.prop === 'charpai' || b.prop === 'door') b.prop = undefined
      const dx = b.x - run.x
      b.vx += Math.sign(dx || side) * 5
      b.cool = .5
      b.wings = 1
      return 0
    }
    let down = this.fell(run, b, t.force, side * (move ? .6 : .15), t.lift)
    if (b.way === 'zap' || b.way === 'kabaddi') {
      // One wet chicken is connected to the next. So are a dozen holding wings.
      let from = b
      for (let i = 0; i < (b.way === 'zap' ? 3 : 5); i++) {
        const next = this.birds.filter(o => o.state === 'run' && (b.way === 'zap' || o.group === b.group)).map(o => [o, Math.hypot(o.x - from.x, o.d - from.d)] as const)
          .filter(([, r]) => r < 3.1).sort((p, q) => p[1] - q[1])[0]?.[0]
        if (!next) break
        if (b.way === 'zap') this.sparks.push({ a: from, b: next, at: run.time })
        down += this.fell(run, next, t.force * .8, side * .3, 1.1)
        from = next
      }
      if (b.way === 'zap' && from !== b) run.events.push({ cue: 'zap', at: run.time })
    }
    return down
  }

  private sendBack(run: Run, e: Egg) {
    e.back = true
    e.at = 0
    const to = e.from && e.from.state !== 'air' && e.from.state !== 'flee' ? e.from : this.birds.find(b => b.state === 'run')
    if (e.kind === 'roll') { e.vd = 17; e.vx = (to ? to.x - e.x : 0) * .3; return }
    const time = e.kind === 'ball' ? .95 : .6
    e.vd = ((to?.d ?? run.distance + 9) - e.d) / time
    e.vx = ((to?.x ?? 0) - e.x) / time
    e.vy = (14 * time) / 2
    if (e.kind === 'ball') run.events.push({ cue: 'six' })
  }

  private eggsFly(run: Run) {
    const S = this.mode === 'road' ? run.size : this.start, nose = run.distance + .5 * S
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const e = this.eggs[i]
      e.at += step
      if (e.kind === 'hatch') {
        if (e.from && e.from.wait > 0) continue
        run.events.push({ cue: 'crack' })
        this.eggs.splice(i, 1)
        continue
      }
      e.d += e.vd * step
      e.x += e.vx * step
      if (e.kind !== 'roll') { e.y += e.vy * step; e.vy -= 14 * step }
      let gone = e.at > 4 || Math.abs(e.x) > 14
      const hitHim = !e.back && this.mode !== 'road' && Math.hypot(e.x - run.x, e.d - nose) < .5 + .55 * S && e.y < 2.2 * S + .6
      if (hitHim) {
        // One egg at a time hurts. The rest of a volley is only insulting.
        this.hurt(e.kind === 'roll' ? .1 : run.time - this.eggedAt < .26 ? .006 : .035)
        this.eggedAt = run.time
        run.events.push({ cue: 'splat', at: 1, heavy: e.kind === 'roll' })
        gone = true
      } else if (e.back) {
        const hit = this.birds.filter(b => b.state === 'run' && Math.hypot(b.x - e.x, b.d - e.d) < (e.kind === 'roll' ? 1.9 : 1.5) && (e.kind === 'roll' || e.y < 1.6)).slice(0, e.kind === 'roll' ? 9 : 3)
        let down = 0
        for (const b of hit) down += this.fell(run, b, e.kind === 'roll' ? 13 : 9, 0, 1.2)
        if (down) {
          this.rattled += down
          run.events.push({ cue: 'fowl', at: down, side: Math.sign(e.x) || 1, heavy: down > 5 })
        }
        if ((down && e.kind !== 'roll') || e.y < 0) { run.events.push({ cue: 'splat' }); gone = true }
      } else if (e.y < 0 && e.kind !== 'roll') {
        if (e.kind === 'ball' && e.vy < 0 && e.at < .6) { e.y = 0; e.vy *= -.62; continue }
        run.events.push({ cue: 'splat' })
        gone = true
      } else if (e.kind === 'roll' && e.d < run.distance - 8) gone = true
      if (!gone) continue
      this.marks.push({ d: e.d, x: e.x, at: run.time, kind: 'yolk' })
      if (this.marks.length > 24) this.marks.shift()
      this.eggs.splice(i, 1)
    }
  }

  private hurt(amount: number) { this.grit = Math.max(0, this.grit - amount * this.harsh) }

  private fall(b: Bird, rate = gravity) {
    b.vy -= rate * step
    b.y += b.vy * step
    b.wings = 1
    if (b.y <= 0) { b.y = 0; b.vy = 0; return true }
    return false
  }

  // In the air, on the floor, or on its way home.
  private tumbling(run: Run, b: Bird) {
    if (b.state === 'air') {
      b.vy -= (b.way === 'float' ? 4.5 : gravity) * step
      b.d += b.vd * step
      b.x += b.vx * step
      b.y += b.vy * step
      b.tumble += (b.seat < .5 ? -1 : 1) * (6 + 11 * b.seat) * step * (b.way === 'float' ? .35 : 1)
      b.wings = 1
      b.phase += 26 * step
      if (b.way === 'float' && b.at > 2.6) { b.state = 'flee'; b.at = 3; return }
      if (b.y > .1 || b.vy > 0) return
      b.y = .1
      if (b.vy < -5) { b.vy *= -.36; b.vx *= .6; b.vd *= .6; return }
      b.state = 'down'
      b.at = 0
      b.vx = b.vd = 0
    } else if (b.state === 'down') {
      b.y = .12
      b.wings = 0
      if (b.at < .5 + .5 * b.seat) return
      b.at = b.y = b.tumble = 0
      if (b.lives) {
        // A heap of bones, and then not.
        b.lives--
        b.worth = b.hp = 1
        b.state = 'run'
        return
      }
      if (this.final && this.mode === 'mob' && this.birds.reduce((n, o) => n + Number(o.state === 'stand'), 0) < 46) { b.state = 'stand'; return }
      b.state = 'flee'
      b.yaw = Math.atan2(b.x - run.x, b.d - run.distance) + (b.seat - .5) * 1.2
    } else if (b.state === 'flee') {
      const go = 7.5 + 4 * b.seat
      b.x += Math.sin(b.yaw) * go * step
      b.d += Math.cos(b.yaw) * go * step
      b.pace = b.wings = 1
      b.phase += 24 * step
    }
  }

  private fighting(run: Run) {
    const S = this.start, body = .55 * run.size + .4, me = run.distance + .15 * run.size, { x } = run, { time } = run
    const pulse = time % beat / beat, room = this.room
    let clinging = this.clinging
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i]
      b.at += step
      b.cool -= step
      if (b.state === 'flee' && b.at > 3) { this.birds.splice(i, 1); continue }
      if (b.state === 'air' || b.state === 'down' || b.state === 'flee') {
        this.tumbling(run, b)
        if (b.state === 'air' && b.knocks && b.at > .05 && b.y < 1.5 && Math.abs(b.vx) + Math.abs(b.vd) > 7) this.bowlOver(run, b)
        continue
      }
      const dx = x - b.x, dd = me - b.d, r = Math.hypot(dx, dd) || 1, face = Math.atan2(dx, dd)
      if (b.state === 'watch') {
        if (time < this.calm) {
          // Busy. Then, all at once, not.
          b.peck = time < this.calm - .95 ? .25 + .5 * Math.sin(time * 5 + b.seat * 30) : 0
          b.wings = b.pace = b.y = 0
          if (time > this.calm - 1 + .12 * b.seat) b.yaw += Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw)) * .3
          continue
        }
        // Hopping about at the back, making a noise.
        b.y = .5 * Math.max(0, Math.sin(time * (5 + 3 * b.seat) + b.seat * 30)) * (.3 + .7 * Math.max(0, Math.sin(time * .9 + b.seat * 11)))
        b.wings = b.y * 1.6
        b.peck = .15 * Math.sin(time * 4 + b.seat * 9)
        b.yaw = face
        b.pace = 0
        b.phase += 8 * step
        continue
      }
      if (b.state === 'come') {
        if (b.wait > 0) { b.wait -= step; continue }
        if (this.coming(run, b, dx, dd, r, body)) { b.state = 'run'; b.at = 0 }
        b.yaw = b.enter === 'line' ? b.yaw : face
        b.phase += 15 * step
        continue
      }
      if (b.state === 'stand') {
        // The last crowd doesn't leave. It closes round her, and then, once he is standing there, it
        // opens on his side. Never in front: everyone has to be able to see who it is.
        const den = this.den!, a = (run.finale!.settled ? -.5 : -1.5) + b.seat * (run.finale!.settled ? 2.5 : 3.5), want = 2.3 + 3.4 * (b.seat * 7 % 1)
        b.vx = clamp(den.x + Math.sin(a) * want - b.x, -7, 7)
        b.vd = clamp(den.d + Math.cos(a) * want * .85 - b.d, -7, 7)
        b.x += b.vx * step
        b.d += b.vd * step
        b.pace = clamp(Math.hypot(b.vx, b.vd) / 3, 0, 1)
        b.wings = .8
        b.yaw = face
        b.phase += (3 + 12 * b.pace) * step
        continue
      }
      if (b.state === 'cling') {
        const sx = ((b.seat * 7.13) % 1 - .5) * .66 * run.size, sd = (b.seat - .62) * 2.1 * run.size
        b.x += (x + sx - b.x) * .17
        b.d += (run.distance + sd + .5 * run.size - b.d) * .17
        b.y += (run.y + run.size * (1.3 + .14 * Math.sin(b.seat * 9)) + .09 * Math.abs(Math.sin(time * 12 + b.seat * 7)) - b.y) * .17
        b.yaw = face * .4 + b.seat * 5
        b.wings = .85
        b.peck = .7 + .6 * Math.sin(time * 15 + b.seat * 20)
        b.phase += 9 * step
        continue
      }
      // On its feet. Every manner comes down to where it wants to be and how hard it is to shift.
      let hold = body + 1.25 + 5.2 * b.seat, swirl = .55 * Math.sin(time * .9 + b.seat * 20), pace = 7.2 + 3.4 * b.seat, grab = 1
      b.wings = r < body + 3 ? .4 + .4 * Math.sin(time * 2 + b.seat * 9) : 0
      b.peck = r < body + 3 ? .55 + .6 * Math.sin(time * 13 + b.seat * 30) : .12 * Math.sin(time * 3 + b.seat * 9)
      let hop = 0
      switch (b.way) {
        case 'drive': if (b.prop === 'auto') { hold = body + 4.4 * (.5 - .5 * Math.cos(b.at * 1.3 + 3)); swirl = 2.1 * (b.group % 2 ? 1 : -1); pace = 8; grab = 0 } break
        case 'throw': case 'cricket': {
          const arm = b.seat < (b.way === 'throw' ? .42 : .2)
          if (b.at < 8 + 5 * b.seat && (arm || b.way === 'cricket')) { hold = body + 5 + 3.4 * b.seat; grab = b.way === 'cricket' ? .35 : .1 }
          if (arm && r < hold + 2.5 && (b.cool < -1.6 - 1.5 * b.seat)) {
            b.cool = .3 + b.seat
            b.wings = 1
            const ball = b.way === 'cricket', t = ball ? .85 : .95
            this.egg({ kind: ball ? 'ball' : 'lob', d: b.d, x: b.x, y: 1.1, vd: (run.distance + .5 * S - b.d) / t, vx: (x - b.x) / t, vy: ball ? 3.4 : 7 * t, size: 1, from: b })
          }
          break
        }
        case 'shield': hold = Math.max(body + .9, body + 6.4 - 1.15 * b.at) + 2.1 * Math.floor(b.seat * 3); swirl *= .2; pace = 4; grab = b.prop === 'charpai' ? .2 : 1; break
        case 'sync': hold = body + 1 + 3.6 * (.5 + .5 * Math.cos(time * 2.4)) + 2.4 * Math.floor(b.seat * 3); swirl = 1.3; b.wings = .5 + .5 * Math.cos(time * 4.8); pace = 7; break
        case 'queue': {
          // One at a time. It lasts until somebody pushes in.
          const line = this.birds.filter(o => o.way === 'queue' && o.state === 'run').indexOf(b)
          if (this.left < this.total * .55) { b.way = 'mob'; b.at = 0; break }
          const want = line === 0 ? [body + .7, 0] : [body + 1.7 + line * .92, -.42 * line]
          b.vx = clamp((x - .5 * S - want[0] * .5 + want[1] * .6 - b.x) * 5, -6, 6)
          b.vd = clamp((me + want[0] * .8 - b.d) * 5, -6, 6)
          b.wings = line ? 0 : .7
          if (line === 0 && b.at > .9 && b.cool < 0) { b.cool = .7; this.hurt(.022); b.peck = 1.4 }
          break
        }
        case 'kabaddi': {
          // Shoulder to shoulder round one side of him, closing in.
          const a = (b.group % 2 ? 1 : -1) * (1.1 + .5 * Math.sin(time * .6)) + (b.seat - .5) * 2.3, want = Math.max(body + .8, body + 5 - 1.1 * b.at)
          b.vx = clamp((x + Math.sin(a) * want - b.x) * 4, -7, 7)
          b.vd = clamp((me + Math.cos(a) * want - b.d) * 4, -7, 7)
          b.wings = .9
          break
        }
        case 'beat': hop = .42 * Math.abs(Math.sin(pulse * Math.PI)); swirl = .8 * (Math.floor(time / beat / 4) % 2 ? 1 : -1); b.wings = pulse < .3 ? .9 : .1; grab = b.prop ? .5 : 1; break
        case 'copy': if (run.time - this.hopAt < 1 || (run.fight?.act && time - run.fight.act.at > .2 && time - run.fight.act.at < .5)) { hop = .7 * Math.sin(clamp((time - (run.fight?.act?.at ?? 0) - .2) / .3, 0, 1) * Math.PI); b.wings = 1 } break
        case 'float': hop = .9 + .8 * Math.sin(time * 1.4 + b.seat * 12); pace = 2.6; b.wings = .6; break
        case 'bite': grab = .95; break
        case 'again': grab = .72; break
        case 'pack': {
          // They circle, and then three go together.
          const go = (time * .55 + b.group * .37 + Math.floor(b.seat * 5) * .2) % 1
          hold = go > .66 ? body : body + 4.4
          swirl = go > .66 ? 0 : 2.4
          pace = go > .66 ? 11 : 7.5
          grab = go > .66 ? 1.5 : 0
          break
        }
        case 'big':
          hold = body + 1.3 + 2.6 * b.seat
          grab = 0
          if (r < hold + 1.2 && b.cool < -1.4 - b.seat * 1.5) { b.cool = .4; b.peck = 1.5; this.hurt(.021); run.events.push({ cue: 'boss', boss: 'strike', at: b.size }) }
          break
      }
      // Everyone hangs back for a bit, and then goes for it.
      const brave = grab > 0 && b.prop !== 'auto' && b.at > (.3 + 2.5 * b.seat) / grab
      if (brave) { hold = clinging < room ? body : body + 1; swirl *= .3; pace += 2.6 }
      if (b.way !== 'queue' && b.way !== 'kabaddi') {
        const go = clamp((r - hold) * .9, -1.2, 1)
        b.vx += ((dx / r * go - dd / r * swirl) * pace - b.vx) * .1
        b.vd += ((dd / r * go + dx / r * swirl) * pace - b.vd) * .1
      }
      b.x += b.vx * step
      b.d += b.vd * step
      b.y += (hop - b.y) * .3
      b.pace = clamp(Math.hypot(b.vx, b.vd) / 3.2, 0, 1)
      b.phase += (2 + 13 * b.pace) * step
      b.yaw += Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw)) * .14
      if (brave && this.mode === 'mob' && r < body + 1.2 && b.cool < 0 && clinging < room) {
        b.state = 'cling'
        b.at = 0
        clinging++
        if (clinging % 4 === 1) run.events.push({ cue: 'flap', at: clinging / room })
      }
    }
    this.apart()
    // They hold on, and he gets smaller.
    if (clinging) this.hurt((.17 + .005 * this.level) * (clinging / room) ** .9 * step)
  }

  private coming(run: Run, b: Bird, dx: number, dd: number, r: number, body: number) {
    b.pace = 1
    switch (b.enter) {
      case 'parachute':
        b.y -= 3.4 * step
        b.x += (Math.sin(run.time * 1.9 + b.seat * 9) * .9 + dx * .1) * step
        b.pace = 0
        if (b.y > 0) return false
        b.y = 0
        b.prop = undefined
        return true
      case 'drop': case 'rain': case 'parcel':
        b.pace = 0
        if (!this.fall(b, b.enter === 'rain' ? 34 : gravity)) return false
        this.marks.push({ d: b.d, x: b.x, at: run.time, kind: 'dust' })
        if (this.marks.length > 24) this.marks.shift()
        return true
      case 'rise': b.y += (b.y < 0 ? 6 : 2) * step; if (b.y < 0) return false; b.y = 0; return true
      case 'hop': case 'tip':
        if (b.enter === 'tip' && !b.vy && b.y === 0) { b.vy = 5 + 4 * b.seat; b.vx = dx * .75; b.vd = dd * .75; b.y = .8 }
        b.x += b.vx * step
        b.d += b.vd * step
        return this.fall(b)
      case 'surf':
        b.pace = 0
        b.d += Math.sign(dd) * 17 * step
        b.x += clamp(dx, -3, 3) * step * 1.4
        if (r > body + 3.4) return false
        b.prop = b.seat < .3 ? b.prop : undefined
        return true
      case 'hatch': b.size = .62; return true
      default: {
        const go = (b.enter === 'line' ? 4 : 8) + 3 * b.seat
        if (b.enter === 'line') { b.pace = 0; return true }
        b.vx = dx / r * go
        b.vd = dd / r * go
        b.x += b.vx * step
        b.d += b.vd * step
        return r < body + 5.5 + 2 * b.seat
      }
    }
  }

  // A chicken going fast enough takes the next one with it.
  private bowlOver(run: Run, b: Bird) {
    for (const o of this.birds) {
      if (o.state !== 'run' || o.prop === 'auto' || o.hp > 1 || Math.abs(o.x - b.x) > .7 || Math.abs(o.d - b.d) > .7) continue
      b.knocks--
      const down = this.fell(run, o, 6.5)
      o.knocks = 0
      if (down) {
        this.rattled += down
        run.events.push({ cue: 'fowl', at: down, side: Math.sign(o.x - run.x) || 1 })
      }
      return
    }
  }

  private apart() {
    const list = this.birds.filter(b => b.state === 'run').sort((a, b) => a.d - b.d)
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dd = b.d - a.d, wide = .47 * (a.size + b.size) * (a.prop === 'auto' || b.prop === 'auto' ? 2.2 : 1)
      if (dd > wide) break
      const dx = b.x - a.x, r2 = dx * dx + dd * dd
      if (r2 > wide * wide || r2 < 1e-6) continue
      const r = Math.sqrt(r2), push = (wide - r) * .27 / r
      a.x -= dx * push
      a.d -= dd * push
      b.x += dx * push
      b.d += dd * push
    }
  }

  // --- Bosses ------------------------------------------------------------

  private summon(run: Run, kind: BossKind) {
    this.met = true
    const hp = { hawaldar: 50, mahamurga: 84, bada: 88, puppet: 78, mail: 96, disco: 108 }[kind] * (.72 + .1 * this.start) * gentle.crowd ** this.tries
    const size = { hawaldar: 6.4, mahamurga: 7.6, bada: 8, puppet: 3.3, mail: 4.6, disco: 7 }[kind]
    this.boss = { kind, name: bossNames[kind], ...this.landing(run), y: 14, size, hp, max: hp, state: 'enter', at: 0, hitAt: -9 }
    run.events.push({ cue: 'boss', boss: 'enter', at: size })
  }

  // In front of him, with room to be seen.
  private landing(run: Run) {
    const { near, deep, half } = run.field!
    return { d: clamp(run.distance + 9, near + 5, near + deep - 3), x: clamp(run.x + (run.x > 0 ? -5 : 5), 3 - half, half - 3) }
  }

  private bossing(run: Run, boss: Boss) {
    boss.at += step
    const dx = run.x - boss.x, dd = run.distance - boss.d, far = Math.hypot(dx, dd) || 1, train = boss.kind === 'mail'
    const next = (state: Boss['state']) => { boss.state = state; boss.at = 0 }
    switch (boss.state) {
      case 'enter':
        boss.y = Math.max(0, 14 * (1 - boss.at / .7) ** 1)
        if (boss.at >= .7) { boss.y = 0; next('idle'); run.events.push({ cue: 'boss', boss: 'land', at: boss.size }) }
        break
      case 'idle':
        // Strolls over. The train wants a run at him, so it backs off.
        if (train ? far < 9 : far > 3.4 + .36 * boss.size) { const pace = (train ? -6.5 : 3.6) * step; boss.x += dx / far * pace; boss.d += dd / far * pace }
        if (boss.at > 2.3 && (!train || far > 6.5 || boss.at > 4)) { next('wind'); run.events.push({ cue: 'boss', boss: 'wind', at: boss.size }) }
        if (boss.kind === 'disco' && this.pending > 0 && Math.floor(boss.at / .8) !== Math.floor((boss.at - step) / .8)) {
          this.pending--
          this.arrive(run, 'hatch', 'beat', 0, 1, { breed: 'desi' })
        }
        break
      case 'wind':
        // It follows him for a moment, and then it has made up its mind.
        if (boss.at < .5 || !this.mark) this.mark = { x: run.x, d: run.distance, r: train ? 2.3 : 2 + .26 * boss.size, at: run.time }
        if (boss.at < warning) break
        next('strike')
        this.from = { x: boss.x, d: boss.d }
        break
      case 'strike': {
        const { mark } = this, from = this.from!
        if (!mark) { if (boss.at > .7) next('idle'); break }
        const u = Math.min(1, boss.at / (train ? .5 : .2)), over = train ? 1 + 9 / (Math.hypot(mark.x - from.x, mark.d - from.d) || 1) : 1
        boss.x = from.x + (mark.x - from.x) * u * over
        boss.d = from.d + (mark.d - from.d) * u * over
        // Somewhere else by then, or off the ground, and it gets nothing.
        const caught = Math.hypot(run.x - (train ? boss.x : mark.x), run.distance - (train ? boss.d : mark.d)) < mark.r + .2 * run.size && run.y < .7
        if (boss.at > .7) { next('idle'); break }
        if (u < 1 && !(train && caught)) break
        this.mark = undefined
        if (!caught) {
          next('stun')
          this.grit = Math.min(1, this.grit + .05)
          run.events.push({ cue: 'boss', boss: 'miss', at: boss.size })
        } else {
          this.hurt(.15)
          run.events.push({ cue: 'boss', boss: 'strike', at: boss.size })
        }
        break
      }
      case 'stun': if (boss.at > 2.3) next('idle'); break
      case 'down': if (boss.at > 3) this.boss = undefined; break
    }
    // Too big to stand inside, and it doesn't leave.
    const { half, near, deep } = run.field!, room = .26 * boss.size + .8 * run.size
    if (far < room && (boss.state === 'idle' || boss.state === 'wind' || boss.state === 'stun')) { boss.x -= dx / far * (room - far) * .2; boss.d -= dd / far * (room - far) * .2 }
    if (boss.state !== 'strike') { boss.x = clamp(boss.x, 1 - half, half - 1); boss.d = clamp(boss.d, near + 1, near + deep) }
    if (this.boss && boss.state === 'down') boss.y = Math.max(-.2, boss.y - 2 * step)
  }

  private topple(run: Run, boss: Boss) {
    boss.hp = 0
    boss.state = 'down'
    boss.at = 0
    this.wowAt = run.time
    run.events.push({ cue: 'boss', boss: 'down', at: boss.size })
    // The ones that were it, or were inside it, scatter.
    const n = { hawaldar: 0, mahamurga: 46, bada: 0, puppet: 12, mail: 26, disco: 6 }[boss.kind]
    for (let i = 0; i < Math.min(n, this.cap - this.birds.length); i++) {
      const b = this.bird(boss.d + (this.random() - .5) * boss.size, boss.x + (this.random() - .5) * boss.size, 'mob', { worth: 0, y: this.random() * boss.size })
      this.fling(run, b, 9 + 6 * this.random(), 0, 1.3)
    }
  }

  // --- Every tick --------------------------------------------------------

  // A touch of any kind, in the one place where he shouldn't.
  fidget() { this.still = 0 }

  update(run: Run) {
    if (this.mode === 'road') return this.habits(run)
    for (let i = this.sparks.length - 1; i >= 0; i--) if (run.time - this.sparks[i].at > .22) this.sparks.splice(i, 1)
    if (this.mode === 'mob' && run.time >= this.calm) {
      this.nextWave(run)
      if (this.boss) this.bossing(run, this.boss)
    }
    this.fighting(run)
    this.eggsFly(run)
    if (this.mob.manner === 'roll' && this.mode === 'mob' && Math.floor((run.time - this.since) / 2.1) !== Math.floor((run.time - this.since - step) / 2.1) && this.pending + this.birds.length > 6) {
      this.egg({ kind: 'roll', d: run.distance + 24, x: run.x + (this.random() - .5) * 3, y: 0, vd: -9.5, vx: 0, vy: 0, size: 2.3 + this.random() })
    }
    this.left = this.pending + this.birds.reduce((n, b) => n + (['run', 'watch', 'cling', 'come'].includes(b.state) ? b.worth : b.lives && (b.state === 'air' || b.state === 'down') ? 1 : 0), 0)
    if (this.mode === 'mob') {
      run.growth!.rank = clamp(this.rank * (.24 + .76 * this.grit), .6, 8)
      // They have work in the morning.
      if (run.time - this.since > (this.mob.boss || this.final ? 95 : 70)) this.home(run)
      const boss = this.boss && this.boss.state !== 'down' || (this.mob.boss && !this.met)
      if (this.grit <= 0) {
        this.mode = 'carried'
        this.since = run.time
        // Off his back and underneath him, where they are some use.
        for (const b of this.birds) if (b.state === 'cling') Object.assign(b, { state: 'run', y: 0, at: 0 })
        for (const b of this.birds) if (b.state === 'run' && Math.hypot(b.x - run.x, b.d - run.distance) < 5) b.cool = -9
        run.events.push({ cue: 'carried' })
      } else if (!this.left && !boss) {
        this.mode = this.final ? 'hush' : 'clear'
        this.since = run.time
        if (this.final) {
          this.still = 0
          this.closeRanks(run)
          run.events.push({ cue: 'hush' })
        }
      }
    } else if (this.mode === 'hush') this.still += step
  }

  // Nobody runs this time. Every one of them gets between him and her.
  private closeRanks(run: Run) {
    const den = this.den!
    for (const b of this.birds) Object.assign(b, { state: 'stand', at: 0, y: 0, tumble: 0, lives: 0, prop: undefined })
    while (this.birds.length < 46) {
      const a = this.random() * Math.PI * 2, r = 9 + 4 * this.random()
      this.bird(den.d + Math.cos(a) * r, den.x + Math.sin(a) * r, 'mob', { state: 'stand' })
    }
    void run
  }

  private home(run: Run) {
    this.pending = 0
    this.met = true
    if (this.boss && this.boss.state !== 'down') this.topple(run, this.boss)
    for (const b of this.birds) if (['run', 'watch', 'cling', 'come'].includes(b.state)) {
      b.state = this.final ? 'stand' : 'flee'
      b.at = b.y = b.worth = b.lives = 0
      b.yaw = Math.atan2(b.x - run.x, b.d - run.distance)
    }
  }
}
