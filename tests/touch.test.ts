import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { heavyMs, holdMs, MobileControls, type Scheme } from '../src/mobile.ts'
import { Run, step } from '../src/run.ts'

let motion: ((e: DeviceOrientationEvent) => void) | undefined
beforeEach(() => {
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: { isSecureContext: true, orientation: 0, setTimeout,
      addEventListener: (_: string, fn: typeof motion) => { motion = fn }, removeEventListener() {} } },
    DeviceOrientationEvent: { configurable: true, value: class {} },
    innerWidth: { configurable: true, value: 390 },
  })
})
afterEach(() => { for (const key of ['window', 'DeviceOrientationEvent', 'innerWidth']) Reflect.deleteProperty(globalThis, key) })

const at = (timeStamp: number, clientY = 600, clientX = 200, pointerId = 1) =>
  ({ timeStamp, clientX, clientY, pointerId, pointerType: 'touch' }) as PointerEvent
function thumb(run: Run, scheme: Scheme = 'tilt') {
  const input = new MobileControls()
  input.select(scheme)
  return { input, wait(ms: number, from: number) {
    for (let t = 0; t < ms; t += step * 1000) {
      input.tick(run, from + t)
      run.step(0, false, input.rushing)
    }
    input.tick(run, from + ms)
  } }
}
function to(run: Run, s: number) {
  while (run.at < s) { run.step(0, false); assert.ok(!run.hit) }
}

test('a press smashes before the thumb lifts', () => {
  const run = Run.journey(), { input } = thumb(run)
  to(run, 36)
  input.begin(at(0), run)
  run.step(0, false)
  assert.equal(run.cargo!.broken, 1)
})

test('with a wheel loose, a tap drives it low and a hold lifts it without letting go', () => {
  for (const ms of [90, heavyMs + 20]) {
    const run = Run.journey(), { input, wait } = thumb(run)
    to(run, 36)
    run.tap()
    run.step(0, false)
    input.begin(at(0), run)
    wait(ms, 0)
    if (ms < heavyMs) input.release(at(ms), run)
    run.step(0, false)
    assert.equal(run.cargo!.rally?.phase, ms < heavyMs ? 'low' : 'high')
  }
})

test('holding rushes, finishes the cart that press hit, and ploughs the next ones', () => {
  for (const [i, name] of [[0, 'Spin Shot'], [5, 'Fruit Storm'], [12, 'Shockwave'], [20, 'Boomerang']] as const) {
    const run = Run.journey(Math.floor(i / 5), i % 5), { input, wait } = thumb(run)
    to(run, i ? 5 : 36)
    input.begin(at(0), run)
    assert.equal(input.rushing, false)
    wait(holdMs + 5, 0)
    assert.equal(input.rushing, true)
    const seen = new Set<string>()
    for (let ms = holdMs; ms < 1500; ms += 100) {
      wait(100, ms)
      if (run.cargo!.special) seen.add(run.cargo!.special.name)
    }
    assert.ok(seen.has(name), `${name}: ${[...seen]}`)
    const broken = run.cargo!.broken
    for (let ms = 1500; ms < 9000 && run.cargo!.broken < broken + 20; ms += 100) wait(100, ms)
    assert.ok(run.cargo!.broken >= broken + 20, name)
    input.release(at(6000), run)
    assert.equal(input.rushing, false)
  }
})

test('one thumb can hold Rush, flick to jump, drift back and flick again to Stomp', () => {
  const run = Run.journey(1, 3), { input, wait } = thumb(run)
  to(run, 14)
  input.begin(at(0), run)
  wait(260, 0)
  input.move(at(270, 572, 214), run)
  run.step(0, false, input.rushing)
  assert.ok(run.y > 0 && input.rushing)
  // Easing 60 px back to rest over 300 ms isn't a command.
  for (let i = 1; i <= 15; i++) { input.move(at(300 + i * 20, 540 + i * 4), run); run.step(0, false, true) }
  assert.equal(run.diving, false)
  assert.ok(run.y > 0)
  input.move(at(640, 604), run)
  input.move(at(660, 640), run)
  run.step(0, false, true)
  assert.equal(run.diving, true)
})

test('a sloppy diagonal still jumps when tilting; Touch keeps sideways for steering', () => {
  for (const scheme of ['tilt', 'touch'] as const) {
    const run = Run.journey(), { input } = thumb(run, scheme)
    to(run, 20)
    input.begin(at(0), run)
    input.move(at(40, 578, 226), run)
    run.step(0, false)
    assert.equal(run.y > 0, scheme === 'tilt')
    assert.equal(input.direction(run) > 0, scheme === 'touch')
    input.tick(run, 900)
    assert.equal(input.rushing, scheme === 'tilt', 'a steering drag is not a hold')
  }
})

test('leaning past full lock never has to be unwound, and a slow drift re-centres', async () => {
  const input = new MobileControls(), run = Run.journey()
  const ready = input.enableTilt()
  let t = 0
  const lean = (gamma: number, ms = 16) => motion!({ beta: 0, gamma, timeStamp: t += ms } as DeviceOrientationEvent)
  lean(0)
  assert.equal(await ready, true)
  for (let i = 0; i < 40; i++) lean(45)
  assert.equal(input.direction(run), 1)
  for (let i = 0; i < 9; i++) lean(30)
  assert.ok(input.direction(run) < .1, 'eased back 15 degrees from a 45 degree lean')
  input.reset()
  const again = input.enableTilt()
  lean(0)
  await again
  for (let i = 0; i < 1800; i++) lean(3)
  assert.equal(input.direction(run), 0)
})
