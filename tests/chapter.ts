import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run } from '../src/run.ts'
import { chapterLength, chapters, journeyEnd } from '../src/safar.ts'
import { play } from './bot.ts'

// One file per chapter, so the runner plays them side by side.
export function finishes(i: number) {
  test(`chapter ${i + 1}, ${chapters[i].name}, can be finished with its tape`, () => {
    const end = Math.min(journeyEnd, (i + 1) * chapterLength)
    const result = play(Run.journey(i), undefined, [], end)
    assert.ok(result.alive, `died at ${Math.floor(result.distance)} m: ${result.cause}`)
    assert.ok(result.distance >= end)
    assert.ok(result.tapes & (1 << i), 'missed the tape')
  })
}
