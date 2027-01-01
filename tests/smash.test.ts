import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, action, length, bridge } from '../src/run.ts'
import { levels, levelsPerChapter } from '../src/levels.ts'
import { Tutorial } from '../src/tutorial.ts'

function to(run: Run, distance: number) {
  while (run.levelDistance < distance && !run.finished && !run.hit) run.step(0, false)
  assert.ok(run.levelDistance >= distance)
}

test('a strike still lands with spikes ahead', () => {
  const run = Run.journey()
  to(run, 36)
  run.things.unshift({ kind: 'low', s: run.at + 12, x: 0, half: 5.9, lift: 0, used: false })
  run.tap()
  run.step(0, false)
  assert.ok(run.cargo!.broken > 0)
  assert.equal(run.cargo!.ready(run), undefined, 'but nothing prompts for one')
})

test('hitting a loaded stand lights the way ahead; the bypass stays dark', () => {
  for (const hit of [false, true]) {
    const run = Run.journey(4, 0)
    run.x = hit ? 0 : 4.8
    while (run.at < 48 && !run.hit && !run.finished) run.step(0, false)
    assert.equal(run.litTo > run.levelDistance, hit)
    assert.equal(run.crushed, hit ? 5 : 0)
  }
})

test('a clay fan awards one chain, and only sweeps pots from its own cart', () => {
  for (const hit of [false, true]) {
    const run = Run.journey(4, 2)
    const head = run.things.find(o => o.fan && o.kind === 'barrow')!
    const pots = run.things.filter(o => o.kind === 'pots' && o.rack === head.s)
    const neighbour = { ...pots[0], x: -4.5, rack: head.s + 1 }
    run.things.push(neighbour)
    run.things.sort((a, b) => a.s - b.s)
    run.x = hit ? head.x : pots.at(-1)!.x
    while (run.at < head.s + 18 && !run.hit && !run.finished) run.step(0, false)
    assert.equal(head.used, hit)
    assert.ok(pots.at(-1)!.used)
    assert.equal(pots.every(o => o.used), hit)
    assert.equal(neighbour.used, false)
    assert.equal(run.skillCount, Number(hit))
  }
})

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

test('lining up the matkas accelerates fifty individual impacts without saves or immunity', () => {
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
  for (let i = 0; i < 240 && !run.hit; i++) run.step(0, true)
  assert.ok(run.smash!.contains(run.at) && run.smash!.pieces.some(p => p.broken))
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
