import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { net, SPAN } from './cracks'
import { plate } from './plate'
import { heave, score, type Take } from './score'
import { place, shoot, type Setup } from './shots'
import { FORMS, LANDS, pose, rise, topple } from './slabs'

const BPM = 120, HZ = 60

function film() {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (hit: { build?: number; silent?: boolean } = {}, action?: ManualDrop['action']): Take => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = hit.silent ? 0 : +(beat % 2 < .2), snare = hit.silent ? 0 : +((beat + 1) % 2 < .2), silent = !!hit.silent
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: silent ? 0 : .7, energy: silent ? 0 : .7, silent, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats: silent ? 0 : +(beat % 1 > .5), bass: silent ? 0 : .7, build: hit.build ?? 0, pace: 1, force: 1 }, hand)
    owned = hand.active
    return take
  }
}
/** How far a slab leans out of the upright, 0 … 1. */
const upright = (s: Take['slabs'][number]) => 1 - 2 * (s.pose[4] ** 2 + s.pose[6] ** 2)

test('a kick strikes from below: the ice jumps there, a crack runs from it and stays. The snare stops everything', () => {
  const frame = film()
  let t = frame(), struck = 0, stopped = 0, jump = 0
  for (let i = 0; i < 3.5 * HZ; i++) {
    const { sim, cracks } = t, before = cracks.data.slice(0, cracks.count * SPAN), { setup } = t
    t = frame()
    if (t.still) {
      expect(t.sim).toBe(sim)
      stopped++
    }
    if (t.setup !== setup) continue
    expect(t.cracks.data.slice(0, before.length)).toEqual(before)
    if (t.struck > struck) {
      const k = [0, 4, 8, 12].find(j => t.blows[j + 3] > 0 && t.blows[j + 2] < .02)!
      expect(t.cracks.count).toBeGreaterThan(before.length / SPAN)
      expect([...t.cracks.data.slice(before.length, before.length + 2)]).toEqual([t.blows[k], t.blows[k + 1]])
    }
    struck = t.struck
    for (let j = 0; j < 16; j += 4) jump = Math.max(jump, t.ride(t.blows[j], t.blows[j + 1]))
  }
  expect(struck).toBeGreaterThan(2)
  expect(stopped).toBeGreaterThan(HZ / 4)
  expect(jump).toBeGreaterThan(.05)
})

test('without a drum it still strikes, softly', () => {
  const frame = film()
  let t = frame({ silent: true })
  for (let i = 0; i < 6 * HZ; i++) t = frame({ silent: true })
  expect(t.struck).toBeGreaterThan(3)
})

test('in a build the blows come for the lens, then nothing moves. It never bursts', () => {
  const frame = film(), z: number[] = []
  let t = frame(), struck = 0
  for (let i = 0; i < 2 * HZ; i++) t = frame()
  for (let i = 0; i < 9 * HZ; i++) {
    t = frame({ build: .2 + .8 * i / (9 * HZ) })
    expect(t.burst).toBe(false)
    if (!t.tense) continue
    if (t.struck > struck && struck) z.push(t.blows[4 * [0, 1, 2, 3].reduce((a, b) => t.blows[4 * a + 2] <= t.blows[4 * b + 2] ? a : b) + 1])
    struck = t.struck
  }
  expect(z.length).toBeGreaterThan(8)
  z.forEach((x, i) => i && expect(x).toBeGreaterThanOrEqual(z[i - 1]))
  expect(z[z.length - 1]).toBeGreaterThan(-1.6)
  expect([t.setup, t.quiet, t.struck]).toEqual(['press', true, struck])
  expect(t.fire[1]).toBeCloseTo(-1.7)
})

test('D: the slabs are half up in the first frame and stand by a third of a second. Every phrase is another place, there slabs fall', () => {
  const frame = film(), seen: Setup[] = []
  for (let i = 0; i < 3 * HZ; i++) frame()
  frame({}, 'start')
  let t = frame()
  expect([t.on, t.burst, t.setup]).toEqual([true, true, 'hero'])
  expect(upright(t.slabs[0])).toBeGreaterThan(.7)
  for (let i = 0; i < .4 * HZ; i++) t = frame()
  expect(upright(t.slabs[0])).toBeGreaterThan(.98)
  let fell = 0
  for (let i = 0; i < 20 * HZ; i++) {
    t = frame()
    expect(t.on).toBe(true)
    if (seen[seen.length - 1] !== t.setup) seen.push(t.setup)
    fell = Math.max(fell, t.fell)
  }
  expect(seen.slice(0, 5)).toEqual(['hero', 'gap', 'under', 'field', 'rim'])
  expect(fell).toBeGreaterThan(0)
})

test('on release the slabs sink, frost runs over the water and the sheet is whole. A build waits for that', () => {
  const frame = film(), let_go = () => {
    frame({}, 'start')
    for (let i = 0; i < 3 * HZ; i++) frame()
    frame({}, 'release')
    let t = frame()
    for (let i = 0; i < 2 * HZ && t.on; i++) t = frame()
    return t
  }
  for (let i = 0; i < 2 * HZ; i++) frame()
  let t = let_go(), front = 0, n = 0
  expect([t.healing, t.setup]).toEqual([true, 'heal'])
  const top = t.slabs[0].pose[1]
  for (; t.healing && n < 9 * HZ; n++) { // nothing but the music as it was
    if (t.slabs.length) expect(t.slabs[0].pose[1]).toBeLessThan(top + .2)
    t = frame()
    expect(t.frost[2]).toBeGreaterThanOrEqual(front)
    front = t.frost[2]
  }
  expect([t.slabs.length, t.cracks.count < 100]).toEqual([0, true])
  expect(front).toBeGreaterThan(12) // past the lens
  for (let i = 0; i < 3 * HZ; i++) frame()
  t = let_go()
  for (; t.healing; t = frame({ build: .6 })) expect(t.tense).toBe(false)
  for (let i = 0; i < 2 * HZ; i++) t = frame({ build: .6 + .2 * i / HZ })
  expect([t.tense, t.setup]).toEqual([true, 'press'])
})

test('a slab gets up slowly, goes too far and settles. It falls late and then all at once', () => {
  expect([rise(0), rise(9)]).toEqual([0, expect.closeTo(1)])
  expect(rise(.2)).toBeLessThan(.12)
  expect(Math.max(...Array.from({ length: 200 }, (_, i) => rise(i / 100)))).toBeGreaterThan(1.04)
  expect(topple(LANDS / 2)).toBeLessThan(.25)
  expect(topple(LANDS)).toBeCloseTo(1.5)
  const [, , , , x, y, z, w] = pose({ form: 0, x: 0, z: 0, yaw: .7, lean: .2, roll: .3 }, .6, .2, 0, .01)
  expect(Math.hypot(x, y, z, w)).toBeCloseTo(1)
})

test('every plate is closed (but for a hairline) and every number is finite, in every place', () => {
  for (const { line, thick } of FORMS) {
    const { position, index } = plate(line, thick, 3, .3), edges = new Map<string, number>()
    expect(position.every(Number.isFinite)).toBe(true)
    for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [index[i + k], index[i + (k + 1) % 3]], key = a < b ? `${a} ${b}` : `${b} ${a}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
    expect([...edges.values()].filter(n => n !== 2).length).toBeLessThan(5) // the triangulation leaves out a point on a straight line
  }
  for (const setup of ['low', 'deep', 'seam', 'shore', 'press', 'heal', 'hero', 'gap', 'under', 'field', 'rim'] as const) {
    const s = shoot(setup, .4, .5)
    expect([...s.eye, ...s.at, s.fov, ...place(setup).fire.flat()].every(Number.isFinite)).toBe(true)
  }
  const n = net(5)
  for (let i = 0; i < 9; i++) n.run([0, 0], [1, -3], i)
  expect(n.count).toBe(5)
  expect(heave(new Float32Array(16), [0, 0], 1, 2)).toBe(0)
})
