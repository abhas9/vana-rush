import assert from 'node:assert/strict'
import { test } from 'node:test'
import { action, axle, ford, lip, Run, swell, terraces } from '../src/run.ts'
import { chapterLength, chapters, journeyLaps, profileFor } from '../src/safar.ts'

test('the radio speaks inside its own chapter and never over itself', () => {
  chapters.forEach(({ lines }, i) => {
    let last = -Infinity
    for (const [at] of lines) {
      assert.ok(at >= i * chapterLength && at < (i + 1) * chapterLength - 60, `${at} m is outside chapter ${i + 1}`)
      assert.ok(at - last > 150, `the line at ${at} m would cut off the one before it`)
      last = at
    }
  })
  assert.equal(chapters.length * 2, journeyLaps)
  assert.ok(Array.from({ length: journeyLaps }, (_, lap) => profileFor(lap)).every(Number.isInteger))
})

test('Safar never saves, scores or stamps as Endless', () => {
  const run = Run.journey(2)
  assert.equal(run.endless, true)
  assert.equal(run.ranked, false)
  for (let i = 0; i < 1200 && !run.hit && !run.finished; i++) assert.equal(run.step(0, false), undefined)
})

test('nothing in the story asks for a reflex', () => {
  for (let chapter = 0; chapter < chapters.length; chapter++) {
    const run = Run.journey(chapter)
    const hazards = (things: typeof run.things) => things.filter(o => ['jump', 'duck', 'left', 'right'].includes(action(o) ?? ''))
    assert.ok(!hazards(run.things).some(o => o.kind !== 'rock' && o.s < 34), `chapter ${chapter + 1} opens on a hazard`)
    for (const things of [run.things, run.next]) for (const wall of hazards(things).filter(o => o.kind === 'rock')) {
      assert.equal(wall.sliding, false)
      assert.ok(!hazards(things).some(o => o.kind !== 'rock' && o.s < wall.s && wall.s - o.s < 34), `the wall at ${wall.s} m is too close behind`)
    }
  }
})

test('the rolling road is level wherever a set piece needs it', () => {
  for (const terrain of ['ridge', 'hills', 'market', 'steps', 'chute'] as const) {
    for (const s of [0, lip - 8, lip, axle, ford, 360]) for (const x of [-5, 0, 5]) assert.equal(Math.abs(swell(s, x, terrain)), 0)
  }
  for (const s of terraces) assert.equal(Math.abs(swell(s, 4, 'steps')), 0)
})
