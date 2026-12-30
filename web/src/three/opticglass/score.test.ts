import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { CUTS, holds, MOST, pieces, within, type P3 } from './bodies'
import { score, type Take } from './score'
import { place, shoot, type Setup } from './shots'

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
    return { ...take, ball: take.ball.slice(), turn: take.turn.slice(), open: take.open.slice(), away: take.away.slice(), rush: take.rush.slice() }
  }
}
const smeared = (t: Take) => Math.max(...t.rush)
const broken = (t: Take) => t.place.bodies.flatMap((_, k) => t.open[k] > .01 ? [k] : [])
/** How far the bodies stand from the axis of the lens, one after another. */
const aside = (t: Take) => t.place.bodies.map((_, k) => { const i = t.row.findIndex(q => q.body === k); return Math.hypot(t.ball[4 * i], t.ball[4 * i + 1] - 1.35) })

test('a kick turns the body whose phrase it is. After the snare the glass stands still, and the wall takes one step', () => {
  const frame = film(), moved = new Map<number, Set<number>>()
  let was = frame(), steps = 0, stopped = 0
  for (let i = 0; i < 12 * HZ; i++) {
    const t = frame()
    if (t.seed === was.seed) {
      const turned = t.row.flatMap((q, k) => t.place.bodies[q.body].loose || t.place.bodies[q.body].unseen || [0, 1, 2, 3].every(j => t.turn[4 * k + j] === was.turn[4 * k + j]) ? [] : [q.body])
      expect(turned.length).toBeLessThan(2)
      for (const k of turned) moved.set(t.seed, (moved.get(t.seed) ?? new Set()).add(k))
      if (t.still && was.still) {
        expect(turned).toEqual([])
        stopped++
      }
    }
    expect([0, .5]).toContain(t.wallTo - was.wallTo)
    expect(Math.abs(t.wall - was.wall)).toBeLessThan(.09) // it glides
    steps += +(t.wallTo > was.wallTo)
    was = t
  }
  expect([...moved.values()].every(s => s.size === 1)).toBe(true)
  expect(new Set([...moved.values()].flatMap(s => [...s])).size).toBeGreaterThan(1)
  expect([steps, stopped > HZ]).toEqual([12, true]) // one snare a second here, no more steps than snares
})

test('in a build the bodies roll into one line, the stripes close into rings around a dark pupil, then all of it holds still', () => {
  const frame = film(), all: Take[] = []
  for (let i = 0; i < 2 * HZ; i++) frame()
  for (let i = 0; i < 16 * HZ; i++) {
    const t = frame(.2 + .8 * i / (16 * HZ))
    expect(t.burst).toBe(false)
    if (t.tense) all.push(t)
  }
  const end = all[all.length - 1], late = all[all.length - HZ]
  expect(Math.min(...aside(all[0]))).toBeGreaterThan(1.5)
  expect(Math.max(...aside(end))).toBeLessThan(.02)
  all.forEach((t, i) => i && expect(t.ringed).toBeGreaterThanOrEqual(all[i - 1].ringed))
  expect([end.setup, end.ringed, end.wallTo % 1, broken(end)]).toEqual(['press', 1, .5, []])
  expect([Math.max(...all.map(smeared)) > 1, smeared(end) < .1]).toEqual([true, true]) // blurred on the way, sharp at the end
  expect([...late.ball, late.wall].map(x => +x.toFixed(2))).toEqual([...end.ball, end.wall].map(x => +x.toFixed(2)))
})

test('a build that breaks off for a bar and a half keeps its line. Without a drop it lets go', () => {
  const frame = film()
  for (let i = 0; i < 2 * HZ; i++) frame()
  let t = frame(.2), was = 9, held = 0
  for (let i = 0; i < 6 * HZ; i++) t = frame(.2 + .1 * i / HZ)
  expect(t.setup).toBe('press')
  for (let i = 0; i < 12 * HZ; i++) {
    t = frame()
    if (t.setup !== 'press') break
    expect(aside(t)[0]).toBeLessThanOrEqual(was)
    was = aside(t)[0]
    held++
  }
  expect([t.setup === 'press', held > 2 * HZ]).toEqual([false, true])
})

test('D: the front of the line is in splinters in the first frame, every weight of the first phrase breaks another body, then every kick breaks more', () => {
  const frame = film(), seen: string[] = []
  for (let i = 0; i < 3 * HZ; i++) frame()
  let t = frame(0, 'start')
  if (!t.on) t = frame()
  expect([t.on, t.burst, t.setup, broken(t), t.away[0] > 0, smeared(t)]).toEqual([true, true, 'burst', [0], true, 0])
  let was = t, last = t
  for (let i = 0; i < 22 * HZ; i++) {
    t = frame()
    if (seen[seen.length - 1] !== t.setup) seen.push(t.setup)
    if (t.seed === was.seed) {
      t.place.bodies.forEach((_, k) => expect(t.away[k]).toBeGreaterThanOrEqual(was.away[k]))
      if (t.setup === 'burst') expect(broken(t).length).toBe(broken(was).length + t.broke - was.broke)
    }
    expect(t.count).toBeLessThanOrEqual(MOST)
    if (t.setup === 'burst') last = t
    was = t
  }
  expect(broken(last)).toEqual([0, 1, 2, 3])
  expect(seen).toEqual(['burst', 'hero', 'inside', 'window', 'giant', 'floor'])
})

test('a drop breaks the line where it stands, and the lens does not turn away', () => {
  const frame = film()
  for (let i = 0; i < 2 * HZ; i++) frame()
  let was = frame(.2), t: Take
  for (let i = 0; i < 12 * HZ; i++) was = frame(.2 + .06 * i / HZ)
  t = frame(1, 'start')
  if (!t.on) t = frame()
  expect([was.setup, t.setup, t.seed, t.ringed > .95]).toEqual(['press', 'burst', was.seed, true])
  expect(aside(t).slice(1).every((x, k) => Math.abs(x - aside(was)[k + 1]) < .05)).toBe(true)
  const a = shoot('press', was.u, was.orbit, was.limit), b = shoot('burst', 0, t.orbit, t.limit)
  expect([a.at, Math.hypot(...a.eye.map((x, j) => x - b.eye[j])) < .25]).toEqual([b.at, true])
})

test('a drop after a build of one second starts from the full line, and sharp', () => {
  const frame = film()
  let was = frame()
  for (let i = 0; i < 2 * HZ; i++) frame()
  for (let i = 0; i < HZ; i++) was = frame(.3)
  let t = frame(1, 'start')
  if (!t.on) t = frame()
  expect([was.setup, was.limit < .4, t.setup, t.limit, Math.max(...aside(t).slice(1)) < .05, smeared(t)]).toEqual(['press', true, 'burst', 1, true, 0])
})

test('on release nothing is cut: every splinter runs home, the cracks close, the lens goes back. A build waits for that', () => {
  const frame = film(), let_go = () => {
    frame(0, 'start')
    for (let i = 0; i < 2 * HZ; i++) frame()
    let t = frame(0, 'release')
    for (let i = 0; i < 2 * HZ && t.on; i++) t = frame()
    return t
  }
  for (let i = 0; i < 2 * HZ; i++) frame()
  let t = let_go(), was = t
  expect([t.healing, t.setup, broken(t).length > 0]).toEqual([true, 'burst', true])
  const far = (x: Take) => { const home = film_home(x.setup); return Math.max(...x.row.map((q, i) => Math.hypot(...[0, 1, 2].map(j => x.ball[4 * i + j] - home(q.body, q.pivot)[j])))) }
  const before = far(t)
  while (t.healing) {
    was = t
    t = frame()
    expect(Math.abs(t.u - was.u)).toBeLessThan(.02) // the lens never jumps
    if (!t.healing) break
    t.open.forEach((x, k) => expect(x).toBeLessThanOrEqual(was.open[k]))
    // No crack closes over a splinter that is still on its way.
    t.row.forEach((q, i) => { if (Math.hypot(...q.pivot) > t.open[q.body] + .35) expect(Math.hypot(...[0, 1, 2].map(j => t.ball[4 * i + j] - film_home(t.setup)(q.body, q.pivot)[j]))).toBeLessThan(.12) })
  }
  expect([before > .5, far(was) < .05, Math.max(...was.open) < .3]).toEqual([true, true, true])
  for (let i = 0; i < 3 * HZ; i++) frame()
  t = let_go()
  for (; t.healing; t = frame(.6)) expect(t.tense).toBe(false)
  for (let i = 0; i < 2 * HZ; i++) t = frame(.6 + .2 * i / HZ)
  expect([t.tense, t.setup]).toEqual([true, 'press'])
})
/** Where a piece belongs: the bodies of the line stand unturned. */
const film_home = (setup: Setup) => (k: number, pivot: P3) => place(setup).bodies[k].at.map((x, j) => x + pivot[j])

test('every body is cut without gaps and overlaps, and every place fits the arrays of the tracer', () => {
  for (const setup of ['burst', 'hero', 'inside', 'window', 'giant', 'floor', 'wait', 'rings', 'deep', 'press'] as const) {
    const { bodies, pull } = place(setup), cut = pieces(bodies), whole = pieces(bodies, true), s = shoot(setup, .4, .5)
    expect([cut.length <= MOST, whole.length, pull.every(k => bodies[k] && !bodies[k].still)]).toEqual([true, bodies.length, true])
    expect([...s.eye, ...s.at, s.fov, ...cut.flatMap(q => [...q.pivot, q.r, ...q.cuts.flat()])].every(Number.isFinite)).toBe(true)
    expect(Math.max(...cut.map(q => q.cuts.length))).toBeLessThanOrEqual(CUTS)
    bodies.forEach((b, k) => {
      if (!b.cracks) return
      const own = cut.filter(q => q.body === k), size = b.size ?? [b.form[1], b.form[1], b.form[0] === 3 ? b.form[3] : b.form[1]]
      let inside = 0, once = 0
      for (let i = 0; i < 800; i++) {
        const r = (n: number) => { const x = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return (x - Math.floor(x)) * 2 - 1 }, p: P3 = [size[0] * r(1), size[1] * r(2), size[2] * r(3)]
        if (!holds(b, p)) continue
        inside++
        const at = own.filter(q => q.cuts.every(c => c[0] * p[0] + c[1] * p[1] + c[2] * p[2] <= c[3] + 1e-6))
        once += +(at.length === 1 && Math.hypot(p[0] - at[0].pivot[0], p[1] - at[0].pivot[1], p[2] - at[0].pivot[2]) <= at[0].r)
      }
      expect(inside).toBeGreaterThan(100)
      expect(once / inside).toBeGreaterThan(.985)
    })
  }
  const { bodies } = place('inside'), row = pieces(bodies, true), ball = new Float32Array([...bodies[0].at, 3]), turn = new Float32Array([0, 0, 0, 1])
  expect([within(shoot('inside', 0, 0).eye, row, bodies, ball, turn), within([0, 9, 0], row, bodies, ball, turn)]).toEqual([0, -1])
})
