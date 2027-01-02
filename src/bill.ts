import { looks } from './biome.ts'
import { chapters, levelsPerChapter } from './safar.ts'
import type { Run, Thing } from './run.ts'

// What he broke and what it costs, in rupees. The prices are invented.
const goods = {
  clay: ['matke', 150], melon: ['tarbooz', 80], flowers: ['gende ki tokri', 350], water: ['paani ki tanki', 6500],
  wood: ['lakdi ke crate', 900], bamboo: ['bamboo', 300], gulal: ['gulal', 200], jars: ['martabaan', 900],
  gate: ['barricade', 12000], cart: ['bailgaadi', 35000], barrow: ['thele', 18000], stall: ['dukaan', 75000],
  tower: ['matka tower', 15000], wagon: ['lakdi ki gaadi', 45000], stack: ['lakdi ka dher', 30000],
  tuk: ['auto', 240000], ambassador: ['purani gaadi', 180000], truck: ['truck', 450000], boat: ['naav', 120000],
  paan: ['paan ki dukaan', 60000], divider: ['divider', 25000], stone: ['patthar', 15000],
  low: ['kaante', 22000], arch: ['gantry', 350000], murga: ['murgon ki dry-cleaning', 500],
  bench: ['bench', 2500], stumps: ['stump', 600], chairs: ['kursiyan', 4800], charpai: ['charpai', 3500], scarecrow: ['bijuka', 900], pump: ['handpump', 14000],
  brazier: ['tandoor', 9000], table: ['mez', 2200], stop: ['buffer', 28000], drums: ['drum', 3600], hay: ['bhoose ka dher', 12000], logs: ['lakdi ke latthe', 16000],
  rack: ['machhli ka jaal', 7500], wheel: ['rahat', 55000], board: ['scoreboard', 40000], signal: ['signal', 65000], lights: ['jhaalar', 8500], pillar: ['khambha', 48000],
  gateway: ['phoolon ka gate', 32000], tanker: ['paani ka tower', 1_80_000], tent: ['shamiana', 90000], stage: ['stage', 1_10_000], archway: ['purani mehraab', 1_50_000],
  shutter: ['paani ka phaatak', 1_20_000], coach: ['rail ka dibba', 6_00_000],
  flyover: ['flyover', 25_00_000], toll: ['toll plaza', 27_00_000], sluice: ['flood gate', 29_00_000],
  gantry: ['signal gantry', 31_00_000], hall: ['market hall', 33_00_000], rockfall: ['chattaan', 35_00_000],
} as const
export type Good = keyof typeof goods
export const landmarks = ['flyover', 'toll', 'sluice', 'gantry', 'hall', 'rockfall'] as const
export type Landmark = typeof landmarks[number]
const pieceOf = [1, 1.4, 1.9, 2.5, 3.2]

export function landmarkPrice(level: number) {
  return goods[landmarks[Math.floor(level / levelsPerChapter)]][1] * pieceOf[level % levelsPerChapter]
}

// As it is written on the bill.
export function landmarkName(level: number) { return goods[landmarks[Math.floor(level / levelsPerChapter)]][0] }

export function vehicleAt(run: Run, s: number) {
  return chapters[run.chapter].id === 'highway' ? 'truck' : s % 2 || run.level === 2 ? 'tuk' : 'ambassador'
}

function name(run: Run, o: Thing): Good | undefined {
  if (o.vehicle) return vehicleAt(run, o.s)
  if (o.kind === 'rock') return (run.safar ? looks[chapters[run.chapter].id].skins.rock ?? 'stone' : 'stone') as Good
  if (o.kind === 'pots') return 'clay'
  if (o.kind === 'cane') return 'bamboo'
  return Object.hasOwn(goods, o.kind) ? o.kind as Good : undefined
}

export interface BillLine { label: string; count: number; cost: number; part?: number }

export class Bill {
  total = 0
  // How much of the landmark came down, 0 to 1.
  part = 0
  combos = 0
  flair = 0
  private readonly counts = new Map<Good, number>()
  private before?: { total: number; combos: number; flair: number; counts: [Good, number][] }

  add(good: Good | undefined, count = 1) {
    if (!good) return
    this.counts.set(good, (this.counts.get(good) ?? 0) + count)
    this.total += goods[good][1] * count
  }

  static valid(saved: ReturnType<Bill['save']>) {
    return Array.isArray(saved?.counts) && Number.isSafeInteger(saved.combos) && saved.combos >= 0 && Number.isSafeInteger(saved.flair) && saved.flair >= 0 &&
      saved.counts.every(row => Array.isArray(row) && Object.hasOwn(goods, row[0]) && Number.isSafeInteger(row[1]) && row[1] > 0)
  }
  save() { return { counts: [...this.counts], combos: this.combos, flair: this.flair } }
  load(saved?: ReturnType<Bill['save']>) {
    if (!saved) return
    for (const [good, count] of saved.counts) this.add(good, count)
    this.combos = saved.combos
    this.flair = saved.flair
    this.total += saved.flair
  }

  read(run: Run) {
    for (const { cue, item, piece, at = 0 } of run.events) {
      if (cue === 'combo' && at) {
        const cost = 12_000 + 3_000 * Math.min(40, at)
        this.combos++
        this.flair += cost
        this.total += cost
      }
      if (piece) this.add(piece.kind)
      else if (cue === 'fowl') { if (!run.arrived) this.add('murga', at) }
      else if (cue === 'smash') this.add('gate')
      // A red obstacle he bounced off isn't on the bill. One he outgrew is.
      else if (cue === 'break' && item && (!item.deflected || item.gold)) this.add(name(run, item))
    }
  }

  // A fight he loses never happened, combos and all.
  hold() { this.before = { total: this.total, combos: this.combos, flair: this.flair, counts: [...this.counts] } }
  forget() {
    if (!this.before) return
    const { counts, ...rest } = this.before
    Object.assign(this, rest)
    this.counts.clear()
    for (const [good, count] of counts) this.counts.set(good, count)
  }

  // The crowd at the end is charged once, and only if he wins.
  crowd(count: number) { this.add('murga', count) }

  landmark(level: number, part: number) {
    this.part = part
    this.total += Math.round(landmarkPrice(level) * part / 1000) * 1000
  }

  lines(level: number, most = 7): BillLine[] {
    const rows: BillLine[] = [...this.counts].map(([good, count]) => ({ label: goods[good][0], count, cost: goods[good][1] * count }))
    if (this.combos) rows.push({ label: this.combos > 1 ? 'combos' : 'combo', count: this.combos, cost: this.flair })
    rows.sort((a, b) => b.cost - a.cost)
    const shown = rows.slice(0, rows.length > most ? most - 1 : most)
    const rest = rows.slice(shown.length)
    if (rest.length) shown.push({ label: 'baaki sab', count: rest.reduce((n, r) => n + r.count, 0), cost: rest.reduce((n, r) => n + r.cost, 0) })
    if (this.part) {
      const cost = Math.round(landmarkPrice(level) * this.part / 1000) * 1000
      shown.push({ label: goods[landmarks[Math.floor(level / levelsPerChapter)]][0], count: 1, cost, part: this.part })
    }
    return shown
  }
}

const digits = new Intl.NumberFormat('en-IN')
export function rupees(n: number) { return `₹${digits.format(Math.round(n))}` }
export function shortRupees(n: number) {
  return n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(1)} lakh` : rupees(n)
}

// A bill someone was dared to beat, from the link it was shared with.
export interface Dare { level: number; total: number }

export function parseDare(hash: string, levels: number): Dare | undefined {
  const [kind, version, level, total] = hash.slice(1).split('/')
  const index = Number(level) - 1, amount = Number(total)
  if (kind !== 'bill' || version !== '1' || !Number.isInteger(index) || index < 0 || index >= levels) return
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1e10) return
  return { level: index, total: amount }
}
