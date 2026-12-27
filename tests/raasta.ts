import assert from 'node:assert/strict'
import { test } from 'node:test'
import { raasta } from '../src/kuan.ts'
import { Run } from '../src/run.ts'
import { play } from './bot.ts'

// One day of each goal, starting from a fixed Sunday.
export function winnable(turn: number) {
  const day = new Date(Date.parse('2027-01-03') + turn * 86400000).toISOString().slice(0, 10), route = raasta(day)
  test(`Aaj Ka Raasta, ${route.title}: winnable, and at least 30 seconds long`, () => {
    const run = Run.today(route)
    play(run)
    assert.equal(run.kuan!.fate, 'clear', `${day} ended at ${Math.floor(run.distance)} m`)
    assert.equal(run.kuan!.missed, false, `${day} goal: ${run.goalCount} of ${route.target}`)
    assert.ok(run.time >= 30, `${day} took only ${run.time.toFixed(1)} s`)
    assert.equal(run.ranked, false)
  })
}
