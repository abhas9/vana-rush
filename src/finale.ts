import { levelsPerChapter } from './levels.ts'
import { clamp, length, step, type Run } from './run.ts'

// Metres into the last section. The road, clock and stars all end before it.
export const landmarkAt = 356

// The last smash. Rex hits the landmark flat out, then every tap lands another
// blow. It always ends by itself, so a small Rex is never stuck behind it.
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
  private queued = 0
  private until = 0

  constructor(level: number) { this.scale = level % levelsPerChapter }

  get ready() { return this.state === 'charge' || this.state === 'wreck' }
  get down() { return this.state === 'fall' || (this.state === 'done' && this.damage >= 1) }
  // Two short breaths: as he connects, and as the whole thing lets go.
  slow(time: number) {
    return this.state === 'fall' ? time - this.since < .3 : this.rammed >= 0 && time - this.rammed < .13
  }

  needed(size: number) { return Math.round(9 + 13 * Math.max(0, 2.8 - size)) }

  tap() { if (this.ready) this.queued++ }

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
      this.until = run.time + 4.2
      // Mass and speed. A giant at full tilt does nearly half of it in one go.
      this.force = clamp(run.size / 3.2 * run.speed / 40, .12, 1)
      this.damage = .45 * this.force
      run.events.push({ cue: 'ram', side: this.side, at: this.damage })
      return dx
    }
    if (this.state === 'wreck') {
      while (this.queued && this.damage < 1) {
        this.queued--
        this.blows++
        this.side = -this.side
        this.struck = run.time
        this.damage = Math.min(1, this.damage + 1 / this.needed(run.size))
        run.events.push({ cue: 'pound', side: this.side, at: this.damage })
      }
      this.queued = 0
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
