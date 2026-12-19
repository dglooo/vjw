import { describe, expect, test } from 'vitest'
import { PRESETS } from './audio/presets'
import { SOURCE_IDS, type Binding, type Clocked } from './bind'
import { defaults, parseLibrary, parseScene, type LayerDoc, type NodeDoc, type SceneDoc, type Xf } from './doc'
import type { EffectDef } from './fx/types'
import { BUILTIN } from './scenes/builtin'
import DOCPIN from './doc.pin.json?raw'
import V1PIN from './doc.v1pin.jsonl?raw'

const LAYER = { gen: { ref: 'native/tunnel' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }
const doc = (over: object = {}) => ({ v: 1, id: 'u-1', name: 'Mine', star: false, layers: [LAYER], ...over })
const withLayer = (over: object) => doc({ layers: [{ ...LAYER, ...over }] })
const B: Binding = { source: 'bass', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }
/** T-DOCPIN's frozen contract (design L945): every key of each document type, in parseScene's order. tsc fails here when
 *  a type gains or loses a key; T-DOCPIN fails when doc.pin.json does not hold exactly these. */
const CONTRACT = [
  { v: 0, id: 0, name: 0, star: 0, layers: 0, created: 0, genre: 0, post: 0, ai: 0 } satisfies Record<keyof SceneDoc, 0>,
  { gen: 0, fx: 0, blend: 0, opacity: 0, speed: 0, res: 0, mask: 0, clip: 0, name: 0, xf: 0, bind: 0, world: 0 } satisfies Record<keyof LayerDoc, 0>,
  { ref: 0, code: 0, credit: 0, values: 0, bind: 0 } satisfies Record<keyof NodeDoc, 0>,
  { source: 0, amount: 0, attack: 0, release: 0, min: 0, max: 0, shape: 0, rate: 0, clock: 0 } satisfies Record<keyof Binding, 0>,
  { base: 0, k: 0, wrap: 0 } satisfies Record<keyof Clocked, 0>,
  { x: 0, y: 0, scale: 0, rot: 0 } satisfies Record<keyof Xf, 0>,
  { opacity: 0, speed: 0, x: 0, y: 0, scale: 0, rot: 0 } satisfies Record<keyof NonNullable<LayerDoc['bind']>, 0>,
].map((o) => Object.keys(o))

describe('parseScene', () => {
  test('every built-in round-trips through JSON', () => {
    expect(BUILTIN.length).toBeGreaterThan(0)
    for (const d of BUILTIN) expect(parseScene(JSON.parse(JSON.stringify(d)))).toStrictEqual(d)
  })

  test('built-in bindings (design_td_look.md policy, S4.1): known sources, no onset/treb in own scenes, the CP4 tally', () => {
    const sources = (d: SceneDoc) => d.layers.flatMap((l) => [l.bind, l.gen.bind, ...l.fx.map((n) => n.bind)]).flatMap((b) => Object.values(b ?? {})).map((b) => b!.source)
    for (const d of BUILTIN) for (const s of sources(d)) expect(SOURCE_IDS, d.id).toContain(s)
    const own = BUILTIN.filter((d) => !d.id.startsWith('builtin:milk-'))
    for (const d of own) expect(sources(d).filter((s) => s === 'onset' || s === 'treb'), d.id).toEqual([])
    const tally: Record<string, number> = {} // the own scenes before the TD look's, which were bound by the policy from the start
    for (const s of own.slice(0, own.findIndex((d) => d.id === 'builtin:td-feedback')).flatMap(sources)) tally[s] = (tally[s] ?? 0) + 1
    expect(tally).toEqual({ kick: 22, snare: 1, sub: 5, reese: 6, build: 3, hats: 1, bar: 1, lfo: 2, pitch: 4, tonal: 4 }) // bass, onset, treb: 0; kick +2 = particles' ⚡ hit, +12 = the tunnel's, spectrum's and glitch's; pixel-strobe beat → bar (I-FL1); pitch / tonal: the melody on glitch, flythrough, fluid, lava-smoke (2026-11-21); the trashed 7 deleted (user 2026-11-21): kick −6, snare −4, sub −1, reese −2
  })

  test('every built-in ref is a native or a file under fx/isf, fx/own or fx/syn', () => {
    const files = Object.keys(import.meta.glob(['./fx/isf/*.fs', './fx/own/*.fs', './fx/own/*.glsl', './fx/syn/*.glsl'])).map((p) => p.slice('./fx/'.length).replace(/\.(fs|glsl)$/, ''))
    const refs = BUILTIN.flatMap((d) => d.layers.flatMap((l) => [l.gen, ...l.fx].map((n) => n.ref)))
    expect(refs.filter((r) => !/^(native|toy|milk)\//.test(r) && !files.includes(r))).toEqual([])
  })

  test('rejections name the field', () => {
    expect(() => parseScene(doc({ v: 2 }))).toThrow(/^v: unsupported scene version 2/)
    expect(() => parseScene(doc({ layers: [] }))).toThrow(/^layers: /)
    expect(() => parseScene(withLayer({ blend: 'xor' }))).toThrow(/^layers\[0\]\.blend: /)
    expect(() => parseScene(withLayer({ mask: 'face' }))).toThrow(/^layers\[0\]\.mask: /)
    expect(() => parseScene(withLayer({ clip: 'person' }))).toThrow(/^layers\[0\]\.clip: /)
    expect(() => parseScene(withLayer({ opacity: NaN }))).toThrow(/^layers\[0\]\.opacity: /)
    expect(() => parseScene(withLayer({ gen: { ref: 'a', code: 'x'.repeat(65537) } }))).toThrow(/^layers\[0\]\.gen\.code: /)
    expect(() => parseScene(5)).toThrow(/^scene: not an object/)
    expect(() => parseScene([])).toThrow(/^scene: not an object/)
    const noSource = { ref: 'isf/x', bind: { angle: { ...B, source: '' } } }
    expect(() => parseScene(withLayer({ fx: [noSource] }))).toThrow(/^layers\[0\]\.fx\[0\]\.bind\.angle\.source: /)
    expect(() => parseScene(withLayer({ gen: { ref: 'a', bind: { k: { ...B, shape: 'zigzag' } } } }))).toThrow(/\.shape: /)
    expect(() => parseScene(withLayer({ gen: { ref: 'a', values: { c: [1, 'x'] } } }))).toThrow(/gen\.values\.c\[1\]: /)
    expect(() => parseScene(doc({ id: '' }))).toThrow(/^id: /)
    expect(() => parseScene(doc({ star: 1 }))).toThrow(/^star: /)
    expect(() => parseScene(withLayer({ fx: {} }))).toThrow(/^layers\[0\]\.fx: /)
  })

  test('created is optional: kept when a finite number, absent otherwise', () => {
    expect(parseScene(doc({ created: 1761681600000 })).created).toBe(1761681600000)
    expect(parseScene(doc())).not.toHaveProperty('created')
    expect(() => parseScene(doc({ created: '2026-10-28' }))).toThrow(/^created: /)
    expect(() => parseScene(doc({ created: Infinity }))).toThrow(/^created: /)
  })

  test('blends (wave-2 S0.1): all 7 parse and round-trip; the legacy 4 stay byte-identical strings', () => {
    const all = ['normal', 'add', 'screen', 'multiply', 'max', 'difference', 'dodge'] as const
    for (const b of all) {
      const x = withLayer({ blend: b })
      expect(parseScene(x)).toStrictEqual(x)
    }
    for (const b of ['normal', 'add', 'screen', 'multiply'] as const) {
      const x = withLayer({ blend: b })
      expect(JSON.stringify(parseScene(x))).toBe(JSON.stringify(x)) // a stored doc serialises exactly as before
    }
  })

  test('mask is optional: absent by default, person and background round-trip', () => {
    expect(parseScene(doc()).layers[0].mask).toBeUndefined()
    expect(parseScene(withLayer({ mask: 'person' }))).toStrictEqual(withLayer({ mask: 'person' }))
    expect(parseScene(withLayer({ mask: 'background' }))).toStrictEqual(withLayer({ mask: 'background' }))
  })

  test('clip is optional: absent by default, inside and outside round-trip, beside a mask', () => {
    expect(parseScene(doc()).layers[0].clip).toBeUndefined()
    expect(parseScene(withLayer({ clip: 'inside' }))).toStrictEqual(withLayer({ clip: 'inside' }))
    expect(parseScene(withLayer({ clip: 'outside', mask: 'person' }))).toStrictEqual(withLayer({ clip: 'outside', mask: 'person' }))
  })

  test('genre is optional (user 2026-11-21): absent by default, every preset id round-trips, any other value is dropped and the scene loads', () => {
    expect(parseScene(doc())).not.toHaveProperty('genre')
    for (const g of Object.keys(PRESETS)) expect(parseScene(doc({ genre: g })), g).toStrictEqual(doc({ genre: g }))
    for (const g of ['jazz', 'Psytrance', 'DNB', 'toString', '__proto__', '', 5, null, true, ['dnb'], { id: 'dnb' }]) expect(parseScene(doc({ genre: g })), String(g)).toStrictEqual(doc())
    expect(parseLibrary({ v: 1, scenes: [doc({ genre: 'house' }), doc({ id: 'u-2', genre: 'polka' })] }).map((d) => d.genre)).toEqual(['house', undefined]) // an import keeps both scenes
  })

  test('T-POST1 post: native/finish parses as a node; another ref fails; a doc without post round-trips byte-equal', () => {
    const post = { ref: 'native/finish', values: { exposure: 1.5, bloom: 0.1 }, bind: { radius: B } }
    expect(parseScene(doc({ post }))).toStrictEqual(doc({ post }))
    expect(parseScene(doc({ post: { ref: 'native/finish', junk: 1 } })).post).toStrictEqual({ ref: 'native/finish' })
    expect(() => parseScene(doc({ post: { ref: 'native/tunnel' } }))).toThrow(/^post\.ref: /)
    expect(() => parseScene(doc({ post: {} }))).toThrow(/^post\.ref: /)
    expect(() => parseScene(doc({ post: { ref: 'native/finish', values: { exposure: NaN } } }))).toThrow(/^post\.values\.exposure: /)
    expect(() => parseScene(doc({ post: 'native/finish' }))).toThrow(/^post: not an object/)
    expect(parseScene(doc())).not.toHaveProperty('post')
    // a stored doc (parseScene's key order) serialises exactly as before: the built-ins' sources order some keys otherwise
    for (const d of [doc({ created: 1, genre: 'dnb' }), withLayer({ mask: 'person', clip: 'inside' }), ...BUILTIN.map(parseScene)]) expect(JSON.stringify(parseScene(JSON.parse(JSON.stringify(d))))).toBe(JSON.stringify(d))
  })

  test('T-L8 layers: 8 parse, 9 fail', () => {
    expect(parseScene(doc({ layers: Array(8).fill(LAYER) })).layers).toHaveLength(8)
    expect(() => parseScene(doc({ layers: Array(9).fill(LAYER) }))).toThrow(/^layers: not an array of 1\.\.8 layers/)
  })

  test('T-MASKD1 blend mask parses and round-trips byte-equal', () => {
    const x = withLayer({ blend: 'mask' })
    expect(parseScene(x)).toStrictEqual(x)
    expect(JSON.stringify(parseScene(x))).toBe(JSON.stringify(x))
  })

  test('T-XFD1 xf:x, y clamp to 0..1, scale to .1..4, rot to -180..180; its four bind keys parse; a bad xf names the field', () => {
    const xf = { x: 0.25, y: 0.75, scale: 0.5, rot: -90 }
    const bind = { x: B, y: B, scale: B, rot: B }
    expect(parseScene(withLayer({ xf, bind }))).toStrictEqual(withLayer({ xf, bind }))
    expect(parseScene(withLayer({ xf: { x: -1, y: 2, scale: 0, rot: 270 } })).layers[0].xf).toStrictEqual({ x: 0, y: 1, scale: 0.1, rot: 180 })
    expect(parseScene(withLayer({ xf: { x: 1.5, y: -0.5, scale: 9, rot: -720 } })).layers[0].xf).toStrictEqual({ x: 1, y: 0, scale: 4, rot: -180 })
    expect(parseScene(withLayer({ xf: { ...xf, junk: 1 } })).layers[0].xf).toStrictEqual(xf)
    expect(parseScene(doc()).layers[0]).not.toHaveProperty('xf')
    expect(() => parseScene(withLayer({ xf: { x: 0.5, y: 0.5, scale: 1 } }))).toThrow(/^layers\[0\]\.xf\.rot: /)
    expect(() => parseScene(withLayer({ xf: { ...xf, scale: NaN } }))).toThrow(/^layers\[0\]\.xf\.scale: /)
    expect(() => parseScene(withLayer({ xf: [0.5, 0.5, 1, 0] }))).toThrow(/^layers\[0\]\.xf: not an object/)
    expect(() => parseScene(withLayer({ bind: { rot: { ...B, amount: 'x' } } }))).toThrow(/^layers\[0\]\.bind\.rot\.amount: /)
  })

  test('T-NAME1 a layer name: 1..32 chars of a-z, 0-9, _ and -; anything else names the field', () => {
    for (const name of ['a', 'arch', 'layer_2', 'x-y', '0', 'a'.repeat(32)]) expect(parseScene(withLayer({ name })), name).toStrictEqual(withLayer({ name }))
    for (const name of ['', 'a'.repeat(33), 'Arch', 'a b', 'a.b', 'a:b', 'é', ' a', 'a\n', 5, null, true, ['a']]) expect(() => parseScene(withLayer({ name })), String(name)).toThrow(/^layers\[0\]\.name: /)
    expect(parseScene(doc()).layers[0]).not.toHaveProperty('name')
  })

  test('T-V1PIN a stored copy of 5 shipped built-ins (doc.v1pin.jsonl, the parser before GPU engine 4.1) round-trips byte-equal', () => {
    const lines = V1PIN.trimEnd().split('\n')
    expect(lines).toHaveLength(5)
    for (const s of lines) expect(JSON.stringify(parseScene(JSON.parse(s)))).toBe(s)
  })

  test('T-DOCPIN doc.pin.json holds every field of the document and round-trips byte-equal; an unknown key is dropped; its key list is the frozen contract', () => {
    const pin = JSON.parse(DOCPIN), [l] = pin.layers, bytes = JSON.stringify(pin)
    const objects = [pin, { ...l, ...pin.layers[1] }, l.gen, l.gen.bind.k, l.gen.bind.k.clock, l.xf, l.bind] // one of each type, as CONTRACT lists them
    expect(objects.map((o) => Object.keys(o))).toStrictEqual(CONTRACT)
    expect(JSON.stringify(parseScene(pin))).toBe(bytes)
    expect(parseScene({ ...pin, ai: 'yes' })).not.toHaveProperty('ai') // ai is true or absent
    for (const o of [...objects, l, pin.layers[1], pin.layers[1].world, l.fx[0], pin.post]) o.junk = 1 // not into values or a node's bind: open maps by design
    expect(JSON.stringify(parseScene(pin))).toBe(bytes)
  })

  test('code may be exactly CODE_MAX chars; opacity, speed and res clamp', () => {
    expect(parseScene(withLayer({ gen: { ref: 'a', code: 'x'.repeat(65536) } })).layers[0].gen.code).toHaveLength(65536)
    expect(parseScene(withLayer({ opacity: 2, speed: 9, res: 0.1 })).layers[0]).toMatchObject({ opacity: 1, speed: 4, res: 0.25 })
    expect(parseScene(withLayer({ opacity: -1, speed: -1, res: 2 })).layers[0]).toMatchObject({ opacity: 0, speed: 0, res: 1 })
  })

  test('bindings on gen, fx[0] and layer opacity are kept exactly', () => {
    const shaped: Binding = { ...B, source: 'beat', shape: 'saw', rate: 2, min: 1, max: 0 }
    const x = withLayer({
      gen: { ref: 'native/tunnel', bind: { speed: B }, values: { speed: 1.5, on: true, center: [0.5, 0.5] } },
      fx: [{ ref: 'isf/Kaleidoscope', credit: 'by VIDVOX', code: 'void main() {}', bind: { 'center.0': shaped } }],
      bind: { opacity: shaped },
    })
    expect(parseScene(x)).toStrictEqual(x)
  })

  test('a clock binding round-trips; base and k clamp to the panel ranges, wrap is true or not; no clock on a count', () => {
    const x = withLayer({ gen: { ref: 'a', bind: { hue: { ...B, clock: { base: 0.1, k: -0.5, wrap: true } } } } })
    expect(parseScene(x)).toStrictEqual(x)
    const odd = { hue: { ...B, clock: { base: 5, k: -9, wrap: 'yes' } }, spin: { ...B, source: 'lfo', clock: { base: 0, k: 1, wrap: true } } }
    expect(parseScene(withLayer({ gen: { ref: 'a', bind: odd } })).layers[0].gen.bind).toStrictEqual({ hue: { ...B, clock: { base: 1, k: -2, wrap: false } }, spin: { ...B, source: 'lfo' } })
    expect(() => parseScene(withLayer({ gen: { ref: 'a', bind: { k: { ...B, clock: { base: 'x', k: 1 } } } } }))).toThrow(/\.clock\.base: /)
  })

  test('unknown keys are dropped and the result is a fresh object', () => {
    const k = { ...B, junk: 2 }
    const x = withLayer({ extra: 1, gen: { ref: 'a', junk: true, bind: { k } }, bind: { opacity: B, blend: B } })
    const d = parseScene({ ...x, junk: 'x' })
    expect(d).toStrictEqual(withLayer({ gen: { ref: 'a', bind: { k: B } }, bind: { opacity: B } }))
    expect(d).not.toBe(x)
    expect(d.layers[0]).not.toBe(x.layers[0])
    expect(d.layers[0].bind!.opacity).not.toBe(B)
    expect(d.layers[0].gen.bind!.k).not.toBe(k)
  })
})

describe('parseLibrary', () => {
  test('takes a LibraryFile or a single scene', () => {
    expect(parseLibrary({ v: 1, scenes: [doc(), doc({ id: 'u-2' })] }).map((d) => d.id)).toEqual(['u-1', 'u-2'])
    expect(parseLibrary({ v: 1, scenes: [] })).toEqual([])
    expect(parseLibrary(doc())).toStrictEqual([doc()])
  })

  test('rejects another version or a bad scene', () => {
    expect(() => parseLibrary({ v: 0, scenes: [] })).toThrow(/^v: unsupported library version 0/)
    expect(() => parseLibrary({ v: 1, scenes: {} })).toThrow(/^scenes: /)
    expect(() => parseLibrary({ v: 1, scenes: [doc({ v: 2 })] })).toThrow(/^scenes\[0\] "[^"]*": v: unsupported scene version/) // the scene named (backlog L76)
    expect(() => parseLibrary({ v: 1, scenes: [doc(), 7] })).toThrow(/^scenes\[1\]: scene: /)
  })
})

test('defaults: every value-bearing type, images and audio omitted', () => {
  const def: EffectDef = {
    id: 'isf/t', name: 't', kind: 'filter', credit: '',
    inputs: [
      { name: 'inputImage', type: 'image' },
      { name: 'f1', type: 'float', default: 0.3, min: 0.1 },
      { name: 'f2', type: 'float', min: 0.1 },
      { name: 'f3', type: 'float' },
      { name: 'l1', type: 'long', values: [2, 4] },
      { name: 'l2', type: 'long', default: 4, values: [2, 4] },
      { name: 'l3', type: 'long' },
      { name: 'b1', type: 'bool', default: true },
      { name: 'b2', type: 'bool' },
      { name: 'e', type: 'event', default: true },
      { name: 'c1', type: 'color', default: [1, 0, 0, 1] },
      { name: 'c2', type: 'color' },
      { name: 'p1', type: 'point2D', default: [0.25, 0.75] },
      { name: 'p2', type: 'point2D' },
      { name: 'fft', type: 'audioFFT' },
      { name: 'wave', type: 'audio' },
    ],
  }
  expect(defaults(def)).toStrictEqual({
    f1: 0.3, f2: 0.1, f3: 0, l1: 2, l2: 4, l3: 0, b1: true, b2: false, e: false,
    c1: [1, 0, 0, 1], c2: [0, 0, 0, 1], p1: [0.25, 0.75], p2: [0, 0],
  })
})
