// plan_camera_tracking S2.2: each slot's `want` and the flash-safe `on` envelope, rule I-PT1 rev 2 (design _response_f
// §R3) + N1 (one direction per gate opening) + PP3 (falls first; coverage G4). Tests _response_g "Tests" with the
// plan's S2.2 edits: T-PT1, the control T-PT1c, plan-local P-N1 and P-GAP, T-PT5. Fake clocks on one time axis: frames
// at 30 or 15 Hz, render ticks at 60 Hz. The bound's numbers are literals (0.2 s = 12 ticks, 0.5 s = 30 ticks), so a
// knob mutant fails here too. S2.3: P-SL1 (hand → slot), P-EU1 (One Euro, restart, glide); `euro.test.ts` ported.
// S2.4: T-PT11, P-SRC1 (the 15 sources), P-ANC1 (the anchor). S2.5: T-PT12 (pack, setEdges), P-RB1 (runBits).
// S4.4: T-PT9's switch-off case (L12, reset).
import { FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision' // T-PT12's edge lists: test only (plan _o, 7)
import { expect, test } from 'vitest'
import type { Sources } from '../bind'
import type { Profile } from '../quality'
import { euro } from './euro'
import { anchor, create, cut, fill, GAP, pack, ran, reset, runBits, setEdges, step, stop, tick, type PointsMsg, type PointsState } from './points'
import { FACE as FACE_BIT, HANDS } from './users'
import { coverFit } from './xf'

/** The slots [handL, handR, face] that the frame at t (s) shows; both families run on every frame. */
type Seen = (t: number) => boolean[]
const W = 1280, H = 720 // the camera frame (px)

/** Render ticks k0 … k1 − 1 at 60 Hz, each after the frame due at it (one every 60 / fps ticks; frame time = render
 *  time). `v` collects each slot's `on` per tick. The runs drive each slot's envelope directly (`ran`): S2.3's slot
 *  rule keeps a lone hand in the live slot, so step() cannot show every pattern here. */
function play(s: PointsState, seen: Seen, fps: number, k0: number, k1: number, v: number[][]) {
  for (let k = k0; k < k1; k++) {
    if (k % (60 / fps) === 0) {
      const b = seen(k / 60)
      ;[s.handL, s.handR, s.face].forEach((o, i) => ran(o, b[i], k / 60))
    }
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
      step(s, { type: 'points', id: n, ms: 0, face: new Float32Array(seq[n] ? 1434 : 0) }, n * 0.133, W, H)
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
  const both = (t: number) => step(s, { type: 'points', id: 0, ms: 0, hands: new Float32Array(126).fill(1, 0, 63).fill(2, 63), handed: Uint8Array.of(1, 0), face: new Float32Array(1434) }, t, W, H)
  const none = (t: number) => step(s, { type: 'points', id: 0, ms: 0, hands: new Float32Array(0) }, t, W, H) // the face does not run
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

// S2.3 (rule P4): hand → slot, One Euro, hold. A hand here: [wrist x, wrist y (uv), handed (0 = left), score]; its 21
// points sit on the wrist, z 0.
type Hand = [x: number, y: number, handed: number, score: number]
const hands = (s: PointsState, t: number, ...hs: Hand[]) =>
  step(s, { type: 'points', id: 0, ms: 0, hands: Float32Array.from(hs.flatMap(([x, y]) => Array.from({ length: 21 }, () => [x, y, 0]).flat())), handed: Uint8Array.from(hs, (o) => o[2]), score: Float32Array.from(hs, (o) => o[3]) }, t, W, H)
/** Hands runs at 30 Hz from t0 (s) for `secs`, a render tick after each. */
function track(s: PointsState, t0: number, secs: number, hs: (t: number, n: number) => Hand[]) {
  for (let n = 0; n < secs * 30; n++) {
    hands(s, t0 + n / 30, ...hs(t0 + n / 30, n))
    tick(s, t0 + n / 30)
  }
}

test('P-SL1: a flickering label keeps the slot, from the 2nd run of SEEN on', () => {
  const s = create()
  hands(s, 0, [0.3, 0.5, 0, 0.9]) // left: a new hand takes the slot of its label
  hands(s, 1 / 30, [0.31, 0.5, 1, 0.9]) // the label flips; handL saw the hand in the previous run, so it keeps it
  expect([s.handL.want, s.handR.seen]).toEqual([true, 0])
  track(s, 2 / 30, 2, (t, n) => [[0.31 + t / 100, 0.5, n % 2, 0.9]]) // lit; the label flips on every run
  expect([s.handL.on, s.handR.on, s.handR.want]).toEqual([1, 0, false])
  expect(s.handL.pts[0]).toBeCloseTo(0.33, 2)
})

test('P-SL1: two new hands with one label: the higher score takes the labelled slot, the other the free slot', () => {
  for (const handed of [0, 1]) {
    const s = create(), [hi, lo] = handed ? [s.handR, s.handL] : [s.handL, s.handR]
    hands(s, 0, [0.7, 0.5, handed, 0.6], [0.3, 0.5, handed, 0.9]) // the higher score comes second
    expect([hi.pts[0], lo.pts[0]].map((x) => +x.toFixed(4))).toEqual([0.3, 0.7])
  }
})

test('P-SL1: two people with one hand each: the slots stick by position (not label, score or order); one leaves, the other keeps its slot', () => {
  const s = create()
  hands(s, 0, [0.3, 0.5, 1, 0.9], [0.7, 0.4, 1, 0.8]) // two right hands: .9 takes handR, .8 the free handL
  track(s, 1 / 30, 2, (t, n) => {
    const a: Hand = [0.3 + t / 50, 0.5, n % 2, 0.7], b: Hand = [0.7 - t / 50, 0.4, 1, 0.95] // labels flicker, scores swap
    return n % 3 ? [a, b] : [b, a] // and the message order changes
  })
  expect([s.handR.pts[0], s.handL.pts[0], s.handL.on, s.handR.on]).toEqual([expect.closeTo(0.34, 2), expect.closeTo(0.66, 2), 1, 1])
  track(s, 2.1, 1, () => [[0.66, 0.4, 1, 0.95]]) // the person at .34 leaves; the other hand's label still says right
  expect([s.handL.pts[0], s.handR.pts[0], s.handL.on, s.handR.on]).toEqual([expect.closeTo(0.66, 2), expect.closeTo(0.34, 2), 1, 0])
})

test('P-EU1: a hand seen again at on = 0 restarts the filter at its new place; a lost slot holds its points', () => {
  const s = create()
  track(s, 0, 1, () => [[0.3, 0.5, 0, 0.9]]) // lit
  track(s, 1, 1, () => []) // lost: want falls, on ramps to 0
  expect([s.handL.on, s.handL.seen, s.handL.pts[0]]).toEqual([0, 0, Math.fround(0.3)]) // held at its last place
  hands(s, 2, [0.7, 0.2, 0, 0.9])
  expect([s.handL.pts[0], s.handL.pts[1]]).toEqual([Math.fround(0.7), Math.fround(0.2)]) // the new place, unfiltered
})

test('P-EU1: a hand seen again while on > 0 glides: the filter goes on over Δt = the time since the slot’s last run', () => {
  const s = create(), f = euro(1, 0.1)
  track(s, 0, 1, () => [[0.3, 0.5, 0, 0.9]]) // lit, still: the filter sits on .3
  hands(s, 1)
  hands(s, 1 + 1 / 30) // two empty runs inside GRACE: want and on hold
  hands(s, 1 + 2 / 30, [0.32, 0.5, 1, 0.9]) // seen again (the label flipped too)
  f(Math.fround(0.3) * W, 0)
  const glide = f(Math.fround(0.32) * W, 1 + 2 / 30 - 29 / 30) / W
  expect([s.handL.on, s.handR.seen]).toEqual([1, 0])
  expect(s.handL.pts[0]).toBeCloseTo(glide, 6)
  expect(glide).toBeGreaterThan(0.31) // a glide: between the two places
  expect(glide).toBeLessThan(0.319)
})

test('P-EU1: Δt 33 and 66 ms mixed: every hand float follows One Euro (fcmin 1 Hz, β 0.1 per px/s, dcutoff 1 Hz) in frame px (x, z × W; y × H) over the real Δt; the face is not filtered', () => {
  const s = create(), ref = [0, 1, 2].map(() => euro(1, 0.1)), S = [W, H, W]
  let t = 0, prev = 0
  for (let n = 0; n < 45; n++) {
    t += n === 0 ? 0 : n % 3 ? 1 / 30 : 2 / 30
    const p = [0.2 + t / 4, 0.8 - t / 3, -0.05 * t], face = Float32Array.of(t, t, t) // the hand moves in x, y and z
    step(s, { type: 'points', id: n, ms: 0, hands: Float32Array.from({ length: 63 }, (_, j) => p[j % 3]), handed: Uint8Array.of(0), score: Float32Array.of(0.9), face }, t, W, H)
    const want = p.map((v, j) => ref[j](Math.fround(v) * S[j], t - prev) / S[j])
    for (const j of [0, 1, 2, 60, 61, 62]) expect(s.handL.pts[j], `run ${n}, float ${j}`).toBeCloseTo(want[j % 3], 6)
    expect(s.face.pts).toBe(face)
    prev = t
  }
})

// S2.4 (rule P6 rev 2, _response_f rule 7, _response_h C11; P9): the 15 named sources and the anchor. The stage is the
// camera frame (plain or mirrored), or a square stage that crops its sides.
const PLAIN = coverFit(W, H, W, H, false), MIRROR = coverFit(W, H, W, H, true), SQUARE = coverFit(H, H, W, H, false)
/** fill() into a fresh object. */
const src = (s: PointsState, xf: ArrayLike<number> = PLAIN) => {
  const out: Sources = {}
  fill(s, xf, out)
  return out
}
/** One message's runs at 30 Hz from t0 (s) for `secs`, a render tick after each. */
function feed(s: PointsState, t0: number, secs: number, m: Omit<PointsMsg, 'type' | 'id' | 'ms'>) {
  for (let n = 0; n < secs * 30; n++) {
    step(s, { type: 'points', id: n, ms: 0, ...m }, t0 + n / 30, W, H)
    tick(s, t0 + n / 30)
  }
}
const AT = (x: number, y: number) => Float32Array.from({ length: 63 }, (_, j) => [x, y, 0][j % 3]) // a hand's 21 points at one place (uv)
const FACE = Float32Array.of(0.4, 0.3, 0, 0.6, 0.6, 0) // 2 points: the box x .4 … .6, y .3 … .6 (camera uv, y down)

// T-PT11: hands in world metres (x right, y up the palm, z to the camera; the wrist at 0). Only the points that pinch
// and grip read are set: 9 the middle finger's base, the tips 4 thumb, 8 index, 12 middle, 16 ring, 20 pinky.
type Hand3 = Record<number, number[]>
const OPEN: Hand3 = { 9: [0, 0.09, 0], 4: [-0.06, 0.1, 0.01], 8: [-0.03, 0.17, 0], 12: [0, 0.18, 0], 16: [0.025, 0.17, 0], 20: [0.045, 0.14, 0] } // pinch .15, reach 1.75
const PINCH: Hand3 = { ...OPEN, 4: [-0.035, 0.115, 0.035], 8: [-0.03, 0.115, 0.04] } // pinch .92
const FIST: Hand3 = { ...OPEN, 4: [-0.02, 0.08, 0.045], 8: [-0.02, 0.055, 0.025], 12: [0, 0.05, 0.025], 16: [0.02, 0.05, 0.025], 20: [0.035, 0.05, 0.02] } // reach .75
/** The hand turned by `deg` about the vertical axis: 21 × 3 world floats. */
const turned = (hand: Hand3, deg: number) => {
  const c = Math.cos((deg * Math.PI) / 180), sn = Math.sin((deg * Math.PI) / 180)
  return Float32Array.from(Array.from({ length: 21 }, (_, j) => hand[j] ?? [0, 0, 0]).flatMap(([x, y, z]) => [x * c + z * sn, y, z * c - x * sn]))
}
/** One left hand's run: its image points all at the frame's centre (a mutant that reads them gets 0 ÷ 0), `world` turned. */
const handRun = (s: PointsState, t: number, hand: Hand3, deg = 0) =>
  step(s, { type: 'points', id: 0, ms: 0, hands: AT(0.5, 0.5), handed: Uint8Array.of(0), score: Float32Array.of(0.9), world: turned(hand, deg) }, t, W, H)

test('T-PT11: a hand turned 0 → 70° (world points): open reads pinch and grip < .4, a pinch reads pinch > .6, a fist grip > .6, at every turn; a live hand that pinches glides (One Euro)', () => {
  const CASES: [string, Hand3, string, (v: number) => boolean][] = [
    ['open', OPEN, 'pinchL', (v) => v < 0.4],
    ['open', OPEN, 'gripL', (v) => v < 0.4],
    ['pinch', PINCH, 'pinchL', (v) => v > 0.6],
    ['fist', FIST, 'gripL', (v) => v > 0.6],
  ]
  for (const [name, hand, id, ok] of CASES) {
    const s = create()
    for (let n = 0; n <= 14; n++) { // 5° per run at 30 Hz
      handRun(s, n / 30, hand, n * 5)
      const v = src(s)[id]
      expect(ok(v), `${name}: ${id} at ${n * 5}° = ${v}`).toBe(true)
    }
  }
  const s = create()
  handRun(s, 0, OPEN)
  handRun(s, 1 / 30, OPEN)
  handRun(s, 2 / 30, PINCH) // the slot is live: the filter goes on from .15 toward .92
  expect(src(s).pinchL).toBeGreaterThan(0.2)
  expect(src(s).pinchL).toBeLessThan(0.8)
})

test('P-SRC1: idle: the X / Y ids .5, the rest 0 (15 ids), plain or mirrored', () => {
  const idle = { hands: 0, handLX: 0.5, handLY: 0.5, handRX: 0.5, handRY: 0.5, pinchL: 0, pinchR: 0, gripL: 0, gripR: 0, spread: 0, face: 0, headX: 0.5, headY: 0.5, headSize: 0, mouthOpen: 0 }
  for (const xf of [PLAIN, MIRROR]) expect(src(create(), xf)).toEqual(idle)
})

test('P-SRC1: palm centres on the stage as shown: x 0 left … 1 right, y 0 bottom … 1 top; a mirrored xf flips handLX; a cropped hand reads the edge', () => {
  const s = create()
  hands(s, 0, [0.2, 0.3, 0, 0.9], [0.9, 0.6, 1, 0.9]) // L at uv (.2, .3), R at (.9, .6); y down
  const xy = (xf: number[]) => ['handLX', 'handLY', 'handRX', 'handRY'].map((id) => src(s, xf)[id])
  const near = (v: number[]) => v.map((x) => expect.closeTo(x, 6))
  expect(xy(PLAIN)).toEqual(near([0.2, 0.7, 0.9, 0.4]))
  expect(xy(MIRROR)).toEqual(near([0.8, 0.7, 0.1, 0.4]))
  expect(xy(SQUARE)).toEqual(near([0, 0.7, 1, 0.4])) // the square stage shows camera x .22 … .78
})

test('P-SRC1: hands = min(1, on L + on R): two hands that come together rise in one shared ramp, monotone, at twice each on', () => {
  const s = create(), v: number[] = [], want: number[] = []
  for (let n = 0; n < 15; n++) {
    hands(s, n / 30, [0.3, 0.5, 0, 0.9], [0.7, 0.5, 1, 0.9])
    tick(s, n / 30)
    expect(s.handL.on).toBe(s.handR.on) // one shared ramp
    v.push(src(s).hands)
    want.push(Math.min(1, 2 * s.handL.on))
  }
  expect(v).toEqual(want)
  expect(v.every((x, i) => !i || x >= v[i - 1])).toBe(true)
  expect(v.some((x) => x > 0 && x < 1)).toBe(true) // the ramp was seen
})

test('P-SRC1: spread = the palm centres’ distance ÷ the frame diagonal, in frame px; it holds while a hand is lost', () => {
  const s = create(), spread = 640 / Math.hypot(W, H) // .436; in uv it would read .354
  hands(s, 0, [0.25, 0.5, 0, 0.9], [0.75, 0.5, 1, 0.9])
  expect(src(s).spread).toBeCloseTo(spread, 6)
  hands(s, 1 / 30, [0.25, 0.2, 0, 0.9]) // R lost, L moves
  expect(s.handL.pts[28]).toBeLessThan(0.45)
  expect(src(s).spread).toBeCloseTo(spread, 6)
})

test('P-SRC1: on loss every value holds, hands and face follow on to 0; the head = its box centre on the stage, its height ÷ the frame height', () => {
  const s = create()
  feed(s, 0, 1, { hands: AT(0.3, 0.6), handed: Uint8Array.of(0), score: Float32Array.of(0.9), world: turned(PINCH, 0), face: FACE, mouth: 0.7 })
  const lit = src(s)
  expect(lit).toMatchObject({ hands: 1, face: 1, handLX: expect.closeTo(0.3, 6), handLY: expect.closeTo(0.4, 6), pinchL: expect.closeTo(0.92, 2), headX: expect.closeTo(0.5, 6), headY: expect.closeTo(0.55, 6), headSize: expect.closeTo(0.3, 6), mouthOpen: 0.7 })
  feed(s, 1, 1, { hands: new Float32Array(0), face: new Float32Array(0) })
  expect(src(s)).toEqual({ ...lit, hands: 0, face: 0 })
})

test('facial movements hold with the last landmarks through a miss and clear with the points switch', () => {
  const s = create()
  const shapes = { mouth: .35, smile: .8, frown: .04, browDown: .1, pucker: .03 }
  feed(s, 0, .5, { face: FACE, ...shapes })
  feed(s, .5, .1, { face: new Float32Array(0) })
  expect(s).toMatchObject(shapes)
  reset(s)
  expect(s).toMatchObject({ mouth: 0, smile: 0, frown: 0, browDown: 0, pucker: 0 })
})

test('T-PT9 (L12, the switch off): reset() idles the 13 values at once, hands and face follow on to 0, the points hold; a hand seen again while on > 0 restarts its filters (no NaN)', () => {
  const s = create(), idle = src(create()) // P-SRC1's idle
  feed(s, 0, 1, { hands: Float32Array.from([...AT(0.3, 0.6), ...AT(0.7, 0.4)]), handed: Uint8Array.of(0, 1), score: Float32Array.of(0.9, 0.9), world: Float32Array.from([...turned(PINCH, 0), ...turned(FIST, 0)]), face: Float32Array.of(0.2, 0.3, 0, 0.4, 0.6, 0), mouth: 0.7 })
  const lit = src(s)
  for (const k of Object.keys(idle)) expect(lit[k], k).not.toBe(idle[k]) // every one of the 15 lit
  reset(s)
  expect(src(s)).toEqual({ ...idle, hands: 1, face: 1 })
  for (let k = 1; k <= 60; k++) tick(s, 1 + k / 60) // > GAP + RAMP
  expect(src(s)).toEqual(idle)
  expect([s.handL.pts[0], s.face.pts[0]]).toEqual([Math.fround(0.3), Math.fround(0.2)]) // pack() fades them in place
  const r = create()
  feed(r, 0, 1, { hands: AT(0.3, 0.6), handed: Uint8Array.of(0), score: Float32Array.of(0.9) })
  reset(r)
  hands(r, 1, [0.6, 0.2, 0, 0.9]) // the switch on again before the fall
  expect([r.handL.on, r.handL.pts[0], r.handL.pts[1]]).toEqual([1, Math.fround(0.6), Math.fround(0.2)])
})

// plan_multicam_cp2 S2.6 (C12c): what camera.ts's air() calls on a warm take; T21's other half is there.
test.each([['lit', 1, [1, 0]], ['mid-ramp', .2, [expect.closeTo(2 / 3, 6), 1]]])('T21: cut() with every slot %s: on 0, dir 0, seen 0 at once, the 15 sources idle, no ramp left', (_, secs, was) => {
  const s = create(), row = () => [s.handL, s.handR, s.face].map((o) => [o.on, o.dir, o.seen])
  feed(s, 0, secs, { hands: Float32Array.from([...AT(0.3, 0.6), ...AT(0.7, 0.4)]), handed: Uint8Array.of(0, 1), score: Float32Array.of(0.9, 0.9), world: Float32Array.from([...turned(PINCH, 0), ...turned(FIST, 0)]), face: FACE, mouth: 0.7 })
  expect(row()).toEqual(Array(3).fill([...was, secs * 30]))
  cut(s)
  expect(row()).toEqual(Array(3).fill([0, 0, 0]))
  expect(src(s)).toEqual(src(create())) // P-SRC1's idle, hands and face too: reset() leaves those two to a ramp
  expect(tick(s, secs + 1)).toBe(false)
  expect(row()).toEqual(Array(3).fill([0, 0, 0]))
})

test('P-ANC1: anchor() = the face box centre and height in camera uv (y down, not mirrored) and the face slot’s on (as fill()’s `face`); it holds after a loss', () => {
  const s = create()
  expect(anchor(s)).toEqual({ x: 0.5, y: 0.5, size: 0, on: 0 }) // no face yet
  feed(s, 0, 1, { face: FACE })
  const lit = anchor(s)
  expect(lit).toEqual({ x: expect.closeTo(0.5, 6), y: expect.closeTo(0.45, 6), size: expect.closeTo(0.3, 6), on: 1 })
  for (let n = 30; n < 60; n++) {
    step(s, { type: 'points', id: n, ms: 0, face: new Float32Array(0) }, n / 30, W, H)
    tick(s, n / 30)
    expect(anchor(s)).toEqual({ ...lit, on: s.face.on })
    expect(src(s).face).toBe(s.face.on)
  }
  expect(s.face.on).toBe(0)
})

// S2.5 (P7 rev 2, _response_h "Textures"; design _g "Rate"): pack(), setEdges(), runBits(). The edge lists are the
// package's own, flat pairs as the worker's `ready` sends them (PP6).
const flat = (c: { start: number; end: number }[]) => Uint16Array.from(c.flatMap((e) => [e.start, e.end]))
const HAND_E = flat(HandLandmarker.HAND_CONNECTIONS), FACE_E = flat(FaceLandmarker.FACE_LANDMARKS_TESSELATION)
/** pack() into fresh zero-filled textures: `hands` 21 × 3, `face` 1024 × 4, RGBA floats. */
function packed(s: PointsState) {
  const hands = new Float32Array(21 * 3 * 4), face = new Float32Array(1024 * 4 * 4)
  pack(s, hands, face)
  return { hands, face }
}
/** The texel at column x, row y of a texture `w` texels wide: [r, g, b, a]. */
const texel = (b: Float32Array, w: number, x: number, y: number) => [...b.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)]
/** ptEdge's address (plan _k): edge e of the edge rows from `row` on, column e % 1024, row `row` + e / 1024. */
const edge = (b: Float32Array, w: number, row: number, e: number) => texel(b, w, e % 1024, row + Math.floor(e / 1024))

test('T-PT12: with the package’s lists (21 hand edges, 2556 face edges) every edge texel holds two point indices < 21 (hands row 2) or < 478 (face rows 1–3, 1024 per row) at ptEdge’s address; before setEdges() every texel is 0', () => {
  expect([HAND_E.length / 2, FACE_E.length / 2]).toEqual([21, 2556])
  const s = create(), before = packed(s)
  expect([...before.hands, ...before.face].every((v) => v === 0)).toBe(true) // no edges yet, no point seen (a 0: off)
  setEdges(s, HAND_E, FACE_E)
  const { hands, face } = packed(s)
  const H = Array.from({ length: 21 }, (_, e) => edge(hands, 21, 2, e)), F = Array.from({ length: 3 * 1024 }, (_, e) => edge(face, 1024, 1, e))
  expect(H.flatMap(([a, b]) => [a, b])).toEqual([...HAND_E])
  expect(F.slice(0, 2556).flatMap(([a, b]) => [a, b])).toEqual([...FACE_E])
  const bad = (list: number[][], n: number) => list.filter(([a, b, z, w]) => ![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < n) || z || w)
  expect(bad(H, 21)).toEqual([])
  expect(bad(F, 478)).toEqual([]) // the 516 texels past the list read edge 0 → 0, in range too
  expect([...hands.subarray(0, 42 * 4), ...face.subarray(0, 1024 * 4)].every((v) => v === 0)).toBe(true) // the point rows: untouched
})

test('T-PT12: pack() gives each point its slot’s x, y, z and a = its on (left hand row 0, right row 1, face row 0); after the last message a follows on down to 0 on every render frame, and the points hold', () => {
  const s = create(), face = Float32Array.from({ length: 478 * 3 }, (_, j) => (j % 3 === 2 ? -0.01 * (1 + (j % 7)) : 0.2 + (j % 601) / 1000))
  const L = { hands: AT(0.3, 0.6), handed: Uint8Array.of(0), score: Float32Array.of(0.9) }
  setEdges(s, HAND_E, FACE_E)
  const check = () => {
    const p = packed(s)
    for (const [b, w, row, o] of [[p.hands, 21, 0, s.handL], [p.hands, 21, 1, s.handR], [p.face, 1024, 0, s.face]] as const) {
      const pts = Array.from({ length: o.pts.length / 3 }, (_, i) => [...o.pts.subarray(3 * i, 3 * i + 3), Math.fround(o.on)])
      expect(pts.map((_, i) => texel(b, w, i, row))).toEqual(pts)
    }
    expect(p.face.subarray(478 * 4, 1024 * 4).every((v) => v === 0)).toBe(true) // face row 0 past the 478 points
    return p
  }
  feed(s, 0, 1, { ...L, face }) // the left hand and the face light; the right hand is never seen
  expect([s.handL.on, s.handR.on, s.face.on]).toEqual([1, 0, 1])
  expect(texel(check().hands, 21, 0, 0)).toEqual([Math.fround(0.3), Math.fround(0.6), 0, 1])
  const fa: number[] = [], la: number[] = []
  for (let n = 30; n < 60; n++) { // the face is lost, the hand still seen: the face's a falls alone
    step(s, { type: 'points', id: n, ms: 0, ...L, face: new Float32Array(0) }, n / 30, W, H)
    tick(s, n / 30)
    fa.push(check().face[3])
  }
  stop(s) // the last message: the lane stops, only render frames follow
  for (let k = 120; k < 180; k++) {
    tick(s, k / 60)
    la.push(check().hands[3])
  }
  for (const a of [fa, la]) expect([a.some((v) => v > 0 && v < 1), a.at(-1)]).toEqual([true, 0]) // a ramp, not a step, to 0
  const off = check() // off: a 0 in every point texel; x, y, z hold
  expect([texel(off.hands, 21, 0, 0), texel(off.face, 1024, 477, 0)]).toEqual([[Math.fround(0.3), Math.fround(0.6), 0, 0], [...face.subarray(1431), 0]])
  step(s, { type: 'points', id: 60, ms: 0, face: FACE }, 2, W, H) // a short face (2 points): the rest of row 0 reads 0, never NaN
  expect(packed(s).face.some((v) => Number.isNaN(v))).toBe(false)
})

test('P-RB1: runBits(), each cell of design _g "Rate", lane frames k 0 … 5: Full runs every needed family on every frame; Light too, but the face beside hands on every 2nd frame (even k)', () => {
  const BOTH = HANDS | FACE_BIT, six = (v: number) => Array<number>(6).fill(v)
  const TABLE: [Profile, number, number[]][] = [
    ['full', 0, six(0)],
    ['full', HANDS, six(HANDS)],
    ['full', FACE_BIT, six(FACE_BIT)],
    ['full', BOTH, six(BOTH)],
    ['light', 0, six(0)],
    ['light', HANDS, six(HANDS)],
    ['light', FACE_BIT, six(FACE_BIT)], // the face alone: every frame
    ['light', BOTH, [BOTH, HANDS, BOTH, HANDS, BOTH, HANDS]],
  ]
  for (const [profile, need, want] of TABLE) expect([0, 1, 2, 3, 4, 5].map((k) => runBits(need, profile, k)), `${profile}, need ${need}`).toEqual(want)
})
