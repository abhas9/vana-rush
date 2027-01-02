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
  assert.ok(run.events.some(e => e.sweep?.blow === 'bite' && e.sweep.count > 0))
})

// A whole gesture: where the thumb goes, a sample every 12 ms.
function stroke(input: MobileControls, run: Run, from: number, path: [number, number][], id = 1) {
  let t = from
  input.begin(at(t, path[0][1], path[0][0], id), run)
  for (let i = 1; i < path.length; i++) for (let k = 1; k <= 4; k++) {
    t += 12
    const [x, y] = path[i], [px, py] = path[i - 1]
    input.move(at(t, py + (y - py) * k / 4, px + (x - px) * k / 4, id), run)
    run.step(0, false)
  }
  input.release(at(t + 12, path.at(-1)![1], path.at(-1)![0], id), run)
  run.step(0, false)
  return t + 90
}
const blows = (run: Run) => run.fight!.string.map(e => e.blow).join(' ')

test('a press that turns into a swipe is one blow, not two, and a scribble is three', () => {
  const run = Run.journey(), { input } = thumb(run)
  to(run, 32)
  let t = stroke(input, run, 0, [[200, 600]])
  t = stroke(input, run, t, [[200, 600]])
  stroke(input, run, t, [[200, 600], [204, 540]])
  assert.equal(blows(run), 'bite bite up')
  assert.equal(run.fight!.move?.name, 'Jaw Breaker')
  // The third press bites too. It mustn't eat the cart the swipe is about to throw.
  assert.ok(run.fight!.prop && !run.fight!.prop.spare)
  const was = run.fight!.prop.hits
  stroke(input, run, t + 200, [[200, 600], [120, 602]])
  assert.equal(run.fight!.prop.hits, was + 1, 'one swipe, one hit')
  const spin = Run.journey(), other = thumb(spin).input
  to(spin, 24)
  stroke(other, spin, 0, [[200, 600], [120, 604], [210, 598], [118, 602]])
  assert.equal(blows(spin), 'left right left')
  assert.equal(spin.fight!.move?.name, 'Chakri')
})

test('in Touch the first thumb steers and only the second one whips', () => {
  const run = Run.journey(), { input } = thumb(run, 'touch')
  to(run, 24)
  stroke(input, run, 0, [[120, 600], [180, 600]])
  assert.equal(blows(run), 'bite')
  input.begin(at(400, 600, 120, 1), run)
  input.move(at(412, 600, 150, 1), run)
  assert.ok(input.direction(run) > 0)
  stroke(input, run, 430, [[300, 600], [220, 600]], 2)
  assert.equal(blows(run).split(' ').at(-1), 'left')
  assert.ok(input.direction(run) > 0, 'and the steering thumb never let go')
})

test('a hold is Rush, and only a headbutt at the end of a string', () => {
  for (const taps of [0, 2]) {
    const run = Run.journey(), { input, wait } = thumb(run)
    to(run, 24)
    for (let i = 0; i < taps; i++) stroke(input, run, i * 100, [[200, 600]])
    input.begin(at(500), run)
    wait(heavyMs + 20, 500)
    assert.equal(input.rushing, true)
    assert.equal(run.fight!.move?.name, taps ? 'Battering Ram' : undefined)
    assert.equal(run.fight!.charging, !!taps)
  }
})

test('holding Rush ploughs through every cart he passes', () => {
  const run = Run.journey(), { input, wait } = thumb(run)
  to(run, 30)
  input.begin(at(0), run)
  wait(holdMs + 5, 0)
  for (let ms = holdMs; ms < 5000; ms += 100) wait(100, ms)
  assert.ok(run.cargo!.broken >= 60, `${run.cargo!.broken}`)
  input.release(at(5000), run)
  assert.equal(input.rushing, false)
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

test('the hook at the end of a flick up is not a Stomp, and a mouse can whip without a motion sensor', () => {
  const run = Run.journey(1, 3), { input } = thumb(run)
  to(run, 14)
  input.begin(at(0), run)
  input.move(at(30, 560), run)
  input.move(at(50, 520), run)
  run.step(0, false)
  assert.ok(run.y > 0)
  input.move(at(75, 536), run)
  input.move(at(100, 552), run)
  run.step(0, false)
  assert.equal(run.diving, false)
  const desk = Run.journey(), mouse = thumb(desk, 'touch').input
  const drag = (t: number, x: number) => ({ ...at(t, 600, x), pointerType: 'mouse' }) as PointerEvent
  to(desk, 24)
  mouse.begin(drag(0, 200), desk)
  mouse.move(drag(40, 270), desk)
  desk.step(0, false)
  assert.equal(blows(desk), 'right')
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

// Out in the open at the end of a level, with nobody in it.
function open() {
  const run = Run.journey()
  run.growth!.rank = 5
  run.distance = 2140
  run.kuan = undefined
  run.things = []
  run.next = []
  while (run.finale!.state !== 'mob') { if (run.ticks % 15 === 0) run.tap(); run.step(0, false) }
  run.flock!.update = () => {}
  run.flock!.birds.length = 0
  for (const t of run.field!.things) t.state = 'down'
  run.distance = run.field!.near + 12
  return run
}

test('in the open a swipe goes exactly where it points, and a held thumb is somewhere to run to', () => {
  for (const [dx, dy] of [[70, -70], [-90, 10], [20, 80]]) {
    const run = open(), { input } = thumb(run), { x, distance } = run
    stroke(input, run, 0, [[200, 500], [200 + dx, 500 + dy]])
    for (let i = 0; i < 12; i++) run.step(0, false)
    const want = Math.atan2(dx, -dy), got = Math.atan2(run.x - x, run.distance - distance)
    assert.ok(Math.abs(Math.atan2(Math.sin(got - want), Math.cos(got - want))) < .12, `${dx}, ${dy}`)
  }
  const run = open(), { input, wait } = thumb(run), { near } = run.field!
  input.locate = () => ({ x: 6, d: near + 20 })
  input.begin(at(0, 300, 330), run)
  wait(1800, 0)
  assert.ok(Math.hypot(run.x - 6, run.distance - near - 20) < 2.5)
  input.release(at(1900, 300, 330), run)
  const { x } = run
  wait(600, 1900)
  assert.ok(Math.abs(run.x - x) < 1.5 && !run.field!.goal)
})

test('changing to the stick in the middle of a run leaves him with nowhere to be', () => {
  const run = open(), { input, wait } = thumb(run), field = run.field!
  input.locate = () => ({ x: -8, d: field.near + 12 })
  input.begin(at(0), run)
  wait(500, 0)
  assert.ok(field.goal)
  input.releaseDrag()
  input.select('buttons')
  field.push = { x: 1, d: 0 }
  wait(1500, 600)
  assert.ok(!field.goal && field.vx > 8)
})
