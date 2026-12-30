import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import { SHOTS } from './shots'

const BPM = 120
function film({ hz = 60, admit = () => true }: { hz?: number; admit?: () => boolean } = {}) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: { build?: number; silent?: boolean; hats?: boolean } = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, silent = !!hit.silent, kick = silent ? 0 : +(beat % 2 < .2), snare = silent ? 0 : +((beat + 1) % 2 < .2), hats = hit.hats ? +(beat * 2 % 1 < .3) : 0
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats, bass: .7, build: hit.build ?? 0, pace: 1, force: 1 }, hand, { time: now, admit })
    owned = hand.active
    return { ...take, letters: take.letters.slice() }
  }
  const run = (s: number, hit?: Parameters<typeof frame>[0]) => Array.from({ length: Math.round(s * hz) }, () => frame(hit))
  return { frame, run }
}
type Take = ReturnType<ReturnType<typeof film>['frame']>
const still = (t: Take) => Math.max(...t.letters.map(Math.abs))

test('at rest no bundle burns: a kick throws a letter, hats let small arcs creep, and nobody asks for light', () => {
  const { run } = film({ admit: () => { throw Error('no light to ask for') } }), all = run(6, { hats: true })
  expect(Math.max(...all.map(t => t.light))).toBe(0)
  expect(Math.max(...all.map(t => t.gate))).toBe(0)
  expect(Math.max(...all.map(still))).toBeGreaterThan(.03)
  expect(new Set(all.flatMap(t => t.born.map(b => b.kind)))).toEqual(new Set(['ring', 'creep', 'gap']))
})

test('D strikes on the next frame, then once a phrase in another picture, and always asks the budget', () => {
  let asked = 0
  const { frame, run } = film({ admit: () => !!++asked })
  run(3)
  frame({}, 'start')
  const first = frame(), setups = [first.setup]
  expect([first.on, first.burst, first.great, first.paid, first.struck, first.landed]).toEqual([true, true, true, true, [true, true], [true, true]])
  expect(first.light).toBe(SHOTS.whole.peak)
  let light = first.light, wide = 0
  for (const t of run(22)) {
    if (t.age === 0) {
      expect(t.cut).toBe(true)
      expect(t.light).toBe(SHOTS[t.setup].peak)
      setups.push(t.setup)
    } else expect(t.light).toBeLessThanOrEqual(light + 1e-6) // between two blows the light only sinks
    light = t.light
    wide = Math.max(wide, t.gate)
  }
  expect(setups.slice(0, 6)).toEqual(['whole', 'close', 'along', 'sheet', 'under', 'whole'])
  expect(asked).toBe(setups.length - 1) // the drop input has paid for the first
  expect(wide).toBeGreaterThan(1.05) // the gate swings past, and stands open
  expect(light).toBeGreaterThan(.3)
})

test('a blow that the budget refuses only fades in', () => {
  const { frame, run } = film({ admit: () => false })
  run(3)
  frame({}, 'start')
  run(1)
  let light = 1
  for (const t of run(10)) {
    expect(t.light - light).toBeLessThan(.06)
    light = t.light
  }
})

test('in the hold a kick runs along one bundle, then along the other, and a ring of arcs is born where it lands', () => {
  const { frame, run } = film()
  run(3)
  frame({}, 'start')
  run(.5)
  const all = run(3.4), sent = all.flatMap((t, i) => t.struck.flatMap((x, b) => x && t.age > 0 ? [[i, b]] : [])), hits = all.flatMap((t, i) => t.landed.flatMap((x, b) => x && t.age > 0 ? [[i, b]] : []))
  expect(sent.length).toBeGreaterThan(1)
  expect(sent.map(([, b]) => b)).toEqual(sent.map((_, i) => (sent[0][1] + i) % 2))
  expect(hits.length).toBe(sent.length)
  hits.forEach(([i, b], n) => {
    expect(b).toBe(sent[n][1])
    expect(i - sent[n][0]).toBeGreaterThan(5)
    expect(i - sent[n][0]).toBeLessThan(40) // a snare may stop it half-way
    expect(all[i].born).toContainEqual(expect.objectContaining({ kind: 'ring', letter: -1, of: b }))
  })
})

test('a snare stops the matter; only the lens goes on', () => {
  const { run } = film(), all = run(5), pairs = all.slice(1).map((t, i) => [all[i], t] as const).filter(([a, b]) => a.still && b.still && !b.tense)
  expect(pairs.length).toBeGreaterThan(20)
  for (const [a, b] of pairs) expect(b.matter).toBe(a.matter)
  expect(pairs.some(([a, b]) => a.orbit !== b.orbit)).toBe(true)
})

test('in a build the leaders reach in steps, draw back, try again, and never touch', () => {
  const { run } = film(), all = run(8, { build: .8 }).filter(t => t.tense), reach = all.map(t => t.bundles[0].front)
  expect(all.length).toBeGreaterThan(240)
  expect(Math.max(...reach)).toBeGreaterThan(.7)
  expect(Math.max(...reach)).toBeLessThan(.9)
  expect(reach.filter((x, i) => i && x < reach[i - 1] - .1).length).toBeGreaterThan(2)
  expect(Math.max(...all.map(t => t.light))).toBeLessThan(.5)
  expect(Math.max(...all.map(t => t.gate))).toBeLessThan(.1)
  expect(Math.max(...all.map(t => t.stiff))).toBeGreaterThan(.9)
})

test('on release the last bolt breaks as it stood, the gate falls shut and everything comes to rest', () => {
  const { frame, run } = film()
  run(3)
  frame({}, 'start')
  run(6)
  const { bundles } = frame()
  frame({}, 'release')
  const all = run(6, { silent: true })
  let light = 1
  for (const t of all) {
    expect([t.on, t.great, t.bundles[0].seed]).toEqual([false, false, bundles[0].seed])
    expect(t.light).toBeLessThanOrEqual(light)
    light = t.light
  }
  expect(all.some(t => t.leaving && t.gone > .9)).toBe(true)
  const end = all.at(-1)!
  expect([end.light, end.alive, end.rain]).toEqual([0, false, false])
  expect(end.gate).toBeLessThan(.01)
})

test('a build right after the release waits until the broken bolt has fallen', () => {
  const { frame, run } = film()
  run(3)
  frame({}, 'start')
  run(6)
  frame({}, 'release')
  const all = run(6, { build: .9 }), from = all.findIndex(t => t.tense)
  expect(from).toBeGreaterThan(60)
  expect(all.slice(0, from).some(t => t.setup === 'last')).toBe(false)
  expect(all[from].setup).toBe('last')
})

test('30 and 60 frames a second give the same film', () => {
  const shot = (hz: number) => {
    const { frame, run } = film({ hz })
    run(3)
    frame({}, 'start')
    const all = run(12)
    return { blows: all.filter(t => t.great && t.age === 0).length, setup: all.at(-1)!.setup, gate: all[Math.round(.4 * hz)].gate, matter: all.at(-1)!.matter }
  }
  const a = shot(30), b = shot(60)
  expect([a.blows, a.setup]).toEqual([b.blows, b.setup])
  expect(Math.abs(a.gate - b.gate)).toBeLessThan(.12)
  expect(Math.abs(a.matter - b.matter)).toBeLessThan(.5) // of 15 s: a snare stops it on a whole frame
})
