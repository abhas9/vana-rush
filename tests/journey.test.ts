import assert from 'node:assert/strict'
import { test } from 'node:test'
import { action, axle, ford, length, lip, Run, swell, terraces } from '../src/run.ts'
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

test('each approach has a distinct playable layout and a clear blessing choice', () => {
  const seen = new Set<string>()
  for (const [index, level] of levels.entries()) {
    const run = Run.journey(Math.floor(index / levelsPerChapter), index % levelsPerChapter)
    for (const section of level.sections) {
      const gift = run.things.find(o => o.kind === 'blessing')!
      const choices = run.things.filter(o => action(o) && action(o) !== 'smash').map(o => o.s)
      if (run.kuan) choices.push(run.kuan.well.s)
      assert.ok(choices.every(s => Math.abs(s - gift.s) >= 26) && !run.smash!.contains(gift.s), section.name)
      if (section === level.sections.at(-1)) break
      const layout = JSON.stringify([run.kuan?.well.s, run.things
        .filter(o => !['mango', 'guava', 'crown', 'moon', 'tape'].includes(o.kind))
        .map(o => [o.kind, o.s, o.x])])
      assert.ok(!seen.has(layout), `Repeated course in ${level.name}: ${section.name}`)
      seen.add(layout)
      run.distance = (run.lap + 1) * length - .01
      run.step(0, false)
    }
  }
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

test('the canal fruit only leads over the opening after a square wagon hit', () => {
  for (const hit of [false, true]) {
    const run = Run.journey(4, 1)
    const wagon = run.things.find(o => o.kind === 'wagon')!
    const well = run.kuan!.well
    const crossing = run.things.filter(o => o.kind === 'mango' && Math.abs(o.s - well.s) < well.radius)
    assert.ok(crossing.length && crossing.every(o => Math.abs(o.x) > well.radius))
    run.distance += wagon.s - 1
    run.x = hit ? wagon.x : 0
    run.step(0, false)
    assert.equal(crossing.every(o => o.x === well.x), hit)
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
    const splits = [14, 29, 43, 58]
    assert.equal(completeLevel(journey, 15, par + 1, true, 4000, { moves: ['drag', 'whip'], perfects: 1 }, splits), 5)
    assert.equal(completeLevel(journey, 15, par, false, 1200, { moves: ['whip'], perfects: 0 }), 3)
    completeLevel(journey, 0, 87, false, 800)
    storeJourney(journey)
    const saved = loadJourney()
    assert.equal(saved.unlocked, 16)
    assert.equal(saved.best[15], par)
    assert.deepEqual(saved.udaanSplits[15], [...splits, par + 1], 'a faster non-clean run must not replace the clean splits')
    completeLevel(saved, 15, par - 1, false, 2000, undefined, [15, 29, 42, 54])
    assert.deepEqual(saved.udaanSplits[15], [15, 29, 42, 54, par - 1])
    assert.equal(saved.scores[15], 4000)
    assert.deepEqual(saved.lines[15], { moves: ['drag', 'whip'], perfects: 1 })
    assert.equal(totalStars(saved), 4)
    saves.delete('vana.safar.3')
    const previous = JSON.stringify({ reached: 2, unlocked: 12, tapes: 3, stars: [5, 7], best: [71], scores: [19800] })
    saves.set('vana.safar.2', previous)
    const rerouted = loadJourney()
    assert.equal(rerouted.unlocked, 12)
    assert.equal(rerouted.tapes, 3)
    assert.equal(totalStars(rerouted), 5)
    assert.equal(rerouted.best[0], 0)
    assert.equal(rerouted.scores[0], 0)
    storeJourney(rerouted)
    assert.equal(saves.get('vana.safar.2'), previous)
    saves.delete('vana.safar.3')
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
