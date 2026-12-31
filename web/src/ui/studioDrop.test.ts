import { expect, test } from 'vitest'
import { BIND_DEFAULTS } from '../bind'
import type { LayerDoc, NodeDoc, SceneDoc } from '../doc'
import { parseIsf } from '../fx/isf'
import bloom from '../fx/own/bloom.fs?raw'
import { parseSyn } from '../fx/syn'
import exoplanet from '../fx/syn/exoplanet.glsl?raw'
import lattix from '../fx/syn/lattix.glsl?raw'
import type { EffectDef } from '../fx/types'
import { BUILTIN } from '../scenes/builtin'
import { emptyWorld } from '../world/spec'
import { studioDrop } from './studioDrop'

const drop = { ...BIND_DEFAULTS, source: 'drop', min: 0, max: 1 }
const gen: EffectDef = {
  id: 'test/gen', name: '', kind: 'generator', credit: '', bind: { hit: drop },
  inputs: [
    { name: 'hit', type: 'float' }, { name: 'trigger', type: 'event' }, { name: 'point', type: 'point2D' },
    { name: 'locked', type: 'float', bindable: false }, { name: 'image', type: 'image' },
  ],
}
const finish: EffectDef = { ...gen, id: 'native/finish', kind: 'filter', flash: ['hit'] }
const defs: EffectDef[] = [
  gen, parseIsf(bloom, 'own/bloom'), parseSyn(exoplanet, 'syn/exoplanet'), parseSyn(lattix, 'syn/lattix'),
  { ...gen, id: 'native/scatter', kind: 'filter', inputs: [{ name: 'explode', type: 'float' }] },
  { ...gen, id: 'native/slit-vision', inputs: [{ name: 'gaze', type: 'bool' }, { name: 'gazeMode', type: 'long' }, { name: 'slits', type: 'float' }] },
  { ...gen, id: 'native/slit-vision-ii', inputs: [{ name: 'gazeMode', type: 'long', default: 3 }] },
  { ...gen, id: 'native/world' }, { ...gen, id: 'native/fluid' },
]
const effects = new Map(defs.map(d => [d.id, d]))
const supports = (doc: SceneDoc) => studioDrop(doc, effects, finish)
const builtin = (slug: string) => BUILTIN.find(d => d.id === 'builtin:' + slug)!
const scene = (node: NodeDoc, layer?: Partial<LayerDoc>): SceneDoc => ({
  v: 1, id: 'private', name: 'Renamed', star: false,
  layers: [{ gen: node, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, ...layer }],
})

test.each([
  ['bars', true], ['pointillize', true], ['demo-fluid', true], ['exoplanet', true],
  ['ascii', false], ['lattix', false],
] as const)('manual D route in %s', (slug, expected) => {
  expect(supports(builtin(slug))).toBe(expected)
})

test('saved copies follow actual filter bindings, including replacements under the same ID', () => {
  const copy = { ...structuredClone(builtin('bars')), id: 'saved', name: 'ASCII' }
  expect(supports(copy)).toBe(true)
  delete copy.layers[0].fx[0].bind
  expect(supports(copy)).toBe(false)
})

test('events, inverse ranges and vector components count only on direct, usable inputs', () => {
  const has = (key: string, b = drop) => supports(scene({ ref: gen.id, bind: { [key]: b } }))
  expect(has('trigger')).toBe(true)
  expect(has('hit', { ...drop, min: 1, max: 0 })).toBe(true)
  expect(has('point.1')).toBe(true)
  for (const key of ['absent', 'locked', 'image', 'point', 'point.2', 'hit.0']) expect(has(key)).toBe(false)
  for (const b of [
    { ...drop, amount: 0 }, { ...drop, max: 0 }, { ...drop, source: 'kick' },
    { ...drop, clock: { base: 0, k: 1, wrap: true } },
  ]) expect(has('hit', b)).toBe(false)
  expect(supports(scene({ ref: gen.id }))).toBe(false)
})

test('layer, transform, post and bound inline shader routes', () => {
  const node = { ref: gen.id }
  expect(supports(scene(node, { bind: { opacity: drop } }))).toBe(true)
  const doc = scene(node, { bind: { x: drop } })
  expect(supports(doc)).toBe(false)
  doc.layers[0].xf = { x: .5, y: .5, rot: 0, scale: 1 }
  expect(supports(doc)).toBe(true)
  expect(supports({ ...scene(node), post: { ref: finish.id, bind: { hit: drop } } })).toBe(true)
  const code = 'uniform float hit; // = 0\nvoid mainImage(out vec4 c, in vec2 p) { c = vec4(hit); }'
  expect(supports(scene({ ref: 'toy/custom', code, bind: { hit: drop } }))).toBe(true)
})

test('only the staged World and generated Phaser or Clean Slit consume unbound drops', () => {
  const world = emptyWorld()
  expect(supports(scene({ ref: 'native/world' }, { world }))).toBe(false)
  world.stage = 'night-shift'
  expect(supports(scene({ ref: 'native/world' }, { world }))).toBe(true)
  const ref = 'native/slit-vision'
  expect(supports(scene({ ref, bind: { slits: drop } }))).toBe(false)
  expect(supports(scene({ ref, values: { gazeMode: 2 } }))).toBe(false)
  expect(supports(scene({ ref, values: { gaze: true, gazeMode: 2 } }))).toBe(true)
  expect(supports(scene({ ref: ref + '-ii' }))).toBe(true)
  expect(supports(scene({ ref: ref + '-ii', values: { gazeMode: 1 } }))).toBe(false)
})
