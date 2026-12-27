import assert from 'node:assert/strict'
import { test } from 'node:test'
import { action, axle, ford, lip, Run, swell, terraces } from '../src/run.ts'
import { chapterLength, chapters, completeLevel, journeyLaps, levels, levelsPerChapter, loadJourney,
  profileFor, storeJourney, totalStars } from '../src/safar.ts'

test('the radio speaks inside its own chapter and never over itself', () => {
  chapters.forEach(({ lines }, i) => {
    let last = -Infinity
    for (const [at] of lines) {
      assert.ok(at >= i * chapterLength && at < (i + 1) * chapterLength - 60, `${at} m is outside chapter ${i + 1}`)
      assert.ok(at - last > 150, `the line at ${at} m would cut off the one before it`)
      last = at
    }
  })
  assert.equal(levels.length, chapters.length * levelsPerChapter)
  assert.equal(levels.flatMap(level => level.sections).length, journeyLaps)
  assert.ok(Array.from({ length: journeyLaps }, (_, lap) => profileFor(lap)).every(Number.isInteger))
})

test('Safar never saves, scores or stamps as Endless', () => {
  const run = Run.journey(2)
  assert.equal(run.endless, true)
  assert.equal(run.ranked, false)
  for (let i = 0; i < 1200 && !run.hit && !run.finished; i++) assert.equal(run.step(0, false), undefined)
})

test('nothing in the story asks for a reflex', () => {
  for (let i = 0; i < levels.length; i++) {
    const run = Run.journey(Math.floor(i / levelsPerChapter), i % levelsPerChapter)
    const hazards = (things: typeof run.things) => things.filter(o => ['jump', 'duck', 'left', 'right'].includes(action(o) ?? ''))
    assert.ok(!hazards(run.things).some(o => o.kind !== 'rock' && o.s < 34), `level ${i + 1} opens on a hazard`)
    for (const things of [run.things, run.next]) for (const wall of hazards(things).filter(o => o.kind === 'rock')) {
      assert.equal(wall.sliding, false)
      assert.ok(!hazards(things).some(o => o.kind !== 'rock' && o.s < wall.s && wall.s - o.s < 34), `the wall at ${wall.s} m is too close behind`)
    }
  }
})

test('classic chapters migrate; stars, best time and best score accumulate independently across retries', () => {
  const saves = new Map([['vana.safar.1', JSON.stringify({ reached: 3, tapes: 5, home: false })]])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => saves.get(key) ?? null, setItem: (key: string, value: string) => saves.set(key, value),
  } })
  try {
    const journey = loadJourney()
    assert.equal(journey.unlocked, 15)
    assert.equal(journey.tapes, 5)
    assert.equal(totalStars(journey), 0)
    const par = levels[15].par
    assert.equal(completeLevel(journey, 15, par + 1, true, 4000), 5)
    assert.equal(completeLevel(journey, 15, par, false, 1200), 3)
    completeLevel(journey, 0, 87, false, 800)
    storeJourney(journey)
    const saved = loadJourney()
    assert.equal(saved.unlocked, 16)
    assert.equal(saved.best[15], par)
    assert.equal(saved.scores[15], 4000)
    assert.equal(totalStars(saved), 4)
    saves.delete('vana.safar.2')
    saves.set('vana.safar.1', JSON.stringify({ reached: 5, tapes: 63, home: true, stars: [7], best: [142], scores: [33000] }))
    const migrated = loadJourney()
    assert.equal(migrated.unlocked, 29)
    assert.equal(totalStars(migrated), 3)
    assert.equal(migrated.best[0], 0)
    assert.equal(migrated.scores[0], 0)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('the rolling road is level wherever a set piece needs it', () => {
  for (const terrain of ['ridge', 'hills', 'market', 'steps', 'chute'] as const) {
    for (const s of [0, lip - 8, lip, axle, ford, 360]) for (const x of [-5, 0, 5]) assert.equal(Math.abs(swell(s, x, terrain)), 0)
  }
  for (const s of terraces) assert.equal(Math.abs(swell(s, 4, 'steps')), 0)
})
