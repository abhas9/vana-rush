import { titanTime, type Run } from './run'

export const hides = [
  { name: 'Shivalik', need: 0, base: 0xb2632f, accent: 0xffad46 },
  { name: 'Obsidian Rex', need: 1, base: 0x22223c, accent: 0xb68aff },
  { name: 'Monsoon Rex', need: 2, base: 0x12213c, accent: 0x56e1cf },
  { name: 'Golden Maharaja', need: 3, base: 0x421920, accent: 0xffc858 },
  { name: 'Firestorm Rex', need: 5, base: 0x241e24, accent: 0xff6416 },
  { name: 'Celestial Rex', need: 'grapes' as const, base: 0x16143d, accent: 0x89fafe },
  { name: 'Samay Rex', need: 'safar' as const, base: 0x0d2b33, accent: 0xffc46b },
  { name: 'Palash Rex', need: 'stars' as const, stars: 12, base: 0x45162c, accent: 0xff8825 },
  { name: 'Neel Rex', need: 'stars' as const, stars: 45, base: 0x052c41, accent: 0x40ffdf },
  { name: 'Surya Rex', need: 'stars' as const, stars: 90, base: 0x651638, accent: 0xffdb64 },
]
export const celestial = hides.findIndex(hide => hide.need === 'grapes')

const goals = [
  { name: 'Smash 15 objects in one run', target: 15 },
  { name: 'Run 30s without a hit', target: 30 },
  { name: 'Stomp 3 cart axles across runs', target: 3 },
  { name: 'Reach 1,000 m in one run', target: 1000 },
  { name: 'Survive 60 seconds', target: titanTime },
]

const storageKey = 'vana.trials.1'

export class Trials {
  private progress = goals.map(() => 0)
  private dirty = false
  selected = 0
  earned = 0
  newHide = ''
  private wished = false
  private home = false

  constructor(best: number, public safarStars = 0, home = false) {
    this.home = home
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
      goals.forEach(({ target }, i) => {
        const value = saved?.progress?.[i]
        if (Number.isInteger(value) && value >= 0 && value <= target) this.progress[i] = value
      })
      this.wished = saved?.wished === true
      this.home ||= saved?.home === true
      if (Number.isInteger(saved?.selected) && this.unlocked(saved.selected)) this.selected = saved.selected
    } catch { /* Private browsing: retain rewards in this session. */ }
    if (best > 0) this.advance(3, Math.floor(best))
  }

  get completed() {
    let n = 0
    for (let i = 0; i < goals.length; i++) if (this.progress[i] >= goals[i].target) n++
    return n
  }
  get total() { return goals.length }
  get active() {
    return goals.map((goal, i) => ({ ...goal, value: this.progress[i] }))
      .filter(goal => goal.value < goal.target).slice(0, 3)
  }

  private advance(i: number, value: number) {
    if (this.progress[i] >= goals[i].target || value <= this.progress[i]) return
    this.progress[i] = Math.min(goals[i].target, value)
    this.dirty = true
  }

  update(run: Run) {
    const before = this.completed
    if (before === goals.length) return
    this.advance(0, run.wrecked + run.crushed)
    this.advance(1, Math.floor(run.safeTime))
    if (run.events.some(e => e.cue === 'axle')) {
      this.advance(2, this.progress[2] + 1)
      this.save()
    }
    this.advance(3, Math.floor(run.distance))
    this.advance(4, Math.floor(run.time))
    const after = this.completed
    if (after === before) return
    this.earned += after - before
    for (const hide of hides) if (typeof hide.need === 'number' && hide.need > before && hide.need <= after) this.newHide = hide.name
    this.save()
  }

  grantWish() {
    if (this.wished) return
    this.wished = true
    this.dirty = true
    this.save()
  }

  grantJourney() {
    if (this.home) return
    this.home = true
    this.dirty = true
    this.save()
  }

  unlocked(i: number) {
    const hide = hides[i]
    if (!hide) return false
    if (hide.need === 'stars') return this.safarStars >= hide.stars
    return hide.need === 'grapes' ? this.wished : hide.need === 'safar' ? this.home : hide.need <= this.completed
  }

  equip(i: number) {
    if (!this.unlocked(i)) return
    this.selected = i
    this.dirty = true
    this.save()
  }

  save() {
    if (!this.dirty) return
    try {
      localStorage.setItem(storageKey, JSON.stringify({ progress: this.progress, selected: this.selected, wished: this.wished, home: this.home }))
      this.dirty = false
    } catch { /* Keep playing when storage is blocked. */ }
  }
}
