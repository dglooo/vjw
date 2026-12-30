import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { BUNDLES, CORDS, HOOKS, hook, quat, ROWS, strings } from './rig'
import { score, type Take } from './score'
import { place, shoot } from './shots'

const BPM = 120, HZ = 60

function film() {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  return (build = 0, action?: ManualDrop['action']): Take => {
    const now = ++i / HZ, beat = now * BPM / 60, kick = +(beat % 2 < .2), snare = +((beat + 1) % 2 < .2), hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / HZ, kick, bass: .7, energy: .7, silent: false, manualDrop: hand }, { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick, bass: .7, sub: .7, subBody: .7, hats: 0 })
    const take = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { kick, snare, hats: +(beat % 1 > .5), bass: .7, build, pace: 1, force: 1 }, hand)
    owned = hand.active
    // The arrays are used again in the next frame.
    return { ...take, tear: take.tear.slice(), hit: take.hit.slice(), warm: take.warm.slice(), rings: take.rings.slice() }
  }
}
const torn = (t: Take) => t.spot.bundles.map((_, k) => t.tear[4 * k + 1])
const struck = (t: Take) => t.spot.bundles.flatMap((_, k) => t.hit[4 * k] ? [k] : [])
const apart = (t: Take) => { const { a, b } = t.spot.bundles[t.spot.pull[0]]; return Math.hypot(...[0, 1, 2].map(j => t.rings[4 * a + j] - t.rings[4 * b + j])) }

test('a kick strikes one bundle, in the next phrase another one. The snare stops the matter in the air', () => {
  const frame = film(), which = new Map<number, Set<number>>()
  let stopped = 0, wave: number[] = []
  for (let i = 0; i < 16 * HZ; i++) {
    const t = frame(), k = struck(t)
    expect(k.length).toBeLessThan(2)
    if (k.length) which.set(t.seed, (which.get(t.seed) ?? new Set()).add(k[0]))
    const [, age, at] = t.wave, was = wave
    wave = [age, at]
    if (k.length) expect(age).toBe(0) // the wave on the rope starts with the blow
    if (!t.still) continue
    expect([t.step, wave]).toEqual([0, k.length ? [0, was[1]] : was])
    stopped++
  }
  expect([...which.values()].every(s => s.size === 1)).toBe(true)
  expect(new Set([...which.values()].flatMap(s => [...s])).size).toBeGreaterThan(1)
  expect(stopped).toBeGreaterThan(HZ)
})

test('in a build the rings go apart, more and more threads glow, the first ones tear, then all of it holds still', () => {
  const frame = film(), all: Take[] = []
  for (let i = 0; i < 2 * HZ; i++) frame()
  for (let i = 0; i < 16 * HZ; i++) {
    const t = frame(.2 + .8 * i / (16 * HZ))
    expect(t.burst).toBe(false)
    if (t.tense) all.push(t)
  }
  const main = 4 * all[0].spot.pull[0], end = all[all.length - 1], late = all[all.length - 2 * HZ]
  expect(apart(end)).toBeGreaterThan(apart(all[0]) + 1)
  all.forEach((t, i) => i && expect(t.warm[main]).toBeGreaterThanOrEqual(all[i - 1].warm[main]))
  expect([end.setup, end.warm[main]]).toEqual(['press', expect.closeTo(1, 1)])
  expect(Math.max(...torn(end))).toBeGreaterThan(.1)
  expect(Math.max(...torn(end))).toBeLessThan(.4)
  expect([torn(late), apart(late)]).toEqual([torn(end), expect.closeTo(apart(end), 1)])
})

test('a build that breaks off for a bar and a half stays under load, and the kicks shake it. Without a drop it lets go', () => {
  const frame = film(), load = (t: Take) => t.warm[4 * t.spot.pull[0]]
  for (let i = 0; i < 2 * HZ; i++) frame()
  let t = frame(.2), blows = 0
  for (let i = 0; i < 6 * HZ; i++) t = frame(.2 + .1 * i / HZ)
  expect(t.setup).toBe('press')
  let was = load(t)
  for (let i = 0; i < 12 * HZ && t.setup === 'press'; i++) {
    t = frame()
    if (t.setup !== 'press') break
    expect(load(t)).toBeGreaterThanOrEqual(was)
    was = load(t)
    blows += struck(t).length
  }
  expect([t.setup === 'press', blows > 2]).toEqual([false, true])
})

test('D: the wrung bundle is torn in the first frame, every weight of the first phrase tears another one, then every kick tears more', () => {
  const frame = film(), seen: string[] = [], whole = (t: Take) => torn(t).filter(x => x < .9).length
  for (let i = 0; i < 3 * HZ; i++) frame()
  let t = frame(0, 'start')
  if (!t.on) t = frame()
  expect([t.on, t.burst, t.setup, t.fresh, t.pre > 0]).toEqual([true, true, 'burst', true, true])
  expect(torn(t).map((x, k) => [t.tear[4 * k], x >= .9])).toEqual(t.spot.bundles.map((_, k) => [0, k === t.spot.pull[0]]))
  let was = t, last = t
  for (let i = 0; i < 22 * HZ; i++) {
    t = frame()
    if (seen[seen.length - 1] !== t.setup) seen.push(t.setup)
    if (t.seed === was.seed) {
      torn(t).forEach((x, k) => expect(x).toBeGreaterThanOrEqual(torn(was)[k]))
      if (t.snapped > was.snapped && t.setup === 'burst') expect(whole(t)).toBe(Math.max(0, whole(was) - 1))
      else if (t.snapped > was.snapped) expect(Math.max(...torn(t).map((x, k) => x - torn(was)[k]))).toBeGreaterThan(0)
    }
    if (t.setup === 'burst') last = t
    else expect(Math.max(...torn(t))).toBeLessThan(.85)
    was = t
  }
  expect([whole(last), last.tear[4 * last.spot.bundles.length + 1]]).toEqual([0, 1]) // nothing hangs there any more, and the cord has gone
  expect(seen).toEqual(['burst', 'hero', 'axis', 'cord', 'nave', 'net'])
})

test('a drop breaks the room of the build where it stands: the same threads, the rings thrown apart', () => {
  const frame = film()
  for (let i = 0; i < 2 * HZ; i++) frame()
  let was = frame(.2), t: Take
  for (let i = 0; i < 10 * HZ; i++) was = frame(.2 + .08 * i / HZ)
  t = frame(1, 'start')
  if (!t.on) t = frame()
  expect([was.setup, t.setup, t.seed, t.fresh]).toEqual(['press', 'burst', was.seed, false])
  expect(apart(t)).toBeCloseTo(apart(was), 0)
  expect(shoot('burst', 0, t.orbit, t.limit).at).toEqual(shoot('press', t.limit, t.orbit).at)
  let far = 0
  for (let i = 0; i < HZ; i++) far = Math.max(far, apart(frame()))
  expect(far).toBeGreaterThan(apart(was) + .3)
})

test('on release nothing is cut: the loose threads are tied again and pulled tight. A build waits for that', () => {
  const frame = film(), let_go = () => {
    frame(0, 'start')
    for (let i = 0; i < 2 * HZ; i++) frame()
    let t = frame(0, 'release')
    for (let i = 0; i < 2 * HZ && t.on; i++) t = frame()
    return t
  }
  for (let i = 0; i < 2 * HZ; i++) frame()
  let t = let_go(), was = t
  expect([t.healing, t.setup, t.fresh]).toEqual([true, 'burst', false])
  expect(t.u).toBeGreaterThan(.2)
  while (t.healing) {
    was = t
    t = frame()
    expect(Math.abs(t.u - was.u)).toBeLessThan(.02) // the lens never jumps
    if (t.healing) t.spot.bundles.forEach((_, k) => [1, 2].forEach(j => expect(t.tear[4 * k + j]).toBeLessThanOrEqual(was.tear[4 * k + j])))
  }
  expect(Math.max(...torn(was), ...was.spot.bundles.map((_, k) => was.tear[4 * k + 2]))).toBeLessThanOrEqual(0)
  for (let i = 0; i < 3 * HZ; i++) frame()
  t = let_go()
  for (; t.healing; t = frame(.6)) expect(t.tense).toBe(false)
  for (let i = 0; i < 2 * HZ; i++) t = frame(.6 + .2 * i / HZ)
  expect([t.tense, t.setup]).toEqual([true, 'press'])
})

test('every place fits the arrays of the shaders and every thread hangs under load', () => {
  for (const setup of ['wait', 'waist', 'comb', 'cage', 'press', 'heal', 'burst', 'hero', 'axis', 'cord', 'nave', 'net'] as const) {
    const { rings, bundles, cords } = place(setup), { rows, threads, count } = strings(rings, bundles, cords), s = shoot(setup, .4, .5)
    expect([count <= ROWS, count - threads, bundles.length + cords.length <= BUNDLES, cords.length <= CORDS, rings.length + 2 * cords.length <= HOOKS]).toEqual([true, cords.length, true, true, true])
    expect(threads).toBe(bundles.reduce((n, b) => n + b.n, 0))
    expect([...rows, ...s.eye, ...s.at, s.fov].every(Number.isFinite)).toBe(true)
    for (let i = 0; i < threads; i++) {
      const [a, t, b, to, rest, cut] = rows.subarray(12 * i), end = (k: number, angle: number) => { const r = rings[Math.floor(k)]; return hook(r.at, r.r, quat(r.yaw, r.pitch, r.spin), angle, (k % 1 - .5) * 4) }, p = end(a, t), q = end(b, to)
      expect(rest).toBeLessThan(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))
      expect(Math.abs(cut - .5)).toBeLessThan(.44)
    }
  }
})
