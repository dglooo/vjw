// plan_reaction_hotkeys S1.1: rule I-LG1's record and its frame order (lightGate.ts) on a fake 60 fps clock, with the real
// stepSwitch (camera/overlay.ts) and the real mixStep (audio/donor.ts). Matrix T-LG2, T-LG2b, T-LG2c, T-LG3, T-LG3b.
// S1.2: T-LG4, the real points tick (camera/points.ts) on the same record. S2.2b: T-LG1, bound B1's falsifier: the three
// real modules (points.tick, reactions.tick, stepSwitch) on ONE record, seeded wants, random long frames (N2).
import { expect, test, vi } from 'vitest'
import { mixStep } from './audio/donor'
import type { AudioSettings } from './audio/settings'
import { rng } from './audio/synth'
import { setList, TAKE_GAP, takeAngle, takeStep, type Angle } from './camera/angles'
import { GAP, RAMP, stepSwitch, type Switch } from './camera/overlay'
import * as P from './camera/points'
import { lightFrame, turn, type LightGate, type Step } from './lightGate'
import * as R from './reactions'

// the engine takes the page's canvas + WebGL at import (overlay.test.ts mocks it the same way)
vi.mock('./gl/engine', () => ({ VS: '', program: () => null, draw: () => {}, setStageOverlay: () => {} }))
// camera.ts for takeStep: every source is warm and every take cuts, which starts a run (as air() does, camera.test.ts)
let cut = NaN
vi.mock('./camera/camera', async (real: () => Promise<object>) => ({
  ...(await real()),
  sourceStatus: () => ({ state: 'warm' }),
  air: (_key: string, _view: object, light: { t: number; gate: LightGate }) => {
    cut = light.gate.last = light.t
    return true
  },
}))

type Start = { who: string; t: number }
const fresh = (): LightGate => ({ last: -Infinity })
/** The frame clock: 60 fps for `secs` s; from frame `long` on, one frame of 0.35 s has passed (N2). */
const clock = (secs: number, long = Infinity) => Array.from({ length: secs * 60 + 1 }, (_, n) => n / 60 + (n >= long ? 0.35 - 1 / 60 : 0))
/** Presses on these frames (60 fps clock). */
const at = (...frames: number[]) => (t: number) => frames.includes(Math.round(t * 60))
/** Rule 1 on a start log: consecutive starts, of any feature, lie ≥ GAP apart. */
const spaced = (log: Start[]) => log.every((s, i) => i === 0 || s.t - log[i - 1].t >= GAP - 1e-9)
const alternate = (log: Start[]) => log.every((s, i) => i === 0 || s.who !== log[i - 1].who)
const vs2 = (ts: number) => (t: number) => (t >= ts ? 1 : 0) // the analyser set to vs2 at ts: the mix's target

/** A key feature by rule 1 (the reactions' stand-in): a press arms it; at an open gate it starts and disarms. */
function key(who: string, log: Start[], press: (t: number) => boolean): Step {
  let armed = false
  return (t, gate) => {
    armed ||= press(t)
    if (!armed || t - gate.last < GAP) return
    gate.last = t
    armed = false
    log.push({ who, t })
  }
}

/** The real overlay switch as a key step; `on(t, k)` = the store's camOverlay. A start = `started` moved. */
function overlay(log: Start[], on: (t: number, k: number) => boolean): Step {
  let s: Switch = { k: 0, shown: 'window', held: false, started: -Infinity, dir: 0 }
  return (t, gate) => {
    const was = s.started
    s = stepSwitch(s, { on: on(t, s.k), pick: 'window', editing: false, picture: true }, t, gate)
    if (s.started !== was) log.push({ who: 'overlay', t })
  }
}
const always = (_t: number, k: number) => k === 0 // wants a start at every opening: on while off, off while on

/** The app's frame order (plan _k): lightFrame on the last frame's mix and the target in force (`points` in its slot),
 *  then mixStep. `rest`: the frame in which the mix reached its target; `last`: gate.last after each frame. */
function frames(times: number[], target: (t: number) => number, keys: readonly Step[], gate: LightGate, points?: Step) {
  let [mix, prev, rest] = [target(times[0]), times[0], -Infinity]
  const last: number[] = []
  for (const t of times) {
    const on = target(t), was = mix
    lightFrame(gate, t, mix, on, RAMP, () => points?.(t, gate), keys)
    mix = mixStep(mix, on, t - prev)
    if (was !== on && mix === on) rest = t
    prev = t
    last.push(gate.last)
  }
  return { rest, last }
}

test('T-LG2: after a vs2 switch the overlay (real stepSwitch, wanting throughout) starts again only 0.3 s after the real mixStep rests; gate.last never falls', () => {
  const log: Start[] = [], ts = 70 / 60 // off the overlay's 0.5 s grid
  const { rest, last } = frames(clock(6), vs2(ts), [overlay(log, always)], fresh())
  expect(rest - ts).toBeCloseTo(2, 1) // the mix's 2 s move
  expect(log.filter((s) => s.t < ts).length).toBe(3) // 0, 0.5, 1.0: the switch started at every opening before
  const next = log.find((s) => s.t >= ts)!.t
  expect(next - rest).toBeGreaterThanOrEqual(0.3 - 1e-9) // no start in [switch, rest + 0.3 s)
  expect(next - rest).toBeLessThanOrEqual(0.3 + 1 / 60 + 1e-9) // then the first open frame starts
  expect(spaced(log)).toBe(true) // each start wrote gate.last
  expect(last.every((x, i) => i === 0 || x >= last[i - 1])).toBe(true)
})

test('T-LG2b (N2): one 0.35 s frame inside the vs2 move starts nothing: rule 3 runs before turn() and the points slot', () => {
  const times = clock(6, 120), keys: Start[] = [], pts: Start[] = [] // switch at 1 s; the long frame ends at ≈ 2.33 s
  const { rest } = frames(times, vs2(1), [overlay(keys, always)], fresh())
  frames(times, vs2(1), [], fresh(), key('points', pts, () => true)) // a points stand-in that wants at every opening
  expect(times[120]).toBeLessThan(rest) // the long frame lies inside the move
  for (const log of [keys, pts]) {
    expect(log.filter((s) => s.t >= 1 && s.t < rest + 0.3 - 1e-9)).toEqual([])
    expect(log.some((s) => s.t > rest)).toBe(true) // and it starts again after the move
  }
})

test('T-LG2c (N4): KeyC 0.2 s after a vs2 switch: the overlay starts in [mix rest + 0.3 s, press + 2.4 s]; the documented wait (≈ 2.3 s after the switch, D13) is pinned, not a target', () => {
  const log: Start[] = [], ts = 1, press = ts + 0.2
  const { rest } = frames(clock(5), vs2(ts), [overlay(log, (t) => t >= press)], fresh())
  expect(log).toHaveLength(1)
  const [{ t }] = log
  expect(t).toBeGreaterThanOrEqual(rest + 0.3 - 1e-9)
  expect(t).toBeLessThanOrEqual(press + 2.4)
  expect(t - ts).toBeCloseTo(2.3, 1) // design _response_d:52, "about 2.3 s"
})

test('T-LG3: two keys that want at every opening alternate strictly; a key pressed once waits ≤ 1.0 s (2 × GAP)', () => {
  const log: Start[] = [], gate = fresh()
  const steps = Object.freeze([key('a', log, () => true), key('b', log, () => true)]) // frozen: turn() keeps the order itself
  for (const t of clock(10)) turn(steps, gate, t)
  expect(log).toHaveLength(21) // every 0.5 s
  expect(alternate(log)).toBe(true)
  expect(spaced(log)).toBe(true)
  for (let m = 1; m < 30; m++) { // b pressed at 1 s, then again m frames after that start: the worst case
    const log: Start[] = [], gate = fresh(), steps = [key('a', log, () => true), key('b', log, at(60, 60 + m))]
    for (const t of clock(4)) turn(steps, gate, t)
    const b = log.filter((s) => s.who === 'b').map((s) => s.t)
    expect(b).toHaveLength(2)
    expect(b[0]).toBe(1)
    expect(b[1] - (60 + m) / 60).toBeLessThanOrEqual(1 + 1e-9)
  }
})

test('T-LG3b (N3): a NEW two-step array on every call: the keys still alternate; Digit1 every 0.5 s and KeyC once: the overlay starts ≤ 1.0 s after its press', () => {
  const log: Start[] = [], gate = fresh(), a = key('a', log, () => true), b = key('b', log, () => true)
  for (const t of clock(10)) turn([a, b], gate, t)
  expect(log).toHaveLength(21)
  expect(alternate(log)).toBe(true)
  for (let m = 0; m < 30; m++) { // KeyC on each frame of one GAP
    const log: Start[] = [], gate = fresh(), press = (180 + m) / 60
    const react = key('react', log, (t) => Math.round(t * 60) % 30 === 0), cam = overlay(log, (t) => t >= press)
    for (const t of clock(6)) turn([react, cam], gate, t) // a new literal per call, the reactions first
    const starts = log.filter((s) => s.who === 'overlay').map((s) => s.t - press)
    expect(starts).toHaveLength(1)
    expect(starts[0]).toBeGreaterThanOrEqual(0)
    expect(starts[0]).toBeLessThanOrEqual(1 + 1e-9)
    expect(spaced(log)).toBe(true)
  }
})

/** The real points in lightFrame's `points` slot; `drive` sets the slots' wants before the tick. The default: the face
 *  slot wants a start at every opening (on while off, off while on). A start = a slot's `at` moved to t; `waited` =
 *  t − gate.last just before the tick. */
function points(log: Start[], waited: number[], drive: (s: P.PointsState, t: number) => void = (s) => { s.face.want = s.face.on === 0 }): Step {
  const s = P.create()
  return (t, gate) => {
    drive(s, t)
    const was = gate.last
    P.tick(s, t, gate)
    if (![s.handL, s.handR, s.face].some((o) => o.at === t)) return
    log.push({ who: 'points', t })
    waited.push(t - was)
  }
}

test('T-LG4: the real points tick and the real stepSwitch on ONE record: (a) the points start ≥ GAP + YIELD after gate.last; (b) the overlay takes every opening where both wait', () => {
  const log: Start[] = [], waited: number[] = []
  const win = (t: number) => (t >= 2 && t < 4) || (t >= 6 && t < 8) // the overlay wants at every opening in these only
  frames(clock(10), () => 0, [overlay(log, (t, k) => (win(t) ? k === 0 : k === 1))], fresh(), points(log, waited))
  expect(spaced(log)).toBe(true) // rule 1 across the features: each start wrote gate.last
  expect(waited.length).toBeGreaterThanOrEqual(8) // outside the windows the points start alone
  expect(Math.min(...waited)).toBeGreaterThanOrEqual(P.GAP + P.YIELD - 1e-9) // (a)
  const contested = log.filter((s) => win(s.t)) // in a window every opening is contested: the points always wait
  expect(contested).toHaveLength(8) // 4 openings per 2 s window
  expect(contested.every((s) => s.who === 'overlay')).toBe(true) // (b)
})

type Analyser = AudioSettings['analyser']
type Act = R.Reaction | 'reset' | Analyser
const ACTS: readonly Act[] = ['kick', 'bass', 'snare', 'lead', 'reset', 'ours', 'donor', 'vs3'] // Digit1–4, Backquote, Digit8, 9, 0
const act = (s: R.ReactState, a: Act) => (a === 'reset' ? R.reset(s) : a in R.REACT ? R.toggle(s, a as R.Reaction) : R.pick(s, a as Analyser))

/** The real reactions as a key step; the caller's side as in app.ts: a returned analyser is committed. A start = a new
 *  `Ramp.at` or a returned analyser. */
function reactions(log: Start[], s: R.ReactState): Step {
  const i = { editing: false, analyser: 'ours' as Analyser }
  return (t, gate) => {
    const a = R.tick(s, t, i, gate)
    if (a) i.analyser = a
    if (a || Object.values(s.r).some((o) => o.at === t)) log.push({ who: 'reactions', t })
  }
}

/** The real takeStep as a key step, 174 BPM. A start = a cut. */
const take = (log: Start[]): Step => (t, gate) => {
  takeStep(t, gate, { bpm: 174, beat: (t * 174) / 60, bar: (t * 174) / 240, confidence: 1 }, () => true)
  if (cut === t) log.push({ who: 'take', t })
}
const ANGLES = ['a', 'b', 'c', 'd'].map((id): Angle => ({ name: '', source: { kind: 'device', id, label: '' }, enabled: true, crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true }))

test('T-LG1 (B1, N2): the real points.tick, reactions.tick and stepSwitch on ONE record, seeds 1–20, seeded wants on all three, 60 s with random frames up to 0.5 s: starts ≥ 0.5 s apart, never 4 within 1.16 s, never two in one frame; every GAP ≥ 0.39. T12: the same with the real takeStep, a take ≥ 0.4 s after any start', () => {
  expect(Math.min(GAP, P.GAP, R.GAP)).toBeGreaterThanOrEqual(0.39)
  expect(TAKE_GAP).toBeGreaterThanOrEqual(0.39)
  const n: Record<string, number> = { points: 0, reactions: 0, overlay: 0, take: 0 } // starts per feature, all seeds
  let worst = { gap: Infinity, at: '' }, least = Infinity, most = 0, same = 0 // least: before a take
  for (const timing of [null, 'now', 'beat', 'bar'] as const) for (let seed = 1; seed <= 20; seed++) { // null: no take, as before S4.3
    const rand = rng(seed), gate = fresh(), log: Start[] = [], rs = R.create(), seen = [false, false, false]
    let on = false // the store's camOverlay
    setList({ v: 1, angles: ANGLES, main: 0, timing: timing ?? 'now' })
    const react = reactions(log, rs), cam = overlay(log, () => on), takes = take(log)
    const pts = points(log, [], (s, t) => [s.handL, s.handR, s.face].forEach((o, k) => {
      if (rand() < 0.05) seen[k] = !seen[k] // a hand or the face enters or leaves the camera frame
      P.ran(o, seen[k], t) // one run of its family (as points.test.ts drives the slots)
    }))
    for (let t = 0; t <= 60; t += rand() < 0.02 ? Math.max(1 / 60, 0.5 * rand()) : 1 / 60) { // 60 fps, 2 % long frames
      while (rand() < 0.08) act(rs, ACTS[Math.floor(rand() * ACTS.length)])
      if (rand() < 0.03) on = !on
      if (timing && rand() < 0.05) takeAngle(Math.floor(4 * rand()))
      lightFrame(gate, t, 0, 0, RAMP, () => pts(t, gate), [react, cam, takes]) // the points step, then turn(), as in app.ts
    }
    for (const [k, x] of log.entries()) {
      n[x.who]++
      const gap = k ? x.t - log[k - 1].t : Infinity
      if (gap === 0) same++
      if (x.who === 'take') least = Math.min(least, gap)
      else if (gap < worst.gap) worst = { gap, at: `seed ${seed}: ${log[k - 1].who} at ${log[k - 1].t.toFixed(3)} s, then ${x.who}` }
      most = Math.max(most, log.filter((y) => y.t >= x.t && y.t - x.t <= 1.16).length)
    }
  }
  expect(same).toBe(0) // no two features start in one frame
  expect(worst.gap, worst.at).toBeGreaterThanOrEqual(0.5 - 1e-9) // B1
  expect(least).toBeGreaterThanOrEqual(0.4 - 1e-9) // a take waits less (rule 6; N6)
  expect(most).toBeLessThanOrEqual(3) // no 4 starts within 1.16 s
  expect(Math.min(n.points, n.reactions, n.overlay)).toBeGreaterThan(150) // all three really start (≈ 90 starts per 60 s)
  expect(n.take).toBeGreaterThan(150)
})
