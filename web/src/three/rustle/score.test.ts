import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { plant } from './foliage'
import { HAND, KEYS, LIMBS, limbs, soil } from './forms'
import { score } from './score'
import { stands } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action'], silent = false) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: .7, sub: .7, subBody: .7, hats: v.hats })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1 }, hand)
    owned = hand.active
    return { ...take, hand, now, pace: take.advance * hz }
  }
}

test.each([30, 60])('time hangs, then snaps on beats 1 and 3 at %i Hz', hz => {
  const frame = film(hz)
  const pace = Array.from({ length: 6 * hz }, () => frame().pace)
  // 120 bpm: one weight a second. The snap is over within a fifth of it, then the leaves hang.
  for (let s = 2; s < 6; s++) {
    const bar = pace.slice(s * hz, (s + 1) * hz)
    expect(Math.max(...bar.slice(0, .2 * hz))).toBeGreaterThan(2)
    expect(Math.max(...bar.slice(.3 * hz))).toBeLessThan(.1)
  }
})

test('the broken clock does not depend on the display rate', () => {
  const run = (hz: number) => {
    const frame = film(hz)
    let last = frame()
    while (last.now < 6 - .5 / hz) {
      const beat = last.now * 2 % 2
      last = frame({ kick: +(beat < .2), snare: +(beat >= 1 && beat < 1.2) })
    }
    return last
  }
  const a = run(30), b = run(60)
  expect(a.weight).toBe(b.weight)
  expect(Math.abs(a.sim - b.sim)).toBeLessThan(.12 * b.sim)
})

test('a snare stops every leaf while the lens keeps travelling, then time goes on', () => {
  const frame = film()
  for (let i = 0; i < 90; i++) frame()
  const at = frame({ snare: 1 })
  let end = at
  for (let i = 0; i < 20; i++) expect((end = frame()).advance).toBe(0)
  expect(end.still).toBe(true)
  expect(Math.abs(end.orbit - at.orbit)).toBeGreaterThan(.1)
  for (let i = 0; i < 40; i++) end = frame()
  expect(end.sim).toBeGreaterThan(at.sim)
})

test('the wood holds its breath when the bass falls away, for two bars at most', () => {
  const frame = film()
  // An ordinary bass line swells by half within a bar. That is not a breath.
  for (let i = 0; i < 480; i++) expect(frame({ bass: .4 * (.7 + .3 * Math.sin(i * BPM / 3600 * 1.57)) }).hush).toBeLessThan(.01)
  const dark = Array.from({ length: 60 * 9 }, () => frame({ bass: .06 }).setup === 'outline')
  expect(dark.indexOf(true)).toBeLessThan(75)
  const beats = dark.filter(Boolean).length * BPM / 3600
  expect(beats).toBeGreaterThan(6)
  expect(beats).toBeLessThan(12)
  expect(dark.at(-1)).toBe(false)
  for (let i = 0; i < 360; i++) frame()
  let again = false
  for (let i = 0; i < 90; i++) again ||= frame({ bass: .06 }).setup === 'outline'
  expect(again).toBe(true)
})

test('a build leaves the contour in the dark, D gives birth to the open hand on the next frame', () => {
  const frame = film()
  for (let i = 0; i < 60; i++) frame()
  let tight = frame({ build: 1 })
  for (let i = 0; i < 90; i++) tight = frame({ build: 1 })
  expect(tight).toMatchObject({ setup: 'outline', form: HAND, on: false })
  expect(tight.hush).toBeGreaterThan(.95)
  frame({ build: 1 }, 'start')
  const born = frame({ build: 1 })
  expect(born).toMatchObject({ cut: true, burst: true, on: true, setup: 'colossus', form: HAND, hand: { active: true } })
  expect(frame({ build: 1 }).burst).toBe(false)
})

test('D holds through silence and changes the lens by phrases, the second D brings the wood back', () => {
  const frame = film()
  for (let i = 0; i < 30; i++) frame()
  frame({}, 'start')
  const seen = new Set<string>()
  for (let i = 0; i < 60 * 14; i++) {
    const f = frame({}, undefined, i > 200)
    expect(f.hand.active).toBe(true)
    seen.add(f.setup + f.form)
  }
  expect(seen.size).toBeGreaterThan(2)
  frame({}, 'release')
  let f = frame()
  expect(f).toMatchObject({ on: false, hand: { active: false, busy: true } })
  for (let i = 0; i < 60 * 8; i++) f = frame()
  expect(f.open).toBe(0)
  expect(f.hand.busy).toBeFalsy()
  frame({}, 'start')
  expect(frame().burst).toBe(true)
})

test('every pose fits its limb table and stands clear of the soil', () => {
  const a = new Float32Array(4 * LIMBS), b = a.slice(), x = a.slice()
  KEYS.forEach((poses, form) => poses.forEach(pose => {
    limbs(form, pose, .1, .2, a, b, x)
    expect([...a, ...b, ...x].every(Number.isFinite)).toBe(true)
    const top = Math.max(...Array.from({ length: LIMBS }, (_, i) => b[4 * i + 3] ? b[4 * i + 1] : -9))
    expect(top).toBeGreaterThan(soil + 1)
  }))
})

test('no trunk touches a lens or stands in the middle of its view', () => {
  const trees = plant(210), lens = stands()
  expect(trees.length).toBeGreaterThan(120)
  for (const [x, z, r] of trees) for (const [ex, ez, ax, az] of lens) {
    const dx = x - ex, dz = z - ez, span = Math.hypot(ax - ex, az - ez), far = Math.hypot(dx, dz)
    expect(far - r).toBeGreaterThan(.5)
    const along = (dx * (ax - ex) + dz * (az - ez)) / span
    if (along > 1 && along < .7 * span) expect(Math.abs(dx * (az - ez) - dz * (ax - ex)) / span / along).toBeGreaterThan(.25)
  }
})
