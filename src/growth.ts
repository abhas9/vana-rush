import { levels } from './levels.ts'
import { length, type Run, type Thing } from './run.ts'

// He grows in spurts, not gradually: a small creep, then a jump you can see.
// `bulk` is how much he has broken. Every size is also a gear: he starts at the
// pace of a small animal in a hurry and never slows down from there.
const stages = [
  { bulk: 0, size: .24, gear: 1 }, { bulk: 18, size: .32, gear: 1 }, { bulk: 44, size: .5, gear: 1.06 }, { bulk: 100, size: .8, gear: 1.13 },
  { bulk: 200, size: 1.2, gear: 1.2 }, { bulk: 370, size: 1.7, gear: 1.27 }, { bulk: 620, size: 2.25, gear: 1.34 }, { bulk: 1000, size: 2.8, gear: 1.44 },
] as const
export const sizes = stages.map(stage => stage.size)
export const largest = 3.3
const last = { bulk: 1700, size: largest, gear: 1.53 }
// The last three open up one kind of red obstacle each: spikes, then wrecks, then loose gantries.
const opens = { low: 4, rock: 6, arch: 7 } as const
// Below this he runs clean under anything a grown Rex has to duck.
const slips = 3
// The endless road is harder. From this size up he survives a hit, but it knocks him
// back to where he started, and most of what is in his way never cracks. Which ones
// do goes by place, so it is the same every time. There is more to break out there as
// well, so each thing counts for a little less.
const grown = 6
const ration = .8
function loose(o: Thing, lap: number) { return (Math.round(o.s) * 7 + lap) % 5 < 2 }
// From here the wires and girders he used to run under are at head height.
const looms = 6

// Size is his health, his reach, his speed and the player's progress.
export class Growth {
  private readonly wild: boolean
  constructor(wild = false) { this.wild = wild }
  // He starts one size up, so the first mistake never ends a level.
  bulk: number = stages[1].bulk + 1
  hits = 0
  tier = 1
  grewAt = -10

  private between(of: 'size' | 'gear', ease: number) {
    const from = stages[this.tier], to = stages[this.tier + 1] ?? last
    const t = Math.min(1, Math.max(0, (this.bulk - from.bulk) / (to.bulk - from.bulk)))
    return from[of] * (to[of] / from[of]) ** (t * (this.tier === stages.length - 1 ? 1 : ease))
  }
  get size() { return this.between('size', .3) }
  get gear() { return this.between('gear', .5) }
  get slips() { return this.tier <= slips }
  get looms() { return this.tier >= looms }
  // Whether he would survive a hit now. The first one on the endless road is free.
  get sturdy() { return this.wild ? this.tier >= grown || !this.hits : this.tier > 0 }

  breaks(run: Run, o: Thing, lap = run.lap) {
    if (this.wild && (o.sliding || !loose(o, lap))) return false
    if (o.train || o.high || !(o.kind === 'low' || o.kind === 'rock' || o.kind === 'arch')) return false
    // These places are about ducking, so their beams never give way.
    if (o.kind === 'arch' && run.safar && (levels[run.level].skill === 'duck' || run.segment?.feature === 'tunnel')) return false
    return this.tier >= opens[o.kind]
  }

  // A cracked obstacle stays cracked, even if he shrinks on the way to it.
  private gild(run: Run) {
    for (const [batch, offset] of [[run.things, 0], [run.next, length]] as const) for (const o of batch) {
      const ahead = o.s + offset - run.at
      if (ahead > 84) break
      if (o.high && !this.looms) o.looms = false
      if (ahead < 26 || o.used) continue
      if (o.high && this.looms && !o.looms) {
        o.looms = true
        run.events.push({ cue: 'loom', item: o })
      }
      if (o.gold || !this.breaks(run, o, run.lap + offset / length)) continue
      o.gold = true
      run.events.push({ cue: 'gild', item: o })
    }
  }

  feed(run: Run) {
    if (run.era === 'past') return
    const before = this.bulk
    for (const { cue, item, piece, at = 0 } of run.events) {
      if (piece) {
        this.bulk += piece.cargo ? .8 : .6
        // Wreckage keeps Rush alive.
        if (piece.cargo) run.energy = Math.min(1, run.energy + .0035)
      }
      else if (cue === 'break') this.bulk += item?.gold ? 14 : item?.vehicle ? 9 : 2
      else if (cue === 'smash') this.bulk += 5
      else if (cue === 'bite') this.bulk += .6
      else if (cue === 'fowl') this.bulk += .5 * at
      else if (cue === 'juggle') this.bulk += 1
      // Hits times variety, so mixing it up is worth more than mashing.
      else if (cue === 'combo' && at) this.bulk += 4 + Math.min(14, .45 * at)
    }
    if (this.wild) this.bulk = before + ration * (this.bulk - before)
    this.settle(run)
    this.gild(run)
  }

  private settle(run: Run) {
    let tier = stages.length - 1
    while (this.bulk < stages[tier].bulk) tier--
    if (tier > this.tier) {
      this.grewAt = run.time
      run.events.push({ cue: tier >= opens.rock ? 'minute' : 'grow' })
    }
    this.tier = tier
  }

  // The Grow blessing: straight to the next size.
  gain(run: Run) {
    this.bulk = Math.max(this.bulk + 40, (stages[this.tier + 1] ?? last).bulk + 6)
    this.settle(run)
  }

  restore(bulk: number, hits = 0) {
    this.bulk = bulk
    this.hits = hits
    this.tier = stages.length - 1
    while (this.bulk < stages[this.tier].bulk) this.tier--
  }

  // Size as one number: whole steps, and how far into the next.
  get rank() {
    const from = stages[this.tier], to = stages[this.tier + 1] ?? last
    return this.tier + Math.min(.999, Math.max(0, (this.bulk - from.bulk) / (to.bulk - from.bulk)))
  }
  set rank(rank: number) {
    this.tier = Math.max(0, Math.min(stages.length - 1, Math.floor(rank)))
    const from = stages[this.tier], to = stages[this.tier + 1] ?? last
    this.bulk = from.bulk + Math.min(1, rank - this.tier) * (to.bulk - from.bulk)
  }

  // Returns false when he has nothing left to lose.
  shrink() {
    if (!this.sturdy) return false
    this.hits++
    this.tier = this.wild ? Math.min(this.tier, 1) : this.tier - 1
    this.bulk = stages[this.tier].bulk + 1
    return true
  }
}
