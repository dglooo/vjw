import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { count, GOLDEN, score } from './score'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .4 }
function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    return { ...t, now, active: hand.active }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}
const speed = (a: { fly: number; now: number }, b: { fly: number; now: number }) => (b.fly - a.fly) / (b.now - a.now)

test('at rest the vortex unwinds without end, a kick sends a ridge from the throat to the lens, a snare lifts the next family', () => {
  const takes = film().play(6)
  takes.slice(1).forEach((t, i) => expect(t.fly).toBeGreaterThan(takes[i].fly))
  expect(takes.at(-1)!.angle).toBeLessThan(takes[0].angle)
  const from = takes.findIndex((t, i) => i > 60 && t.ridge[0] < takes[i - 1].ridge[0])
  expect(takes[from].ridge[0]).toBeLessThan(-3.5)
  expect(takes.slice(from, from + 45).some(t => t.ridge[0] > 0 && t.ridge[1] > .5)).toBe(true)
  expect(new Set(takes.filter(t => t.snap[1] > .5).map(t => t.snap[0])).size).toBeGreaterThan(2)
})

test('a build lays the scales down, closes the throat and slows the flight; D tears them open within a third of a second', () => {
  const { frame, play } = film(), rest = play(4), tight = play(3, { build: 1, kick: 0, snare: 0 }), a = rest.at(-1)!, b = tight.at(-1)!
  expect(b.flat).toBeGreaterThan(.9)
  expect(b.horn[0]).toBeLessThan(.6 * a.horn[0])
  expect(speed(tight.at(-30)!, b)).toBeLessThan(.6 * speed(rest.at(-30)!, a))
  const drop = [frame({}, 'start'), ...play(.35)], c = drop.at(-1)!
  expect(drop.findIndex(t => t.since === 0)).toBeLessThan(3) // at once
  expect(c.open[0]).toBeGreaterThan(1.6) // the front has passed the lens
  expect(c.flat).toBeLessThan(.01)
  expect(speed(drop[2], drop[8])).toBeGreaterThan(15 * speed(rest.at(-30)!, a))
})

test('D holds through phrases in different places, turns the throat inside out, and a second D brings the vortex home', () => {
  const { frame, play } = film()
  play(3)
  const hold = [frame({}, 'start'), ...play(24)], places = new Set(hold.map(t => t.setup))
  expect(hold.slice(2).every(t => t.active && t.on)).toBe(true)
  expect(places.size).toBeGreaterThan(3)
  expect(Math.max(...hold.map(t => t.horn[3]))).toBeGreaterThan(.95)
  expect(new Set(hold.map(t => Math.round(t.twist * 2000))).size).toBeGreaterThan(8) // the arms are wound again and again
  const home = [frame({}, 'release'), ...play(3)]
  expect(home.at(-1)!.on).toBe(false)
  expect(home.at(-1)!.horn[3]).toBeLessThan(.01)
  expect(home.at(-1)!.open[1]).toBeLessThan(.02)
})

test('no step of the flight moves a fold of the wall or renumbers a scale', () => {
  // The same point of the wall just before and just after a whole step, as wall.vert reads it.
  const read = (fly: number, turn: number, m: number) => {
    const n = count(fly), x = turn - n.turn, y = m - n.part
    return [-21 * x + (21 * GOLDEN - 8) * y + n.fold[0], 13 * x + (5 - 13 * GOLDEN) * y + n.fold[1]]
  }
  for (const step of [4001, 10920, 98765]) read(step - 1e-7, .3, 2100).forEach((was, i) => {
    const gap = Math.abs(read(step, .3, 2100)[i] - was) % 273
    expect(Math.min(gap, 273 - gap)).toBeLessThan(1e-4)
  })
  // One scale: its place on the spiral and its angle go on where they were.
  const a = count(4000.9999999), b = count(4001)
  expect(((2000 * GOLDEN + a.turn) % 1)).toBeCloseTo((2001 * GOLDEN + b.turn) % 1, 6)
  expect((2000 - a.shift + 10920) % 10920).toBe((2001 - b.shift + 10920) % 10920)
})
