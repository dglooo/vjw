import { expect, test, vi } from 'vitest'
import { SOURCE_IDS, type Binding } from './bind'
import { checkScene } from './check'
import { BUFFER_BYTES_MAX } from './fx/toy'
import type { EffectDef } from './fx/types'
import { finish } from './gl/finish'

vi.mock('./gl/engine', () => ({})) // gl/finish's imports take the page's canvas + WebGL at import; its def needs neither

const B: Binding = { source: 'kick', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }
/** A native with a ⚡ input, a colour, an input no binding may drive and an image (no value); a filter with a ⚡ input. */
const GEN: EffectDef = {
  id: 'native/g', name: 'g', kind: 'generator', credit: '', flash: ['hit'],
  inputs: [{ name: 'speed', type: 'float', default: 1 }, { name: 'hit', type: 'float' }, { name: 'tint', type: 'color' }, { name: 'n', type: 'long', bindable: false }, { name: 'img', type: 'image' }],
}
const FX: EffectDef = { id: 'isf/f', name: 'f', kind: 'filter', credit: '', flash: ['glow'], inputs: [{ name: 'glow', type: 'float' }] }
const known = { refs: new Map([GEN, FX, finish].map((d) => [d.id, d])), sources: SOURCE_IDS, size: [1920, 1080] as const }
const check = (x: unknown) => checkScene(x, known)
const layer = (over: object = {}) => ({ gen: { ref: GEN.id }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1, ...over })
const scene = (...layers: object[]) => ({ v: 1, id: 'u-1', name: 'Mine', star: false, layers: layers.length ? layers : [layer()] })
const MAIN = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(1.); }'
const toy = (code: string) => ({ ref: 'toy/t', code })

test("T-CHK1 step 1 shape: parseScene's first problem is the one error, its field path in at; no doc", () => {
  expect(check(scene(layer({ opacity: 'x' })))).toStrictEqual({ errors: [{ at: 'layers[0].opacity', msg: 'not a finite number' }], warnings: [] })
  expect(check({ ...scene(), v: 2 }).errors).toStrictEqual([{ at: 'v', msg: 'unsupported scene version 2' }])
  expect(check(5).errors).toStrictEqual([{ at: 'scene', msg: 'not an object' }])
  expect(check(scene())).toStrictEqual({ doc: scene(), errors: [], warnings: [] })
})

test('T-CHK2 step 2 refs: a toy/… node with its code, or a ref of known.refs; the post node is native/finish', () => {
  expect(check(scene(layer({ gen: { ref: 'native/nope' }, fx: [{ ref: 'toy/x' }, { ref: FX.id }] }))).errors).toStrictEqual([
    { at: 'layers[0].gen.ref', msg: 'unknown ref native/nope' },
    { at: 'layers[0].fx[0].code', msg: 'missing: a toy/… node holds its code' },
  ])
  expect(check({ ...scene(), post: { ref: 'native/finish' } }).errors).toStrictEqual([])
  expect(check({ ...scene(), post: { ref: 'native/tunnel' } }).errors).toStrictEqual([{ at: 'post.ref', msg: 'not native/finish' }])
  expect(checkScene({ ...scene(), post: { ref: 'native/finish' } }, { ...known, refs: new Map([[GEN.id, GEN]]) }).errors).toStrictEqual([{ at: 'post.ref', msg: 'unknown ref native/finish' }]) // the caller passes finish
})

test('T-CHK3 step 3 values: an input name the def does not have is a warning (a typo); the scene passes', () => {
  const r = check(scene(layer({ gen: { ref: GEN.id, values: { speed: 2, sped: 2 } }, fx: [{ ...toy(`uniform float k; // = 0.5\n${MAIN}`), values: { k: 1, kk: 1 } }] })))
  expect(r.warnings).toStrictEqual([
    { at: 'layers[0].gen.values.sped', msg: 'native/g has no input sped' },
    { at: 'layers[0].fx[0].values.kk', msg: 'toy/t has no input kk' },
  ])
  expect(r.errors).toStrictEqual([])
  expect(r.doc?.layers[0].gen.values).toStrictEqual({ speed: 2, sped: 2 })
})

test("T-CHK4 step 4 bindings: a known source; an input that exists, may be bound and holds a value of the key's shape (live.ts bindInto); x … rot only on a layer with an xf", () => {
  const bind = { speed: { ...B, source: 'kik' }, nope: B, n: B, img: B, tint: B, 'tint.1': B, 'speed.0': B }
  expect(check(scene(layer({ gen: { ref: GEN.id, bind }, bind: { opacity: B, x: B } }))).errors).toStrictEqual([
    { at: 'layers[0].gen.bind.speed.source', msg: 'unknown source kik' },
    { at: 'layers[0].gen.bind.nope', msg: 'no input nope' },
    { at: 'layers[0].gen.bind.n', msg: 'n is not bindable' },
    { at: 'layers[0].gen.bind.img', msg: 'cannot bind img' },
    { at: 'layers[0].gen.bind.tint', msg: 'cannot bind tint' },
    { at: 'layers[0].gen.bind.speed.0', msg: 'cannot bind speed.0' },
    { at: 'layers[0].bind.x', msg: 'cannot bind x: the layer has no xf' },
  ])
  expect(check(scene(layer({ xf: { x: 0.5, y: 0.5, scale: 1, rot: 0 }, bind: { x: B, rot: B } }))).errors).toStrictEqual([])
  expect(check({ ...scene(), post: { ref: 'native/finish', bind: { exposure: B, radius: B } } }).errors).toStrictEqual([{ at: 'post.bind.exposure', msg: 'exposure is not bindable' }]) // the real finish
})

test("T-CHK4 ⚡ (plan 6.1's result): a post scene binds one ⚡ input at most, over its layers and its finish; a scene without post is not limited", () => {
  const lit = layer({ gen: { ref: GEN.id, bind: { hit: B } } })
  expect(check({ ...scene(lit), post: { ref: 'native/finish', bind: { hit: B } } }).errors).toStrictEqual([
    { at: 'post.bind.hit', msg: 'a post scene binds one ⚡ input at most: layers[0].gen.bind.hit, post.bind.hit are bound' },
  ])
  expect(check({ ...scene(lit), post: { ref: 'native/finish', values: { hit: 1 } } }).errors).toStrictEqual([]) // a value is no binding
  expect(check({ ...scene(layer({ fx: [{ ref: FX.id, bind: { glow: B } }] })), post: { ref: 'native/finish', bind: { hit: B } } }).errors).toHaveLength(1)
  expect(check(scene(layer({ gen: { ref: GEN.id, bind: { hit: B } }, fx: [{ ref: FX.id, bind: { glow: B } }] }))).errors).toStrictEqual([])
})

test("T-CHK5 step 5: input only in a layer's effects; splitToy's issues are errors and its warnings warnings, at the node's code", () => {
  const reads = toy(`// @channel1 input\n${MAIN}`)
  expect(check(scene(layer({ gen: reads }))).errors).toStrictEqual([
    { at: 'layers[0].gen.code', pass: 'image', msg: "input is the node before, and a generator has none (put this shader in a layer's effects)" },
  ])
  expect(check(scene(layer({ fx: [reads] }))).errors).toStrictEqual([])
  const r = check(scene(layer({ gen: toy(`// @bufer A\n// @channel0 B\n${MAIN}`) })))
  expect(r.errors).toStrictEqual([{ at: 'layers[0].gen.code', pass: 'image', line: 2, msg: 'channel0 reads buffer B, which this code does not have' }])
  expect(r.warnings).toStrictEqual([{ at: 'layers[0].gen.code', line: 1, msg: '"// @bufer A" is a comment: the form is "// @buffer A-D [WxH [f32]]"' }])
})

test('T-CHK6 the buffer cap (design L782): a sized buffer counts at its size, one without a size at known.size', () => {
  const sized = toy(`// @buffer A 4096x4096 f32\n${MAIN}\n// @image\n${MAIN}`)
  expect(check(scene(layer({ gen: sized }))).errors).toStrictEqual([{ at: 'layers[0].gen.code', msg: `the buffers need ${32 * 4096 * 4096} bytes at 1920x1080: a shader holds at most ${BUFFER_BYTES_MAX}` }])
  const four = toy(`${['A', 'B', 'C', 'D'].map((b) => `// @buffer ${b}\n${MAIN}\n`).join('')}// @image\n${MAIN}`)
  expect(check(scene(layer({ gen: four }))).errors).toStrictEqual([]) // 4 × 16 × 1920 × 1080 bytes: 133 MB
  expect(checkScene(scene(layer({ gen: four })), { ...known, size: [4096, 4096] }).errors).toStrictEqual([
    { at: 'layers[0].gen.code', msg: `the buffers need ${4 * 16 * 4096 * 4096} bytes at 4096x4096: a shader holds at most ${BUFFER_BYTES_MAX}` },
  ])
})

test('T-CHK7 link names (design C8 b): a missing name, a name not below the consumer and a name used twice are errors', () => {
  const reads = (name: string) => toy(`// @channel0 layer:${name}\n${MAIN}`)
  const err = (i: number, msg: string) => [{ at: `layers[${i}].gen.code`, pass: 'image', msg }]
  expect(check(scene(layer({ name: 'arch' }), layer({ gen: reads('arch') }))).errors).toStrictEqual([])
  expect(check(scene(layer({ name: 'arch' }), layer({ gen: reads('arc') }))).errors).toStrictEqual(err(1, 'layer:arc reads nothing: no layer has the name arc'))
  expect(check(scene(layer({ gen: reads('arch') }), layer({ name: 'arch' }))).errors).toStrictEqual(err(0, 'layer:arch names layers[1], which is not below this layer (layers[0])'))
  expect(check(scene(layer({ name: 'me', gen: reads('me') }))).errors).toStrictEqual(err(0, 'layer:me names layers[0], which is not below this layer (layers[0])'))
  expect(check(scene(layer({ name: 'arch' }), layer({ name: 'arch' }), layer({ gen: reads('arch') }))).errors).toStrictEqual(err(2, 'layer:arch is ambiguous: layers[0], layers[1] have the name arch'))
})

test('T-CHK8 a mask layer whose generator writes alpha 1 warns "this mask hides nothing"; a toy under // @image alpha does not', () => {
  const hides = (gen: object) => check(scene(layer(), layer({ blend: 'mask', gen }))).warnings
  const nothing = [{ at: 'layers[1].blend', msg: 'this mask hides nothing: its generator writes alpha 1 (a shader keeps its own under // @image alpha)' }]
  expect(hides({ ref: GEN.id })).toStrictEqual(nothing)
  expect(hides(toy(MAIN))).toStrictEqual(nothing)
  expect(hides(toy(`// @image alpha\n${MAIN}`))).toStrictEqual([])
})

test("T-CHK9 a ref's kind fits its slot (plan 10.8, finding f): gen a generator, fx a filter but native/finish (post only), a transition none; a toy fits either", () => {
  const TR: EffectDef = { id: 'gl/fade', name: 'fade', kind: 'transition', credit: '', inputs: [] }
  const slots = (x: unknown) => checkScene(x, { ...known, refs: new Map([...known.refs, [TR.id, TR]]) }).errors
  expect(slots(scene(layer({ fx: [{ ref: 'native/finish' }] })))).toStrictEqual([{ at: 'layers[0].fx[0].ref', msg: 'native/finish (filter) goes in post, not fx' }])
  expect(slots(scene(layer({ gen: { ref: TR.id } })))).toStrictEqual([{ at: 'layers[0].gen.ref', msg: "gl/fade (transition) is the app's fade between scenes: it goes in no slot" }])
  expect(slots(scene(layer({ gen: { ref: FX.id }, fx: [{ ref: GEN.id }] })))).toStrictEqual([
    { at: 'layers[0].gen.ref', msg: 'isf/f (filter) goes in fx, not gen' },
    { at: 'layers[0].fx[0].ref', msg: 'native/g (generator) goes in gen, not fx' },
  ])
  expect(slots({ ...scene(layer({ gen: toy(MAIN), fx: [{ ref: FX.id }, toy(`// @channel0 input\n${MAIN}`)] })), post: { ref: 'native/finish' } })).toStrictEqual([])
})
