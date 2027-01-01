import type { Blow, Combo } from './fight.ts'
import { levelsPerChapter } from './levels.ts'
import { clamp, length, step, type Run } from './run.ts'

// Metres into the last section. The road, clock and stars all end before it.
export const landmarkAt = 356

// The last smash. Rex hits the landmark flat out, then it is the two of them:
// nothing to dodge, and every blow in the book. Tapping will do it, and a named
// move does it faster. It always ends by itself, so a small Rex is never stuck.
export class Finale {
  readonly scale: number
  state: 'road' | 'charge' | 'wreck' | 'fall' | 'through' | 'done' = 'road'
  blows = 0
  damage = 0
  side = 1
  struck = -1
  // When he hit it, and how hard.
  rammed = -1
  force = 0
  since = 0
  private until = 0
  private latest = 0

  constructor(level: number) { this.scale = level % levelsPerChapter }

  get ready() { return this.state === 'charge' || this.state === 'wreck' }
  get down() { return this.state === 'fall' || (this.state === 'done' && this.damage >= 1) }
  // Two short breaths: as he connects, and as the whole thing lets go.
  slow(time: number) {
    return this.state === 'fall' ? time - this.since < .3 : this.rammed >= 0 && time - this.rammed < .13
  }

  // Bites. A swipe is worth one and a half, and a named move four more.
  needed(size: number) { return Math.round(30 + 12 * Math.max(0, 2.8 - size)) }

  blow(run: Run, blow: Blow, side: number, swap: boolean, move?: Combo) {
    if (this.state !== 'wreck' || this.damage >= 1) return false
    if (!swap) this.blows++
    this.side = side
    this.struck = run.time
    const weight = (blow === 'bite' ? 1 : 1.5) - (swap ? 1 : 0) + (move ? 4 : 0)
    this.damage = Math.min(1, this.damage + weight / this.needed(run.size))
    if (move) {
      this.until = Math.min(this.latest, this.until + .7)
      // Nearly there is there, if he does it in style.
      if (this.damage > .86) this.damage = 1
    }
    run.events.push({ cue: 'pound', side, at: this.damage, blow, combo: move })
    return true
  }

  begin(run: Run) {
    this.state = 'charge'
    this.since = run.time
  }

  // Returns how far to move this tick.
  step(run: Run) {
    const room = landmarkAt - 2.1 - 1.93 * run.size - run.at
    if (this.state === 'charge') {
      const dx = Math.min(Math.max(run.speed, 16) * step, Math.max(0, room))
      if (room - dx > .01) return dx
      this.state = 'wreck'
      this.struck = this.rammed = run.time
      this.until = run.time + 5.2
      this.latest = run.time + 7
      // Mass and speed. A giant at full tilt does nearly half of it in one go.
      this.force = clamp(run.size / 3.2 * run.speed / 40, .12, 1)
      this.damage = .45 * this.force
      run.events.push({ cue: 'ram', side: this.side, at: this.damage })
      return dx
    }
    if (this.state === 'wreck') {
      const down = this.damage > .999
      if (down || run.time >= this.until) {
        this.state = down ? 'fall' : 'through'
        this.since = run.time
        run.roarAge = 0
        run.bill?.landmark(run.level, down ? 1 : Math.max(.08, this.damage))
        run.events.push({ cue: down ? 'topple' : 'through', at: this.damage })
      }
    } else if (this.state !== 'done') {
      run.roarAge += step
      if (run.time - this.since > (this.state === 'fall' ? 2.7 : 1.5)) this.state = 'done'
    }
    // Shoulder through whatever is left of the barrier.
    if (this.state === 'through') return clamp((length - 1 - run.at) * 1.6, 0, 5) * step
    return 0
  }
}
