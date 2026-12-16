// plan_camera_tracking S2.2: each slot's `want` and the flash-safe `on` envelope, rule I-PT1 rev 2 (design _response_f
// §R3) + N1 (one direction per gate opening) + PP3 (falls first; coverage G4). Tests _response_g "Tests" with the
// plan's S2.2 edits: T-PT1, the control T-PT1c, plan-local P-N1 and P-GAP, T-PT5. Fake clocks on one time axis: frames
// at 30 or 15 Hz, render ticks at 60 Hz. The bound's numbers are literals (0.2 s = 12 ticks, 0.5 s = 30 ticks), so a
// knob mutant fails here too.
import { expect, test } from 'vitest'
import { create, GAP, step, stop, tick, type PointsMsg, type PointsState } from './points'

/** The slots [handL, handR, face] that the frame at t (s) shows; both families run on every frame. */
type Seen = (t: number) => boolean[]
const msg = (seen: boolean[]): PointsMsg => ({
  type: 'points',
  id: 0,
  ms: 0,
  hands: new Float32Array(63 * seen.slice(0, 2).filter(Boolean).length),
  handed: Uint8Array.from([0, 1].filter((k) => seen[k])),
  face: new Float32Array(seen[2] ? 1434 : 0),
})

/** Render ticks k0 … k1 − 1 at 60 Hz, each after the frame due at it (one every 60 / fps ticks; frame time = render
 *  time). `v` collects each slot's `on` per tick. */
function play(s: PointsState, seen: Seen, fps: number, k0: number, k1: number, v: number[][]) {
  for (let k = k0; k < k1; k++) {
    if (k % (60 / fps) === 0) step(s, msg(seen(k / 60)), k / 60)
    tick(s, k / 60)
    v[0].push(s.handL.on)
    v[1].push(s.handR.on)
    v[2].push(s.face.on)
  }
}

/** Seen at t (s) on a pattern of `period` s that shows the slot for its first `duty`, shifted by `ph` periods. */
const shown = (t: number, period: number, duty: number, ph: number) => (t / period + ph) % 1 < duty

type Run = { i: number; j: number; from: number; to: number }
/** The runs of v[i..j]: maximal monotonic stretches (a flat sample does not end one). `i` = the run's last sample
 *  before the value moves (a ramp's start tick), `j` = its last moving sample. */
function runsOf(v: number[], i = 0, j = v.length - 1): Run[] {
  const out: Run[] = []
  let dir = 0
  for (let k = i + 1; k <= j; k++) {
    const d = Math.sign(v[k] - v[k - 1])
    if (!d) continue
    if (d !== dir) out.push({ i: k - 1, j: k, from: v[k - 1], to: v[k] })
    else Object.assign(out[out.length - 1], { j: k, to: v[k] })
    dir = d
  }
  return out
}

/** The skeptic's meter: the most runs with a swing ≥ 0.1 inside any closed 1 s window (61 ticks). */
function maxRuns(v: number[]) {
  let most = 0
  for (let i = 0; i + 60 < v.length; i++) most = Math.max(most, runsOf(v, i, i + 60).filter((r) => Math.abs(r.to - r.from) >= 0.1).length)
  return most
}

// T-PT1's seen / lost patterns: [name, period s, seen share]; then the sweep 2–8 Hz at duty .25, .5, .75
const PATTERNS: [string, number, number][] = [[100, 200], [70, 130], [50, 100], [62, 62]].map(([a, b]) => [`${a}/${b} ms`, (a + b) / 1000, a / (a + b)])
for (let hz = 2; hz <= 8; hz++) for (const duty of [0.25, 0.5, 0.75]) PATTERNS.push([`${hz} Hz duty ${duty}`, 1 / hz, duty])

// 10 s of the pattern on the three slots at phase 0, ⅓, ⅔, then 3 s with L and face seen, R lost.
// Asserts (_response_g): 1. whole ramps in RAMP; 2. starts ≥ 0.5 s apart; 3. ≤ 3 runs per closed 1 s for each `on`,
// min(1, L + R), L + R + face, L − R + face (the plan moves "≤ 6 for L × R" to P-N1); 4. the rest values.
test.each(PATTERNS.flatMap(([name, period, duty]) => [30, 15].map((fps) => ({ name, period, duty, fps }))))('T-PT1: $name, frames at $fps Hz', ({ period, duty, fps }) => {
  const s = create(), v: number[][] = [[], [], []]
  play(s, (t) => [0, 1 / 3, 2 / 3].map((ph) => shown(t, period, duty, ph)), fps, 0, 600, v)
  play(s, () => [true, false, true], fps, 600, 780, v)
  const [L, R, F] = v, all = v.flatMap((o) => runsOf(o))
  // the pattern does light a slot when it shows one on 2 frames in a row (else SEEN keeps it dark, by design)
  if (duty * period >= 2 / fps) expect(all.some((r) => r.i < 600)).toBe(true)
  for (const r of all) {
    expect([r.from, r.to]).toEqual(r.from === 1 ? [1, 0] : [0, 1]) // 1. whole ramps only …
    expect(r.j - r.i).toBeGreaterThanOrEqual(12) // … of 0.2 s (one tick of float slack)
    expect(r.j - r.i).toBeLessThanOrEqual(13)
  }
  const starts = [...new Set(all.map((r) => r.i))].sort((a, b) => a - b)
  for (let n = 1; n < starts.length; n++) expect(starts[n] - starts[n - 1]).toBeGreaterThanOrEqual(30) // 2.
  const mix = (f: (l: number, r: number, c: number) => number) => L.map((l, k) => f(l, R[k], F[k]))
  const sums = { L, R, face: F, hands: mix((l, r) => Math.min(1, l + r)), 'L + R + face': mix((l, r, c) => l + r + c), 'L − R + face': mix((l, r, c) => l - r + c) }
  for (const [name, sig] of Object.entries(sums)) expect(maxRuns(sig), name).toBeLessThanOrEqual(3) // 3.
  expect([L.at(-1), R.at(-1), F.at(-1)]).toEqual([1, 0, 1]) // 4.
})

test('T-PT1c (control): the same meter reads > 3 runs in a closed 1 s on rev 1’s envelope (slew 1 per 0.2 s, GRACE 0.1 s), 100/200 ms', () => {
  const v: number[] = []
  let a = 0, last = -Infinity // rev 1 (design _c P5): `on` slews toward 1 while the slot was seen within GRACE, else 0
  for (let k = 0; k < 600; k++) {
    if (k % 2 === 0 && shown(k / 60, 0.3, 1 / 3, 0)) last = k / 60
    a += Math.max(-1 / 12, Math.min(1 / 12, (k / 60 - last <= 0.1 ? 1 : 0) - a))
    v.push(a)
  }
  expect(maxRuns(v)).toBeGreaterThan(3)
})

const PAIRS: [string, (l: number, r: number) => number][] = [['L × R', (l, r) => l * r], ['min', Math.min], ['max', Math.max]]
// the rates that show each slot on ≥ 2 frames in a row, so every case lights (30 Hz: up to 7 Hz, 15 Hz: up to 3 Hz)
const ANTI = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8].flatMap((hz) => [30, 15].map((fps) => ({ hz, fps }))).filter(({ hz, fps }) => 0.5 / hz >= 2 / fps)
test.each(ANTI)('P-N1: L and R in antiphase at $hz Hz (face a quarter off), frames at $fps Hz: ≤ 3 runs per closed 1 s for L × R, min, max; no opening starts a rise and a fall', ({ hz, fps }) => {
  const s = create(), v: number[][] = [[], [], []]
  play(s, (t) => [0, 0.5, 0.25].map((ph) => shown(t, 1 / hz, 0.5, ph)), fps, 0, 600, v)
  const [L, R] = v
  for (const [name, f] of PAIRS) expect(maxRuns(L.map((l, k) => f(l, R[k]))), name).toBeLessThanOrEqual(3)
  const dirs = new Map<number, number>() // start tick → direction
  for (const r of v.flatMap((o) => runsOf(o))) {
    const d = Math.sign(r.to - r.from)
    expect(dirs.get(r.i) ?? d, `the opening at tick ${r.i}`).toBe(d)
    dirs.set(r.i, d)
  }
  expect(dirs.size).toBeGreaterThan(2)
})

test('P-N1 (PP3, coverage G4): a fall and a rise wait at one opening: only the fall starts there, the rise at the next opening', () => {
  const s = create(), v: number[][] = [[], [], []]
  play(s, () => [true, false, false], 30, 0, 90, v) // L comes on
  play(s, () => [true, false, true], 30, 90, 96, v) // 1.5 s: the face's rise shuts the gate for 0.5 s
  play(s, () => [false, true, true], 30, 96, 240, v) // 1.6 s: L lost, R seen; both wait for the opening
  const [face] = runsOf(v[2]), fall = runsOf(v[0])[1], [rise] = runsOf(v[1])
  expect([face.from, fall.from, rise.from]).toEqual([0, 1, 0])
  expect([30, 31]).toContain(fall.i - face.i) // the opening: ≥ 0.5 s after the face's start (one tick of float slack)
  expect([30, 31]).toContain(rise.i - fall.i) // the rise: at the next opening
})

test('T-PT5: face runs 133 ms apart: one empty run keeps want true and on at 1; two empty runs turn want false', () => {
  const s = create()
  const seq = [true, true, true, true, true, true, false, true, true, false, false] // the face per run, 133 ms apart
  const wants: boolean[] = [], ons: number[] = []
  for (let k = 0, n = 0; k < 120; k++) {
    for (; n < seq.length && n * 0.133 <= k / 60; n++) {
      step(s, { type: 'points', id: n, ms: 0, face: new Float32Array(seq[n] ? 1434 : 0) }, n * 0.133)
      wants.push(s.face.want)
    }
    const was = s.face.on
    expect(tick(s, k / 60)).toBe(s.face.on !== was) // true: an `on` moved
    ons.push(s.face.on)
  }
  expect(wants).toEqual([false, true, true, true, true, true, true, true, true, true, false])
  expect(Math.min(...ons.slice(30, 80))).toBe(1) // 0.5 s (risen) to the 2nd empty run (1.33 s): through run 6's gap
  expect(ons.at(-1)).toBe(0)
})

test('S2.2 step(): a hand takes the slot of its label; an absent family changes nothing; 2 empty runs inside GRACE keep want; a lost slot keeps its points; stop() drops every want and restarts the seen row', () => {
  const s = create()
  const both = (t: number) => step(s, { type: 'points', id: 0, ms: 0, hands: new Float32Array(126).fill(1, 0, 63).fill(2, 63), handed: Uint8Array.of(1, 0), face: new Float32Array(1434) }, t)
  const none = (t: number) => step(s, { type: 'points', id: 0, ms: 0, hands: new Float32Array(0) }, t) // the face does not run
  both(0)
  expect([s.handL.want, s.handR.want, s.face.want]).toEqual([false, false, false]) // SEEN = 2 runs
  both(1 / 30)
  expect([s.handL.want, s.handR.want, s.face.want]).toEqual([true, true, true])
  expect([s.handL.pts[0], s.handR.pts[0]]).toEqual([2, 1]) // handed 0 = left
  none(2 / 30)
  none(3 / 30) // 2 runs without the hands, 67 ms < GRACE after their last seen frame
  expect([s.handL.want, s.handR.want, s.face.want]).toEqual([true, true, true])
  none(5 / 30) // the 3rd, 133 ms after
  expect([s.handL.want, s.handR.want, s.face.want]).toEqual([false, false, true])
  expect([s.handL.pts[0], s.handR.pts[0], s.handL.pts.length]).toEqual([2, 1, 63])
  stop(s)
  expect(s.face.want).toBe(false)
  both(6 / 30) // a frame still in flight after the stop: the seen row restarts, so it does not re-light the face
  expect(s.face.want).toBe(false)
})

test('P-GAP: GAP ≥ 0.39 s, the bound’s floor (3 × GAP > 1.16 s)', () => {
  expect(GAP).toBeGreaterThanOrEqual(0.39)
})
