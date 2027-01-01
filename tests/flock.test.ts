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
  for (let i = 0; i < 400 && run.finale!.state !== 'mob'; i++) run.step(0, false)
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
    const events = wait(run, () => run.beaten || ['last', 'hush'].includes(run.finale!.state), 96, () => spar(run))
    assert.ok(!run.beaten, `${levels[level].name}: carried off`)
    assert.equal(run.flock!.left, 0)
    assert.ok(total >= mobs[level].count * .6 && run.flock!.total >= total)
    const turns = events.filter(e => e.cue === 'boss' && e.boss === 'enter').length
    assert.equal(turns, boss ? 1 : 0, levels[level].name)
  }
})

test('the same thumbs give the same fight', () => {
  const [a, b] = [0, 1].map(() => {
    const run = arrive(14)
    for (let i = 0; i < 60 * 9; i++) { spar(run); run.step(0, false) }
    return [run.flock!.left, run.flock!.grit, run.flock!.birds.map(b => [b.d, b.x, b.y, b.state])]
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
    assert.equal(run.finale!.state, 'last')
    for (let i = 0; i < 90; i++) { run.step(0, false); assert.equal(run.flock!.left, 0) }
    assert.ok(!run.flock!.birds.some(b => ['run', 'cling', 'come'].includes(b.state)))
  }
})

test('doing nothing gets him carried off, which costs him the fight and not the level', () => {
  const run = arrive(6), { levelTime, size } = run, { total } = run.bill!, crowd = run.flock!.total
  const events = wait(run, over(run))
  assert.ok(run.beaten && !run.finished && !run.hit)
  assert.ok(events.some(e => e.cue === 'carried') && run.size < size)
  assert.ok(!events.some(e => e.cue === 'topple'))
  const { time } = run
  run.step(0, false)
  assert.equal(run.time, time, 'everything waits for him')
  run.rematch()
  assert.ok(run.flock!.total < crowd && run.flock!.grit === 1 && run.size > .9)
  assert.deepEqual([run.levelTime, run.bill!.total], [levelTime, total])
  wait(run, over(run), 96, () => spar(run))
  assert.ok(run.finished && run.finale!.down)
  const murge = run.bill!.lines(6, 20).find(l => l.label.startsWith('murgon'))!
  assert.equal(murge.count, run.flock!.total, 'charged once, for the crowd he beat')
})

test('a boss can be jumped, and that stuns it', () => {
  const meet = (jump: boolean) => {
    const run = arrive(4)
    wait(run, () => run.flock!.jumpNow, 60, () => { if (run.flock!.load > .2) run.swipeDown() })
    for (let i = 0; i < 34; i++) run.step(0, false)
    const { grit } = run.flock!
    if (jump) run.jump()
    const events = wait(run, () => run.flock!.boss!.state !== 'wind')
    return { kinds: events.filter(e => e.cue === 'boss').map(e => e.boss), state: run.flock!.boss!.state, change: run.flock!.grit - grit }
  }
  const jumped = meet(true), stood = meet(false)
  assert.deepEqual([jumped.kinds, jumped.state], [['miss'], 'stun'])
  assert.deepEqual([stood.kinds, stood.state], [['strike'], 'strike'])
  assert.ok(stood.change < -.08 && jumped.change > stood.change + .1)
})

test('the last one only comes out once he keeps still', () => {
  const run = arrive(levels.length - 1, 7)
  wait(run, () => run.finale!.state === 'hush', 96, () => spar(run))
  const damage = run.finale!.damage
  for (let i = 0; i < 60 * 9; i++) { if (i % 20 === 0) run.tap(); run.step(0, false); assert.ok(run.arrived) }
  assert.ok(!run.finished && run.flock!.still < 1)
  const { act } = run.fight!
  run.swipe(1)
  run.step(0, false)
  assert.equal(run.fight!.act, act, 'he won\'t swing at her')
  const from = run.time
  wait(run, () => run.finished, 12)
  assert.ok(run.time - from > 2 && run.time - from < 5)
  assert.ok(run.finale!.damage === damage && damage < 1, 'he leaves that one standing')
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
