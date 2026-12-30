import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { rng } from '../audio/synth'
import { ZERO_SYNC, type Sync } from '../audio/sync'
import { admitOnset, admitTake, flashGate, held } from '../gl/post'
import { lightFrame, type LightGate, type Step } from '../lightGate'
import { faceCutsMotion } from '../scenes/faceCutsMotion'
import { store } from '../store'
import { allOff, angleState, fallback, HOLD_AHEAD, parseAngles, press, setAngle, setList, setMain, setSource, setTiming, startAngles, stepTake, stored, TAKE_GAP, takeAngle, takeMain, takeNextAngle, takeStep, type Angle, type AngleList, type Pending, type TakeIn, type Timing } from './angles'
import type { SourceRef, View } from './camera'
import { stepSwitch, type Switch } from './overlay'
import * as points from './points'

// The engine takes the page's canvas at import. camera.ts as takeStep needs it: `cold` sources are not warm, `says` holds any
// other status, and a take does to the light what the real one does (camera.test.ts): the gate, a new generation, no points,
// and it ends the hold; or nothing while it fails. `playing` is on air. A closed source has no status. An open answers when told.
const airs: { key: string; view: View; t: number }[] = [], cold = new Set<string>(), faces = points.create()
const says = new Map<string, ReturnType<typeof status> | null>(), closed: string[] = []
const opens: { key: string; answer(fail?: string): Promise<void> }[] = []
let fails = false, generation = 1, hold = false, opened = 0, playing = ''
vi.mock('../gl/engine', () => ({ VS: '', program: () => null, draw: () => {}, setStageOverlay: () => {} }))
vi.mock('./camera', async (real: () => Promise<object>) => ({
  ...(await real()),
  sourceStatus: (key: string) => (says.has(key) ? says.get(key) : status(cold.has(key) ? 'stalled' : 'warm')),
  cam: { get live() { return !!playing } },
  get video() { return playing },
  sourceVideo: (key: string) => key,
  closeSource: (key: string) => void (closed.push(key), says.set(key, null), playing = playing === key ? '' : playing),
  holdAir: (on = true) => void (hold = on),
  resetStream: () => void (playing = ''),
  async selectCamera() { // Off
    playing = ''
    for (const key of says.keys()) says.set(key, null)
  },
  openSource(ref: SourceRef) {
    opened++
    const key = ref.kind === 'device' ? ref.id : 'file'
    if (key === 'file' && playing === key) playing = '' // the clip before it closes
    says.set(key, status('opening'))
    return new Promise((done) => opens.push({ key, async answer(fail) {
      says.set(key, status(fail ? 'ended' : 'warm', fail))
      done(fail ? null : key)
      await 0
    } }))
  },
  air(key: string, view: View, { t, gate }: { t: number; gate: LightGate } = { t: NaN, gate: { last: 0 } }) { // no light: a cold change
    airs.push({ key, view, t })
    if (fails) return false
    hold = false
    playing = key
    generation++
    points.cut(faces)
    gate.last = t
    return true
  },
}))
beforeEach(() => {
  says.clear()
  cold.clear()
  closed.length = opens.length = 0
  hold = fails = false
  playing = ''
})
afterEach(() => vi.unstubAllGlobals())

const angle = (id: string, p: Partial<Angle> = {}): Angle => ({
  name: '', source: { kind: 'device', id, label: `Camera ${id}` }, enabled: true, crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true, ...p,
})
const clip = angle('', { source: { kind: 'file', name: 'crowd.mp4' }, mirror: false })
const list = (...angles: Angle[]): AngleList => ({ v: 1, angles, main: 0, timing: 'now' })
const status = (state: 'opening' | 'warm' | 'stalled' | 'ended', fail: string | null = null) => ({ state, fail, starve: 0, muted: false })

// What Start does with one camera, saved before the list existed.
const ONE = list(angle('dj', { source: { kind: 'device', id: 'dj', label: '' } }))

test('T01, parseAngles: a stored list comes back as it was', () => {
  const full: AngleList = {
    v: 1, main: 3, timing: 'bar',
    angles: [
      angle('dj', { name: 'Диджей' }),
      angle('dj', { name: 'Руки', crop: { zoom: 4, panX: -1, panY: 1 }, mask: { edge: -1, softness: .01 } }), // the same device, the ends of the ranges
      angle('hall', { enabled: false, mirror: false }),
      angle('', { source: null }),
    ],
  }
  for (const l of [full, list(), ONE]) expect(parseAngles(JSON.stringify(l), 'old')).toEqual(l)
})

test('T01, parseAngles: without a list the saved camera is the one angle, on and main', () => {
  expect(parseAngles(null, 'dj')).toEqual(ONE)
  expect(parseAngles(null, null)).toEqual(list())
  expect(parseAngles(null, '')).toEqual(list()) // no camera has an empty id
})

const good = list(angle('a'), angle('b'))
const withAngle = (p: object) => JSON.stringify({ ...good, angles: [angle('a'), { ...angle('b'), ...p }] })
test.each([
  ['an empty text', ''],
  ['a cut file', JSON.stringify(good).slice(0, -9)],
  ['not a list', '42'],
  ['a null', 'null'],
  ['an array', JSON.stringify([good])],
  ['another version', '{"v":2}'],
  ['another version of a full list', JSON.stringify({ ...good, v: 2 })],
  ['no angles', JSON.stringify({ v: 1, main: 0, timing: 'now' })],
  ['5 angles', JSON.stringify(list(...['a', 'b', 'c', 'd', 'e'].map((id) => angle(id))))],
  ['an empty slot', JSON.stringify({ ...good, angles: [angle('a'), null] })],
  ['main past the end', JSON.stringify({ ...good, main: 2 })],
  ['main below 0', JSON.stringify({ ...good, main: -1 })],
  ['main between two', JSON.stringify({ ...good, main: .5 })],
  ['main as text', JSON.stringify({ ...good, main: '1' })],
  ['main of an empty list', JSON.stringify({ ...list(), main: 1 })],
  ['no timing', JSON.stringify({ ...good, timing: undefined })],
  ['a timing that is none', JSON.stringify({ ...good, timing: 'toString' })],
  ['a name that is no text', withAngle({ name: 7 })],
  ['enabled as text', withAngle({ enabled: 'false' })], // it would open a camera nobody enabled
  ['mirror missing', withAngle({ mirror: undefined })],
  ['no source field', withAngle({ source: undefined })],
  ['a source of no kind', withAngle({ source: { kind: 'ndi', id: 'x', label: '' } })],
  ['a device without an id', withAngle({ source: { kind: 'device', id: '', label: '' } })],
  ['a device without a label', withAngle({ source: { kind: 'device', id: 'x' } })],
  ['a file without a name', withAngle({ source: { kind: 'file' } })],
  ['no crop', withAngle({ crop: null })],
  ['zoom below 1', withAngle({ crop: { zoom: .99, panX: 0, panY: 0 } })],
  ['zoom past 4', withAngle({ crop: { zoom: 4.01, panX: 0, panY: 0 } })],
  ['zoom past any number', withAngle({}).replaceAll('"zoom":1', '"zoom":1e999')],
  ['pan past the edge', withAngle({ crop: { zoom: 2, panX: 0, panY: -1.01 } })],
  ['pan missing', withAngle({ crop: { zoom: 2, panY: 0 } })],
  ['mask as null', withAngle({ mask: null })],
  ['mask past its range', withAngle({ mask: { edge: 0, softness: 0 } })],
])('T01, parseAngles: %s → the saved camera', (_what, raw) => {
  expect(parseAngles(raw, 'dj')).toEqual(ONE)
  expect(parseAngles(raw, null)).toEqual(list())
})

test('T01, parseAngles: after a reload a camera that is gone and a file read missing', () => {
  const l = parseAngles(JSON.stringify(stored(list(angle('gone'), clip))), null)
  expect(l.angles.map((a) => angleState(a, ['dj'], null))).toEqual(['missing', 'missing'])
  expect(angleState(l.angles[0], ['dj'], status('ended', 'OverconstrainedError'))).toBe('missing') // what opening it answers
  expect(angleState(clip, ['dj'], null)).toBe('missing')
})

test('angleState: off, the source as it runs, and why it does not', () => {
  const dj = angle('dj')
  const read = (a: Angle, ids: string[], ...s: Parameters<typeof status>) => angleState(a, ids, status(...s))
  for (const s of ['opening', 'warm', 'stalled'] as const) {
    expect([read(dj, ['dj'], s), read(clip, [], s)]).toEqual([s, s])
    expect(read(dj, [], s)).toBe(s) // the device list is empty until a camera is allowed, also under one that plays
    expect(read({ ...dj, enabled: false }, ['dj'], s)).toBe('off') // another angle holds the device open
  }
  expect(angleState(dj, ['dj'], { ...status('stalled'), starve: Infinity })).toBe('opening') // open, its first picture is on the way
  expect([read(dj, ['dj'], 'ended', 'NotReadableError'), read(clip, [], 'ended', 'NotSupportedError')]).toEqual(['failed', 'failed'])
  expect([read(dj, ['dj'], 'ended'), read(clip, [], 'ended')]).toEqual(['missing', 'failed']) // unplugged; a clip that broke
  expect(angleState(angle('', { source: null }), [], null)).toBe('missing')
})

test('T04, fallback: to a warm main or to nothing, never to another angle', () => {
  const l = list(angle('a'), angle('b'), angle('c')), warm = (...on: number[]) => (i: number) => on.includes(i)
  expect(fallback(l, 2, true, warm(1))).toBe('off') // main is cold and angle 2 is warm
  expect(fallback(l, 2, true, warm(0, 1))).toBe(0)
  expect(fallback({ ...l, main: 1 }, 2, true, warm(0, 1))).toBe(1)
  expect(fallback(l, 0, true, warm(0, 1, 2))).toBe('off') // main itself is on air and lost
  expect(fallback(l, 2, true, warm())).toBe('off')
  expect(fallback(l, 2, false, warm(0, 1))).toBeNull() // the angle on air is fine
  expect(fallback(l, 0, false, warm())).toBeNull()
})

test('T19, storage: a file never gets into it, and nothing else changes', () => {
  const l: AngleList = { v: 1, angles: [clip, angle('b', { crop: { zoom: 2, panX: .5, panY: 0 } }), clip], main: 1, timing: 'beat' }
  const before = structuredClone(l)
  expect(stored(l)).toEqual({ ...l, angles: [{ ...clip, source: null }, l.angles[1], { ...clip, source: null }] })
  expect(JSON.stringify(stored(l))).not.toMatch(/file|crowd/)
  expect(l).toEqual(before) // the list in use keeps its clips
  expect(parseAngles(JSON.stringify(stored(l)), null)).toEqual(stored(l))
})

// ---- S4.2, the take
const sync = (bpm: number, beat: number, downbeat = 0): Sync => ({ bpm, beat, bar: (beat - downbeat) / 4, confidence: 1 })
const input = (p: Partial<TakeIn> = {}): TakeIn =>
  ({ t: 600, sync: sync(174, 41.3), timing: 'beat', air: 0, warm: () => true, last: -Infinity, admit: () => true, ...p })
const P: Pending = { angle: 2, beat: 41, bar: 10, forced: false } // pressed on that grid
const NONE = { pending: null, commit: null, hold: false, refused: false }
const DT = 1 / 59.94 // s, a display's frame; at 60 a frame falls on a line, or on the gate's .4 s, to the last bit

/** The frames after a press at `from`, up to the cut, as takeStep runs them (S4.3): `others` move light first, the gate is
 *  read before the hold's write (N3), a cut writes it. `asked` = the calls of admit() in the frame. */
function frames(from: number, timing: Timing, grid: (t: number) => Sync, o: { others?: Step; flash?: (t: number) => boolean; last?: number } = {}) {
  const gate = { last: o.last ?? -Infinity }, out = []
  let p = press(null, 2, { sync: grid(from), air: 0 })
  for (let k = 0; p && k < 600; k++) {
    const t = from + k * DT
    let asked = 0
    o.others?.(t, gate)
    const r = stepTake(p, input({ t, timing, sync: grid(t), last: gate.last, admit: () => (asked++, o.flash?.(t) ?? true) }))
    if (r.hold) gate.last = Math.max(gate.last, t - TAKE_GAP)
    if (r.commit !== null) gate.last = t
    p = r.pending
    out.push({ t, asked, ...r })
  }
  return out
}
/** What is wrong with a run that must cut to angle 2 on the first frame from `line` on, and wait until then. */
const wrong = (run: ReturnType<typeof frames>, line: number) =>
  run.filter((r) => (r.t < line ? r.commit !== null || r.pending?.angle !== 2 : r.commit !== 2 || r.t >= line + DT) || r.refused || r.asked > 1)

const T0 = 600.0031 // beat 8, a bar line, off the frames
test.each([[174, 'beat', 1], [128, 'beat', 1], [174, 'bar', 4], [128, 'bar', 4]] as const)(
  'T02, stepTake: at %i BPM a %s take cuts on the first frame of its line, not on the press', (bpm, timing, beats) => {
    const period = (beats * 60) / bpm
    for (let x = .01; x < 1; x += .03) {
      const run = frames(T0 + x * period, timing, (t) => sync(bpm, 8 + ((t - T0) * bpm) / 60))
      expect(wrong(run, T0 + period)).toEqual([])
      expect(run.at(-1)!.commit).toBe(2)
    }
  })

test('T02, stepTake: now, a failover and no grid wait for no line, only for the gate, and hold it from the press', () => {
  const cases: [Pending, Partial<TakeIn>][] = [
    [P, { timing: 'now' }], [{ ...P, forced: true }, { timing: 'bar' }],
    [P, { timing: 'beat', sync: sync(0, 0) }], [{ ...P, beat: 0, bar: 0 }, { timing: 'bar', sync: sync(0, 0) }],
  ]
  for (const [p, i] of cases) {
    expect(stepTake(p, input(i))).toEqual({ ...NONE, commit: 2, hold: true })
    expect(stepTake(p, input({ ...i, last: 599.7 }))).toMatchObject({ pending: { angle: 2, forced: p.forced }, commit: null, hold: true, refused: false })
  }
})

test('T02, press and stepTake: the last press wins, one for the angle on air takes it back', () => {
  const i = { sync: sync(174, 41.3), air: 0 }
  expect(press(null, 2, i)).toEqual(P)
  expect(press({ ...P, angle: 1 }, 2, i)).toEqual(P)
  expect(press({ ...P, angle: 0, forced: true }, 2, { ...i, air: 3 })).toEqual(P) // also over a failover (M3)
  expect(press({ angle: 2, beat: 9, bar: 9, forced: true }, 2, i)).toEqual({ ...P, forced: true }) // one to that very angle goes on
  expect([press(P, 0, i), press(null, 0, i)]).toEqual([null, null])
  expect(stepTake(null, input({ timing: 'now' }))).toEqual(NONE)
  expect(stepTake(press(P, 0, { ...i, air: 3 }), input({ timing: 'now', air: 3 })).commit).toBe(0) // main, angle 0
  expect(stepTake({ ...P, angle: 0 }, input({ timing: 'now' })).commit).toBe(0) // on air already: a view edit (S6.2)
})

test('T02, stepTake: a target is refused when it is not warm on its line, and only there', () => {
  let asked = 0
  const cold = { warm: (i: number) => i !== 2, admit: () => (asked++, true) }, line = sync(174, 42.01)
  expect(stepTake(P, input(cold))).toMatchObject({ pending: P, refused: false }) // cold while it waits: it may still warm up
  for (const i of [{ sync: line }, { timing: 'now' }, { sync: sync(0, 0) }] as const)
    expect(stepTake(P, input({ ...cold, ...i }))).toEqual({ ...NONE, refused: true })
  expect(stepTake({ ...P, forced: true }, input(cold))).toEqual({ ...NONE, refused: true })
  expect(asked).toBe(0)
  expect(stepTake(P, input({ sync: line })).commit).toBe(2)
})

test('T02, stepTake: the flash is asked for last; without it a take waits one line', () => {
  let asked = 0
  const no = (beat: number, i: Partial<TakeIn> = {}) => input({ sync: sync(174, beat), admit: () => (asked++, false), ...i })
  stepTake(P, no(41.9)) // not its line yet
  stepTake(P, no(42.01, { t: .39, last: 0 })) // the gate is shut
  expect(asked).toBe(0)
  expect(stepTake(P, input({ sync: sync(174, 42.01), t: .4, last: 0 })).commit).toBe(2) // it opens at .4 s
  const late = stepTake(P, no(42.01))
  expect([late, asked]).toEqual([{ ...NONE, pending: { ...P, beat: 42 }, hold: true }, 1]) // the next beat is .34 s away
  expect(stepTake(late.pending, input({ sync: sync(174, 42.06) })).commit).toBeNull() // the budget is free again, off the line
  expect(stepTake(late.pending, input({ sync: sync(174, 43.01) })).commit).toBe(2)
  expect(stepTake({ ...P, bar: 9 }, no(40.01, { timing: 'bar' })).hold).toBe(false) // the next bar is 1.4 s away
})

test('T02, stepTake: a grid that jumps, back too, is a line', () => {
  const cut = (s: Sync, timing: Timing) => stepTake(P, input({ sync: s, timing })).commit
  for (const s of [sync(174, .02), sync(174, 97.6)]) expect([cut(s, 'beat'), cut(s, 'bar')]).toEqual([2, 2]) // a cue; a new lock
  expect([cut(sync(174, 41.4, 3), 'beat'), cut(sync(174, 41.4, 3), 'bar')]).toEqual([null, 2]) // a new downbeat: bar 10.3 → 9.6
})

test('T02, stepTake: a timing changed while a take waits counts from there, not from the press', () => {
  const later = stepTake(P, input({ timing: 'bar', sync: sync(174, 42.5) })).pending
  expect(stepTake(later, input({ sync: sync(174, 42.55) })).commit).toBeNull()
  expect(stepTake(later, input({ sync: sync(174, 43.01) })).commit).toBe(2)
  const behind = stepTake(P, input({ timing: 'now', sync: sync(174, 46.5), last: 599.9 })).pending // now, behind a shut gate
  expect(stepTake(behind, input({ timing: 'bar', sync: sync(174, 46.55) })).commit).toBeNull()
})

// The other light starters, all of them eager: one goes whenever the gate has been quiet for their .5 s.
const eager: Step = (t, gate) => { if (t - gate.last >= .5) gate.last = t }
test.each([[128, 174], [174, 128]])('T08, tempo: a bar take that waits across %i → %i BPM cuts on the new line, held for the .5 s before it', (a, b) => {
  const bar = 240 / a
  let runs = 0
  for (let x = .02; x < 1; x += .07) for (let y = x; y < 1; y += .07) for (const quiet of [0, .13, .27, .41]) {
    const step = T0 + y * bar, line = step + ((1 - y) * 240) / b // pressed at x of the bar, the tempo steps at y
    if (line - step < .5) continue // nothing can keep the others out in time: it may cost a line
    const run = frames(T0 + x * bar, 'bar', (t) => (t < step ? sync(a, 8 + ((t - T0) * a) / 60) : sync(b, 12 - ((line - t) * b) / 60)),
      { others: eager, last: T0 + x * bar - quiet })
    expect(wrong(run, line)).toEqual([])
    expect(run.filter((r) => r.hold !== (r.t < step ? T0 + bar : line) - r.t <= .5)).toEqual([])
    runs++
  }
  expect(runs).toBeGreaterThan(100)
})

test.each([['now', 0], ['beat', 1], ['bar', 4]] as const)('T08, tempo: a %s take behind a shut gate or a spent budget waits 6 s and cuts when it opens', (timing, beats) => {
  const period = (beats * 60) / 174, grid = (t: number) => sync(174, 8 + ((t - T0) * 174) / 60)
  const line = (t: number) => (beats ? T0 + Math.ceil((t - T0) / period) * period : t) // the first one from t on
  const mix: Step = (t, gate) => { if (t < T0 + 6) gate.last = Math.max(gate.last, t - .2) } // the vs2 mix moves (lightGate rule 3)
  const shut = frames(T0 + .01, timing, grid, { others: mix })
  expect(wrong(shut, line(shut.findLast((r) => r.t < T0 + 6)!.t + .2))).toEqual([])
  const spent = frames(T0 + .01, timing, grid, { flash: (t) => t >= T0 + 6 })
  expect(wrong(spent, line(T0 + 6))).toEqual([])
  expect([shut, spent].map((run) => run.reduce((n, r) => n + r.asked, 0))).toEqual([1, beats ? Math.floor(6 / period) + 1 : 361])
})

// ---- S4.3, takeStep on the real light gate and flash budget
const HITS = {
  174: [[0, 'kick'], [1, 'snare'], [2.5, 'kick'], [3, 'snare']],
  128: [[0, 'kick'], [1, 'kick'], [1, 'snare'], [2, 'kick'], [3, 'kick'], [3, 'snare']],
} as const
type Show = { bpm: 174 | 128; timing: Timing; presses: number; from?: number; seed?: number; ahead?: boolean; arm?: 'no slots' | 'write first'; lose?: boolean; each?(t: number): void }

/** Takes between two angles in app.ts's frames, on the real parts: a light frame (a face that comes and goes, the overlay's
 *  key, takeStep), then a scene's ⚡ inputs on the same budget: two on the kick, one on the snare, a hit 5 to 35 ms late,
 *  1 in 20 missed. A press comes at any phase of the bar, or ≥ 1 s `ahead` of its line. `late`: the takes with no cut on a
 *  line by the first one ≥ 1 s after the press; they are called back. `cuts`: the admitted takes. `most`: onsets in a closed 1 s.
 *  `lose`: nobody presses for main, the angle on air is lost instead: main must cut in within 1 s, on no line. */
function show({ bpm, timing, presses, from = T0, seed = bpm, ahead, arm, lose, each }: Show) {
  const rnd = rng(seed), beat = 60 / bpm, bar = 4 * beat, period = { now: 0, beat, bar }[timing]
  const gate: LightGate = { last: -Infinity }, onsets: number[] = [], all: number[] = [], cuts: number[] = []
  const inputs = (['kick', 'kick', 'snare'] as const).map((drum) => ({ drum, prev: 0, blocked: false })), hit = { kick: -Infinity, snare: -Infinity }
  let t = from + DT * rnd(), line = Infinity, late = 0, shot = 0, seen = true, on = false
  let sw: Switch = { k: 0, shown: 'window', held: false, started: -Infinity, dir: 0 }
  let bars = 0, hits: { drum: 'kick' | 'snare'; at: number }[] = []
  const keys: Step[] = [
    (t, g) => void (sw = stepSwitch(sw, { on, pick: 'window', editing: false, picture: true }, t, g)),
    (t, g) => {
      if (arm === 'write first' && line - t <= HOLD_AHEAD) g.last = Math.max(g.last, t - TAKE_GAP) // N3's trap
      takeStep(t, g, sync(bpm, (t - from) / beat), () => admitTake(onsets, t) && cuts.push(t) > 0)
      if (arm === 'no slots') held.n = 0
    },
  ]
  const frame = () => {
    if (rnd() < DT) seen = !seen
    if (rnd() < DT / 2) on = !on
    points.ran(faces.face, seen, t)
    lightFrame(gate, t, 0, 0, .2, () => points.tick(faces, t, gate), keys)
    if (t >= from + bars * bar) {
      hits = HITS[bpm].filter(() => rnd() > .05).map(([x, drum]) => ({ drum, at: from + bars * bar + x * beat + .005 + .03 * rnd() }))
      bars++
    }
    for (const h of hits) if (h.at <= t) hit[h.drum] = h.at
    for (const x of inputs) flashGate(Math.exp((hit[x.drum] - t) / .1), x, onsets, t)
    all.push(...onsets.filter((o) => o === t))
    each?.(t)
    t += DT
  }
  Object.assign(faces, points.create())
  setList({ ...list(angle('a'), angle('b')), timing })
  takeAngle(shot)
  takeStep(from - 9, { last: -Infinity }, ZERO_SYNC, () => true) // no grid: angle 0 is on air at once
  for (let i = 0; i < presses; i++) {
    const at = from + (Math.ceil((t - from) / bar) + rnd() * (ahead ? 1 - 1 / bar : 1)) * bar, n = cuts.length
    while (t < at) frame()
    const forced = lose && shot === 1
    if (forced) says.set('b', GONE)
    else takeAngle(1 - shot)
    line = period && !forced ? from + Math.ceil((at + 1 - from) / period) * period : at + 1
    while (cuts.length === n && t < line + DT) frame()
    line = Infinity
    if (!(cuts.length > n && (!period || forced || (cuts[n] - from) % period < DT))) late++
    if (cuts.length > n) shot = 1 - shot
    says.clear()
    takeAngle(shot)
  }
  return { late, cuts, most: Math.max(...all.map((x, i) => all.slice(Math.max(0, i - 5), i + 1).filter((o) => o >= x - 1).length)) }
}

test.each([174, 128] as const)('T07, bound: at %i BPM a take pressed ≥ 1 s ahead cuts on its line, any other by the first line ≥ 1 s after the press; with no slot held it comes late', (bpm) => {
  const run = (o: Partial<Show>) => {
    const { late, most } = show({ bpm, timing: 'bar', presses: 200, ...o })
    return { late, most }
  }
  const held2 = [run({ ahead: true }), run({ timing: 'now' }), run({ timing: 'beat' }), run({})], none = run({ ahead: true, arm: 'no slots' })
  console.log(`T07: ${bpm} BPM, late of 200: ${held2[0].late} pressed ≥ 1 s ahead, ${held2.slice(1).map((r) => r.late)} at any phase (now, beat, bar); ${none.late} with no slot held`)
  expect(held2).toEqual(Array(4).fill({ late: 0, most: 3 }))
  expect(none.late).toBeGreaterThanOrEqual(80)
  expect(none.most).toBe(3)
})

test('T09, page time: a bar take cuts on its line however long the page is open; where the hold is written before the gate is read it does not', () => {
  const pages = [.5, 10, 600, 1200, 7200], seeds = Array.from({ length: 10 }, (_, i) => i + 1)
  const late = (arm?: 'write first') => pages.map((from) =>
    seeds.reduce((n, seed) => n + show({ bpm: 174, timing: 'bar', presses: 5, ahead: true, from, seed, arm }).late, 0))
  const control = late('write first')
  console.log(`T09: late of 50 bar takes at page time ${pages.join(', ')} s: ${late()}; the hold written first: ${control}`)
  expect(late()).toEqual([0, 0, 0, 0, 0])
  expect(control[2]).toBeGreaterThanOrEqual(25)
})

test('Face Cuts (S2.4): on a take its one step, from the dark to all its light, falls on the take’s own onset, and none follows', () => {
  const motion = faceCutsMotion(), steps: { t: number; from: number; to: number }[] = []
  let light = .08 // no lock yet
  const { cuts } = show({
    bpm: 174, timing: 'bar', presses: 200, each(t) {
      const from = light
      light = motion(DT, 174, 0, 0, 0, 0, 0, faces.face, generation).light
      if (Math.abs(light - from) > .1) steps.push({ t, from, to: light }) // the light gate's ramps move < .08 a frame
    },
  })
  expect(steps.length).toBeGreaterThan(20)
  for (const s of steps) expect(s).toMatchObject({ from: expect.closeTo(.08, 9), to: 1 })
  expect(steps.filter(({ t }) => !cuts.includes(t))).toEqual([])
})

test('T11, release: an ordinary flash gets no slot from the press to .1 s after the cut, and has one by .12 s', () => {
  const gate = { last: T0 - .2 }, onsets = [T0 - .3] // another light move and a flash, just before the press
  setList(list(angle('a'), angle('b')))
  takeAngle(1)
  let t = T0 - DT
  do takeStep((t += DT), gate, ZERO_SYNC, () => admitTake(onsets, t))
  while (!admitOnset(onsets, t))
  const cut = airs.at(-1)!.t
  expect(cut - T0).toBeCloseTo(.2, 1)
  expect(t - cut).toBeGreaterThanOrEqual(.1)
  expect(t - cut).toBeLessThanOrEqual(.12)
})

test('takeStep: with one camera and no take it writes nothing; a press counts from the last frame all the same', () => {
  const gate = { last: T0 - 9 }, n = airs.length, beats = () => ((t - T0) * 174) / 60
  let t = T0
  const frame = () => takeStep((t += DT), gate, sync(174, beats()), () => true)
  setList({ ...list(angle('a')), timing: 'beat' })
  held.n = 2
  while (t < T0 + 3) {
    frame()
    expect([gate.last, held.n]).toEqual([T0 - 9, 0])
  }
  takeAngle(0) // at beat 8.7; nothing is on air yet
  while (airs.length === n && beats() < 10) frame()
  expect(beats()).toBeGreaterThanOrEqual(9)
  expect(beats()).toBeLessThan(9 + (DT * 174) / 60)
  says.set('a', status('ended')) // the only camera is lost: camera.ts closes it
  while (beats() < 20) frame()
  expect([airs.length, closed, held.n]).toEqual([n + 1, [], 0])
})

test('takeAngle, takeMain: a press picks the angle; its source, and air(), decide whether the shot changes', () => {
  const crop = { zoom: 2, panX: .5, panY: 0 }, gate: LightGate = { last: -Infinity }
  let t = T0
  /** The presses, then a frame without a grid, 1 s after the last one: the sources that takeStep tried to put on air. */
  const take = (...is: number[]) => {
    const n = airs.length
    is.forEach(takeAngle)
    takeStep((t += 1), gate, ZERO_SYNC, () => true)
    return airs.slice(n).map((a) => a.key)
  }
  setList({ ...list(angle('a'), angle('b', { crop, mirror: false }), clip, angle('off', { enabled: false })), main: 2 })
  expect(take(1)).toEqual(['b'])
  expect(airs.at(-1)).toEqual({ key: 'b', view: { crop, mirror: false }, t })
  expect([take(1), take(2), take(0), take(0)]).toEqual([[], ['file'], ['a'], []]) // on air already: nothing
  expect(take(1, 4, -1, NaN)).toEqual(['b']) // no such angles: the press before them stands
  takeMain()
  expect(take()).toEqual(['file'])
  expect(take(3)).toEqual([]) // off
  cold.add('b')
  expect([take(1), held.n]).toEqual([[], 0])
  cold.clear()
  fails = true
  expect([take(1), take()]).toEqual([['b'], []]) // tried once
  fails = false
  expect([take(2), take(1)]).toEqual([[], ['b']]) // the clip had stayed on air
  takeAngle(0)
  setList(list(angle('a'), angle('b')))
  expect([take(), take(1)]).toEqual([[], ['b']]) // a new list: nothing waits, nothing is on air
})

// ---- S4.4, the failover
type Status = ReturnType<typeof status> | null
const GONE = status('ended'), MUTED = { ...status('stalled'), muted: true }, FROZEN = { ...status('stalled'), starve: 1 }

/** Angle 1 of `angles` is on air, main is angle 0, the gate and the budget are free. `frame()`: app frames on a 174 BPM grid;
 *  its answer: what they tried to put on air. `shut()`: another light move, so a failover waits .4 s. */
function stage(timing: Timing = 'bar', angles = [angle('a'), angle('b'), angle('c')]) {
  const gate: LightGate = { last: -Infinity }, onsets: number[] = []
  const l = { ...list(...angles), timing }
  let t = T0
  setList(l)
  takeAngle(1)
  takeStep(T0 - 9, gate, ZERO_SYNC, () => true) // no grid: at once
  expect(airs.at(-1)!.t).toBe(T0 - 9)
  const frame = (n = 1) => {
    const from = airs.length
    for (; n > 0; n--) takeStep((t += DT), gate, sync(174, 8 + ((t - T0) * 174) / 60), () => admitTake(onsets, t))
    return airs.slice(from).map((a) => a.key)
  }
  frame() // the presses count from its grid
  return { l, gate, onsets, frame, shut: () => void (gate.last = t), now: () => t, light: () => [held.n, hold] }
}
const WAITS = [2, true], RESTS = [0, false] // stage().light(): the slots held, the picture held

test('A1, next wraps to main past disabled, opening and stalled angles without opening a device', () => {
  const s = stage('now', [angle('a'), angle('b'), angle('b', { enabled: false }), angle('d')])
  says.set('d', status('opening'))
  takeNextAngle()
  expect(s.frame()).toEqual(['a'])
  takeNextAngle()
  expect(s.frame(60)).toEqual(['b'])
  says.set('d', FROZEN)
  takeNextAngle()
  expect(s.frame(60)).toEqual(['a'])
  expect([opens, closed]).toEqual([[], []])
})

test('A1, next has no effect when only the current angle is warm', () => {
  const s = stage('now')
  cold.add('a')
  cold.add('c')
  takeNextAngle()
  cold.clear()
  expect([s.frame(60), s.light(), s.gate.last]).toEqual([[], RESTS, T0 - 9])
  setList(ONE)
  takeAngle(0)
  expect(s.frame()).toEqual(['dj'])
  takeNextAngle()
  expect([s.frame(60), s.light(), opens]).toEqual([[], RESTS, []])
})

test.each([['beat', 1], ['bar', 4]] as const)('A1, next waits for the %s and rechecks readiness on the line', (timing, beats) => {
  const s = stage(timing)
  const line = Math.ceil(beats * 60 / 174 / DT)
  takeNextAngle()
  expect(s.frame(line - 2)).toEqual([])
  expect(s.frame()).toEqual(['c'])
  takeNextAngle()
  s.frame()
  expect(store.getSnapshot().camPending).toBe(0)
  says.set('a', GONE)
  expect([s.frame(120), s.light()]).toEqual([[], RESTS])
})

test('A1, next leaves a forced return to main waiting for the light gate', () => {
  const s = stage()
  says.set('b', GONE)
  s.shut()
  expect([s.frame(), s.light()]).toEqual([[], WAITS])
  takeNextAngle()
  takeNextAngle({ live: true })
  expect(s.frame(30)).toEqual(['a'])
})

const pad = () => takeNextAngle({ live: true })
const prev = () => takeNextAngle({ live: true, direction: -1 })

test.each(['beat', 'bar'] as const)('A2, the live pad cuts on the first eligible frame with %s timing', (timing) => {
  const s = stage(timing, [angle('a'), angle('b')])
  pad()
  expect(s.frame()).toEqual(['a'])
  pad()
  expect([s.frame(23), s.light(), store.getSnapshot().camPending]).toEqual([[], [2, false], 1])
  expect(s.frame()).toEqual(['b']) // 24 frames at 59.94 Hz clear TAKE_GAP
  expect([s.l.timing, s.onsets.length, opens, closed]).toEqual([timing, 2, [], []])
})

test('A2, two live taps before render advance twice, skipping a cold angle and spending one flash', () => {
  const s = stage('now', [angle('c'), angle('a'), angle('b'), angle('d')])
  cold.add('d')
  pad()
  pad()
  expect(s.frame()).toEqual(['c'])
  expect([s.onsets, s.frame(90), opens]).toEqual([[s.gate.last], [], []])
})

test('A3, a second tap back to air cancels the pending live take without a flash', () => {
  const s = stage('bar', [angle('a'), angle('b')])
  s.shut()
  pad()
  expect([s.frame(), s.light()]).toEqual([[], [2, false]])
  pad()
  expect([s.frame(), s.light(), store.getSnapshot().camPending]).toEqual([[], RESTS, null])
  expect([s.frame(90), s.onsets]).toEqual([[], []])
})

test('A3, a blocked live take keeps the latest destination until admission and rechecks its source', () => {
  const s = stage()
  s.onsets.push(s.now() - .9, s.now())
  pad()
  expect([s.frame(), store.getSnapshot().camPending]).toEqual([[], 2])
  pad()
  expect([s.frame(4), store.getSnapshot().camPending, s.light()]).toEqual([[], 0, [2, false]])
  expect(s.frame()).toEqual(['a'])
  pad()
  expect(s.frame()).toEqual([])
  says.set('b', GONE)
  expect([s.frame(), store.getSnapshot().camPending]).toEqual([[], null])
  says.delete('b')
  expect([s.frame(120), s.light(), opens]).toEqual([[], RESTS, []])
})

test('A3, when the pending camera disconnects the next tap searches from air', () => {
  const s = stage('now', [angle('a'), angle('b'), angle('c'), angle('d')])
  cold.add('c')
  pad() // d
  says.set('d', GONE)
  cold.clear()
  pad()
  expect(s.frame()).toEqual(['c'])
})

test('A3, a named take replacing the live pad still waits for the bar', () => {
  const s = stage()
  pad()
  takeAngle(2)
  expect([s.frame(80), store.getSnapshot().camPending]).toEqual([[], 2])
  expect(s.frame(2)).toEqual(['c'])
})

test('A3, previous and next both toggle two warm cameras', () => {
  const s = stage('bar', [angle('a'), angle('b')])
  prev()
  expect(s.frame()).toEqual(['a'])
  prev()
  expect(s.frame(24)).toEqual(['b'])
})

test('A3, previous wraps past a cold camera, including when starting off air', () => {
  const s = stage('bar', [angle('a'), angle('b'), angle('c'), angle('d')])
  cold.add('a')
  prev()
  expect(s.frame()).toEqual(['d'])
  setList(s.l)
  prev()
  expect(s.frame(24)).toEqual(['d'])
})

test('A3, reversing a live tap cancels it, and two backward taps count from the pending angle', () => {
  const s = stage()
  pad()
  prev()
  expect([s.frame(), s.light(), s.onsets]).toEqual([[], RESTS, []])
  prev()
  prev()
  expect([s.frame(), s.onsets.length, opens]).toEqual([['c'], 1, []])
})

test.each<[string, Status, Angle?]>([
  ['an unplugged camera', GONE], ['a muted one', MUTED], ['one that gives no picture for 1 s', FROZEN], ['a clip that broke', GONE, clip],
  ['a clip that gives none for 1 s', FROZEN, clip], ['one that closed', null], ['one that did not open again', status('ended', 'NotReadableError')],
])('T05, forced: %s on air: main cuts in on the frame that sees it, on no line, and nothing closes', (_, state, on = angle('b')) => {
  const s = stage('bar', [angle('a'), on, angle('c')])
  expect(s.frame(30)).toEqual([])
  says.set(on === clip ? 'file' : 'b', state)
  expect(s.frame()).toEqual(['a'])
  expect([s.frame(300), closed, s.light()]).toEqual([[], [], RESTS])
})

test('T05, forced: a source on air that only stutters, or has yet to show its first picture, stays; so does main with a lost one beside it', () => {
  const s = stage('now')
  for (const [state, hold] of [[{ ...FROZEN, starve: .99 }, true], [{ ...FROZEN, starve: Infinity }, false], [status('opening'), false], [status('warm'), false]] as const) {
    says.set('b', state)
    expect([s.frame(100), s.light(), s.gate.last]).toEqual([[], [0, hold], T0 - 9]) // its picture is held from the stall on (S5.1), nothing else
  }
  takeMain()
  expect(s.frame()).toEqual(['a'])
  says.set('b', GONE)
  expect([s.frame(300), s.light(), closed]).toEqual([[], RESTS, []])
})

test.each<[string, number[], string, number]>([
  ['none', [], 'a', 0], ['one for the dead angle', [1], 'a', 0], ['one for main', [0], 'a', 0],
  ['one for another angle', [2], 'c', 1], ['one for another, then the dead one', [2, 1], 'a', 0], ['one for an angle that is not warm', [3], 'a', 1],
])('T05, forced: while the failover waits for the gate, a press: %s', (_, presses, to, bars) => {
  const s = stage('bar', [angle('a'), angle('b'), angle('c'), angle('d')])
  cold.add('d')
  s.frame(20)
  says.set('b', GONE)
  s.shut()
  const lost = s.now(), seen = [s.frame()] // it waits for the .4 s of the gate, the next bar is 1.05 s away
  expect([seen, s.light()]).toEqual([[[]], WAITS])
  for (const i of presses) {
    takeAngle(i)
    expect([s.frame(), s.light()]).toEqual([[], WAITS]) // a refused press too: no frame without a take, main warm and the dead angle on air
  }
  while (!seen.at(-1)!.length && s.now() < lost + 3) {
    seen.push(s.frame())
    if (!seen.at(-1)!.length) expect(s.light()).toEqual(WAITS)
  }
  expect(seen.at(-1)).toEqual([to])
  const due = bars ? T0 + (60 / 174) * 4 : lost + TAKE_GAP
  expect(s.now()).toBeGreaterThanOrEqual(due)
  expect(s.now()).toBeLessThan(due + 2 * DT)
  takeMain() // on the very next frame: an ordinary take, or main is on air already
  expect([s.frame(), s.light(), s.frame(300), closed]).toEqual([[], [2, false], to === 'a' ? [] : ['a'], []])
})

test.each([174, 128] as const)('T05, forced: at %i BPM, in the light of a show, main is on air ≤ 1 s after the loss, with ≤ 3 onsets in any 1 s', (bpm) => {
  const { late, cuts, most } = show({ bpm, timing: 'bar', presses: 400, lose: true })
  expect([late, cuts.length, most, closed]).toEqual([0, 400, 3, []])
})

test('T05, forced: a take pressed before the loss gives way to the failover', () => {
  const s = stage()
  takeAngle(2)
  expect(s.frame(10)).toEqual([])
  says.set('b', MUTED)
  expect([s.frame(), s.frame(300)]).toEqual([['a'], []])
})

test('T05, forced: it goes to the main angle of the frame', () => {
  const s = stage()
  says.set('b', GONE)
  s.shut()
  s.frame(5)
  s.l.main = 2
  expect([s.frame(60), closed]).toEqual([['c'], []])
})

test('T05, forced: a source on air that comes back in time keeps the shot, and its clock runs again', () => {
  const s = stage()
  for (const state of [MUTED, FROZEN]) {
    says.set('b', state)
    s.shut()
    s.frame(5)
    expect(s.light()).toEqual(WAITS)
    says.delete('b')
    expect([s.frame(), s.light(), s.frame(300)]).toEqual([[], RESTS, []])
  }
  takeAngle(2) // a take that somebody pressed waits on
  s.frame()
  says.set('b', FROZEN)
  s.shut()
  s.frame()
  takeAngle(2)
  says.delete('b')
  expect(s.frame(150)).toEqual(['c'])
})

test.each<[string, Status, string[]]>([['unplugged', GONE, ['b']], ['muted', MUTED, []], ['frozen', FROZEN, []], ['closed already', null, []], ['not open again', status('ended', 'NotReadableError'), []]])(
  'T05, forced: with no warm main an angle that is %s goes to no other; only a dead source closes, once; main cuts in as soon as it is warm', (_, state, closes) => {
    for (const main of ['not warm', 'not warm in time', 'off'] as const) {
      says.clear()
      closed.length = 0
      const s = stage('bar', [angle('a', { enabled: main !== 'off' }), angle('b'), angle('c')])
      says.set('b', state)
      if (main === 'not warm in time') { // it goes while the failover waits
        s.shut()
        s.frame(5)
        expect([s.light(), closed]).toEqual([WAITS, []])
      }
      cold.add('a')
      const { last } = s.gate
      expect([s.frame(), s.light(), s.frame(300), s.light(), s.gate.last, closed]).toEqual([[], RESTS, [], RESTS, last, closes])
      cold.clear()
      expect([s.frame(), s.frame(300), closed]).toEqual([main === 'off' ? [] : ['a'], [], closes])
    }
  })

test('T05, forced: with no warm main a press still brings another angle, on its line, and a lost main closes too', () => {
  const s = stage('bar', [angle('a'), angle('b'), angle('c')])
  cold.add('a')
  says.set('b', GONE)
  takeAngle(2)
  expect([s.frame(80), closed]).toEqual([[], ['b']])
  expect(s.frame(10)).toEqual(['c'])
  cold.clear()
  expect(s.frame(300)).toEqual([]) // angle 2 is on air and well: main does not cut in
  takeMain()
  expect(s.frame(150)).toEqual(['a'])
  says.set('a', GONE)
  expect([s.frame(300), closed]).toEqual([[], ['b', 'a']])
  setList(s.l)
  says.clear()
  expect(s.frame(300)).toEqual([]) // a new list has lost nothing
})

test('T05, forced: an angle that closed on air is not on air: opened again, a press brings it back', () => {
  const s = stage('now')
  cold.add('a')
  says.set('b', GONE)
  expect([s.frame(60), closed]).toEqual([[], ['b']])
  says.delete('b')
  expect(s.frame(60)).toEqual([])
  takeAngle(1)
  expect([s.frame(), s.frame(60), s.light()]).toEqual([['b'], [], RESTS])
})

test('T05, forced: the hold ends also where the failover is dropped with its list', () => {
  const s = stage()
  says.set('b', GONE)
  s.shut()
  s.frame()
  expect(s.light()).toEqual(WAITS)
  setList(ONE)
  expect([s.frame(), s.light()]).toEqual([[], RESTS])
})

test('T28b, open accounting: a take to an angle that is off opens nothing and leaves the shot', () => {
  const s = stage('now', [angle('a', { enabled: false }), angle('b'), angle('c', { source: null })])
  for (const state of [status('warm'), MUTED, FROZEN]) for (const i of [0, 2]) {
    says.set('b', state)
    takeAngle(i)
    expect([s.frame(300), s.light()]).toEqual([[], RESTS])
  }
  expect([opened, closed]).toEqual([0, []])
})

test('T28b, open accounting: a main that is warm but gives no take is tried again as the flash budget allows; nothing closes, and it lands', () => {
  const s = stage(), tries: number[] = []
  says.set('b', GONE)
  fails = true
  const lost = s.now()
  while (s.now() < lost + 10) {
    if (s.frame().length) tries.push(s.now())
    expect(s.light()).toEqual(WAITS)
  }
  expect(tries[0]).toBeCloseTo(lost + DT, 6)
  expect(tries.length).toBeGreaterThanOrEqual(18) // 2 a second
  expect(tries.length).toBeLessThanOrEqual(20)
  expect(tries.filter((x) => tries.filter((o) => o > x - 1 && o <= x).length > 2)).toEqual([])
  expect(closed).toEqual([])
  fails = false
  const back = s.now()
  while (!s.frame().length);
  expect(s.now() - back).toBeLessThanOrEqual(1 + DT)
  expect([hold, s.frame(300)]).toEqual([false, []])
})

test.each<[string, Angle?]>([['a camera'], ['a clip', clip]])('T05, a frozen source: while main can take over, the last picture of %s stays from .1 s, before it lapses (.25 s), to the cut at 1 s', (_, on = angle('b')) => {
  const s = stage('bar', [angle('a'), on, angle('c')]), key = on === clip ? 'file' : 'b'
  const starves = (starve: number) => says.set(key, { ...status(starve < .25 ? 'warm' : 'stalled'), starve })
  const frame = () => [s.frame(), hold]
  starves(.09)
  expect(frame()).toEqual([[], false])
  for (const x of [.1, .25, .5, .99]) {
    starves(x)
    expect([frame(), held.n, s.gate.last]).toEqual([[[], true], 0, T0 - 9]) // it only waits: no slot, no gate
  }
  starves(0) // a picture came
  expect(frame()).toEqual([[], false])
  starves(.5)
  frame()
  starves(1)
  expect(frame()).toEqual([['a'], false])
  starves(Infinity) // open, with no picture yet
  takeAngle(1)
  expect(frame()).toEqual([[], false])
})

test('T05, a frozen source: with no main to go to nothing is held: main on air, off, not warm, or one camera', () => {
  const stall = (key: string) => says.set(key, { ...status('stalled'), starve: .5 })
  const s = stage('now', [angle('a', { enabled: false }), angle('b')])
  stall('b')
  expect([s.frame(9), hold]).toEqual([[], false])
  cold.add('a')
  setList(list(angle('a'), angle('b')))
  takeAngle(1)
  says.delete('b')
  expect(s.frame(60)).toEqual(['b'])
  stall('b')
  expect([s.frame(9), hold]).toEqual([[], false])
  cold.clear()
  says.clear()
  takeMain()
  expect(s.frame(60)).toEqual(['a'])
  stall('a')
  expect([s.frame(9), hold]).toEqual([[], false])
  setList(ONE)
  says.clear()
  takeAngle(0)
  expect(s.frame(60)).toEqual(['dj'])
  stall('dj')
  expect([s.frame(9), hold]).toEqual([[], false])
})

// ---- S5.1, Start, the edits, what is stored and what the panel reads
const KEY = 'vjw.camAngles.v1', VIDEO = clip.source!, FILE = new File([], 'crowd.mp4')
const X = { kind: 'device', id: 'x', label: 'Camera x' } as const, Y = { ...X, id: 'y', label: 'Camera y' }
const shown = () => store.getSnapshot()

/** A page with nothing open, `saved` in its storage; Start reads it. `reload()`: the next one; its answer: the cameras that Start opened. */
async function start(saved: Record<string, unknown> = {}) {
  const disk = new Map(Object.entries(saved).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]))
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => disk.set(k, v), removeItem: (k: string) => disk.delete(k) })
  const reload = async (fail?: string) => {
    for (const k of ['x', 'y', 'z', 'file']) says.set(k, null)
    opens.length = 0
    setList(list()) // a new page has none
    store.patch({ camera: null })
    void startAngles()
    for (const o of opens) await o.answer(fail)
    return opens.map((o) => o.key)
  }
  await reload()
  return { disk, reload, angles: (): Angle[] => JSON.parse(disk.get(KEY)!).angles, answer: (fail?: string) => opens.at(-1)!.answer(fail) }
}

test('T19, storage: a camera is stored when it has opened, not before', async () => {
  const s = await start()
  setAngle(0, { source: X, enabled: true })
  expect(s.disk.size).toBe(0)
  await s.answer()
  expect([s.angles(), s.disk.get('vjw.camera')]).toEqual([[angle('x')], 'x'])
})

test('T19, storage: a clip and a failed pick store nothing: after a reload Start opens the last camera that opened', async () => {
  const s = await start({ [KEY]: list(angle('x')), 'vjw.camera': 'x' }), before = [...s.disk]
  void setSource(0, Y)
  await s.answer('NotReadableError')
  expect([shown().camera, shown().camFail, await s.reload()]).toEqual([null, 'NotReadableError', ['x']])
  void setSource(0, VIDEO, FILE)
  await s.answer()
  expect([shown().camera, await s.reload(), [...s.disk]]).toEqual([VIDEO, ['x'], before]) // Start edits nothing
})

test('T19, storage: the camera saved before the list is its first angle, and nothing is written until an edit', async () => {
  const s = await start({ 'vjw.camera': 'x' })
  expect([opens.map((o) => o.key), shown().angles.map((a) => a.source), [...s.disk]]).toEqual([['x'], [{ ...X, label: '' }], [['vjw.camera', 'x']]])
  setTiming('bar')
  expect(JSON.parse(s.disk.get(KEY)!)).toEqual({ v: 1, angles: [angle('x', { source: { ...X, label: '' } })], main: 0, timing: 'bar' } as AngleList)
})

test('T19, storage: an edit beside a clip, a failed camera or one not opened yet keeps the last camera of the angle, on or off as it was', async () => {
  const s = await start({ [KEY]: list(angle('x', { mirror: false })), 'vjw.camera': 'x' })
  void setSource(0, VIDEO, FILE)
  await s.answer()
  setAngle(0, { name: 'Клип' })
  expect(s.angles()).toEqual([angle('x', { name: 'Клип', mirror: false })]) // the camera's own mirror too
  void setSource(0, Y)
  setAngle(0, { name: 'Зал' })
  expect(s.angles()).toEqual([angle('x', { name: 'Зал' })])
  await s.answer('NotFoundError')
  setAngle(0, { name: 'Бар' })
  expect([s.angles()[0].source, await s.reload()]).toEqual([X, ['x']])

  setAngle(1, { source: Y, enabled: true }) // beside the one on air
  await s.answer()
  setAngle(1, { enabled: false })
  void setSource(1, VIDEO, FILE) // a clip turns its angle on, not the camera that was there
  await s.answer()
  setAngle(1, { name: 'Экран' })
  expect(s.angles()[1]).toMatchObject({ name: 'Экран', source: Y, enabled: false })
  expect(await s.reload()).toEqual(['x'])
  void setSource(1, null) // the operator's word: no camera here
  expect(s.angles()[1].source).toBeNull()
})

test('storage: the key of the saved camera follows the main one, and goes when that is off', async () => {
  const s = await start({ [KEY]: list(angle('x'), angle('y')) }), key = () => s.disk.get('vjw.camera')
  setMain(1)
  expect(key()).toBe('y')
  setAngle(1, { enabled: false })
  expect([key(), s.angles()[1].enabled]).toEqual([undefined, false])
  setMain(0)
  expect(key()).toBe('x')
  allOff()
  expect([key(), s.angles().map((a) => [a.source, a.enabled])]).toEqual([undefined, [[X, false], [Y, false]]])
})

test('setSource: the new source is in the list before the old one closes, so no frame takes main for it', async () => {
  const s = await start({ [KEY]: list(angle('x'), angle('y')) }), gate = { last: -Infinity }
  let t = T0
  const frame = () => takeStep((t += 1), gate, ZERO_SYNC, () => true)
  takeAngle(1)
  frame()
  const n = airs.length
  void setSource(1, angle('z').source)
  expect(closed).toEqual(['y'])
  for (let i = 0; i < 9; i++) frame()
  expect([airs.length, shown().camAir, shown().angles[1].state]).toEqual([n, 1, 'opening'])
  await s.answer()
  expect([airs.length, airs.at(-1)!.key]).toEqual([n + 1, 'z'])
  void setSource(1, Y) // and when it does not open, main is there
  await s.answer('NotReadableError')
  frame()
  expect([airs.at(-1)!.key, shown().camAir, shown().camera]).toEqual(['x', 0, { kind: 'device', id: 'x' }])
})

test('setSource: angles that share a camera leave it to each other; the mirror goes with the kind of source', async () => {
  const s = await start({ [KEY]: list(angle('x'), angle('x', { mirror: false })) }), n = airs.length
  setAngle(1, { enabled: false })
  expect(closed).toEqual([])
  setAngle(1, { enabled: true })
  await s.answer()
  expect([closed, airs.length]).toEqual([[], n]) // on air all the while
  void setSource(1, Y)
  await s.answer()
  expect([closed, airs.length, shown().angles[1].mirror]).toEqual([[], n, false])
  void setSource(1, VIDEO, FILE)
  await s.answer()
  setAngle(1, { mirror: true })
  void setSource(1, Y)
  await s.answer()
  expect([closed, shown().angles[1].mirror]).toEqual([['y', 'file'], true])
  void setSource(0, VIDEO, FILE)
  await s.answer()
  expect([closed, airs.at(-1), shown().angles[0].mirror]).toEqual([['y', 'file', 'x'], { key: 'file', view: { crop: clip.crop, mirror: false }, t: NaN }, false])
})

test('one local clip: a new file replaces it in every angle, on air too, and an angle turned on again gets it back', async () => {
  const s = await start({ [KEY]: list(angle('x'), angle('y')) }), NEXT: SourceRef = { kind: 'file', name: 'next.mp4' }
  void setSource(0, VIDEO, FILE)
  await s.answer()
  const n = airs.length, many = opens.length
  void setSource(1, NEXT, FILE)
  await s.answer()
  expect([shown().angles.map((a) => a.source), airs.slice(n).map((a) => a.key), shown().camAir, shown().camera]).toEqual([[NEXT, NEXT], ['file'], 0, NEXT])
  setAngle(1, { enabled: false })
  setAngle(1, { enabled: true })
  expect([closed, opens.length]).toEqual([['x', 'y'], many + 1]) // it still plays in angle 1
  allOff()
  setAngle(1, { enabled: true })
  await s.answer()
  expect([opens.length, shown().camera]).toEqual([many + 2, NEXT])
})

test('setAngle: an angle turned on with no source in it opens nothing and takes no air', async () => {
  const s = await start({ [KEY]: { ...list(angle('x', { enabled: false }), angle('y')), main: 1 } })
  setAngle(0, { source: null })
  allOff()
  setAngle(1, { enabled: true })
  const n = airs.length
  setAngle(0, { enabled: true, name: 'door' })
  expect([shown().camAir, shown().angles[0].state, opens.length, airs.length]).toEqual([1, 'missing', 2, n])
  expect(s.angles()[0].name).toBe('door') // nothing is to open, so it is stored at once
  await s.answer()
  allOff()
  setAngle(0, { enabled: true })
  expect([shown().camAir, shown().camera, opens.length]).toEqual([-1, null, 2])
})

test('setAngle: a new angle goes to the end, four at most; the one on air stays on and in the list', async () => {
  const s = await start({ [KEY]: list(angle('x')) }), names = () => shown().angles.map((a) => a.name)
  for (const i of [2, -1, .5, NaN]) setAngle(i, { name: 'no' })
  setAngle(3, null)
  for (let i = 1; i < 6; i++) setAngle(i, { name: `${i}` })
  expect([names(), s.angles().length, shown().angles[3]]).toEqual([['', '1', '2', '3'], 4, { ...angle(''), source: null, enabled: false, name: '3', state: 'off', fail: null }])
  setAngle(0, { enabled: false, name: 'Диджей' })
  setAngle(0, null)
  expect([names(), shown().angles[0].enabled, s.angles()[0].enabled, closed]).toEqual([['Диджей', '1', '2', '3'], true, true, []])
})

test('setAngle: an angle that is removed closes its camera and moves the ones after it: on air, main, the take that waits', async () => {
  const gate = { last: -Infinity }
  let t = T0
  const frame = () => takeStep((t += 1), gate, sync(174, 8.5), () => true)
  const s = await start({ [KEY]: { ...list(angle('w'), angle('x'), angle('y'), angle('z')), main: 1, timing: 'bar' } })
  takeAngle(2)
  takeStep(T0, gate, ZERO_SYNC, () => true)
  expect(airs.at(-1)!.key).toBe('y')
  frame()
  takeAngle(3)
  frame()
  expect([shown().camAir, shown().camMain, shown().camPending]).toEqual([2, 1, 3])
  setAngle(0, null)
  expect([closed, shown().camAir, shown().camMain, shown().camPending, s.angles().map((a) => a.name || (a.source as { id: string }).id)]).toEqual([['w'], 1, 0, 2, ['x', 'y', 'z']])
  frame()
  setAngle(2, null) // the take that waits has nowhere to go
  expect([shown().camAir, shown().camPending]).toEqual([1, null])
  frame()
  setAngle(0, null) // main: the one on air is it now
  expect([closed, shown().camAir, shown().camMain, s.angles().length, s.disk.get('vjw.camera')]).toEqual([['w', 'z', 'x'], 0, 0, 1, 'y'])
  frame()
  frame()
})

test('the store: a cut, a loss and a source that changes show in the frame that sees them, and a frame that changes nothing patches nothing', async () => {
  await start({ [KEY]: list(angle('x'), angle('y')) })
  const gate = { last: -Infinity }
  let t = T0, patches = 0
  const frames = (n = 1) => { for (; n > 0; n--) takeStep((t += DT), gate, sync(174, 8 + (t - T0) * 2.9), () => true) }
  frames()
  const off = store.subscribe(() => patches++)
  frames(600)
  expect(patches).toBe(0)
  takeAngle(1)
  frames()
  expect([shown().camAir, shown().camera, shown().camPending, patches]).toEqual([1, { kind: 'device', id: 'y' }, null, 1])
  setTiming('bar')
  takeMain()
  frames(9)
  expect([shown().camAir, shown().camPending, shown().camTiming, patches]).toEqual([1, 0, 'bar', 3])
  takeAngle(1)
  frames(9)
  says.set('x', { ...status('stalled'), starve: .3 })
  frames(9)
  expect([shown().camPending, shown().angles.map((a) => a.state), patches]).toEqual([null, ['stalled', 'warm'], 5])
  says.set('y', GONE) // no warm main: it closes
  frames(9)
  expect([shown().camAir, shown().camera, shown().angles.map((a) => a.state), closed, patches]).toEqual([-1, null, ['stalled', 'missing'], ['y'], 6])
  off()
})

test('Start: nothing when a source was picked before: open in any angle, though none is on air, or past the list', async () => {
  await start({ [KEY]: list(angle('x', { enabled: false }), angle('y', { enabled: false })) })
  setAngle(0, { enabled: true })
  void setSource(1, VIDEO, FILE)
  await opens[1].answer()
  await opens[0].answer('NotReadableError')
  expect(shown().camera).toBe(null)
  void startAngles()
  expect([opens.length, shown().angles[1].source, shown().angles[1].state]).toEqual([2, VIDEO, 'warm'])

  const s = await start()
  s.disk.set(KEY, JSON.stringify(list(angle('x'))))
  store.patch({ camera: X }) // picked past the list: selectCamera(), as the runners do
  void startAngles()
  expect(opens).toEqual([])
})

test('the store: a lone camera that is unplugged leaves the air', async () => {
  await start({ [KEY]: list(angle('x')) })
  expect([shown().camAir, shown().camera]).toEqual([0, { kind: 'device', id: 'x' }])
  says.set('x', null) // camera.ts closed it
  setTiming('beat') // whatever publishes before the next frame does not bring it back
  expect(shown().camera).toBe(null)
  takeStep(T0, { last: 0 }, ZERO_SYNC, () => true)
  expect([shown().camAir, shown().camera, shown().angles[0].state]).toEqual([-1, null, 'missing'])
})
