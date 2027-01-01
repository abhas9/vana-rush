import { Cargo } from './cargo.ts'
import { Fight, type Blow } from './fight.ts'
import { Growth, largest, sizes } from './growth.ts'
import { length, Run, step } from './run.ts'
import { SmashLane } from './smash.ts'
import { TailLines } from './tailLines.ts'
import { lapsPerLevel, segmentAt } from './levels.ts'

export interface Ruin {
  kind: 'tree' | 'mound' | 'boulder'
  s: number
  x: number
  size: number
  // When it was hit, in run time.
  hit: number
}
export interface Meteor { s: number; x: number; lands: number; down: boolean }

const start = 6
export const tearAt = 262
const reach = 34

// Ten seconds at full size, in his own time. Nothing here can hurt him: the
// only thing to learn is that a tap breaks everything in front of him.
export class Prologue extends Run {
  readonly ruins: Ruin[] = []
  readonly meteors: Meteor[] = []
  taps = 0
  private readonly queued: { blow: Blow; upgrade: boolean }[] = []
  private readonly waves: { front: number; end: number }[] = []

  constructor() {
    super(0)
    this.era = 'past'
    this.safar = true
    // The open earth banks of the last valley, before there was a road.
    this.level = 28
    this.distance = this.level * lapsPerLevel * length + start
    this.kuan = undefined
    this.things = this.next = []
    this.fork = undefined
    this.cart = { ...this.cart, used: true }
    this.smash = new SmashLane(this.lap, segmentAt(this.lap)!)
    this.smash.pieces.length = this.smash.pins.length = 0
    this.lines = new TailLines()
    this.cargo = new Cargo()
    this.fight = new Fight()
    this.growth = new Growth()
    this.growth.bulk = 1e6
    this.growth.tier = sizes.length - 1
    this.size = largest
    this.speed = 21
    let seed = 11
    const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let s = start + 16; s < tearAt - 14; s += 2.3) {
      for (const side of [-1, 1]) {
        const pick = roll()
        const kind = pick < .46 ? 'tree' : pick < .76 ? 'mound' : 'boulder'
        const x = side * (kind === 'tree' ? 4.6 + 2.6 * roll() : 3.3 + 2.4 * roll())
        this.ruins.push({ kind, s: s + roll(), x, size: .78 + .5 * roll(), hit: -1 })
      }
      if (roll() < .34) this.ruins.push({ kind: roll() < .6 ? 'mound' : 'boulder', s: s + 1, x: roll() * 4 - 2, size: .6 + .3 * roll(), hit: -1 })
    }
    this.ruins.sort((a, b) => a.s - b.s)
    for (const [i, s] of [58, 96, 127, 158, 183, 205, 226, 243].entries()) {
      this.meteors.push({ s, x: (i % 2 ? 1 : -1) * (7.4 + i % 3 * 2.3), lands: Infinity, down: false })
    }
  }

  override get chasing() { return false }
  override get finished() { return this.at >= tearAt }
  // Wait for the first tap. After that the whole thing runs at full speed.
  override get timeScale() { return this.taps || this.at < start + 9 ? 1 : .16 }
  override attack(blow: Blow, upgrade = false) { this.queued.push({ blow, upgrade }) }
  override tap() { this.attack('bite') }
  override hold() {}
  override jump(_tricks = true, upgrade = false) { this.attack('up', upgrade) }
  override stomp() {}
  override swipeDown(upgrade = false) { this.attack('down', upgrade) }

  override step(steer: number): undefined {
    super.step(steer * .55, false, this.taps > 0)
    this.energy = 1
    for (const { blow, upgrade } of this.queued) {
      if (!upgrade) this.taps++
      const side = blow === 'left' ? -1 : blow === 'right' ? 1 : this.taps % 2 ? 1 : -1
      this.fight!.act = { blow, at: this.time, side }
      if (upgrade) continue
      this.waves.push({ front: this.at + 1, end: this.at + reach })
      if (blow === 'bite') {
        this.cargo!.swung = this.time
        this.cargo!.side = side
      }
      this.events.push({ cue: 'pound', side, at: .3 })
    }
    this.queued.length = 0
    for (const wave of this.waves) wave.front += 78 * step
    for (const ruin of this.ruins) {
      if (ruin.s > this.at + reach) break
      if (ruin.hit >= 0 || ruin.s < this.at - 3) continue
      const swept = this.waves.some(w => ruin.s <= w.front && ruin.s <= w.end)
      const trodden = ruin.s < this.at + 3.4 && Math.abs(ruin.x - this.x) < 2.6
      if (!swept && !trodden) continue
      ruin.hit = this.time
      this.events.push({ cue: 'burst', piece: { kind: ruin.kind === 'tree' ? 'wood' : ruin.kind === 'mound' ? 'clay' : 'bamboo', s: ruin.s, x: ruin.x,
        lift: .5, side: Math.sign(ruin.x), index: Math.round(ruin.s), thickness: 1, broken: true, cargo: { scale: 1 } } })
    }
    while (this.waves.length && this.waves[0].front > this.waves[0].end) this.waves.shift()
    for (const meteor of this.meteors) {
      if (meteor.lands === Infinity && meteor.s - this.at < 58) meteor.lands = this.time + 1.05
      if (!meteor.down && this.time >= meteor.lands) {
        meteor.down = true
        this.events.push({ cue: 'meteor', at: meteor.s, side: meteor.x })
      }
    }
  }
}
