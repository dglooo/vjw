// plan_reaction_hotkeys S2.1: the reactions core (reactions.ts) on a fake 60 fps clock; each test owns its LightGate.
// Matrix T-RK6, T-RK6b (the table, design _b §B1), T-RK2, T-RK2c (rule I-RK1 rev 2, _response_g), T-RK3 (the default
// key). The bound's numbers are literals (0.2 s = 12 frames, 0.5 s = 30 frames, floor 0.39 s): a knob mutant fails too.
import { expect, test } from 'vitest'
import { SOURCE_IDS } from './bind'
import type { LightGate } from './lightGate'
import { create, off, REACT, reset, tick, toggle, type Reaction, type ReactState } from './reactions'

const KEYS: Reaction[] = ['kick', 'bass', 'snare', 'lead'] // Digit1–Digit4
const I = { editing: false, analyser: 'ours' as const }

/** Design _b §B1 typed out, row for row: the ours ids, then the donor-core ids; the vs3 fields. */
const B1 = {
  kick: { src: ['kick', 'kickAccent', 'syn_BassHits', 'syn_OnBeat'], vs3: ['kick'] },
  snare: { src: ['snare', 'syn_MidHits', 'syn_Hits'], vs3: ['onMid'] },
  bass: { src: ['bass', 'sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody', 'syn_BassLevel', 'syn_BassPresence'], vs3: ['sub'] },
  lead: { src: ['mid', 'treb', 'tonal', 'voice', 'band22', 'band27', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence'], vs3: ['mids', 'highs', 'air'] },
}

type Key = Reaction | 'reset'
type Start = { r: Reaction; n: number; dir: number } // n: the frame of the start (60 fps)
/** Frames 0…end at 60 fps; `keys(n)`: the keys of frame n, handled before its tick (after it if `late`). Returns the
 *  starts and, per frame, each g and `rest`. */
function play(end: number, keys: (n: number) => readonly Key[], late = false, s: ReactState = create(), gate: LightGate = { last: -Infinity }) {
  const starts: Start[] = [], rest: boolean[] = [], g = Object.fromEntries(KEYS.map((r) => [r, [] as number[]])) as Record<Reaction, number[]>
  const press = (n: number) => keys(n).forEach((k) => (k === 'reset' ? reset(s) : toggle(s, k)))
  for (let n = 0; n <= end; n++) {
    const was = KEYS.map((r) => s.r[r].at)
    if (!late) press(n)
    tick(s, n / 60, I, gate)
    if (late) press(n)
    for (const [k, r] of KEYS.entries()) if (s.r[r].at !== was[k]) starts.push({ r, n, dir: s.r[r].dir })
    for (const r of KEYS) g[r].push(s.r[r].g)
    rest.push(s.rest)
  }
  return { starts, g, rest }
}

type Run = { i: number; j: number; from: number; to: number }
/** camera/points.test.ts's runsOf and maxRuns (the skeptic's meter), copied: CP2 keeps that file unedited. The runs of
 *  v[i..j]: maximal monotonic stretches (a flat sample does not end one); `i` = the sample before the value moves. */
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
/** The most runs with a swing ≥ 0.1 inside any closed 1 s window (61 frames). */
function maxRuns(v: number[]) {
  let most = 0
  for (let i = 0; i + 60 < v.length; i++) most = Math.max(most, runsOf(v, i, i + 60).filter((r) => Math.abs(r.to - r.from) >= 0.1).length)
  return most
}

test('T-RK6: REACT is design _b §B1 row for row; every src id is a source; no id in two rows; pitch, hats, energy, onset in none', () => {
  expect(REACT).toEqual(B1)
  const ids = Object.values(REACT).flatMap((x) => x.src)
  expect(ids.filter((id) => !SOURCE_IDS.includes(id))).toEqual([])
  expect(ids.length).toBe(new Set(ids).size)
  expect(ids.filter((id) => ['pitch', 'hats', 'energy', 'onset'].includes(id))).toEqual([])
})

test('T-RK6b: the lead row holds the mid-high and high feeds (band22, band27, syn_MidHighLevel, syn_HighLevel) and the rest of §B1’s row', () => {
  expect(REACT.lead).toEqual(B1.lead)
})

test('T-RK2: Digit1 every 125 ms for 10 s: starts ≥ 0.39 s apart, ≤ 2 in any closed 1 s, each ramp whole and monotone', () => {
  const PRESS = new Set(Array.from({ length: 80 }, (_, k) => Math.ceil(k * 7.5))) // 0, 0.125 … 9.875 s: the frame at or after
  const { starts, g } = play(660, (n) => (PRESS.has(n) ? ['kick'] : [])) // 1 s more: the last ramp ends
  expect(starts.length).toBeGreaterThan(10) // the presses do move the gain
  for (const [k, b] of starts.entries()) {
    if (k) expect(b.dir).toBe(-starts[k - 1].dir) // one key: each start turns the sense
    if (k) expect((b.n - starts[k - 1].n) / 60).toBeGreaterThanOrEqual(0.39) // GAP's floor
    expect(starts.filter((c) => c.n >= b.n && c.n <= b.n + 60).length).toBeLessThanOrEqual(2) // closed 1 s
  }
  const runs = runsOf(g.kick)
  expect(runs.length).toBe(starts.length)
  for (const r of runs) {
    expect(Math.abs(r.to - r.from)).toBe(1) // whole: 1 → 0 or 0 → 1, never stopped, never turned
    expect(r.j - r.i).toBeGreaterThanOrEqual(12) // RAMP 0.2 s = 12 frames (a 13th for a float tail)
    expect(r.j - r.i).toBeLessThanOrEqual(13)
  }
})

test('T-RK2c (a): two toggles in one frame start in that frame', () => {
  expect(play(10, (n) => (n === 0 ? ['kick', 'lead'] : [])).starts).toEqual([{ r: 'kick', n: 0, dir: -1 }, { r: 'lead', n: 0, dir: -1 }])
})

test('T-RK2c (b): a toggle one frame after a start waits for the gate, 0.5 s after that start; a waiting fall goes before a waiting rise', () => {
  const keys: Record<number, Key[]> = { 0: ['bass'], 30: ['kick'], 31: ['lead', 'bass'] }
  expect(play(120, (n) => keys[n] ?? []).starts).toEqual([
    { r: 'bass', n: 0, dir: -1 },
    { r: 'kick', n: 30, dir: -1 }, // the gate opens 0.5 s after the bass's start
    { r: 'lead', n: 60, dir: -1 }, // pressed one frame after the kick's start; the falls first (rule 3)
    { r: 'bass', n: 90, dir: 1 }, // the rise waits for the next opening
  ])
})

test.each([
  { order: 'keys, then tick', late: false },
  { order: 'tick, then keys', late: true },
])('T-RK2c (c): the skeptic’s case (_response_g:14), $order: ≤ 3 swings on y = 0.5 + 0.3·g_kick − 0.3·g_lead', ({ late }) => {
  const s = create()
  toggle(s, 'kick') // Digit1 at 0: the clock's origin, before the first frame in both orders
  const keys: Record<number, Key[]> = { 5: ['lead'], 30: ['lead'], 40: ['kick'] } // Digit4 at 0.08 and 0.5, Digit1 at 0.66
  const { starts, g } = play(120, (n) => keys[n] ?? [], late, s)
  expect(maxRuns(g.kick.map((k, n) => 0.5 + 0.3 * k - 0.3 * g.lead[n]))).toBeLessThanOrEqual(3) // the chord rule reads 4
  // Digit4 at 0.5 meets the gate's opening. Before the tick it takes the waiting lead fall back; after it the fall runs
  // alone, then both rises start together at 1.0 and cancel.
  expect(starts).toEqual(late
    ? [{ r: 'kick', n: 0, dir: -1 }, { r: 'lead', n: 30, dir: -1 }, { r: 'kick', n: 60, dir: 1 }, { r: 'lead', n: 60, dir: 1 }]
    : [{ r: 'kick', n: 0, dir: -1 }, { r: 'kick', n: 40, dir: 1 }])
})

test('T-RK3: four muted reactions and one reset: four whole rises start in one frame; reset never starts a fall', () => {
  const s = create()
  toggle(s, 'lead')
  toggle(s, 'kick')
  expect(off(s)).toEqual(['kick', 'lead']) // key order, not press order
  reset(s)
  expect(off(s)).toEqual([])
  const keys: Record<number, Key[]> = { 0: KEYS, 20: ['reset'], 70: ['reset'] } // the second reset finds all four on
  const { starts, g, rest } = play(100, (n) => keys[n] ?? [], false, s)
  expect(starts).toEqual([...KEYS.map((r) => ({ r, n: 0, dir: -1 })), ...KEYS.map((r) => ({ r, n: 30, dir: 1 }))])
  for (const r of KEYS) expect(runsOf(g[r]).map((x) => [x.from, x.to, x.j - x.i >= 12])).toEqual([[1, 0, true], [0, 1, true]])
  expect(rest.every((x, n) => x === KEYS.every((r) => g[r][n] === 1))).toBe(true) // rest = every g is 1
  expect([rest[20], rest[100]]).toEqual([false, true])
})
