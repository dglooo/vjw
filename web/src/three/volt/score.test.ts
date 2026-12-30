import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import { landing, route, SHOTS } from './shots'
import { LEADER } from './strike'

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

const burn = (t: Take) => Math.max(...t.burns.map(b => b.channel * (1 - b.torn)))

test('at rest nothing strikes: a kick throws a letter, hats let small arcs creep, and nobody asks for light', () => {
  const { run } = film({ admit: () => { throw Error('no light to ask for') } }), all = run(6, { hats: true })
  expect(Math.max(...all.map(burn))).toBe(0)
  expect(Math.max(...all.map(t => t.light))).toBe(0)
  expect(Math.max(...all.map(t => t.gate))).toBe(0)
  expect(Math.max(...all.map(still))).toBeGreaterThan(.03)
  expect(new Set(all.flatMap(t => t.born.map(b => b.kind)))).toEqual(new Set(['ring', 'creep', 'gap']))
})

test('D sends both leaders on the next frame, and they strike one behind the other; every phrase has another picture', () => {
  let asked = 0
  const { frame, run } = film({ admit: () => !!++asked })
  run(3)
  frame({}, 'start')
  const first = frame(), then = run(.25), landed = [0, 1].map(i => then.findIndex(t => t.landed[i]))
  expect([first.on, first.burst, first.struck, first.landed]).toEqual([true, true, [true, true], [false, false]])
  expect(landed[0]).toBe(Math.round(LEADER * 60) - 1)
  expect(landed[1]).toBeGreaterThan(landed[0])
  expect(landed[1]).toBeLessThan(10)
  expect(then[landed[0]].light).toBeCloseTo(SHOTS.whole.peak)
  expect(asked).toBe(0) // the drop input has paid
  const all = [...then, ...run(22)]
  expect(all.flatMap(t => t.cut ? [t.setup] : []).slice(0, 5)).toEqual(['close', 'along', 'sheet', 'under', 'whole'])
  expect(Math.max(...all.map(t => t.gate))).toBeGreaterThan(1.05) // the gate swings past, and stands open
})

test('in the hold every drum is a strike of its own, now from one side, now from the other, and the dark comes back between them', () => {
  let asked = 0
  const { frame, run } = film({ admit: () => !!++asked })
  run(3)
  frame({}, 'start')
  run(.5)
  const all = run(3.4), sent = all.flatMap((t, i) => t.cut ? [] : t.struck.flatMap((x, b) => x ? [[i, b]] : [])), dark = all.filter(t => burn(t) < .02).length / all.length
  expect(sent.length).toBeGreaterThan(1)
  expect(sent.map(([, b]) => b)).toEqual(sent.map((_, i) => (sent[0][1] + i) % 2))
  for (const [i, b] of sent) if (i + 4 < all.length) {
    const hit = all.slice(i, i + 5).find(t => t.landed[b])!
    expect(hit.born).toContainEqual(expect.objectContaining({ kind: 'ring', letter: -1, of: b }))
  }
  expect(dark).toBeGreaterThan(.35)
  expect(all.some(t => t.again.some(Boolean))).toBe(true)
  expect(asked).toBeGreaterThan(2)
  expect(asked).toBeLessThan(8) // never more than twice a second
  // However the channel flickers, the light in the room rises only when a strike lands.
  all.forEach((t, i) => { if (i && t.light > all[i - 1].light + 1e-6) expect(t.landed.some(Boolean)).toBe(true) })
})

test('a strike that the budget refuses burns, but leaves the room dark', () => {
  const { frame, run } = film({ admit: () => false })
  run(3)
  frame({}, 'start')
  run(1)
  const all = run(10)
  expect(Math.max(...all.map(burn))).toBeGreaterThan(.8)
  expect(Math.max(...all.map(t => t.light))).toBeLessThan(.21)
})

test('a snare stops the matter; only the lens goes on', () => {
  const { run } = film(), all = run(5), pairs = all.slice(1).map((t, i) => [all[i], t] as const).filter(([a, b]) => a.still && b.still && !b.tense)
  expect(pairs.length).toBeGreaterThan(20)
  for (const [a, b] of pairs) expect(b.matter).toBe(a.matter)
  expect(pairs.some(([a, b]) => a.orbit !== b.orbit)).toBe(true)
})

test('in a build thin strikes hit the letters on both sides of him, sooner every time, and spare him', () => {
  const { run } = film({ admit: () => { throw Error('no light to ask for') } }), all = run(8, { build: .8 }).filter(t => t.tense), sent = all.flatMap((t, i) => t.struck.some(Boolean) ? [i] : []), gaps = sent.slice(1).map((n, i) => n - sent[i])
  expect(all.length).toBeGreaterThan(240)
  expect(sent.length).toBeGreaterThan(5)
  expect(gaps.at(-1)!).toBeLessThan(gaps[0])
  for (const n of sent) if (n + 4 < all.length) expect(all.slice(n, n + 5).some(t => t.landed.some(Boolean))).toBe(true) // none ends in the air
  for (const i of [0, 1] as const) {
    const ways = [0, 1, 2, 3].map(turn => route('last', 1, i, turn))
    expect(ways.flat()).not.toContain('dj')
    for (const w of ways) expect(i ? [5, 6] : [1, 2]).toContain(landing(w))
  }
  expect(Math.max(...all.map(t => t.light))).toBeLessThan(.11)
  expect(Math.max(...all.map(t => t.gate))).toBeLessThan(.1)
  expect(Math.max(...all.map(t => t.stiff))).toBeGreaterThan(.9)
})

test('on release nothing strikes any more, the gate falls shut and everything comes to rest', () => {
  const { frame, run } = film()
  run(3)
  frame({}, 'start')
  run(6)
  frame({}, 'release')
  const all = run(6, { silent: true })
  expect(all.some(t => t.on || t.struck.some(Boolean))).toBe(false)
  expect(all.some(t => t.leaving && t.rain)).toBe(true)
  expect(all.slice(60).every(t => burn(t) === 0 && t.light < .01)).toBe(true)
  const end = all.at(-1)!
  expect(end.rain).toBe(false)
  expect(end.gate).toBeLessThan(.01)
})

test('a build right after the release waits until the letters have come home', () => {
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
    return { blows: all.filter(t => t.cut).length, setup: all.at(-1)!.setup, gate: all[Math.round(.4 * hz)].gate, matter: all.at(-1)!.matter }
  }
  const a = shot(30), b = shot(60)
  expect([a.blows, a.setup]).toEqual([b.blows, b.setup])
  expect(Math.abs(a.gate - b.gate)).toBeLessThan(.12)
  expect(Math.abs(a.matter - b.matter)).toBeLessThan(.5) // of 15 s: a snare stops it on a whole frame
})
