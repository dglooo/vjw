import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import { SHOTS } from './shots'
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

test('D sends the storm on the next frame, a dozen strikes in half a second; every phrase has another picture', () => {
  let asked = 0
  const { frame, run } = film({ admit: () => !!++asked })
  run(3)
  frame({}, 'start')
  const first = frame(), then = run(.4), landed = then.findIndex(t => t.landed.some(Boolean))
  expect([first.on, first.burst, first.struck.some(Boolean), first.landed.some(Boolean)]).toEqual([true, true, true, false])
  expect(landed).toBe(Math.ceil(LEADER * 60) - 1)
  expect(then[landed].light).toBeGreaterThan(.8 * SHOTS.whole.peak)
  expect(asked).toBe(0) // the drop input has paid
  const all = [first, ...then, ...run(22)], sent = (n: number) => all.slice(0, n).flatMap(t => t.struck.filter(Boolean)).length
  expect(sent(30)).toBeGreaterThanOrEqual(12)
  expect(all.flatMap(t => t.cut ? [t.setup] : []).slice(1, 6)).toEqual(['close', 'along', 'sheet', 'under', 'whole'])
  expect(Math.max(...all.map(t => t.gate))).toBeGreaterThan(1.05) // the gate swings past, and stands open
  const hit = all.flatMap(t => t.burns.flatMap((b, i) => t.landed[i] ? b.way.slice(1) : []))
  expect(new Set(hit.flatMap(c => typeof c === 'object' && !('out' in c) ? [c[0]] : [])).size).toBe(13) // every letter of both words, and he
  expect(hit).toContain('dj')
})

test('in the hold a kick is a volley from both sides; it burns nearly always, but no strike longer than a moment, and the next one is somewhere else', () => {
  let asked = 0
  const { frame, run } = film({ admit: () => !!++asked })
  run(3)
  frame({}, 'start')
  run(2)
  const all = run(6, { hats: true }), sent = all.flatMap((t, i) => t.cut ? [] : t.struck.flatMap((x, b) => x ? [{ i, b, way: t.burns[b].way }] : []))
  expect(sent.length / 6).toBeGreaterThan(9)
  expect(all.filter(t => burn(t) > .1).length / all.length).toBeGreaterThan(.7)
  for (const { i, b } of sent) if (i + 18 < all.length && !all.slice(i, i + 18).some(t => t.cut)) {
    expect(all.slice(i, i + 9).some(t => t.landed[b])).toBe(true)
    expect(all[i + 17].burns[b].channel * (1 - all[i + 17].burns[b].torn)).toBeLessThan(.2)
  }
  const first = sent.flatMap(({ way }) => { const c = way.find(q => Array.isArray(q)); return c ? [(c as readonly number[])[0]] : [] })
  expect(new Set(first).size).toBeGreaterThan(9) // both words
  expect(first.filter((x, i) => i && x === first[i - 1]).length / first.length).toBeLessThan(.12)
  expect(all.some(t => t.again.some(Boolean))).toBe(true)
  expect(asked).toBeGreaterThan(2)
  expect(asked).toBeLessThan(11) // never more than three times in two seconds
  // However the channels flicker, the light in the room rises only when a strike lands.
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
  const { run } = film({ admit: () => { throw Error('no light to ask for') } }), all = run(8, { build: .8 }).filter(t => t.tense), count = (a: number, b: number) => all.slice(a, b).flatMap(t => t.struck.filter(Boolean)).length
  expect(all.length).toBeGreaterThan(240)
  expect(count(0, 60)).toBeGreaterThan(3)
  expect(count(all.length - 60, all.length)).toBeGreaterThan(1.5 * count(0, 60))
  const ways = all.flatMap(t => t.burns.flatMap((b, i) => t.struck[i] ? [b.way] : [])), letters = new Set(ways.flatMap(w => w.flatMap(c => typeof c === 'object' && !('out' in c) ? [c[0]] : [])))
  expect(ways.flat()).not.toContain('dj')
  expect([...letters].sort((a, b) => a - b)).toEqual(SHOTS.last.aim)
  expect(Math.max(...all.map(t => t.light))).toBeLessThan(.13)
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
