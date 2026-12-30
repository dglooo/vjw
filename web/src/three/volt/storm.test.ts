import { expect, test } from 'vitest'
import { GLYPHS } from './letters'
import { cast, SHOTS, targets, type Contact, type Setup } from './shots'
import { deck, storm, type Drums, type Kind } from './storm'

const DT = 1 / 60, BPM = 174, BEAT = 60 / BPM, die = () => { let s = 9; return () => (s = s * 16807 % 2147483647) / 2147483647 }
/** Two kicks, two snares and eight hats a bar; every strike with the second in which its leader starts. */
function play(s: number, at: (t: number) => Partial<Drums>) {
  const sky = storm(), on = (t: number, places: readonly number[]) => places.some(p => { const k = (t / BEAT - p) / 4; return Math.floor(k) > Math.floor(k - DT / BEAT / 4) })
  return Array.from({ length: Math.round(s / DT) }, (_, n) => n * DT).flatMap(t => sky({ dt: DT, beats: DT / BEAT, on: false, drop: false, tense: false, kick: on(t, [.02, 2.52]), snare: on(t, [1.02, 3.02]), hat: on(t, [0, .5, 1, 1.5, 2, 2.5, 3, 3.5].map(x => x + .02)), ...at(t) })
    .map(x => ({ ...x, at: t + x.late, sent: t }))).sort((a, b) => a.at - b.at)
}
const hold = () => play(30, t => ({ on: true, drop: t === 0 }))

test('at rest nothing strikes', () => { expect(play(5, () => ({}))).toEqual([]) })

test('the drop: a dozen in half a second, from both sides, of every kind, and then waves', () => {
  const all = hold(), first = all.filter(x => x.at < .5)
  expect(first.length).toBeGreaterThanOrEqual(10)
  expect(new Set(first.map(x => x.kind))).toEqual(new Set<Kind>(['man', 'letter', 'far', 'rise', 'chain', 'lens', 'across']))
  expect(Math.abs(first.reduce((s, x) => s + x.side, 0))).toBeLessThan(5)
  expect(all.filter(x => x.at < 2).length).toBeGreaterThan(40)
})

test('in the hold a kick sends one or two great strikes and thin ones around them, and it is never quiet for long', () => {
  const all = hold().filter(x => x.at > 3), great = [...new Set(all.map(x => x.sent))].map(t => all.filter(x => x.sent === t)).filter(v => v.some(x => x.force > .85))
  expect(all.length / 27).toBeGreaterThan(12)
  expect(great.length).toBeGreaterThan(30)
  for (const v of great) {
    expect(v.length).toBeGreaterThanOrEqual(4)
    expect(v.filter(x => x.force > .7).length).toBeLessThan(3)
    expect(new Set(v.map(x => x.side)).size).toBe(2)
  }
  for (const kind of ['man', 'letter', 'across', 'rise', 'chain', 'far', 'lens']) expect(new Set(all.filter(x => x.kind === kind).map(x => x.side)).size).toBe(2)
  expect(Math.max(...all.slice(1).map((x, i) => x.at - all[i].at))).toBeLessThan(.25)
})

test('a build: thin ones that spare him, far more of them at its end than at its start', () => {
  const all = play(6, () => ({ tense: true })), count = (a: number, b: number) => all.filter(x => x.at >= a && x.at < b).length
  expect(all.every(x => ['letter', 'chain', 'far'].includes(x.kind) && x.force < .6)).toBe(true)
  expect(count(0, 1)).toBeGreaterThan(4)
  expect(count(5, 6)).toBeGreaterThan(1.8 * count(0, 1))
})

test('the letters take turns: every one comes, and never the same twice in a row', () => {
  const next = deck(die()), all = Array.from({ length: 130 }, (_, i) => next(i % 3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [8, 9, 10, 11, 12]))
  expect(new Set(all.slice(0, 40)).size).toBe(13)
  for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1])
})

test('every way begins at something, ends at something, and goes only to letters that the lens sees', () => {
  const rand = die(), letter = deck(rand), place = (c: Contact) => typeof c === 'object' && 'out' in c
  for (const setup of Object.keys(SHOTS) as Setup[]) for (const side of [-1, 1] as const) for (const kind of ['man', 'letter', 'across', 'rise', 'chain', 'far', 'lens'] as const) for (const force of [.5, 1]) for (let n = 0; n < 6; n++) {
    const aim = targets(setup, side), way = cast({ kind, side, force, late: 0 }, aim, letter, rand), letters = way.flatMap(c => typeof c === 'object' && !('out' in c) ? [c] : [])
    expect(way.length).toBeGreaterThan(1)
    for (const [i, u, v] of letters) { expect(aim).toContain(i); expect(Math.min(u, v, 1 - u, 1 - v)).toBeGreaterThanOrEqual(0) }
    if (kind !== 'lens') expect(place(way.at(-1)!)).toBe(false) // none ends in the air
    if (kind !== 'chain') expect(place(way[0])).toBe(true)
    else expect(new Set(letters.map(([i]) => GLYPHS[i].row)).size).toBe(1)
    expect(way.includes('dj')).toBe(kind === 'man')
  }
})
