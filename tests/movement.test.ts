import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, type Thing } from '../src/run.ts'
import { raasta } from '../src/kuan.ts'

function approach(kind: Thing['kind'], at = 24) {
  const run = new Run(0)
  run.things = [{ kind, x: 0, s: at, used: false, half: 2.5, lift: 0 }]
  run.distance = at - 1
  return run
}

test('Monsoon accelerates Rush; Thunder pays for a hit without spending Guard', () => {
  const normal = new Run(0), wet = new Run(0)
  wet.ranks.lotus = wet.ranks.wind = 1
  for (let i = 0; i < 24; i++) {
    normal.step(0, false, true)
    wet.step(0, false, true)
  }
  assert.ok(wet.speed > normal.speed && wet.pull > normal.pull)
  const run = approach('low')
  run.ranks.wind = run.ranks.guard = 1
  run.step(0, false, true)
  assert.ok(run.energy < .71 && run.energy > .68)
  assert.equal(run.ranks.guard, 1)
  assert.equal(run.things[0].deflected, true)
  assert.equal(run.hit, undefined)
})

test('Earthquake extends a real midair Stomp to a rack outside normal reach', () => {
  for (const guard of [0, 1]) {
    const run = new Run(0)
    run.ranks.lotus = 1
    run.ranks.guard = guard
    run.things = []
    run.jump()
    for (let i = 0; i < 9; i++) run.step(0, false)
    run.things = [{ kind: 'pots', x: 4.85, s: run.at + 1, half: .4, lift: 0, used: false }]
    run.stomp()
    while (run.y) run.step(0, false)
    assert.equal(run.crushed, guard)
  }
})

test('Pralay expires and cannot auto-rescue a well, a collapse or a daily run', () => {
  function powered() {
    const r = approach('blessing')
    r.ranks.lotus = r.ranks.guard = r.ranks.wind = 1
    r.step(0, false)
    assert.equal(r.powerName, 'Pralay')
    return r
  }
  const well = powered()
  for (let i = 0; i < 120 && !well.finished; i++) well.step(0, false)
  assert.equal(well.kuan?.fate, 'well')
  const expiring = powered()
  expiring.kuan = undefined
  for (let i = 0; i < 361; i++) expiring.step(0, false)
  assert.equal(expiring.powerTime, 0)
  const collapse = Run.journey(0)
  while (collapse.time < 16) collapse.step(0, false)
  collapse.powerTime = 6
  collapse.lead = 0
  for (let i = 0; i < 250 && !collapse.hit; i++) collapse.step(0, true)
  assert.equal(collapse.hit?.kind, 'collapse')
  const daily = Run.today(raasta('2026-12-27'))
  daily.ranks.lotus = daily.ranks.wind = daily.ranks.guard = 1
  daily.step(0, false, true)
  assert.equal(daily.powerName, '')
  assert.equal(daily.score, 0)
})

test('combos require separate actions and reset on a save or inactivity', () => {
  const run = approach('gate')
  run.things.push({ ...run.things[0], s: 25 }, { ...run.things[0], s: 34 })
  run.step(0, false)
  assert.equal(run.combo, 1)
  for (let i = 0; i < 44; i++) run.step(0, false)
  assert.equal(run.combo, 2)
  run.ranks.guard = 1
  run.things.push({ ...run.things[0], kind: 'rock', used: false, s: run.at + 3 })
  run.step(0, false)
  assert.equal(run.combo, 1)
  assert.equal(run.bestCombo, 2)
  // Isolate the timeout from the automatic launch at the ford.
  const idle = approach('gate', 134)
  idle.kuan = undefined
  idle.things.push({ ...idle.things[0], s: 146 })
  for (let i = 0; i < 50; i++) idle.step(0, false)
  assert.equal(idle.combo, 2)
  for (let i = 0; i < 241; i++) idle.step(0, false)
  assert.equal(idle.combo, 1)
})
