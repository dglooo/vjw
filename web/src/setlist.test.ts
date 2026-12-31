import { expect, test } from 'vitest'
import { legacyEyes } from './legacyEyes.fixture'
import { appendComposition, applySelectedBars, BARS, editFields, fillGap, compositionCue, recipeKey, replaceComposition, appendScene, liveConflict, openDraft, prepareDraft, reviseRow, staleConflict, suggestName, SLIT_LOOP_NODE, SLIT_LOOP_SCENE, deleteCue, duplicateCue, eyesStarter, importSets, parseSets, reorder, seconds, setFile, slitLoop, targetDrop, type Cue, type Draft, type SetList } from './setlist'

test('parseSets keeps the good cues and sets, and drops each bad one with its reason', () => {
  const good = { scene: 'builtin:tunnel', preset: 'hall', bars: 16, transition: 'gl/Swirl' }
  expect(
    parseSets([
      {
        name: 'Friday',
        cues: [good, { scene: 'builtin:plexus', bars: 'hold', extra: 1 }, { bars: 4 }, { scene: 'x', bars: 0 }, { scene: 'x', bars: 2.5 }, { scene: 'x', bars: 4, preset: 3 }, { scene: 'x', bars: 4, transition: '' }, 'cue'],
      },
      { name: ' ', cues: [] },
      { name: 'no list' },
      { name: 'empty', cues: [] },
    ]),
  ).toEqual({
    sets: [
      { name: 'Friday', cues: [good, { scene: 'builtin:plexus', bars: 'hold' }] }, // a cue keeps its own keys only
      { name: 'empty', cues: [] },
    ],
    dropped: [
      'set "Friday", cue 3: no scene id',
      'set "Friday", cue 4: bars 0: a whole number ≥ 1 or "hold"',
      'set "Friday", cue 5: bars 2.5: a whole number ≥ 1 or "hold"',
      'set "Friday", cue 6: preset: not a name',
      'set "Friday", cue 7: transition: not an id',
      'set "Friday", cue 8: not a cue',
      'set 2: no name',
      'set "no list": no cue list',
    ],
  })
  expect(parseSets(null)).toEqual({ sets: [], dropped: [] }) // nothing stored
  expect(parseSets({ name: 'not a list' }).sets).toEqual([])
})

test('a cue\'s switches parse; a bad value drops its cue with the reason', () => {
  const on = { scene: 'a', bars: 4, text: false, analysis: true }
  expect(parseSets([{ name: 'S', cues: [on, { scene: 'b', bars: 4, text: 'on' }, { scene: 'c', bars: 4, analysis: 1 }, { scene: 'd', bars: 4, text: null }]}])).toEqual({
    sets: [{ name: 'S', cues: [on] }],
    dropped: ['set "S", cue 2: text "on": true, false or absent', 'set "S", cue 3: analysis 1: true, false or absent', 'set "S", cue 4: text null: true, false or absent'],
  })
})

test('a cue\'s track time parses (seconds ≥ 0); a bad one drops its cue with the reason; m:ss reads as seconds', () => {
  const at = { scene: 'a', bars: 4, time: 90.5 }
  expect(parseSets([{ name: 'S', cues: [at, { scene: 'b', bars: 4, time: -1 }, { scene: 'c', bars: 4, time: '1:30' }, { scene: 'd', bars: 4, time: null }] }])).toEqual({
    sets: [{ name: 'S', cues: [at] }],
    dropped: ['set "S", cue 2: time -1: seconds ≥ 0 or absent', 'set "S", cue 3: time "1:30": seconds ≥ 0 or absent', 'set "S", cue 4: time null: seconds ≥ 0 or absent'],
  })
  expect(['1:30', ' 0:05 ', '72:00', '1:60', '1:5', '90', '', '-1:00'].map(seconds)).toEqual([90, 5, 4320, null, null, null, null, null])
})

test('a set file round-trips; a taken name gets a suffix, both kept; a bad file reports its reasons and keeps the good cues', () => {
  const set: SetList = { name: 'Friday', cues: [{ scene: 'builtin:tunnel', preset: 'hall', bars: 16, transition: 'gl/Swirl', text: true }, { scene: 'x', bars: 'hold', analysis: false }] }
  expect(importSets([], setFile([set]))).toEqual({ sets: [set], dropped: [] })
  expect(importSets([set], setFile([set, set])).sets.map((s) => s.name)).toEqual(['Friday (2)', 'Friday (3)'])
  expect(importSets([], JSON.stringify([set])).sets).toEqual([set]) // a bare list, as vjw.sets holds
  expect(importSets([], JSON.stringify({ sets: [{ name: 'A', cues: [set.cues[0], { bars: 4 }] }, { cues: [] }] }))).toEqual({
    sets: [{ name: 'A', cues: [set.cues[0]] }],
    dropped: ['set "A", cue 2: no scene id', 'set 2: no name'],
  })
  const bad = importSets([set], '{"sets": [')
  expect(bad.sets).toEqual([])
  expect(bad.dropped).toHaveLength(1)
  expect(bad.dropped[0]).toMatch(/^not a set file: /)
  expect(importSets([], JSON.stringify({ v: 1, scenes: [] }))).toEqual({ sets: [], dropped: [] }) // a library file: no set
})

test('reorder keeps every cue once, at each drop line', () => {
  const cues = ['a', 'b', 'c', 'd'].map((scene) => ({ scene, bars: 4 }))
  for (let from = 0; from < cues.length; from++)
    for (let at = 0; at <= cues.length; at++) {
      const out = reorder(cues, from, at)
      expect(new Set(out)).toEqual(new Set(cues))
      expect(out).toHaveLength(cues.length)
    }
  expect(reorder(cues, 0, 4).map((c) => c.scene).join('')).toBe('bcda') // past the last
  expect(reorder(cues, 3, 0).map((c) => c.scene).join('')).toBe('dabc')
  expect(reorder(cues, 1, 2)).toEqual(cues) // its own line: no move
})

test('T1 links survive edits, repeated scenes, absent scenes and two renamed imports', () => {
  const rows: Cue[] = [
    { scene: 'a', bars: 1, mask: 'Off', stageFx: 'scanlines' },
    { scene: 'a', bars: 'hold', preset: 'missing', mask: 'Scene', stageFx: 'vignette' },
    { scene: 'gone', bars: 4, time: 5, id: '1', onDrop: 'next' },
  ]
  const linked = targetDrop(targetDrop(rows, 0, 1), 1, 2)
  expect(rows[1].id).toBeUndefined()
  expect(linked.map((c) => c.id)).toEqual([undefined, '2', '1'])
  const copy = duplicateCue(linked, 1)
  expect(copy[2]).toEqual({ ...copy[1], id: '3', onDrop: { cueId: '1' } })
  const cues = reorder(copy, 3, 0)
  expect(cues[2]).toBe(linked[1])
  const doc = { name: 'A', cues }
  const { sets, dropped } = parseSets([doc], () => false)
  expect({ sets, dropped }).toEqual({ sets: [doc], dropped: [] })
  const one = importSets(sets, setFile(sets))
  const two = importSets([...sets, ...one.sets], setFile(sets))
  expect(one.sets).toEqual([{ ...doc, name: 'A (2)' }])
  expect(two.sets).toEqual([{ ...doc, name: 'A (3)' }])
  const rest = deleteCue(cues, 0)
  expect(rest.cleared).toBe(2)
  expect(rest.cues.map((c) => c.onDrop)).toEqual([{ cueId: '2' }, undefined, undefined])
  expect(targetDrop(rest.cues, 0, null)[0]).toEqual(rows[0])
  expect(targetDrop(rest.cues, 0, 'next')[0].onDrop).toBe('next')
  expect(() => targetDrop(rest.cues, 1, 1)).toThrow(RangeError)
})

test.each([
  ['id', null], ['id', 3], ['id', '  '], ['id', 'dest'],
  ['onDrop', null], ['onDrop', 'hold'], ['onDrop', {}], ['onDrop', { cueId: null }],
  ['onDrop', { cueId: 'dest', also: true }], ['onDrop', { cueId: 'gone' }], ['onDrop', { cueId: 'self' }],
  ['mask', null], ['mask', 'Live'], ['mask', 1], ['stageFx', null], ['stageFx', 'Off'], ['stageFx', false],
  ['bars', -1], ['analysis', 1],
] as const)('T2 rejects linked Set atomically for %s %j', (field, value) => {
  const good = { name: 'keep', cues: [{ scene: 'a', bars: 1 }] }
  const bad = { name: 'broken', cues: [{ scene: 'a', bars: 1, id: 'dest' }, { scene: 'x', bars: 1, id: 'self', [field]: value }] }
  const result = importSets([], JSON.stringify([bad, good]))
  expect(result.sets).toEqual([good])
  expect(result.dropped).toEqual([expect.stringContaining('set "broken", cue 2: ' + field)])
})

test('SLIT VISION II starter is five linked, editable cues and exactly 64 bars', () => {
  const presets = ['Clean Drop', 'Original', 'Phaser']
  const set = slitLoop([], SLIT_LOOP_NODE, presets)!
  expect(SLIT_LOOP_SCENE).toBe('builtin:slit-vision-ii')
  expect(SLIT_LOOP_NODE).toBe('native/slit-vision-ii')
  expect(set.name).toBe('SLIT VISION II loop')
  expect(set.cues.every((c) => c.scene === SLIT_LOOP_SCENE)).toBe(true)
  expect(set.cues.map((c) => [c.id, c.preset, c.bars, c.mask, c.stageFx ?? 'Live', c.onDrop])).toEqual([
    ['1', 'Clean Drop', 8, 'Scene', 'Live', { cueId: '3' }],
    ['2', 'Original', 16, 'Fine slits', 'scanlines', { cueId: '3' }],
    ['3', 'Phaser', 16, 'Scene', 'Live', { cueId: '4' }],
    ['4', 'Clean Drop', 16, 'Scene', 'vignette', { cueId: '3' }],
    ['5', 'Original', 8, 'Vertical', 'Live', { cueId: '3' }],
  ])
  expect(set.cues.reduce((n, c) => n + Number(c.bars), 0)).toBe(64)
  expect(parseSets(JSON.parse(JSON.stringify([set])))).toEqual({ sets: [set], dropped: [] })
  const copy = slitLoop([set, { ...set, name: 'SLIT VISION II loop (2)' }], SLIT_LOOP_NODE, presets)!
  expect(copy.name).toBe('SLIT VISION II loop (3)')
  copy.cues[0].bars = 'hold'
  expect(set.cues[0].bars).toBe(8)
  expect(importSets([set], setFile([set]))).toEqual({ sets: [{ ...set, name: 'SLIT VISION II loop (2)' }], dropped: [] })
  expect(slitLoop([], undefined, presets)).toBeUndefined()
  expect(slitLoop([], 'native/slit-vision', presets)).toBeUndefined()
  expect(slitLoop([], SLIT_LOOP_NODE, ['Clean Drop', 'Original', 'phaser'])).toBeUndefined()
})

test('Studio T5 session keys move, select the copy and neighbor, ignore stale events and preserve links', () => {
  let draft = openDraft([], null)
  draft = appendScene(appendScene(draft, 'a'), 'b')
  expect(draft.value.cues).toEqual([{ scene: 'a', bars: 'hold' }, { scene: 'b', bars: 'hold' }])
  const [a, b] = draft.keys
  draft = reviseRow(draft, b, targetDrop(draft.value.cues, 1, 0))
  expect(reviseRow(draft, b, 1)).toBe(draft)
  expect(reviseRow(draft, b, 2)).toBe(draft)
  const moved = reviseRow(draft, a, 2)
  expect(moved.keys).toEqual([b, a])
  expect(moved.selected).toBe(a)
  const copied = reviseRow(moved, b, 'copy')
  expect(copied.selected).toBe(copied.keys[1])
  expect(copied.value.cues[1].onDrop).toEqual({ cueId: copied.value.cues[2].id })
  const removed = reviseRow(copied, a, 'delete')
  expect(removed.selected).toBe(copied.selected)
  expect(removed.value.cues.map(c => c.onDrop)).toEqual([undefined, undefined])
  expect(reviseRow(removed, a, 'delete')).toBe(removed)
  expect(reviseRow(removed, b, 'delete').selected).toBe(copied.selected)
})

test('Set duration menu offers 48 bars between 32 and 64', () => {
  expect(BARS).toEqual([1, 2, 4, 8, 16, 32, 48, 64, 128, 256])
})

function changeBars(draft: Draft, bars: Cue['bars']) {
  const row = draft.keys.indexOf(draft.selected!)
  const cues = draft.value.cues
  const edit = cues.with(row, { ...cues[row], bars })
  const next = editFields(draft, edit, cue => cue.scene !== 'missing')
  if (typeof next === 'string') throw Error(next)
  return next
}

test('Studio keeps downstream marks with draft-only gaps until each is filled or restored', () => {
  const base: SetList = { name: 'Set', cues: ['a', 'b', 'c', 'd', 'e'].map(scene => ({ scene, bars: 32 })) }
  base.cues = targetDrop(base.cues, 2, 3)
  base.cues[3].preset = 'Original'
  const draft = openDraft([base], base, 2)
  const before = structuredClone(draft)
  const next = changeBars(draft, 16)
  const lengths = (d: typeof draft) => d.value.cues.map(c => c.bars)
  expect(lengths(next)).toEqual([32, 32, 16, 32, 32])
  const [, , key, other] = draft.keys
  expect(next.keys).toBe(draft.keys)
  expect(next.selected).toBe(key)
  expect(next.gaps).toEqual({ [key]: 16 })
  for (const i of [0, 1, 3, 4]) expect(next.value.cues[i]).toBe(draft.value.cues[i])
  const smaller = changeBars(next, 8)
  expect(smaller.gaps).toEqual({ [key]: 24 })
  const bigger = changeBars(smaller, 17)
  expect(bigger.gaps).toEqual({ [key]: 15 })
  const undo = changeBars(bigger, 32)
  expect(undo.gaps).toEqual({})
  expect(undo.value).toEqual(base)
  expect(() => changeBars(next, 33)).toThrow(/32/)
  expect(() => changeBars(next, 'hold')).toThrow(/пустые/)
  expect(changeBars(draft, 48).value.cues[2].bars).toBe(48)
  expect(applySelectedBars(next)).toBe(next)
  expect(reviseRow(next, key, 'delete')).toBe(next)
  expect(reviseRow(next, key, 'copy').gaps).toEqual(next.gaps)
  expect(reviseRow(next, key, 0).gaps).toEqual(next.gaps)
  const two = changeBars({ ...next, selected: other }, 8)
  expect(two.gaps).toEqual({ [key]: 16, [other]: 24 })
  const one = fillGap(two, other, 'y')
  expect(one.gaps).toEqual({ [key]: 16 })
  expect(prepareDraft(one, [base], null)).toMatch(/пустые/)
  expect(prepareDraft(one, [base], null, 'Copy')).toMatch(/пустые/)
  const full = fillGap(one, key, 'x')
  expect(full.gaps).toEqual({})
  expect(full.selected).toBe(full.keys[3])
  expect(full.keys.filter(k => draft.keys.includes(k))).toEqual(draft.keys)
  expect(draft).toEqual(before)
  const saved = prepareDraft(full, [base], null)
  if (typeof saved === 'string') throw Error(saved)
  const [a, b, c, d, e] = base.cues
  expect(importSets([], setFile(saved.next)).sets).toEqual([{ ...base, cues: [
    a, b, { ...c, bars: 16 }, { scene: 'x', bars: 16 }, { ...d, bars: 8 }, { scene: 'y', bars: 24 }, e,
  ] }])
})

test('Studio duration changes leave neighbours intact across holds, pins, scores and missing scenes', () => {
  const a = { scene: 'a', bars: 32 }
  const b = { scene: 'b', bars: 32 }
  const missing = { scene: 'missing', bars: 32 }
  const pin = { scene: 'p', bars: 32, time: 0 }
  const hold: Cue = { scene: 'h', bars: 'hold' }
  const score = compositionCue(legacyEyes())
  for (const cues of [
    [a], [a, missing, b], [missing, b], [pin, b], [a, pin], [a, b, pin], [a, b, missing, pin],
    [a, hold], [hold, b], [a, score], [score, b], [a, { ...b, bars: Math.floor(Number.MAX_SAFE_INTEGER / 4) }],
  ]) {
    const draft = openDraft([], { name: 'Set', cues })
    const next = changeBars(draft, 16)
    expect(next.value.cues).toEqual([{ ...cues[0], bars: 16 }, ...cues.slice(1)])
  }
  const waiting = openDraft([], { name: 'Set', cues: [pin, a, b] }, 1)
  expect(changeBars(waiting, 16).value.cues[2]).toBe(waiting.value.cues[2])
  const draft = openDraft([], { name: 'Set', cues: [a, b] })
  const drop = targetDrop(draft.value.cues, 0, 1)
  expect(editFields(draft, drop, () => true)).toMatchObject({ gaps: {}, value: { cues: drop } })
  expect(changeBars(openDraft([], { name: 'Set', cues: [missing, b] }), 16).gaps).toEqual({})
  expect(changeBars(draft, 'hold').value.cues).toEqual([{ ...a, bars: 'hold' }, b])
})

test('Studio applies 32 bars to newly appended manual scenes', () => {
  const added = ['a', 'b', 'c'].reduce(appendScene, openDraft([], null))
  const first = { ...added, selected: added.keys[0] }
  const draft = reviseRow(first, first.selected, first.value.cues.with(0, { scene: 'a', bars: 32 }))
  expect(draft.value.cues.map(c => c.bars)).toEqual([32, 'hold', 'hold'])
  const next = applySelectedBars(draft)
  expect(next.value.cues.map(c => c.bars)).toEqual([32, 32, 32])
  expect(next.selected).toBe(first.selected)
  expect(next.keys).toBe(first.keys)
  expect(applySelectedBars(next)).toBe(next)
})

test.each([16, 48, 186])('Studio applies %i bars to all ordinary rows without changing marks or compositions', bars => {
  const base: SetList = { name: 'Микс · 32 такта', cues: [
    { scene: 'a', bars: 32, time: 10, id: 'a', onDrop: { cueId: 'b' }, preset: 'Original', transition: 'own/crossfade' },
    { scene: 'b', bars, onDrop: 'next' },
    { scene: 'c', bars: 'hold', time: 90, preset: 'Manual' },
    compositionCue(legacyEyes()),
    { scene: 'd', bars: 8, id: 'b', mask: 'Vertical', stageFx: 'scanlines', analysis: true, text: false },
  ] }
  const draft = openDraft([base], base, 1)
  const before = structuredClone(draft)
  const [a, b, hold, score, d] = before.value.cues
  const next = applySelectedBars(draft)
  expect(next).toEqual({ ...before, dirty: true, value: { ...base, cues: [{ ...a, bars }, b, { ...hold, bars }, score, { ...d, bars }] } })
  expect(draft).toEqual(before)
  expect(next.base).toBe(base)
  expect(next.keys).toBe(draft.keys)
  for (const i of [1, 3]) expect(next.value.cues[i]).toBe(draft.value.cues[i])
  expect(applySelectedBars(next)).toBe(next)
})

test('Studio skips a missing, held, scored or invalid source and leaves a uniform draft clean', () => {
  const draft = openDraft([], { name: 'A', cues: [
    { scene: 'a', bars: 16 }, { scene: 'b', bars: 16 }, compositionCue(legacyEyes()),
  ] })
  for (const selected of [null, -1, ...draft.keys]) {
    const pick = { ...draft, selected }
    expect(applySelectedBars(pick)).toBe(pick)
  }
  for (const bars of ['hold', 0, 1.5, Infinity] as const) {
    const bad = openDraft([], { name: 'B', cues: [{ scene: 'a', bars }, { scene: 'b', bars: 8 }] })
    expect(applySelectedBars(bad)).toBe(bad)
  }
  expect(draft.dirty).toBe(false)
})

test('Studio bulk duration edits can save a copy while live and round-trip after an inactive save', () => {
  const base: SetList = { name: 'Микс · 32 такта', cues: [{ scene: 'a', bars: 16 }, { scene: 'b', bars: 'hold', transition: 'own/crossfade' }] }
  const edit = applySelectedBars(openDraft([base], base))
  const expected = { ...base, cues: [base.cues[0], { ...base.cues[1], bars: 16 }] }
  expect(prepareDraft(edit, [base], base)).toBe(liveConflict)
  const copy = prepareDraft(edit, [base], base, 'Копия')
  const save = prepareDraft(edit, [base], null)
  if (typeof copy === 'string' || typeof save === 'string') throw Error('Cannot save draft')
  expect(copy.next).toEqual([base, { ...expected, name: 'Копия' }])
  expect(copy.next[0]).toBe(base)
  expect(base.cues[1].bars).toBe('hold')
  expect(importSets([], setFile(save.next))).toEqual({ sets: [expected], dropped: [] })
})

test('Studio T6 detached draft replaces by identity only, tolerates legacy duplicates and copies while live or stale', () => {
  const base: SetList = { name: ' Вечер ', cues: [{ scene: 'a', bars: 186 }, { scene: 'b', bars: 'hold' }] }
  const live = structuredClone(base)
  const sets = [live, base]
  const draft = openDraft(sets, base)
  expect(draft.value.cues[0]).not.toBe(base.cues[0])
  const edit = reviseRow(draft, draft.keys[1], 0)
  expect(edit.dirty).toBe(true)
  const result = prepareDraft(edit, sets, live)
  if (typeof result === 'string') throw Error(result)
  expect(result.next[0]).toBe(live)
  expect(result.next[1].name).toBe(base.name)
  expect(result.next[1].cues.map(c => c.bars)).toEqual(['hold', 186])
  expect(parseSets(JSON.parse(setFile(result.next)).sets).sets).toEqual(result.next)
  expect(prepareDraft(edit, sets, base)).toBe(liveConflict)
  expect(prepareDraft(edit, [live], live)).toBe(staleConflict)
  expect(prepareDraft(edit, [live], live, ' Вечер')).toMatch(/уже есть/)
  expect(prepareDraft(edit, sets, live, '  ')).toMatch(/название/)
  const copy = prepareDraft(edit, [live], live, ' ' + suggestName(sets, 'Вечер') + ' ')
  if (typeof copy === 'string') throw Error(copy)
  expect(copy.next[0]).toBe(live)
  expect(copy.next[1].name).toBe('Вечер (2)')
  expect(copy.saved.cues.every(c => !c.id)).toBe(true)
  expect(base.cues[0].bars).toBe(186)
})

test('SB-T1 atomic Set round trip preserves missing positions and every nested recipe field', () => {
  const cue = compositionCue(legacyEyes())
  const set = { name: 'A', cues: [{ scene: 'missing', bars: 8 }, cue] }
  const parsed = parseSets([set], () => false)
  expect(parsed).toEqual({ sets: [set], dropped: [] })
  expect(parsed.sets[0].cues[1].composition).not.toBe(cue.composition)
  expect(importSets([], setFile([set]))).toEqual(parsed)
  for (const invalid of [
    { bars: 33 }, { bars: 'hold' }, { onDrop: 'next' }, { stageFx: 'scanlines' }, { mask: 'Off' }, { preset: 'Original' },
    { composition: { ...cue.composition, scene: cue.scene } }, { composition: null },
  ]) {
    const bad = parseSets([{ ...set, cues: [set.cues[0], { ...cue, ...invalid }] }])
    expect(bad.sets).toEqual([])
    expect(bad.dropped[0]).toMatch(/cue 2/)
  }
  const key = recipeKey([cue], [0])
  for (const field of ['bars', 'portrait', 'camera', 'mask', 'preset', 'stageFx', 'name']) {
    const copy = structuredClone(cue)
    if (field === 'name') copy.composition!.name = 'edited'
    else Object.assign(copy.composition!.fragments[1], { [field]: 'edited' })
    expect(recipeKey([copy], [0])).not.toBe(key)
  }
})

test('SB-T12 duplicate and move nested copies without arming legacy autopilot, target explicitly', () => {
  const source = legacyEyes()
  const dirty = appendScene(openDraft([], null), 'untouched')
  const draft = appendComposition(dirty, source)
  const row = draft.value.cues[1]
  expect(row.bars).toBe(32)
  expect(row.composition!.fragments[1]).not.toBe(source.fragments[1])
  expect(draft.value.cues[0]).toBe(dirty.value.cues[0])
  const copy = reviseRow(draft, draft.selected!, 'copy')
  const moved = reviseRow(copy, copy.selected!, 0)
  expect(moved.value.cues[0].composition!.fragments[0]).not.toBe(row.composition!.fragments[0])
  expect(moved.value.cues.every(c => !c.id && !c.onDrop && !c.mask && !c.stageFx)).toBe(true)
  const linked = targetDrop(draft.value.cues, 0, 1)
  const quick = duplicateCue(linked, 1)
  expect(quick[1].id).toBeTruthy()
  expect(quick[2]).not.toHaveProperty('id')
  expect(quick[2].composition!.fragments[1]).not.toBe(quick[1].composition!.fragments[1])
  expect(parseSets([{ name: 'test', cues: quick }]).dropped).toEqual([])
})

test('SB-T7 explicit stopped replacement keeps the row key, inbound links and timing, rejects a stale target', () => {
  const original = { ...compositionCue(legacyEyes()), transition: 'fade', text: false, analysis: true, time: 1, id: 'id' }
  const base = { name: 'A', cues: [original] }
  const draft = openDraft([base], base)
  const expected = draft.value.cues[0], key = draft.keys[0]
  const source = { scene: 'new', name: 'B', fragments: [{ bars: 1 }] }
  expect(replaceComposition(draft, key, expected, source, base)).toBe(liveConflict)
  expect(replaceComposition(draft, key, original, source, null)).toBe(staleConflict)
  expect(replaceComposition(draft, -1, expected, source, null)).toBe(staleConflict)
  const changed = replaceComposition(draft, key, expected, source, null)
  if (typeof changed === 'string') throw Error(changed)
  expect(changed.selected).toBe(key)
  expect(changed.value.cues).toEqual([{ ...original, ...compositionCue(source) }])
  expect(changed.value.cues[0].composition!.fragments[0]).not.toBe(source.fragments[0])
})

test('SB-T7 SB-T12 switch Set or edit its target before replacement, preserve other dirty rows', () => {
  const original = legacyEyes()
  const first = appendScene(openDraft([], null), 'x')
  const a = appendComposition(first, original)
  const b = appendComposition(a, original)
  const row = a.value.cues[1]
  expect(b.value.cues[0]).toBe(first.value.cues[0])
  expect(row.composition!.fragments[0]).not.toBe(b.value.cues[2].composition!.fragments[0])
  const switched = openDraft([b.value], b.value)
  expect(replaceComposition(switched, a.keys[1], row, original, null)).toBe(staleConflict)
  const timed = reviseRow({ ...b, selected: a.keys[1] }, a.keys[1], b.value.cues.with(1, { ...row, time: 1 }))
  expect(timed.value.cues[1].time).toBe(1)
  expect(replaceComposition(timed, a.keys[1], row, original, null)).toBe(staleConflict)
  expect(b.value.cues[1].time).toBeUndefined()
})

test('AP-T1 recipe identity includes every mapping field in canonical order', () => {
  const point = { at: 0, source: 'hats' as const, amount: 1, speed: 1 }
  const track = { unit: 'ms' as const, points: [point] }
  const depth = { unit: 'tick' as const, points: [{ at: 1, source: 'off' as const, amount: 0 }] }
  const maps = { eyeOrbit: track, phaserDepth: depth, vignette: depth }
  const fragment = { bars: 1, portrait: 'phrase' as const, preset: 'Phaser', stageFx: 'vignette' as const, maps }
  const cue = compositionCue({ ...legacyEyes(), fragments: [fragment] })
  const key = recipeKey([cue], [0])
  for (const target of ['eyeOrbit', 'phaserDepth', 'vignette'] as const) {
    const changed = structuredClone(cue)
    delete changed.composition!.fragments[0].maps![target]
    expect(recipeKey([changed], [0])).not.toBe(key)
  }
  for (const patch of [{ at: 1 }, { source: 'kick' }, { amount: .9 }, { speed: 2 }]) {
    const changed = structuredClone(cue)
    Object.assign(changed.composition!.fragments[0].maps!.eyeOrbit!.points[0], patch)
    expect(recipeKey([changed], [0])).not.toBe(key)
  }
  const reordered = structuredClone(cue)
  reordered.composition!.fragments[0].maps!.eyeOrbit = { points: [{ speed: 1, amount: 1, source: 'hats', at: 0 }], unit: 'ms' }
  expect(recipeKey([reordered], [0])).toBe(key)
  reordered.composition!.fragments[0].maps!.eyeOrbit!.unit = 'tick'
  expect(recipeKey([reordered], [0])).not.toBe(key)
})

test('AP-T1 mapped Set transfers are deep and preserve plain rows through export and import', () => {
  const scanlines = { unit: 'tick' as const, points: [{ at: 15, source: 'snare' as const, amount: .8 }] }
  const fragment = { bars: 1, stageFx: 'scanlines' as const, maps: { scanlines } }
  const source = { name: 'A', scene: 'builtin:tunnel', fragments: [fragment] }
  const cue = compositionCue(source)
  const set = { name: 'A', cues: [{ scene: 'plain', bars: 4 }, cue] }
  const parsed = parseSets([set])
  expect(parsed).toEqual({ sets: [set], dropped: [] })
  expect(importSets([], setFile([set]))).toEqual(parsed)
  const draft = openDraft([set], set)
  const appended = appendComposition(draft, source)
  const replaced = replaceComposition(draft, draft.keys[1], draft.value.cues[1], source, null)
  if (typeof replaced === 'string') throw Error(replaced)
  for (const copy of [parsed.sets[0].cues[1], draft.value.cues[1], appended.value.cues[2],
    replaced.value.cues[1], duplicateCue(set.cues, 1)[2]]) {
    copy.composition!.fragments[0].maps!.scanlines!.points[0].amount = 0
    expect(cue.composition!.fragments[0]).toEqual(fragment)
    expect(recipeKey([copy], [])).not.toBe(recipeKey([cue], []))
  }
  cue.composition!.fragments[0].maps!.scanlines!.points[0].amount = .1
  expect(scanlines.points[0].amount).toBe(.8)

  for (const patch of [
    { bars: 2 },
    { stageFx: 'vignette' }, { stageFx: undefined }, { maps: { vignette: scanlines } },
    { maps: { phaserDepth: scanlines } }, { maps: { scanlines, eyeOrbit: scanlines } },
  ]) {
    const bad = { ...cue, composition: { name: 'A', fragments: [{ ...fragment, ...patch }] } }
    const result = parseSets([{ ...set, cues: [set.cues[0], bad] }])
    expect(result.sets).toEqual([])
    expect(result.dropped[0]).toMatch(/cue 2/)
  }
})

test('AP-T12 the primary eyes starter is one fresh colored phrase and needs only stock Phaser', () => {
  expect(eyesStarter([], 'native/slit-vision', ['Phaser'])).toBeUndefined()
  expect(eyesStarter([], SLIT_LOOP_NODE, ['Original'])).toBeUndefined()
  const set = eyesStarter([], SLIT_LOOP_NODE, ['Phaser'])!
  expect(set.cues).toEqual([{
    scene: SLIT_LOOP_SCENE, bars: 32, composition: { name: set.name, fragments: [{
      bars: 32, mask: 'Off', camera: 'hide', preset: 'Phaser', portrait: 'phrase',
      maps: {
        eyeOrbit: { unit: 'ms', points: [
          { at: 0, source: 'hats', amount: 1, speed: 1.5 },
          { at: 4000, source: 'kick', amount: .9, speed: 1.2 },
        ] },
        phaserDepth: { unit: 'tick', points: [{ at: 0, source: 'fixed', amount: .65 }] },
      },
    }] },
  }])
  const copy = eyesStarter([set], SLIT_LOOP_NODE, ['Phaser'])!
  expect(copy.name).toBe(set.name + ' (2)')
  expect(copy.cues[0].composition?.fragments[0].maps?.eyeOrbit?.points[0])
    .not.toBe(set.cues[0].composition?.fragments[0].maps?.eyeOrbit?.points[0])
})
