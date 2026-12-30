import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { LOCKS } from './comb'
import { score, type Take } from './score'
import { wood } from './seats'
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

test('no place is shown for less than a second, unless the drop or its tension cuts in', () => {
  const frame = film()
  let since = 60
  for (let i = 0; i < 60 * 60; i++) {
    const t = frame({ build: i > 1500 && i < 1700 ? .5 : 0, bass: i > 2400 && i < 2700 ? .05 : .7, kick: +(i % 30 === 0) })
    if (t.cut && !t.tense) expect(since).toBeGreaterThanOrEqual(60)
    since = t.cut ? 1 : since + 1
  }
})

test('a snare stops the hair in its curve, the lens travels on, and then the hair falls on with more than its weight', () => {
  const frame = film()
  for (let i = 0; i < 100; i++) frame()
  const at = frame({ snare: 1 })
  let t: Take
  expect(at.still).toBe(true)
  while ((t = frame()).still) expect(t).toMatchObject({ advance: 0, phase: at.phase })
  expect(Math.abs(t.orbit - at.orbit)).toBeGreaterThan(.2)
  expect(t.pull.gravity).toBeGreaterThan(1.8 * at.pull.gravity)
  expect(t.advance).toBeGreaterThan(2.5 / 60)
})

test('the curtain closes until the drop, a fill does not open it, and D lifts everything at once', () => {
  const frame = film(), run = (n: number, hit = {}) => Array.from({ length: n }, () => frame(hit))
  run(120)
  const shut = run(200, { build: 1, bass: .02 }).filter(t => t.setup === 'slit').map(t => t.shut)
  expect(shut.length).toBeGreaterThan(120)
  shut.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(shut[i]))
  expect(shut.at(-1)).toBeGreaterThan(.9)
  const fill = run(200, { kick: .8, snare: .8 }).at(-1)!
  expect(fill).toMatchObject({ setup: 'slit', tense: true, on: false })
  expect(fill.shut).toBeCloseTo(.72, 1) // without a build some light stays between the locks
  frame({}, 'start')
  const born = run(30)
  expect(born[0]).toMatchObject({ burst: true, cut: true, on: true, tense: false, setup: 'hill', hand: { active: true } })
  expect(born[0].pull.gravity).toBeCloseTo(0, 5)
  expect(born[0].pull.lift).toBeGreaterThan(40)
  expect(born.slice(0, 20).reduce((a, t) => a + t.advance, 0)).toBeGreaterThan(1) // seconds of the matter in a third of a second
})

test('D holds through silence, the hair sinks from where it is, and closes as a wood again, also when the music stops', () => {
  for (const bass of [.7, 0]) {
    const frame = film(), lens = new Set<string>()
    for (let i = 0; i < 30; i++) frame()
    frame({}, 'start')
    let t: Take & { hand: ManualDrop } = frame()
    for (let i = 0; i < 60 * 40; i++) {
      t = frame({}, undefined, i > 200)
      expect(t.hand.active).toBe(true)
      expect(SHOTS[t.setup].head).toBe(true)
      lens.add(t.setup)
    }
    expect(lens.size).toBe(7)
    const { setup } = t
    frame({ bass }, 'release')
    t = frame({ bass })
    expect(t).toMatchObject({ on: false, cut: false, setup, hand: { active: false, busy: true } })
    let frames = 0
    for (; t.setup === setup; frames++) {
      expect(t.tense).toBe(false)
      t = frame({ bass })
    }
    expect(frames).toBeGreaterThan(200)
    expect(frames).toBeLessThan(290)
    expect(SHOTS[t.setup].head).toBe(false)
    expect(t.shut).toBeLessThan(.4)
    for (let i = 0; i < 260; i++) t = frame({ bass })
    expect(t.shut).toBeGreaterThan(.7)
  }
})

test('no lock hangs in the lens, wherever the wood is planted', () => {
  for (const [name, s] of Object.entries(SHOTS)) if (!s.head) for (const side of [-1, 1]) for (let place = 0; place < 40; place++) {
    const up = s.up * Math.PI / 180, eye = { x: 0, y: s.mark + s.far * Math.sin(up), z: s.far * Math.cos(up) }
    const locks = wood(s, eye, { x: 0, y: s.mark, z: 0 }, side, place)
    expect(locks.length, name).toBeGreaterThan(80)
    expect(locks.length).toBeLessThanOrEqual(LOCKS)
    if (Math.abs(s.up) < 40) for (const q of locks) expect(Math.hypot(q.x - eye.x, q.z - eye.z) - q.r, name).toBeGreaterThan(.3)
  }
})
