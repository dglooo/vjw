import { Vector3 } from 'three'
import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { plant, TREES } from './grove'
import { score, type Take } from './score'
import { SHOTS } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action'], silent = false) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: silent ? 0 : v.bass, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1 }, hand)
    owned = hand.active
    return { ...take, hand }
  }
}
/** Every blow finds the wood whole, the ruin grows, and once it turns it only shrinks. Returns the number of blows. */
function oneWay(takes: readonly Take[]) {
  let blows = 0
  for (let i = 1; i < takes.length; i++) {
    const a = takes[i - 1], b = takes[i]
    if (b.strike > a.strike) {
      blows++
      expect(a.tau).toBeLessThan(.02)
    } else if (b.homeward && a.homeward) expect(b.tau).toBeLessThanOrEqual(a.tau)
    else if (!b.homeward && !b.cut && b.tau > 0 && a.tau > 0) expect(b.tau).toBeGreaterThanOrEqual(a.tau)
  }
  return blows
}

test('a tree falls, turns and is whole again before the next blow, the same at 30 and 60 Hz', () => {
  const [slow, fast] = [30, 60].map(hz => {
    const frame = film(hz)
    return Array.from({ length: 12 * hz }, () => frame())
  })
  for (const takes of [slow, fast]) expect(oneWay(takes)).toBeGreaterThan(3)
  expect(Math.max(...fast.map(t => t.tau))).toBeGreaterThan(1)
  slow.forEach((t, i) => { // one frame of 1/60 s is the most they may differ, and it never adds up
    if (t.strike === slow[i - 6]?.strike && t.shot > .5) expect(Math.abs(t.tau - fast[2 * i].tau)).toBeLessThan(.09)
  })
})

test('a snare stops the ash in the air, the lens travels on, and then time only runs back', () => {
  const frame = film()
  let t = frame()
  while (t.tau < .3) t = frame()
  const at = frame({ snare: 1 })
  expect(at.stopped).toBe(true)
  let end = at
  for (let i = 0; i < 20; i++) expect(end = frame()).toMatchObject({ tau: at.tau, age: at.age })
  expect(Math.abs(end.orbit - at.orbit)).toBeGreaterThan(.05)
  for (let i = 0; i < 45; i++) {
    const next = frame()
    expect(next.tau).toBeLessThanOrEqual(end.tau)
    end = next
  }
  expect(end.tau).toBe(0)
})

test('the tension leaves the wood whole and still, the last crack stays open by a hair, and D breaks everything at once', () => {
  const frame = film()
  for (let i = 0; i < 120; i++) frame()
  let t = frame({ build: 1, bass: .02 })
  for (let i = 0; i < 180; i++) t = frame({ build: 1, bass: .02 })
  const { strike } = t
  expect(t.setup).toBe('whole')
  // The bass may return before the drop is admitted. The wood stays whole.
  for (let i = 0; i < 40; i++) t = frame({ kick: +(i % 30 === 0), build: 0, bass: .7 })
  expect(t).toMatchObject({ tense: true, on: false, tau: 0, strike })
  expect(t.crack).toBeGreaterThan(.3)
  frame({}, 'start')
  const born = Array.from({ length: 90 }, () => frame())
  expect(born[0]).toMatchObject({ burst: true, cut: true, on: true, setup: 'burst', strike: strike + 1, hand: { active: true } })
  expect(born[20].tau).toBeGreaterThan(1.5)
  expect(born[89].tau).toBeGreaterThanOrEqual(born[20].tau) // the cloud hangs for more than three beats
})

test('after a long breakdown a rising build is enough to close the wood, a fill does not open it, and a false one lets it go', () => {
  const frame = film(), run = (n: number, hit = {}) => Array.from({ length: n }, () => frame(hit)).at(-1)!
  run(120)
  expect(run(60 * 20, { bass: 0 }).setup).not.toBe('whole')
  expect(run(70, { bass: 0, build: .3 })).toMatchObject({ setup: 'whole', tense: true, tau: 0 })
  expect(run(60, { bass: 0, build: .2 }).setup).toBe('whole')
  expect(run(210, { bass: 0, kick: .8, snare: .8 })).toMatchObject({ setup: 'whole', tense: true, tau: 0 })
  expect(run(120, { bass: 0 })).toMatchObject({ tense: false })
  expect(frame({ bass: 0 }).setup).not.toBe('whole')
})

test('in the hold every new place stands whole for an instant, D holds through silence, and the ash gathers on the release', () => {
  const frame = film(), takes: Take[] = [], lens = new Set<string>()
  for (let i = 0; i < 30; i++) frame()
  frame({}, 'start')
  for (let i = 0; i < 60 * 40; i++) {
    const t = frame({}, undefined, i > 200)
    expect(t.hand.active).toBe(true)
    takes.push(t)
    lens.add(t.setup)
  }
  expect(lens).toEqual(new Set(['burst', 'rows', 'macro', 'crown', 'skin', 'above', 'crowd', 'drift']))
  expect(oneWay(takes.slice(1))).toBeGreaterThan(25)
  takes.forEach((t, i) => {
    if (!t.cut || t.burst || i > takes.length - 30) return
    expect(t.tau).toBe(0)
    const wait = takes.slice(i).findIndex(next => next.strike > t.strike)
    expect(wait).toBeGreaterThan(3)
    expect(wait).toBeLessThan(20)
  })
  let t = frame()
  while (t.shot < 6.2 || t.tau < .3) t = frame() // the next cut is due before the ash can be home
  frame({}, 'release')
  t = frame()
  expect(t).toMatchObject({ on: false, homeward: true, cut: false, hand: { active: false, busy: true } })
  let frames = 0
  for (; t.tau > 0; frames++) {
    const next = frame()
    expect(next).toMatchObject({ strike: t.strike, setup: t.setup, cut: false })
    expect(next.tau).toBeLessThanOrEqual(t.tau)
    t = next
  }
  expect(frames).toBeGreaterThan(160) // six beats
  const after = Array.from({ length: 242 }, () => frame()), cut = after.findIndex(next => next.cut) // at the end of a phrase
  expect(cut).toBeGreaterThan(-1)
  expect(after.slice(0, cut).every(next => next.tau === 0)).toBe(true)
  for (let i = 0; i < 60 * 8; i++) t = frame()
  expect(t.open).toBe(0)
})

test('no trunk stands in the lens, wherever the wood is planted', () => {
  for (const [name, s] of Object.entries(SHOTS)) for (const side of [-1, 1]) for (let place = 0; place < 40; place++) {
    const up = s.up * Math.PI / 180, aim = new Vector3(0, s.mark, 0), eye = new Vector3(0, s.mark + s.far * Math.sin(up), s.far * Math.cos(up))
    const trees = plant(s, eye, aim, side, place)
    expect(trees.length).toBeLessThanOrEqual(TREES)
    expect(trees.length, name).toBeGreaterThan(12)
    for (const [x, z, r] of trees) if (Math.abs(s.up) < 40) expect(Math.hypot(x - eye.x, z - eye.z) - r, name).toBeGreaterThan(.5)
  }
})
