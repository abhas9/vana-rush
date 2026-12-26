import type { Thing } from './run'

export const question = 'Tera dost kuen mein koodega, toh tu bhi koodega?'
export const wells = [
  { s: 48, x: 1, radius: 2.25, left: 5.05, right: 4.55 },
  { s: 166, x: -1.15, radius: 2.4, left: 4.3, right: 3.7 },
  { s: 291, x: 0, radius: 2.85, left: 4.45, right: 4.45 },
]
export const wagon = { s: 263, x: -2.65 }
export const milestoneBell = 348
export const firstGate = 61
export const bridgeHalf = 1.55
export type Fate = 'well' | 'khai' | 'clear'
type Move = 'jump' | 'tilt' | 'jugaad'
// Keep the ford, bridge, and landing zones clear. The chute trades its bridge
// for the second well; the market ends with the timber trick.
export function recurringWell(lap: number) {
  return [2, 0, 0, 1][lap % 4]
}

export type Invite = {
  index: number
  lap?: number
  fate: Fate
  hide: number
  reply?: { fate: Fate; hide: number }
}

// Fixed, versioned challenges. No player text, identifiers or sensor samples in URLs.
export function parseInvite(hash: string, hideCount: number): Invite | undefined {
  const m = /^#kuan\/[12]\/([1-9]\d{0,8})\/(well|khai|clear)\/(\d)(?:\/(well|khai|clear)\/(\d))?$/.exec(hash)
  if (!m || +m[3] >= hideCount || (m[5] && +m[5] >= hideCount)) return
  const number = +m[1]
  if (hash.startsWith('#kuan/1/') && number > wells.length) return
  const lap = Math.max(0, number - wells.length)
  const reply = m[4] ? { fate: m[4] as Fate, hide: +m[5] } : undefined
  return { index: lap ? recurringWell(lap) : number - 1, lap, fate: m[2] as Fate, hide: +m[3], reply }
}

// The shader samples this same boundary at each row of the road mesh.
export function safeWidth(s: number, x: number) {
  for (const well of wells) {
    const d = Math.abs(s - well.s)
    if (d < 22) {
      const t = Math.max(0, (d - 5) / 17)
      const width = x < 0 ? well.left : well.right
      return width + (5.6 - width) * t * t * (3 - 2 * t)
    }
  }
  return 5.6
}

export class Kuan {
  readonly invite?: Invite
  readonly start: number
  readonly finish: number
  index: number
  readonly lap: number
  passed?: Move
  fate?: Fate
  built = false
  friendHide = 0
  grazed = false
  private crossed?: Move

  constructor(invite?: Invite, lap = invite?.lap ?? 0) {
    this.invite = invite
    this.lap = lap
    this.index = invite?.index ?? (lap ? recurringWell(lap) : 0)
    this.start = wells[this.index].s - 48
    this.finish = invite ? wells[this.index].s + 14 : Infinity
  }

  get rescue() { return this.invite?.fate === 'well' }
  get well() { return wells[this.index] }
  get number() { return this.lap ? wells.length + this.lap : this.index + 1 }
  falling(t: number) { return (this.fate === 'well' || this.fate === 'khai') && t < .31 }

  get caption() {
    if (this.fate === 'khai') return 'Kuen se toh bach gaya tha.'
    if (this.fate === 'well') return this.rescue ? 'Mummy, link usne bheja tha.' : 'Koi hai upar?'
    if (this.rescue) return 'Haath chhote the. Poonch kaam aa gayi.'
    return 'Bach gaya!'
  }

  get outcome() {
    if (this.fate === 'khai') return 'Lost to the khai'
    if (this.fate === 'well') return this.rescue ? 'Both in the well' : 'In the well'
    if (this.rescue) return 'Tail rescue'
    return 'Dare cleared'
  }

  link(hide: number) {
    const path = `#kuan/${this.lap ? 2 : 1}/${this.number}`
    const sender = this.invite ? `/${this.invite.fate}/${this.invite.hide}` : ''
    return `${path}${sender}/${this.fate}/${hide}`
  }

  // Test the support under the feet, never the snout or the tail. Coordinates
  // are relative to the actual circular mouth, not a box spanning the lane.
  check(s: number, x: number, y: number, lateral: number) {
    const well = this.well
    const dz = s - well.s
    const grounded = y === 0
    if (Math.abs(dz) < 22 && grounded && Math.abs(x) > safeWidth(s, x)) this.fate = 'khai'
    else if (Math.abs(dz) <= well.radius + 0.55) {
      const distance = Math.hypot(lateral, dz)
      const supported = this.built && Math.abs(lateral) <= bridgeHalf
      if (grounded && distance < well.radius && !supported) this.fate = 'well'
      else if (grounded && !supported && distance < well.radius + 0.45) this.grazed = true
      if (dz >= 0 && !this.crossed) this.crossed = !grounded ? 'jump' : supported ? 'jugaad' : 'tilt'
    }
    if (this.fate) return
    if (dz >= 7 && this.crossed) this.passed = this.crossed
    if (dz >= 22 && !this.lap && !this.invite && this.index < wells.length - 1) {
      this.crossed = undefined
      this.passed = undefined
      this.index++
      this.grazed = false
    }
    if (s >= this.finish) this.fate = 'clear'
  }

  course() {
    const items: Thing[] = []
    function place(kind: Thing['kind'], s: number, x: number, half: number) {
      items.push({ kind, s, x, half, lift: 0, used: false })
    }
    function trail(points: number[][]) {
      for (const [s, x] of points) place('mango', s, x, 1)
    }
    trail([[8, 0], [15, -.3], [22, -.9], [28, -1.6], [34, -2.3], [40, -2.8], [46, -2.9], [52, -2.8], [58, -2.3]])
    place('gate', firstGate, -1.8, 2.6)
    place('cart', 90, -1.38, 1.67)
    place('cane', 105, -.66, 1.2)
    place('cane', 120, .85, 1.2)
    trail([[126, .2], [132, .7], [138, 1.15], [144, 1.8], [150, 2.4], [156, 2.55], [162, 2.55],
      [168, 2.45], [174, 2.1], [180, 1.1], [186, 0]])
    place('gate', 191, 0, 2.87)
    place('stall', 208, 1.6, 1.85)
    place('jars', 218, -1.1, 1.35)
    place('gate', 234, -1, 2.87)
    trail([[246, -.55], [252, -1.4], [258, -2.35], [270, -2.3], [276, -3.26], [283, -3.65],
      [290, -3.65], [297, -3.6], [305, -2.65], [312, -1.2]])
    place('wagon', wagon.s, wagon.x, 1.65)
    place('gate', 320, 0, 2.87)
    trail([[326, .45], [331, 0], [336, -.45], [341, 0]])
    if (!this.invite) {
      place('moon', 108, -3.72, .76)
      place('crown', 225, 3.4, .94)
      place('blessing', 210, 0, 4.9)
    }
    return items.filter(o => o.s > this.start + 3 && o.s < this.finish).sort((a, b) => a.s - b.s)
  }
}
