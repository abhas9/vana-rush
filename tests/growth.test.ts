import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landmarkPrice, parseDare } from '../src/bill.ts'
import { landmarkAt } from '../src/finale.ts'
import { largest, sizes } from '../src/growth.ts'
import { Prologue } from '../src/prologue.ts'
import { length, Run, type Thing } from '../src/run.ts'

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
  for (let i = 0; i < 1600; i++) {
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

test('knee-high he runs under a beam; a middling Rex has to duck; a giant takes it down', () => {
  const [small, middling, giant] = [1, 5, 7].map(tier => grown(0, tier))
  for (const run of [small, middling, giant]) past(run, place(run, { kind: 'arch', half: 4.4, s: run.at + 22 }))
  assert.equal(small.growth!.hits, 0)
  assert.equal(small.crushed, 0)
  assert.equal(middling.growth!.hits, 1)
  assert.equal(giant.growth!.hits, 0)
  assert.equal(giant.crushed, 1)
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

test('the last smash comes down, is shouldered through, or is walked past, and always ends', () => {
  const totals = [.12, .5, 0].map(every => {
    const run = grown(0, every === .5 ? 1 : 7)
    run.distance = length * 4 + landmarkAt - 26
    run.kuan = undefined
    run.things = []
    run.lap
    let next = 0
    const before = run.bill!.total
    for (let i = 0; i < 60 * 14 && !run.finished; i++) {
      if (every && run.time > next && run.finale!.ready) { run.tap(); next = run.time + every }
      run.step(0, false)
    }
    assert.ok(run.finished)
    return { share: (run.bill!.total - before) / landmarkPrice(0), down: run.finale!.down }
  })
  assert.deepEqual(totals.map(t => t.down), [true, false, false])
  assert.ok(Math.abs(totals[0].share - 1) < .01)
  assert.ok(totals[1].share < .6 && totals[1].share > totals[2].share)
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
