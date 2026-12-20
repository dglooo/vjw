import { expect, test } from 'vitest'
import { eyesExample, type Fragment } from '../composition'
import { editPoint } from './automationEdit'

test('AP-T7 edits switch source without shifting the point or changing its neighbor', () => {
  const original = eyesExample().fragments[0]
  const first = original.maps!.eyeOrbit!.points[0]
  const edited = editPoint(original, 'eyeOrbit', 'ms', first.at, { ...first, source: 'off', amount: .6, speed: 2 }) as Fragment
  expect(edited.maps!.eyeOrbit!.points).toEqual([
    { at: 0, source: 'off', amount: .6, speed: 2 },
    original.maps!.eyeOrbit!.points[1],
  ])
  expect(first.source).toBe('hats')
})

test('AP-T8 rejects collisions, invalid times and unit changes before committing', () => {
  const original = eyesExample().fragments[0]
  const point = original.maps!.eyeOrbit!.points[0]
  for (const at of [4000, -1, 3600000, .5, NaN]) {
    expect(editPoint(original, 'eyeOrbit', 'ms', point.at, { ...point, at })).toBeTypeOf('string')
  }
  expect(editPoint(original, 'eyeOrbit', 'tick', point.at, point)).toBeTypeOf('string')
  const moved = editPoint(original, 'eyeOrbit', 'ms', point.at, { ...point, at: 5000 }) as Fragment
  expect(moved.maps!.eyeOrbit!.points.map(p => p.at)).toEqual([4000, 5000])
  expect(point.at).toBe(0)
})

test('AP-T8 removing the last point unsets the track and then the maps object', () => {
  const original = eyesExample().fragments[0]
  const trimmed = editPoint(original, 'eyeOrbit', 'ms') as Fragment
  expect(trimmed.maps).toEqual({ phaserDepth: original.maps!.phaserDepth })
  const empty = editPoint(trimmed, 'phaserDepth', 'tick', 0) as Fragment
  expect(empty).not.toHaveProperty('maps')
  const added = editPoint({ bars: 2, stageFx: 'vignette' }, 'vignette', 'tick', undefined,
    { at: 31, source: 'snare', amount: .5 }) as Fragment
  expect(added.maps?.vignette).toEqual({ unit: 'tick', points: [{ at: 31, source: 'snare', amount: .5 }] })
})
