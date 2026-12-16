// plan_reaction_hotkeys S2.1–S2.4: the reactions core (reactions.ts) on a fake 60 fps clock; each test owns its LightGate.
// Matrix T-RK6, T-RK6b (the table, design _b §B1), T-RK2, T-RK2b, T-RK2c (rule I-RK1 rev 2, _response_g), T-RK3 (the
// default key), T-RK4, T-RK4b, T-RK4h (the analyser pick, key A C10, the HOLD), T-RK10 (rule 6, editing). The bound's
// numbers are literals (0.2 s = 12 frames, 0.5 s = 30 frames, 1.3 s = 78 frames, floor 0.39 s): a knob mutant fails too.
// S2.3, the funnels: T-RK1, T-RK1e (real boundStep, donorChain, hear(), signal()), T-RK7 (R7), T-RK8 (the two mutes),
// T-RK9 (rule 5). Their expected values come from B1 and HEARD below, never from REACT: a table mutant fails them too.
// S2.4, frame() and the reach: T-RK12, T-RK12e (the real tunnel builder), T-RK1m (the real createMix(), milk-sync C8),
// T-RK6c (limit L1 derived from SYN and REACT, C9).
import { expect, test, vi } from 'vitest'
import { parseSettings, type AudioSettings } from './audio/settings'
import { ZERO_SYNC } from './audio/sync'
import { rng } from './audio/synth'
import { hear, type Vs3Out } from './audio/vs3'
import { gain, SOURCE_IDS, type Binding, type Sources } from './bind'
import { defaults } from './doc'
import { donorChain, SYN } from './fx/syn'
import type { FrameInput } from './frame'
import { boundStep, type Chain } from './gl/post'
import type { LightGate } from './lightGate'
import { createMix } from './milkdrop/levels'
import { apply, create, frame, keyA, off, pick, REACT, reset, tick, toggle, vs3, type Reaction, type ReactState } from './reactions'
import { tunnel } from './scenes/tunnel'
import { signal, type Signal } from './vs3/host'

// gl/engine takes the page's canvas + WebGL at import (as in vs3/host.test.ts), and vs3/host.ts and scenes/tunnel.ts import
// it: the engine is mocked, signal() is real. A fullscreen program's draw records its uniforms (T-RK12e).
const drawn = vi.hoisted(() => [] as Record<string, unknown>[])
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => (u: Record<string, unknown>) => { drawn.push(u) } }))

const KEYS: Reaction[] = ['kick', 'bass', 'snare', 'lead'] // Digit1–Digit4
type Analyser = AudioSettings['analyser']
/** The caller's side of tick: the editor screen, the analyser in force, the mode Off turned off (key A reads it). */
type In = { editing: boolean; analyser: Analyser; resume?: AudioSettings['resume'] }

/** Design _b §B1 typed out, row for row: the ours ids, then the donor-core ids; the vs3 fields. */
const B1 = {
  kick: { src: ['kick', 'kickAccent', 'syn_BassHits', 'syn_OnBeat'], vs3: ['kick'] },
  snare: { src: ['snare', 'syn_MidHits', 'syn_Hits'], vs3: ['onMid'] },
  bass: { src: ['bass', 'sub', 'reese', 'wobble', 'wobbleDepth', 'reeseLevel', 'subBody', 'reeseBody', 'syn_BassLevel', 'syn_BassPresence'], vs3: ['sub'] },
  lead: { src: ['mid', 'treb', 'tonal', 'voice', 'band22', 'band27', 'syn_MidLevel', 'syn_MidHighLevel', 'syn_HighLevel', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence'], vs3: ['mids', 'highs', 'air'] },
}

/** A key: Digit1–Digit4, Backquote ('reset'), Digit8/9/0 as their analyser, key A; or 'edit': the editor opens or closes. */
type Key = Reaction | 'reset' | Analyser | 'A' | 'edit'
type Start = { r: Reaction | Analyser; n: number; dir: number } // n: the frame of the start (60 fps); dir 0: a commit

function press(s: ReactState, k: Key, i: In) {
  if (k === 'reset') reset(s)
  else if (k === 'A') keyA(s, parseSettings({ v: 1, ...i })) // app.ts passes settings.get()
  else if (k === 'edit') i.editing = !i.editing
  else if (k in REACT) toggle(s, k as Reaction)
  else pick(s, k as Analyser)
}

/** Frames 0…end at 60 fps; `keys(n)`: the keys of frame n, pressed before its tick (after it if `late`). Plays the caller
 *  too: a returned analyser is committed into `i`. Returns the starts (ramps and commits) and, per frame, each g and
 *  `rest`. */
function play(end: number, keys: (n: number) => readonly Key[], late = false, s: ReactState = create(), gate: LightGate = { last: -Infinity }, i: In = { editing: false, analyser: 'ours' }) {
  const starts: Start[] = [], rest: boolean[] = [], g = Object.fromEntries(KEYS.map((r) => [r, [] as number[]])) as Record<Reaction, number[]>
  for (let n = 0; n <= end; n++) {
    const was = KEYS.map((r) => s.r[r].at)
    if (!late) for (const k of keys(n)) press(s, k, i)
    const a = tick(s, n / 60, i, gate)
    if (a) i.analyser = a // the caller commits it
    if (late) for (const k of keys(n)) press(s, k, i)
    for (const [k, r] of KEYS.entries()) if (s.r[r].at !== was[k]) starts.push({ r, n, dir: s.r[r].dir })
    if (a) starts.push({ r: a, n, dir: 0 })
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

test('T-RK2b: seeds 1–20, 60 s each, random presses on all 8 keys: one kind per opening, the falls first, no two kinds in one frame', () => {
  const ACTS: Key[] = [...KEYS, 'reset', 'ours', 'donor', 'vs3'] // Digit1–Digit4, Backquote, Digit8, Digit9, Digit0
  /** A ramp of sense `dir` waits: g rests at its start and `want` asks for the other end (editing stays off here). */
  const waits = (s: ReactState, dir: number) => KEYS.some((r) => !s.r[r].dir && s.r[r].g === (dir < 0 ? 1 : 0) && s.r[r].want === dir > 0)
  const bad: string[] = []
  let contested = 0 // starts with another kind still waiting after them: the order was really chosen
  for (let seed = 1; seed <= 20; seed++) {
    const rand = rng(seed), s = create(), gate = { last: -Infinity }, i: In = { editing: false, analyser: 'ours' }
    let last = -Infinity // the frame of the last start
    for (let n = 0; n <= 3600; n++) {
      while (rand() < 0.08) press(s, ACTS[Math.floor(rand() * 8)], i)
      const a = tick(s, n / 60, i, gate)
      if (a) i.analyser = a
      const fell = KEYS.some((r) => s.r[r].at === n / 60 && s.r[r].dir < 0), rose = KEYS.some((r) => s.r[r].at === n / 60 && s.r[r].dir > 0)
      const kinds = [fell, a !== null, rose].filter(Boolean).length
      if (!kinds) continue
      if (kinds > 1) bad.push(`seed ${seed} frame ${n}: two kinds start`)
      if (n - last < 30) bad.push(`seed ${seed} frame ${n}: a second start inside one opening`)
      if ((a || rose) && waits(s, -1)) bad.push(`seed ${seed} frame ${n}: a fall still waits`)
      if (rose && s.pick) bad.push(`seed ${seed} frame ${n}: the pick still waits`)
      if ((fell && (waits(s, 1) || s.pick)) || (a && waits(s, 1))) contested++
      last = n
    }
  }
  expect(bad).toEqual([])
  expect(contested).toBeGreaterThan(100)
})

test('T-RK4 (a): the last pick wins: Digit0 at 0, Digit9 at 0.1 s, the gate closed until 0.5 s: vs2 commits at the opening, alone', () => {
  const keys: Record<number, Key[]> = { 0: ['vs3'], 6: ['donor'] }
  expect(play(90, (n) => keys[n] ?? [], false, create(), { last: 0 }).starts).toEqual([{ r: 'donor', n: 30, dir: 0 }])
})

test('T-RK4 (b): a pick of the analyser in force spends no opening: Digit8 on ours at 0, Digit1 at the next frame starts at once', () => {
  const keys: Record<number, Key[]> = { 0: ['ours'], 1: ['kick'] }
  expect(play(10, (n) => keys[n] ?? []).starts).toEqual([{ r: 'kick', n: 1, dir: -1 }])
})

test('T-RK4 (c): Digit9, Digit0, Digit8 in turn every 125 ms for 10 s: each commit is the last pick, ≥ 0.5 s apart, ≤ 2 in any closed 1 s', () => {
  const PRESS = Array.from({ length: 80 }, (_, k) => Math.ceil(k * 7.5)), A: Analyser[] = ['donor', 'vs3', 'ours']
  const { starts } = play(660, (n) => (PRESS.includes(n) ? [A[PRESS.indexOf(n) % 3]] : []))
  expect(starts.length).toBeGreaterThan(4) // the picks do commit
  for (const [k, b] of starts.entries()) {
    expect(b).toEqual({ r: A[PRESS.findLastIndex((f) => f <= b.n) % 3], n: b.n, dir: 0 }) // a commit, of the last pick
    if (k) expect(b.n - starts[k - 1].n).toBeGreaterThanOrEqual(30)
    expect(starts.filter((c) => c.n >= b.n && c.n <= b.n + 60).length).toBeLessThanOrEqual(2) // closed 1 s
  }
})

test.each<{ name: string; i: Omit<In, 'editing'>; a: number[]; commits: Start[] }>([ // a: key A's frames; the gate is closed until 0.5 s
  { name: '(1) ours in force, A at 0 and 0.1 s', i: { analyser: 'ours', resume: 'vs3' }, a: [0, 6], commits: [] }, // resume: an older Off's, stale
  { name: '(2) ours in force, A once', i: { analyser: 'ours' }, a: [0], commits: [{ r: 'off', n: 30, dir: 0 }] },
  { name: '(3) Off in force with resume vs2, A at 0 and 0.1 s', i: { analyser: 'off', resume: 'donor' }, a: [0, 6], commits: [] },
])('T-RK4b: key A against the pending pick (C10), the real toggleAnalysis: $name', ({ i, a, commits }) => {
  expect(play(90, (n) => (a.includes(n) ? ['A'] : []), false, create(), { last: 0 }, { editing: false, ...i }).starts).toEqual(commits)
})

test('T-RK4h: after a commit to or from vs3 the next start comes 1.3 s later (GAP + HOLD); after any other commit, GAP', () => {
  const keys: Record<number, Key[]> = { 0: ['donor'], 1: ['vs3'], 31: ['ours'], 109: ['kick'] }
  expect(play(240, (n) => keys[n] ?? []).starts).toEqual([
    { r: 'donor', n: 0, dir: 0 }, // ours → vs2: GAP alone
    { r: 'vs3', n: 30, dir: 0 }, // 0.5 s later; vs2 → vs3 turns vs3 on
    { r: 'ours', n: 108, dir: 0 }, // 1.3 s later; vs3 → ours turns it off
    { r: 'kick', n: 186, dir: -1 }, // 1.3 s later
  ])
})

test('T-RK10: while editing every muted reaction returns to g 1 through the gate, want kept; after editing each is back at g 0 within RAMP + one frame', () => {
  const s = create()
  const keys: Record<number, Key[]> = { 0: KEYS, 20: ['edit'], 90: ['edit'] } // the editor opens at a closed gate, closes at an open one
  const { starts, g } = play(120, (n) => keys[n] ?? [], false, s)
  expect(starts).toEqual([[0, -1], [30, 1], [90, -1]].flatMap(([n, dir]) => KEYS.map((r) => ({ r, n, dir }))))
  for (const r of KEYS) expect([g[r][29], g[r][89], g[r][90 + 13]]).toEqual([0, 1, 0]) // muted, on while editing, muted again
  expect(off(s)).toEqual(KEYS) // `want` never moved
})

// ---- S2.3: the funnels apply() and vs3()

/** The reactions `rs` muted, their ramps whole (g 0, rest false): the public path, a toggle and two ticks. */
function muted(...rs: Reaction[]) {
  const s = create(), i: In = { editing: false, analyser: 'ours' }, gate = { last: -Infinity }
  for (const r of rs) toggle(s, r)
  tick(s, 0, i, gate) // the falls start
  tick(s, 1, i, gate) // 1 s on, each ramp is whole
  return s
}
/** Reaction `r` at gain `g`, as a ramp passes through it. */
function at(r: Reaction, g: number) {
  const s = create()
  s.r[r].g = g
  s.rest = g === 1
  return s
}
/** `x` that counts every write to it, a write of the same value too. */
function watched<T extends object>(x: T) {
  const writes: PropertyKey[] = []
  return { x: new Proxy(x, { set: (t, k, v) => { writes.push(k); return Reflect.set(t, k, v) } }), writes }
}

/** A frame's sources: every id the app fills, each at its own level (> 0), but one id of each row, which this frame did not fill. */
const GONE = ['kickAccent', 'reese', 'syn_Hits', 'voice']
const SRC: Sources = Object.fromEntries(SOURCE_IDS.filter((id) => !GONE.includes(id)).map((id, n) => [id, 0.05 + n / 1000]))
/** The vs3 core's signal, each field at its own level. */
const V: Vs3Out = { kick: 0.9, onKick: 0.8, onMid: 0.7, onHigh: 0.6, sub: 0.5, mids: 0.4, highs: 0.3, air: 0.2, energy: 0.1, bands: new Float32Array(8), specHi: new Float32Array(192) }
/** The host's Signal fields that go quiet with each reaction (the kick's hit and its rise; onMid's rise feeds onHigh too). */
const HEARD = { kick: ['kick', 'onKick'], bass: ['sub'], snare: ['onMid', 'onHigh'], lead: ['mids', 'highs', 'air'] } as const
/** A bound input on the kick row as live.ts builds it: ours reads `kick`, its donor chain `syn_BassHits`. min .25 tells a floor from a 0. */
const KICK_IN: Binding = { source: 'kick', amount: 1, attack: 0, release: 0, min: 0.25, max: 0.75 }
/** One frame of that input through the real boundStep at mix `w`, each chain on its own fresh state. */
function bound(src: Sources, w: number) {
  const x: Chain & { donor: Chain } = { b: KICK_IN, state: { y: 0 }, donor: { b: donorChain('syn_BassHits', KICK_IN)!, state: { y: 0 } } }
  return boundStep(x, src, w, [], 1 / 60, 0)
}

test.each(KEYS)('T-RK1: %s at g 0: its src ids and vs3 fields read 0, every other value is bit-equal, no key appears', (r) => {
  const s = muted(r), out = { ...SRC }, o: Vs3Out = { ...V, kick: -1, energy: -1 } // o: last frame's copy, refilled
  expect(apply(s, out)).toBe(out)
  expect(out).toEqual({ ...SRC, ...Object.fromEntries(B1[r].src.filter((id) => id in SRC).map((id) => [id, 0])) })
  expect(Object.keys(out)).toEqual(Object.keys(SRC)) // the id this frame did not fill stays absent (Object.hasOwn)
  expect(vs3(s, V, o)).toBe(o)
  expect(o).toEqual({ ...V, ...Object.fromEntries(B1[r].vs3.map((f) => [f, 0])) })
  expect(o.bands).toBe(V.bands) // shared, not copied (design _c C1)
  expect(o.specHi).toBe(V.specHi)
})

test.each([0, 0.5, 1])('T-RK1e: a kick-row binding through boundStep and its donorChain at mix w %s: g 0 reads its minimum, a falling g never raises it', (w) => {
  const y = (g: number) => bound(apply(at('kick', g), { kick: 0.8, syn_BassHits: 0.6 }), w)
  expect(y(0)).toBe(KICK_IN.min)
  expect(y(1)).toBeGreaterThan(y(0.5)) // a ramp, not a switch
  expect(y(0.5)).toBeGreaterThan(y(0))
  let prev = y(1)
  for (let n = 1; n <= 100; n++) {
    const x = y(1 - n / 100)
    expect(x).toBeLessThanOrEqual(prev)
    prev = x
  }
})

test.each(KEYS)('T-RK1e: %s at g 0: hear() on vs3()’s output and the host’s signal() read its level as 0, the rest as unmuted', (r) => {
  const heard = (s: ReactState) => {
    const v = vs3(s, V, { ...V }), h = hear(SRC, v, {})
    return signal(SRC, h.kick, 0, {} as Signal, h.snare, 0, v) // the ⚡ hit and mid inputs, bound to hear()'s kick and snare
  }
  expect(heard(muted(r))).toEqual({ ...heard(create()), ...Object.fromEntries(HEARD[r].map((f) => [f, 0])) })
})

test('T-RK7: with no press apply writes nothing and vs3 returns v itself; boundStep reads the same sources bit for bit', () => {
  const s = create(), a = watched({ ...SRC }), o = watched({ ...V })
  expect(apply(s, a.x)).toBe(a.x)
  expect(vs3(s, V, o.x)).toBe(V) // not a copy of it
  expect([a.writes, o.writes]).toEqual([[], []])
  for (const w of [0, 0.5, 1]) expect(bound(apply(s, { ...SRC }), w)).toBe(bound(SRC, w))
})

test('T-RK8: gain()’s mute and a reaction multiply: either one alone reads 0, both off the value; no call of the module writes the settings', () => {
  const frozen = (mute: string[]) => {
    const st = parseSettings({ v: 1, mute })
    Object.freeze(st.mute) // a write to the settings throws
    Object.freeze(st.sens)
    return Object.freeze(st)
  }
  const [M, NO] = [frozen(['kick']), frozen([])]
  const read = (st: AudioSettings, s: ReactState) => apply(s, gain({ kick: 0.8 }, st)).kick // gain() first, then the funnel
  expect([read(M, muted('kick')), read(M, create()), read(NO, muted('kick')), read(NO, create())]).toEqual([0, 0, 0, 0.8])
  const s = muted('kick', 'lead')
  reset(s)
  keyA(s, M)
  expect(M.mute).toEqual(['kick'])
})

test('T-RK9: with the analyser Off a muted reaction scales nothing (rule 5), its g held at 0; back on, it scales again', () => {
  const s = muted('kick', 'lead'), i: In = { editing: false, analyser: 'off' }, gate = { last: -Infinity }
  tick(s, 2, i, gate)
  expect([s.r.kick.g, s.r.lead.g, s.rest]).toEqual([0, 0, true]) // the gains held, only `rest` follows Off
  expect(apply(s, { ...SRC })).toEqual(SRC) // every id identical
  expect(vs3(s, V, { ...V })).toBe(V)
  i.analyser = 'ours'
  tick(s, 3, i, gate)
  expect(apply(s, { ...SRC }).kick).toBe(0) // the control: the same state mutes with the analyser on
})

// ---- S2.4: frame() (D4) and the reach contracts

/** A frame as app.ts's `f`: every level its own value (> 0), the shared things their own objects. */
const F: FrameInput = {
  energy: { bands: new Float32Array(32).fill(0.25), level: { bass: 1.7, mid: 1.3, treb: 0.9 }, att: { bass: 1.2, mid: 0.8, treb: 1.1 } },
  onsets: [{ t: 1.5, strength: 0.6 }], lastOnset: { t: 1.5, strength: 0.6 }, audioNow: 2, sync: { bpm: 174, beat: 3.25, bar: 0.8, confidence: 0.9 },
  time: 3, dt: 1 / 60, width: 1920, height: 1080,
}
/** The caller's own `out`: its own energy, level and att objects (-1: not yet written), kept across frames as app.ts keeps `heard`. */
const own = (): FrameInput => ({ ...F, energy: { bands: F.energy.bands, level: { bass: -1, mid: -1, treb: -1 }, att: { bass: -1, mid: -1, treb: -1 } } })
/** The band levels each key scales. The kick and the snare keys reach no native's level: the onset reads stay out. */
const SCALED: Record<Reaction, readonly string[]> = { kick: [], bass: ['bass'], snare: [], lead: ['mid', 'treb'] }

test.each(KEYS.flatMap((r) => [0, 0.5].map((g) => ({ r, g }))))('T-RK12: $r at g $g: its level and att scale, every other value is bit-equal, the shared things keep their reference, f is not written', ({ r, g }) => {
  const f0 = structuredClone(F), out = own(), mine = [out, out.energy, out.energy.level, out.energy.att]
  const got = frame(at(r, g), F, out)
  expect([got, got.energy, got.energy.level, got.energy.att].map((x, n) => x === mine[n])).toEqual([true, true, true, true]) // the caller's objects, nothing allocated
  for (const k of ['level', 'att'] as const)
    for (const b of ['bass', 'mid', 'treb'] as const) expect(got.energy[k][b], `${k}.${b}`).toBe(SCALED[r].includes(b) ? F.energy[k][b] * g : F.energy[k][b])
  expect([got.energy.bands === F.energy.bands, got.onsets === F.onsets, got.lastOnset === F.lastOnset, got.sync === F.sync]).toEqual([true, true, true, true]) // shared, not copied
  expect({ ...got, energy: 0 }).toEqual({ ...F, energy: 0 }) // time, dt, width, height, audioNow
  expect(F).toEqual(f0) // f stays as it was: `out` is where the muted levels live
})

test('T-RK12 (rest): with no press, or the analyser Off, frame() returns f itself and writes nothing (R7, rule 5)', () => {
  const out = own()
  expect(frame(create(), F, out)).toBe(F)
  const s = muted('bass', 'lead'), i: In = { editing: false, analyser: 'off' }
  tick(s, 2, i, { last: -Infinity })
  expect([s.r.bass.g, s.rest]).toEqual([0, true]) // the gain held at 0, the funnels rest
  expect(frame(s, F, out)).toBe(F)
  expect(out).toEqual(own()) // not written
  i.analyser = 'ours'
  tick(s, 3, i, { last: -Infinity })
  expect(frame(s, F, out)).toBe(out) // the control: the same state scales with the analyser on
})

test('T-RK12e: tunnel’s real uniforms from the scaled frame: uBass 0 at g(bass) 0, uTreb 0 at g(lead) 0, the raw frame reads both', () => {
  const draw = tunnel.create({} as WebGL2RenderingContext).draw
  const probe = (f: FrameInput) => {
    drawn.length = 0
    draw(f, defaults(tunnel))
    return drawn[0]
  }
  expect(probe(F)).toMatchObject({ uBass: F.energy.att.bass, uTreb: F.energy.level.treb }) // the control: att.bass and level.treb, as the scene reads them
  expect(probe(frame(muted('bass'), F, own()))).toMatchObject({ uBass: 0, uTreb: F.energy.level.treb })
  expect(probe(frame(muted('lead'), F, own()))).toMatchObject({ uBass: F.energy.att.bass, uTreb: 0 })
})

/** The real createMix()'s `val` after one frame of `src` at sync 1: apply() lays it over zeros (Butterchurn's own levels, here nothing). */
function milk(src: Sources) {
  const m = createMix(), l = { val: new Float32Array(3), att: new Float32Array(3) }
  m.frame(src, 1, 1 / 60, 0.5)
  m.apply(l)
  return l.val
}
/** A frame's sources, the five that levels.ts reads each at its own level (reese too: SRC leaves it out). HIT 1.9 and BODY 0.6 below are its knobs. */
const MILK = { ...SRC, kick: 0.8, sub: 0.5, reese: 0.3, snare: 0.7, hats: 0.4 }

test.each<{ r: Reaction; fall: number[] }>([
  { r: 'kick', fall: [1.9 * 0.8, 0, 0] }, // val[0] ← HIT × kick
  { r: 'bass', fall: [0.6 * 0.5, 0, 0] }, // val[0] ← BODY × max(sub, reese): the bass key mutes both, so the 0.5 of sub goes
  { r: 'snare', fall: [0, 1.9 * 0.7, 0] }, // val[1] ← HIT × snare
  { r: 'lead', fall: [0, 0, 0] }, // no preset level
])('T-RK1m: the real createMix(): $r at g 0 lowers val by $fall, within 1e-6 (milk-sync, C8); val[2] (hats) answers no key', ({ r, fall }) => {
  const was = milk(MILK), now = milk(apply(muted(r), { ...MILK }))
  for (const i of [0, 1, 2]) expect(Math.abs(was[i] - now[i] - fall[i]), `val[${i}]`).toBeLessThanOrEqual(1e-6)
})

test('T-RK6c: limit L1, derived: the SYN names whose ours feed sits in another REACT row than the name are exactly the 6 of C9', () => {
  const row = (id: string) => KEYS.find((k) => REACT[k].src.includes(id)) ?? 'none'
  /** The ours feed of a SYN name: a binding's source, or the ids its raw reads from a Sources that records every read. */
  const feeds = (m: (typeof SYN)[string]): string[] => {
    if ('source' in m) return [m.source]
    const read: string[] = []
    if ('raw' in m) m.raw({ sync: ZERO_SYNC } as FrameInput, new Proxy<Sources>({}, { get: (_, k) => (typeof k === 'string' && read.push(k), 0) }))
    return read
  }
  const L1 = ['syn_Level', 'syn_MidLevel', 'syn_MidPresence', 'syn_MidHighPresence', 'syn_HighPresence', 'syn_BassExpoCurve']
  const differ = Object.entries(SYN).filter(([name, m]) => feeds(m).some((id) => row(id) !== row(name))).map(([name]) => name)
  expect(differ.sort()).toEqual(L1.sort())
})
