import { expect, test } from 'vitest'
import { angleState, fallback, parseAngles, stored, type Angle, type AngleList } from './angles'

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
