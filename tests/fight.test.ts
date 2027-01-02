import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combos, type Blow, type Combo } from '../src/fight.ts'
import { landmarkAt } from '../src/finale.ts'
import { lapsPerLevel } from '../src/levels.ts'
import { length, Run, type Event } from '../src/run.ts'
import { Tutorial } from '../src/tutorial.ts'

// A clear road with only its carts, at a given size.
function open(level = 0, tier = 5, at = 24) {
  const run = Run.journey(Math.floor(level / 5), level % 5)
  while (run.growth!.tier < tier) run.growth!.gain(run)
  run.size = run.growth!.size
  run.kuan = undefined
  run.things = run.things.filter(o => o.vehicle)
  while (run.at < at) run.step(0, false)
  return run
}
const keys: Record<string, Blow> = { b: 'bite', l: 'left', r: 'right', u: 'up', d: 'down', h: 'ram' }
// Real inputs, a quarter of a second apart.
function fight(run: Run, string: string, after = 1, gap = 15) {
  const events: Event[] = []
  for (const key of string) {
    const blow = keys[key]
    if (blow === 'bite') run.tap()
    else if (blow === 'up') run.jump()
    else if (blow === 'down') run.swipeDown()
    else if (blow === 'ram') run.hold(false)
    else run.swipe(blow === 'left' ? -1 : 1)
    for (let i = 0; i < gap; i++) { run.step(0, false); events.push(...run.events) }
  }
  for (let i = 0; i < after * 60; i++) { run.step(0, false); events.push(...run.events) }
  return events
}
const named = (events: Event[]) => events.filter(e => e.cue === 'combo').map(e => e.combo)

test('each string lands its own move, whips work mirrored, and other strings stay plain', () => {
  const strings: [string, Combo[]][] = [['bbu', ['Jaw Breaker']], ['blr', ['Double Whip']], ['brl', ['Double Whip']], ['bbh', ['Battering Ram']],
    ['lrl', ['Chakri']], ['rlr', ['Chakri']], ['ubd', ['Meteor']], ['bll', []], ['bbb', []], ['ud', []], ['bbublr', ['Jaw Breaker', 'Double Whip']],
    // The launcher opens the next move as well as closing the last.
    ['bbubd', ['Jaw Breaker', 'Meteor']]]
  for (const [string, moves] of strings) assert.deepEqual(named(fight(open(), string)), moves, string)
  assert.deepEqual(named(fight(open(), 'bbu', 1, 70)), [], 'too slow to be a string')
  assert.deepEqual(new Set(strings.flatMap(s => s[1])), new Set(combos.map(c => c.name)))
})

test('a launched cart travels with him, breaks piece by piece, and each piece breaks once', () => {
  for (const level of [0, 7, 22]) for (const tier of [1, 7]) {
    const run = open(level, tier)
    const events = fight(run, 'bbu', 0)
    assert.ok(run.fight!.prop, `level ${level}: launched`)
    const from = run.distance
    events.push(...fight(run, 'blb', 0))
    assert.ok(run.fight!.prop && run.distance - from > 14, 'still up, a long way down the road')
    const place = run.fight!.place(run)
    assert.ok(place.ds > 0 && place.ds < 12 && place.y > 0)
    events.push(...fight(run, 'd', 2.5))
    assert.equal(run.fight!.prop, undefined)
    const pieces = events.filter(e => e.piece?.cargo).map(e => e.piece)
    assert.ok(pieces.length > 6)
    assert.equal(new Set(pieces).size, pieces.length)
  }
})

test('mashing is three hits at a time, and keeps nothing in the air for ever', () => {
  const run = open(0, 7)
  fight(run, 'bbu', 0)
  const up = run.fight!.prop
  const mash = open(0, 7)
  fight(mash, 'bbbbbbbbbbbb')
  assert.ok(mash.fight!.best <= 3, `${mash.fight!.best} hits`)
  let t = 0
  for (; run.fight!.prop === up && t < 20; t += .1) fight(run, 'b', 0, 6)
  assert.ok(t < 5, `${t.toFixed(1)} s`)
})

test('an uppercut takes a parked car with it, and it counts once', () => {
  const run = Run.journey(0, 2)
  while (run.growth!.tier < 5) run.growth!.gain(run)
  run.size = run.growth!.size
  run.kuan = undefined
  const car = run.things.find(o => o.vehicle)!
  run.things = [car]
  run.distance = run.lap * length + car.s - 12
  run.x = car.x
  const events = fight(run, 'u', 3)
  assert.equal(events.filter(e => e.cue === 'toss' && e.item === car).length, 1)
  assert.equal(events.filter(e => e.cue === 'break' && e.item === car).length, 1)
  assert.equal(run.skillCount, 1)
  assert.equal(car.tossed, 'gone')
})

test('a whip only reaches its own side; a slam reaches both', () => {
  const sides = (string: string) => new Set(fight(open(7, 5, 16), string, .8).filter(e => e.piece?.cargo).map(e => e.piece!.side))
  assert.deepEqual([...sides('l')], [-1])
  assert.deepEqual([...sides('r')], [1])
  assert.equal(sides('d').size, 2)
})

test('the charge costs no Rush, and a string earns more than the same blows mashed', () => {
  const ram = open()
  ram.energy = .5
  fight(ram, 'bbh', 0, 15)
  assert.ok(ram.sprinting && ram.energy > .5)
  const [style, mash] = ['bbublrlrl', 'bbbbbbbbb'].map(string => { const run = open(0, 4); fight(run, string); return run })
  assert.ok(style.growth!.bulk > mash.growth!.bulk + 10)
  assert.ok(style.bill!.total > mash.bill!.total + 50_000)
  assert.equal(style.bill!.combos, 3)
})

test('a whiffed move earns nothing, and a charge cannot be held for ever', () => {
  const empty = open(0, 4)
  empty.cargo!.loads.length = empty.cargo!.extras.length = empty.things.length = 0
  empty.flock!.birds.length = 0
  const before = empty.bill!.total
  assert.deepEqual(named(fight(empty, 'lrlblrlrl')), [])
  assert.equal(empty.fight!.hits, 0)
  // With nothing to launch he kicks up a crate: worth seeing, not worth money.
  assert.deepEqual(named(fight(empty, 'bbu', 2)), ['Jaw Breaker'])
  assert.ok(empty.bill!.total - before < 5000)
  const ram = open(0, 7)
  fight(ram, 'bbu', 0)
  const { prop } = ram.fight!
  let t = 0
  for (; ram.fight!.prop === prop && t < 20; t += .2) fight(ram, 'h', 0, 12)
  assert.ok(t < 3, `${t.toFixed(1)} s`)
})

test('a Meteor that is also the level\'s own Stomp counts as both', () => {
  const run = Run.journey(2, 1)
  run.kuan = undefined
  while (run.at < 150 || !run.launched) run.step(0, false)
  const seen: Event[] = []
  while (run.at < 300 && !run.hit) {
    if (run.finisher && !run.diving && run.onTarget) { run.attack('up'); run.attack('bite'); run.swipeDown() }
    run.step(0, false)
    seen.push(...run.events)
  }
  assert.ok(seen.some(e => e.cue === 'shatter'))
  assert.ok(named(seen).includes('Meteor'))
})

test('the crowd goes down faster to strings than to mashing, and nothing is named once it is over', () => {
  const fell = (string: string, gap: number) => {
    const run = Run.journey(2, 1)
    while (run.growth!.tier < 7) run.growth!.gain(run)
    run.size = run.growth!.size
    run.distance = length * (run.level * lapsPerLevel + lapsPerLevel - 1) + landmarkAt - 40
    run.kuan = undefined
    run.things = []
    run.bill!.total = 13e5
    while (run.finale!.state !== 'mob') run.step(0, false)
    const start = run.time
    let down = 0, late = 0
    while (!run.finished && !run.beaten && run.time < start + 50) for (const e of fight(run, string, 0, gap)) {
      if (e.cue === 'billed') down = run.time - start
      else if (down && e.cue === 'combo') late++
    }
    assert.ok(down || run.beaten)
    assert.equal(late, 0)
    return down || Infinity
  }
  const style = fell('bbublrlrl', 12), mash = fell('b', 12)
  assert.ok(style > 8 && style < mash - 1, `${style.toFixed(1)} s against ${mash.toFixed(1)} s`)
})

test('slow-mo respects the switch and gives way to a hazard; other modes have no fight at all', () => {
  const run = open()
  fight(run, 'bbu', 0, 5)
  assert.ok(run.timeScale < .7)
  run.fight!.slowMotion = false
  assert.equal(run.timeScale, 1)
  run.fight!.slowMotion = true
  run.things.unshift({ kind: 'low', s: run.at + 9, x: 0, half: 5.9, lift: 0, used: false })
  assert.equal(run.timeScale, 1)
  for (const other of [new Tutorial(), Run.midnight(), new Run(0)]) {
    other.tap()
    other.swipe(1)
    assert.equal(other.fight, undefined)
    assert.equal(other.cargo, undefined)
  }
})
