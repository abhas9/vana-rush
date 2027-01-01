import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadCheckpoint, storeCheckpoint } from '../src/checkpoint.ts'
import { raasta } from '../src/kuan.ts'
import { action, breakable, length, Run, type Checkpoint, type Thing } from '../src/run.ts'

// Keep him going whatever happens, so the road itself can be looked at.
const survive = (run: Run) => {
  run.hit = undefined
  run.guarded = 1
  run.lead = 14
  if (run.kuan) run.kuan.fate = undefined
  for (const o of run.things) if (o.kind === 'gap') o.used = true
}
const place = (run: Run, o: Partial<Thing>) => {
  const thing = { s: run.at + 12, x: 0, half: 2.3, lift: 0, used: false, ...o } as Thing
  run.kuan = undefined
  run.things = [thing]
  run.next = []
  return thing
}
const past = (run: Run, o: Thing) => { while (run.at < o.s + 3 && !run.hit) run.step(0, false) }

test('the road is the one it always was; only what he does on it has changed', () => {
  const shape = (things: Thing[]) => things.map(o => [o.kind, o.s, o.x, o.half, o.lift, !!o.sliding])
  const plain = new Run(7919), run = Run.endless(7919)
  assert.deepEqual(shape(run.things), shape(plain.things))
  assert.deepEqual(shape(run.next), shape(plain.next))
  assert.ok(run.size < .35)
  for (const other of [Run.midnight(), Run.today(raasta('2027-01-02')), Run.wells({ index: 1, fate: 'well', hide: 0 })]) {
    for (const part of ['growth', 'fight', 'cargo', 'bill'] as const) assert.equal(other[part], undefined)
  }
})

test('there is plenty to hit on every lap, clear of wells, hazards and everything already standing there', () => {
  for (let seed = 1; seed < 7; seed++) {
    const run = Run.endless(seed * 991), seen = new Set<object>()
    let lap = -1, total = 0
    while (run.lap < 13) {
      const carts = [...run.cargo!.loads, ...run.cargo!.extras]
      for (const cart of carts) {
        // Nothing may pop up in front of him, least of all over the seam between two laps.
        if (!seen.has(cart)) assert.ok(run.distance < 1 || cart.s - run.at > 46 || cart.s < run.at, `popped up ${cart.s - run.at} m away on lap ${run.lap}`)
        seen.add(cart)
      }
      if (run.lap !== lap) {
        lap = run.lap
        total += run.cargo!.loads.length
        assert.ok(run.cargo!.loads.length, `nothing on lap ${lap}`)
        for (const { s, bonus, pieces } of carts) for (const p of pieces) {
          if (lap && run.kuan) assert.ok(Math.abs(p.s - run.kuan.well.s) > 12, `in the well at ${s}`)
          if (bonus !== 'sling') for (const o of run.things) if (breakable(o.kind) || o.kind === 'rock') {
            assert.ok(Math.abs(o.s - p.s) > 1 || Math.abs(o.x - p.x) > o.half + .3, `${o.kind} ${o.s} inside the cart at ${s}`)
          }
        }
      }
      run.step(0, false)
      survive(run)
    }
    assert.ok(total >= 13 * 3, `${total} carts in 13 laps`)
  }
})

test('a grown Rex takes one hit and is small again; a small one does not get up', () => {
  const run = Run.endless(3)
  // Everyone gets their first mistake.
  past(run, place(run, { kind: 'rock', x: .01 }))
  assert.ok(!run.hit && run.growth!.hits === 1 && !run.growth!.sturdy)
  while (!run.growth!.sturdy) run.growth!.gain(run)
  const size = run.growth!.size
  for (let i = 0; i < 90; i++) run.step(0, false)
  past(run, place(run, { kind: 'rock', x: .01, sliding: true }))
  assert.ok(!run.hit && run.growth!.size < size / 3, `${size} to ${run.growth!.size}`)
  for (let i = 0; i < 90; i++) run.step(0, false)
  past(run, place(run, { kind: 'rock', x: .01 }))
  assert.equal(run.hit?.kind, 'rock')
})

test('most of what is red never cracks, and the same ones do every time', () => {
  const cracked = (seed: number) => {
    const run = Run.endless(seed), all = new Map<string, boolean>()
    while (run.lap < 12) {
      run.growth!.bulk = 1200
      run.step(0, false)
      survive(run)
      for (const o of run.things) if (action(o) && ['low', 'arch', 'rock'].includes(o.kind) || o.gold) if (o.s < run.at + 20 && o.s > run.at) {
        all.set(`${run.lap}/${o.s}`, !!o.gold)
        assert.ok(!(o.gold && o.sliding))
      }
    }
    return all
  }
  const first = cracked(11), share = [...first.values()].filter(Boolean).length / first.size
  assert.ok(share > .15 && share < .5, `${share}`)
  assert.deepEqual(cracked(11), first)
  // Nor does it matter whether he was already big when it came into view, over the seam.
  const walls = (seed: number, late: boolean) => {
    const run = Run.endless(seed), found: string[] = []
    while (run.lap < 5) {
      run.growth!.restore(late && run.at > 270 ? 60 : 1200)
      run.step(0, false)
      survive(run)
      for (const o of run.things) if (o.kind === 'rock' && o.gold && o.s > 30 && o.s < 84 && o.s - run.at < 20 && o.s > run.at) found.push(`${run.lap}/${o.s}`)
    }
    return [...new Set(found)]
  }
  for (let seed = 1; seed < 13; seed++) assert.deepEqual(walls(seed, true), walls(seed, false))
})

test('blows reach the pots and stalls on the road, but never the things his tricks need', () => {
  const run = Run.endless(5), pots = place(run, { kind: 'pots', s: run.at + 9, x: 3, half: 1 })
  run.cargo!.loads.length = run.cargo!.extras.length = 0
  run.swipe(-1)
  for (let i = 0; i < 12; i++) run.step(0, false)
  assert.ok(!pots.used, 'a whip only reaches its own side')
  run.swipe(1)
  for (let i = 0; i < 12 && !pots.used; i++) run.step(0, false)
  assert.ok(pots.used && run.bill!.total > 0 && run.fight!.hits > 0)

  for (const o of [{ kind: 'cart' }, { kind: 'wagon' }, { kind: 'stack' }] as const) {
    const ramp = Run.endless(5), prop = place(ramp, { ...o, s: ramp.at + 9, x: 3, half: 1 })
    assert.equal(ramp.batter({ reach: 38, amount: 99, speed: 40 }).count, 0, prop.kind)
  }
})

test('a swing just before the seam between two laps still counts just after it', () => {
  const near = (lap: number, bulk: number) => {
    const run = Run.endless(5)
    while (run.lap < lap || run.at < length - 90) { run.growth!.restore(bulk, 1); run.step(0, false); survive(run) }
    run.kuan = undefined
    return run
  }
  const on = (run: Run, until: () => boolean) => { while (!until()) { run.step(0, false); survive(run); run.things = [] } }
  // The fourth lap opens with spikes or a beam.
  const run = near(2, 1200), opener = run.next.find(o => o.s < 20 && (o.kind === 'low' || o.kind === 'arch'))!
  opener.gold = true
  on(run, () => run.at > length - 4)
  assert.equal(run.crack, opener)
  run.tap()
  run.guarded = 0
  let broke = false
  while (run.lap < 3 || run.at < opener.s + 3) {
    run.step(0, false)
    broke ||= run.events.some(e => e.cue === 'break' && e.item?.s === opener.s)
    assert.ok(!run.events.some(e => e.cue === 'blocked'))
  }
  assert.ok(broke)

  // A cart over the seam, hit from this side of it, goes on breaking on the other.
  const swing = near(1, 60)
  on(swing, () => swing.cargo!.loads.some(l => l.s > length))
  const cart = swing.cargo!.loads.find(l => l.s > length)!, at = cart.s
  on(swing, () => swing.at > length - 3)
  swing.swipe(cart.side)
  swing.step(0, false)
  const taken = cart.taken, broken = () => cart.pieces.filter(p => p.broken).length, before = broken()
  assert.ok(taken > before, `${taken} taken, ${before} broken`)
  while (swing.lap < 2) { swing.step(0, false); survive(swing) }
  assert.ok(swing.cargo!.loads.includes(cart) && Math.abs(cart.s - at + length) < 1e-6)
  for (let i = 0; i < 40; i++) { swing.step(0, false); survive(swing) }
  assert.ok(broken() >= taken, `${broken()} of ${taken}`)
})

test('a checkpoint keeps his size, his hits and his bill, and an older one still loads', () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value),
  } })
  try {
    const run = Run.endless(42)
    let save: Checkpoint | void
    run.growth!.hits = 2
    for (let i = 0; !(save = run.step(0, false)); i++) {
      survive(run)
      if (i % 20 === 0) run.tap()
    }
    assert.ok(storeCheckpoint(save))
    const again = Run.resume(loadCheckpoint()!)
    assert.equal(again.growth!.bulk, run.growth!.bulk)
    assert.equal(again.growth!.hits, 2)
    assert.equal(again.size, again.growth!.size)
    assert.ok(again.bill!.total > 0)
    assert.equal(again.bill!.total, run.bill!.total)
    assert.deepEqual(again.bill!.lines(0), run.bill!.lines(0))
    assert.ok(again.cargo!.loads.length)

    // From before he grew by smashing: a size, a Guard, and nothing else.
    const { bulk, hits, bill, ...old } = save
    storeCheckpoint({ ...old, size: 3.2, ranks: { ...old.ranks, guard: 1 } } as Checkpoint)
    const veteran = Run.resume(loadCheckpoint()!)
    assert.ok(veteran.growth!.sturdy && veteran.size > 2.5)
    for (const broken of [{ bulk: -1 }, { bulk: null }, { hits: 1.5 }, { bill: { counts: [['gold', 3]], combos: 0, flair: 0 } }, { bill: { counts: [], combos: 0, flair: NaN } }]) {
      storeCheckpoint({ ...save, ...broken } as unknown as Checkpoint)
      assert.equal(loadCheckpoint(), undefined, JSON.stringify(broken))
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
