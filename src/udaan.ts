import { wells } from './kuan.ts'
import { segmentAt } from './levels.ts'
import { timeGate } from './safar.ts'
import { length, lip, terraces, type Run, type Thing } from './run.ts'

// A landing or smash can raise the pace floor, never cap an existing boost.
// Distances on the approach are section-local; exits can cross the seam.
export class Udaan {
  private decisions: number[] = []
  private floor = 0
  private until = 0
  private fade = 0
  private lastContact = -Infinity
  private firstContact = 0
  private previousIndex = -1
  private takeoffSpeed = 0
  private queued = false
  private invalid = false
  lane = 0
  soaring = false
  diving = false
  charged = false
  loaded = false
  lift = 0
  fastRow = false
  streak = 0
  prints?: { s: number; x: number; time: number }

  section(run: Run) {
    const segment = run.segment!
    const row = run.smash!
    const marks: number[] = []
    for (const offset of [0, length]) {
      const lap = run.lap + Number(offset > 0)
      const road = segmentAt(lap)
      if (!road || (offset && !run.next.length)) continue
      if (road.well !== null) marks.push(offset + wells[road.well].s)
      if (road.ramp) marks.push(offset + lip)
      if (road.profile === 2 || road.profile === 3) marks.push(offset + terraces[0])
      marks.push(offset + timeGate(lap))
      for (const o of offset ? run.next : run.things) {
        if (['rock', 'arch', 'low', 'fork', 'gap', 'blessing', 'tape'].includes(o.kind)) marks.push(offset + o.s)
      }
    }
    this.decisions = marks.sort((a, b) => a - b)
    this.fastRow = !row.flanking && !!row.pieces.length &&
      this.next(row.pieces[0].s - 1) >= row.pieces.at(-1)!.s + 65
    this.lane = segment.ramp && !run.fork && segment.well === null && this.next(lip) >= 155
      ? -Math.sign(run.cart.x) : 0
    this.previousIndex = -1
    this.lastContact = -Infinity
    this.charged = this.queued = false
    this.prints = undefined
  }

  private next(s: number) { return this.decisions.find(d => d > s) ?? Infinity }

  reset() {
    this.until = this.floor = this.streak = 0
    this.lastContact = -Infinity
    this.charged = this.loaded = this.soaring = this.diving = false
    this.queued = false
    this.lift = 0
    this.invalid = true
    this.prints = undefined
  }

  launch(run: Run, ramp: boolean) {
    this.takeoffSpeed = run.speed
    this.invalid = false
    this.soaring = ramp && run.x * this.lane >= 1.65
    this.diving = false
    this.loaded = this.charged && !ramp && this.upcomingCrest(run, 23)
    this.lift = 0
    this.charged = this.queued = false
    this.until = 0
  }

  private upcomingCrest(run: Run, metres: number) {
    const next = this.next(run.at)
    return next - run.at <= metres && run.things.some(o => !o.used && o.kind === 'low' && o.s === next)
  }

  // An early up swipe on a linked crest is intent to clear the next
  // spikes, not a request to launch immediately and land on them.
  waitForCrest(run: Run, requested: boolean, duck: boolean) {
    if (duck || !this.charged) this.queued = false
    else if (requested && this.upcomingCrest(run, 42)) this.queued = true
    if (!this.queued) return requested
    return this.upcomingCrest(run, run.speed * .53)
  }

  land(run: Run, glide: boolean, cleared: boolean, perfect: boolean) {
    const high = this.soaring
    this.loaded = this.soaring = false
    this.lift = 0
    if (this.invalid || (!glide && !cleared) || run.nearCollapse || run.nearWell || run.branch ||
      (run.level === 29 && run.storyDistance > 1675)) return
    const next = this.next(run.at)
    const room = next - run.at
    if (perfect && this.upcomingCrest(run, 68)) {
      this.charged = true
      this.prints = { s: run.at, x: run.x, time: run.time }
    }
    const gift = run.segment!.blessing === next
    if (!glide && ((!gift && room < 48) || run.terrain === 'steps' || run.terrain === 'chute')) return
    const carry = Math.min(run.speed * 1.32, room - (gift ? 21 : glide ? 8 : 30))
    if (carry < 9) return
    const bonus = room >= 64 && !high ? 2.7 : glide && !high ? .55 : 0
    this.floor = Math.min(33 * run.gear, Math.max(this.takeoffSpeed, run.speed) + bonus)
    this.until = run.distance + carry
    // The high line often has just one second of ground before the
    // blessing cue. Let the normal velocity smoothing handle the exit.
    this.fade = high ? 2 : Math.min(5, carry * .32)
    if (high) run.events.push({ cue: 'udaan' })
  }

  // Count consecutive direct hits, not pot fragments or a runaway domino wave.
  contact(run: Run, index: number, s: number) {
    if (!this.fastRow || index === this.previousIndex || run.nearCollapse || run.nearWell || run.y || run.dragging) return
    if (index > this.previousIndex + 2 || run.distance - this.lastContact > 26) this.firstContact = s
    this.previousIndex = index
    this.lastContact = run.distance
    const t = Math.min(1, (s - this.firstContact) / 48)
    this.streak = t * t * (3 - 2 * t)
    if (!this.streak) return
    if (index === run.smash!.pieces.at(-1)!.index && this.streak > .95) run.events.push({ cue: 'surfrun' })
    // A giant is most of the way there already. Any more and the next hazard is a blur.
    this.floor = (23 + 12 * this.streak) * run.gear ** .6
    this.fade = 15
    this.until = run.distance + (run.smash!.pattern === 'rainbow' ? 37 : 23)
  }

  pace(run: Run, normal: number) {
    if (this.charged && !this.upcomingCrest(run, 68)) this.charged = false
    if (run.distance >= this.until || run.nearCollapse || run.nearWell || run.swing || run.y || run.dragging) {
      this.streak = this.until = 0
      return normal
    }
    const weight = Math.min(1, (this.until - run.distance) / this.fade)
    this.streak = Math.min(this.streak, weight)
    return normal + weight * Math.max(0, this.floor - normal)
  }

  get carrying() { return this.until > 0 || this.charged || this.loaded || this.soaring }

  // On a loaded jump the fruit and the feet follow the same raised arc.
  fruitHeight(item: Thing) {
    return item.lift + (this.loaded && item.lift > 0 ? this.lift : 0)
  }
}
