import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, step } from '../src/run.ts'
import { Tutorial } from '../src/tutorial.ts'

test('the five moves use real obstacles and hand off to an untouched Ring Road', () => {
  const run = new Tutorial()
  const prompts = new Set<string>()
  const cues = new Set<string>()
  let elapsed = 0
  while (!run.finished && elapsed < 21) {
    const move = run.prompt
    if (move) prompts.add(move)
    elapsed += step / run.timeScale
    if (move === 'jump') run.jump()
    if (move === 'duck' || move === 'stomp') run.swipeDown()
    run.step(move === 'steer' ? -1 : 0, false, move === 'rush' || run.completed === 5)
    for (const event of run.events) cues.add(event.cue)
  }
  assert.deepEqual([...prompts], ['steer', 'jump', 'duck', 'stomp', 'rush'])
  for (const cue of ['jump', 'duck', 'axle', 'cascade', 'sprint', 'smash']) assert.ok(cues.has(cue), cue)
  assert.ok(run.finished && !run.hit && elapsed >= 15 && elapsed <= 20)
  assert.ok(run.score > 0 && run.fruit > 0)
  assert.deepEqual(run.levelOne, Run.journey())
})

test('wrong moves and short Rush taps wait safely; late button inputs still work', () => {
  const run = new Tutorial()
  for (const move of ['steer', 'jump', 'duck', 'stomp', 'rush']) {
    for (let i = 0; i < 300; i++) {
      if (move === 'jump') run.swipeDown()
      else run.jump()
      run.step(1, false, move === 'rush' && i % 16 !== 0)
    }
    assert.equal(run.prompt, move)
    assert.equal(run.hit, undefined)
    const at = run.distance
    run.step(0, false)
    assert.equal(run.distance, at)
    if (move === 'jump') run.jump()
    if (move === 'stomp') run.stomp()
    run.step(-1, move === 'duck', move === 'rush')
  }
  for (let i = 0; i < 700 && !run.finished; i++) run.step(1, false, true)
  assert.equal(run.completed, 5)
  assert.ok(run.finished && !run.hit && run.wrecked > 0)
})
