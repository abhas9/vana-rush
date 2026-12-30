import type { Run } from './run.ts'

const labels = {
  whip: 'Tail Whip', drag: 'Tail Drag', chakri: 'Chakri', duck: 'Duck', gate: 'Gate',
  rack: 'Cart chain', axle: 'Axle Stomp', pool: 'Tidal Stomp', log: 'Log jam', wheel: 'Wheel Deal', car: 'Vehicle',
  rail: 'Roof Drag',
}
type Move = keyof typeof labels
type Trick = 'whip' | 'drag' | 'chakri'
export type TailCue = 'windup' | 'carry' | 'link' | 'bank' | 'drop'
export type TailTap = { takeoff: number; trick: Trick }
export type Line = { moves: Move[]; perfects: number }

export function isLine(line: Line) {
  return Array.isArray(line?.moves) && line.moves.length > 0 && line.moves.length <= 100 &&
    line.moves.every(m => typeof m === 'string' && Object.hasOwn(labels, m)) &&
    Number.isInteger(line.perfects) && line.perfects >= 0 && line.perfects <= line.moves.length
}

export function style(line?: Line | null) {
  if (!line) return 0
  return line.moves.reduce((n, move, i) => n + (i && move !== line.moves[i - 1] ? 150 : 100), 50 * line.perfects)
}

export function lineName(line: Line) {
  const { moves } = line
  const last = moves[moves.length - 1]
  if (last === 'duck' && moves[0] === 'duck') return 'Low Rider'
  if (last === 'car') return 'Slalom'
  if (last === 'rack' && moves[0] === 'rack') return 'Market Sweep'
  if (last === 'pool') return 'Skipping Stone'
  if (last === 'rack' && moves.includes('gate')) return 'Last Orders'
  if (moves.includes('rail')) return 'Rail Scrape'
  if (last === 'whip' && moves.includes('drag')) return 'Double Crest'
  return labels[last]
}

export function lineMoves(line: Line) {
  return line.moves.map(m => labels[m]).join(' \u2192 ') + (line.perfects ? `  + ${line.perfects} Perfect` : '')
}

// One per Safar attempt. The line observes resolved encounters; it never
// calls Run.link, spends energy, or changes a collision or landing.
export class TailLines {
  live?: Line
  best?: Line
  banked?: Line
  until = 0
  takeoff = -1
  trick: Trick = 'whip'
  marked: false | 'jump' | 'rail' = false
  move?: Trick
  started = 0
  side = 1
  surface: 'water' | 'metal' | 'flowers' | 'clay' | 'stone' = 'stone'
  private fired = false
  private late?: { time: number; takeoff: number; perfect: boolean }
  private diveInTime = false
  private wheelLap = -1
  private bothScreens = false
  private ground?: { move: 'duck' | 'rack' | 'car'; time: number; x: number }

  launch(run: Run) {
    this.ground = this.late = undefined
    this.takeoff = run.time
    this.marked = false
    this.fired = false
    this.move = undefined
    // Pick once at takeoff, not at the apex. The second jump cashes in the
    // first, and a terrace or broken crossing can lead into a ground finish.
    const ahead = run.speed * 4.6
    const follow = run.things.some(o => !o.used && o.s > run.at + 24 && o.s <= run.at + ahead &&
      (o.kind === 'low' || o.rack === o.s)) ||
      ((run.terrain === 'steps' || run.terrain === 'chute') && run.at > 118 && run.at < 179) ||
      (run.branch && !run.routeOpen && run.at < 169)
    this.trick = !this.live && follow ? 'drag' : 'whip'
  }

  tap(run: Run, tap: TailTap) {
    if (this.takeoff !== tap.takeoff || !run.tailTap) return
    this.move = tap.trick
    this.started = run.time
    this.side = Math.abs(run.vx) > 1 ? -Math.sign(run.vx) : run.x > 0 ? -1 : 1
  }

  lateTap(run: Run, flight?: number) {
    if (!this.late || this.move) return false
    const held = flight === this.late.takeoff
    if ((!held && flight !== -1) || run.time - this.late.time > (held ? .3 : .2) + 1e-9) return false
    this.move = this.trick
    this.started = run.time
    return true
  }

  private add(run: Run, move: Move, perfect = false) {
    if (!this.live) {
      this.surface = run.chapter === 2 || run.level === 26 || run.inPool ? 'water' :
        run.chapter === 3 ? 'metal' : run.chapter === 4 ? 'clay' : run.level === 5 ? 'flowers' : 'stone'
    }
    const line = this.live ??= { moves: [], perfects: 0 }
    line.moves.push(move)
    if (perfect) line.perfects++
    this.until = run.time + 4
    const carry = move === 'drag' || move === 'rail'
    if (carry || move === 'duck' || (move === 'gate' && !line.moves.includes('rail'))) {
      run.events.push({ cue: 'tail', tail: carry ? 'carry' : 'link' })
    } else this.bank(run)
  }

  // Flat courses reward a pair of distinct inputs, not two collisions while
  // running down the centre or holding Duck. These are already complete lines.
  private pair(run: Run, move: 'duck' | 'rack' | 'car', x = 0) {
    const first = this.ground
    const opposite = first && first.x * x < 0 && Math.abs(first.x - x) >= 1.8
    if (first?.move === move && run.time - first.time <= 4 && (move === 'duck' || opposite)) {
      this.ground = undefined
      this.surface = move === 'rack' ? 'clay' : 'metal'
      this.live = { moves: [move, move], perfects: 0 }
      this.bank(run)
    } else this.ground = { move, time: run.time, x }
  }

  private bank(run: Run) {
    this.banked = this.live
    if (style(this.banked) > style(this.best)) this.best = this.banked
    this.live = undefined
    run.events.push({ cue: 'tail', tail: 'bank' })
  }

  private drop(run: Run) {
    if (this.live) run.events.push({ cue: 'tail', tail: 'drop' })
    this.live = undefined
  }

  interrupt(run: Run) {
    this.drop(run)
    this.ground = undefined
    this.move = undefined
    this.late = undefined
    this.takeoff = this.wheelLap = -1
    this.diveInTime = false
  }

  resolve(run: Run) {
    const events = run.events
    if (run.hit || run.swing || events.some(e => e.cue === 'graze' || e.cue === 'blocked')) {
      this.interrupt(run)
      return
    }
    if (events.some(e => e.cue === 'dive')) {
      this.diveInTime = !!this.live && run.time <= this.until
      this.move = undefined
      this.takeoff = -1
      this.late = undefined
    }
    // Count the player's commitment, not the later impact. Short automatic
    // bounces neither buy time nor steal the final Stomp from the player.
    const expired = this.live && run.time > this.until
    if (this.late && !this.move && (run.y || run.time - this.late.time > .3)) this.late = undefined
    const start = this.late?.takeoff ?? this.takeoff
    const committed = start >= 0 && start <= this.until && !run.launched
    if (expired && !committed && !this.diveInTime) this.drop(run)

    if (this.move && !this.fired) {
      this.fired = true
      events.push({ cue: 'tail', tail: 'windup' })
    }
    if (!run.y) {
      const axle = events.some(e => e.cue === 'axle')
      const perfect = this.late?.perfect || events.some(e => e.cue === 'perfect')
      if (this.move) {
        run.cargo?.land(!!this.live || this.move === 'chakri')
        this.late = undefined
      } else if (this.takeoff >= 0 && this.marked && events.some(e => e.cue === 'land')) {
        this.late = { time: run.time, takeoff: this.takeoff, perfect }
      }
      if (axle || events.some(e => e.cue === 'shatter')) {
        if (this.live) this.add(run, axle ? 'axle' : run.terrain === 'steps' ? 'pool' : 'log')
        else if (axle && run.routeOpen) {
          this.wheelLap = run.lap
          this.bothScreens = false
        }
      } else if (events.some(e => e.cue === 'stomp')) {
        this.drop(run)
      } else if (this.move && (this.marked || this.move === 'chakri')) {
        const roof = this.move === 'drag' && this.marked === 'rail'
        this.add(run, roof ? 'rail' : this.move, perfect)
      } else if (expired && !this.late) this.drop(run)
      this.move = undefined
      this.takeoff = -1
      this.diveInTime = false
    }
    for (const event of events) {
      if (event.cue === 'cascade' && this.wheelLap === run.lap) this.bothScreens = true
      if (event.cue === 'shortcut' && this.wheelLap === run.lap && this.bothScreens) {
        this.wheelLap = -1
        this.add(run, 'wheel')
      }
      if (!this.live && !run.y) {
        if (event.cue === 'clearBeam' && (run.level === 1 || run.level === 16)) this.pair(run, 'duck')
        if (event.cue === 'break' && event.direct && event.item?.vehicle && (run.level === 2 || run.level === 6)) {
          this.pair(run, 'car', run.x)
        }
        if (event.cue === 'chain' && event.direct && run.chapter === 4) this.pair(run, 'rack', run.x)
        continue
      }
      if (!this.live || run.time > this.until) continue
      if (event.cue === 'smash') this.add(run, 'gate')
      if (event.cue === 'clearBeam') this.add(run, 'duck')
      if (event.cue === 'chain' && event.direct) this.add(run, 'rack')
    }
    if (run.arrived && this.live) {
      if (run.time > this.until) this.drop(run)
      else this.bank(run)
    }
  }
}
