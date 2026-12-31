import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import { compose, FORMS, N } from './weave'

/** How far the line reaches; NaN if a single place on it is lost. */
const size = (line: Float32Array) => { let r = 0; for (let i = 0; i < N; i++) r = Math.max(r, Math.hypot(line[4 * i], line[4 * i + 1], line[4 * i + 2])); return r }
const BPM = 174, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .6 }
function film(hz = 30) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }, hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand }, { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, size: size(t.line), pulses: t.pulses.slice(), flying: t.beads.reduce((n, x, i) => n + +(i % 4 === 3 && x > 0), 0) }
  }
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => { const beat = (i + 1) / hz * BPM / 60 % 2; return frame({ kick: +(beat < .2), snare: +(beat >= 1 && beat < 1.2), ...more }) })
  return { frame, play }
}

/** The widest step between two neighbours on the closed line. */
const gap = (a: Float32Array) => { let w = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; w = Math.max(w, Math.hypot(a[3 * i] - a[3 * j], a[3 * i + 1] - a[3 * j + 1], a[3 * i + 2] - a[3 * j + 2])) } return w }

test.each(['great', 'temple', 'other'] as const)('%s is one closed line that goes over and under in turn', name => {
  const { at, keys, length } = FORMS[name], passes = keys.map(([, z]) => z)
  expect(gap(at)).toBeLessThan(1.1 * length / N)
  if (name !== 'great') expect(passes.every((z, i) => z === -passes[(i + 1) % passes.length])).toBe(true)
  // Wherever two far parts of the line meet in the plane, one lies clearly above the other.
  let met = 0, apart = 9
  for (let i = 0; i < N; i += 2) for (let j = i + 60; j < N - 60 + i; j += 2) if (Math.hypot(at[3 * i] - at[3 * j], at[3 * i + 1] - at[3 * j + 1]) < .025) { met++; apart = Math.min(apart, Math.abs(at[3 * i + 2] - at[3 * j + 2])) }
  expect(met).toBeGreaterThan(9)
  expect(apart).toBeGreaterThan(.25)
})

test.each(['burst', 'halo'] as const)('%s has no cut and no fold: the line and its section run on smoothly over the end', name => {
  expect(gap(FORMS[name].at)).toBeLessThan(1.05 * FORMS[name].length / N)
  expect(gap(FORMS[name].up)).toBeLessThan(.06)
})

test('the build draws the knot tight, D tears it open at once, a second D weaves it again', () => {
  const f = film(), rest = f.play(3).at(-1)!, tense = f.play(3, { build: 1, bass: .1, kick: 0 }).at(-1)!
  expect(tense.setup).toBe('last')
  expect(tense.size).toBeLessThan(.85 * rest.size)
  const first = [f.frame({}, 'start'), ...f.play(.3)], after = first.at(-1)!
  expect(first.findIndex(t => t.setup === 'burst')).toBeLessThan(3)
  expect(first.some(t => t.burst)).toBe(true)
  expect(after.size).toBeGreaterThan(1.7 * rest.size)
  expect(after.open).toBeGreaterThan(.9)
  const hold = f.play(16)
  expect(new Set(hold.map(t => t.setup)).size).toBeGreaterThanOrEqual(6)
  expect(hold.every(t => t.on && t.size > 1)).toBe(true)
  f.frame({}, 'release')
  const home = f.play(4).at(-1)!
  expect(home.on).toBe(false)
  expect(home.open).toBeLessThan(.02)
  expect(home.size).toBeCloseTo(rest.size, 0)
})

test('the packet never jumps, a kick sends a pulse ahead of it, a snare throws beads', () => {
  const takes = film().play(6), step = takes.slice(1).map((t, i) => (t.head - takes[i].head + 1) % 1)
  expect(Math.max(...step)).toBeLessThan(.008)
  expect(takes.filter(t => t.pulses[5] > .3 || t.pulses[9] > .3).length).toBeGreaterThan(30)
  expect(Math.max(...takes.map(t => t.flying))).toBeGreaterThan(40)
  expect(compose(new Float32Array(8 * N), { from: 'great', to: 'burst', mix: .5, tight: 1, press: 1, shake: 0, spin: 1, time: 0, wave: .1, since: .1 }).every(Number.isFinite)).toBe(true)
})
