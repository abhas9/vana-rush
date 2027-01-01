import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landmarkPrice, parseDare } from '../src/bill.ts'
import { landmarkAt } from '../src/finale.ts'
import { largest, sizes } from '../src/growth.ts'
import { Prologue } from '../src/prologue.ts'
import { action, length, Run, type Thing } from '../src/run.ts'
import { lapsPerLevel } from '../src/levels.ts'

const grown = (level: number, tier: number) => {
  const run = Run.journey(Math.floor(level / 5), level % 5)
  while (run.growth!.tier < tier) run.growth!.gain(run)
  run.size = run.growth!.size
  run.events.length = 0
  return run
}
const place = (run: Run, o: Partial<Thing>) => {
  const thing = { s: run.at + 12, x: 0, half: 1.4, lift: 0, used: false, ...o } as Thing
  run.kuan = undefined
  run.things = [thing]
  return thing
}
const past = (run: Run, o: Thing) => { while (run.at < o.s + 3 && !run.hit) run.step(0, false) }

test('he starts knee-high and grows in jumps, not a slope', () => {
  const run = Run.journey(), jumps: number[] = []
  assert.ok(run.size < .35)
  let before = run.growth!.size
  for (let i = 0; i < 1800; i++) {
    run.events = [{ cue: 'burst', piece: { kind: 'clay', s: 0, x: 0, lift: 0, side: 1, index: 0, thickness: 1, broken: true } }]
    run.growth!.feed(run)
    const after = run.growth!.size
    assert.ok(after >= before)
    if (after / before > 1.15) jumps.push(after)
    before = after
  }
  assert.equal(jumps.length, sizes.length - 2)
  run.growth!.bulk = 1e6
  assert.equal(run.growth!.size, largest)
})

test('every size is a gear up, and he is never slower than when he started', () => {
  const pace = sizes.map((_, tier) => {
    const run = grown(0, tier)
    run.kuan = undefined
    run.things = []
    for (let i = 0; i < 90; i++) run.step(0, false)
    return run.speed
  })
  for (let tier = 2; tier < pace.length; tier++) assert.ok(pace[tier] > pace[tier - 1] * 1.02, pace.map(Math.round).join(' '))
  assert.ok(pace.at(-1)! > pace[1] * 1.3)
  assert.equal(new Run().gear, 1)
})

test('knee-high he runs under a beam; a middling Rex has to duck', () => {
  const [small, middling] = [1, 5].map(tier => grown(0, tier))
  for (const run of [small, middling]) past(run, place(run, { kind: 'arch', half: 4.4, s: run.at + 22 }))
  assert.equal(small.growth!.hits, 0)
  assert.equal(small.crushed, 0)
  assert.equal(middling.growth!.hits, 1)
})

test('cracked things break for a tap or for Rush, can still be dodged, and hurt if he just walks in', () => {
  for (const kind of ['low', 'arch', 'rock'] as const) {
    const play = (act: (run: Run, gap: number) => boolean | void, rush = false) => {
      const run = grown(0, 7), o = place(run, { kind, half: kind === 'arch' ? 4.4 : 2, s: run.at + 60 })
      while (run.at < o.s + 4 && !run.hit) run.step(0, !!act(run, o.s - run.at), rush)
      return [run.crushed, run.growth!.hits]
    }
    assert.deepEqual(play(() => {}), [0, 1], `${kind}: walked in`)
    assert.deepEqual(play(() => {}, true), [1, 0], `${kind}: Rush`)
    let taps = 0
    assert.deepEqual(play(run => { if (run.crack && !taps++) run.tap(-1) }), [1, 0], `${kind}: tap when prompted`)
    assert.equal(taps, 1)
    // Clipping it with a shoulder is still a hit, so it still has to answer to a tap.
    if (kind === 'rock') for (let x = 0; x < 4.4; x += .2) {
      const run = grown(0, 7), o = place(run, { kind, half: 2, x: -2, s: run.at + 60 })
      run.x = x - 2
      let prompted = false
      while (run.at < o.s + 4) {
        if (run.crack) { prompted = true; run.tap(-1) }
        run.step(0, false)
      }
      assert.equal(run.growth!.hits, 0, `${x.toFixed(1)} m off centre, ${prompted ? '' : 'not '}prompted`)
    }
    // As soon as it is offered, or at the last moment.
    for (const wait of [0, .15, .3, .45]) {
      let since = 0
      assert.deepEqual(play(run => { if (run.crack && !since) since = run.time; if (since > 0 && run.time - since >= wait) { since = -1; run.tap(-1) } }),
        [1, 0], `${kind}: ${wait} s after the prompt`)
    }
    let early = 0
    assert.deepEqual(play((run, gap) => { if (gap < 50 && !early++) run.tap(-1) }), [0, 1], `${kind}: tap far too early`)
    // A jump is an uppercut: it takes the spikes with it. Holding Duck just goes under.
    if (kind === 'low') assert.deepEqual(play((run, gap) => { if (gap < .36 * run.speed && !run.y && gap > 4) run.jump() }), [1, 0])
    if (kind === 'arch') assert.deepEqual(play((_, gap) => gap < 20), [0, 0])
  }
})

test('what hangs overhead only matters to a giant, and stops mattering if he shrinks', () => {
  const beam = { kind: 'arch', half: 5.9, high: true } as Partial<Thing>
  for (const [tier, duck, hits] of [[5, false, 0], [7, false, 1], [7, true, 0]] as const) {
    const run = grown(0, tier), o = place(run, { ...beam, s: run.at + 60 })
    let warned = 0
    while (run.at < o.s + 3) {
      run.step(0, duck && o.s - run.at < 20)
      warned += run.events.filter(e => e.cue === 'loom').length
    }
    assert.equal(run.growth!.hits, hits, `tier ${tier}`)
    assert.equal(run.crushed, 0)
    assert.equal(warned, tier === 7 ? 1 : 0)
  }
  const run = grown(0, 6), o = place(run, { ...beam, s: run.at + 60 })
  run.step(0, false)
  assert.equal(action(o), 'duck')
  run.growth!.shrink()
  run.step(0, false)
  assert.equal(action(o), undefined)
})

test('the log and the loose wheel outrun him at any size, even on Rush', () => {
  for (const [level, cue, times] of [[17, 'tumble', 2], [7, 'roll', 2]] as const) for (const tier of [1, 7]) {
    const run = grown(level, tier)
    run.growth!.bulk = tier === 7 ? 1e5 : run.growth!.bulk
    run.size = run.growth!.size
    let seen = 0
    while (run.lap === level * lapsPerLevel && !run.hit) {
      // Only the race matters here.
      run.energy = run.guarded = 1
      run.kuan = undefined
      const s = run.at, x = run.launched ? run.cart.x : s > 181 && run.terrain === 'chute' ? run.log?.x ?? 0 : s > 47 && s < 84 ? run.cart.x : 0
      if (run.launched && run.onTarget) run.stomp()
      run.step(Math.max(-1, Math.min(1, (x - run.x - run.vx * .065) / .7)), false, true)
      seen += run.events.filter(e => e.cue === cue).length
    }
    assert.ok(seen >= times, `level ${level}, size ${run.size.toFixed(1)}: ${seen} of ${times}`)
  }
})

test('every spike can be jumped at any speed he reaches, uphill or not', () => {
  let jumps = 0
  for (let level = 0; level < 30; level++) for (let lap = 0; lap < lapsPerLevel; lap++) for (const tier of [1, 7]) {
    const enter = () => {
      const run = grown(level, tier)
      // Hop from section to section without playing them.
      for (let i = 1; i <= lap; i++) {
        run.distance = (level * lapsPerLevel + i) * length - .01
        run.guarded = 1
        run.things = []
        run.kuan = undefined
        run.step(0, false)
      }
      run.guarded = 0
      run.kuan = undefined
      return run
    }
    for (const spike of enter().things.filter(o => o.kind === 'low')) for (const lead of [.24, .34, .44]) {
      const run = enter()
      run.things = [{ ...spike }]
      run.x = run.vx = 0
      run.speed = 24 * run.gear
      run.distance = (level * lapsPerLevel + lap) * length + spike.s - lead * run.speed
      run.jump()
      while (run.at < spike.s + 1.5) run.step(0, false)
      assert.equal(run.growth!.hits, 0, `level ${level} at ${lap * length + spike.s} m, ${run.speed | 0} m/s, ${lead} s ahead`)
      jumps++
    }
  }
  assert.ok(jumps > 600, `${jumps} jumps`)
})

test('a hit costs one size, what already cracked stays cracked, and a second hit at the bottom ends it', () => {
  const run = grown(0, 4), far = place(run, { kind: 'low', half: 4.4, s: run.at + 60 })
  run.step(0, false)
  assert.equal(far.gold, true)
  const near = { ...far, s: run.at + 8, kind: 'rock', gold: undefined } as Thing
  run.things = [near, far]
  past(run, near)
  assert.equal(run.growth!.tier, 3)
  assert.equal(far.gold, true)

  const tiny = Run.journey()
  past(tiny, place(tiny, { kind: 'rock' }))
  assert.equal(tiny.hit, undefined)
  assert.equal(tiny.growth!.tier, 0)
  while (tiny.guarded > 0) tiny.step(0, false)
  const last = place(tiny, { kind: 'rock' })
  past(tiny, last)
  assert.equal(tiny.hit, last)
})

test('no size survives a train or a gap, even after picking Grow a size', () => {
  for (const o of [{ kind: 'rock', train: true, half: 2.2 }, { kind: 'gap', half: 4 }] as Partial<Thing>[]) {
    const run = grown(15, 7), thing = place(run, o)
    run.ranks.guard = 1
    past(run, thing)
    assert.equal(thing.gold, undefined)
    assert.equal(run.hit, thing, o.kind)
  }
  const run = grown(15, 7), train = place(run, { kind: 'rock', train: true, half: 1.2, x: -3.4 } as Partial<Thing>)
  run.x = -1.2
  past(run, train)
  assert.equal(run.hit, undefined, 'only clipped it')
  assert.equal(run.skillCount, 0, 'a clip is not a dodge')
  assert.equal(run.growth!.tier, 6)
})

test('he hits the landmark flat out, then taps finish it, and it always ends', () => {
  const totals = [[7, .12], [1, .5], [7, 0]].map(([tier, every]) => {
    const run = grown(0, tier)
    run.distance = length * (lapsPerLevel - 1) + landmarkAt - 60
    run.kuan = undefined
    run.things = []
    run.lap
    let next = 0, impact = 0, blows = 0
    const before = run.bill!.total
    for (let i = 0; i < 60 * 14 && !run.finished; i++) {
      if (every && run.time > next && run.finale!.ready) { run.tap(); next = run.time + every }
      const speed = run.speed
      run.step(0, false)
      if (run.events.some(e => e.cue === 'ram')) { impact = speed; assert.ok(run.timeScale < .5) }
      blows += run.events.filter(e => e.cue === 'pound').length
    }
    assert.ok(run.finished)
    return { share: (run.bill!.total - before) / landmarkPrice(0), down: run.finale!.down, impact, blows }
  })
  const [giant, small, idle] = totals
  assert.deepEqual(totals.map(t => t.down), [true, false, false])
  assert.ok(giant.impact > 34, `${giant.impact} m/s`)
  assert.ok(giant.blows >= 12 && giant.blows <= 22, `${giant.blows} blows`)
  assert.ok(Math.abs(giant.share - 1) < .01)
  assert.ok(small.share < .6 && idle.share > .3 && idle.share < .5, 'the hit alone does nearly half')
})

test('the opening waits for a first tap, cannot be lost, and ends at the tear', () => {
  const run = new Prologue()
  assert.equal(run.size, largest)
  while (run.at < 40) run.step(1)
  assert.ok(run.timeScale < .5)
  run.tap()
  run.step(0)
  assert.equal(run.timeScale, 1)
  while (!run.finished && run.time < 40) run.step(Math.sin(run.time * 3))
  assert.ok(run.finished && !run.hit)
  assert.ok(run.ruins.filter(r => r.hit >= 0).length > 10)
})

test('dare links accept a real bill and nothing else', () => {
  assert.deepEqual(parseDare('#bill/1/12/4510000', 30), { level: 11, total: 4510000 })
  for (const bad of ['#bill/2/12/5', '#bill/1/0/5', '#bill/1/31/5', '#bill/1/1.5/5', '#bill/1/3/-5', '#bill/1/3/1e99', '#bill/1/3/<b>', '#bill/1/3']) {
    assert.equal(parseDare(bad, 30), undefined, bad)
  }
})
