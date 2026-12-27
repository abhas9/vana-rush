import { axle, clamp, length, Run, screens, step, type Thing } from './run.ts'
import { levels } from './levels.ts'

export const moves = ['steer', 'jump', 'duck', 'stomp', 'rush'] as const
const opening = { ...levels[0].sections[0], ramp: true }

// A practice lap of Ring Road. It ends on the same seam where the timed run
// begins, but its pickups, clock and events never enter the player's run.
export class Tutorial extends Run {
  completed = 0
  readonly levelOne = Run.journey()
  private requested = false
  private held = 0

  constructor() {
    super(0)
    this.safar = true
    this.kuan = undefined
    this.things = []
    this.next = this.levelOne.things
    const place = (kind: Thing['kind'], s: number, x: number, half: number, lift = 0) => {
      const item = { kind, s, x, half, lift, used: false }
      this.things.push(item)
      return item
    }
    for (const [s, x] of [[4, -.3], [7, -1], [10, -2], [13, -2.5], [16, -2], [19, -1]]) place('mango', s, x, 1)
    for (let i = 0; i < 5; i++) place('guava', 24 + i * 3, 0, 1, 2 * Math.sin(i * Math.PI / 4))
    place('low', 31, 0, 5.9)
    place('arch', 54, 0, 5.9)
    this.cart = place('cart', axle, 0, 1.67)
    for (const s of screens) place('cane', s, 0, 1.2)
    for (const s of [155, 185, 215, 250, 285, 320]) {
      place('gate', s, 0, 3)
      for (const offset of [7, 14, 21]) place('mango', s + offset, 0, 1)
    }
    this.things.sort((a, b) => a.s - b.s)
  }

  override get segment() { return opening }
  override get chasing() { return false }
  override get levelEnd() { return length - 1 }

  get prompt() {
    const move = moves[this.completed]
    if (move === 'jump' && this.distance < 16) return
    if (move === 'duck' && (this.y || this.distance < 40)) return
    if (move === 'stomp' && (!this.launched || this.diving)) return
    if (move === 'rush' && this.distance < 130) return
    return move
  }

  override get timeScale() {
    const move = this.prompt
    if (!move || this.requested) return 1
    if (move === 'steer' || move === 'rush') return .65
    return .36
  }

  override jump() { if (this.prompt === 'jump') this.requested = true }
  override stomp() { if (this.prompt === 'stomp' || this.prompt === 'duck') this.requested = true }
  override swipeDown() { this.stomp() }

  override step(steer: number, down: boolean, sprint = false): undefined {
    this.events.length = 0
    if (this.finished) return
    const move = this.prompt
    const s = this.distance
    // Buffer early gestures. If the player needs longer, hold at the useful
    // takeoff / impact frame instead of letting the obstacle pass or killing Rex.
    if (move === 'steer' && steer < -.2) this.requested = true
    if (move === 'duck' && down) this.requested = true
    const ready = move === 'steer' ? s >= 9 : move === 'jump' ? s >= 22 :
      move === 'duck' ? s >= 45 : move === 'stomp' && this.onTarget
    if (ready) {
      if (!this.requested) return
      if (move === 'jump') super.jump()
      if (move === 'duck') super.swipeDown()
      if (move === 'stomp') super.stomp()
      if (move !== 'stomp') this.completed++
      this.requested = false
    }
    if (move === 'rush') {
      this.held = sprint ? this.held + 1 : 0
      if (this.held * step >= .35) this.completed++
      else if (s >= 142) return
    }
    // Leave space for a full jump, and line up the cart and first Rush gate.
    if (s < 56) this.speed = 14
    const target = s < 16 ? -2.4 : 0
    const align = clamp((target - this.x - .065 * this.vx) / .7, -1, 1)
    const free = this.completed === moves.length && s > 155 && s < 325
    const steering = move === 'steer' && !this.requested ? Math.min(0, steer) : free ? steer : align
    super.step(steering, false, sprint && (move === 'rush' || this.completed === moves.length))
    if (this.events.some(e => e.cue === 'axle')) this.completed++
  }
}
