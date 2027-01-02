import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bridge, clamp, Run } from '../src/run.ts'
import { chapters, levels, levelsPerChapter } from '../src/safar.ts'

// Mixes it up at the end of a level, a blow every quarter of a second: taps, charges at whatever
// is nearest, and gets out of the way when something big winds up.
export function spar(run: Run) {
  const flock = run.flock!, field = run.field, { state } = run.finale!
  if (!['break', 'mob'].includes(state) || run.ticks % 15) return
  const turn = Math.floor(run.ticks / 15) % 6
  if (!field || turn % 3 === 0 && !flock.jumpNow && flock.load < .4) return run.tap()
  const to = flock.jumpNow ? { x: run.distance - flock.boss!.d, d: flock.boss!.x - run.x }
    : flock.load > .4 ? { x: turn % 2 ? 1 : -1, d: 0 } : flock.prey(run, 60) ?? field.nearest(run, 60)?.t ?? { x: 0, d: field.near + field.deep / 2 }
  const free = flock.jumpNow || flock.load > .4
  field.aimed = { x: free ? to.x : to.x - run.x, d: free ? to.d : to.d - run.distance, at: run.time }
  run.swipe(turn % 3 === 1 ? -1 : 1)
}

// Ordinary inputs only. The safe line skips scoring targets and shortcuts.
export function attempt(run: Run, style: 'skill' | 'race' | 'safe') {
  const race = style === 'race', safe = style === 'safe'
  const skill = levels[run.level].skill
  let refill = false
  let lastPower = -Infinity
  let nextTap = 0
  while (!run.finished && !run.hit && !run.beaten && run.time < 190) {
    if (run.arrived) {
      spar(run)
      run.step(0, false)
      continue
    }
    // Only the skill line smashes for its supper. The race line just breaks what is in its way,
    // and the safe line never taps at all until there is somebody to fight.
    if (!safe && run.crack) run.tap(-1)
    if (!race && !safe && run.time >= nextTap && !run.y) {
      run.tap(-1)
      nextTap = run.time + .5
    }
    const s = run.at, k = run.kuan
    const well = k ? k.well.s - s : Infinity
    let x = 0, duck = false, jump = false
    if (k && well > -7 && well < 41) {
      x = k.index === 0 ? -2.8 : k.index === 1 ? 2.6 : safe ? 4.25 : k.built ? 0 : well > 23 ? -2.65 : -3.5
    }
    if (s > 47 && s < 84 && run.segment?.ramp && well < 0) x = run.cart.x
    if (run.launched && s < 97 && !run.cart.used) {
      x = run.cart.x
      if (!race && !safe && run.onTarget && skill !== 'glide') run.stomp()
    }
    if (s > 181 && s < 263 && run.terrain === 'chute') x = run.log?.x ?? 0
    if (run.finisher && !race && !safe && run.onTarget) run.stomp()
    const gift = run.segment!.blessing
    if (!safe && s > gift - 24 && s < gift && well > 32) {
      const power = !run.ranks.guard ? 'guard' : !run.ranks.lotus ? 'lotus' : 'wind'
      x = run.choice(gift, true) === power ? -2 : 2
    }
    if (!race && !safe && skill === 'perfect' && s >= 22 && s < 23 && !run.y) jump = true
    if (!race && !safe && ['vehicle', 'chain', 'smash', 'damage'].includes(skill)) {
      const target = run.things.find(o => !o.used && o.s > s && o.s < s + 28 &&
        (o.vehicle || ['barrow', 'stall', 'gate', 'tower'].includes(o.kind)))
      if (target && well > 22) x = target.x
    }
    for (const o of run.things) {
      const gap = o.s - s
      if (gap > 36) break
      if (o.used || gap < -2 || (o.gold && !safe) || (o.high && !o.looms)) continue
      if (o.kind === 'rock') x = -Math.sign(o.x) * 3.6
      if (o.kind === 'arch' && gap < Math.max(17, .6 * run.speed)) duck = true
      if (o.kind === 'low' && gap > 3 && gap < Math.max(6, .4 * run.speed) && !run.y) jump = true
      if (o.kind === 'fork' || o.kind === 'gap') x = safe ? -o.x : o.x
      if (!safe && o.kind === 'gap' && !run.routeOpen && !run.y && gap > 7 && gap < Math.min(15, .46 * run.speed)) jump = true
    }
    if (run.branch) x = run.branch * (bridge.lane + .2)
    if (jump) run.jump()
    if (run.energy < .1) refill = true
    if (run.energy > .66) refill = false
    const save = run.step(clamp((x - run.x - run.vx * .065) / .7, -1, 1), duck, race && !refill)
    if (save) assert.fail('Story wrote an Endless checkpoint')
    if (safe && run.events.some(e => e.cue === 'blocked' || e.cue === 'swing' || e.cue === 'graze')) {
      assert.fail(`Safe route needed a save or grazed the rim at ${run.levelDistance} m`)
    }
    if (skill === 'pralay' && run.events.some(e => e.cue === 'power')) {
      assert.ok(run.time - lastPower >= 30)
      assert.ok(run.events.some(e => e.cue === 'blessing' || e.cue === 'shield'))
      lastPower = run.time
    }
  }
  assert.ok(run.finished && run.arrived, `${levels[run.level].name} failed at ${run.levelDistance} m: ${run.beaten ? `carried off by ${run.flock!.left}` : run.hit?.kind ?? run.kuan?.fate}`)
  return run
}

export function finishes(i: number) {
  for (let j = 0; j < levelsPerChapter; j++) {
    const level = levels[i * levelsPerChapter + j]
    test(`${chapters[i].name} / ${level.name}: all three stars are attainable`, () => {
      const skill = attempt(Run.journey(i, j), 'skill')
      const race = attempt(Run.journey(i, j), 'race')
      const safe = attempt(Run.journey(i, j), 'safe')
      if (i === 4 && ['smash', 'chain', 'bridge', 'damage'].includes(level.skill)) {
        assert.ok(!safe.skillMet, `${level.name} awarded the skill star on the bypass (${safe.skillCount})`)
      }
      assert.equal(skill.tapes, j === 2 ? 1 << i : 0)
      assert.ok(skill.skillMet, `${skill.skillCount} / ${level.goal}`)
      // Holding Rush the whole way is the only thing that beats the usual minute by much.
      assert.ok(race.levelTime >= 45 && race.levelTime < safe.levelTime, `race: ${race.levelTime}s`)
      for (const run of [skill, safe]) {
        assert.ok(run.levelTime >= 55 && run.levelTime <= 90, `stage duration: ${run.levelTime}s`)
      }
      assert.ok(race.levelTime <= level.par, `time star: ${race.levelTime}s > ${level.par}s`)
    })
  }
}
