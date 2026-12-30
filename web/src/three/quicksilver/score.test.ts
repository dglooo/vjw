import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { drops, DROPS, STRIDE } from './drops'
import { score, type Take } from './score'
import { cast, shoot, type Setup } from './shots'
import { NODES, ROPES, splash } from './splash'

const BPM = 120, HZ = 60

function film() {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: { build?: number; silent?: boolean } = {}, action?: ManualDrop['action']): Take => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = hit.silent ? 0 : +(beat % 2 < .2), snare = hit.silent ? 0 : +((beat + 1) % 2 < .2), silent = !!hit.silent
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats: 0, bass: silent ? 0 : .7, build: hit.build ?? 0, pace: 1, force: 1 }, hand)
    owned = hand.active
    return take
  }
}

test('a kick throws a mass out, the snare stops it in the air, then the solid takes it back and the edge rings', () => {
  const frame = film(), out: number[] = [], stopped: number[] = []
  let rang = 0
  for (let i = 0; i < 8 * HZ; i++) {
    const t = frame()
    if (t.still && out.length) stopped.push(Math.abs(t.out - out[out.length - 1]))
    out.push(t.out)
    rang = Math.max(rang, t.wave[0])
  }
  expect(Math.max(...out)).toBeGreaterThan(.75)
  expect(Math.max(...out)).toBeLessThan(1.5)
  expect(out.filter((x, i) => i && x < .06 && out[i - 1] >= .06).length).toBeGreaterThan(3)
  expect(stopped.length).toBeGreaterThan(HZ / 2)
  expect(Math.max(...stopped)).toBe(0)
  expect(rang).toBeGreaterThan(.02)
})

test('without a drum it still leans out on its own', () => {
  const frame = film()
  let most = 0
  for (let i = 0; i < 6 * HZ; i++) most = Math.max(most, frame({ silent: true }).out)
  expect(most).toBeGreaterThan(.2)
})

test('the build makes it smaller, sharper and perfectly still, takes the drops in one by one, and never bursts', () => {
  const frame = film()
  let t = frame(), size = 9, drawn = 0
  for (let i = 0; i < 3 * HZ; i++) t = frame()
  const { bevel } = t
  for (let i = 0; i < 9 * HZ; i++) {
    t = frame({ build: .2 + .8 * i / (9 * HZ) })
    expect(t.burst).toBe(false)
    if (!t.tense) continue
    expect(t.size).toBeLessThanOrEqual(size + 1e-9)
    expect(t.swarm.drawn).toBeGreaterThanOrEqual(drawn)
    ;[size, drawn] = [t.size, t.swarm.drawn]
  }
  expect([t.setup, t.swarm.drawn]).toEqual(['shrink', 1])
  expect(t.out).toBeLessThan(1e-6)
  expect(t.size).toBeLessThan(.6)
  expect(t.bevel).toBeLessThan(.5 * bevel)
  expect(t.slit).toBeLessThan(.2)
  expect(t.calm).toBeLessThan(.01)
})

test('D bursts on the next frame, and every phrase of the hold is another solid', () => {
  const frame = film(), seen: Setup[] = []
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  let t = frame()
  expect([t.on, t.burst, t.setup]).toEqual([true, true, 'strike'])
  expect(t.out).toBeGreaterThan(.7)
  expect(t.reach(.1)).toBeGreaterThan(.6) // the ends of the ropes are in the air too
  for (let i = 0; i < 20 * HZ; i++) {
    t = frame()
    expect(t.on).toBe(true)
    if (seen[seen.length - 1] !== t.setup) seen.push(t.setup)
  }
  expect(seen.slice(0, 5)).toEqual(['strike', 'wall', 'top', 'gate', 'stairs'])
  expect(new Set(seen.slice(0, 5).map(s => `${cast(s).kind} ${cast(s).half}`)).size).toBe(5)
})

test('on release the metal rains down, the water closes and the cube rises again. A build waits for that', () => {
  const frame = film()
  for (let i = 0; i < 2 * HZ; i++) frame()
  frame({}, 'start')
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'release')
  let t = frame(), sunk = 0, fell = 0, rains = 0
  for (let i = 0; i < 2 * HZ && t.on; i++) t = frame()
  expect(t.raining).toBe(true)
  for (; t.raining && rains < 9 * HZ; rains++) {
    t = frame({ build: .6 })
    expect(t.raining && t.tense).toBe(false)
    sunk = Math.min(sunk, t.rise)
    fell = Math.max(fell, t.fall)
  }
  expect(sunk).toBeLessThan(-1.7) // deeper than it is tall
  expect(fell).toBeGreaterThan(4)
  expect(Math.abs(t.rise)).toBeLessThan(.02)
  for (let i = 0; i < 2 * HZ; i++) t = frame({ build: .6 + .2 * i / HZ })
  expect(t.tense).toBe(true)
})

test('at rest all the metal lies inside the solid, thrown out it hangs on it, and every number is finite', () => {
  const s = splash(), swarm = drops()
  for (const setup of ['low', 'wall', 'top', 'gate', 'stairs'] as const) for (const seed of [1, 7]) {
    const { seat, shape } = cast(setup), form = shape(seed), height = (i: number) => [0, 1, 2].reduce((a, q) => a + (s.knots[4 * i + q] - seat.at[q]) * seat.out[q], 0)
    for (const out of [0, .4, 1, 1.3]) {
      s.lay(form, seat, () => out, 3, 0)
      expect(s.knots.every(Number.isFinite) && s.balls.every(Number.isFinite)).toBe(true)
      for (let j = form.still; j < form.ropes.length; j++) for (let i = 0; i < NODES; i++) {
        const k = j * (NODES + 2) + 1 + i
        if (!out) expect(height(k) + s.knots[4 * k + 3]).toBeLessThan(0)
        if (out && !i && j !== form.tips) expect(height(k)).toBeLessThan(.6)
      }
    }
    expect(form.ropes.length).toBeLessThanOrEqual(ROPES)
    for (const side of [1, -1]) expect(Object.values(shoot(setup, .5, .7, side)).flat().every(Number.isFinite)).toBe(true)
  }
  swarm.lay(cast('low').seat, [0, .85, 0], 3, { glass: true, drawn: 1, push: 0, fall: 0, tick: 0, hat: 0, flown: 0 }, 1)
  expect(swarm.data.every(Number.isFinite)).toBe(true)
  for (let i = 0; i < DROPS; i++) expect(swarm.data[i * STRIDE + 3]).toBeLessThan(1e-3) // all taken in
})
