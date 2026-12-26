import { indiaDay } from './kuan'
import type { Run } from './run'

export const collections = [
  { name: 'Bach ke', reward: 'Brass card frame', stamps: [
    'Steer around a well', 'Jump over a well', 'Clear the first three without a save',
  ] },
  { name: 'Tod phod', reward: 'Marigold impacts', stamps: [
    'Trigger a wheel combo', 'Land a tidal stomp', 'Clear the log jam',
  ] },
  { name: 'Ustaad', reward: 'Ceremonial bucket', stamps: [
    'Cross on the timber bridge', 'Jump the gold shortcut cleanly', 'Clear a well as Titan',
  ] },
]
const names = collections.flatMap(set => set.stamps)
const key = 'vana.passport.1'

export class Passport {
  private stamps = 0
  private lesson: 'new' | 'pending' | 'used' = 'new'
  private days = new Set<string>()
  private misses = new Map<number, number>()
  earned = ''
  seen = false

  constructor() {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? '{}')
      if (Number.isInteger(data.stamps) && data.stamps >= 0 && data.stamps < 512) this.stamps = data.stamps
      if (data.lesson === 'pending' || data.lesson === 'used') this.lesson = data.lesson
      this.seen = data.seen === true
      if (Array.isArray(data.days)) for (const day of data.days) {
        if (typeof day === 'string' && /^20\d\d-\d\d-\d\d$/.test(day)) this.days.add(day)
      }
    } catch { /* Keep the passport in memory if storage is unavailable. */ }
  }

  private save() {
    try {
      localStorage.setItem(key, JSON.stringify({
        stamps: this.stamps, lesson: this.lesson, seen: this.seen, days: [...this.days],
      }))
    } catch { /* Session only. */ }
  }

  has(i: number) { return !!(this.stamps & (1 << i)) }
  unlocked(set: number) { return ((this.stamps >> (3 * set)) & 7) === 7 }
  get next() { return names.find((_, i) => !this.has(i)) }
  get pending() { return this.lesson === 'pending' }
  get today() { return this.days.has(indiaDay()) }
  get dailyCount() { return this.days.size }
  canPractise(number: number) { return (this.misses.get(number) ?? 0) >= 2 }

  start(run: Run) {
    this.earned = ''
    run.petals = this.unlocked(1)
    run.ceremonial = this.unlocked(2)
    if (this.pending && run.endless && !run.continuedFrom) {
      run.jugaad = 'ready'
      this.lesson = 'used'
      this.save()
    }
  }

  finish(run: Run) {
    const k = run.kuan!
    if (run.endless && k.fate === 'well' && this.lesson === 'new') this.lesson = 'pending'
    if (run.endless && k.fate !== 'clear') this.misses.set(k.number, (this.misses.get(k.number) ?? 0) + 1)
    const day = k.invite?.day
    if (day && day === indiaDay() && k.fate === 'clear' && !k.missed) this.days.add(day)
    this.save()
  }

  sawEnding() {
    if (this.seen) return
    this.seen = true
    this.save()
  }

  private stamp(i: number) {
    if (this.has(i)) return
    this.stamps |= 1 << i
    const set = Math.floor(i / 3)
    if (this.unlocked(set)) this.earned = `Unlocked: ${collections[set].reward}`
    else if (!this.earned.startsWith('Unlocked:')) this.earned = `Stamped: ${names[i]}`
    this.save()
  }

  update(run: Run) {
    if (!run.endless || run.continuedFrom || !run.events.length) return
    for (const { cue } of run.events) {
      if (cue === 'cascade') this.stamp(3)
      if (cue === 'shatter') this.stamp(run.terrain === 'steps' ? 4 : 5)
      if (cue === 'shortcut' && !run.fork?.deflected) this.stamp(7)
      if (cue !== 'pass') continue
      const k = run.kuan!
      if (k.passed === 'tilt') this.stamp(0)
      if (k.passed === 'jump' && !k.flewWide) this.stamp(1)
      if (k.number === 3 && run.safeTime === run.time) this.stamp(2)
      if (k.passed === 'bridge') this.stamp(6)
      if (run.titan) this.stamp(8)
    }
    run.petals = this.unlocked(1)
    run.ceremonial = this.unlocked(2)
  }
}
