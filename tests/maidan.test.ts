import assert from 'node:assert/strict'
import { test } from 'node:test'
import { levelLength, levels, levelsPerChapter } from '../src/levels.ts'
import { layout, makes, type Kind } from '../src/maidan.ts'
import { Run, type Event } from '../src/run.ts'
import { spar } from './chapter.ts'

// Standing in the open, with everyone else sent home.
function open(level: number, rank = 5.6) {
  const run = Run.journey(Math.floor(level / levelsPerChapter), level % levelsPerChapter)
  run.growth!.rank = rank
  run.size = run.growth!.size
  run.distance = (level + 1) * levelLength - 20
  run.kuan = undefined
  run.things = []
  run.next = []
  for (let i = 0; i < 1200 && run.finale!.state !== 'mob'; i++) { spar(run); run.step(0, false) }
  assert.ok(run.field)
  run.flock!.update = () => {}
  run.flock!.birds.length = 0
  return run
}
function go(run: Run, seconds: number) {
  const events: Event[] = []
  for (let i = 0; i < seconds * 60; i++) { run.step(0, false); events.push(...run.events) }
  return events
}
function charge(run: Run, x: number, d: number) {
  run.field!.aimed = { x, d, at: run.time }
  run.swipe(1)
}

test('every field is laid out so that nothing stands in anything else, or on him', () => {
  for (let level = 0; level < levels.length; level++) {
    const { things, half, deep } = layout(level)
    assert.ok(things.length >= 12, levels[level].name)
    for (const [i, a] of things.entries()) {
      assert.ok(Math.abs(a.x) <= half && a.d >= 0 && a.d <= deep)
      assert.ok(a.kind === 'gate' || Math.hypot(a.x, a.d - 2) > 2.6 + makes[a.kind].r, `${levels[level].name}: ${a.kind} where he comes in`)
      for (const b of things.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.d - b.d) > .8 * (makes[a.kind].r + makes[b.kind].r), `${levels[level].name}: ${a.kind} in ${b.kind}`)
    }
  }
})

test('a charge goes where the thumb went, through light things and up to heavy ones', () => {
  const run = open(0)
  const field = run.field!
  const way = (x: number, d: number) => {
    run.x = 0
    run.distance = field.near + field.deep * .5
    field.dash = undefined
    field.vx = field.vd = 0
    const { distance } = run
    charge(run, x, d)
    go(run, .3)
    return Math.atan2(run.x, run.distance - distance)
  }
  for (const a of [.4, 1.2, 2.1, -.7]) assert.ok(Math.abs(way(Math.sin(a), Math.cos(a)) - a) < .1)
  const ram = (kind: Kind, hp: number) => {
    const t = field.things.find(t => t.kind === kind)!
    Object.assign(t, { hp, state: 'up', x: 0, d: field.near + field.deep * .5 + 5 })
    for (const o of field.things) if (o !== t) o.state = 'down'
    way(0, 1)
    go(run, .5)
    return { past: run.distance - t.d, t }
  }
  assert.ok(ram('crates', 1).past > .5, 'straight through')
  assert.ok(ram('crates', 99).past < 0, 'and it held')
})

test('what he breaks goes on the bill once, feeds him, and a rematch puts it all back', () => {
  const run = open(4), field = run.field!, before = run.bill!.total
  run.flock!.grit = .5
  const t = field.things.find(t => t.kind === 'stall')!
  const events: Event[] = []
  for (let i = 0; i < 4; i++) { field.hurt(run, t, 3, 1, 0); events.push(...run.events); run.events.length = 0 }
  assert.equal(events.filter(e => e.cue === 'wreck' && e.heavy).length, 1)
  assert.equal(run.bill!.total - before, 75000)
  assert.ok(run.flock!.grit > .5 && field.wrecked === 1)
  run.bill!.forget()
  field.restore()
  assert.ok(run.bill!.total <= before && !field.wrecked && field.things.every(t => t.state === 'up'))
})

test('big things take other things with them', () => {
  const run = open(20), field = run.field!, [pole] = field.things.filter(t => t.kind === 'lights'), other = field.things.find(t => t.kind === 'chairs')!
  Object.assign(other, { x: pole.x + 2.4, d: pole.d, hp: 1 })
  field.hurt(run, pole, 99, 1, 0)
  assert.equal(other.state, 'up')
  const events = go(run, .7)
  assert.ok(events.some(e => e.cue === 'fell') && (other.state as string) === 'down')
  const auto = open(0).field!.things.find(t => t.kind === 'tuk')!
  const from = { ...auto }, second = open(0)
  const tuk = second.field!.things.find(t => t.kind === 'tuk')!
  second.field!.hurt(second, tuk, 99, -1, 0)
  go(second, 3)
  assert.ok(from.x - tuk.x > 3 && tuk.state === 'down', 'an auto slides')
})

test('he stays in the field however hard he tries to leave', () => {
  const run = open(2), field = run.field!
  for (const [x, d] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    for (let i = 0; i < 12; i++) { charge(run, x, d); go(run, .35) }
    assert.ok(Math.abs(run.x) <= field.half && run.distance >= field.near && run.distance <= field.near + field.deep)
  }
  assert.ok(!run.finished && run.level === 2)
})
