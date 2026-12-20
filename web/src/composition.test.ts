import { legacyEyes } from './legacyEyes.fixture'
import { expect, test } from 'vitest'
import { lastPoint } from './automation'
import { openScore, prepareScore, reviseClip, parseCompositions, scoreError, span } from './composition'

const eyes = { ...legacyEyes(), id: 'one' }

test('SB-T1 one editable 32-bar score, half-open spans and a clamped final hold', () => {
  expect(parseCompositions([eyes])).toEqual([eyes])
  expect(legacyEyes().fragments[1]).not.toBe(eyes.fragments[1])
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

test('SB-T1 independent clip keys retain selection through insert, move and delete', () => {
  const a = openScore(eyes, eyes, 1)
  const b = reviseClip(a, a.selected, 'copy')
  expect(b.value.fragments[2]).toEqual(eyes.fragments[1])
  expect(b.value.fragments[2]).not.toBe(b.value.fragments[1])
  expect(b.keys[2]).toBe(b.selected)
  const c = reviseClip(b, b.selected, 0)
  expect(c.keys[0]).toBe(b.selected)
  const d = reviseClip(c, c.selected, 'delete')
  expect(d.selected).toBe(a.keys[0])
  expect(d.value).toEqual(legacyEyes())
  expect(reviseClip(d, b.selected, 'add')).toBe(d)
  expect(a.dirty).toBe(false)
})

test('SB-T2 stale scene after switching, invalid totals and colliding copies preserve the saved source', () => {
  const a = openScore(eyes, eyes)
  const other = openScore(eyes, eyes)
  expect(reviseClip(other, a.selected, 'copy')).toBe(other)
  expect(prepareScore(a, [{ ...eyes }])).toMatch(/заново/)
  expect(prepareScore(a, [eyes], ' ' + eyes.name)).toMatch(/уже есть/)
  expect(prepareScore(openScore(eyes), [eyes], undefined, true)).toEqual(legacyEyes())
  expect(prepareScore(a, [], ' New ')).toMatchObject({ name: 'New' })
  const tooLong = reviseClip(a, a.selected, { bars: Math.floor(Number.MAX_SAFE_INTEGER / 4) })
  expect(prepareScore(tooLong, [eyes])).toMatch(/слишком много/)
  expect(eyes.fragments).toEqual(legacyEyes().fragments)
})

const orbit = {
  unit: 'ms' as const,
  points: [
    { at: 0, source: 'hats' as const, amount: 1, speed: 1.5 },
    { at: 4000, source: 'kick' as const, amount: .9, speed: 1.2 },
  ],
}
const depth = { unit: 'tick' as const, points: [{ at: 0, source: 'fixed' as const, amount: .65 }] }
const phrase = { bars: 8, portrait: 'phrase' as const, preset: 'Phaser', maps: { eyeOrbit: orbit, phaserDepth: depth } }

test('AP-T1 repeated fragments own their tracks and all nested points', () => {
  const draft = openScore({ ...eyes, fragments: [phrase] })
  const [original, copy] = reviseClip(draft, draft.selected, 'copy').value.fragments
  const maps = copy.maps!
  maps.eyeOrbit!.points[1].speed = 2
  maps.eyeOrbit!.points.pop()
  maps.phaserDepth!.unit = 'ms'
  maps.phaserDepth!.points[0].amount = 0
  delete maps.eyeOrbit
  expect(original).toEqual(phrase)
  expect(original.maps).not.toBe(phrase.maps)
})

test('AP-T1 exact local lookup and inclusive endpoints on independent tracks', () => {
  expect(lastPoint(orbit, 8, 3.999999)).toBe(orbit.points[0])
  expect(lastPoint(orbit, 0, 4)?.source).toBe('kick')
  expect(lastPoint(undefined, 1, 1)).toBeUndefined()
  const tick = { ...depth, points: [{ ...depth.points[0], at: 127 }] }
  expect(lastPoint(tick, 7.93749, 999)).toBeUndefined()
  expect(lastPoint(tick, 7.9375, 0)).toBe(tick.points[0])

  const full = Array.from({ length: 128 }, (_, at) => ({ at, amount: 0, source: 'snare' }))
  for (const maps of [
    phrase.maps,
    { eyeOrbit: { unit: 'ms', points: [
      { at: 0, source: 'off', speed: .05, amount: 0 },
      { at: 3599999, source: 'fixed', speed: 2, amount: 1 },
    ] }, phaserDepth: tick },
    { phaserDepth: { unit: 'tick', points: full } },
  ]) {
    const valid = { ...eyes, fragments: [{ ...phrase, maps }] }
    expect(parseCompositions([valid])).toEqual([valid])
  }
})

test('AP-T1 a bad mapping rejects the whole collection with fragment and parameter context', () => {
  const first = orbit.points[0]
  const badPoints = [
    [], new Array(1), [null], [{}], 'bad', Array.from({ length: 129 }, (_, at) => ({ ...first, at })),
    Object.assign([first], { extra: true }), [first, first], [...orbit.points].reverse(),
    ...[-1, .1, '0', NaN, Infinity, 3600000].map(at => [{ ...first, at }]),
    ...[undefined, null, 0, .049, 2.01, NaN, Infinity, '1'].map(speed => [{ ...first, speed }]),
    ...[undefined, null, -.01, 1.01, NaN, Infinity, '1'].map(amount => [{ ...first, amount }]),
    ...[undefined, 'bass', 'Kick', null].map(source => [{ ...first, source }]),
    [{ ...first, fx: true }], [depth.points[0]],
  ]
  for (const maps of [
    undefined, false, null, [], {}, { flash: orbit }, { eyeOrbit: null }, { eyeOrbit: [] }, { eyeOrbit: {} },
    { eyeOrbit: { ...orbit, unit: 'seconds' } }, { eyeOrbit: { ...orbit, extra: true } },
    { phaserDepth: orbit }, { phaserDepth: { ...depth, points: [{ ...depth.points[0], speed: undefined }] } },
    ...badPoints.map(points => ({ eyeOrbit: { ...orbit, points } })),
    ...[-1, .5, 128].map(at => ({ eyeOrbit: { unit: 'tick', points: [{ ...first, at }] } })),
  ]) {
    const bad = { ...eyes, id: 'two', fragments: [{ bars: 1 }, { ...phrase, maps }] }
    expect(parseCompositions([eyes, bad])).toMatch(/Сцена 2.*Фрагмент 2/)
  }
  const huge = { ...phrase, bars: 2 ** 50, maps: { eyeOrbit: { unit: 'tick', points: [{ ...first, at: 2 ** 53 }] } } }
  expect(scoreError(eyes.scene, { name: 'A', fragments: [huge] })).toMatch(/eyeOrbit.*точка 1/)
})

test('AP-T1 fail closed on short clips, incompatible source and treatment changes', () => {
  const tick = { ...depth, points: [{ ...depth.points[0], at: 16 }] }
  const score = { name: 'A', fragments: [{ ...phrase, bars: 2, maps: { phaserDepth: tick } }] }
  const draft = openScore({ ...score, scene: eyes.scene })
  expect(prepareScore(draft, [])).toEqual(draft.value)
  for (const edit of [{ bars: 1, maps: { phaserDepth: tick } }, { bars: 1, preset: 'Phaser', maps: phrase.maps },
    { ...phrase, bars: 1, maps: { phaserDepth: tick } }, { bars: 1, portrait: 'photo' as const, maps: phrase.maps }]) {
    expect(prepareScore(reviseClip(draft, draft.selected, edit), [])).toMatch(/Фрагмент 1/)
  }
  expect(scoreError('ordinary', score)).toMatch(/Фрагмент 1/)
  expect(scoreError(eyes.scene, score, 1)).toMatch(/нужно 2/)
})
