import { bridge, clamp, edge, openingGate, type Run } from './run.ts'

export type Scheme = 'tilt' | 'touch' | 'buttons'
type MotionAPI = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> }
const preference = 'vana.controls.1'
const lessons = 'vana.lessons.1'
export const holdMs = 190
export const heavyMs = 240

// Project gravity onto the screen's right edge, not the device's portrait X axis.
function roll(beta: number, gamma: number) {
  const rad = Math.PI / 180
  // Mobile WebKit can report the display's native angle rather than the phone's.
  const angle = window.orientation ?? screen.orientation?.angle ?? 0
  const sideways = angle % 180 ? Math.sin(beta * rad) : Math.cos(beta * rad) * Math.sin(gamma * rad)
  return Math.asin(sideways) / rad * (angle === 180 || angle === 270 || angle === -90 ? -1 : 1)
}

type Way = 'up' | 'down' | 'left' | 'right'
interface Finger {
  x: number
  y: number
  start: number
  down: number
  dragging: boolean
  // Sideways is a tail whip, unless this is the thumb that steers.
  free: boolean
  held: boolean
  rush: boolean
  // The last swipe, so one thumb can string them together without lifting.
  swiped?: Way
  swipedAt: number
  // How far that swipe got before the thumb turned back.
  turn: { t: number; x: number; y: number }
  // Where it is now.
  at: { x: number; y: number }
  trail: { t: number; x: number; y: number }[]
}

export class MobileControls {
  readonly canTilt = window.isSecureContext && typeof DeviceOrientationEvent !== 'undefined'
  scheme: Scheme = this.canTilt ? 'tilt' : 'touch'
  sensitivity = 'Normal'
  private granted = false
  private center?: number
  private smooth?: number
  private heard = 0
  private tilt = 0
  private target?: number
  private fingers = new Map<number, Finger>()
  private learned = new Set<string>()
  // What part of an open field is under a point on the screen.
  locate?: (x: number, y: number) => { x: number; d: number } | undefined

  constructor() {
    try {
      const saved = localStorage.getItem(preference)
      if (saved === 'buttons' || saved === 'touch') this.scheme = saved
      const tilt = localStorage.getItem('vana.sensitivity')
      if (tilt === 'Gentle' || tilt === 'Quick') this.sensitivity = tilt
      const savedLessons = localStorage.getItem(lessons)
      if (savedLessons) this.learned = new Set(savedLessons.split(','))
    } catch { /* Keep controls and lessons in memory. */ }
  }

  get gestures() { return this.scheme !== 'buttons' }
  get steering() { return this.scheme === 'tilt' ? 'Tilt' : 'Drag' }
  get needsTutorial() { return !this.learned.has('tutorial') }
  get rushing() {
    for (const finger of this.fingers.values()) if (finger.rush) return true
    return false
  }

  setSensitivity(value: string) {
    this.sensitivity = value
    try { localStorage.setItem('vana.sensitivity', value) } catch { /* Session only. */ }
  }

  finishTutorial() {
    this.learn('tutorial', `${this.scheme}-start`, 'jump', 'duck', 'stomp')
  }

  resetHints() {
    for (const key of this.learned) if (key !== 'tutorial') this.learned.delete(key)
    this.saveLessons()
  }

  releaseDrag() {
    this.target = undefined
    this.fingers.clear()
  }

  select(scheme: Scheme) {
    this.scheme = scheme
    try { localStorage.setItem(preference, scheme) } catch { /* Session only. */ }
  }

  private orient = (event: DeviceOrientationEvent) => {
    const { beta, gamma } = event
    if (beta == null || gamma == null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return
    const angle = roll(beta, gamma)
    // A tap jolts the phone. Take that out without adding lag you can feel.
    const dt = clamp((event.timeStamp - this.heard) / 1000, 0, .1)
    this.heard = event.timeStamp
    this.smooth = this.smooth === undefined ? angle : this.smooth + (angle - this.smooth) * (1 - Math.exp(-dt / .028))
    this.center ??= angle
    const range = this.sensitivity === 'Quick' ? 8 : this.sensitivity === 'Gentle' ? 18 : 12
    // Leaning past full lock drags the centre along, so turning back answers
    // at once instead of unwinding the extra lean first.
    const lock = range + 4.5
    this.center = clamp(this.center, this.smooth - lock, this.smooth + lock)
    const delta = this.smooth - this.center
    // Hands drift. Follow them slowly while he is running straight.
    if (Math.abs(delta) < 4) this.center += delta * (1 - Math.exp(-dt / 5))
    const lean = clamp((Math.abs(delta) - 1.8) / range, 0, 1)
    this.tilt = Math.sign(delta) * lean ** 1.15
  }

  async enableTilt() {
    try {
      const api = DeviceOrientationEvent as MotionAPI
      if (!this.granted && api.requestPermission) {
        if (await api.requestPermission() !== 'granted') return false
        this.granted = true
      }
      // Some browsers expose the API but never deliver a usable sample.
      return await new Promise<boolean>(resolve => {
        const calibrate = (event: DeviceOrientationEvent) => {
          this.orient(event)
          if (this.center === undefined) return
          clearTimeout(timer)
          window.removeEventListener('deviceorientation', calibrate)
          window.addEventListener('deviceorientation', this.orient)
          resolve(true)
        }
        const timer = window.setTimeout(() => {
          window.removeEventListener('deviceorientation', calibrate)
          resolve(false)
        }, 1200)
        window.addEventListener('deviceorientation', calibrate)
      })
    } catch { return false }
  }

  reset() {
    window.removeEventListener('deviceorientation', this.orient)
    this.center = this.smooth = this.target = undefined
    this.tilt = 0
    this.fingers.clear()
  }

  direction(run: Run) {
    if (this.scheme === 'tilt') return this.tilt
    if (this.target == null) return 0
    // Follow the drag destination even after a quick flick, braking before overshoot.
    const gap = this.target - run.x - run.vx * 0.065
    return Math.abs(gap) < 0.06 ? 0 : clamp(gap / 0.7, -1, 1)
  }

  begin(e: PointerEvent, run: Run) {
    // In Touch the first thumb steers and the second one fights. At the landmark there is nothing to steer.
    const free = !!run.fight && (e.pointerType === 'mouse' || this.scheme !== 'touch' || run.arrived || [...this.fingers.values()].some(f => f.dragging))
    this.fingers.set(e.pointerId, {
      x: e.clientX, y: e.clientY, start: run.x, down: e.timeStamp, dragging: false, free,
      held: false, rush: false, swipedAt: -Infinity, turn: { t: 0, x: 0, y: 0 }, at: { x: e.clientX, y: e.clientY }, trail: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    })
    run.tap(run.y ? run.tailTap?.takeoff : run.lines?.takeoff)
  }

  move(e: PointerEvent, run: Run) {
    const finger = this.fingers.get(e.pointerId), mouse = e.pointerType === 'mouse'
    if (!finger || (mouse ? !run.fight : !this.gestures)) return
    finger.at = { x: e.clientX, y: e.clientY }
    if (run.field) return this.roam(finger, e, run, mouse)
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y
    const steers = this.scheme === 'touch' && !finger.free && !mouse
    // The press has already bitten. Its first swipe turns that bite into something bigger.
    const first = !finger.swiped
    if (!finger.dragging && this.swipe(finger, e, dx, dy, steers, mouse)) {
      if (finger.swiped === 'up') run.jump(false, first)
      else if (finger.swiped === 'down') run.swipeDown(first)
      else run.swipe(finger.swiped === 'left' ? -1 : 1, first)
    } else if (steers && !finger.swiped && (finger.dragging || (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)))) {
      finger.dragging = true
      const width = clamp(innerWidth * 0.26, 86, 125)
      this.target = clamp(finger.start + dx * edge / width, -edge, edge)
    }
  }

  // Out in the open a swipe goes exactly where it points, and it has to be quick:
  // a thumb that wanders is being followed, not obeyed.
  private roam(finger: Finger, e: PointerEvent, run: Run, mouse: boolean) {
    const { trail } = finger, now = e.timeStamp, again = !!finger.swiped || finger.rush
    trail.push({ t: now, x: e.clientX, y: e.clientY })
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift()
    const from = again ? trail[0] : { t: finger.down, x: finger.x, y: finger.y }, dx = e.clientX - from.x, dy = e.clientY - from.y, far = Math.hypot(dx, dy)
    if (far < (mouse ? 44 : again ? 34 : 22) || far / Math.max(16, now - from.t) < (again ? .8 : .2) || now - finger.swipedAt < 130) return
    const way: Way = Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down', first = !again
    // The tail end of the same swipe.
    if (way === finger.swiped && now - finger.swipedAt < 260) return
    finger.swiped = way
    finger.swipedAt = now
    trail.length = 0
    trail.push({ t: now, x: e.clientX, y: e.clientY })
    run.field!.aimed = { x: dx, d: -dy, at: run.time }
    if (way === 'up') run.jump(false, first)
    else if (way === 'down') run.swipeDown(first)
    else run.swipe(way === 'left' ? -1 : 1, first)
  }

  // The first swipe of a touch only needs distance. After that the thumb is
  // still down, so it has to be a flick: drifting back to rest isn't a stomp.
  private swipe(finger: Finger, e: PointerEvent, dx: number, dy: number, steers: boolean, mouse: boolean) {
    const { trail } = finger, now = e.timeStamp
    trail.push({ t: now, x: e.clientX, y: e.clientY })
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift()
    const again = !!finger.swiped
    if (again) {
      // Measure from where the thumb turned round, so a fast scribble counts every stroke.
      const { turn, swiped } = finger, x = e.clientX - turn.x, y = e.clientY - turn.y
      if ((swiped === 'left' ? -x : swiped === 'right' ? x : swiped === 'up' ? -y : y) >= 0) finger.turn = { t: now, x: e.clientX, y: e.clientY }
      const from = finger.free && now - finger.turn.t < 170 ? finger.turn : trail[0]
      dx = e.clientX - from.x
      dy = e.clientY - from.y
      if (now - finger.swipedAt < 45 || Math.hypot(dx, dy) / Math.max(16, now - from.t) < .42) return false
    }
    // Jumping and ducking keep him alive, so a sloppy diagonal is always one of those.
    const upright = (again && !finger.free) || Math.abs(dy) >= Math.abs(dx) * (steers ? 1.1 : .7)
    let way: Way
    if (upright) {
      // A mouse wanders while it clicks. It has keys for these.
      if (mouse) return false
      if (again) {
        // A thumb hooks back after a flick. Don't turn the end of a jump into a Stomp.
        const flick = e.clientY - trail[0].y
        if (now - finger.swipedAt < 110 || Math.abs(flick) < 24 || Math.abs(flick) / Math.max(16, now - trail[0].t) < .42) return false
      } else if (Math.abs(dy) < 18) return false
      way = dy < 0 ? 'up' : 'down'
    } else {
      if (!finger.free || Math.abs(dx) < (mouse ? 44 : again ? 26 : 22)) return false
      // A thumb resting on Rush creeps sideways. That isn't a whip either.
      if (!again && now - finger.down > 380 && Math.abs(e.clientX - trail[0].x) / Math.max(16, now - trail[0].t) < .42) return false
      way = dx < 0 ? 'left' : 'right'
    }
    // The tail end of the same swipe.
    if (way === finger.swiped && now - finger.swipedAt < 240) return false
    finger.swiped = way
    finger.swipedAt = now
    finger.turn = { t: now, x: e.clientX, y: e.clientY }
    trail.length = 0
    trail.push({ t: now, x: e.clientX, y: e.clientY })
    return true
  }

  // Once per frame: a thumb that stays down is a Rush, and a headbutt at the end of a string.
  tick(run: Run, now: number) {
    const { field } = run
    // With buttons the stick walks him, and a thumb on it isn't pointing at anywhere.
    if (field && !this.gestures) {
      if (run.finale!.state === 'mob') field.goal = undefined
      return
    }
    if (field && run.finale!.state === 'mob') {
      let to: { x: number; d: number } | undefined
      for (const finger of this.fingers.values()) {
        if (now - finger.down < holdMs || now - finger.swipedAt < 200) continue
        finger.rush = true
        to = this.locate?.(finger.at.x, finger.at.y)
        if (finger.held || finger.swiped || !to || now - finger.down < heavyMs) continue
        finger.held = true
        field.aimed = { x: to.x - run.x, d: to.d - run.distance, at: run.time }
        run.hold()
      }
      if (to) field.ran++
      field.goal = to
      return
    }
    if (!this.gestures) return
    for (const finger of this.fingers.values()) {
      const age = now - finger.down
      if (age >= holdMs && !finger.dragging) finger.rush = true
      if (finger.held || age < heavyMs || finger.dragging || finger.swiped) continue
      finger.held = true
      run.hold()
    }
  }

  release(e: PointerEvent, run: Run) {
    this.move(e, run)
    this.end(e.pointerId)
  }

  end(id: number, cancelled = false) {
    if (cancelled && this.fingers.get(id)?.dragging) this.target = undefined
    this.fingers.delete(id)
  }

  private learn(...keys: string[]) {
    if (keys.every(key => this.learned.has(key))) return
    for (const key of keys) this.learned.add(key)
    this.saveLessons()
  }

  private saveLessons() {
    try { localStorage.setItem(lessons, [...this.learned].join(',')) } catch { /* Session only. */ }
  }

  lesson(run: Run, move: string | undefined, proximity: number, duckNow: boolean) {
    const start = `${this.scheme}-start`, wall = `${this.scheme}-wall`, fork = `${this.scheme}-fork`
    const steer = this.scheme === 'tilt' ? 'tilt' : 'drag'
    if (run.distance < openingGate) {
      if (Math.abs(this.direction(run)) > 0.25) this.learn(start)
      if (!this.learned.has(start)) return steer
    }
    if (!run.lap && move === 'left' && !this.learned.has(wall)) {
      if (run.x > -2.65) return `${steer}-left`
      this.learn(wall)
      this.learn(start)
    }
    if (run.launched && !this.learned.has('stomp')) {
      if (run.diving) this.learn('stomp')
      else if (run.onTarget) return 'stomp'
    }
    if (move === 'duck' && duckNow && !this.learned.has('duck')) {
      if (run.autoDuck) this.learn('duck')
      else return 'duck'
    }
    if ((move === 'jump' || move === 'leap') && proximity < 0.71 && !this.learned.has('jump')) {
      if (run.y) this.learn('jump')
      else return 'jump'
    }
    if (run.fork && run.at >= bridge.entry - 30 && run.at < bridge.exit && !this.learned.has(fork)) {
      const choosing = Math.abs(run.x) >= bridge.split && run.vx * Math.sign(run.x) > 1
      if (!run.fork.deflected && (run.fork.used || choosing)) this.learn(fork)
      else if (!run.fork.used && move === 'choose') return `${steer}-fork`
    }
  }
}
