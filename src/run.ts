import { firstGate, Kuan, milestoneBell, raastaEnd, recurringWell, wagon, type Invite, type Move, type Raasta } from './kuan.ts'
import { chapterAt, profileFor, timeGate } from './safar.ts'
import { finishDistance, lapsPerLevel, levelLength, levels, levelsPerChapter, segmentAt } from './levels.ts'
import { SmashLane, type Piece } from './smash.ts'
import { Cargo, type Reach, type Sweep } from './cargo.ts'
import { Fight, type Blow, type Combo } from './fight.ts'
import { TailLines, type TailCue, type TailTap } from './tailLines.ts'
import { Udaan } from './udaan.ts'
import { Bill } from './bill.ts'
import { Finale } from './finale.ts'
import { Flock } from './flock.ts'
import type { Field, Mess } from './maidan.ts'
import { Growth } from './growth.ts'

export const step = 1 / 60
export const length = 360
export const edge = 4.9
export const threshold = 3
export const apex = 9
export const titanTime = 60
export const apexSize = 2.5
export const titanSize = 3.2
const chaseStart = 15
export const bridge = { entry: 148, gap: 169, exit: 191, split: 1.22, lane: 3.35 }
export const maxLead = 14
export const approachLead = 9
export const warningLead = 5
export const recoveryTime = 2
export const ford = 108
export const surface = -0.51
export const torches = [55, 110, 143, 215, 323, 347]
export const riverLamps = Array.from({ length: 12 }, (_, i) => ford - 11 + i * 2)
export const diyas = [1, 4, 27, 29, 31, 33, 35, ...riverLamps, 135, 138, 141, 220, 223, 226, 253, 256, 259, 325, 328, 331, 352]
export const lampX = 5.44
export const lip = 66
export const axle = 90
// Absolute metres, lateral target, month and gift. The route is identical on every attempt.
export const grapes = [
  [11, 0, 'January', 'First roar'],
  [55, -3, 'February', 'Giant stomp'],
  [124, 0, 'March', 'Fruit magnet'],
  [166, 3, 'April', 'Sun crown'],
  [244, -2, 'May', 'Second chance'],
  [298, 3, 'June', 'Monsoon'],
  [346, -2.5, 'July', 'Lantern flight'],
  [416, -3, 'August', 'River reversal'],
  [482, 0, 'September', 'Bridge guard'],
  [585, -2, 'October', 'Titan'],
  [646, 3, 'November', 'Thunder roar'],
  [687, 0, 'December', 'Midnight'],
] as const
export const rampWidth = 3.55
export const screens = [105, 120]
const ridgeGate = 56
const fordGate = 124

// Assign each 500 m target to the nearest clear ridge or ford, never the split
// or a red combo. Only the second return climb has a clear run-out after 307 m.
export function checkpointAt(lap: number) {
  if (lap === 2) return 318
  if (!lap || lap === 3) return 0
  const middle = lap * length + (ridgeGate + fordGate) / 2
  const offset = Math.round(middle / 500) * 500 - middle
  if (Math.abs(offset) > length / 2) return 0
  return offset < 0 ? ridgeGate : fordGate
}

const firstWall = 48
export const openingGate = 17
const guardWindow = 120
export const terraces = [194, 215, 236]
export const pool = 256
export const chute = { wagon: 201, fences: [218, 233], lip: 239, stack: 258 }
export type Terrain = 'ridge' | 'hills' | 'steps' | 'chute' | 'market'
const landscapes: Terrain[] = ['market', 'hills', 'steps', 'chute']
export function landscape(lap: number): Terrain {
  return lap ? landscapes[lap % landscapes.length] : 'ridge'
}
const openingPots = 23
const rushGate = 155
const rushScreen = 164
export const echoes = [0.48, 0.81, 1.14, 1.78]
const altars = [132, 184, 244]
const fordAltar = 119
const tau = Math.PI * 2
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
function ease(x: number) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

// Once he is in the open there is no road, so there is nothing to bend.
let straight: number | undefined
export function straighten(x?: number) { straight = x }

export function bend(s: number) {
  if (straight !== undefined) return straight
  const at = (s % length + length) % length
  const turn = clamp((at - 141) / 56, 0, 1)
  return 8.6 * Math.sin(s * tau / 180) - 2.2 * Math.sin(s * tau / 90) + 5.6 * Math.sin(turn * Math.PI) ** 2
}

export function grade(s: number) {
  const ridge = 7.65 * (1 - ease((s - 40) / 56) + ease((s - 289) / 71))
  return ridge + 1.64 * Math.sin(s * tau / 120) - 0.94 * Math.cos(s * tau / 180)
}

// The ford, checkpoint landings and lap seam stay at the same height on every route.
export function relief(s: number, x: number, terrain: Terrain) {
  if (terrain === 'ridge' || s <= 128 || s >= 306) return 0
  const rise = ease((s - 128) / 64)
  const exit = 1 - ease((s - 266) / 40)
  if (terrain === 'hills' || terrain === 'market') {
    return rise * exit * (2.2 + 2.9 * Math.cos((s - 188) * tau / 95))
  }
  let height = 7.25
  if (terrain === 'steps') {
    for (const lip of terraces) height -= 2.8 * ease((s - lip) / 8)
  } else {
    height -= 10 * ease((s - 192) / 73)
    height += clamp(x, -6, 6) * 0.14 * Math.sin((s - 195) * tau / 72) * ease((s - 192) / 20)
  }
  return (height - grade(s)) * rise * exit
}

// Only the journey's roads do this: crests, dips and banked bends between the fixed set pieces. The ramp,
// the ford, the stream, the log run and the lap seam keep the heights their physics were tuned on. Laps that
// already roll get only a touch more, and so does the last stretch, where jumps and ducks come in pairs.
export function swell(s: number, x: number, terrain: Terrain, approach = 1) {
  const span = (a: number, b: number, c: number, d: number) => ease((s - a) / (b - a)) * (1 - ease((s - c) / (d - c)))
  const staged = terrain === 'steps' || terrain === 'chute'
  const first = approach * span(3, 17, 34, 51), bridge = span(128, 143, 178, 192), last = span(306, 317, 338, 356)
  const middle = staged ? 0 : span(194, 207, 284, 302)
  const crest = .95 * first * Math.sin((s - 3) * tau / 32) + 1.35 * bridge * Math.sin((s - 128) * tau / 46)
    + (terrain === 'ridge' ? 2.1 : .32) * middle * Math.sin((s - 194) * tau / 54)
    + .42 * last * Math.sin((s - 306) * tau / 46)
  let bank = .085 * (first + bridge + middle + last) * Math.sin(s * tau / 60)
  for (const well of [48, 166, 291]) bank *= 1 - Math.exp(-(((s - well) / 8) ** 2))
  return crest + bank * clamp(x, -6, 6)
}

export function ground(s: number, x: number) {
  s = (s % length + length) % length
  const ramp = ease((s - lip + 8) / 8) * (1 - ease((s - lip) / 6))
  const rise = 1.37 * ramp * ease((rampWidth + 1 - Math.abs(x)) / 1.55)
  const hill = grade(s) + rise + 0.038 * Math.sin(s * tau / 90) * x - 0.006 * x * x
  const d = Math.abs(s - ford)
  const bank = clamp((17 - d) / 6, 0, 1)
  const bed = surface - 0.19 + 0.003 * x * x + 0.25 * clamp((d - 7) / 4, 0, 1)
  return hill + (bed - hill) * bank * bank * (3 - 2 * bank)
}

export function heading(s: number) {
  return -Math.atan((bend(s + 0.25) - bend(s - 0.25)) * 2)
}

export function wet(s: number) {
  return clamp((11 - Math.abs(s % length - ford)) / 4, 0, 1)
}

export const powers = {
  lotus: { name: 'Lotus', effect: 'Fruit pull', color: '#ff8ec8' },
  wind: { name: 'Wind', effect: 'Longer sprint', color: '#78f4ff' },
  guard: { name: 'Guard', effect: 'Obstacle shield', color: '#b3fb80' },
}
export type Power = keyof typeof powers
export type Secret = 'moon' | 'crown'
type Prop = 'pots' | 'cane' | 'cart' | 'stall' | 'tower' | 'wagon' | 'stack' | 'jars' | 'barrow'
type Kind = 'fork' | 'gap' | 'collapse' | Prop | 'gate' | 'rock' | 'low' | 'arch' | 'brush' | 'mango' | 'guava' | 'grape' | 'blessing' | 'tape' | Secret
export function breakable(kind: Kind): kind is Prop {
  return kind === 'pots' || kind === 'cane' || kind === 'cart' || kind === 'stall' ||
    kind === 'tower' || kind === 'wagon' || kind === 'stack' || kind === 'jars' || kind === 'barrow'
}
export interface Thing {
  kind: Kind
  s: number
  x: number
  half: number
  lift: number
  used: boolean
  deflected?: boolean
  // Cracked and glowing once Rex is big enough to smash it.
  gold?: boolean
  // He has already swung at it, and it goes as he gets there.
  struck?: boolean
  // Knocked into the air, and then gone to pieces somewhere else.
  tossed?: 'up' | 'gone'
  // Hung too high to matter until he is a giant.
  high?: boolean
  looms?: boolean
  sliding?: boolean
  train?: boolean
  vehicle?: boolean
  rack?: number
  fan?: boolean
  month?: number
}
export type Cue = 'bite' | 'smash' | 'jump' | 'duck' | 'land' | 'grow' | 'crash' | 'rustle' | 'step'
  | 'launch' | 'dive' | 'stomp' | 'break' | 'axle' | 'roll' | 'cascade' | 'glide'
  | 'roar' | 'chime' | 'surge' | 'splinters' | 'shortcut' | 'rumble' | 'warning'
  | 'shield' | 'bound' | 'splash' | 'timber' | 'tumble' | 'shatter'
  | 'span' | 'pass' | 'graze' | 'milestone' | 'jugaad' | 'swing' | 'pail' | 'market'
  | 'perfect' | 'power' | 'route' | 'chain' | 'burst'
  | 'sprint' | 'blessing' | 'blocked' | 'torch' | 'lantern' | 'finish' | 'minute' | 'wish' | 'miss' | 'chapter' | 'tape' | 'slip' | Secret
  | 'tail' | 'clearBeam' | 'sweep' | 'snap' | 'udaan' | 'surfrun' | 'gild' | 'loom' | 'ram' | 'pound' | 'topple' | 'through' | 'meteor'
  | 'combo' | 'toss' | 'juggle' | 'slam'
  | 'wreck' | 'fell' | 'flood' | 'charge' | 'reveal' | 'fowl' | 'bump' | 'splat' | 'crack' | 'zap' | 'six' | 'crowd' | 'flap' | 'boss' | 'carried' | 'hush' | 'billed'
export type Event = { cue: Cue; item?: Thing; power?: Power; side?: number; at?: number; bell?: number; piece?: Piece; tail?: TailCue; direct?: boolean; sweep?: Sweep; blow?: Blow; combo?: Combo; lift?: number; heavy?: boolean; mess?: Mess; boss?: 'enter' | 'land' | 'wind' | 'strike' | 'miss' | 'down' }

// This is the only obstacle classification, shared by collision, signs and HUD.
export function action(o: Thing) {
  if (o.gold) return 'smash'
  // Wires and girders only concern a giant. Growth marks them as he gets there.
  if (o.high && !o.looms) return
  switch (o.kind) {
    case 'gate': return 'smash'
    case 'rock': return o.x > 0 ? 'left' : 'right'
    case 'low': return 'jump'
    case 'arch': return 'duck'
    case 'fork': return 'choose'
    case 'gap': return 'leap'
    case 'collapse': return 'escape'
  }
}

// Sliding walls settle before even a Titan's nose can reach them.
export function obstacleX(o: Thing, ahead: number) {
  if (o.train) return o.x + Math.sign(o.x) * 10 * ease((ahead - 18) / 48)
  return o.sliding ? o.x + Math.sign(o.x) * 3.35 * ease((ahead - 22) / 27) : o.x
}

function isHazard(o: Thing) {
  const move = action(o)
  return move && move !== 'smash'
}

export function bridgeEdge(s: number, wide = false) {
  const split = wide ? bridge.split * ease((s - bridge.entry) / 12) : bridge.split
  return split + 1.25 * ease((s - bridge.entry) / 10) * ease((bridge.exit - s) / 10)
}

export function obstacleYaw(s: number) {
  return heading(s) * 0.35
}

// Project the moving head and chest into the same rotated frame as the barricade.
function contact(o: Thing, s: number, x: number, vx: number, size: number, forward: number) {
  const yaw = heading(s) - vx * 0.024
  const angle = obstacleYaw(o.s)
  const side = bend(s) + x - bend(o.s) - obstacleX(o, o.s - s) - Math.sin(yaw) * forward * size
  const gap = o.s - s - Math.cos(yaw) * forward * size
  return [side * Math.cos(angle) - gap * Math.sin(angle), gap * Math.cos(angle) + side * Math.sin(angle)]
}

// Clip a step to the time interval spent inside each expanded slab. Infinity means a miss.
function sweep(a: number[], b: number[], width: number, depth: number) {
  let start = 0, end = 1
  for (let i = 0; i < 2; i++) {
    const radius = i ? depth : width
    const delta = b[i] - a[i]
    if (Math.abs(delta) < 1e-8) {
      if (Math.abs(a[i]) > radius) return Infinity
      continue
    }
    const from = (-radius - a[i]) / delta, to = (radius - a[i]) / delta
    start = Math.max(start, Math.min(from, to))
    end = Math.min(end, Math.max(from, to))
  }
  return start <= end ? start : Infinity
}

function course(lap: number, seed: number, start = 0, story = false) {
  const objects: Thing[] = []
  const terrain = story ? 'ridge' : landscape(lap)
  const descent = terrain === 'chute' || terrain === 'steps'
  // The pair sits 299 m into the lap. Budget the quickest approach before introducing it.
  const approach = start + 8
  const late = ease((approach - guardWindow) / 30)
  const pair = approach >= 90
  function place(kind: Kind, s: number, x: number, half: number, lift = 0) {
    // The opening wall is visible from the previous lap; its motion must not change on the seam.
    objects.push({ kind, s, x, half, lift, used: false, sliding: kind === 'rock' && lap >= 5 })
  }
  // Keep the opening readable. Later encounters vary within spaced, solvable slots.
  const pattern = Math.imul((lap + 1) ^ Math.imul(seed + 1, 2654435761), 1597334677) >>> 0
  const sign = lap && (pattern & 0x40000) ? -1 : 1
  const fastSide = pattern & 0x200000 ? 1 : -1
  const turn = lap && (pattern & 0x8000000) ? -1 : 1
  const wall = lap ? firstWall + (pattern % 7) - 3 : firstWall
  const first = !lap ? 205 : (story ? 207 : 212) + (pattern >>> 5) % 7
  const second = lap ? 268 + (pattern >>> 9) % 8 : 276
  const third = !lap ? 311 : pair ? 299 : (story ? 301 : 309) + (pattern >>> 13) % 7
  const jumpFirst = lap > 0 && !!(pattern & 0x20000000)
  const opening = lap === 1 || lap === 3 || lap === 5 || lap >= 12
  const firstJump = lap === 1 || (opening && !jumpFirst)
  function obstacle(s: number, jump: boolean) {
    place(jump ? 'low' : 'arch', s, 0, 5.9)
  }
  if (opening) obstacle(10 + (pattern >>> 16) % 7, firstJump)
  else if (lap) place('gate', 10 + (pattern >>> 16) % 7, 0, 2.87)
  else place('gate', openingGate, 0, 2.87)
  place('pots', openingPots, -1.1 * sign, 0.95)
  place('cane', 34, -3.1 * sign, 1.18)
  place('rock', wall, 1.42 * sign, 2.26)
  const cartX = lap ? -2.15 * sign : -1.38
  place('pots', 77, cartX, 1.1)
  place('pots', 81, cartX - 1.47 * sign, 0.84)
  place('cart', axle, cartX, 1.67)
  place('cane', screens[0], cartX * 0.48, 1.2)
  place('cane', screens[1], 0.85 * sign, 1.2)
  place('pots', 74, 4.14 * sign, 0.82)
  place('pots', 95, 4.05 * sign, 0.82)
  if (lap) {
    place('fork', bridge.entry, fastSide * bridge.lane, !story && lap === 1 ? 0 : bridge.split)
    place('gap', bridge.gap, fastSide * bridge.lane, 2.3)
    place('gate', 157, fastSide * bridge.lane, 1.45)
    place('cane', 180, fastSide * bridge.lane, 1.2)
    place('pots', 174, -fastSide * bridge.lane, 0.93)
  } else {
    place('gate', rushGate, 0, 2.87)
    place('cane', rushScreen, 0, 1.2)
    place('gate', 173, 3, 1.55)
  }
  if (terrain === 'ridge') {
    obstacle(first, jumpFirst)
    place('gate', 231, 0, 2.87)
    place('cane', 235, -2.9 * turn, 1.2)
    place('pots', 230, -1.2 * turn, 0.9)
    place('pots', 259, 3.5 * turn, 0.92)
    place('rock', second, -2.32 * turn, 2.26)
    place('pots', 288, 3.15 * turn, 0.95)
    place('cane', 293, 1.2 * turn, 0.98)
  } else {
    place('jars', 135, -fastSide * 2.9, 1.25)
    place('cane', 163, -fastSide * bridge.lane, 1.15)
    if (terrain === 'steps') {
      for (const [i, s] of terraces.entries()) {
        place('pots', s + 16, i === 1 ? -turn * 2 : turn * 2, 1.15)
        line(s + 1, s + 15, i === 0 ? 0 : (i === 1 ? 2 : -2) * turn, (i === 1 ? -2 : 2) * turn, 5, true)
      }
      for (const x of [-3.9, -1, 1.6, 4]) place('jars', pool + Math.abs(x), x, 1)
      place('tower', 267, 3 * turn, 1.6)
    } else if (terrain === 'chute') {
      place('wagon', chute.wagon, 0, 2.6)
      for (const s of chute.fences) {
        for (const x of [-3, 0, 3]) place('cane', s, x, 1.2)
      }
      for (const x of [-3.1, 0, 3.1]) place('stack', chute.stack, x, 1.5)
      line(193, chute.wagon, 0, 0, 3)
      line(208, 234, 0, 1.8 * turn, 6)
      line(chute.lip, chute.stack, 1.8 * turn, 0, 5, true)
    } else if (terrain === 'market') {
      for (const [i, s] of [195, 219, 243, 267].entries()) {
        const side = i % 2 ? -turn : turn
        place('stall', s, side * 2.75, 1.85)
        place(i % 2 ? 'tower' : 'jars', s + 5, -side * 2.7, 1.55)
        place('gate', s + 14, 0, 2.87)
        line(s, s + 14, 2.75 * side, 0, 4)
      }
    } else {
      // No uphill jumps into the steep back of the hill. Keep the second cue
      // on the climb a duck, with clear track between it and the sliding wall.
      const jump = late > 0.5 || jumpFirst
      place('barrow', 184, -fastSide * bridge.lane, 1.6)
      place('stall', 194, fastSide * 2.8, 1.85)
      obstacle(first, jump)
      if (late > 0.5) obstacle(first + 36, false)
      else place('gate', 246, 0, 2.87)
      place('tower', 238, -3 * turn, 1.4)
      place('rock', second, -2.32 * turn, 2.26)
      line(first - 6, first + 6, 0, 1.2 * turn, 4, jump)
      line(second - 17, second + 1, 0, 3.5 * turn, 5)
    }
    if (descent) place('gate', 279, 0, 2.87)
    if (terrain === 'hills' && !pair) place('gate', 292, 0, 2.87)
    place('pots', 286, 2.8 * turn, 1.12)
    place('cane', 288, -2.8 * turn, 1.18)
  }
  // The first pair is duck then jump, 54 m apart even at full speed.
  const jump = pair && late < 0.5 ? false : !jumpFirst
  obstacle(third, jump)
  if (pair) obstacle(third + Math.round(54 - late * (jump ? 19 : 25)), !jump)
  else place('gate', 335, 0, 2.87)
  if (!pair || late > 0.8) place('gate', 354, -3 * sign, 1.55)
  if (!story && lap && !pair) place('stall', 346, 2.8 * sign, 1.8)
  for (const s of lap ? [fordAltar] : altars) place('blessing', s, 0, edge)
  place('moon', ford, -3.72, 0.76)
  place('crown', 225, 3.4, 0.94)
  function line(start: number, end: number, from: number, to: number, count: number, high = false) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1)
      place(high || i === count - 1 ? 'guava' : 'mango', start + t * (end - start),
        from + (to - from) * t, 1.04, high ? 1.6 * Math.sin(Math.PI * t) : 0)
    }
  }
  line(4, 12, 0, -0.45, 3, firstJump)
  line(20, 28, 0, -0.9 * sign, 3)
  line(32, 49, -1.75 * sign, -3.35 * sign, 4)
  line(53, 64, -3.35 * sign, cartX, 4)
  line(68, 97, -4.28 * sign, -4.18 * sign, 6)
  for (const [i, lift] of [4.3, 6.9, 8, 8.55, 8, 6.1, 3.8].entries()) {
    place('guava', 73 + i * 4.5, cartX + (1.45 + i * 0.53) * sign, 1, lift)
  }
  line(108, 127, 2.3 * sign, 3.42 * sign, 5)
  if (lap) {
    const fast = fastSide * bridge.lane
    line(134, 150, fast * 0.45, fast, 5)
    line(154, 182, fast, fast, 10, true)
    line(139, 180, -fast, -fast, 4)
  } else {
    line(138, 151, 1.8, 0, 4)
    line(159, 171, 0.3, 3.18, 4)
  }
  if (terrain === 'ridge') {
    if (jumpFirst) line(first - 6, first + 6, -1, 0.3, 5, true)
    else line(first - 15, first - 9, 1.8, 1, 2)
    line(214, 227, 0.4, 1.54 * sign, 4)
    line(234, 247, 0, 2.75 * turn, 4)
    line(second - 16, second + 2, 0.4, 3.45 * turn, 5)
  }
  line(283, 295, 3.32 * turn, 0.1, 3)
  line(third - 6, third + 6, 0, 0, 5, jump)
  line(324, 332, 0, -0.5 * sign, 3)
  line(339, 351, 0.1, -3 * sign, 4)
  for (let i = 0; i < 33; i++) {
    const s = 7.5 + i * 10.7
    if (lap && s >= bridge.entry && s < bridge.exit) continue
    if (objects.every(o => Math.abs(s - o.s) > 2.6 || o.kind === 'mango' || o.kind === 'guava')) {
      place('brush', s, Math.sin(i * 2.67) * 3.23, 1.18)
    }
  }
  const sorted = objects.sort((a, b) => a.s - b.s)
  if (story || !lap) return sorted
  const slot = recurringWell(lap)
  if (!slot) {
    // Keep the wall's index: existing 56 m and 318 m saves refer to pickups by index.
    for (const o of sorted) {
      // Leave the bell and the fourth well visible instead of demanding an immediate jump.
      if (lap === 1 && o.kind === 'low' && o.s < 20) o.kind = 'guava'
      if (o.s === wall && o.kind === 'rock') {
        o.kind = 'mango'
        o.sliding = false
      }
      if (o.s >= 32 && o.s <= 54 && (o.kind === 'mango' || o.kind === 'guava')) {
        o.x = -Math.min(3.25, 1.7 + (o.s - 32) * .12)
      }
    }
    return sorted
  }
  const startWell = slot === 1 ? 126 : 250
  const endWell = slot === 1 ? 188 : 320
  const segment = new Kuan().course().filter(o => o.s >= startWell && o.s <= endWell)
  if (terrain === 'market') {
    for (let i = 0; i < 5; i++) {
      segment.push({ kind: 'pots', s: 303 + i * 3, x: i % 2 ? 2.7 : -2.7, half: 1.1, lift: 0, used: false })
    }
  }
  return sorted.filter(o => o.s < startWell || o.s > endWell).concat(segment).sort((a, b) => a.s - b.s)
}

function midnightCourse(lap: number) {
  const start = lap * length
  const things = course(lap, 0, 0, true).filter(o => {
    if (o.kind === 'blessing' || o.kind === 'moon' || o.kind === 'crown') return false
    if (o.kind !== 'guava' && o.kind !== 'mango') return true
    return !grapes.some(([s]) => Math.abs(start + o.s - s) < 10)
  })
  grapes.forEach(([distance, x], month) => {
    const s = distance - start
    if (s >= 0 && s < length) things.push({ kind: 'grape', s, x, month, half: 1.95, lift: 0, used: false })
  })
  return things.sort((a, b) => a.s - b.s)
}

// Remove what only a reflex could beat: walls that slide, and walls right behind a duck or a jump.
function fair(things: Thing[]) {
  for (const o of things) o.sliding = false
  return things.filter(wall => wall.kind !== 'rock' ||
    !things.some(o => (o.kind === 'arch' || o.kind === 'low') && o.s < wall.s && wall.s - o.s < 34))
}

// The daily route's second lap, with a clear run to the line.
function raastaCourse({ profile, seed }: Raasta) {
  return fair(course(profile, seed)).filter(o => o.s < 338 || !isHazard(o))
}

export function journeyCourse(lap: number) {
  const { well, ramp, feature, side, beats, profile, blessing } = segmentAt(lap)!
  const terrain = landscape(profile), stage = lap % lapsPerLevel
  const things: Thing[] = []
  function place(kind: Kind, s: number, x: number, half: number, lift = 0) {
    const item: Thing = { kind, s, x, half, lift, used: false }
    things.push(item)
    return item
  }
  function trail(start: number, end: number, a: number, b: number, high = 0) {
    const n = Math.ceil((end - start) / 5)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      place(high || i === n ? 'guava' : 'mango', start + (end - start) * t, a + (b - a) * t,
        1, high * Math.sin(t * Math.PI))
    }
  }
  // A loaded stall starts a directional chain, unlike loose pots.
  function rack(kind: 'stall' | 'barrow', s: number, x: number, fan = false) {
    const head = place(kind, s, x, 1.7)
    head.rack = s
    head.fan = fan
    for (let i = 1; i <= 4; i++) {
      const spread = (i - 2.5) * 1.85
      const pot = fan ? place('pots', s + 7 + i * 2, x * .48 + spread, .72) :
        place('pots', s + i * 4, x * (1 - i * .27), .9)
      pot.rack = s
      pot.fan = fan
    }
  }
  for (const [kind, s, x = 0] of beats) {
    switch (kind) {
      case 'jump':
        place('low', s, 0, 5.9)
        trail(s - 10, s + 11, -1.4 * side, 1.4 * side, 2)
        break
      case 'duck': place('arch', s, 0, 5.9); break
      case 'high': place('arch', s, 0, 5.9).high = true; break
      case 'wall': case 'train': {
        const wall = place('rock', s, x, 2.26)
        wall.sliding = false
        if (kind === 'train') wall.train = true
        trail(s - 22, s + 2, 0, -Math.sign(x) * 3.6)
        break
      }
      case 'gate': place('gate', s, x, 2.87); break
      case 'car': place('barrow', s, x, 1.7).vehicle = true; break
      case 'rack': case 'stall': rack(kind === 'rack' ? 'barrow' : kind, s, x); break
      case 'fan': rack('barrow', s, x, true); break
      case 'pots': case 'tower': place(kind, s, x, 1.36); break
      case 'fruit': trail(s - 16, s + 13, -3 * side, 3 * side); break
      case 'sweep':
        trail(s - 22, s, 0, x)
        trail(s + 4, s + 22, x, 0)
        if (feature !== 'market') trail(s - 10, s + 10, -1.3 * Math.sign(x), -1.3 * Math.sign(x))
        break
    }
  }
  trail(6, 21, 0, side * .8)
  if (well === 0) trail(26, 56, -1, -3.2)
  if (well === 1) trail(134, 180, 1, 2.96)
  if (well === 2) {
    place('wagon', wagon.s, wagon.x, 1.65)
    trail(241, 263, 0, wagon.x)
    trail(273, 299, -3.35, -3.7)
    for (let i = 0; i < 5; i++) place('pots', 303 + i * 3, i % 2 ? 2.7 : -2.7, 1.1)
  }
  if (ramp) {
    const lane = -side * (stage % 2 ? 2.1 : 1.3)
    place('cart', axle, lane, 1.67)
    place('cane', screens[0], lane * .48, 1.2)
    place('cane', screens[1], side * .85, 1.2)
    trail(57, 65, lane, lane)
    trail(72, 110, lane, 2 * side, 7.9)
    trail(71, 97, side * 4.1, side * 4.1)
    place('moon', ford, -3.72, .76)
  } else if (!beats.some(([k, s]) => (k === 'jump' || k === 'sweep' || k === 'train' || k === 'wall') && s < 110)) {
    trail(62, 92, 2 * side, -2 * side)
  }
  if (['roof', 'flyover', 'truck', 'rail', 'canyon', 'river'].includes(feature)) {
    const fast = side * bridge.lane
    place('fork', bridge.entry, fast, feature === 'canyon' || feature === 'rail' ? bridge.split : 0)
    place('gap', bridge.gap, fast, 2.3)
    place('gate', 156, fast, 1.48)
    trail(133, 151, side * .8, fast)
    trail(155, 184, fast, fast, 2.25)
    trail(135, 179, -side, -fast)
  }
  if (terrain === 'steps') {
    terraces.forEach((s, i) => {
      const lane = (i % 2 ? -2 : 2) * side
      place('pots', s + 14, lane, 1.1)
      trail(s + 1, s + 14, -lane, lane, 1.6)
    })
    for (const x of [-4, -1.5, 1.5, 4]) place('jars', pool + Math.abs(x), x, 1)
  } else if (terrain === 'chute') {
    place('wagon', chute.wagon, 0, 2.6)
    for (const s of chute.fences) for (const x of [-3, 0, 3]) place('cane', s, x, 1.2)
    for (const x of [-3, 0, 3]) place('stack', chute.stack, x, 1.5)
    trail(192, 202, 0, 0)
    trail(209, 234, 0, 1.7 * side)
    trail(chute.lip, chute.stack, 1.7 * side, 0, 4)
  } else if (terrain !== 'market' && !beats.some(([k, s]) => s > 190 && (k === 'jump' || k === 'train' || k === 'wall'))) {
    trail(219, 239, side * 2.75, 0)
  }
  if (stage % 3 === 1) place('crown', 224, 3.4, .94)
  if (stage === 2 && Math.floor(lap / lapsPerLevel) % levelsPerChapter === 2) {
    place('tape', 25, well === 0 ? -2.5 : side * 1.35, 1.6)
  }
  place('blessing', blessing, 0, edge)
  trail(335, 352, -side * 2.3, 0)
  const finale = stage === lapsPerLevel - 1
  return things.filter(o => !(finale && o.s >= 315)).sort((a, b) => a.s - b.s)
}

export class Run {
  readonly routeSeed: number
  safar = false
  era: 'now' | 'past' = 'now'
  tapes = 0
  level = 0
  score = 0
  combo = 1
  bestCombo = 1
  perfect = 0
  powerTime = 0
  routeOpen = false
  private powerReady = 0
  private streakAt = -10
  private skillProgress = 0
  private battered: { item: Thing; at: number }[] = []
  private reactions: { front: number; end: number; rack?: number; hit?: boolean; direct?: boolean }[] = []
  litTo = 0
  smash?: SmashLane
  cargo?: Cargo
  fight?: Fight
  udaan?: Udaan
  growth?: Growth
  bill?: Bill
  finale?: Finale
  flock?: Flock
  // The open ground at the end of a level. From here `distance` and `x` are simply where he is.
  field?: Field
  private clearedAt = 0
  lines?: TailLines
  raasta?: Raasta
  // How each well was passed, for the daily goals.
  readonly crossings = { steered: 0, jumped: 0, bridged: 0, right: 0 }
  continuedFrom = 0
  marker = 0
  kuan?: Kuan = new Kuan()
  things = this.kuan!.course()
  next: Thing[]
  fork?: Thing
  cart = this.things.find(o => o.kind === 'cart')!
  readonly events: Event[] = []
  readonly ranks = { lotus: 0, wind: 0, guard: 0 }
  private deck: Power[] = ['lotus', 'wind', 'guard']
  energy = 1
  sprinting = false
  exhausted = false
  moonlight = 0
  crowned = false
  guarded = 0
  jugaad: 'empty' | 'ready' | 'spent' = 'empty'
  swing?: { start: number; x: number; end: number }
  bucketTime = 0
  lastMove?: { number: number; move: Move }
  petals = false
  ceremonial = false
  private lastSave = 0
  private guardReady = 0
  private refill = false
  private lapStart = 0
  lead = maxLead
  private caughtTicks = 0
  branch = 0
  private shortcut = 0
  private heldDuck = 0
  private duckUntil = 0
  starter = false
  teachingTurn = false
  newYear = false
  months = 0
  bells = 0
  picked = 0
  lights = 0
  lit = 0
  rushStart = -100
  rushEnd = -100
  private boostEnd = -100
  chain = 0
  bestChain = 0
  crushed = 0
  cascades = 0
  reverseFalls = false
  roarAge = Infinity
  private splinterS = 0
  diving = false
  launched = false
  landing?: { x: number; s: number }
  lastLanding?: { x: number; s: number }
  wheel?: { x: number; s: number; drift: number; hits: number; onLine: boolean }
  log?: { x: number; s: number; side: number; hits: number }
  private bound = 0
  reward = 0
  rewardX = 0
  private airSpeed = 0
  private altitude = 0
  private diveQueued = false
  private momentum = 0
  private sprintTime = 0
  private rackFall = 0
  distance = 0
  private ticks = 0
  x = 0
  y = 0
  vx = 0
  speed = 17.5
  fruit = 0
  wrecked = 0
  size = 1
  crouch = 0
  stride = 0
  rush = 0
  hit?: Thing
  private buffer = 0
  private wasDown = false
  private freshDuck = false

  constructor(seed = Math.floor(Math.random() * 0x1000000), beginner = false) {
    this.starter = beginner
    this.routeSeed = seed
    this.next = course(1, seed)
    seed %= 6
    if (seed >= 3) this.deck.reverse()
    this.deck.push(...this.deck.splice(0, seed % 3))
  }

  static midnight() {
    const run = new Run(0, true)
    run.kuan = undefined
    run.newYear = true
    run.enterLap(midnightCourse(0))
    return run
  }

  // Endless is Safar's Rex on a road with no end: he starts small, grows by what he
  // breaks, and fights his way along. The course, the wells and the khai are its own.
  private arm() {
    this.growth = new Growth(!this.safar)
    this.size = this.growth.size
    this.bill = new Bill()
    this.lines = new TailLines()
    this.cargo = new Cargo()
    this.fight = new Fight()
  }

  static endless(seed?: number) {
    const run = new Run(seed)
    run.arm()
    run.enterLap(run.things)
    return run
  }

  static wells(invite?: Invite) {
    if (!invite) return Run.endless()
    const run = new Run(0)
    run.kuan = new Kuan(invite)
    run.distance = run.kuan.start
    run.things = run.kuan.course()
    run.next = []
    run.cart = run.things.find(o => o.kind === 'cart') ?? { ...run.cart, used: true }
    run.speed = 21.5
    run.lead = 4.5
    run.size = 1.24
    return run
  }

  static today(route: Raasta) {
    const run = new Run(route.seed)
    run.raasta = route
    run.kuan = new Kuan(undefined, 0, route)
    run.next = raastaCourse(route)
    run.marker = 0
    return run
  }

  // Every attempt has a fresh clock, inventory and growth curve. Distance still
  // addresses the whole journey so the art, radio and tapes agree on location.
  static journey(chapter = 0, withinChapter = 0) {
    const run = new Run(0x5afa2)
    run.safar = true
    run.level = chapter * levelsPerChapter + withinChapter
    run.distance = run.level * levelLength
    run.arm()
    run.finale = new Finale(run.level)
    run.flock = new Flock(run.level)
    run.udaan = new Udaan()
    run.enterLap(journeyCourse(run.lap))
    return run
  }

  private enterLap(things: Thing[]) {
    // Endless lays each lap afresh as he reaches it. What has already cracked stays cracked.
    if (this.growth && !this.safar) for (const o of things) {
      const seen = this.next.find(item => item.gold && item.kind === o.kind && item.s === o.s)
      if (seen) { o.gold = true; o.struck = seen.struck }
    }
    this.routeOpen = false
    this.reactions.length = this.battered.length = 0
    if (this.safar) {
      const slot = this.segment!.well
      this.kuan = slot === null ? undefined : new Kuan(undefined, this.lap + 1, undefined, slot)
      this.smash = new SmashLane(this.lap, this.segment!, things.find(o => o.kind === 'cane' && o.s === screens[1]))
    } else if (this.endless) this.kuan = new Kuan(undefined, this.profile, this.raasta)
    this.things = things
    this.fork = things.find(o => o.kind === 'fork')
    this.cargo?.stock(this)
    this.cart = things.find(o => o.kind === 'cart') ?? { ...this.cart, used: true }
    if (this.safar) this.next = (this.lap + 1) % lapsPerLevel ? journeyCourse(this.lap + 1) : []
    else this.next = this.raasta ? [] : this.newYear ? (this.lap ? [] : midnightCourse(1)) :
      course(this.lap + 1, this.routeSeed, this.lapStart)
    this.marker = this.newYear || this.safar || this.raasta ? 0 : checkpointAt(this.lap)
    this.udaan?.section(this)
    this.flock?.lay(this)
  }

  private snapshot() {
    return {
      distance: this.lap * length + this.marker, seed: this.routeSeed, ticks: this.ticks,
      lapStart: this.lapStart, refill: this.refill, jugaad: this.jugaad,
      bulk: this.growth?.bulk, hits: this.growth?.hits, bill: this.bill?.save(),
      fruit: this.fruit, size: this.size, ranks: { ...this.ranks }, guardReady: this.guardReady,
      crowned: this.crowned, moonlight: this.moonlight, roared: this.roarAge !== Infinity,
      lights: this.lights, lit: this.lit, rushStart: this.rushStart, rushEnd: this.rushEnd, boostEnd: this.boostEnd,
      wrecked: this.wrecked, crushed: this.crushed, chain: this.chain, bestChain: this.bestChain,
      cascades: this.cascades, reward: this.reward, rewardX: this.rewardX,
      score: this.score, combo: this.combo, bestCombo: this.bestCombo, streakAt: this.streakAt,
      powerTime: this.powerTime, powerReady: this.powerReady, routeOpen: this.routeOpen, perfect: this.perfect,
      // The mouth can already have collected fruit beyond the gate.
      taken: this.things.flatMap((o, i) => o.used && o.s > this.marker ? [i] : []),
    }
  }

  static resume(save: Checkpoint): Run {
    const run = new Run(save.seed)
    run.distance = run.continuedFrom = save.distance
    run.ticks = save.ticks
    run.lapStart = save.lapStart ?? Math.max(0, run.time - run.at / 25)
    run.arm()
    // Saves from before he grew by smashing only know how big he looked.
    run.growth!.restore(save.bulk ?? (save.size > 3 ? 1000 : save.size > 2.4 ? 620 : save.size > 1.4 ? 370 : 200), save.hits)
    run.bill!.load(save.bill)
    run.enterLap(course(run.lap, save.seed, run.lapStart))
    // Old saves share the same object indices through the ford. At the 318 m
    // gate only the first fruit of the 324 m line can already be in reach.
    run.things.forEach((o, i) => {
      const taken = save.lapStart == null && run.at === 318 ? o.s === 324 && save.taken.length > 0 : save.taken.includes(i)
      o.used = o.s <= run.at || taken
    })
    run.size = run.growth!.size
    run.fruit = save.fruit
    run.ranks.lotus = save.ranks.lotus
    run.ranks.wind = save.ranks.wind
    run.ranks.guard = save.ranks.guard
    run.jugaad = save.jugaad ?? 'empty'
    run.crowned = save.crowned
    run.moonlight = save.moonlight
    if (save.roared) run.roarAge = 3
    run.lights = save.lights
    run.lit = save.lit
    run.rushStart = save.rushStart
    run.rushEnd = save.rushEnd
    run.boostEnd = save.boostEnd
    run.wrecked = save.wrecked
    run.crushed = save.crushed
    run.chain = save.chain
    run.bestChain = save.bestChain
    run.cascades = save.cascades
    run.reward = save.reward
    run.rewardX = save.rewardX
    if (save.score !== undefined) {
      run.score = save.score
      run.combo = save.combo
      run.bestCombo = save.bestCombo
      run.streakAt = save.streakAt
      run.powerTime = save.powerTime
      run.powerReady = save.powerReady
      run.routeOpen = save.routeOpen
      run.perfect = save.perfect
    }
    return run
  }

  get time() { return this.ticks * step }
  get endless() { return !this.newYear && !this.kuan?.invite }
  // Records, checkpoints, trials and stamps belong to Endless alone.
  get ranked() { return this.endless && !this.safar && !this.raasta }
  get goalCount() {
    switch (this.raasta?.goal) {
      case 'tilt': return this.crossings.steered + this.crossings.bridged
      case 'jump': return this.crossings.jumped
      case 'right': return this.crossings.right
      case 'bridge': return this.crossings.bridged
      case 'combo': return this.cascades
      case 'fruit': case 'feast': return this.fruit
      default: return 0
    }
  }
  get goalMet() { return !!this.raasta && this.goalCount >= this.raasta.target }
  get chapter() { return this.field ? this.field.chapter : this.safar ? chapterAt(this.distance) : 0 }
  get levelEnd() { return this.level * levelLength + finishDistance }
  get levelDistance() { return this.distance - this.level * levelLength }
  // Where he is in the story each level tells. The sprint is an aside just before its last page.
  get storyDistance() {
    const d = this.levelDistance, last = (lapsPerLevel - 1) * length
    return d >= last ? d - length : Math.min(d, last - length - 1)
  }
  get levelTime() { return this.clearedAt || this.time }
  get arrived() { return this.safar && this.distance >= this.levelEnd }
  get segment() { return this.safar ? segmentAt(this.lap) : undefined }
  get skillCount() {
    if (!this.safar) return 0
    switch (levels[this.level].skill) {
      case 'combo': return this.bestCombo
      case 'damage': return this.bill?.total ?? 0
      case 'fruit': return this.fruit
      case 'gate': return this.wrecked
      case 'smash': return this.crushed + this.wrecked
      case 'cascade': return this.cascades
      case 'bridge': return this.crossings.bridged
      default: return this.skillProgress
    }
  }
  get skillMet() { return this.safar && this.skillCount >= levels[this.level].target }
  get finished() { return this.arrived ? !this.finale || this.finale.state === 'done' : this.kuan ? !!this.kuan.fate : this.newYear && this.distance >= 700 }
  // They got the better of him. Only the fight starts again.
  get beaten() { return this.finale?.state === 'beaten' }
  rematch() {
    if (!this.beaten) return
    this.x = this.vx = this.y = this.crouch = 0
    this.fight!.interrupt()
    this.finale!.rematch(this)
  }
  get won() { return this.newYear && this.finished && this.picked === grapes.length }
  get titanAt() { return titanTime }
  // How much faster than a small Rex he runs. The last hundred metres are flat out.
  get gear() {
    if (!this.growth || this.era === 'past') return 1
    // Endless already has a clock that speeds him up, so size does less of it there.
    if (!this.safar) return 1 + .4 * (this.growth.gear - 1)
    const home = this.lap % lapsPerLevel === lapsPerLevel - 1 ? .05 * ease((this.at - 236) / 60) : 0
    return this.growth.gear + home
  }
  // Short legs go faster, but not so fast that they blur.
  get pace() { return 5.46 * (this.size < 1 ? this.size ** .55 : this.growth ? this.size ** .72 : this.size) }
  get titan() { return this.growth ? this.growth.tier >= 6 : this.time >= this.titanAt || !!(this.months & (1 << 9)) }
  get hunter() { return this.growth ? this.growth.tier >= 1 : this.titan || this.fruit >= threshold }
  get apex() { return this.growth ? this.growth.tier >= 4 : this.titan || this.fruit >= apex }
  get at() { return this.field ? this.distance - this.field.lap * length : this.distance % length }
  get lap() { return this.field ? this.field.lap : Math.floor(this.distance / length) }
  // Lap number in the Endless rotation. The journey visits those laps in its own order.
  get profile() { return this.safar ? profileFor(this.lap) : this.raasta && this.lap ? this.raasta.profile : this.lap }
  get terrain() { return this.newYear ? 'ridge' : landscape(this.kuan?.invite?.lap ?? this.profile) }
  get flooded() {
    return !this.smash || this.level === 0 || this.level === 10 || (this.level === 21 && this.terrain === 'market') ||
      this.segment?.feature === 'river' || this.terrain === 'steps' || (this.level === 5 && this.lap % lapsPerLevel === lapsPerLevel - 1)
  }
  // Level out the approach in built-up corridors, before the fixed ramp.
  get approach() {
    if (!this.smash) return 1
    if (this.chapter === 3 || this.chapter === 4) return .08
    if (this.chapter === 2 || this.level === 1 || this.level === 3 || this.level === 9) return .38
    return 1
  }
  // Height this run adds to the shared ridge. The start of the following lap is level but for the swell.
  lift(s: number, x: number, ahead = false) {
    const terrain = ahead ? 'ridge' : this.terrain
    return relief(s, x, terrain) + (this.safar ? swell(s, x, terrain, this.approach) : 0)
  }
  ground(s: number, x: number) { return this.field ? this.field.y : ground(s, x) + this.lift(s, x) }
  get inPool() { return this.terrain === 'steps' && Math.abs(this.at - pool) < 10 }
  get tide() {
    if (!this.safar || this.terrain !== 'steps') return 0
    return ease((this.at - 190) / 60) * (1 - ease((this.at - 260) / 17))
  }
  get finisher() { return this.bound === terraces[2] || this.bound === chute.lip }
  get landingTarget() { return this.finisher ? (this.terrain === 'steps' ? pool : chute.stack) : axle }
  get rampage() { return !this.growth && !this.newYear && this.titan && this.time < this.titanAt + 4 }
  get guardSmash() {
    return !this.newYear && !this.ranks.guard && this.time < guardWindow && this.refill && this.time >= this.guardReady
  }
  offersGuard(o: Thing) {
    return this.endless && !this.growth && ((!this.lap && o.kind === 'gate' && o.s === firstGate) ||
      (this.guardSmash && (o.kind === 'gate' || breakable(o.kind))))
  }
  get lantern() { return this.distance < this.rushEnd }
  get chasing() { return this.endless && this.time >= chaseStart }
  get nearWell() { return !!this.kuan && Math.abs(this.kuan.well.s - this.at) < 52 }
  get trailLead() {
    if (!this.nearWell || this.kuan?.invite) return this.lead
    return Math.min(this.lead, this.kuan?.grazed ? 1.6 : 5.15)
  }
  get nearCollapse() { return this.chasing && this.lead < approachLead }
  get inDanger() { return this.chasing && this.lead < warningLead }
  get recoveryLeft() { return recoveryTime - this.caughtTicks * step }
  get dragging() { return this.heldDuck > 1.15 }
  get safeTime() { return this.time - this.lastSave }
  get swingProgress() {
    return this.swing ? (this.at - this.swing.start) / (this.swing.end - this.swing.start) : 0
  }
  private get skills() { return this.endless && !this.raasta }
  get monsoon() { return this.sprinting && this.ranks.lotus > 0 && this.ranks.wind > 0 }
  get powerName() {
    if (!this.skills) return ''
    if (this.powerTime > 0) return 'Pralay'
    if (this.sprinting && this.ranks.wind && this.ranks.guard) return 'Thunder'
    if (this.monsoon) return 'Monsoon'
    if (this.ranks.lotus && this.ranks.guard) return 'Earthquake'
    return ''
  }
  get pull() { return this.monsoon ? 11 : 1.28 + 1.22 * this.ranks.lotus }

  // A magnet must not collect the shortcut's rewards from the intact bridge.
  canPull(o: Thing) {
    if (!this.fork || o.s < bridge.entry || o.s > bridge.exit) return true
    return (this.branch || Math.sign(this.x)) * o.x > 0
  }

  choice(s: number, left: boolean): Power {
    const index = this.lap + Number(s < this.at - 18)
    // Wind only helps sprinting, which the daily route doesn't have.
    if (this.raasta) return (index % 2 === 0) === left ? 'lotus' : 'guard'
    const key = this.deck[(index + (left ? 0 : 1)) % 3]
    if (key !== 'guard' || this.growth || (!this.ranks.guard && !this.guardReady)) return key
    return this.deck[(index + 2) % 3]
  }

  get tailTap(): TailTap | undefined {
    const line = this.lines
    if (!line || line.takeoff < 0 || line.move || !this.y || this.diving || this.diveQueued || this.swing || this.bound) return
    if (this.launched && (this.at <= axle || this.onTarget)) return
    return { takeoff: line.takeoff, trick: this.launched ? 'chakri' : line.trick }
  }

  // Any blow at all breaks what is cracked and in reach.
  attack(blow: Blow, upgrade = false) {
    if (!this.fight || this.hit || this.finished || this.swing) return
    this.struckAt = this.time
    const crack = this.crack
    if (crack) crack.struck = true
    this.fight.press(blow, upgrade)
  }

  tap(flight = this.lines?.takeoff) {
    this.attack('bite')
    if (this.arrived || !this.cargo || !this.lines || this.finished || this.hit || this.swing || this.diving || this.diveQueued) return
    if (this.y) {
      const tap = this.tailTap
      if (tap && tap.takeoff === flight) this.lines.tap(this, tap)
      else if (!this.lines.move) this.cargo.promise()
    } else this.lines.lateTap(this, flight)
  }

  // A thumb left on the glass. At the end of a string that is a headbutt.
  hold(upgrade = true) { if (this.fight?.winding(upgrade)) this.attack('ram', upgrade) }

  // A tail whip, to whichever side the thumb went.
  swipe(side: number, upgrade = false) { this.attack(side < 0 ? 'left' : 'right', upgrade) }

  jump(tricks = true, upgrade = false) {
    this.attack('up', upgrade)
    if (this.arrived || this.swing) return
    const t = !tricks && this.y && this.lines?.marked && !this.launched && !this.diving ? .28 : .13
    if (tricks && this.lines && this.y && !this.diving && !this.diveQueued && !this.bound &&
      this.altitude + this.airSpeed * t - 10 * t * t > this.ground(this.at + this.speed * t, this.x)) {
      const tap = this.tailTap
      if (tap) this.lines.tap(this, tap)
      return
    }
    // Near touchdown preserve the original jump buffer instead of spending
    // the press on a trick that would be over before the next stride.
    this.duckUntil = 0
    this.buffer = t
  }
  stomp() { if (this.y > 0) this.diveQueued = true }
  get autoDuck() { return this.time < this.duckUntil }
  swipeDown(upgrade = false) {
    this.attack('down', upgrade)
    if (this.arrived || this.swing) return
    if (this.y) {
      this.stomp()
      // A late jump/duck combo can require ducking as soon as the stomp lands.
      if (!this.things.some(o => o.kind === 'arch' && !o.used && o.s > this.at && o.s - this.at < this.speed)) return
    }
    this.duckUntil = this.time + (this.newYear ? 0.94 : 1.09)
  }

  // A swing breaks what is cracked, on the ground or in the air. Any time after
  // the prompt will do, and a moment before it too: it is a yes, not a reflex.
  private struckAt = -10
  private smashes(o: Thing, gap: number, met: boolean) {
    const near = .6 + .93 * this.size
    if (!met && !this.squares(o)) return false
    if (o.struck || this.time - this.struckAt < .42) return met || gap <= near + this.speed * .14
    return (met || gap <= near) && (this.sprinting || this.powerTime > 0 || this.diving)
  }

  // The next cracked thing close enough that a swing would break it.
  get crack() {
    if (!this.growth || this.sprinting) return
    const near = (o: Thing, ahead: number) => o.gold && !o.used && !o.struck && ahead > 0 && ahead < this.speed * .74 + 1.8 * this.size && this.squares(o)
    // The endless road can open a lap with one, so the swing comes before the seam.
    return this.things.find(o => near(o, o.s - this.at)) ?? (this.safar ? undefined : this.next.find(o => near(o, o.s + length - this.at)))
  }

  // Anything he would clip, he can swing at. On a bend his nose is a long way wide of his feet.
  private squares(o: Thing) { return Math.abs(this.x - o.x) <= o.half + .72 * this.size + .2 }

  private get axleReach() { return this.months & 2 ? 9 : this.titan ? 7.2 : this.apex ? 6.1 : this.hunter ? 4.9 : 3.8 }
  get reach() {
    const base = this.axleReach
    if (!this.skills) return base
    return this.powerTime ? 12 : this.ranks.lotus && this.ranks.guard ? base * 1.45 : base
  }
  private get aligned() {
    return this.terrain === 'steps' ? Math.abs(this.x) < 3.6
      : !!this.log && this.log.hits === chute.fences.length && Math.abs(this.log.x - this.x) < 2.4
  }
  get onTarget() {
    if (this.udaan?.soaring) return false
    if (this.finisher) {
      return this.aligned && Math.abs(this.landingGap) < 6
    }
    return !this.bound && !this.cart.used && Math.abs(this.landingGap) <= this.axleReach - 0.45 &&
      Math.abs(this.x - this.cart.x) <= this.cart.half + 0.36
  }
  get timeScale() {
    if (this.arrived) return this.finale?.slow(this) && this.fight?.slowMotion ? this.finale.state === 'fall' ? .34 : .2 : 1
    if (this.swing) return (this.swing.end - this.swing.start) / (this.speed * .84)
    if (this.kuan?.invite?.practice) return .62
    if (this.kuan?.goal) return 1
    if (this.kuan?.invite || (this.kuan && this.teachingTurn)) {
      return this.teachingTurn && this.distance - this.kuan.start < 30 ? 0.7 : 1
    }
    if (this.newYear && this.bells === grapes.length) return 0.48
    if (this.teachingTurn && this.distance >= openingGate && this.distance < firstWall) return 0.58
    // Ease back into full speed without changing launch physics or jump distances.
    if (this.continuedFrom && this.distance < this.continuedFrom + 36) {
      return 0.32 + 0.68 * ease((this.distance - this.continuedFrom) / 36)
    }
    if (this.finisher && !this.diving && this.onTarget) return 0.65
    if (this.fight && !this.launched && !this.hit && !this.finished) {
      const focus = this.fight.focus(this.time)
      if (focus && this.cargo!.clear(this)) return 1 - .64 * focus
    }
    if (this.lap || !this.launched || this.diving || this.at >= axle || !this.onTarget) return 1
    // Keep roughly 600 ms of real aiming time as the approach gets faster.
    return clamp(18 / this.speed, 0.56, 0.8)
  }
  get landingGap() {
    // Refine the time of impact on the slope, not a flat plane at the axle.
    const aim = this.landingTarget
    let s = aim
    for (let i = 0; i < 2; i++) {
      const fall = Math.max(0, this.altitude - this.ground(s, this.x))
      s = this.at + this.speed * (Math.sqrt(22 * 22 + 40 * fall) - 22) / 20
    }
    return aim - s
  }

  private ring(o: Thing, caught: boolean) {
    const month = o.month!
    o.used = true
    this.bells++
    this.events.push({ cue: caught ? 'wish' : 'miss', item: o })
    if (!caught) return
    this.months |= 1 << month
    this.picked++
    this.energy = 1
    this.exhausted = false
    switch (month) {
      case 0:
        this.fruit = Math.max(this.fruit, threshold)
        this.roarAge = 0
        break
      case 1: break // Giant stomp is applied by reach.
      case 2: this.ranks.lotus = 3; break
      case 3: this.crowned = true; break
      case 4: case 8: this.ranks.guard = 1; break
      case 5: this.ranks.wind = this.ranks.lotus = 3; break
      case 6:
        this.rushStart = this.distance
        this.rushEnd = this.distance + 46
        this.boostEnd = this.distance // Free sprint energy, not forced acceleration into the spikes.
        break
      case 7: this.reverseFalls = true; break
      case 9: break // The October grape activates Titan immediately.
      case 10:
        this.roarAge = 0
        for (const item of this.things) {
          if (!item.used && item.s > this.at && item.s < this.at + 28 &&
            (item.kind === 'cane' || item.kind === 'pots' || item.kind === 'arch')) {
            item.used = item.deflected = true
            this.crushed++
            this.events.push({ cue: 'break', item })
          }
        }
        break
      case 11: this.crowned = true; break
    }
  }

  private eat() {
    this.fruit++
    if (this.skills && !this.bill) this.score += 5 * this.combo
    this.energy = Math.min(1, this.energy + 0.023)
    this.events.push({ cue: 'bite' })
    if (!this.kuan?.invite && !this.titan && (this.fruit === threshold || this.fruit === apex)) {
      if (!this.growth) this.events.push({ cue: 'grow' })
      this.rush = 1.15
    }
  }

  private collectGuard(o: Thing) {
    if (!this.offersGuard(o)) return
    this.starter = this.refill = false
    this.guardReady = 0
    this.ranks.guard = 1
    this.events.push({ cue: 'shield', item: o, power: 'guard' })
    this.combine()
  }

  private combine() {
    if (this.skills && this.ranks.guard && this.ranks.wind && this.ranks.lotus && this.time >= this.powerReady) {
      this.powerTime = 6
      this.powerReady = this.time + 30
      this.record('pralay')
      this.events.push({ cue: 'power' })
    }
  }

  private record(skill: typeof levels[number]['skill']) {
    if (this.safar && levels[this.level].skill === skill) this.skillProgress++
  }

  // One scored link per beat. A spray of collateral from a single Stomp
  // earns destruction points, but cannot instantly max the multiplier.
  private link(points: number) {
    if (!this.skills) return
    const gap = this.time - this.streakAt
    if (gap > .2) {
      this.combo = gap <= 4 ? Math.min(5, this.combo + 1) : 1
      this.bestCombo = Math.max(this.bestCombo, this.combo)
      this.streakAt = this.time
    }
    if (!this.bill) this.score += points * this.combo
  }

  private resetCombo() {
    this.combo = 1
    this.streakAt = -10
  }

  private earnJugaad() {
    if (!this.endless || this.jugaad !== 'empty') return
    this.jugaad = 'ready'
    this.events.push({ cue: 'jugaad' })
  }

  // Pots, stalls and screens on the endless road, hit from a few strides away. The ramp,
  // the log run and the pool have things standing about for their own tricks; those stay put.
  batter({ reach, amount, side: toward }: Reach) {
    let count = 0, side: number | undefined
    if (this.safar || !this.growth) return { count, side }
    const far = Math.min(reach, 5 + 2.6 * this.size + .4 * this.speed), most = amount > 20 ? 8 : amount > 8 ? 3 : 1
    for (const o of this.things) {
      const ahead = o.s - this.at
      if (ahead > far || count === most) break
      if (o.used || ahead < 0 || !breakable(o.kind) || o.kind === 'cart' || o.kind === 'wagon' || o.kind === 'stack' || o.kind === 'jars' && o.s >= pool ||
        (o.s > lip - 10 && o.s < bridge.entry - 20) || (o.kind === 'cane' && this.terrain === 'chute' && o.s > chute.wagon) ||
        (toward && o.x * toward < -.6) || this.battered.some(b => b.item === o)) continue
      this.battered.push({ item: o, at: this.time + ahead / (60 * this.gear) })
      side ??= Math.sign(o.x) || undefined
      count++
    }
    return { count, side }
  }

  // Something a good deal bigger than he is was standing there.
  nudge(side: number) {
    this.x = clamp(this.x + side * .3, -edge, edge)
    this.vx = side * 4.5
    this.speed *= .9
  }

  // Off the road and into the air. It still counts as broken.
  fling(o: Thing) {
    if (!o.gold) return this.crush(o, 'contact')
    o.used = o.deflected = true
    this.crushed++
    this.link(100)
    this.events.push({ cue: 'break', item: o, side: Math.sign(o.x - this.x) || 1, direct: true })
  }

  private crush(o: Thing, cause: 'axle' | 'contact' | 'collateral' = 'collateral') {
    o.used = true
    this.crushed++
    const side = Math.sign(o.x - this.x) || 1
    this.events.push({ cue: 'break', item: o, side, direct: cause === 'contact' })
    if (this.skills) {
      if (!this.bill) this.score += 25 * this.combo
      if (o.vehicle) this.record('vehicle')
      if (o.kind === 'stall' || o.kind === 'barrow') {
        if (this.smash && o.rack !== undefined) {
          this.reactions.push({ front: o.s, end: o.s + 20, rack: o.rack, direct: cause === 'contact' })
          this.litTo = this.levelDistance + 66
        } else if (!this.safar && this.things.some(item => !item.used && item.s > o.s && item.s <= o.s + 20 &&
          (item.kind === 'pots' || item.kind === 'jars' || item.kind === 'cane'))) {
          this.reactions = [{ front: o.s, end: o.s + 20 }]
        }
      }
    }
    this.collectGuard(o)
    if (o.kind === 'wagon') {
      if (this.kuan && o.s === wagon.s) {
        if (Math.abs(this.x - o.x) < 1.42) {
          this.kuan.built = true
          // Only lead the player across the opening once the logs can support them.
          if (this.safar) {
            const well = this.kuan.well
            for (const fruit of this.things) {
              if (fruit.s <= o.s || fruit.s > well.s + 8 || (fruit.kind !== 'mango' && fruit.kind !== 'guava')) continue
              fruit.x = o.x * (1 - ease((fruit.s - o.s) / (well.s - o.s - 6)))
            }
          }
          this.events.push({ cue: 'span' })
        }
        return
      }
      const path = this.x + this.vx * 0.12
      this.log = { x: 0, s: chute.wagon + 2, side: Math.abs(path) > 0.6 ? Math.sign(path) : 0, hits: 0 }
      this.events.push({ cue: 'timber' })
    }
    if (o.kind !== 'cart') return
    const direct = cause === 'axle'
    const endX = this.things.find(item => item.kind === 'cane' && item.s === screens[1])!.x
    // A late stomp can be several metres beyond the axle. Eject ahead of the feet,
    // on the same line, so the fastest Rex cannot take the first screen from the wheel.
    const drift = direct ? (endX - o.x) / (screens[1] - axle) : (this.newYear ? side : -side) * 0.52
    const s = direct ? Math.max(axle, this.at + 1.5) : axle
    this.wheel = { x: o.x + drift * (s - axle), s, drift, hits: 0, onLine: direct }
    if (direct) {
      this.reverseFalls = true
      this.rush = 1.4
      this.events.push({ cue: 'axle', item: o })
      this.link(175)
      this.record('axle')
      if (this.skills && this.fork) {
        this.routeOpen = true
        this.record('route')
        this.events.push({ cue: 'route' })
      }
      this.earnJugaad()
    }
  }

  private roll() {
    for (let i = this.reactions.length - 1; i >= 0; i--) {
      const row = this.reactions[i]
      const start = row.front
      row.front += 52 * step
      for (const item of this.things) {
        if (item.s > Math.min(row.front, row.end)) break
        if (item.used || item.s <= start || item.rack !== row.rack || !['pots', 'jars', 'cane'].includes(item.kind)) continue
        this.crush(item)
        if (!row.hit) {
          row.hit = true
          this.events.push({ cue: 'chain', item, direct: row.direct })
          this.record('chain')
          this.link(120)
        }
      }
      if (row.front >= row.end) this.reactions.splice(i, 1)
    }
    if (this.terrain === 'market' && this.kuan?.passed === 'bridge' && this.at < 317) {
      const front = 303 + (this.at - 298) * 2.4
      for (const o of this.things) {
        if (o.kind === 'pots' && !o.used && o.s >= 303 && o.s <= front) this.crush(o)
      }
    }
    const log = this.log
    if (log) {
      // The log outruns the Rex through the fences, then lodges in the pile.
      const from = log.s
      log.s = Math.min(chute.stack, log.s + step * 43 * this.gear)
      log.x = log.side * 2.8 * ease((log.s - chute.wagon) / 33)
      for (const s of chute.fences) {
        if (s <= from || s > log.s) continue
        const before = this.crushed
        for (const o of this.things) {
          if (o.s === s && !o.used && o.kind === 'cane' && Math.abs(o.x - log.x) < 2.5) this.crush(o)
        }
        if (this.crushed > before) {
          log.hits++
          this.events.push({ cue: 'tumble' })
        }
      }
      if (this.at > chute.stack + 7) this.log = undefined
    }
    if (this.splinterS) {
      this.splinterS += step * 46
      if (this.splinterS >= rushScreen) {
        const screen = this.things.find(o => o.s === rushScreen && o.kind === 'cane')!
        if (!screen.used) this.crush(screen)
        this.splinterS = 0
      }
    }
    if (this.rackFall > 0) {
      this.rackFall -= step
      if (this.rackFall <= 0) {
        const pots = this.things.find(o => o.kind === 'pots' && o.s === openingPots)
        if (pots && !pots.used) this.crush(pots)
      }
    }
    if (this.reward > 0) {
      this.reward = Math.max(0, this.reward - step)
      if (!this.reward) this.eat()
    }
    const w = this.wheel
    if (!w) return
    const start = w.s
    w.s += 44 * this.gear * step
    w.x += (w.s - start) * w.drift
    if (w.onLine) {
      for (const o of this.things) {
        if (o.kind !== 'cane' || o.used || o.s <= start || o.s > w.s || o.s > screens[1]) continue
        const impactX = w.x - (w.s - o.s) * w.drift
        if (Math.abs(impactX - o.x) > o.half) continue
        this.crush(o)
        w.hits++
        this.events.push({ cue: 'roll', item: o })
        if (w.hits === screens.length) {
          this.cascades++
          this.link(200)
          this.energy = Math.min(1, this.energy + 0.35)
          this.reward = 0.44
          this.rewardX = o.x
          this.events.push({ cue: 'cascade', item: o })
          w.drift = Math.sign(w.x) * 0.45
        }
      }
    }
    if (Math.abs(w.x) > 8 || w.s > screens[1] + 16) this.wheel = undefined
  }

  private landBound() {
    if (!this.finisher) return
    const aim = this.landingTarget
    if (this.inPool) this.events.push({ cue: 'splash' })
    if (!this.diving || !this.aligned || Math.abs(this.at - aim) >= 6.7) return
    for (const o of this.things) {
      if (!o.used && Math.abs(o.s - aim) <= 12 && breakable(o.kind)) this.crush(o)
    }
    this.log = undefined
    this.energy = 1
    this.rush = 1.4
    this.link(225)
    this.record(this.terrain === 'steps' ? 'tide' : 'timber')
    this.events.push({ cue: 'shatter' })
  }

  private flight(last: number, oldX: number, down: boolean) {
    const launch = last < lip && this.at >= lip && Math.abs(this.x) <= rampWidth && (this.segment?.ramp ?? true)
    const ledge = this.terrain === 'steps' ? terraces.find(s => last < s && this.at >= s)
      : this.terrain === 'chute' && last < chute.lip && this.at >= chute.lip ? chute.lip : undefined
    const pressed = this.diveQueued || (down && !this.wasDown)
    this.diveQueued = false
    const duck = down && !this.y && !launch && !ledge
    if (duck && !this.wasDown) {
      this.events.push({ cue: 'duck' })
      this.freshDuck = true
    } else if (!duck) this.freshDuck = false
    this.wasDown = down
    this.crouch += ((duck ? 1 : 0) - this.crouch) * 0.31
    const jump = this.udaan && !this.y ? this.udaan.waitForCrest(this, this.buffer > 0, duck) : this.buffer > 0
    if (!this.y && (launch || ledge || (jump && !duck))) {
      this.bound = ledge ?? 0
      this.launched = launch || !!ledge
      if (!ledge) this.udaan?.launch(this, launch)
      this.altitude = this.ground(last, oldX)
      const slope = (this.ground(last + 1, oldX) - this.ground(last - 1, oldX)) * 0.5
      if (ledge) {
        this.momentum = Math.min(7, this.momentum + 2.4)
        this.airSpeed = this.finisher ? clamp(205 / this.speed - 1.35, 4.4, 7.2) : 3.5
      } else if (this.safar && !launch) {
        // A crest immediately before a rooftop or spike can turn downhill to
        // uphill mid-jump. Follow the approaching grade, not the takeoff tangent.
        const rise = this.ground(last + this.speed * .72, oldX) - this.altitude
        this.airSpeed = 10.2 + clamp(rise / .72, -1, 5 * this.gear)
        // At a giant's pace a hill comes up faster than he does. Give him whatever
        // it takes to leave the ground, and to be over the spike when he gets there.
        if (this.growth) {
          const clear = (t: number, height: number) => {
            const lift = (this.ground(last + this.speed * t, oldX) + height - this.altitude) / t + 10 * t
            this.airSpeed = Math.max(this.airSpeed, Math.min(lift, 11.4 + 6 * this.gear))
          }
          for (const t of [.1, .2, .3, .4]) clear(t, Math.min(.9, t * 5))
          const spike = this.things.find(o => o.kind === 'low' && !o.used && o.s > this.at + 2 && o.s - this.at < this.speed * .62)
          if (spike) clear((spike.s - last) / this.speed, 1.2)
        }
      } else if (this.udaan?.soaring) this.airSpeed = 17
      else this.airSpeed = launch ? 12.1 : 9.9 + clamp(slope * this.speed, -2, 3)
      this.buffer = 0
      if (!ledge) this.lines?.launch(this)
      this.events.push({ cue: ledge ? 'bound' : launch ? 'launch' : 'jump' })
    } else if (this.y && pressed && !this.diving) {
      if (this.udaan) {
        this.udaan.diving = this.udaan.soaring
        this.altitude += this.udaan.lift
        this.udaan.lift = 0
        this.udaan.loaded = this.udaan.soaring = false
      }
      this.diving = true
      this.airSpeed = -22
      this.events.push({ cue: 'dive' })
    }
    this.buffer -= step
    if (this.y || this.airSpeed) {
      // Stronger gravity on the short steps keeps each landing on its own terrace at full sprint.
      let gravity = this.bound && !this.finisher && !this.diving ? 42 : 20
      // Off a crest at a giant's pace the road drops away and a hop turns into a
      // flight. Bring him back down once he is well clear of anything he jumped.
      if (this.growth && !this.launched && !this.bound && this.airSpeed < 3 && !this.udaan?.soaring) {
        gravity *= 1 + 1.7 * (this.gear - 1) * clamp((this.y - (this.udaan?.lift ?? 0) - 2.4) / 1.6, 0, 1)
      }
      // Compress the kite arc at sprint speed instead of overshooting the
      // landing strip. No change to the central axle line or a player dive.
      const dt = this.udaan?.soaring ? step * Math.max(.93, this.speed / 26.25) : step
      this.altitude += (this.airSpeed - gravity * 0.5 * dt) * dt
      this.airSpeed -= gravity * dt
      this.y = Math.max(0, this.altitude - this.ground(this.at, this.x))
      if (this.udaan?.loaded) {
        // Zero extra height at contact: the original jump still determines
        // touchdown, even on a moving lateral line or a rising road.
        this.udaan.lift = 2.65 * ease(this.y / 4.1)
        this.y += this.udaan.lift
      }
      if (!this.y) {
        if (this.bound) this.landBound()
        else if (this.launched) this.landing = { x: this.x, s: this.at }
        if (this.diving) {
          if (!this.events.some(e => e.cue === 'shatter')) this.events.push({ cue: 'stomp' })
          if (this.udaan?.diving) {
            this.udaan.diving = false
            this.cargo?.land(true)
          }
          for (const o of this.things) {
            if (o.used || !breakable(o.kind) || (o.rack !== undefined && o.kind === 'pots')) continue
            const lateral = Math.max(0, Math.abs(o.x - this.x) - o.half)
            // Touchdown is between ticks. Include the distance swept during this step.
            const gap = Math.max(0, o.s - this.at, last - o.s)
            if (o.kind === 'cart') {
              if (gap <= this.axleReach && lateral <= 0.36) this.crush(o, 'axle')
            } else if (Math.hypot(lateral, gap) <= this.reach) this.crush(o)
          }
        } else {
          if (this.launched && !this.bound) {
            this.momentum = Math.max(this.momentum, 4.4)
            this.record('glide')
            this.link(75)
            this.events.push({ cue: 'glide' })
          } else this.events.push({ cue: 'land' })
          const perfect = this.skills && !this.bound && this.ground(this.at - 2, this.x) - this.ground(this.at + 2, this.x) > .38
          if (perfect) {
            this.perfect = 1.5
            this.link(150)
            this.record('perfect')
            this.events.push({ cue: 'perfect' })
          }
          if (!this.bound) this.udaan?.land(this, this.launched, !!this.lines?.marked, perfect)
        }
        this.airSpeed = 0
        this.bound = 0
        this.diving = this.launched = false
      } else if (this.udaan?.loaded && this.airSpeed < 0 && this.y - this.udaan.lift < 2.1 &&
        this.lines?.move && this.lines.marked) this.cargo?.leadVolley(this)
    }
    return duck
  }

  private impactFraction(o: Thing, last: number, oldX: number, oldVx: number) {
    const depth = o.kind === 'rock' ? 1.13 : o.kind === 'gate' ? 0.48 : 0.83
    const body = (forward: number, radius: number) => {
      const a = contact(o, last, oldX, oldVx, this.size, forward)
      const b = contact(o, this.at, this.x, this.vx, this.size, forward)
      // Keep the full nose reach but don't scale the side padding past the skinned torso.
      const width = Math.min(radius * this.size, 0.5 * this.size + 0.1)
      return sweep(a, b, o.half + width, depth + radius * this.size)
    }
    return Math.min(body(1.93 + this.crouch * 0.04, 0.56), body(0.61, 0.69))
  }

  private loseGround(o: Thing) {
    this.udaan?.reset()
    this.lines?.interrupt(this)
    this.cargo?.interrupt()
    this.fight?.interrupt()
    if (o.kind === 'rock' || o.kind === 'low' || o.kind === 'arch') {
      if (this.powerTime > 0 || this.powerName === 'Thunder') {
        if (!this.powerTime) {
          this.energy = Math.max(0, this.energy - .3)
          if (!this.energy) this.exhausted = true
        }
        o.used = o.deflected = true
        this.events.push({ cue: 'break', item: o, side: Math.sign(o.x) || 1 })
        return
      }
    }
    this.resetCombo()
    // A big Rex is wide enough to brush a carriage he has already dodged.
    const clipped = !!o.train && Math.abs(this.x - obstacleX(o, o.s - this.at)) > o.half
    const knock = o.kind === 'rock' || o.kind === 'low' || o.kind === 'arch' || o.kind === 'fork'
    if (!this.newYear && (this.growth ? knock && (!o.train || clipped) : o.kind !== 'collapse') && (this.guarded > 0 || this.rampage)) {
      o.used = o.deflected = true
      return
    }
    // A hit costs him a size. Gaps, broken ground and a train head-on don't bargain.
    if (this.growth && knock && (!o.train || clipped) && this.growth.shrink()) {
      this.guarded = 1
      this.lastSave = this.time
      this.chain = 0
      if (!this.safar) this.ranks.guard = 0
      if (this.chasing) this.lead = Math.min(this.lead, warningLead - 1)
      o.used = o.kind !== 'fork'
      o.deflected = true
      this.events.push({ cue: 'blocked', item: o })
      return
    }
    // Once he can grow, this rank only means he picked a mango. It feeds the combined powers and saves nobody.
    if (!this.growth && o.kind !== 'collapse' && (this.starter || this.ranks.guard)) {
      const starter = this.starter
      this.starter = false
      this.ranks.guard = 0
      this.refill = !this.newYear && this.time < guardWindow
      if (!starter || !this.newYear) {
        this.guardReady = this.time + (this.refill ? 20 + 4 * clamp((this.time - titanTime) / 60, 0, 1) : 24)
      }
      this.lastSave = this.time
      this.chain = 0
      this.guarded = this.newYear ? 0.7 : 1
      if (this.chasing) this.lead = Math.min(this.lead, warningLead - 1)
      o.used = o.deflected = true
      this.events.push({ cue: 'blocked', item: o })
      return
    }
    this.hit = o
    this.events.push({ cue: 'crash', item: o })
  }

  private crossing(o: Thing) {
    if (o.kind === 'fork') {
      if (this.at < o.s) return
      if (Math.abs(this.x) < o.half) {
        this.loseGround(o)
        if (this.hit) return
        this.x = -o.x
      }
      this.branch = !o.half && Math.abs(this.x) < bridge.split ? -Math.sign(o.x) : Math.sign(this.x)
      if (this.branch * o.x < 0) this.things.find(item => item.kind === 'gap')!.used = true
      o.used = true
    } else if (this.at >= o.s - 3) {
      if (!this.routeOpen && this.y < 0.65) this.loseGround(o)
      else if (this.at >= o.s + 3) {
        o.used = true
        if (this.lines && !this.routeOpen && this.y) this.lines.marked = this.segment?.feature === 'rail' ? 'rail' : 'jump'
        this.shortcut = 1.25
        this.energy = Math.min(1, this.energy + 0.38)
        this.lead = Math.min(maxLead, this.lead + 4)
        this.events.push({ cue: 'shortcut' })
        this.link(250)
        this.record('shortcut')
      }
    }
  }

  // Past the line: the clock has stopped and only the landmark is left.
  private bringDown() {
    this.ticks++
    this.guarded = Math.max(0, this.guarded - step)
    this.rush = Math.max(0, this.rush - step)
    const last = this.at
    const lift = this.finale!.lift(this)
    if (lift !== undefined) { this.y = lift; this.airSpeed = 0 } else if (this.y) this.flight(last, this.x, false)
    this.fight?.update(this)
    const dx = this.finale!.step(this)
    if (this.field) {
      this.sprinting = false
      // They have shrunk him, but not so far that nobody can see who it is.
      this.size = Math.max(this.finale!.state === 'carried' || this.finale!.state === 'beaten' ? .72 : 0, this.growth!.size)
      this.crouch += -this.crouch * .3
      this.bill?.read(this)
      return
    }
    this.distance += dx
    // A hold is only a headbutt from here on.
    if (this.finale!.state !== 'charge') this.sprinting = false
    this.speed += (dx / step - this.speed) * .2
    this.vx += -this.vx * .2
    this.x += this.vx * step
    this.size = this.growth!.size
    this.crouch += -this.crouch * .3
    const stride = this.stride
    this.stride += dx / this.pace
    if (!this.y && Math.floor(this.stride * 2) !== Math.floor(stride * 2)) this.events.push({ cue: 'step' })
    this.bill?.read(this)
  }

  step(steer: number, down: boolean, sprint = false) {
    this.events.length = 0
    if (this.hit || this.finished || this.beaten) return
    if (this.arrived) {
      this.bringDown()
      return
    }
    // One pace for everyone: dares and the daily route have no sprint.
    if (this.kuan?.invite || this.raasta) sprint = false
    this.ticks++
    if (this.combo > 1 && this.time - this.streakAt > 4) this.resetCombo()
    this.perfect = Math.max(0, this.perfect - step)
    this.powerTime = Math.max(0, this.powerTime - step)
    if (this.guardReady && this.time >= this.guardReady &&
      !this.things.some(o => o.kind === 'blessing' && !o.used && o.s >= this.at && o.s - this.at < 28)) {
      this.guardReady = 0
    }
    this.shortcut = Math.max(0, this.shortcut - step)
    this.rush = Math.max(0, this.rush - step)
    this.guarded = Math.max(0, this.guarded - step)
    this.moonlight = Math.max(0, this.moonlight - step)
    // In Safar a held Rush picks itself up again instead of asking for a new press.
    if (!sprint || (this.growth && this.energy > .3)) this.exhausted = false
    // The charge at the end of a string is on the house.
    const charging = !!this.fight?.charging
    const active = this.lantern || charging || (sprint && !this.exhausted && this.energy > 0)
    if (active && !this.sprinting) this.events.push({ cue: 'sprint' })
    this.sprinting = active
    this.sprintTime = active ? this.sprintTime + step : Math.max(0, this.sprintTime - step * 2)
    this.energy = this.lantern ? 1 : clamp(this.energy + step * (active && !charging ? -1 / (3 + 0.65 * this.ranks.wind) : 0.15), 0, 1)
    if (this.energy === 0) this.exhausted = true
    const last = this.at
    const slope = (this.ground(last - 2, this.x) - this.ground(last + 2, this.x)) / 4
    if (!this.y) this.momentum += (clamp(slope * 22, -1, 7) - this.momentum) * 0.038
    const sprintBoost = this.lantern && this.distance < this.boostEnd ? 9
      : (sprint || charging) && active ? 8 - 5 * ease((this.sprintTime - 0.7) / 1.8) : 0
    const pressure = this.safar ? .45 * clamp((this.time - chaseStart) / 105, 0, 1) : this.newYear ? clamp((this.time - chaseStart) / 55, 0, 1)
      : (0.45 * clamp((this.time - chaseStart) / 105, 0, 1) + 0.55 * ease((this.time - guardWindow) / 30)) * (this.growth ? .5 : 1)
    const current = this.safar ? this.levelDistance : this.distance
    const target = 17.5 + Math.min(4.5, current / 16) + 2.6 * Math.min(1, this.rush * 2) + sprintBoost + this.momentum
    const boost = 3 * Math.min(1, this.perfect * 2) + (this.skills && this.monsoon ? 1.8 : 0)
    const drag = this.inPool && !this.y && !this.rush ? 4 * this.tide : 0
    const normal = (Math.min(this.safar ? 30 : 31, target + boost) + pressure * 5 + 4 * Math.min(1, this.shortcut * 2) - drag) * this.gear
    const pace = this.udaan?.pace(this, normal) ?? normal
    if (!this.kuan?.invite) this.speed += (pace - this.speed) * (this.y ? 0.014 : 0.085)
    const dx = this.speed * step
    this.distance += dx
    const oldX = this.x, oldVx = this.vx
    this.vx += (steer * 9.7 - this.vx) * (steer ? 0.168 : 0.26)
    this.x = clamp(this.x + this.vx * step, -edge, edge)
    this.bucketTime = Math.max(0, this.bucketTime - step)
    if (this.swing) {
      this.vx = 0
      this.x = this.swing.x * (1 - ease(this.swingProgress))
      if (this.at >= this.swing.end) {
        this.swing = undefined
        this.bucketTime = .72
        this.events.push({ cue: 'pail' })
      }
    }
    if (Math.abs(this.x) === edge) this.vx = 0
    if (this.at >= bridge.exit || this.at < last) this.branch = 0
    if (this.branch) {
      const inner = bridgeEdge(this.at, !this.fork!.half && this.branch * this.fork!.x < 0)
      if (this.x * this.branch < inner) {
        this.x = this.branch * inner
        this.vx = 0
      }
    }
    const stride = this.stride
    this.stride += dx / this.pace
    this.roll()
    const duck = !this.swing && this.flight(last, oldX, down || this.autoDuck)
    const challenge = this.kuan
    if (challenge && this.at >= last) {
      const { grazed, passed } = challenge
      const well = challenge.well
      if (challenge.goal && this.events.some(e => e.cue === 'jump')) challenge.jumped = true
      challenge.check(this.at, this.x, this.y, bend(this.at) + this.x - bend(well.s) - well.x)
      if (challenge.fate === 'well' && this.endless && this.jugaad === 'ready') {
        this.udaan?.reset()
        this.resetCombo()
        challenge.fate = undefined
        challenge.rescued = true
        this.jugaad = 'spent'
        this.lastSave = this.time
        this.swing = { start: this.at, x: this.x, end: well.s + 6 }
        this.buffer = this.duckUntil = this.crouch = this.vx = 0
        this.events.push({ cue: 'swing' })
      }
      if (challenge.fate) {
        this.udaan?.reset()
        this.lines?.interrupt(this)
        this.cargo?.interrupt()
        this.fight?.interrupt()
        return
      }
      if (this.lines && last < well.s && this.at >= well.s && this.y && !challenge.flewWide && !challenge.built) {
        this.lines.marked = 'jump'
      }
      if (!grazed && challenge.grazed) {
        this.udaan?.reset()
        this.resetCombo()
        this.lead = challenge.invite ? 1 : Math.max(0, this.lead - 2)
        this.events.push({ cue: 'graze' })
      }
      if (!passed && challenge.passed) {
        if (!challenge.grazed) { this.record('well'); this.link(100) }
        this.events.push({ cue: 'pass' })
        if (challenge.passed === 'jump') this.crossings.jumped += challenge.flewWide ? 0 : 1
        else if (challenge.passed === 'bridge') this.crossings.bridged++
        else {
          this.crossings.steered++
          if (challenge.side > 0) this.crossings.right++
        }
        if (!challenge.invite) {
          this.lead = Math.min(maxLead, this.lead + 2)
          if (!challenge.flewWide) this.lastMove = { number: challenge.number, move: challenge.passed }
          if (challenge.passed === 'bridge') {
            this.earnJugaad()
            if (this.terrain === 'market') this.events.push({ cue: 'market' })
          }
        }
      }
      if (challenge.invite) this.lead = Math.min(5.5, this.lead + dx / 55)
      if (!this.safar && last < milestoneBell && this.distance >= milestoneBell && !this.lap) {
        this.energy = 1
        this.events.push({ cue: 'milestone' })
      }
    }
    const previousLead = this.lead
    if (this.chasing) {
      if (this.ticks === chaseStart / step) this.events.push({ cue: 'rumble' })
      this.heldDuck = duck ? this.heldDuck + step : 0
      // Clean travel opens the gap, even on the safe route with no sprint or pickups.
      this.lead = clamp(this.lead + (this.dragging ? -6 * step : dx / 30), 0, maxLead)
    }
    if (!this.y && !this.swing && Math.floor(this.stride * 2) !== Math.floor(stride * 2)) {
      this.events.push({ cue: 'step' })
      if (this.powerTime || (this.titan && (!this.newYear || (this.sprinting && this.at > bridge.exit)))) {
        for (const item of this.things) {
          const radius = this.powerTime ? 12 : this.newYear ? this.reach : 7.2
          if (item.s > this.at + radius) break
          if (item.used || item.s < this.at - radius) continue
          // A loaded rack owns its trailing pots. Titan can't steal the
          // cascade, and a precision fan still needs a deliberate first hit.
          if (item.rack !== undefined && (item.kind === 'pots' || item.fan || (this.level === 20 && !this.powerTime))) continue
          const light = item.kind === 'pots' || item.kind === 'jars' || (item.kind === 'cane' && item.s > bridge.exit)
          const market = this.terrain === 'market' && item.s > bridge.exit && item.kind !== 'wagon' && breakable(item.kind)
          if (market && item.kind === 'pots' && item.s >= 303 && this.kuan?.built) continue
          const rampage = this.powerTime && breakable(item.kind) && item.kind !== 'wagon' && item.kind !== 'cart'
          if (!light && !market && !rampage) continue
          if (item.s >= bridge.entry && item.s < bridge.exit && !this.canPull(item)) continue
          if (this.terrain === 'chute' && chute.fences.includes(item.s)) continue
          if (Math.hypot(item.s - this.at, item.x - this.x) < radius) this.crush(item)
        }
      }
    }
    if (this.at < last) {
      this.lit = 0
      this.reverseFalls = false
      this.lastLanding = this.landing ?? this.lastLanding
      this.landing = undefined
      this.lapStart = this.time
      this.enterLap(this.newYear || this.raasta || this.safar ? this.next : course(this.lap, this.routeSeed, this.lapStart))
    }
    if (this.flooded && last < axle + 4 && this.at >= axle + 4) this.events.push({ cue: 'surge' })
    if (this.safar) {
      const gate = timeGate(this.lap)
      if (last < gate && this.at >= gate) this.events.push({ cue: 'slip' })
    }
    if (this.endless && this.apex && this.roarAge === Infinity && last < 228 && this.at >= 228) {
      this.roarAge = 0
      this.events.push({ cue: 'roar' })
    } else if (this.roarAge < 2.5) {
      const age = this.roarAge
      this.roarAge += step
      for (let bell = 0; bell < echoes.length; bell++) {
        if (!this.newYear && age < echoes[bell] && this.roarAge >= echoes[bell]) this.events.push({ cue: 'chime', bell })
      }
    }
    if (this.distance - dx < this.rushEnd && !this.lantern) {
      this.sprintTime = 0
      this.events.push({ cue: 'finish' })
    }
    for (let i = 0; i < torches.length; i++) {
      if (last >= torches[i] || this.at < torches[i] || !active || this.lantern) continue
      this.lit |= 1 << i
      if (++this.lights === 3) {
        this.lights = 0
        this.rushStart = this.lap * length + torches[i]
        // Keep the energy reward, but release forced acceleration ahead of a decision.
        const hazard = this.things.find(o => !o.used && o.s > this.at && isHazard(o))
        const nextHazard = this.next.find(isHazard)
        const clearance = (hazard?.s ?? (nextHazard ? length + nextHazard.s : Infinity)) - torches[i]
        this.rushEnd = this.rushStart + 46
        this.boostEnd = this.rushStart + clamp(clearance - 30, 0, 46)
        this.lead = Math.min(maxLead, this.lead + 2)
        this.exhausted = false
        this.events.push({ cue: 'lantern' })
      } else {
        this.events.push({ cue: 'torch' })
      }
    }
    if (!this.growth && this.ticks === this.titanAt / step) {
      this.events.push({ cue: 'minute' })
    }
    const scale = this.growth ? this.growth.size : this.titan ? titanSize : this.apex ? apexSize
      : this.hunter ? 1.46 + (this.fruit - threshold) * 0.009 : 1 + this.fruit * 0.026
    if (!challenge?.invite) this.size += (scale - this.size) * 0.065
    // The Titan's snout reaches past the old seven-metre collision window.
    const lookahead = Math.max(7, 2.55 * this.size + 1.2)
    for (const o of this.things) {
      const gap = o.s - this.at
      if (gap > lookahead) break
      // Count a clean pass once, even for jumps and ducks already marked used.
      // The gap has its own reward and is skipped entirely on the safe bridge.
      if (gap < -1.6 && last - o.s <= 1.6) {
        if (o.kind === 'gate' && !o.used) this.chain = 0
        if (o.kind === 'arch') this.duckUntil = 0
        if (!this.dragging && !o.deflected && o.kind !== 'gap' && isHazard(o)) {
          this.lead = Math.min(maxLead, this.lead + 2)
          if (o.kind !== 'fork') this.link(100)
          if (o.train) this.record('train')
          if (o.kind === 'arch') {
            this.record('duck')
            if (this.lines && this.freshDuck) this.events.push({ cue: 'clearBeam' })
            this.freshDuck = false
          }
        }
      }
      if (o.used) continue
      if (o.gold) {
        if (gap < -1.6) continue
        const met = o.kind === 'low' ? gap <= .63 + this.size * .42 : Number.isFinite(this.impactFraction(o, last, oldX, oldVx))
        if (this.smashes(o, gap, met)) {
          o.used = o.deflected = true
          this.crushed++
          this.link(100)
          this.lead = Math.min(maxLead, this.lead + 2)
          this.rush = 1.1
          this.events.push({ cue: 'break', item: o, side: Math.sign(o.x - this.x) || 1, direct: true })
          continue
        }
        // Cracked is not broken. He can still jump it, duck it or go round it, but not walk through it.
        if ((o.kind === 'low' && this.y > .89) || (o.kind === 'arch' && duck)) {
          if (gap >= -.6) continue
          o.used = true
          if (o.kind === 'low' && this.lines) this.lines.marked = 'jump'
        } else if (met && (o.kind !== 'low' || Math.abs(this.x - o.x) <= o.half + .32)) this.loseGround(o)
        continue
      }
      if (o.kind === 'grape') {
        // Each chime tests steering, independent of jump height, size and fruit magnets.
        if (gap <= 1.7 * this.size && Math.abs(this.x - o.x) <= o.half) this.ring(o, true)
        else if (gap < -1.6) this.ring(o, false)
        continue
      }
      if (o.kind === 'fork' || o.kind === 'gap') {
        this.crossing(o)
        if (this.hit) break
        continue
      }
      if (gap < -1.6) continue
      const food = o.kind === 'mango' || o.kind === 'guava'
      if (breakable(o.kind)) {
        if (this.y > (o.kind === 'pots' ? 0.65 : 1.4) || (this.diving && (o.kind === 'cart' || o.kind === 'stack'))) continue
        if (gap <= 0.6 + 0.93 * this.size && Math.abs(this.x - o.x) <= o.half + 0.38 * this.size) this.crush(o, 'contact')
        continue
      }
      // Knee-high, he goes clean under what a grown Rex has to duck.
      if (o.kind === 'arch' && this.growth && (o.high ? !o.looms : this.growth.slips)) {
        if (gap < -.6) o.used = true
        continue
      }
      const move = action(o)
      let f: number
      if (move && move !== 'jump') {
        f = this.impactFraction(o, last, oldX, oldVx)
        if (!Number.isFinite(f)) continue
      } else {
        const reach = food ? 1.7 * this.size : move === 'jump' ? 0.63 + this.size * 0.42 : 1.08
        if (gap > reach) continue
        f = clamp((gap + dx - reach) / dx, 0, 1)
        const side = Math.abs(oldX + f * (this.x - oldX) - o.x)
        if (side > (food ? this.pull : o.half + 0.32)) continue
      }
      if (food) {
        if (!this.canPull(o)) continue
        const verticalReach = o.lift > 1.6 ? 1.85 : this.ranks.lotus ? Infinity : 1.06
        if (Math.abs(this.y - (this.udaan?.fruitHeight(o) ?? o.lift)) > verticalReach) continue
        o.used = true
        this.eat()
      } else if (o.kind === 'blessing') {
        o.used = true
        const power = this.choice(o.s, this.x < 0)
        this.ranks[power] = Math.min(power === 'guard' ? 1 : 3, this.ranks[power] + 1)
        if (power === 'guard') this.growth?.gain(this)
        if (power === 'guard') this.refill = false
        this.energy = Math.min(1, this.energy + 0.22)
        this.events.push({ cue: 'blessing', power })
        this.combine()
      } else if (o.kind === 'tape') {
        if (this.y > 1.4) continue
        o.used = true
        this.tapes |= 1 << this.chapter
        this.events.push({ cue: 'tape', item: o })
      } else if (o.kind === 'moon' || o.kind === 'crown') {
        if (o.kind === 'moon') {
          if (this.y > 0.24) continue
          this.moonlight = 9
        } else {
          if (this.y < 1.07 || this.crowned) continue
          this.crowned = true
        }
        o.used = true
        this.events.push({ cue: o.kind })
      } else if (o.kind === 'brush') {
        if (this.y > 0.48) continue
        o.used = true
        this.events.push({ cue: 'rustle', item: o })
      } else if (move === 'smash') {
        o.used = true
        this.collectGuard(o)
        if (o.s === openingGate) this.rackFall = 0.28
        if (!this.safar && o.s === rushGate && this.apex && this.sprinting && Math.abs(this.x) < 1.5) {
          this.splinterS = o.s
          this.events.push({ cue: 'splinters', item: o })
        }
        this.wrecked++
        this.link(75)
        this.lead = Math.min(maxLead, this.lead + 1.15)
        this.bestChain = Math.max(this.bestChain, ++this.chain)
        this.energy = Math.min(1, this.energy + (this.apex ? 0.18 : this.hunter ? 0.14 : 0.1))
        this.rush = 1.28
        this.events.push({ cue: 'smash', item: o })
      } else if ((move === 'jump' && this.y > 0.89) || (move === 'duck' && duck)) {
        if (gap < -0.6) {
          o.used = true
          if (move === 'jump' && this.lines) this.lines.marked = 'jump'
        }
      } else {
        this.loseGround(o)
        if (!this.hit) continue
        this.distance -= dx * (1 - f)
        this.x = oldX + (this.x - oldX) * f
        this.vx = oldVx + (this.vx - oldVx) * f
        this.stride = stride + (this.stride - stride) * f
        break
      }
    }
    // Resolve all rewards first. A brief recovery pauses but doesn't reset the grace period.
    if (!this.inDanger) this.caughtTicks = 0
    else if (!this.hit) {
      if (previousLead >= warningLead || (!this.lead && previousLead > 0 && !this.caughtTicks)) {
        this.events.push({ cue: 'warning' })
      }
      // The ramp takes control of takeoff. Give the player the full landing before resuming the countdown.
      if (!this.lead && !this.launched) {
        if (this.caughtTicks >= recoveryTime / step) {
          this.loseGround({ kind: 'collapse', s: this.at, x: this.x, half: 0, lift: 0, used: true })
        } else this.caughtTicks++
      }
    }
    if (!this.hit) this.smash?.update(this, step)
    this.lines?.resolve(this)
    if (!this.hit) {
      this.fight?.update(this)
      this.cargo?.update(this, step)
      if (this.battered.length) this.battered = this.battered.filter(({ item, at }) => {
        if (this.time < at) return !item.used
        if (!item.used) this.crush(item)
        return false
      })
    }
    if (!this.hit && !this.arrived) this.flock?.update(this)
    this.bill?.read(this)
    this.growth?.feed(this)
    if (this.arrived && !this.hit) {
      this.clearedAt = this.time
      this.lead = maxLead
      this.finale?.begin(this)
    }
    if (this.starter && this.endless && !this.growth && this.distance >= firstGate + 2) {
      this.starter = false
      this.ranks.guard = 1
      this.events.push({ cue: 'shield', power: 'guard' })
      this.combine()
    }
    if (this.newYear && this.distance >= firstWall) this.starter = false
    if (challenge?.invite && this.at >= challenge.finish) challenge.complete(this.fruit, this.cascades)
    if (this.raasta && !this.hit && this.distance >= raastaEnd) {
      this.kuan!.fate = 'clear'
      this.kuan!.missed = !this.goalMet
    }
    if (!this.hit && last < this.marker && this.at >= this.marker) return this.snapshot()
  }
}

export type Checkpoint = NonNullable<ReturnType<Run['step']>>
