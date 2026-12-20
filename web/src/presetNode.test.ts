import { legacyEyes } from './legacyEyes.fixture'
import { expect, test, vi } from 'vitest'
import { SLIT_LOOP_SCENE } from './composition'
import type { SceneDoc } from './doc'
import { catalog } from './fx/catalog'
import type { EffectDef, Value } from './fx/types'
import { fragmentPresets, presetGuard, presetNode } from './presetNode'
import type { Preset } from './presets'
import { BUILTIN } from './scenes/builtin'
import { compositionCue } from './setlist'

// Catalog imports the page's GL context and audio graph, as in scenes/builtin.test.ts.
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} }))
vi.mock('./audio/input', () => ({ analyser: {}, ctx: {} }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))

const builtin = (id: string) => BUILTIN.find(d => d.id === id)!
const resolve = (doc: SceneDoc) => presetNode(doc, catalog, () => [])

test('SB-T4 real source banks including VS3 filter, VS2 user bank and MilkDrop sync only', () => {
  for (const [id, node] of [['vs3-ink', 'gen'], ['vs3-limitless', 0], ['slit-vision-ii', 'gen']] as const) {
    const doc = builtin('builtin:' + id)
    const t = resolve(doc)!
    expect(t.path.node).toBe(node)
    const [choice] = fragmentPresets(t)
    expect(choice).toBeDefined()
    const cue = compositionCue({ scene: doc.id, name: id, fragments: [{ bars: 2, preset: choice.name }] })
    expect(presetGuard(cue, () => doc, () => doc, resolve)()).toBe(true)
  }
  const twister = builtin('builtin:dark-twister')
  expect(resolve(twister)).toBeUndefined()
  const custom = { name: 'User', values: { syn_BassLevel: .4 } }
  expect(fragmentPresets(presetNode(twister, catalog, () => [custom])!)).toEqual([custom])
  const milk = builtin('builtin:milk-cope-alternative-energy-antimatter-mod-1-4z')
  expect(resolve(milk)).toBeUndefined()
  const sync = { name: 'Sync', values: { sync: .5 } }
  expect(fragmentPresets(presetNode(milk, catalog, () => [sync, { name: 'Fake', values: { mode: 1 } }])!)).toEqual([sync])
})

test('SB-T11 portrait requires stock output and bindings on saved and working copies, even for Photo alone', () => {
  for (const edit of [
    (d: SceneDoc) => d.layers[0].fx.push({ ref: 'x' }),
    (d: SceneDoc) => d.post = { ref: 'native/finish' },
    (d: SceneDoc) => d.layers[0].opacity = .9,
    (d: SceneDoc) => d.layers[0].gen.bind!.drop.amount = .1,
    (d: SceneDoc) => d.layers[0].gen.values = { zoom: Infinity },
  ]) for (const side of [0, 1]) {
    const docs = [0, 1].map(() => structuredClone(builtin(SLIT_LOOP_SCENE)))
    const example = legacyEyes()
    const cue = compositionCue({ ...example, fragments: example.fragments.slice(0, 1) })
    const check = presetGuard(cue, () => docs[0], () => docs[1], resolve)
    expect(check()).toBe(true)
    edit(docs[side])
    expect(check()).toBe(false)
  }
  const eyes = builtin(SLIT_LOOP_SCENE)
  const check = presetGuard(compositionCue(legacyEyes()), () => eyes, () => eyes, resolve)
  expect(check()).toBe(true)
  expect(check.target!.clips.map(v => v.gazeMode)).toEqual([3, 2, 3])
  expect(check.target!.clips[0]).not.toHaveProperty('cut')
})

test('SB-T4 SB-T11 typed, detached baseline and unambiguous complete overlays', () => {
  const def: EffectDef = { id: 'test', name: 'test', kind: 'generator', credit: '', flash: ['hit'], inputs: [
    { name: 'on', type: 'bool' }, { name: 'x', type: 'float', min: 0, max: 1 },
    { name: 'mode', type: 'long', values: [1, 3] }, { name: 'hit', type: 'float' },
    { name: 'color', type: 'color' }, { name: 'point', type: 'point2D', min: [0, 0], max: [1, 2] },
    { name: 'pulse', type: 'event' }, { name: 'words', type: 'text' }, { name: 'image', type: 'image' },
  ] }
  const doc = structuredClone(builtin(SLIT_LOOP_SCENE))
  doc.id = 'test'
  doc.layers[0].gen = { ref: def.id, values: { x: .1 } }
  const working = structuredClone(doc)
  working.layers[0].gen.values = { x: .9 }
  const defs = new Map([[def.id, def]])
  const bank: Preset[] = [{ name: 'P', values: { x: .3 } }]
  const cue = compositionCue({ scene: doc.id, name: 'T', fragments: [{ bars: 1, preset: 'P' }, { bars: 1 }] })
  const check = () => presetGuard(cue, () => doc, () => working, d => presetNode(d, defs, () => bank))
  const pinned = check()
  expect(pinned()).toBe(true)
  expect(pinned.target?.clips.map(c => c.x)).toEqual([.3, .1])
  expect(pinned.target!.clips[0].color).not.toBe(pinned.target!.clips[1].color)
  bank[0] = { ...bank[0] }
  expect(pinned()).toBe(false)
  bank.push(bank[0])
  expect(check()()).toBe(false)
  bank.pop()
  const invalid: Record<string, Value>[] = [
    { on: 1 }, { x: 1.1 }, { mode: 2 }, { mode: 1.5 }, { hit: 1 }, { unknown: 1 },
    { color: 1 }, { color: [0, 0, 0] }, { point: [1, 3] }, { point: [1, NaN] }, { point: Array(2) },
    { image: 1 }, { pulse: true }, { words: 'hi' },
  ]
  for (const bad of invalid) {
    bank[0].values = { x: .2, ...bad }
    expect(check()()).toBe(false)
  }
  bank[0].values = { x: .3, on: true, mode: 3, color: [0, .8, 1, 1], point: [1, 2] }
  expect(check()()).toBe(true)
  working.layers[0].gen.values = { color: 1 }
  expect(check()()).toBe(false)
})
