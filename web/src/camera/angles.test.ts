import { expect, test } from 'vitest'
import type { Sync } from '../audio/sync'
import type { Step } from '../lightGate'
import { angleState, fallback, parseAngles, press, stepTake, stored, TAKE_GAP, type Angle, type AngleList, type Pending, type TakeIn, type Timing } from './angles'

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
