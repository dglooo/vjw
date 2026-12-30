import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { POSES } from './poses'
import { score } from './score'
import { along, ANKLE, BONES, ELBOW, KNEE, LEFT, LEG, place, pose, SHOULDER, toArm, type P3 } from './skeleton'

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

test.each([30, 60])('the future waits in the pose where the body lands, the past comes last, at %i Hz', hz => {
  const frame = film(hz), takes = Array.from({ length: 8 * hz }, () => frame())
  for (const t of takes) {
    expect(t.lead).toBeGreaterThanOrEqual(t.body)
    expect(t.tail).toBeLessThan(t.body)
  }
  // 120 bpm: a landing every second. The body is there within a quarter of it, then it hangs.
  for (let s = 2; s < 7; s++) {
    const before = takes[s * hz - 2], after = takes[Math.round((s + .3) * hz)], late = takes[Math.round((s + .9) * hz)]
    if (after.count <= before.count) continue // a cut
    expect(before.lead - before.body).toBeGreaterThan(.9)
    expect(Math.abs(after.body - before.lead)).toBeLessThan(.06)
    expect(late.body - after.body).toBeLessThan(.05)
  }
})

test('a snare holds the body, the two times part and the lens travels on', () => {
  const frame = film()
  for (let i = 0; i < 90; i++) frame()
  const at = frame({ snare: 1 })
  let end = at
  for (let i = 0; i < 20; i++) expect((end = frame()).body).toBe(at.body)
  expect(end.apart).toBeGreaterThan(.8)
  expect(Math.abs(end.orbit - at.orbit)).toBeGreaterThan(.1)
  for (let i = 0; i < 40; i++) end = frame()
  expect(end.apart).toBeLessThan(.1)
})

test('both times follow the bass back to the body, a breath takes them in and keeps them until D swaps them', () => {
  const frame = film()
  const reach = (n: number, hit = {}) => Array.from({ length: n }, () => frame(hit)).slice(-60).reduce((a, t) => Math.max(a, t.lead - t.tail), 0)
  const full = reach(240)
  let t = frame({ bass: .3 })
  for (let i = 0; i < 300; i++) t = frame({ build: .3, bass: .02 })
  expect(reach(60, { build: .3, bass: .02 })).toBeLessThan(.6 * full)
  for (let i = 0; i < 90; i++) t = frame({ build: 1, bass: .02 })
  // The bass may return before the drop is admitted. The line stays.
  for (let i = 0; i < 40; i++) t = frame({ build: 0, bass: .7 })
  expect(t).toMatchObject({ setup: 'line', on: false })
  expect(t.lead - t.tail).toBeLessThan(.05)
  frame({}, 'start')
  const born = [frame(), ...Array.from({ length: 50 }, () => frame())]
  expect(born[0]).toMatchObject({ burst: true, cut: true, on: true, setup: 'swap', hand: { active: true } })
  expect(born[0].reach).toBeGreaterThan(3)
  expect(Math.max(...born.map(b => b.inside))).toBeGreaterThan(.9)
  expect(born.at(-1)!.inside).toBe(0)
  expect(born.at(-1)!.swing).toBeCloseTo(Math.PI, 2)
})

test('D holds through silence, changes the lens by phrases, sometimes shows one time alone, and the second D lets go', () => {
  const frame = film(), lens = new Set<string>(), alone = new Set<string | undefined>()
  for (let i = 0; i < 30; i++) frame()
  frame({}, 'start')
  for (let i = 0; i < 60 * 32; i++) {
    const t = frame({}, undefined, i > 200)
    expect(t.hand.active).toBe(true)
    lens.add(t.setup)
    alone.add(t.only)
  }
  expect(lens.size).toBeGreaterThan(5)
  expect(alone).toEqual(new Set([undefined, 'past', 'future']))
  frame({}, 'release')
  let t = frame()
  expect(t).toMatchObject({ on: false, hand: { active: false, busy: true } })
  for (let i = 0; i < 60 * 8; i++) t = frame()
  expect(t.open).toBe(0)
  frame({}, 'start')
  expect(frame()).toMatchObject({ burst: true, setup: 'swap' })
})

test('limbs keep their length in every moment of every gesture, and one boot stands in the water', () => {
  const keys = Object.values(POSES), m = new Float32Array(12 * BONES), left = ([x, y, z]: P3): P3 => [-x, y, z]
  const wrist = toArm([0, -.37, .02]), at = (p: P3, bone: number) => place(m, 12 * bone, p), far = (a: P3, b: P3) => Math.hypot(...a.map((x, i) => x - b[i]))
  for (let s = 0; s < keys.length; s += .125) {
    pose(along(keys, s), m)
    expect(m.every(Number.isFinite)).toBe(true)
    for (const [f, arm, leg] of [[(p: P3) => p, 5, LEG], [left, 5 + LEFT, LEG + 3]] as const) {
      // The far end of a bone, seen from the next one, is the same point.
      expect(far(at(f(ELBOW), arm), at(f(ELBOW), arm + 1))).toBeLessThan(1e-3)
      expect(far(at(f(SHOULDER), arm), at(f(ELBOW), arm))).toBeCloseTo(far(SHOULDER, ELBOW), 3)
      expect(far(at(f(ELBOW), arm + 1), at(f(wrist), arm + 1))).toBeCloseTo(far(ELBOW, wrist), 3)
      expect(far(at(f(KNEE), leg), at(f(ANKLE), leg + 1))).toBeCloseTo(far(KNEE, ANKLE), 3)
    }
    expect(Math.min(at(ANKLE, LEG + 2)[1], at(left(ANKLE), LEG + 5)[1])).toBeCloseTo(.05, 3)
  }
  keys.forEach((key, i) => expect(along(keys, i)).toEqual([...key]))
})
