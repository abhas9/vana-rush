import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clamp, Run, step } from '../src/run.ts'
import { levels, levelsPerChapter } from '../src/levels.ts'
import { Tutorial } from '../src/tutorial.ts'

function drive(run: Run, x = 0, rush = false) {
  run.step(clamp((x - run.x - run.vx * .065) / .7, -1, 1), false, rush)
  assert.ok(!run.hit && !run.finished, `Run stopped at ${run.levelDistance}`)
}

test('the kite lane trades the cart line for altitude, not a longer jump into the next decision', () => {
  for (const rush of [false, true]) {
    for (const x of [0, 2.4]) {
      const r = Run.journey(1, 0)
      let peak = 0, aim = false
      while (!r.landing && r.time < 8) {
        drive(r, x, rush)
        peak = Math.max(peak, r.y)
        if (r.launched && r.onTarget) aim = true
      }
      assert.ok(r.landing)
      assert.equal(aim, x === 0)
      assert.equal(r.skillCount, 1)
      assert.equal(r.events.some(e => e.cue === 'udaan'), x > 0)
      assert.ok(x ? peak > 13 && r.landing.s >= 115 && r.landing.s < 121 : peak < 10)
      assert.ok(!r.things.find(o => o.kind === 'blessing')!.used)
      if (!rush) {
        const touchdown = r.speed
        for (let n = 0; n < 60; n++) drive(r, x)
        assert.ok(r.speed >= touchdown - .1)
      }
    }
  }
})

test('a high dive still Stomps, sweeping cargo without a glide or landing carry', () => {
  const r = Run.journey(1, 0)
  while (r.at < 99) drive(r, 2.4)
  assert.ok(r.udaan!.soaring)
  r.swipeDown()
  while (!r.landing) drive(r, 2.4)
  assert.ok(r.events.some(e => e.cue === 'stomp'))
  assert.equal(r.udaan!.carrying, false)
  assert.equal(r.skillCount, 0)
  assert.ok(r.cargo!.broken)
})

test('early second swipe loads the next crest; the volley starts before touchdown and counts each melon once', () => {
  const r = Run.journey(1, 3)
  while (r.at < 22.5) drive(r)
  r.jump(false)
  while (r.at < 30) drive(r)
  r.tap()
  while (r.at < 45) drive(r)
  assert.ok(r.y)
  r.jump(false)
  const seen = new Set()
  let high = 0, early = false, pressed = false
  while (r.at < 130) {
    drive(r)
    if (r.udaan!.loaded) {
      high = Math.max(high, r.y)
      if (!pressed) { r.tap(); pressed = true }
    }
    for (const e of r.events) if (e.piece?.cargo) {
      assert.ok(!seen.has(e.piece))
      seen.add(e.piece)
      if (r.udaan!.loaded && r.y) early = true
    }
  }
  assert.ok(high > 8 && early)
  assert.equal(r.ranks.guard, 1)
  assert.deepEqual(r.lines!.best?.moves, ['drag', 'whip'])
  assert.equal(r.cargo!.broken, seen.size)
})

test('direct hits accelerate the Ring Road row, taper over the seam and never revive a saved run', () => {
  for (const x of [0, 4.7]) {
    const run = Run.journey()
    run.distance = 270
    run.x = x
    let end = 0
    while (run.distance < 356) {
      drive(run, x)
      if (run.events.some(e => e.cue === 'surfrun')) end++
    }
    assert.equal(end, x ? 0 : 1)
    assert.ok(x ? run.speed < 27 : run.speed > 34)
    while (run.distance < 398) drive(run, x)
    assert.equal(run.udaan!.carrying, false)
    assert.equal(run.udaan!.splits.length, 1)
  }
  const hit = Run.journey()
  while (hit.at < 235) drive(hit)
  assert.equal(hit.udaan!.clean, false)
  assert.equal(hit.udaan!.carrying, false)
})

test('speed rows and high lanes respect the real next section, not the start of the level', () => {
  for (let i = 0; i < levels.length; i++) {
    const run = Run.journey(Math.floor(i / levelsPerChapter), i % levelsPerChapter)
    for (const section of levels[i].sections.slice(0, -1)) {
      if (run.udaan!.lane) assert.ok(!run.fork && !run.kuan && section.ramp)
      if (run.udaan!.fastRow) {
        assert.ok(!run.smash!.flanking)
        const remaining = 360 - run.smash!.pieces.at(-1)!.s
        assert.ok(!run.next.some(o => ['low', 'rock', 'arch', 'blessing', 'tape'].includes(o.kind) && o.s + remaining < 65))
      }
      run.distance = (run.lap + 1) * 360 - step
      drive(run)
    }
  }
  for (const run of [new Tutorial(), Run.midnight(), Run.wells()]) assert.equal(run.udaan, undefined)
})
