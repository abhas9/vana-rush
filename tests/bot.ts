import { Kuan, wagon } from '../src/kuan.ts'
import { Run, action } from '../src/run.ts'

// A copy that can be played forward without touching the original. structuredClone keeps the
// shared references between `things`, `cart` and `fork`; only the prototypes need restoring.
function branch(run: Run): Run {
  const copy = Object.assign(Object.create(Run.prototype), structuredClone({ ...run }))
  if (copy.kuan) Object.setPrototypeOf(copy.kuan, Kuan.prototype)
  return copy
}

type Move = { steer: number; jump?: boolean; duck?: boolean; stomp?: boolean }
const moves: Move[] = [
  { steer: 0 }, { steer: -1 }, { steer: 1 }, { steer: 0, jump: true }, { steer: 0, duck: true },
  { steer: -1, jump: true }, { steer: 1, jump: true }, { steer: -1, duck: true }, { steer: 1, duck: true },
]
const dive: Move = { steer: 0, stomp: true }
const hold = 9
const dead = (run: Run) => !!run.hit || (!!run.kuan?.fate && run.kuan.fate !== 'clear')

function apply(run: Run, move: Move, ticks: number) {
  if (move.jump) run.jump()
  if (move.stomp) run.stomp()
  for (let i = 0; i < ticks && !dead(run) && !run.finished; i++) run.step(move.steer, !!move.duck)
}

// Where a player chasing today's goal would steer.
function goalLine(run: Run) {
  const goal = run.raasta?.goal, k = run.kuan, gap = k ? k.well.s - run.at : 0
  if (!k || run.goalMet) return
  if (goal === 'bridge' && k.index === 2) return k.built ? gap > 0 ? k.well.x : undefined : gap > 27 && gap < 62 ? wagon.x : undefined
  if (goal === 'right' && k.index === 1 && gap > 0 && gap < 44) return k.well.x + k.well.radius + .62
  if (goal === 'jump' && gap > 0 && gap < 34) return k.well.x
  if (goal === 'combo' && run.at > 56 && run.at < 88) return run.cart.x
}

// Damage counts too: a line that burns the shield is only used when nothing cleaner exists.
function score(run: Run, before: Run) {
  if (dead(run)) return run.distance - before.distance - 1000
  const spent = Number(before.ranks.guard > run.ranks.guard) + Number(before.jugaad === 'ready' && run.jugaad === 'spent')
  const target = run.things.find(o => !o.used && o.s > run.at && (o.kind === 'tape' || o.kind === 'mango'))
  const line = goalLine(run)
  const aim = line !== undefined ? 3 * Math.abs(run.x - line) : target && target.s - run.at < 40 ? Math.abs(run.x - target.x) : Math.abs(run.x) * .5
  const goal = run.raasta ? 40 * (Math.min(run.goalCount, run.raasta.target) - before.goalCount) * (run.raasta.unit === 'mangoes' ? .1 : 1) + (run.raasta.goal === 'bridge' && run.kuan?.built ? 25 : 0) : 0
  return 100 + goal - 60 * spent - aim + .4 * run.lead + (run.tapes > before.tapes ? 20 : 0)
}

export const holdTicks = hold

// `until` stops early, for testing one chapter at a time. `tape` collects the inputs for playback.
export function play(run: Run, limit = 60 * 260, tape: number[][] = [], until = Infinity) {
  let saves = 0
  for (let ticks = 0; ticks < limit && run.distance < until && !dead(run) && !run.finished; ticks += hold) {
    let best = moves[0], top = -Infinity
    for (const move of run.raasta?.goal === 'combo' && run.launched && !run.diving ? [...moves, dive] : moves) {
      const trial = branch(run)
      apply(trial, move, hold)
      let value = -Infinity
      for (const next of moves.slice(0, 5)) {
        if (value > 0 && next.steer) continue
        const end = branch(trial)
        apply(end, next, hold * 2)
        apply(end, { steer: 0 }, 36)
        value = Math.max(value, score(end, run))
      }
      if (value > top) { top = value; best = move }
    }
    tape.push([best.steer, best.jump ? 1 : 0, best.duck ? 1 : 0])
    if (best.jump) run.jump()
    if (best.stomp) run.stomp()
    for (let i = 0; i < hold && !dead(run) && !run.finished; i++) {
      run.step(best.steer, !!best.duck)
      saves += run.events.filter(e => e.cue === 'blocked' || e.cue === 'swing').length
    }
  }
  return { alive: !dead(run), distance: run.distance, time: run.time, saves, tapes: run.tapes, arrived: run.arrived,
    cause: run.hit ? `${run.hit.kind} (${action(run.hit)})` : run.kuan?.fate }
}
