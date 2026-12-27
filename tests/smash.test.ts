import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, action, length, bridge } from '../src/run.ts'
import { levels, levelsPerChapter } from '../src/levels.ts'
import { Tutorial } from '../src/tutorial.ts'

test('every Safar run-out leaves the next hazard visible, including across the seam', () => {
  for (const [i, level] of levels.entries()) {
    const run = Run.journey(Math.floor(i / levelsPerChapter), i % levelsPerChapter)
    for (const section of level.sections.slice(0, -1)) {
      const row = run.smash!.pieces
      const start = row[0].s, end = row.at(-1)!.s
      const clear = (s: number) => assert.ok(s < start || s >= end + 26, `${level.name} / ${section.name} at ${s}`)
      assert.ok(end - start >= 70)
      if (run.fork) assert.ok(start > bridge.exit)
      if (run.kuan) clear(run.kuan.well.s)
      for (const o of [...run.things, ...run.next]) {
        if (action(o) && action(o) !== 'smash') clear(o.s + (run.next.includes(o) ? length : 0))
      }
      run.distance = (run.lap + 1) * length - .01
      run.step(0, false)
    }
    assert.equal(run.smash!.pieces.length, 0)
  }
  for (const run of [new Tutorial(), Run.midnight(), new Run(0)]) assert.equal(run.smash, undefined)
})

test('lining up the matkas accelerates fifty individual impacts without score, saves or immunity', () => {
  function sweep(x: number) {
    const run = Run.journey()
    run.distance = 270
    run.x = x
    const times: number[] = []
    while (!run.lap && !run.hit) {
      run.step(0, false)
      for (const e of run.events) if (e.piece) times.push(run.time)
    }
    return times
  }
  const times = sweep(0)
  assert.equal(times.length, 50)
  assert.ok(times[49] - times[40] < times[9] - times[0])
  assert.equal(sweep(4.8).length, 0)
  const run = Run.journey()
  while (run.time < 16 && !run.hit) run.step(0, false)
  run.distance = run.lap * length + 245
  run.things = []
  run.lead = 0
  const score = run.score
  for (let i = 0; i < 240 && !run.hit; i++) run.step(0, true)
  assert.ok(run.smash!.contains(run.at) && run.smash!.pieces.some(p => p.broken))
  assert.equal(run.score, score)
  assert.equal(run.hit?.kind, 'collapse')
})

test('a precise axle hit bowls over the entire pyramid before Rex arrives; gliding misses it', () => {
  for (const stomp of [false, true]) {
    const run = Run.journey(0, 4)
    const hits = new Set()
    for (let i = 0; i < 400 && run.at < 117; i++) {
      if (stomp && run.launched && run.onTarget) run.stomp()
      run.step(0, false)
      for (const event of run.events) if (event.piece) hits.add(event.piece)
    }
    assert.equal(run.cascades, Number(stomp))
    assert.equal(hits.size, stomp ? 10 : 0)
  }
})

test('the domino wave continues after steering away; a missed row stays intact', () => {
  for (const x of [0, 4.9]) {
    const run = Run.journey(0, 4)
    run.distance += 276
    run.x = x
    const row = run.smash!.pieces
    for (let i = 0; i < 240 && run.at > 270; i++) run.step(row[0].broken ? 1 : 0, false)
    assert.equal(row.filter(p => p.broken).length, x ? 0 : row.length)
  }
})
