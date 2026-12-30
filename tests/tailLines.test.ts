import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MobileControls } from '../src/mobile.ts'
import { Run, clamp, step } from '../src/run.ts'
import { lineName, style } from '../src/tailLines.ts'
import { Tutorial } from '../src/tutorial.ts'

function until(run: Run, done: () => boolean, x = 0) {
  for (let i = 0; i < 1200 && !done() && !run.finished && !run.hit; i++) {
    run.step(clamp((x - run.x - run.vx * .065) / .7, -1, 1), false)
  }
  assert.ok(done(), `Stopped at ${run.levelDistance} m`)
}

function jumpAt(run: Run, metres: number, trick?: 'drag' | 'whip') {
  until(run, () => run.at >= metres)
  run.jump()
  if (trick) {
    until(run, () => run.tailTap?.trick === trick)
    run.jump()
  } else run.step(0, false)
  until(run, () => !run.y)
}

test('Double Crest banks one line without changing the two jumps, score or speed', () => {
  const plain = Run.journey(1, 3), styled = Run.journey(1, 3)
  jumpAt(plain, 22.5)
  jumpAt(styled, 22.5, 'drag')
  assert.equal(style(styled.lines!.live), 150)
  assert.equal(styled.lines!.best, undefined)
  jumpAt(plain, 70)
  jumpAt(styled, 70, 'whip')
  assert.equal(lineName(styled.lines!.best!), 'Double Crest')
  assert.equal(style(styled.lines!.best), 300)
  for (const key of ['distance', 'time', 'speed', 'energy', 'lead', 'score', 'combo', 'skillCount'] as const) {
    assert.equal(styled[key], plain[key], key)
  }
  assert.equal(plain.lines!.best, undefined)
})

test('Skipping Stone judges the dive command, not the later splash; short bounces cannot take taps', () => {
  for (const late of [false, true]) {
    const run = Run.journey(2, 1)
    jumpAt(run, 137, 'drag')
    const deadline = run.lines!.until
    until(run, () => run.launched)
    assert.equal(run.tailTap, undefined)
    until(run, () => run.time >= deadline - (late ? 0 : step))
    assert.ok(run.finisher && run.onTarget)
    run.stomp()
    until(run, () => !run.y)
    assert.ok(run.time > deadline && run.events.some(e => e.cue === 'shatter'))
    assert.equal(style(run.lines!.best), late ? 0 : 250)
  }
})

test('Last Orders needs a real rack hit: automatic Pralay destruction cannot bank it', () => {
  for (const auto of [false, true]) {
    const run = Run.journey(4, 4)
    jumpAt(run, 138, 'drag')
    until(run, () => run.at >= 181)
    assert.deepEqual(run.lines!.live?.moves, ['drag', 'gate'])
    if (auto) run.powerTime = 2
    until(run, () => run.events.some(e => e.cue === 'chain'), auto ? 0 : 2.7)
    assert.equal(style(run.lines!.best), auto ? 0 : 400)
    if (!auto) assert.equal(lineName(run.lines!.best!), 'Last Orders')
  }
})

test('a Stomp cancels the pose; missing the second jump drops only the open line', () => {
  const run = Run.journey(1, 3)
  jumpAt(run, 22.5, 'drag')
  until(run, () => run.at >= 70)
  run.jump()
  until(run, () => !!run.tailTap)
  run.jump()
  run.swipeDown()
  run.step(0, false)
  assert.ok(run.diving)
  assert.equal(run.lines!.move, undefined)
  until(run, () => run.at >= 90)
  assert.equal(run.lines!.live, undefined)
  assert.equal(run.lines!.best, undefined)
  assert.equal(run.ranks.guard, 0)
})

test('long glide opens Chakri only after the axle; empty road and other modes cannot farm tricks', () => {
  const glide = Run.journey(1, 0)
  until(glide, () => glide.launched && glide.onTarget)
  assert.equal(glide.tailTap, undefined)
  until(glide, () => !!glide.tailTap)
  glide.jump()
  until(glide, () => !glide.y)
  assert.deepEqual(glide.lines!.best?.moves, ['chakri'])
  const road = Run.journey()
  jumpAt(road, 1, 'whip')
  assert.equal(road.lines!.best, undefined)
  for (const run of [new Tutorial(), new Run(0), Run.midnight()]) assert.equal(run.lines, undefined)
})

test('a single held duck cannot earn the two-beam line', () => {
  for (const held of [true, false]) {
    const run = Run.journey(0, 1)
    while (run.at < 115 && !run.hit) {
      if (!held && run.things.some(o => o.kind === 'arch' && !o.used && o.s - run.at < 14 && !run.autoDuck)) run.swipeDown()
      run.step(0, held)
    }
    assert.equal(style(run.lines!.best), held ? 0 : 200)
  }
})

test('a loose tap through the apex starts the same line; swipes, holds and cancels are not taps', () => {
  const point = (timeStamp: number, clientX = 0, clientY = 0) =>
    ({ timeStamp, pointerId: 1, clientX, clientY }) as PointerEvent
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { isSecureContext: false } })
  try {
    for (const scheme of ['tilt', 'touch'] as const) {
      const input = new MobileControls()
      input.select(scheme)
      const run = Run.journey(1, 3)
      until(run, () => run.at >= 22.5)
      input.begin(point(0), run)
      input.release(point(50, 0, -50), run)
      until(run, () => run.y > 0)
      input.begin(point(60), run)
      input.move(point(80, 0, 18), run)
      input.release(point(100), run)
      input.begin(point(110), run)
      input.release(point(411), run)
      input.begin(point(420), run)
      input.end(1, true)
      input.release(point(445), run)
      assert.equal(run.lines!.move, undefined)
      until(run, () => run.time - run.lines!.takeoff >= .42)
      input.begin(point(500), run)
      until(run, () => run.time - run.lines!.takeoff >= .68)
      input.release(point(765, 0, 15), run)
      assert.equal(run.lines!.move, 'drag')
      input.begin(point(790), run)
      input.release(point(840), run)
      until(run, () => !run.y)
      assert.deepEqual(run.lines!.live?.moves, ['drag'])
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
  }
})

test('releasing after touchdown and tapping just late can still bank a Perfect Double Crest', () => {
  for (const delay of [.18, .24]) {
    const run = Run.journey(1, 3)
    jumpAt(run, 22.5)
    const first = run.time
    until(run, () => run.time >= first + delay)
    run.tap()
    run.step(0, false)
    assert.equal(style(run.lines!.live), delay < .2 ? 150 : 0)
    until(run, () => run.at >= 70)
    run.jump()
    until(run, () => !!run.y && run.lines!.marked === 'jump')
    const flight = run.lines!.takeoff
    until(run, () => !run.y)
    const second = run.time
    until(run, () => run.time >= second + .22)
    run.tap(flight)
    run.step(0, false)
    assert.equal(style(run.lines!.best), delay < .2 ? 300 : 100)
  }
})
