import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, action, length, bridge } from '../src/run.ts'
import { levels, levelsPerChapter } from '../src/levels.ts'
import { Tutorial } from '../src/tutorial.ts'
import { MobileControls } from '../src/mobile.ts'

function to(run: Run, distance: number) {
  while (run.levelDistance < distance && !run.finished && !run.hit) run.step(0, false)
  assert.ok(run.levelDistance >= distance)
}

test('Ek Pahiya: swapping the last two inputs banks across the road or cuts the sling, not both', () => {
  for (const [buttons, shot] of [
    ['AAA', 'Straight Drive'], ['AAB', 'Carrom Cut'], ['ABA', 'Gully Six'], ['ABB', 'Drop Shot'],
  ]) {
    const run = Run.journey(), cargo = run.cargo!
    const near = cargo.loads[0], bank = near.bank!, high = near.sling!
    const seen = new Set()
    to(run, 35)
    for (let tick = 0; tick < 165; tick++) {
      if (tick % 29 === 0 && tick <= 58) run.tap(-1, buttons[tick / 29] === 'B')
      run.step(0, false)
      for (const e of run.events) if (e.piece?.cargo) seen.add(e.piece)
    }
    assert.equal(cargo.lastShot, shot)
    assert.equal(cargo.broken, seen.size)
    assert.equal(near.pieces.every(p => p.broken), buttons === 'AAA' || buttons === 'ABB')
    assert.equal(bank.pieces.some(p => p.broken), buttons === 'AAB')
    assert.equal(high.pieces.some(p => p.broken), buttons === 'ABA')
    assert.equal(run.lines!.best, undefined)
    assert.equal(run.routeOpen, false)
  }
})

test('the next Shutters Up hub opens on impact and accepts one early follow-up', () => {
  const run = Run.journey(4, 0), cargo = run.cargo!
  to(run, 8)
  for (const heavy of [false, false, true]) {
    run.tap(-1, heavy)
    run.step(0, false)
  }
  assert.equal(cargo.rally, undefined)
  const receiver = cargo.loads[1]
  assert.equal(receiver.pieces[0].broken, false)
  run.tap(-1, true)
  to(run, 24)
  assert.ok(receiver.pieces[0].broken)
  assert.equal(run.cargo!.rally?.load, receiver)
  assert.equal(run.cargo!.rally?.phase, 'high')
  run.tap()
  to(run, 57)
  assert.equal(cargo.lastShot, 'Gully Six')
  assert.ok(receiver.sling!.pieces.some(p => p.broken))
})

test('a late hold lifts the same wheel but cannot turn into another hit after timeout', () => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { isSecureContext: false } })
  const point = (timeStamp: number) => ({ timeStamp, clientX: 90, clientY: 300, pointerId: 2 }) as PointerEvent
  try {
    for (const duration of [319, 320, 1400]) {
      const run = Run.journey(), input = new MobileControls()
      to(run, 36)
      run.tap()
      run.step(0, false)
      input.begin(point(0), run)
      for (let i = 0; i < duration * .06; i++) run.step(0, false)
      input.release(point(duration), run)
      run.step(0, false)
      if (duration === 1400) {
        assert.equal(run.cargo!.broken, 1)
        assert.equal(run.cargo!.rally, undefined)
      } else assert.equal(run.cargo!.rally?.phase, duration === 320 ? 'high' : 'low')
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
  }
})

test('a charge can turn into a jump or Stomp without firing a heavy attack', () => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { isSecureContext: false } })
  const point = (timeStamp: number, clientY = 0) => ({ timeStamp, clientY, clientX: 100, pointerId: 1 }) as PointerEvent
  try {
    for (const dive of [false, true]) {
      const run = Run.journey(), input = new MobileControls()
      input.select('touch')
      to(run, 35)
      run.tap()
      run.step(0, false)
      input.begin(point(10), run)
      to(run, 43)
      assert.ok(input.charged(run, 340))
      input.release(point(380, -40), run)
      run.step(0, false)
      assert.ok(run.y)
      assert.equal(run.cargo!.broken, 1)
      assert.equal(run.cargo!.rally?.phase, 'high')
      to(run, 50)
      input.begin(point(700), run)
      input.release(point(775, dive ? 40 : 0), run)
      to(run, 65)
      assert.equal(run.cargo!.lastShot, dive ? 'Drop Shot' : 'Gully Six')
      assert.equal(run.lines!.best, undefined)
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
  }
})

test('a loose wheel rolls out on timeout, but an interrupted charge cannot prime the next rack', () => {
  const run = Run.journey(), cargo = run.cargo!
  to(run, 32)
  run.tap()
  run.step(0, false)
  run.tap()
  to(run, 84)
  assert.equal(cargo.rally, undefined)
  assert.equal(cargo.lastShot, undefined)
  assert.ok(cargo.broken > 6)
  to(run, 124)
  run.tap()
  run.step(0, false)
  assert.ok(run.cargo!.rally)
  run.things.unshift({ kind: 'low', s: run.at + 8, x: 0, half: 5.9, lift: 0, used: false })
  run.tap(-1, true)
  run.step(0, false)
  assert.equal(cargo.rally, undefined)
  assert.equal(cargo.lastShot, undefined)
  to(run, 143)
  assert.equal(run.ranks.guard, 0)
})

test('a fourth tap spins the tyre through the remaining cargo without changing gameplay', () => {
  const plain = Run.journey(), run = Run.journey()
  function advance(s: number) {
    while (run.at < s && !run.hit) {
      run.step(0, false)
      plain.step(0, false)
    }
  }
  advance(35)
  run.tap()
  advance(41)
  assert.equal(run.cargo!.broken, 1)
  run.tap()
  advance(51)
  assert.equal(run.cargo!.broken, 6)
  run.tap()
  advance(54)
  assert.ok(run.cargo!.broken > 6 && run.cargo!.broken < 31)
  const wheel = run.cargo!.waves[0]
  const speed = wheel.speed
  run.tap()
  advance(57)
  assert.ok(wheel.speed > speed)
  advance(78)
  assert.equal(run.cargo!.special?.name, 'Spin Shot')
  assert.equal(run.cargo!.broken, 98)
  assert.equal(plain.cargo!.broken, 0)
  for (const key of ['distance', 'time', 'score', 'energy', 'speed', 'lead', 'combo', 'crushed', 'wrecked', 'skillCount'] as const) {
    assert.equal(run[key], plain[key], key)
  }
  assert.deepEqual(run.things, plain.things)
  assert.equal(run.lines!.best, undefined)
})

test('one extra tap completes each shot, breaking the near, far and high loads exactly once', () => {
  for (const [buttons, name] of [
    ['AAAA', 'Spin Shot'], ['AABA', 'Boomerang'], ['ABAA', 'Fruit Storm'], ['ABBA', 'Shockwave'],
  ]) {
    const run = Run.journey(), cargo = run.cargo!
    const pile = cargo.loads[0]
    const expected = new Set([...pile.pieces, ...pile.bank!.pieces, ...pile.sling!.pieces])
    to(run, 34)
    for (let i = 0; i < 140; i++) {
      if (i % 12 === 0 && i <= 36) run.tap(-1, buttons[i / 12] === 'B')
      run.step(0, false)
      if (i === 36) {
        assert.equal(cargo.special?.name, name)
        assert.equal(cargo.special?.count, 98)
      }
      for (const e of run.events) if (e.piece?.cargo) assert.ok(expected.delete(e.piece))
    }
    assert.equal(expected.size, 0)
    assert.equal(cargo.followUp, undefined)
  }
})

test('one hold picks the cart finisher; steering instead of releasing cancels it', () => {
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: { isSecureContext: false } },
    innerWidth: { configurable: true, value: 390 },
  })
  const point = (timeStamp: number, clientX = 100) => ({ pointerId: 1, clientX, clientY: 360, timeStamp }) as PointerEvent
  try {
    for (const [i, name] of [[0, 'Spin Shot'], [5, 'Fruit Storm'], [12, 'Shockwave'], [20, 'Boomerang']] as const) {
      const run = Run.journey(Math.floor(i / 5), i % 5), input = new MobileControls()
      input.select('touch')
      // Begin slightly early on Ring Road; the hold is ready as the cart arrives.
      to(run, i === 0 ? 24 : 5)
      input.begin(point(0), run)
      input.move(point(330, 137), run)
      input.release(point(340), run)
      run.step(0, false)
      assert.equal(run.cargo!.special, undefined)
      input.begin(point(400), run)
      for (let tick = 0; tick < 20; tick++) run.step(0, false)
      assert.ok(input.charged(run, 730))
      input.release(point(750), run)
      run.step(0, false)
      assert.equal(run.cargo!.special?.name, name)
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'innerWidth')
  }
})

test('combo slow-mo eases off, respects the toggle and stops immediately at a hazard', () => {
  const run = Run.journey()
  to(run, 35)
  run.tap(-1, true)
  to(run, 39)
  assert.ok(run.timeScale > 0 && run.timeScale < .5)
  run.cargo!.slowMotion = false
  assert.equal(run.timeScale, 1)
  run.cargo!.slowMotion = true
  to(run, 48)
  assert.equal(run.timeScale, 1)
  to(run, 116)
  run.tap(-1, true)
  to(run, 120)
  assert.ok(run.cargo!.special)
  assert.equal(run.timeScale, 1, 'no back-to-back slowdown')
  const hazard = Run.journey()
  to(hazard, 35)
  hazard.tap(-1, true)
  to(hazard, 39)
  hazard.things.unshift({ kind: 'low', s: hazard.at + 8, x: 0, half: 5.9, lift: 0, used: false })
  hazard.step(0, false)
  assert.equal(hazard.timeScale, 1)
  assert.equal(hazard.cargo!.special, undefined)
})

test('a held steering finger can coexist with a second tap; drag, swipe, pause and cancel cannot smash', () => {
  const point = (pointerId: number, clientX = 0, clientY = 0) => ({ pointerId, clientX, clientY, timeStamp: 10 }) as PointerEvent
  Object.defineProperties(globalThis, {
    window: { value: { isSecureContext: false }, configurable: true },
    innerWidth: { value: 390, configurable: true },
  })
  try {
    const run = Run.journey()
    while (run.at < 36) run.step(0, false)
    const input = new MobileControls()
    input.begin(point(1), run)
    input.move(point(1, 12), run)
    input.begin(point(2), run)
    input.release(point(2), run)
    run.step(0, false)
    assert.ok(input.direction(run) > 0)
    assert.equal(run.cargo!.broken, 1)
    input.release(point(1), run)
    input.begin(point(3), run)
    input.release(point(3, 0, 40), run)
    assert.ok(run.autoDuck)
    input.begin(point(4), run)
    input.end(4, true)
    input.release(point(4), run)
    input.begin(point(5), run)
    input.releaseDrag()
    input.release(point(5), run)
    run.step(0, false)
    assert.equal(run.cargo!.broken, 1)
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'innerWidth')
  }
})

test('the next strike survives the wait between shelves, but not a retry or mode switch', () => {
  const run = Run.journey()
  while (run.at < 36) run.step(0, false)
  run.tap()
  const start = run.time
  while (run.at < 138) run.step(0, false)
  assert.ok(run.time - start > 4)
  run.tap()
  run.step(0, false)
  assert.equal(run.events.find(e => e.sweep)?.sweep?.count, 5)
  assert.equal(Run.journey().cargo!.broken, 0)
  for (const other of [new Tutorial(), Run.midnight(), new Run(0)]) {
    other.tap()
    assert.equal(other.cargo, undefined)
  }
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
