import { lapsPerLevel, levels, type Pattern, type Segment } from './levels.ts'
import type { Run, Thing } from './run.ts'

export type Material = 'clay' | 'melon' | 'wood' | 'bamboo' | 'water' | 'flowers' | 'gulal'
export type Filling = 'water' | 'flowers' | 'gulal' | 'mango'
export const spectrum = [0xff1746, 0xff650a, 0xffd10a, 0x32ed65, 0x00cfff, 0x4642ff, 0xe71ae9]
const fillings: Filling[] = ['water', 'gulal', 'flowers', 'mango']
export interface Piece {
  kind: Material
  s: number
  x: number
  lift: number
  side: number
  index: number
  fill?: Filling
  cargo?: { scale: number; deckEnd?: boolean; held?: boolean }
  thickness: number
  broken: boolean
  brokeAt?: number
}

// A separate, non-blocking layer: a pot cannot mask a collision, award Guard,
// satisfy a level objective or change the pace of the collapse.
export class SmashLane {
  readonly pieces: Piece[] = []
  readonly pins: Piece[] = []
  readonly pattern?: Pattern
  readonly flanking: boolean
  private front = -1
  private strike = -1
  private next = 0

  constructor(lap: number, segment: Segment, screen?: Thing) {
    const stage = lap % lapsPerLevel
    const descent = segment.profile === 2 || segment.profile === 3
    const market = segment.feature === 'market'
    this.pattern = levels[Math.floor(lap / lapsPerLevel)].smashes[stage]
    this.flanking = descent || (market && this.pattern !== 'matka' && this.pattern !== 'wall')
    if (screen) {
      const side = Math.sign(screen.x)
      // The wheel kicks out at .45 m per metre after taking the second screen.
      for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row; i++) {
        const dx = (i - (3 - row) / 2) * .98
        this.pins.push({ kind: 'clay', s: screen.s + 5, x: screen.x + side * 2.25 + dx,
          lift: row * .79, side: Math.sign(dx) || side, index: row, thickness: 1, broken: false, fill: fillings[row] })
      }
    }
    if (stage === lapsPerLevel - 1) return
    const start = descent ? 193 : segment.well === 2 ? 148 : market ? 229 : 280
    const span = market ? 70 : 76
    const shoulder = market ? 4.95 : 4.3
    // On auto-launches flank the flight path instead of hiding landing rings.
    const count = { matka: 50, rainbow: 7, zipper: 24, wall: 20, domino: 32 }[this.pattern]
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1)
      const s = start + span * (this.pattern === 'matka' ? t * (1.29 - .29 * t) : t)
      const x = segment.side * Math.sin(t * Math.PI * 2)
      const place = (kind: Material, at: number, side = 0, thickness = 1, fill?: Filling) => {
        this.pieces.push({ kind, s, x: at, lift: 0, side, index: i, fill, thickness, broken: false })
      }
      switch (this.pattern) {
        case 'matka': place('clay', x * 1.36, 0, 1, fillings[Math.floor(i / 3) % 4]); break
        case 'wall': place(i % 5 === 4 ? 'bamboo' : 'wood', x * .85, 0, .32 + t * 1.56); break
        case 'rainbow':
          if (this.flanking) for (const side of [-1, 1]) place('gulal', side * shoulder, side)
          else place('gulal', x * 1.65)
          break
        case 'zipper':
          for (const side of [-1, 1]) {
            const kind = (['melon', 'flowers', 'water'] as const)[Math.floor(i / 4) % 3]
            place(kind, this.flanking ? side * shoulder : x * .86 + side * 1.15, side)
          }
          break
        case 'domino':
          place(i % 4 === 3 ? 'water' : 'bamboo', this.flanking ? segment.side * shoulder : 2.2 * x)
      }
    }
  }

  contains(at: number) {
    return this.pieces.length > 0 && at >= this.pieces[0].s - 3 && at <= this.pieces.at(-1)!.s
  }

  tilt(piece: Piece) {
    return this.front < 0 ? 0 : Math.max(0, 1 - (piece.s - this.front) / 4)
  }

  private burst(run: Run, piece: Piece) {
    piece.broken = true
    piece.brokeAt = run.time
    run.events.push({ cue: 'burst', piece })
  }

  update(run: Run, dt: number) {
    const at = run.at
    if (at < 85) return
    const stomp = run.events.some(e => e.cue === 'stomp' || e.cue === 'shatter')
    const wheel = run.wheel
    const top = this.pins.at(-1)
    if (top && !top.broken) {
      const { s, x } = top
      const hit = wheel?.onLine && wheel.hits === 2 && wheel.s >= s && Math.abs(wheel.x - x) < 2
      const contact = at >= s - 1.4 && at <= s + 1 && run.y < 2.6
      const slam = stomp && Math.hypot(at - s, Math.max(0, Math.abs(run.x - x) - 2)) <= run.reach
      if (this.strike < 0 && (hit || slam || (contact && Math.abs(run.x - x) < 2.6))) this.strike = run.time
      if (this.strike >= 0) for (const pin of this.pins) {
        if (!pin.broken && run.time - this.strike >= pin.index * .06) this.burst(run, pin)
      }
    }
    if (this.next >= this.pieces.length) return
    const domino = this.pattern === 'domino'
    const flanking = this.flanking
    if (this.front >= 0) {
      // Keep the front just catchable on a speed row. Steering away
      // still lets the dominoes fall, but no longer feeds the run.
      const pace = run.udaan?.fastRow ? run.speed : (23.6 + 5.2 * this.next / this.pieces.length) * run.gear
      this.front += pace * dt
    }
    // A small Rex still sweeps a whole row: his run makes up for his size.
    const size = Math.max(1, run.size), reach = stomp ? run.reach : 1.2 + .57 * size
    while (this.next < this.pieces.length) {
      const p = this.pieces[this.next]
      const chain = this.front >= 0 && p.s <= this.front
      if (!chain && p.s > at + reach) break
      const lane = flanking ? 0 : p.x
      const radius = flanking ? 3.7 : this.pattern === 'wall' ? 2.8 : p.side ? 1.42 : 1.26
      const hit = (run.y < 1.26 || flanking) && Math.abs(run.x - lane) <= (stomp ? run.reach : radius + .25 * size)
      if (chain || (hit && p.s >= at - 1)) {
        if (domino && this.front < 0) this.front = p.s
        this.burst(run, p)
        if (hit && !stomp && p.s <= at + reach + .02) run.udaan?.contact(run, p.index, p.s)
      } else if (p.s > at) break
      this.next++
    }
  }
}
