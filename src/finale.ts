import type { Blow, Combo } from './fight.ts'
import { finishDistance, levelsPerChapter } from './levels.ts'
import { clamp, length, step, type Run } from './run.ts'

// Metres into the last section. The road, clock and stars all end before it.
export const landmarkAt = 356

// The last fight. Rex hits the landmark flat out, it cracks, and everybody comes
// out. Once the crowd has had enough, one more blow brings the whole thing down,
// and somebody brings him the bill. He can lose this, but only this: he gets the
// fight again, not the level.
export class Finale {
  readonly scale: number
  state: 'road' | 'charge' | 'mob' | 'last' | 'fall' | 'bill' | 'hush' | 'carried' | 'beaten' | 'done' = 'road'
  blows = 0
  damage = 0
  side = 1
  struck = -1
  // When he hit it, and how hard.
  rammed = -1
  force = 0
  since = 0
  private cracked = 0

  constructor(level: number) { this.scale = level % levelsPerChapter }

  get ready() { return this.state === 'charge' || this.state === 'mob' || this.state === 'last' }
  get down() { return this.state === 'fall' || this.state === 'bill' || (this.state === 'done' && this.damage >= 1) }
  // Short breaths: as he connects, on a big combo, and as the whole thing lets go.
  slow(run: Run) {
    const { time } = run
    return this.state === 'fall' ? time - this.since < .3 : (this.rammed >= 0 && time - this.rammed < .13) || time - run.flock!.wowAt < .1
  }

  blow(run: Run, blow: Blow, side: number, swap: boolean, move?: Combo) {
    const flock = run.flock!
    flock.fidget()
    if (this.state !== 'mob' && this.state !== 'last') return false
    if (!swap) this.blows++
    this.side = side
    this.struck = run.time
    if (this.state === 'last') this.damage = 1
    const landed = this.state === 'last' || flock.blow(run, blow, side, move) > 0
    if (landed) run.events.push({ cue: 'pound', side, at: this.damage, blow, combo: move })
    return landed
  }

  begin(run: Run) {
    this.state = 'charge'
    this.since = run.time
  }

  rematch(run: Run) {
    this.state = 'mob'
    this.since = run.time
    run.flock!.rematch(run)
  }

  // Off the ground because he hopped, or because they have got hold of him.
  lift(run: Run) {
    if (this.state === 'carried') return Math.min(1, (run.time - this.since) / .5) * .95
    const u = (run.time - run.flock!.hopAt) / .62
    return u >= 0 && u < 1 ? 1.7 * Math.sin(u * Math.PI) : u < 1.1 && this.state !== 'charge' ? 0 : undefined
  }

  // Returns how far to move this tick.
  step(run: Run) {
    const flock = run.flock!, next = (state: Finale['state']) => { this.state = state; this.since = run.time }
    const room = landmarkAt - 2.1 - 1.93 * run.size - run.at
    if (this.state === 'charge') {
      const dx = Math.min(Math.max(run.speed, 16) * step, Math.max(0, room))
      if (room - dx > .01) return dx
      next('mob')
      this.struck = this.rammed = run.time
      // Mass and speed. A giant at full tilt does nearly half of it in one go.
      this.force = clamp(run.size / 3.2 * run.speed / 40, .12, 1)
      this.damage = this.cracked = .45 * this.force
      run.events.push({ cue: 'ram', side: this.side, at: this.damage })
      flock.begin(run)
      run.bill?.hold()
      return dx
    }
    flock.update(run)
    switch (this.state) {
      case 'mob':
        this.damage = Math.max(this.damage, this.cracked + (.82 - this.cracked) * (1 - flock.left / Math.max(1, flock.total)))
        if (flock.mode === 'clear') {
          run.bill?.crowd(flock.total)
          next('last')
        } else if (flock.mode === 'hush') {
          run.bill?.crowd(flock.total)
          run.bill?.landmark(run.level, this.damage)
          next('hush')
        } else if (flock.mode === 'carried') {
          run.bill?.forget()
          next('carried')
        }
        break
      case 'last':
        // If nobody finishes it, it finishes itself.
        if (run.time - this.since > 3.4) this.damage = 1
        if (this.damage < 1) break
        next('fall')
        run.roarAge = -.5
        run.bill?.landmark(run.level, 1)
        run.events.push({ cue: 'topple', at: 1 })
        break
      case 'fall': case 'bill':
        run.roarAge += step
        if (this.state === 'fall' && run.time - this.since > 2.3) { next('bill'); run.events.push({ cue: 'billed' }) }
        else if (this.state === 'bill' && run.time - this.since > 2.6) next('done')
        break
      case 'carried':
        run.x += Math.min(1, run.time - this.since) * 3.1 * step
        if (run.time - this.since > 2.7) next('beaten')
        break
      case 'hush':
        // He backs away from them. Then only keeping still will do. He won't swing at this one whatever he is told.
        if ((flock.still > 3.1 && run.time - this.since > 5) || run.time - this.since > 18) next('done')
        if (run.time - this.since > .4 && run.time - this.since < 2.4) return -Math.min((2 + .36 * run.size) * step, Math.max(0, run.levelDistance - finishDistance - .5))
        break
    }
    return 0
  }
}
