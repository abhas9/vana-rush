import { bridge, clamp, edge, openingGate, type Run } from './run.ts'
import { chargeMs, type Cargo } from './cargo.ts'

export type Scheme = 'tilt' | 'touch' | 'buttons'
type MotionAPI = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> }
const preference = 'vana.controls.1'
const lessons = 'vana.lessons.1'

// Project gravity onto the screen's right edge, not the device's portrait X axis.
function roll(beta: number, gamma: number) {
  const rad = Math.PI / 180
  // Mobile WebKit can report the display's native angle rather than the phone's.
  const angle = window.orientation ?? screen.orientation?.angle ?? 0
  const sideways = angle % 180 ? Math.sin(beta * rad) : Math.cos(beta * rad) * Math.sin(gamma * rad)
  return Math.asin(sideways) / rad * (angle === 180 || angle === 270 || angle === -90 ? -1 : 1)
}

export class MobileControls {
  readonly canTilt = window.isSecureContext && typeof DeviceOrientationEvent !== 'undefined'
  scheme: Scheme = this.canTilt ? 'tilt' : 'touch'
  sensitivity = 'Normal'
  private granted = false
  private center?: number
  private tilt = 0
  private target?: number
  private fingers = new Map<number, {
    x: number; y: number; start: number; dragging: boolean; down: number; flight?: number
    load?: ReturnType<Cargo['ready']>; rally?: Cargo['rally']
  }>()
  private learned = new Set<string>()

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
    this.center ??= angle
    const delta = angle - this.center
    const range = this.sensitivity === 'Quick' ? 8 : this.sensitivity === 'Gentle' ? 18 : 12
    this.tilt = Math.sign(delta) * clamp((Math.abs(delta) - 2.5) / range, 0, 1)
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
    this.center = this.target = undefined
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
    this.fingers.set(e.pointerId, {
      x: e.clientX, y: e.clientY, start: run.x, dragging: false, down: e.timeStamp,
      flight: run.y ? run.tailTap?.takeoff : run.lines?.takeoff,
      // A thumb can start charging just before the cart enters tap range.
      load: run.cargo?.ready(run, 39), rally: run.cargo?.rally,
    })
  }

  move(e: PointerEvent, run: Run) {
    const finger = this.fingers.get(e.pointerId)
    if (!finger) return
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y
    if (dx * dx + dy * dy > 16 * 16) finger.flight = undefined
    if (!this.gestures || e.pointerType === 'mouse') {
      if (Math.abs(dx) > 9) finger.flight = undefined
      return
    }
    if (!finger.dragging && Math.abs(dy) >= 22 && Math.abs(dy) > 1.25 * Math.abs(dx)) {
      this.fingers.delete(e.pointerId)
      if (dy < 0) run.jump(false)
      else run.swipeDown()
    } else if (this.scheme === 'touch' && (finger.dragging || (Math.abs(dx) > 9 && Math.abs(dx) > 1.25 * Math.abs(dy)))) {
      finger.dragging = true
      finger.flight = undefined
      const width = clamp(innerWidth * 0.26, 86, 125)
      this.target = clamp(finger.start + dx * edge / width, -edge, edge)
    }
  }

  release(e: PointerEvent, run: Run) {
    this.move(e, run)
    const finger = this.fingers.get(e.pointerId)
    if (finger?.flight !== undefined) {
      const ms = e.timeStamp - finger.down
      if (finger.flight === -1 && ms >= chargeMs) {
        // A hold cannot migrate to a new cart after a hazard or timeout.
        if (finger.load && finger.load === run.cargo?.ready(run) && (!finger.rally || finger.rally === run.cargo.rally)) {
          run.tap(-1, true)
        }
      } else if (finger.flight === -1 || ms <= 300) run.tap(finger.flight)
    }
    this.end(e.pointerId)
  }

  charged(run: Run, now: number) {
    if (!run.cargo || run.y || !this.fingers.size) return false
    const load = run.cargo.rally?.load ?? run.cargo.shortcutCart(run)
    if (!load) return false
    for (const finger of this.fingers.values()) {
      if (finger.flight === -1 && finger.load === load && now - finger.down >= chargeMs) return true
    }
    return false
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
