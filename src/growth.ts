import { levels } from './levels.ts'
import { length, type Run, type Thing } from './run.ts'

// He grows in spurts, not gradually: a small creep, then a jump you can see.
// `bulk` is how much he has broken. The last three open up one kind of red
// obstacle each: spikes, then wrecks, then loose gantries.
const stages = [
  { bulk: 0, size: .24 }, { bulk: 18, size: .32 }, { bulk: 44, size: .5 }, { bulk: 92, size: .82 },
  { bulk: 175, size: 1.35 }, { bulk: 300, size: 2 }, { bulk: 470, size: 2.7 }, { bulk: 836, size: 3.4 },
] as const
export const sizes = stages.map(stage => stage.size)
export const largest = 4.3
const last = { bulk: 1500, size: largest }
const opens = { low: 4, rock: 6, arch: 7 } as const
// Below this he runs clean under anything a grown Rex has to duck.
const slips = 3

// Size is his health, his reach and the player's progress. Only Safar has it.
export class Growth {
  // He starts one size up, so the first mistake never ends a level.
  bulk: number = stages[1].bulk + 1
  hits = 0
  tier = 1
  grewAt = -10

  get size() {
    const from = stages[this.tier], to = stages[this.tier + 1] ?? last
    const t = Math.min(1, Math.max(0, (this.bulk - from.bulk) / (to.bulk - from.bulk)))
    return from.size * (to.size / from.size) ** (t * (this.tier === stages.length - 1 ? 1 : .3))
  }
  get slips() { return this.tier <= slips }

  breaks(run: Run, o: Thing) {
    if (o.train || !(o.kind === 'low' || o.kind === 'rock' || o.kind === 'arch')) return false
    // These places are about ducking, so their beams never give way.
    if (o.kind === 'arch' && (levels[run.level].skill === 'duck' || run.segment?.feature === 'tunnel')) return false
    return this.tier >= opens[o.kind]
  }

  // A gilded obstacle stays gold, even if he shrinks on the way to it.
  private gild(run: Run) {
    for (const [batch, offset] of [[run.things, 0], [run.next, length]] as const) for (const o of batch) {
      const ahead = o.s + offset - run.at
      if (ahead > 76) break
      if (ahead < 2 || o.used || o.gold || !this.breaks(run, o)) continue
      o.gold = true
      run.events.push({ cue: 'gild', item: o })
    }
  }

  feed(run: Run) {
    if (run.era === 'past') return
    for (const { cue, item, piece } of run.events) {
      if (piece) {
        this.bulk += piece.cargo ? .8 : .6
        // Wreckage keeps Rush alive.
        if (piece.cargo) run.energy = Math.min(1, run.energy + .0035)
      }
      else if (cue === 'break') this.bulk += item?.gold ? 14 : item?.vehicle ? 9 : 2
      else if (cue === 'smash') this.bulk += 5
      else if (cue === 'bite') this.bulk += .6
    }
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

  // Returns false when he has nothing left to lose.
  shrink() {
    if (!this.tier) return false
    this.hits++
    this.tier--
    this.bulk = stages[this.tier].bulk + 1
    return true
  }
}
