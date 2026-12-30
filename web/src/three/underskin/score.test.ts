import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { PART, pose, SLOTS, type Kind } from './body'
import { TIED } from './knots'
import { score, type Take } from './score'
import { grove, shoot, type Setup } from './shots'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action'], silent = false) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, kick: +(beat % 2 < .2), ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: .7, sub: .7, subBody: .7, hats: v.hats })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1 }, hand)
    owned = hand.active
    return { ...take, hand, now, pace: take.advance * hz }
  }
}
const bodies = (t: Take) => t.parts.filter(p => p.part).length
const who = (t: Take) => t.parts.slice(1, 3).filter(p => p.part && !p.out).map(p => p.id + p.part!.kind)

test.each([30, 60])('a kick throws the body into the sheet, then time hangs, at %i Hz', hz => {
  const frame = film(hz)
  const pace = Array.from({ length: 6 * hz }, () => frame().pace)
  for (let s = 2; s < 6; s++) {
    const bar = pace.slice(s * hz, (s + 1) * hz)
    expect(Math.max(...bar.slice(0, .2 * hz))).toBeGreaterThan(2)
    expect(Math.max(...bar.slice(.4 * hz))).toBeLessThan(.4)
  }
})

test('the broken clock does not depend on the display rate', () => {
  const run = (hz: number) => {
    const frame = film(hz)
    let last = frame()
    while (last.now < 6 - .5 / hz) last = frame({ snare: +(last.now * 2 % 2 >= 1 && last.now * 2 % 2 < 1.2) })
    return last
  }
  const a = run(30), b = run(60)
  expect(a.weight).toBe(b.weight)
  expect(Math.abs(a.sim - b.sim)).toBeLessThan(.12 * b.sim)
})

test('every kick brings somebody else', () => {
  const frame = film(), seen: string[] = []
  for (let i = 0; i < 60 * 16; i++) {
    const [now] = who(frame())
    if (now && now !== seen.at(-1)) seen.push(now)
  }
  expect(seen.length).toBeGreaterThan(12)
  expect(new Set(seen.map(s => s.replace(/\d+/, ''))).size).toBeGreaterThan(3)
})

test('a snare holds the form at full stretch while the lens slides on, then it lets go', () => {
  const frame = film()
  for (let i = 0; i < 130; i++) frame()
  const at = frame({ snare: 1 }), held = who(at)
  let end = at
  for (let i = 0; i < 20; i++) expect((end = frame()).advance).toBe(0)
  expect(end.still).toBe(true)
  expect(held).toHaveLength(1)
  expect(who(end)).toEqual(held)
  expect(Math.abs(end.orbit - at.orbit)).toBeGreaterThan(.1)
  for (let i = 0; i < 12; i++) end = frame()
  expect(who(end)).toEqual([])
  expect(end.sim).toBeGreaterThan(at.sim)
})

test('when the bass falls away the hands gather, for two bars at most', () => {
  const frame = film()
  for (let i = 0; i < 900; i++) expect(frame({ bass: .4 * (.7 + .3 * Math.sin(i * BPM / 3600 * 1.57)) }).hush).toBeLessThan(.01)
  const dark = Array.from({ length: 60 * 9 }, () => frame({ bass: .06 }).setup === 'press')
  expect(dark.indexOf(true)).toBeLessThan(75)
  const beats = dark.filter(Boolean).length * BPM / 3600
  expect(beats).toBeGreaterThan(6)
  expect(beats).toBeLessThan(12)
  expect(dark.at(-1)).toBe(false)
})

test('the build crowds the sheet, D tears it off on the next frame and there is nobody behind it', () => {
  const frame = film()
  for (let i = 0; i < 60; i++) frame()
  let tight = frame({ build: 1 })
  const crowd = [bodies(tight)]
  for (let i = 0; i < 120; i++) crowd.push(bodies(tight = frame({ build: 1 })))
  expect(tight).toMatchObject({ setup: 'press', on: false })
  expect(tight.hush).toBeGreaterThan(.95)
  expect(crowd.at(-1)).toBe(SLOTS)
  frame({ build: 1 }, 'start')
  const born = frame({ build: 1 })
  expect(born).toMatchObject({ cut: true, burst: true, on: true, setup: 'open', hand: { active: true } })
  expect(bodies(born)).toBe(0)
  expect([...born.knots].every(k => k === 0)).toBe(true)
  expect(frame({ build: 1 }).burst).toBe(false)
})

test('a riser that swells in waves is one tension, and a drop that comes late still finds the crowd', () => {
  const frame = film()
  for (let i = 0; i < 240; i++) frame()
  let cuts = 0
  for (let i = 0; i < 240; i++) cuts += +frame({ kick: 0, bass: .1, build: (.2 + i / 800) * (1 + .4 * Math.sin(i / 5)) }).cut
  expect(cuts).toBe(1)
  // The music lands here, the drop itself is half a second behind it.
  for (let i = 0; i < 56; i++) {
    const t = frame({ kick: +(i === 26), bass: 1, build: .45 })
    expect(t).toMatchObject({ setup: 'press', cut: false })
    expect(bodies(t)).toBe(SLOTS)
  }
})

test('D holds through silence in new shots and gestures, the second D ties the sheet up again', () => {
  const frame = film()
  for (let i = 0; i < 30; i++) frame()
  frame({}, 'start')
  const seen = new Set<string>()
  for (let i = 0; i < 60 * 14; i++) {
    const f = frame({}, undefined, i > 200)
    expect(f.hand.active).toBe(true)
    seen.add(f.setup + f.gesture)
  }
  expect(seen.size).toBeGreaterThan(6)
  frame({}, 'release')
  let f = frame()
  expect(f).toMatchObject({ on: false, hand: { active: false, busy: true } })
  for (let i = 0; i < 60 * 8; i++) f = frame()
  expect(f.open).toBe(0)
  expect(f.hand.busy).toBeFalsy()
  TIED.forEach(([, , x, y], i) => expect([...f.knots.slice(4 * i, 4 * i + 4)]).toEqual([x, y, 0, 1].map(Math.fround)))
  frame({}, 'start')
  expect(frame().burst).toBe(true)
})

test('every pose fits its slot, and its foremost point stands where it was told to', () => {
  const a = new Float32Array(4 * PART * SLOTS), b = a.slice(), ball = new Float32Array(4 * SLOTS)
  for (const kind of ['palm', 'claw', 'elbow', 'knee', 'back'] satisfies Kind[]) for (const grip of [0, 1]) for (const side of [-1, 1]) {
    pose({ kind, x: 1, y: 6, size: 2.6, roll: .3, side }, 1.8, grip, .7, [0, 1, 0, 1, 0], 2, a, b, ball)
    expect([...a, ...b, ...ball].every(Number.isFinite)).toBe(true)
    const front = Math.max(...[a, b].flatMap(e => Array.from({ length: PART }, (_, i) => 4 * (2 * PART + i)).filter(k => e[k + 3]).map(k => e[k + 2] + e[k + 3])))
    expect(front).toBeCloseTo(1.8, 4)
  }
})

test('no trunk touches a lens', () => {
  const trees = grove(190), setups: Setup[] = ['frontal', 'graze', 'macro', 'below', 'long', 'press', 'open', 'sail', 'under', 'near', 'wrap']
  expect(trees.length).toBeGreaterThan(120)
  for (const setup of setups) for (const u of [0, 1]) for (const orbit of [-1.1, 0, 1.1]) for (const side of [-1, 1]) {
    const [x, , z] = shoot(setup, u, orbit, side, [1.2 * side, 6]).eye
    for (const [tx, tz, r] of trees) expect(Math.hypot(tx - x, tz - z) - r).toBeGreaterThan(.5)
  }
})
