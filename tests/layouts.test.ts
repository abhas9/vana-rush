import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { Run, type Thing } from '../src/run.ts'
import { daily, Kuan } from '../src/kuan.ts'

// Friend links, checkpoints and personal bests all assume these layouts. If this fails, an old
// link or save now points at a different course.
test('Endless, 12 Grapes, dares and daily routes keep their published layouts', () => {
  const hash = createHash('sha256')
  const add = (things: Thing[]) => hash.update(JSON.stringify(things.map(o => [o.kind, o.s, o.x, o.half, o.lift, !!o.sliding, o.month ?? 0])))
  for (let seed = 0; seed < 24; seed++) {
    const run = new Run(seed * 7919)
    add(run.things)
    for (let lap = 0; lap < 14; lap++) {
      while (run.lap === lap) {
        run.lead = 14
        run.hit = undefined
        run.ranks.guard = 1
        if (run.kuan) run.kuan.fate = undefined
        run.step(0, false)
      }
      add(run.things)
      add(run.next)
    }
  }
  const grapes = Run.midnight()
  add(grapes.things)
  add(grapes.next)
  for (const index of [0, 1, 2]) add(new Kuan({ index, fate: 'well', hide: 0 }).course())
  for (let day = 1; day < 8; day++) add(new Kuan(daily(`2026-12-0${day}`)).course())
  assert.equal(hash.digest('hex').slice(0, 24), 'c74bf0b22977bcdd09a3cabe')
})
