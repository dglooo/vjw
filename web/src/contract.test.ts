import { expect, test, vi } from 'vitest'
import { SOURCE_IDS } from './bind'
import { checkScene, POST_FLASH_MAX } from './check'
import { about, contract, sceneCheck } from './contract'
import { BLENDS, CODE_MAX, LAYERS_MAX, type NodeDoc } from './doc'
import { docs, newShader, rev, setBlend, setValue } from './edit'
import { catalog } from './fx/catalog'
import { BUFFER_BYTES_MAX, POINTS_MAX } from './fx/toy'
import { lib } from './fx/toydef'
import type { Caps } from './gl/caps'
import { finish } from './gl/finish'
import { BUILTIN } from './scenes/builtin'
import { CALL_MAX } from './shaderfile'

// The natives, gl/finish and vs3/chain's GL half take the page's canvas + WebGL at import (library.test.ts's mocks)
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} })) // reads window at import; milk/* stay in the catalog
vi.mock('./audio/input', () => ({ analyser: {}, ctx: {} })) // reads location at import
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) })) // milkdrop's shared texture, at import

/** checkScene's facts as library.ts appKnown gives them: the catalog with finish, the sources with one custom band. */
const KNOWN = { refs: new Map([...catalog, [finish.id, finish]]), sources: [...SOURCE_IDS, 'u:1'], size: [1920, 1080] as const }
const CAPS: Caps = { half: true, f32: true, floatBlend: false, pointSize: [1, 1024], maxTextureSize: 16384, blend: { normal: true, add: true, max: true, multiply: true } }
const MAIN = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(0.5); }'

test('T-CON1 + T-HW11 the contract holds every catalog id, native/finish and every source (custom bands too), built from what checkScene knows, and the profile', () => {
  const c = contract(KNOWN, CAPS, 'light')
  const ids = c.refs.map((r) => r.id)
  expect(ids).toEqual([...catalog.keys(), finish.id])
  expect(c.sources.map((s) => s.name)).toEqual([...SOURCE_IDS, 'u:1'])
  // 10.8: each with the binding picker's group and its own line (a custom band: the fallback); the list stays small
  for (const s of c.sources) expect(s.about === about('u:1')).toBe(s.name === 'u:1')
  expect(c.sources.find((s) => s.name === 'beat')).toEqual({ name: 'beat', group: 'timing', about: expect.stringContaining('`shape`') })
  expect(c.sources.at(-1)!.group).toBe('custom')
  expect(about('band0')).toMatch(/^30 Hz–37 Hz \(band 0 of 32\)/)
  expect(JSON.stringify(c.sources).length).toBeLessThan(16_000)
  expect(c.blends).toEqual(BLENDS)
  expect(c.limits).toEqual({ codeChars: CODE_MAX, layers: LAYERS_MAX, bufferBytes: BUFFER_BYTES_MAX, points: POINTS_MAX, callBytes: CALL_MAX, drawSize: [1920, 1080], postFlashBinds: POST_FLASH_MAX, profile: 'light' })
  expect(contract(KNOWN, CAPS, 'full').limits).toEqual({ ...c.limits, profile: 'full' }) // a read-out: it moves no limit
  expect(c.lib).toEqual([...lib.keys()])
  expect(c.lib).toContain('noise')
  expect(c.caps).toBe(CAPS)
  // a ref: its kind and its inputs as declared (type, range, default), a ⚡ one marked
  const f = c.refs.find((r) => r.id === 'native/finish')!
  expect(f.kind).toBe('filter')
  expect(f.inputs.find((i) => i.name === 'hit')).toEqual({ name: 'hit', type: 'float', min: 0, max: 1, default: 0, flash: true })
  expect(f.inputs.find((i) => i.name === 'exposure')).toMatchObject({ type: 'float', default: 1, bindable: false })
  expect(f.inputs.filter((i) => 'flash' in i).map((i) => i.name)).toEqual(finish.flash)
  for (const [id, d] of catalog) expect(c.refs.find((r) => r.id === id)!.inputs.map((i) => i.name)).toEqual(d.inputs.map((i) => i.name))
  expect(JSON.parse(JSON.stringify(c)).refs).toHaveLength(catalog.size + 1) // JSON as it goes out
})

test('10.8: every built-in passes checkScene with the app\'s facts, the kind ↔ slot rule included: an AI that opens one can put it back', () => {
  for (const d of BUILTIN) expect(checkScene(d, KNOWN).errors, d.id).toEqual([])
})

const toy = (code: string) => ({ ref: 'toy/t', code })
/** The page's compile (gl/live.ts checkToy), faked: a code with "nope" fails as GL logs it (live.ts toyLog's form). */
const compiled: [NodeDoc, boolean][] = []
const compile = async (n: NodeDoc, gen: boolean) => {
  compiled.push([n, gen])
  const i = n.code!.split('\n').findIndex((s) => s.includes('nope'))
  return i < 0 ? null : n.code!.includes('// @buffer') ? `ERROR: B:${i + 1}: 'nope' : undeclared identifier` : `ERROR: 0:${i + 1}: 'nope' : undeclared identifier`
}

test('T-CHKASK a check never changes the draft or rev: checkScene, then every toy compiles; GLSL errors carry at, pass and line', async () => {
  const d = newShader(MAIN), r0 = rev()
  setBlend(d, 0, 'add')
  setValue(d, { layer: 0, node: 'layer' }, 'opacity', 0.5)
  expect(rev()).toBe(r0 + 2) // every edit counts
  const draft = docs.get(d.id)!, before = structuredClone(draft), r1 = rev()

  // the draft itself, as scene.get gives it: ok; its toy compiled as a generator
  compiled.length = 0
  expect(await sceneCheck(draft, KNOWN, compile)).toEqual({ errors: [], warnings: [] })
  expect(compiled).toEqual([[draft.layers[0].gen, true]])

  // a planted GLSL error in buffer B, line 3, and one in a one-pass effect: each at its node's code, its pass, its line
  const multi = ['// @buffer B', 'void mainImage(out vec4 c, in vec2 p) {', '  c = nope;', '}', '// @image', '// @channel0 B', MAIN].join('\n')
  const bad = { ...structuredClone(draft), layers: [{ ...structuredClone(draft.layers[0]), gen: toy(multi), fx: [toy(MAIN), toy(`${MAIN}\nfloat x = nope;`)] }] }
  compiled.length = 0
  const r = await sceneCheck(bad, KNOWN, compile)
  expect(r.errors).toEqual([
    { at: 'layers[0].gen.code', pass: 'B', line: 3, msg: "'nope' : undeclared identifier" },
    { at: 'layers[0].fx[1].code', pass: 'image', line: 2, msg: "'nope' : undeclared identifier" },
  ])
  expect(compiled.map(([, gen]) => gen)).toEqual([true, false, false])

  // checkScene's errors come first and stop only their own node's compile; a shape error compiles nothing
  compiled.length = 0
  const both = { ...bad, layers: [{ ...bad.layers[0], fx: [toy(`#include <nope>\n${MAIN}`)], bind: { x: { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 } } }] }
  expect((await sceneCheck(both, KNOWN, compile)).errors).toEqual([
    { at: 'layers[0].fx[0].code', pass: 'image', line: 1, msg: 'unknown include <nope>' },
    { at: 'layers[0].bind.x', msg: 'cannot bind x: the layer has no xf' },
    { at: 'layers[0].gen.code', pass: 'B', line: 3, msg: "'nope' : undeclared identifier" },
  ])
  expect(compiled).toHaveLength(1)
  compiled.length = 0
  expect(await sceneCheck({ ...bad, v: 2 }, KNOWN, compile)).toEqual({ errors: [{ at: 'v', msg: 'unsupported scene version 2' }], warnings: [] })
  expect(compiled).toHaveLength(0)

  expect(draft).toEqual(before)
  expect(docs.get(d.id)).toBe(draft)
  expect(rev()).toBe(r1)
})
