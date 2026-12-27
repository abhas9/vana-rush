import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bridge, clamp, Run } from '../src/run.ts'
import { chapters, levels, levelsPerChapter } from '../src/safar.ts'

// Two players using only ordinary inputs: one earns the skill star without
// sprinting, the other takes timed shortcuts and lets the ramp carry them.
function attempt(run: Run, race: boolean) {
  const skill = levels[run.level].skill
  let refill = false
  while (!run.finished && !run.hit && run.time < 90) {
    const s = run.at, k = run.kuan
    const well = k ? k.well.s - s : Infinity
    let x = 0, duck = false, jump = false
    if (k && well > -7 && well < 41) {
      x = k.index === 0 ? -2.8 : k.index === 1 ? 2.6 : k.built ? 0 : well > 23 ? -2.65 : -3.5
    }
    if (s > 47 && s < 84 && run.segment?.ramp && well < 0) x = run.cart.x
    if (run.launched && s < 97 && !run.cart.used) {
      x = run.cart.x
      if (!race && run.onTarget && skill !== 'glide') run.stomp()
    }
    if (s > 181 && s < 263 && run.terrain === 'chute') x = run.log?.x ?? 0
    if (run.finisher && !race && run.onTarget) run.stomp()
    if (s > 94 && s < 120) {
      const power = !run.ranks.guard ? 'guard' : !run.ranks.lotus ? 'lotus' : 'wind'
      x = run.choice(119, true) === power ? -2 : 2
    }
    if (s >= 119 && s < 133) x = 0
    if (!race && skill === 'perfect' && s >= 22 && s < 23 && !run.y) jump = true
    if (!race && ['vehicle', 'chain', 'smash', 'score'].includes(skill)) {
      const target = run.things.find(o => !o.used && o.s > s && o.s < s + 28 &&
        (o.vehicle || ['barrow', 'stall', 'gate', 'tower'].includes(o.kind)))
      if (target && well > 22) x = target.x
    }
    for (const o of run.things) {
      const gap = o.s - s
      if (gap > 36) break
      if (o.used || gap < -2) continue
      if (o.kind === 'rock') x = -Math.sign(o.x) * 3.6
      if (o.kind === 'arch' && gap < 17) duck = true
      if (o.kind === 'low' && gap > 6 && gap < Math.min(16, .49 * run.speed) && !run.y) jump = true
      if (o.kind === 'fork' || o.kind === 'gap') x = o.x
      if (o.kind === 'gap' && !run.routeOpen && !run.y && gap > 7 && gap < Math.min(15, .46 * run.speed)) jump = true
    }
    if (run.branch) x = run.branch * (bridge.lane + .2)
    if (jump) run.jump()
    if (run.energy < .1) refill = true
    if (run.energy > .66) refill = false
    const save = run.step(clamp((x - run.x - run.vx * .065) / .7, -1, 1), duck, race && !refill)
    if (save) assert.fail('Story wrote an Endless checkpoint')
  }
  assert.ok(run.arrived, `${levels[run.level].name} failed at ${run.levelDistance} m: ${run.hit?.kind ?? run.kuan?.fate}`)
  return run
}

export function finishes(i: number) {
  for (let j = 0; j < levelsPerChapter; j++) {
    const level = levels[i * levelsPerChapter + j]
    test(`${chapters[i].name} / ${level.name}: all three stars are attainable`, () => {
      const skill = attempt(Run.journey(i, j), false)
      const race = attempt(Run.journey(i, j), true)
      assert.equal(skill.tapes, j === 2 ? 1 << i : 0)
      assert.ok(skill.skillMet, `${skill.skillCount} / ${level.goal}`)
      for (const run of [skill, race]) {
        assert.ok(run.levelTime >= 60 && run.levelTime <= 90, `stage duration: ${run.levelTime}s`)
      }
      assert.ok(race.levelTime <= level.par, `time star: ${race.levelTime}s > ${level.par}s`)
    })
  }
}
