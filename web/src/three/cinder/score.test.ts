import lens from '../ash/lens.frag?raw'
import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { score } from './score'
import { SHOTS } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action'], silent = false) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: silent ? 0 : v.bass, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1 }, hand)
    owned = hand.active
    return { ...take, hand }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}

test('every kick strikes one sheet off; the snare stops the ash, the lens travels on, and then the sheets are called home', () => {
  const { play } = film(), takes = play(8)
  expect(takes.filter(t => t.blow).length).toBeGreaterThan(5)
  expect(takes.some(t => t.burst)).toBe(false)
  const at = takes.findIndex((t, i) => i > 120 && t.stopped), end = takes.findIndex((t, i) => i > at && !t.stopped)
  expect(end - at).toBeGreaterThan(10)
  for (const t of takes.slice(at, end)) expect(t.age).toBe(takes[at].age)
  expect(Math.abs(takes[end].orbit - takes[at].orbit)).toBeGreaterThan(.02)
  expect(takes[end].returns).toBe(true)
  expect(takes[end + 40]).toMatchObject({ returns: false, whole: 1 })
})

test('the drop scatters the person; they stand up before a weight, lose one half to a snare, close on the next weight, and go', () => {
  const [slow, fast] = [30, 60].map(hz => {
    const { frame, play } = film(hz)
    play(4)
    frame({}, 'start') // it opens on the next frame
    return play(9)
  })
  for (const takes of [slow, fast]) {
    expect(takes[0]).toMatchObject({ burst: 1, part: 1, setup: 'burst', cut: true, hand: { active: true } })
    const blows = takes.filter(t => t.burst).slice(1)
    expect(blows.length).toBeGreaterThan(5)
    blows.forEach((t, i) => expect(t.part).toBe(i % 2)) // half, all, half, all
    // Between a whole burst and the next half one they stand, whole and called home, each time somewhere else.
    const first = takes.indexOf(blows[0]), second = takes.indexOf(blows[1]), third = takes.indexOf(blows[2])
    for (const i of [first, third]) expect(takes[i - 1]).toMatchObject({ call: 1, on: true })
    expect(takes[first - 1].whole).toBeGreaterThan(.95)
    expect(takes[second - 1].spot).toBe(takes[first].spot)
    expect(takes[third].spot).toBe(takes[first].spot + 1)
    expect(new Set(takes.map(t => t.setup)).size).toBeGreaterThanOrEqual(2)
  }
  expect(slow.map(t => t.burst && t.part)).toEqual(slow.map((_, i) => Math.max(fast[2 * i].burst && fast[2 * i].part, fast[2 * i + 1]?.burst && fast[2 * i + 1].part)))
})

test('the tension closes the body and calls everything home; a bass that comes back too early does not open it', () => {
  const { frame, play } = film()
  play(4)
  let t = frame({ build: 1, bass: .02 })
  for (let i = 0; i < 300; i++) t = frame({ build: 1, bass: .02 })
  expect(t).toMatchObject({ setup: 'last', call: 1, tense: true })
  expect(t.shut).toBeGreaterThan(.9)
  expect(t.tear).toBeLessThan(.1)
  for (const x of play(1.2)) expect(x).toMatchObject({ tense: true, on: false, swell: 0, burst: 0 })
})

test('D holds and releases by hand, everything comes home once, and only then a new tension may start', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  const held = play(5)
  expect(held.every(t => t.on && t.hand.active)).toBe(true)
  frame({}, 'release')
  const after = play(9, { build: 1 }), home = after.findIndex(t => t.back >= 1)
  expect(after.some(t => t.burst || t.on)).toBe(false)
  expect(after[0].back).toBe(0)
  expect(home / 60).toBeCloseTo(3.5, 0)
  after.forEach((t, i) => {
    if (i) expect(t.back).toBeGreaterThanOrEqual(after[i - 1].back)
    if (i < home) expect(t.tense).toBe(false)
  })
  expect(after.at(-1)).toMatchObject({ whole: expect.closeTo(1, 1), tense: true })
  for (const t of [...held, ...after]) expect(SHOTS[t.setup]).toBeDefined()
})

test('the lens of ПЕПЕЛ still has the line that stage.ts replaces', () => expect(lens).toContain('c.z*.5'))
