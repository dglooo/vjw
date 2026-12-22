// builtin:emerald-drift (GPU engine 3.5): the points built-in, one inline toy on #include <points> + the scene's finish.
// builtin:emerald-gate (GPU engine 9.3): the done-criterion scene.
import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from '../bind'
import { checkScene } from '../check'
import { defaults, parseScene } from '../doc'
import { catalog } from '../fx/catalog'
import { splitToy } from '../fx/toy'
import { finish } from '../gl/finish'
import { boundStep } from '../gl/post'
import { fragmentPresets, presetNode } from '../presetNode'
import { factory, factoryRefs, presetOf, savable } from '../presets'
import { acidWeaveMotion } from './acidWeaveMotion'
import { BUILTIN } from './builtin'
import { vectorRushMotion } from './vectorRushMotion'

// The natives and gl/finish take the page's canvas + WebGL at import (contract.test.ts's mocks)
vi.mock('../gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} }))
vi.mock('../audio/input', () => ({ analyser: {}, ctx: {} }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))

// catalog.ts's `lib` (the catalog imports the natives, which need the page's WebGL)
const LIB = new Map(Object.entries(import.meta.glob('../fx/lib/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([p, s]) => [p.slice('../fx/lib/'.length, -'.glsl'.length), s]))

test('VECTOR RUSH keeps the rails through the break and launches a four-bar pink to green sweep', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:vector-rush')!
  const { ref, bind } = d.layers[0].gen
  expect([d.star, ref]).toEqual([true, 'native/vector-rush'])
  expect(catalog.get(ref)?.flash).toEqual(['drop'])
  expect(bind).toMatchObject({
    drop: { source: 'drop' }, kick: { source: 'kick' }, snare: { source: 'snare' },
    bass: { source: 'subBody' }, hats: { source: 'hats' },
  })
  const run = vectorRushMotion()
  const idle = Array.from({ length: 80 }, () => run(.05, 120, 0, 0, 0, 0, 0, 1))
  expect(idle[79]).toMatchObject({ rest: 1, wall: 0 })
  const reveal = Array.from({ length: 80 }, () => run(.05, 120, 0, 0, 0, 0, 0, 1))
  expect(reveal[39]).toMatchObject({ rest: 0, wall: 1, rush: 0 })
  const drop = Array.from({ length: 165 }, () => run(.05, 120, 1, 0, 0, 0, 0, 1))
  expect(drop[0]).toMatchObject({ rush: 1, pink: 1, rest: 0 })
  expect(drop[70]).toMatchObject({ rush: 1, pink: 0, rest: 0 })
  expect(drop[0].wall).toBeGreaterThan(0)
  expect(drop[0].wall).toBeLessThan(1)
  expect(drop[135]).toMatchObject({ rush: 1, wall: 1 })
  expect(drop[150].wall).toBeCloseTo(.5)
  expect(drop[164].wall).toBe(0)
  expect(drop[150].rush).toBeCloseTo(.5)
  expect(drop[164].rush).toBe(0)
})

test('ACID WEAVE opens on a gated drop for four bars and visits the whole wall without a drop', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:acid-weave')!
  const { ref, bind } = d.layers[0].gen
  expect([d.star, ref]).toEqual([true, 'native/acid-weave'])
  expect(catalog.get(ref)?.flash).toEqual(['drop'])
  expect(bind).toMatchObject({
    drop: { source: 'drop' }, kick: { source: 'kick' }, snare: { source: 'snare' },
    bass: { source: 'subBody' }, hats: { source: 'hats' },
  })
  const run = acidWeaveMotion()
  const idle = Array.from({ length: 195 }, () => run(.05, 0, 0, 0, 0, 0, 0))
  expect(idle.some(m => m.contour === 1)).toBe(true)
  expect(idle.some(m => m.wall === 1)).toBe(true)
  const drop = Array.from({ length: 165 }, () => run(.05, 120, 1, 0, 0, 0, 0))
  expect(drop[0]).toMatchObject({ open: 1, wall: 1, contour: 0 })
  expect(drop[135].open).toBe(1)
  expect(drop[150].open).toBeCloseTo(.5)
  expect(drop[164].open).toBe(0)
})

test('SLIT VISION opens on Journey above the original GHOST CIRCUIT and defaults to Eyes alone', () => {
  const scene = BUILTIN.find(x => x.id === 'builtin:slit-vision')!
  const ghost = BUILTIN.find(x => x.id === 'builtin:ghost-circuit')!
  const [back, top] = scene.layers
  expect(ghost.layers).toEqual([back])
  expect(top).toMatchObject({ blend: 'normal', speed: back.speed, gen: { ref: 'native/slit-vision' } })
  const def = catalog.get(top.gen.ref)!
  const presets = factory(def.id), solo = defaults(def)
  const now = { ...solo, ...top.gen.values }
  expect(factoryRefs).not.toContain(def.id)
  expect(presetOf(presets, now)?.name).toBe('Journey')
  expect(presetOf(presets, solo)?.name).toBe('Eyes')
  expect({ ...now, ...presets[1].values }).toEqual(solo)
  const gaze = { ...now, ...presets[2].values }
  expect(gaze).toEqual({ ...solo, gaze: true })
  expect(presetOf(presets, gaze)?.name).toBe('Gaze')
  expect({ ...gaze, ...presets[0].values }).toEqual(now)
  expect({ ...gaze, ...presets[1].values }).toEqual(solo)
  expect(presets.map(p => p.name)).toEqual(['Journey', 'Eyes', 'Gaze'])
  expect(presets[0].values).not.toHaveProperty('eyeX')
  const mine = { name: 'mine', values: savable(def, { ...now, contour: .2 }) }
  expect(presetOf([...presets, mine], { ...now, ...mine.values })).toBe(mine)
})

test('SLIT VISION II opens on the clean photo with an independent portrait bank', () => {
  const ii = BUILTIN.find(x => x.id === 'builtin:slit-vision-ii')!
  expect(ii).toMatchObject({ name: 'SLIT VISION II', star: true })
  expect(ii.layers).toHaveLength(1)
  const def = catalog.get(ii.layers[0].gen.ref)!
  const bank = factory(def.id), clean = defaults(def)
  expect(bank.map(p => p.name)).toEqual(['Clean Drop', 'Original', 'Phaser'])
  expect(presetOf(bank, clean)).toBe(bank[0])
  for (const [i, item] of bank.entries()) {
    const next = { ...clean, ...item.values }
    expect(next.gazeMode).toBe([3, 1, 2][i])
    expect(presetOf(bank, next)).toBe(item)
    expect({ ...next, ...bank[0].values }).toEqual(clean)
  }
})

test.each(['slit-vision', 'slit-vision-ii'])('GM4: %s accepts legacy slit bindings without offering a local shutter', id => {
  const scene = structuredClone(BUILTIN.find(x => x.id === 'builtin:' + id)!)
  const gen = scene.layers.at(-1)!.gen
  gen.values = { ...gen.values, slits: .36 }
  gen.bind = { ...gen.bind, slits: gen.bind!.bass }
  const checked = checkScene(scene, { refs: catalog, sources: SOURCE_IDS, size: [1920, 1080] })
  expect(checked).toMatchObject({ errors: [], warnings: [] })
  expect(checked.doc!.layers.at(-1)!.gen).toEqual(gen)
  const saved = { name: 'Legacy', values: { zoom: .9, slits: .36 } }
  const invalid = { name: 'Invalid', values: { zoom: .9, slits: 2 } }
  const choices = fragmentPresets(presetNode(scene, catalog, ref => ref === gen.ref ? [saved, invalid] : [])!)
  expect(choices).toContain(saved)
  expect(choices).not.toContain(invalid)
  const def = catalog.get(gen.ref)!
  expect(defaults(def)).not.toHaveProperty('slits')
  for (const preset of factory(gen.ref)) {
    expect(preset.values).not.toHaveProperty('slits')
    const loaded = { ...defaults(def), ...preset.values, slits: .36 }
    expect(presetOf(factory(gen.ref), loaded)).toBe(preset)
    expect(savable(def, loaded)).not.toHaveProperty('slits')
  }
})

test('GHOST CIRCUIT gates the kick and advances packets with bass and hats', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:ghost-circuit')!
  const { ref, bind } = d.layers[0].gen
  expect([d.star, ref]).toEqual([true, 'own/ghost-circuit'])
  expect(bind).toMatchObject({ hit: { source: 'kick', min: 0 }, bass: { source: 'subBody' }, hats: { source: 'hats' } })
  expect(catalog.get(ref)).toMatchObject({
    flash: ['hit'],
    clocks: [{ u: 'travel', rate: expect.arrayContaining([
      expect.arrayContaining([['bass', -1]]), expect.arrayContaining([['hats', -1]]),
    ]) }],
    raws: [['syn_BeatTime', expect.any(Function)]],
  })
})

test('SPLIT VOLTAGE gates the drums and holds the drop through the following bars', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:split-voltage')!
  const { ref, bind } = d.layers[0].gen
  expect([d.star, ref]).toEqual([true, 'own/split-voltage'])
  expect(bind).toMatchObject({
    surge: { source: 'drop' }, pressure: { source: 'build' }, phrase: { source: 'bar' },
    hit: { source: 'kick' }, snap: { source: 'snare' }, bass: { source: 'subBody' }, hats: { source: 'hats' },
  })
  expect(catalog.get(ref)?.flash).toEqual(['surge', 'hit', 'snap'])
  const chain = { b: bind!.surge, state: { y: 0 }, flash: { prev: 0, blocked: false } }
  const onsets: number[] = []
  const step = (drop: number, dt: number, t: number) => boundStep(chain, { drop }, 0, onsets, dt, t)
  expect(step(0.56, 1 / 60, 0)).toBe(1)
  expect(step(0, 4, 4)).toBeGreaterThan(0.35)
  expect(step(0, 5, 9)).toBeLessThan(0.19)
  expect(onsets).toEqual([0])
})

test('PRIMITIV CHROMA has an independent palette and keeps the beat and bass clocks', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:primitiv-chroma')!
  const { ref } = d.layers[0].gen
  expect([d.star, ref]).toEqual([false, 'own/primitiv-chroma'])
  const shader = catalog.get(ref)!
  const colors = shader.inputs.filter((i) => i.type === 'color')
  expect(colors.map((i) => i.label)).toEqual(['Circle', 'Triangle', 'Hexagon', 'Square', 'Diamond'])
  expect(new Set(colors.map((i) => String(i.default))).size).toBe(5)
  expect(shader).toMatchObject({ clocks: [{ u: 'bassTime' }], raws: [['syn_BeatTime', expect.any(Function)]] })
})

test('T-BI1 the points built-in parses, its code splits with 0 issues; unstarred, with the finish, after Cosmic Portal HDR', () => {
  const at = (id: string) => BUILTIN.findIndex((x) => x.id === id)
  const d = BUILTIN[at('builtin:emerald-drift')]
  expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  expect([d.name, d.star, d.layers.length, d.post?.ref, at(d.id)]).toEqual(['Emerald Drift', false, 1, 'native/finish', at('builtin:cosmic-portal-hdr') + 1])
  const { passes, issues, warnings } = splitToy(d.layers[0].gen.code!, LIB)
  expect({ issues, warnings }).toEqual({ issues: [], warnings: [] })
  expect(passes.map((p) => [p.kind, p.name, p.size ?? p.count])).toEqual([['buffer', 'A', [64, 1]], ['points', 'points', 262144]])
  const bind = { ...d.layers[0].gen.bind, ...d.layers[0].bind }
  expect(Object.keys(bind)).toEqual(['swell', 'twist', 'scatter', 'speed']) // motion only: a toy has no ⚡ input (I-FL1)
  for (const [k, b] of Object.entries(bind)) expect(Math.min(b.attack, b.release), k).toBeGreaterThan(0) // smoothed: nothing steps
})

test('T-DC1 the done-criterion built-in: checkScene gives 0 errors; 6 layers; a 3-sided frame; post with the one ⚡ on the kick', () => {
  const d = BUILTIN.find((x) => x.id === 'builtin:emerald-gate')!
  expect(checkScene(d, { refs: new Map([...catalog, [finish.id, finish]]), sources: SOURCE_IDS, size: [1920, 1080] })).toMatchObject({ errors: [], warnings: [] })
  expect([d.star, d.layers.length, d.post?.ref, d.post?.bind?.hit.source]).toEqual([false, 6, 'native/finish', 'kick'])
  expect(d.layers.map((l) => [l.gen.ref.split('/')[0], l.clip])).toEqual([['toy', 'outside'], ['toy', 'inside'], ['native', undefined], ['native', undefined], ['native', undefined], ['toy', undefined]])
  expect(d.layers[2].gen).toMatchObject({ ref: 'native/frame', values: { shape: 4, sides: 3 } }) // n-gon, 3 sides: the line and the clip
  expect([d.layers[3].gen.ref, d.layers[3].gen.values?.cut, d.layers[4].gen.ref]).toEqual(['native/camera', 1, 'native/outline'])
  const passes = (i: number) => splitToy(d.layers[i].gen.code!, LIB).passes
  expect(passes(0).map((p) => [p.kind, p.count])).toContainEqual(['points', 262144]) // D8
  expect(passes(5).flatMap((p) => p.channels)).toContain('below')
  // a toy's slider is never ⚡ (I-FL1), and no native ⚡ is bound: the finish's hit is the scene's only light on a hit
  expect(d.layers.flatMap((l) => [l.gen, ...l.fx]).flatMap((n) => Object.keys(n.bind ?? {}).filter((k) => catalog.get(n.ref)?.flash?.includes(k)))).toEqual([])
})
