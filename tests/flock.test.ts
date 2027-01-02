import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lapsPerLevel, levelLength, levels, levelsPerChapter } from '../src/levels.ts'
import { mobs } from '../src/murge.ts'
import { journeyCourse, length, Run, type Event } from '../src/run.ts'
import { Tutorial } from '../src/tutorial.ts'
import { spar } from './chapter.ts'

// Flat out at the landmark, with the road behind him.
function arrive(level: number, rank = 5.6) {
  const run = Run.journey(Math.floor(level / levelsPerChapter), level % levelsPerChapter)
  run.growth!.rank = rank
  run.size = run.growth!.size
  run.distance = (level + 1) * levelLength - 20
  run.kuan = undefined
  run.things = []
  run.next = []
  run.bill!.total = 9e5 + 4.2e4 * level
  for (let i = 0; i < 1200 && run.finale!.state !== 'mob'; i++) { spar(run); run.step(0, false) }
  assert.equal(run.finale!.state, 'mob')
  return run
}
function wait(run: Run, until: () => boolean, seconds = 90, each?: () => void) {
  const events: Event[] = []
  for (let i = 0; i < seconds * 60 && !until(); i++) { each?.(); run.step(0, false); events.push(...run.events) }
  assert.ok(until(), `gave up in ${run.finale!.state}`)
  return events
}
const over = (run: Run) => () => run.finished || run.beaten

test('every crowd can be seen off by ordinary play, and each boss turns up once, at the end of its own level', () => {
  for (const [level, { boss }] of mobs.entries()) {
    const run = arrive(level), { total } = run.flock!
    const events = wait(run, () => run.beaten || ['bill', 'hush'].includes(run.finale!.state), 96, () => spar(run))
    assert.ok(!run.beaten, `${levels[level].name}: carried off`)
    assert.equal(run.flock!.left, 0)
    assert.ok(total >= mobs[level].count * .6 && run.flock!.total >= total)
    const turns = events.filter(e => e.cue === 'boss' && e.boss === 'enter').length
    assert.equal(turns, boss ? 1 : 0, levels[level].name)
  }
})

test('however few of them there are, the boss comes, the count is true and the fight ends', () => {
  for (const level of [4, 9, 14, 18, 19, 24, 29]) for (const tries of [1, 3, 5]) {
    const run = arrive(level), flock = run.flock!
    for (let i = 0; i < tries; i++) run.rematch()
    const events = wait(run, () => ['bill', 'hush', 'carried'].includes(run.finale!.state), 97, () => { flock.grit = 1; spar(run); assert.ok(flock.left >= 0) })
    assert.ok(run.finale!.state !== 'carried' && run.time - run.finale!.since < 1)
    if (mobs[level].boss) assert.equal(events.filter(e => e.boss === 'enter').length, 1, `${levels[level].name}, try ${tries + 1}`)
  }
})

test('the more he broke on the road, the more of them there are; the monument is nobody\'s fault', () => {
  const crowd = (smashed: number) => {
    const run = Run.journey(1, 1)
    run.distance = 7 * levelLength - 20
    run.kuan = undefined
    run.things = []
    run.next = []
    run.bill!.total = smashed
    for (let i = 0; i < 1200 && run.finale!.state !== 'mob'; i++) { spar(run); run.step(0, false) }
    return run.flock!.total
  }
  const [none, some, lots] = [0, 12e5, 3e6].map(crowd)
  assert.ok(none < some * .8 && some < lots * .85)
  assert.ok(Math.abs(some / mobs[6].count - 1) < .05)
})

test('the same thumbs give the same fight', () => {
  const [a, b] = [0, 1].map(() => {
    const run = arrive(14)
    for (let i = 0; i < 60 * 9; i++) { spar(run); run.step(0, false) }
    return [run.x, run.distance, run.flock!.left, run.flock!.grit, run.flock!.birds.map(b => [b.d, b.x, b.y, b.state]), run.field!.things.map(t => [t.x, t.d, t.hp, t.state])]
  })
  assert.deepEqual(a, b)
})

test('a fight he loses leaves nothing on the bill, however well it started', () => {
  const run = arrive(24), { total, combos } = run.bill!
  for (let i = 0; i < 60 * 5; i++) { if (i % 14 === 0) run.swipe(i % 28 ? 1 : -1); run.step(0, false) }
  assert.ok(run.bill!.total > total && run.bill!.combos > combos)
  wait(run, over(run))
  assert.ok(run.beaten)
  assert.deepEqual([run.bill!.total, run.bill!.combos], [total, combos])
})

test('skeletons count until they stay down, so nobody gets up after the last blow', () => {
  for (const rank of [5, 6, 7.5]) {
    const run = arrive(27, rank)
    wait(run, () => run.finale!.state !== 'mob', 96, () => spar(run))
    assert.equal(run.finale!.state, 'bill')
    for (let i = 0; i < 90; i++) { run.step(0, false); assert.equal(run.flock!.left, 0) }
    assert.ok(!run.flock!.birds.some(b => ['run', 'cling', 'come'].includes(b.state)))
  }
})

test('doing nothing gets him carried off, which costs him the fight and not the level', () => {
  const run = arrive(6), { levelTime, size } = run, { total } = run.bill!, crowd = run.flock!.total
  const events = wait(run, over(run))
  assert.ok(run.beaten && !run.finished && !run.hit)
  assert.ok(events.some(e => e.cue === 'carried') && run.size < size)
  const { time } = run
  run.step(0, false)
  assert.equal(run.time, time, 'everything waits for him')
  run.rematch()
  assert.ok(run.flock!.total < crowd && run.flock!.grit === 1 && run.size > .9)
  assert.deepEqual([run.levelTime, run.bill!.total], [levelTime, total])
  wait(run, over(run), 96, () => spar(run))
  assert.ok(run.finished)
  const murge = run.bill!.lines(6, 20).find(l => l.label.startsWith('murgon'))!
  assert.equal(murge.count, run.flock!.total, 'charged once, for the crowd he beat')
})

test('a boss lands where he was, so being somewhere else stuns it', () => {
  for (const level of [4, 19]) {
    const meet = (move: boolean) => {
      const run = arrive(level)
      wait(run, () => run.flock!.jumpNow, 60, () => { run.flock!.grit = 1 })
      for (let i = 0; i < 34; i++) run.step(0, false)
      const { grit } = run.flock!, { boss } = run.flock!
      // Across its path, not along it.
      if (move) { run.field!.aimed = { x: run.distance - boss!.d, d: boss!.x - run.x, at: run.time }; run.swipe(1) }
      const events = wait(run, () => ['stun', 'idle'].includes(boss!.state), 4)
      return { kinds: events.filter(e => e.cue === 'boss' && e.boss !== 'wind').map(e => e.boss), change: run.flock!.grit - grit }
    }
    const moved = meet(true), stood = meet(false)
    assert.deepEqual(moved.kinds, ['miss'])
    assert.ok(stood.kinds.length && stood.kinds.every(k => k === 'strike'))
    assert.ok(stood.change < -.08 && moved.change > stood.change + .1)
  }
})

test('the last one only comes out once he keeps still', () => {
  const run = arrive(levels.length - 1, 7)
  wait(run, () => run.finale!.state === 'hush', 96, () => spar(run))
  for (let i = 0; i < 60 * 9; i++) { if (i % 20 === 0) run.tap(); run.step(0, false); assert.ok(run.arrived) }
  assert.ok(!run.finished && run.flock!.still < 1)
  const { act } = run.fight!
  run.swipe(1)
  run.step(0, false)
  assert.equal(run.fight!.act, act, 'he won\'t swing at her')
  const from = run.time
  wait(run, () => run.finished, 12)
  assert.ok(run.time - from > 2 && run.time - from < 5)
})

test('he goes over to her before anything is over, wherever he was', () => {
  for (const [x, d] of [[-1, 1], [1, 1], [0, 1], [1, 36]]) {
    const run = arrive(levels.length - 1, 7), field = run.field!
    wait(run, () => run.finale!.state === 'hush', 96, () => spar(run))
    run.x = x * (field.half - 1)
    run.distance = field.near + d
    wait(run, () => run.finished, 20)
    const { den } = run.flock!
    assert.ok(run.finale!.settled && run.time - run.finale!.since < 1 && Math.hypot(run.x - den!.x, run.distance - den!.d) < 6.5 + 2.6 * run.size, `from ${x}, ${d}`)
  }
})

test('on the road they are bigger than he is, and then they are not. They never end a run', () => {
  const meet = (rank: number) => {
    const run = Run.journey()
    run.growth!.rank = rank
    run.size = run.growth!.size
    const { bulk } = run.growth!, first = run.flock!.birds[0].d
    run.kuan = undefined
    const events: Event[] = []
    while (run.distance < first + 9) {
      run.things = []
      const near = run.flock!.birds.filter(b => b.state !== 'air' && b.d > run.distance).sort((a, b) => a.d - b.d)[0]
      run.step(near ? Math.max(-1, Math.min(1, (near.x - run.x) * 2)) : 0, false)
      events.push(...run.events)
    }
    assert.ok(!run.hit)
    return { events, grew: run.growth!.bulk - bulk, billed: run.bill!.lines(0, 20).some(l => l.label.startsWith('murgon')) }
  }
  const small = meet(.1), big = meet(5)
  assert.ok(small.events.some(e => e.cue === 'bump') && !small.events.some(e => e.cue === 'fowl') && !small.billed)
  assert.ok(big.events.some(e => e.cue === 'fowl') && !big.events.some(e => e.cue === 'bump') && big.billed && big.grew > 0)
})

test('nobody stands where he has to jump, duck or dodge', () => {
  for (let level = 0; level < levels.length; level++) {
    const run = Run.journey(Math.floor(level / levelsPerChapter), level % levelsPerChapter), first = level * lapsPerLevel
    for (let lap = first; lap < first + lapsPerLevel; lap++) {
      run.distance = lap * length
      run.things = journeyCourse(lap)
      run.next = lap < first + lapsPerLevel - 1 ? journeyCourse(lap + 1) : []
      run.flock!.lay(run)
      for (const o of run.things) {
        if (!['rock', 'low', 'arch', 'gap'].includes(o.kind) || o.train) continue
        const close = run.flock!.birds.filter(b => b.way !== 'ride' && Math.abs(b.d - lap * length - o.s) < 5)
        assert.equal(close.length, 0, `${levels[level].name}, lap ${lap - first}: ${o.kind} at ${o.s}`)
      }
    }
    const met = run.flock!.birds.length
    assert.ok(met > 8, levels[level].name)
  }
})

test('nowhere but Safar has turned into chickens', () => {
  for (const run of [Run.endless(), Run.midnight(), new Tutorial(), new Run(0)]) assert.equal(run.flock, undefined)
})
