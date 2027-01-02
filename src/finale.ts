import type { Blow, Combo } from './fight.ts'
import { finishDistance, levelLength, levelsPerChapter } from './levels.ts'
import { Field } from './maidan.ts'
import { clamp, length, step, type Run } from './run.ts'

// Metres into the last section. The road, clock and stars all end before it.
export const landmarkAt = 356

// The end of a level. He hits the landmark flat out and takes the rest of it down by
// hand. Behind it is open ground, and everyone he has been annoying since the last one.
// When they have had enough, somebody brings him the bill. He can lose this, but only
// this: he gets the fight again, not the level.
export class Finale {
  readonly scale: number
  state: 'road' | 'charge' | 'break' | 'fall' | 'enter' | 'mob' | 'bill' | 'hush' | 'carried' | 'beaten' | 'done' = 'road'
  blows = 0
  damage = 0
  side = 1
  struck = -1
  // When he hit it, and how hard.
  rammed = -1
  force = 0
  since = 0
  // On the last level: he has gone over to her, and now it is only a matter of keeping still.
  settled = false
  // Where the bill gets put down, which is where he looks.
  desk = { x: 0, d: 0 }
  private smashed = 0
  private stride = 0

  constructor(level: number) { this.scale = level % levelsPerChapter }

  // Short breaths: as he connects, as it lets go, on a big combo, and on the last of them.
  slow(run: Run) {
    const { time } = run
    return this.state === 'fall' ? time - this.since < .3 : this.state === 'bill' ? time - this.since < .5
      : (this.rammed >= 0 && time - this.rammed < .13) || time - run.flock!.wowAt < .1
  }

  blow(run: Run, blow: Blow, side: number, swap: boolean, move?: Combo) {
    const flock = run.flock!
    if (this.state !== 'break' && this.state !== 'mob') return false
    if (!swap) this.blows++
    this.side = side
    this.struck = run.time
    if (this.state === 'break') {
      // Bigger hits harder, and so does a string.
      this.damage = Math.min(1, this.damage + (move ? .17 : blow === 'bite' ? .05 : .075) * (.55 + .36 * run.size))
      run.events.push({ cue: 'pound', side, at: this.damage, blow, combo: move })
      return true
    }
    const hit = run.field!.act(run, blow, move) + flock.blow(run, blow, side, move)
    run.events.push({ cue: 'charge', side, at: hit, blow, combo: move })
    return hit > 0
  }

  begin(run: Run) {
    this.state = 'charge'
    this.since = run.time
  }

  rematch(run: Run) {
    const field = run.field!
    this.state = 'mob'
    this.since = run.time
    field.restore()
    run.distance = field.near + 4
    run.flock!.rematch(run)
  }

  // Off the ground because he leapt, or because they have got hold of him.
  lift(run: Run) {
    if (this.state === 'carried') return Math.min(1, (run.time - this.since) / .5) * 1.15
    const u = (run.time - run.flock!.hopAt) / .62
    return u >= 0 && u < 1 ? 1.9 * Math.sin(u * Math.PI) : u < 1.1 && this.state !== 'charge' ? 0 : undefined
  }

  // Returns how far to move this tick. In the field he moves himself.
  step(run: Run) {
    const flock = run.flock!, next = (state: Finale['state']) => { this.state = state; this.since = run.time }, waited = run.time - this.since
    // A roar started in the dust finishes wherever he is by then.
    if (this.state !== 'road' && this.state !== 'charge' && this.state !== 'break') run.roarAge += step
    switch (this.state) {
      case 'charge': {
        const room = landmarkAt - 2.1 - 1.93 * run.size - run.at, dx = Math.min(Math.max(run.speed, 16) * step, Math.max(0, room))
        if (room - dx > .01) return dx
        next('break')
        this.struck = this.rammed = run.time
        // Mass and speed. A giant at full tilt does nearly half of it in one go.
        this.force = clamp(run.size / 3.2 * run.speed / 40, .12, 1)
        this.damage = .45 * this.force
        run.events.push({ cue: 'ram', side: this.side, at: this.damage })
        return dx
      }
      case 'break':
        // It was going to come down anyway.
        if (waited > 2.6) this.damage = Math.min(1, this.damage + .16 * step)
        if (this.damage < 1) break
        next('fall')
        run.roarAge = -.5
        this.smashed = run.bill?.total ?? 0
        run.bill?.landmark(run.level, 1)
        run.events.push({ cue: 'topple', at: 1 })
        break
      case 'fall':
        if (waited < 1.25) break
        // Behind the dust, the road ends.
        next('enter')
        run.field = new Field(run, run.lap, run.level * levelLength + finishDistance - 342 + landmarkAt + 3.5, run.ground(landmarkAt, 0))
        run.distance = run.field.near + .5 + .6 * run.size
        run.x = 0
        run.bill?.hold()
        flock.begin(run, this.smashed)
        run.events.push({ cue: 'reveal' })
        break
      case 'enter':
        run.field!.goal = { x: 0, d: run.field!.near + 4.5 + 1.2 * run.size }
        this.walk(run, .55)
        flock.update(run)
        if (waited > 1.9) { run.field!.goal = undefined; next('mob') }
        break
      case 'mob':
        this.walk(run)
        flock.update(run)
        if (flock.mode === 'clear' || flock.mode === 'hush') {
          run.bill?.crowd(flock.total)
          run.field!.dash = run.field!.goal = run.field!.push = undefined
          next(flock.mode === 'clear' ? 'bill' : 'hush')
          if (flock.mode === 'clear') { this.present(run) }
        } else if (flock.mode === 'carried') {
          run.bill?.forget()
          next('carried')
        }
        break
      case 'bill':
        this.walk(run)
        if (!run.y) run.field!.face(Math.atan2(this.desk.x - run.x, this.desk.d - run.distance), .07)
        flock.update(run)
        if (waited > 3.4) next('done')
        break
      case 'carried':
        flock.update(run)
        // Back the way he came.
        run.distance = Math.max(run.field!.near + .5, run.distance - Math.min(1, waited) * 3.1 * step)
        if (waited > 2.7) next('beaten')
        break
      case 'hush': {
        // He goes over to see what they are all standing in front of. Then only keeping still
        // will do. He won't swing at this one whatever he is told.
        const den = flock.den!
        // Round in front of her, not over the top.
        const side = den.x - 3.8 - 1.95 * run.size
        run.field!.goal = { x: side, d: den.d - Math.min(4 + 1.6 * run.size, 1.2 * Math.max(0, run.x - side)) }
        this.walk(run, .6)
        if (run.speed < 2.5) run.field!.face(Math.atan2(den.x - run.x, den.d - run.distance), .07)
        flock.update(run)
        const { goal } = run.field!
        this.settled ||= Math.hypot(goal!.x - run.x, goal!.d - run.distance) < 1.3 + .4 * run.size || waited > 11
        if (!this.settled) flock.still = 0
        if ((flock.still > 3.1 && waited > 5) || waited > 18) next('done')
        break
      }
    }
    return 0
  }

  // On this side of him and a little to one side, so that he turns round to look at it.
  private present(run: Run) {
    const { half, near } = run.field!, S = run.size, hand = Math.abs(run.x) < 4 ? Math.sin(run.field!.yaw) < 0 ? -1 : 1 : run.x > 0 ? -1 : 1
    const far = 2.2 + 1.25 * S
    this.desk = { x: clamp(run.x + hand * far * .68, 1 - half, half - 1), d: Math.max(near + 1, run.distance - far * .73) }
    run.roarAge = -.5
    run.events.push({ cue: 'billed', side: hand })
  }

  private walk(run: Run, hurry = 1) {
    const field = run.field!, speed = field.step(run, hurry), last = this.stride
    run.speed += (speed - run.speed) * .3
    run.vx = 0
    run.stride += speed * step / run.pace
    this.stride = Math.floor(run.stride * 2)
    if (!run.y && this.stride !== last && speed > 2) run.events.push({ cue: 'step' })
  }
}
