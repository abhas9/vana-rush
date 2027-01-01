import { Bill } from './bill.ts'
import { largest } from './growth.ts'
import { checkpointAt, edge, length, step, type Checkpoint } from './run.ts'

// Older saves predate lapStart and smash refills. Run.resume maps their pickup indices.
const key = 'vana.checkpoint.1'

function between(n: number, min: number, max: number) {
  return Number.isFinite(n) && n >= min && n <= max
}

function count(n: number, max: number) {
  return Number.isSafeInteger(n) && between(n, 0, max)
}

export function loadCheckpoint(): Checkpoint | undefined {
  try {
    const s: Checkpoint = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!s || !count(s.distance, Number.MAX_SAFE_INTEGER) || !count(s.seed, 0xffffff)) return
    if (s.jugaad !== undefined && !['empty', 'ready', 'spent'].includes(s.jugaad)) return
    if (s.score !== undefined && (!count(s.score, Number.MAX_SAFE_INTEGER) ||
      !count(s.combo, 5) || !s.combo || !count(s.bestCombo, 5) || s.bestCombo < s.combo ||
      !between(s.streakAt, -10, s.ticks * step) || !between(s.powerTime, 0, 6) ||
      !between(s.powerReady, 0, s.ticks * step + 30) || typeof s.routeOpen !== 'boolean' ||
      !between(s.perfect, 0, 1.5))) return
    const lap = Math.floor(s.distance / length)
    const marker = checkpointAt(lap)
    if (!marker || s.distance !== lap * length + marker || !count(s.ticks, s.distance * 6) ||
      s.ticks < s.distance || !between(s.size, .2, largest)) return
    // Newer saves know how much he has broken, and what it came to.
    if ((s.bulk !== undefined && !between(s.bulk, 0, Number.MAX_SAFE_INTEGER)) || (s.hits !== undefined && !count(s.hits, s.ticks)) ||
      (s.bill !== undefined && !Bill.valid(s.bill))) return
    if ((s.lapStart !== undefined && !between(s.lapStart, 0, s.ticks / 60)) ||
      (s.refill !== undefined && typeof s.refill !== 'boolean')) return
    if (!count(s.ranks?.lotus, 3) || !count(s.ranks?.wind, 3) || !count(s.ranks?.guard, 1) ||
      !between(s.guardReady, 0, s.ticks / 60 + 24) || !between(s.moonlight, 0, 9) ||
      typeof s.crowned !== 'boolean' || typeof s.roared !== 'boolean') return
    if (!count(s.lights, 2) || !count(s.lit, 63) || !between(s.rushStart, -100, s.distance) ||
      !between(s.rushEnd, s.rushStart, s.rushStart + 46) || !between(s.boostEnd, s.rushStart, s.rushEnd)) return
    if (![s.fruit, s.wrecked, s.crushed].every(n => count(n, s.distance)) ||
      !count(s.bestChain, s.wrecked) || !count(s.chain, s.bestChain) || !count(s.cascades, lap + 1) ||
      !between(s.reward, 0, 0.44) || !between(s.rewardX, -edge, edge)) return
    if (!Array.isArray(s.taken) || s.taken.length > 8 || !s.taken.every(i => count(i, 255))) return
    return s
  } catch { /* Missing or invalid saves must never block a fresh run. */ }
}

export function storeCheckpoint(save: Checkpoint) {
  try {
    localStorage.setItem(key, JSON.stringify(save))
    return true
  } catch { return false }
}
