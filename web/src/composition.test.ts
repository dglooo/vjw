import { expect, test } from 'vitest'
import { eyesExample, parseCompositions, scoreError, span } from './composition'

const eyes = { ...eyesExample(), id: 'one' }

test('SB-T1 one editable 32-bar score, half-open spans and a clamped final hold', () => {
  expect(parseCompositions([eyes])).toEqual([eyes])
  expect(eyesExample().fragments[1]).not.toBe(eyes.fragments[1])
  expect(span(eyes, 15.75)).toEqual({ total: 32, ordinal: 0, start: 0, end: 16, local: 15.75 })
  expect(span(eyes, 16)).toEqual({ total: 32, ordinal: 1, start: 16, end: 24, local: 0 })
  expect(span(eyes, 24.25)).toEqual({ total: 32, ordinal: 2, start: 24, end: 32, local: .25 })
  expect(span(eyes, Infinity)).toMatchObject({ ordinal: 2, local: 8 })
})

test('SB-T1 reject entire malformed collection, including sparse, fractional and overflowing values', () => {
  for (const value of [null, {}, new Array(1), [eyes, eyes], ...[
    { id: ' ' }, { name: ' ' }, { name: ' x' }, { scene: ' ' }, { keys: [] },
    { fragments: [] }, { fragments: new Array(1) }, { fragments: [{ bars: Math.floor(Number.MAX_SAFE_INTEGER / 4) }, { bars: 1 }] },
    ...[0, -1, .5, NaN, Infinity, 'hold', '1', Number.MAX_SAFE_INTEGER].map(bars => ({ fragments: [{ bars }] })),
  ].map(patch => [{ ...eyes, ...patch }])]) {
    expect(typeof parseCompositions(value)).toBe('string')
  }
})

test('SB-T4 only permitted choices on the requested source, with indexed failure reasons', () => {
  for (const patch of [
    { portrait: 'photo', preset: 'Original' }, { portrait: 'phrase' }, { portrait: 'phrase', preset: 'Original' },
    { portrait: 'unknown' }, { preset: ' ' }, { camera: 'show' }, { stageFx: 'flash' }, { mask: 'mask' },
    { routing: true }, { onDrop: 'next' }, { id: 'id' }, { scene: eyes.scene }, { composition: {} }, { time: 1 },
  ]) {
    expect(parseCompositions([eyes, { ...eyes, id: 'two', fragments: [{ bars: 1 }, { bars: 2, ...patch }] }]))
      .toMatch(/Сцена 2.*Фрагмент 2/)
  }
  for (const scene of ['vs2', 'vs3', 'milkdrop']) {
    expect(scoreError(scene, { name: 'A', fragments: eyes.fragments })).toMatch(/Фрагмент 1/)
    expect(scoreError(scene, { name: 'A', fragments: [{ bars: 1, mask: 'Grid', stageFx: 'vignette' }] })).toBeNull()
  }
})
