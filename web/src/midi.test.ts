import { describe, expect, test, vi } from 'vitest'
import { createMidi, KEYS, mappingsOf, midiFileAction, padAction, padMode, parse, scale, type Access, type Mapping, type ParamTarget } from './midi'
import SMC_PAD from './smc-pad.json'
import look from './vs3/look.json'

const P: ParamTarget = { kind: 'param', scene: 's1', layer: 0, node: 'gen', input: 'zoom', lo: 0.5, hi: 2, label: 'zoom' }
const CC21 = { kind: 'cc', ch: 1, num: 21 } as const
const PAD36 = { kind: 'note', ch: 1, num: 36 } as const

type Layers = { gen: { ref: string }; fx: { ref: string }[] }[]
/** One layer: its gen, then its fx. */
const layer = (gen: string, ...fx: string[]) => ({ gen: { ref: gen }, fx: fx.map((ref) => ({ ref })) })
/** A memory store (JSON, as localStorage keeps it) and a fake app: the scene on stage and its layers, the params set
 *  (with the layer / node each went to), the keys pressed. */
function rig(stored: unknown = null) {
  const kept = { v: stored }
  const calls = { param: [] as [string, number][], at: [] as string[], key: [] as string[] }
  let scene = 's1', layers: Layers = [layer('native/video')]
  const midi = createMidi(
    { load: () => kept.v, save: (m) => void (kept.v = JSON.parse(JSON.stringify(m))) },
    { scene: () => scene, layers: () => layers, param: (t, v) => void (calls.param.push([t.input, v]), calls.at.push(`${t.layer}/${t.node}`)), key: (code) => void calls.key.push(code) },
  )
  return { midi, kept, calls, stage: (s: string, ...l: Layers) => void ((scene = s), (layers = l.length ? l : layers)) }
}

type FakeInput = { name: string; state: string; onmidimessage: ((e: MIDIMessageEvent) => void) | null }
/** A MIDIAccess whose inputs' messages the test sends. */
function access(...names: string[]) {
  const inputs = new Map<string, FakeInput>(names.map((name, i) => [String(i), { name, state: 'connected', onmidimessage: null }]))
  const a: Access = { inputs, onstatechange: null }
  const send = (i: number, ...bytes: number[]) => inputs.get(String(i))!.onmidimessage?.({ data: new Uint8Array(bytes) } as MIDIMessageEvent)
  const plug = () => a.onstatechange!({} as MIDIConnectionEvent) // a hot-plug
  return { a, inputs, send, plug }
}

describe('parse and scale', () => {
  test('CC and note-on with their channel; a note-off, a note-on at velocity 0, the rest and a short message: null', () => {
    expect(parse([0xb0, 21, 64])).toEqual({ kind: 'cc', ch: 1, num: 21, val: 64 })
    expect(parse([0xbf, 7, 127])).toEqual({ kind: 'cc', ch: 16, num: 7, val: 127 })
    expect(parse([0x92, 36, 100])).toEqual({ kind: 'note', ch: 3, num: 36, val: 100 })
    for (const d of [[0x92, 36, 0], [0x82, 36, 64], [0xe0, 0, 64], [0xf8], [0xb0, 21]]) expect(parse(d), String(d)).toBeNull()
  })

  test("a CC 0–127 onto the input's range, both ends reached", () => {
    expect([0, 127].map((v) => scale(v, 0.5, 2))).toEqual([0.5, 2])
    expect(scale(64, 0, 127)).toBe(64)
  })
})

describe('learn', () => {
  test('learn on, a slider armed: a CC assigns it, a pad does not; an action armed: a pad assigns it, a CC does not; stored', async () => {
    const { midi, kept } = rig()
    const { a, send } = access('Launch Control')
    await midi.start(async () => a)
    expect(midi.get()).toMatchObject({ on: true, inputs: ['Launch Control'], error: null })
    midi.arm(P) // learn off: nothing to arm
    expect(midi.get().armed).toBeNull()
    midi.setLearn(true)
    midi.arm(P)
    send(0, 0x90, 36, 100)
    expect(midi.get().armed).toEqual(P)
    send(0, 0xb0, 21, 10)
    expect(midi.get()).toMatchObject({ learn: true, armed: null, maps: [{ ctl: CC21, target: P }] })
    midi.arm({ kind: 'key', code: 'ArrowRight' })
    send(0, 0xb0, 22, 5)
    send(0, 0x99, 40, 90) // a pad on channel 10
    expect(midi.get().maps.map((m) => m.ctl)).toEqual([CC21, { kind: 'note', ch: 10, num: 40 }])
    expect(kept.v).toEqual(midi.get().maps)
  })

  test('a second click on the armed target cancels it, leaving learn too; a control or a target learnt again moves', async () => {
    const { midi } = rig()
    const { a, send } = access('x')
    await midi.start(async () => a)
    midi.setLearn(true)
    midi.arm(P)
    midi.arm({ ...P }) // the same slider again
    expect(midi.get().armed).toBeNull()
    midi.arm(P)
    midi.setLearn(false)
    expect(midi.get()).toMatchObject({ learn: false, armed: null })
    midi.setLearn(true)
    midi.arm(P)
    send(0, 0xb0, 21, 0)
    const Q: ParamTarget = { ...P, input: 'angle' }
    midi.arm(Q)
    send(0, 0xb0, 21, 0) // CC 21 now drives angle only
    midi.arm(Q)
    send(0, 0xb0, 22, 0) // angle moves to CC 22
    expect(midi.get().maps).toEqual([{ ctl: { ...CC21, num: 22 }, target: Q }])
  })
})

describe('dispatch', () => {
  test("a mapped CC sets the param on its range while its scene is on stage, else nothing; a mapped pad presses its key", async () => {
    const maps: Mapping[] = [{ ctl: CC21, target: P }, { ctl: PAD36, target: { kind: 'key', code: 'KeyT' } }]
    const { midi, calls, stage } = rig(maps)
    const { a, send } = access('x')
    await midi.start(async () => a)
    send(0, 0xb0, 21, 127)
    send(0, 0xb0, 21, 0)
    send(0, 0xb1, 21, 64) // channel 2: not mapped
    stage('s2')
    send(0, 0xb0, 21, 64) // its scene is not on stage
    send(0, 0x90, 36, 1)
    send(0, 0x90, 36, 0) // a note-off as a note-on at 0
    send(0, 0x80, 36, 64)
    expect(calls.param).toEqual([['zoom', 2], ['zoom', 0.5]])
    expect(calls.key).toEqual(['KeyT'])
  })

  test('hot-plug: a new input is heard and listed, a gone one leaves the list; stop hears nothing', async () => {
    const { midi, calls } = rig([{ ctl: PAD36, target: { kind: 'key', code: 'KeyB' } }])
    const { a, inputs, send, plug } = access('A')
    await midi.start(async () => a)
    inputs.set('1', { name: 'B', state: 'connected', onmidimessage: null })
    plug()
    expect(midi.get().inputs).toEqual(['A', 'B'])
    send(1, 0x90, 36, 100)
    inputs.get('0')!.state = 'disconnected'
    plug()
    expect(midi.get().inputs).toEqual(['B'])
    midi.stop()
    send(1, 0x90, 36, 100)
    expect(calls.key).toEqual(['KeyB'])
    expect(midi.get()).toMatchObject({ on: false, inputs: [], learn: false })
  })

  test('a refused request (the permission, no Web MIDI) reads as an error, MIDI stays off', async () => {
    const { midi } = rig()
    await midi.start(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))
    expect(midi.get()).toMatchObject({ on: false, error: expect.stringMatching(/blocked/) })
    await midi.start(() => {
      throw new TypeError('navigator.requestMIDIAccess is not a function')
    })
    expect(midi.get()).toMatchObject({ on: false, error: expect.stringMatching(/no Web MIDI/) })
  })
})

test('storage: the mappings come back after a reload; a corrupt entry is left out', async () => {
  const { midi, kept } = rig()
  const { a, send } = access('x')
  await midi.start(async () => a)
  midi.setLearn(true)
  midi.arm(P)
  send(0, 0xb0, 21, 1)
  midi.arm({ kind: 'key', code: 'ArrowLeft' })
  send(0, 0x90, 36, 1)
  const again = rig(kept.v).midi.get().maps // a reload
  expect(again).toEqual([{ ctl: CC21, target: P }, { ctl: PAD36, target: { kind: 'key', code: 'ArrowLeft' } }])
  const junk = [
    { ctl: { ...CC21, ch: 17 }, target: P },
    { ctl: { ...CC21, num: 128 }, target: P },
    { ctl: PAD36, target: P }, // a pad on a slider
    { ctl: CC21, target: { kind: 'key', code: 'ArrowRight' } }, // a knob on an action
    { ctl: PAD36, target: { kind: 'key', code: 'KeyF' } }, // not an action we map (the flash)
    { ctl: CC21, target: { ...P, lo: 'x' } },
    { ctl: CC21, target: { ...P, layer: 9 } },
    'x',
  ]
  expect(mappingsOf([...junk, ...again])).toEqual(again)
  expect(mappingsOf([{ ctl: CC21, target: { ...P, node: 'post' } }])).toHaveLength(1) // the Look block's finish (GPU engine 2.8)
  for (const x of [null, 'x', {}, 5]) expect(mappingsOf(x)).toEqual([])
})

test('T-OV7: a pad on KeyC (the camera overlay on/off) is kept by mappingsOf', () => {
  const m: Mapping[] = [{ ctl: PAD36, target: { kind: 'key', code: 'KeyC' } }]
  expect(mappingsOf(m)).toEqual(m)
})

// plan_reaction_hotkeys S3.2: the eight reaction keys and their labels, exact (the learn list is the app's key list)
const RK: Record<string, string> = {
  Digit1: 'kick reaction on/off', Digit2: 'bass reaction on/off', Digit3: 'snare reaction on/off', Digit4: 'lead (mids + highs) on/off',
  Backquote: 'reactions default', Digit8: 'analyser ours', Digit9: 'analyser vs2', Digit0: 'analyser vs3',
}

test('T-RK5: each of the 8 reaction codes is in KEYS, kept by mappingsOf, and a pad mapped to it presses it once', async () => {
  const codes = Object.keys(RK)
  const maps: Mapping[] = codes.map((code, i) => ({ ctl: { kind: 'note', ch: 1, num: 36 + i }, target: { kind: 'key', code } }))
  expect(codes.filter((c) => Object.hasOwn(KEYS, c))).toEqual(codes)
  expect(mappingsOf(maps)).toEqual(maps)
  const { midi, calls } = rig(maps)
  const { a, send } = access('x')
  await midi.start(async () => a)
  codes.forEach((_, i) => send(0, 0x90, 36 + i, 100))
  expect(calls.key).toEqual(codes)
})

test.each([
  ['KeyD', 'Дроп сцены · D (В)'], ['KeyM', 'Закрепить маску · M (Ь)'],
  ['KeyH', 'Скрыть или показать маску · H (Р)'], ['KeyN', 'Следующая фигура · N (Т)'],
  ['MidiCamCutout', 'Камера · силуэт или полный кадр'], ['MidiCamFrame', 'Рамка камеры · убрать или вернуть'],
  ['MidiGlitch', 'Glitch вкл./выкл.'], ['MidiInvert', 'Invert вкл./выкл.'],
  ['MidiLookSave', 'Снимок · сохранить'], ['MidiLookRecall', 'Снимок · вернуть'],
])('MD1/GM5/H3: learn %s on note 36, then reload and fire once on note-on', async (code, label) => {
  const { midi, kept, calls } = rig()
  const { a, send } = access('Pads')
  await midi.start(async () => a)
  midi.setLearn(true)
  const target = { kind: 'key', code } as const
  midi.arm(target)
  send(0, 0xb0, 36, 100)
  send(0, 0x90, 36, 100)
  expect(calls.key).toEqual([])
  expect(kept.v).toEqual([{ ctl: PAD36, target }])
  expect(KEYS[code]).toBe(label)
  const next = rig(kept.v)
  await next.midi.start(async () => a)
  send(0, 0x90, 36, 100)
  send(0, 0x80, 36, 100)
  send(0, 0x90, 36, 0)
  send(0, 0xb0, 36, 100)
  expect(next.calls.key).toEqual([code])
})

test('T-RK5b: the lead label is exact and KEYS includes all 44 actions', () => {
  expect(KEYS.Digit4).toBe('lead (mids + highs) on/off')
  expect(Object.keys(KEYS)).toHaveLength(44)
})

test('L3/M1 · PLAY toggles, II pauses in place and only Stop rewinds a file, never a stale device player', async () => {
  const calls: (string | number)[] = []
  let time = 12
  const player = {
    paused: true,
    get currentTime() { return time },
    set currentTime(t: number) { calls.push(t); time = t },
    async play() { this.paused = false; calls.push('play') },
    pause() { this.paused = true; calls.push('pause') },
  }
  for (const source of [undefined, 'device', 'file'] as const) {
    await midiFileAction('MidiPlay', source, player)
    await midiFileAction('MidiPlay', source, player)
    expect(calls).toEqual(source === 'file' ? ['play', 'pause'] : [])
    await midiFileAction('MidiPlay', source, player)
    await midiFileAction('MidiPause', source, player)
    await midiFileAction('MidiPause', source, player)
    expect(player.paused).toBe(true)
    await midiFileAction('MidiPlay', source, player)
    expect(player.paused).toBe(source !== 'file')
    expect(time).toBe(12)
    await midiFileAction('MidiStop', source, player)
    await midiFileAction('MidiStop', source, player)
    expect(calls).toEqual(source === 'file' ? ['play', 'pause', 'play', 'pause', 'play', 'pause', 0] : [])
  }
  calls.length = 0
  time = 14
  await midiFileAction('MidiStop', 'file', player)
  expect(calls).toEqual([0])
  player.play = () => Promise.reject(new Error('play interrupted'))
  await midiFileAction('MidiPlay', 'file', player)
  expect(player.paused).toBe(true)
})

test("T-DOC1: the 8 labels of the learn list equal the plan's list exactly", () => {
  expect(Object.fromEntries(Object.entries(KEYS).filter(([c]) => c in RK))).toEqual(RK)
})

describe("C7 '*': a look knob follows the vs3 scene on stage", () => {
  const STAR: ParamTarget = { kind: 'param', scene: '*', layer: 0, node: 'gen', input: 'zoom', lo: 0.9, hi: 1.3, label: 'zoom · any vs3 scene' }

  test('C7a the stage node is native/video: a * CC for zoom does not reach app.param', async () => {
    const { midi, calls, kept } = rig([{ ctl: CC21, target: STAR }])
    const { a, send } = access('x')
    await midi.start(async () => a)
    send(0, 0xb0, 21, 127)
    send(0, 0xb0, 21, 0)
    expect(calls.param).toEqual([])
    expect(kept.v).toEqual([{ ctl: CC21, target: STAR }]) // the drop saves nothing
  })

  test('C7b on native/vs3-ink it does, with the scaled value, and on the next vs3 scene, wherever it was learnt; off vs3: nothing', async () => {
    const { midi, calls, stage } = rig([{ ctl: CC21, target: STAR }, { ctl: { ...CC21, num: 22 }, target: { ...STAR, input: 'heat', lo: 0, hi: 1, layer: 1, node: 2 } }])
    const { a, send } = access('x')
    await midi.start(async () => a)
    stage('builtin:vs3-ink', layer('native/vs3-ink'))
    send(0, 0xb0, 21, 127)
    stage('builtin:vs3-mandala', layer('native/vs3-mandala')) // another vs3 scene: the same knob drives its zoom
    send(0, 0xb0, 21, 0)
    send(0, 0xb0, 22, 127) // learnt at layer 1 / fx 2: its stored place is not used
    stage('builtin:milk-x', layer('milk/x')) // a MilkDrop scene
    send(0, 0xb0, 21, 64)
    stage('mine', layer('native/video', 'isf/Mirror'), layer('own/x')) // no vs3 native in any layer
    send(0, 0xb0, 22, 64)
    expect(calls.param).toEqual([['zoom', 1.3], ['zoom', 0.9], ['heat', 1]])
    expect(calls.at).toEqual(['0/gen', '0/gen', '0/gen'])
  })

  test('C7c a stored * target for a scene row is left out by mappingsOf; one per look key is kept, a learnt one reloads', async () => {
    const keys = Object.keys(look.base)
    expect(keys).toHaveLength(18)
    const ok = keys.map((input, num): Mapping => ({ ctl: { ...CC21, num }, target: { ...STAR, input } }))
    const rows = ['speed', 'complexity', 'opacity', 'hit', 'palette', 'toString'].map((input): Mapping => ({ ctl: CC21, target: { ...STAR, input } }))
    expect(mappingsOf([...rows, ...ok])).toEqual(ok)
    const { midi, kept } = rig()
    const { a, send } = access('x')
    await midi.start(async () => a)
    midi.setLearn(true)
    midi.arm({ ...STAR, input: 'heat' })
    send(0, 0xb0, 21, 5)
    expect(rig(kept.v).midi.get().maps).toEqual([{ ctl: CC21, target: { ...STAR, input: 'heat' } }])
  })

  test('C7d a mapping with a scene id behaves as before: its own scene only, whatever the node', async () => {
    const { midi, calls, stage } = rig([{ ctl: CC21, target: { ...P, input: 'heat' } }])
    const { a, send } = access('x')
    await midi.start(async () => a)
    send(0, 0xb0, 21, 127) // s1 on stage, its node native/video
    stage('s2', layer('native/vs3-ink')) // a vs3 native in another scene: the knob does not follow
    send(0, 0xb0, 21, 0)
    expect(calls.param).toEqual([['heat', 2]])
    expect(calls.at).toEqual(['0/gen'])
  })

  test("C7e a knob learnt on Ink drives Limitless's fx node, and back; the first vs3 node: layer by layer, gen before fx; learnt again it moves", async () => {
    const { midi, calls, stage } = rig()
    const { a, send } = access('x')
    await midi.start(async () => a)
    midi.setLearn(true)
    midi.arm({ ...STAR, input: 'heat', lo: 0, hi: 1 }) // on Ink: layer 0, gen
    send(0, 0xb0, 21, 0)
    stage('builtin:vs3-limitless', layer('native/tunnel', 'native/vs3-limitless'))
    send(0, 0xb0, 21, 127)
    expect(calls.param).toEqual([]) // still choosing bindings, no controller dispatch
    midi.setLearn(false)
    send(0, 0xb0, 21, 127)
    midi.setLearn(true)
    midi.arm({ ...STAR, input: 'heat', lo: 0, hi: 1, node: 0 }) // on Limitless: its fx 0; CC 22 takes heat over
    send(0, 0xb0, 22, 0)
    midi.setLearn(false)
    send(0, 0xb0, 21, 64) // CC 21 lost it
    stage('builtin:vs3-ink', layer('native/vs3-ink'))
    send(0, 0xb0, 22, 127)
    stage('mine', layer('native/video', 'isf/Mirror', 'native/vs3-ink'), layer('native/vs3-mandala'))
    send(0, 0xb0, 22, 0)
    stage('mine2', layer('native/video'), layer('native/vs3-mandala', 'native/vs3-limitless'))
    send(0, 0xb0, 22, 127)
    expect(midi.get().maps).toEqual([{ ctl: { ...CC21, num: 22 }, target: { ...STAR, input: 'heat', lo: 0, hi: 1, node: 0 } }])
    expect(calls.param).toEqual([['heat', 1], ['heat', 1], ['heat', 0], ['heat', 1]])
    expect(calls.at).toEqual(['0/0', '0/gen', '0/1', '1/gen'])
  })

  test('C7f mirror and lensStyle receive an integer: rounded, clamped to their ranges', async () => {
    const M = { ...STAR, input: 'mirror', lo: 0, hi: 12 }
    const { midi, calls, stage } = rig([
      { ctl: CC21, target: M },
      { ctl: { ...CC21, num: 22 }, target: { ...M, lo: -5, hi: 40 } }, // CC 22: a hand-edited range
      { ctl: { ...CC21, num: 23 }, target: { ...M, input: 'lensStyle', lo: -2, hi: 9 } },
    ])
    const { a, send } = access('x')
    await midi.start(async () => a)
    stage('builtin:vs3-mandala', layer('native/vs3-mandala'))
    for (const v of [0, 64, 70, 127]) send(0, 0xb0, 21, v) // 0, 6.05, 6.61, 12
    for (const v of [0, 20, 127]) send(0, 0xb0, 22, v) // -5, 2.09, 40
    for (const v of [0, 64, 127]) send(0, 0xb0, 23, v) // -2, 3.54, 9
    expect(calls.param).toEqual([...[0, 6, 7, 12, 0, 2, 12].map((v) => ['mirror', v]), ...[0, 4, 6].map((v) => ['lensStyle', v])])
  })
})

test('ST-T7–8 MIDI ignores early commands, failed Learn and unbind preserve dispatch until retry', () => {
  let ready = false, error: string | null = 'quota', writes = 0
  const keys: string[] = []
  const midi = createMidi({
    ready: () => ready,
    load: () => [{ ctl: PAD36, target: { kind: 'key', code: 'KeyT' } }],
    save: () => { writes++; return error },
  }, { scene: () => '', layers: () => [], param() {}, key: code => keys.push(code) })
  const maps = midi.get().maps
  const note = [0x90, 36, 100]
  const learn = () => {
    midi.setLearn(true)
    midi.arm({ kind: 'key', code: 'KeyA' })
    midi.message(note)
  }
  learn()
  midi.remove(0)
  midi.clear()
  expect(writes).toBe(0)
  expect(keys).toEqual([])
  expect(midi.get()).toMatchObject({ learn: false, armed: null })
  ready = true
  learn()
  expect(midi.get()).toMatchObject({ learn: false, armed: null, error })
  midi.remove(0)
  midi.clear()
  expect(midi.get().maps).toBe(maps)
  expect(keys).toEqual([])
  midi.message(note)
  expect(keys).toEqual(['KeyT'])
  error = null
  learn()
  expect(midi.get().error).toBeNull()
  midi.message(note)
  expect(keys).toEqual(['KeyT'])
  midi.setLearn(false)
  midi.message(note)
  expect(keys).toEqual(['KeyT', 'KeyA'])
})

describe('Studio T7–8,12–14 pads', () => {
  const key: Mapping = { ctl: PAD36, target: { kind: 'key', code: 'KeyT' } }
  const cc: Mapping = { ctl: CC21, target: P }
  const note = (num: number, index: number, kind: 'bank' | 'pad' = 'pad'): Mapping =>
    ({ ctl: { ...PAD36, num }, target: { kind, index } })
  function setup(initial: unknown, preferences?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
    const stopStrobe = vi.fn()
    let stored = initial, ready = true, blocked = false, quota = false
    let saves = 0
    const calls: (number | string)[] = []
    const midi = createMidi({
      load: () => stored, ready: () => ready, save: next => {
        if (quota) return 'quota'
        stored = next
        saves++
      },
    }, {
      scene: () => 's1', layers: () => [], key: code => calls.push(code), param: t => calls.push(t.input),
      take: pos => { calls.push(pos + 1); return null }, padMode: () => !blocked, stopStrobe,
    }, preferences)
    return { midi, calls, stopStrobe, hit: (n: number) => midi.message([144, n, 1]), stored: () => stored, saves: () => saves,
      ready: (v: boolean) => { ready = v }, block: (v: boolean) => { blocked = v }, fail: (v: boolean) => { quota = v } }
  }

  const master = 'SMC-PAD -Master', mirror = 'SMC-PAD -Private', bluetooth = 'SMC-PAD Bluetooth'
  const bt = 'SMC-PAD-bt', sinco = 'SMC-PAD (Bluetooth MIDI IN)'
  const button = (num: number, target: Mapping['target']): Mapping => ({ ctl: { ...CC21, num }, target })
  const turnCodes = ['MidiCamShape', 'MidiCamTreatment', 'MidiMaskPrev', 'MidiMaskNext']
  const turnBack = ['MidiCamShapePrev', 'MidiCamTreatmentPrev', 'MidiMaskPrev', 'MidiMaskPrev']
  const turns = turnCodes.map((code, i) => button(30 + i, { kind: 'key', code }))
  const maskTurn = button(32, { kind: 'key', code: 'MidiMaskTurn' })
  const background = button(33, { kind: 'key', code: 'MidiCamBackground' })

  test.each([
    { num: 32, code: 'MidiMaskNext' }, { num: 45, code: 'MidiMaskPrev' },
  ])('B1 · saved $code on SMC CC$num follows the turn, with the original binding intact', async ({ num, code }) => {
    const maps = [button(num, { kind: 'key', code })]
    const { midi, calls, saves } = setup(maps)
    const { a, send } = access(master, mirror, 'Other')
    await midi.start(async () => a)
    for (const value of [64, 67, 68, 71, 67, 63]) {
      send(1, 0xb0, num, value)
      send(0, 0xb0, num, value)
    }
    expect(calls.splice(0)).toEqual(['MidiMaskNext', 'MidiMaskPrev', 'MidiMaskPrev'])
    for (const value of [64, 68, 64]) send(2, 0xb0, num, value)
    expect(calls).toEqual([code, code])
    expect(midi.get()).toMatchObject({ profile: 'saved', maps })
    expect(saves()).toBe(0)
  })

  test.each([[1, 21], [1, 46], [2, 32]])('B1 · fixed mask direction outside SMC knobs on channel %i CC%i', async (ch, num) => {
    const { midi, calls } = setup([{ ctl: { kind: 'cc', ch, num }, target: { kind: 'key', code: 'MidiMaskNext' } }])
    const { a, send } = access(master)
    await midi.start(async () => a)
    for (const value of [64, 68, 64]) send(0, 0xb0 + ch - 1, num, value)
    expect(calls).toEqual(['MidiMaskNext', 'MidiMaskNext'])
  })

  test('K1–K4 · the preset reverses each selection four counts from its peak', async () => {
    const { midi, calls } = setup(undefined)
    const { a, send } = access(master)
    await midi.start(async () => a)
    for (const [i, [next, prev]] of [
      ['MidiCamShape', 'MidiCamShapePrev'], ['MidiCamTreatment', 'MidiCamTreatmentPrev'],
      ['MidiMaskNext', 'MidiMaskPrev'], ['MidiCamBackground', 'MidiCamBackgroundPrev'],
    ].entries()) {
      for (const value of [64, 67, 68, 71, 67, 63]) send(0, 0xb0, 30 + i, value)
      expect(calls.splice(0)).toEqual([next, prev, prev])
    }
  })

  test('K1 · mask steps repeat immediately, reversing four counts from each new extreme', () => {
    const { midi, calls } = setup([maskTurn])
    const move = (value: number) => midi.message([0xb0, 32, value])
    for (const v of [64, 61, 64, 67, 64, 67]) move(v)
    expect(calls).toEqual([])
    for (const v of [68, 69, 68, 67, 71, 72, 75, 74, 72]) move(v)
    expect(calls).toEqual(['MidiMaskNext', 'MidiMaskNext'])
    for (const v of [71, 67, 65, 66, 68, 69]) move(v)
    expect(calls.slice(2)).toEqual(['MidiMaskPrev', 'MidiMaskPrev', 'MidiMaskNext'])
    move(127)
    for (const v of [127, 126, 124, 126, 124]) move(v)
    expect(calls.slice(5)).toEqual(['MidiMaskNext'])
    for (const v of [123, 0]) move(v)
    for (const v of [0, 3, 0, 3]) move(v)
    expect(calls.slice(5)).toEqual(['MidiMaskNext', 'MidiMaskPrev', 'MidiMaskPrev'])
    for (const v of [4, 127, 127, 0, 0, 127]) move(v)
    expect(calls.slice(8)).toEqual(['MidiMaskNext', 'MidiMaskNext', 'MidiMaskPrev', 'MidiMaskNext'])
  })

  test('K1/K2 · Learn and reload independent continuous CCs, reset after blocking or mirror fallback', async () => {
    expect(KEYS.MidiMaskTurn).toBe('Фигура маски · влево назад, вправо вперёд')
    expect(KEYS.MidiCamBackground).toBe('Фон камеры внутри фигуры')
    const { midi, calls, block } = setup([])
    const { a, inputs, send } = access(master, mirror)
    await midi.start(async () => a)
    midi.setLearn(true)
    for (const { ctl, target } of [maskTurn, background]) {
      midi.arm(target)
      send(0, 0x99, 42, 127)
      send(0, 0xb0, 28, 127)
      expect(midi.get().armed).toEqual(target)
      send(0, 0xb0, ctl.num, 0)
    }
    midi.load()
    expect(midi.get().maps).toEqual([maskTurn, background])
    const move = (num: number, ...values: number[]) => {
      for (const v of values) for (const port of [1, 0]) send(port, 0xb0, num, v)
    }
    move(32, 80)
    move(33, 40, 43)
    move(32, 76, 50)
    move(33, 44, 100, 0)
    move(32, 54)
    expect(calls).toEqual(['MidiMaskPrev', 'MidiMaskPrev', 'MidiCamBackground', 'MidiCamBackground', 'MidiCamBackgroundPrev', 'MidiMaskNext'])
    block(true)
    move(32, 0)
    move(33, 100)
    block(false)
    move(32, 127)
    move(33, 127)
    inputs.get('0')!.state = 'disconnected'
    move(32, 12)
    move(33, 12)
    expect(calls).toHaveLength(6)
    move(33, 8, 0, 127)
    move(32, 16)
    expect(calls.slice(6)).toEqual(['MidiCamBackgroundPrev', 'MidiCamBackgroundPrev', 'MidiCamBackground', 'MidiMaskNext'])
  })

  test('M2 · Learn, reload and guard mirrored mask transition, strobe and II presses', async () => {
    const { midi, calls, block, ready, stopStrobe } = setup([])
    const { a, send } = access(master, mirror)
    await midi.start(async () => a)
    const keys = ['MidiMaskTransition', 'MidiStrobe', 'MidiPause']
    const press = (i: number) => {
      for (const port of [1, 0]) {
        const n = [42, 49, 28][i]
        send(port, i === 2 ? 0xb0 : 0x99, n, 127)
        send(port, i === 2 ? 0xb0 : 0x99, n, 0)
        if (i !== 2) send(port, 0x89, n, 64)
      }
    }
    midi.setLearn(true)
    for (const [i, code] of keys.entries()) {
      midi.arm({ kind: 'key', code })
      send(0, 0xb0, 30, 127)
      press(i)
    }
    midi.load()
    expect(midi.get().maps.map(m => m.target)).toEqual(keys.map(code => ({ kind: 'key', code })))
    stopStrobe.mockClear()
    block(true)
    keys.forEach((_, i) => press(i))
    expect(stopStrobe).toHaveBeenCalled()
    block(false)
    ready(false)
    stopStrobe.mockClear()
    press(1)
    expect(stopStrobe).toHaveBeenCalled()
    ready(true)
    expect(calls).toEqual([])
    keys.forEach((_, i) => press(i))
    expect(calls).toEqual(keys)
  })

  test('M2 · strobe stops on selected input changes, Learn, profile replacement, clear and MIDI off', async () => {
    const { midi, stopStrobe } = setup([{ ctl: PAD36, target: { kind: 'key', code: 'MidiStrobe' } }])
    const { a, inputs, plug, send } = access(master, mirror)
    await midi.start(async () => a)
    const port = inputs.get('0')!
    const check = (lose: () => void) => {
      stopStrobe.mockClear()
      lose()
      expect(stopStrobe).toHaveBeenCalled()
    }
    send(0, 0x90, 36, 127)
    port.state = 'disconnected'
    check(() => send(1, 0x90, 36, 0)) // mirror wins before the hot-plug notification
    plug()
    port.state = 'connected'
    check(plug)
    port.state = 'disconnected'
    check(plug) // fallback even with no incoming messages
    check(() => midi.setLearn(true))
    check(midi.load)
    check(midi.clear)
    check(midi.stop)
  })

  test('M1 · mirrored SMC sweeps step every four counts in either direction, every other knob stays continuous', async () => {
    // Reconstruct the 578 Master values in capture.log lines 188–1343. Within each sweep the longest gap was 101 ms.
    const sweeps = [[1, 54, 0], [2, 83, 28], [1, 45, 45], [1, 37, 37], [1, 72, 71], [1, 45, 45], [1, 65, 65], [1, 68, 68]]
    const { midi, calls } = setup([...turns, ...[34, 35, 36, 37].map(n => button(n, P))])
    const { a, send } = access(master, mirror)
    await midi.start(async () => a)
    let count = 0
    for (const [i, [first, peak, end]] of sweeps.entries()) {
      const move = (v: number) => {
        for (const port of [1, 0]) send(port, 0xb0, 30 + i, v)
        count++
      }
      for (let v = first; v <= peak; v++) move(v)
      for (let v = peak - 1; v >= end; v--) move(v)
    }
    expect(count).toBe(578)
    expect(calls).toEqual([
      ...Array(13).fill(turnCodes[0]), ...Array(13).fill(turnBack[0]),
      ...Array(20).fill(turnCodes[1]), ...Array(13).fill(turnBack[1]),
      ...Array(20).fill('MidiMaskNext'), ...Array(251).fill('zoom'),
    ])
  })

  test('M1 · CC31 steps on the threshold packet through pauses and batches from the Bluetooth trace', async () => {
    const { midi, calls } = setup(turns)
    const { a, inputs } = access(master)
    await midi.start(async () => a)
    const time = [0, 195, 1215, 6945, 7155, 7245, 7350, 7545, 7605, 7606, 7606, 7606, 7650]
    for (const [i, timeStamp] of time.entries()) {
      inputs.get('0')!.onmidimessage!({ data: Uint8Array.of(0xb0, 31, 126 - i), timeStamp } as MIDIMessageEvent)
      expect(calls).toEqual(Array(Math.floor(i / 4)).fill('MidiCamTreatmentPrev'))
    }
  })

  test('M1 · independent anchors, no duplicate or catch-up steps for sparse packets', () => {
    const { midi, calls } = setup(turns)
    const move = (value: number, num = 30) => midi.message([0xb0, num, value])
    move(92)
    move(127, 31)
    for (const value of [92, 91, 92, 93, 92, 91, 90, 89]) move(value)
    expect(calls).toEqual([])
    move(88)
    move(0, 31)
    expect(calls).toEqual(turnBack.slice(0, 2))
    move(10)
    move(50)
    move(50)
    move(53)
    expect(calls.slice(2)).toEqual([turnBack[0], turnCodes[0]])
    move(54)
    move(127)
    move(127)
    expect(calls.slice(4)).toEqual([turnCodes[0], turnCodes[0]])
  })

  test('M1 · different inputs have their own anchors, including immediate fallback and a returning Master', async () => {
    const { midi, calls } = setup(turns)
    const { a, inputs, send, plug } = access(master, mirror, 'Other')
    await midi.start(async () => a)
    const move = (port: number, value: number) => send(port, 0xb0, 30, value)
    move(0, 0)
    move(2, 127)
    move(1, 90)
    expect(calls).toEqual([])
    move(0, 4)
    move(2, 123)
    const port = inputs.get('0')!
    port.state = 'disconnected'
    move(1, 20)
    move(1, 24)
    expect(calls).toEqual([turnCodes[0], turnBack[0], turnCodes[0]])
    plug()
    port.state = 'connected'
    plug()
    move(0, 80)
    move(1, 0)
    expect(calls).toHaveLength(3)
    move(0, 76)
    expect(calls).toHaveLength(4)
  })

  test('M2 · Learn, blocked input, reload and remapping all discard partial movement', () => {
    const { midi, calls, block, ready } = setup(turns)
    const move = (value: number) => midi.message([0xb0, 30, value])
    move(0)
    block(true)
    move(20)
    block(false)
    move(40)
    ready(false)
    move(60)
    ready(true)
    move(80)
    midi.load()
    move(100)
    midi.setLearn(true)
    move(0)
    midi.setLearn(false)
    move(120)
    midi.remove(3)
    move(20)
    expect(calls).toEqual([])
    move(24)
    expect(calls).toEqual([turnCodes[0]])
  })

  test('M2 · Learn and reload accept turns only on continuous CCs, camera buttons and note 58 still press once', async () => {
    const presses = ['MidiCamNext', 'MidiCamPosition', 'KeyN'].map((code, i): Mapping =>
      ({ ctl: { kind: 'note', ch: 10, num: [37, 38, 58][i] }, target: { kind: 'key', code } }))
    const { midi, calls, stored, block } = setup([])
    const { a, send } = access(master)
    await midi.start(async () => a)
    midi.setLearn(true)
    for (const { ctl, target } of turns) {
      midi.arm(target)
      send(0, 0x99, 37, 70)
      for (let n = 25; n <= 29; n++) for (const v of [127, 0]) send(0, 0xb0, n, v)
      expect(midi.get().armed).toEqual(target)
      send(0, 0xb0, ctl.num, 0)
    }
    for (const { ctl, target } of presses) {
      midi.arm(target)
      send(0, 0xb0, 33, 127)
      send(0, 0x99, ctl.num, 88)
    }
    expect(stored()).toEqual([...turns, ...presses])
    midi.load()
    expect(midi.get().disabled.size).toBe(0)
    for (const blocked of [true, false]) {
      block(blocked)
      for (const { ctl } of turns) for (const v of [127, 123]) send(0, 0xb0, ctl.num, v)
      for (const { ctl } of presses) {
        send(0, 0x99, ctl.num, 127)
        send(0, 0x89, ctl.num, 64)
      }
    }
    expect(calls).toEqual([...turnBack, 'MidiCamNext', 'MidiCamPosition', 'KeyN'])
  })

  test('M2 · invalid bindings are rejected and a turn conflicts with a parameter or another turn until unbound', () => {
    const t = turns[0], param = button(30, P)
    expect(mappingsOf([{ ...t, ctl: PAD36 }, button(25, t.target), button(29, t.target), button(30, { kind: 'key', code: 'MidiCamNext' })])).toEqual([])
    expect(setup([param, t]).midi.get().disabled).toEqual(new Set([t]))
    const { midi, stored } = setup([t])
    midi.setLearn(true)
    for (const other of [param, button(30, turns[1].target), button(39, t.target)]) {
      midi.arm(other.target)
      midi.message([0xb0, other.ctl.num, 1])
      expect(midi.get().conflict).toHaveLength(2)
      expect(stored()).toEqual([t])
    }
    midi.remove(0)
    midi.arm(P)
    midi.message([0xb0, 30, 1])
    expect(stored()).toEqual([param])
  })

  const looks = { 46: 'MidiGlitch', 47: 'MidiInvert', 50: 'MidiLookSave', 51: 'MidiLookRecall' }
  test('P2 · K7 learns a continuous CC, reverses immediately and ignores Learn and blocked input', async () => {
    const { midi, calls, block } = setup([])
    const { a, send } = access(bluetooth)
    await midi.start(async () => a)
    const preset = button(36, { kind: 'key', code: 'MidiVs3PresetTurn' })
    const move = (...values: number[]) => values.forEach(v => send(0, 0xb0, 36, v))
    midi.setLearn(true)
    midi.arm(preset.target)
    send(0, 0x99, 40, 90)
    send(0, 0xb0, 25, 127)
    move(0, 64, 127)
    midi.load()
    expect(midi.get().maps).toEqual([preset])
    move(80)
    block(true)
    move(0, 127)
    block(false)
    move(62, 65)
    expect(calls).toEqual([])
    move(66, 68, 64, 60, 64)
    expect(calls).toEqual(['MidiVs3PresetNext', 'MidiVs3PresetPrev', 'MidiVs3PresetPrev', 'MidiVs3PresetNext'])
  })

  test('P2 · K7 leaves K8 on trails and saved Slice still works on CC36', async () => {
    const { midi, kept, calls, stage } = rig()
    kept.v = undefined
    const { a, send } = access(bluetooth)
    await midi.start(async () => a)
    stage('builtin:vs3-ink', layer('native/vs3-ink'))
    send(0, 0xb0, 36, 0)
    send(0, 0xb0, 36, 4)
    send(0, 0xb0, 37, 127)
    expect(calls.key).toEqual(['MidiVs3PresetNext'])
    expect(calls.param).toEqual([['trails', 1]])
    kept.v = [button(36, { ...P, scene: '*', input: 'slice', lo: 0, hi: 1 })]
    midi.load()
    send(0, 0xb0, 36, 127)
    expect(calls.param).toEqual([['trails', 1], ['slice', 1]])
  })

  test('M1 · a saved 36-row preset stays unchanged and a custom cue keeps its note in Learn', async () => {
    const { midi, kept, calls } = rig()
    kept.v = undefined
    const { a, send } = access(master)
    await midi.start(async () => a)
    const old = midi.get().maps.filter(({ ctl }) => ctl.kind !== 'note' || (!(ctl.num in looks) && ![40, 41].includes(ctl.num)))
    expect(old).toHaveLength(36)
    kept.v = old
    midi.load()
    expect(midi.get()).toMatchObject({ profile: 'saved', maps: old })
    for (const n of Object.keys(looks)) send(0, 0x99, +n, 100)
    expect(calls.key).toEqual([])
    const cue = { ...note(50, 0), ctl: { kind: 'note', ch: 10, num: 50 } }
    kept.v = [cue]
    midi.load()
    midi.setLearn(true)
    midi.arm({ kind: 'key', code: 'MidiLookSave' })
    send(0, 0x99, 50, 100)
    expect(midi.get().conflict).toEqual([{ ctl: cue.ctl, target: { kind: 'key', code: 'MidiLookSave' } }, cue])
    expect(kept.v).toEqual([cue])
  })

  test('M2 · live looks respect guards, fall back once to Private and stop on port loss', async () => {
    const { midi, calls, block, ready, stopStrobe } = setup(undefined)
    const { a, inputs, send, plug } = access(master, mirror)
    await midi.start(async () => a)
    const play = () => {
      for (const n of Object.keys(looks)) for (const i of [0, 1]) send(i, 0x99, +n, 127)
    }
    block(true)
    play()
    block(false)
    ready(false)
    play()
    ready(true)
    expect(calls).toEqual([])
    inputs.get('0')!.state = 'disconnected'
    play()
    expect(calls).toEqual(Object.values(looks))
    stopStrobe.mockClear()
    inputs.get('1')!.state = 'disconnected'
    plug()
    play()
    expect(stopStrobe).toHaveBeenCalled()
    expect(calls).toEqual(Object.values(looks))
  })

  test('C1 · a clean SMC uses exactly the calibrated USB controls without saving or firing on connection', async () => {
    const { midi, calls, saves, block } = setup(undefined)
    const { a, inputs, send } = access(master, mirror)
    const both = (...bytes: number[]) => {
      send(1, ...bytes)
      send(0, ...bytes)
    }
    await midi.start(async () => a)
    const { maps, disabled } = midi.get()
    expect(maps).toHaveLength(42)
    expect(mappingsOf(maps)).toEqual(maps)
    expect(disabled.size).toBe(0)
    const notes: Record<number, string> = {
      ...looks,
      36: 'KeyD', 37: 'MidiStrobe', 38: 'KeyC', 39: 'MidiCamNext', 40: 'MidiCamCutout', 41: 'MidiCamFrame',
      42: 'MidiMaskTransition', 43: 'KeyH', 49: 'MidiStrobe',
      52: 'KeyD', 53: 'KeyT', 54: 'KeyM', 55: 'KeyC', 56: 'Digit1', 57: 'Digit2', 58: 'KeyN', 59: 'KeyH',
    }
    const addresses = new Set(maps.map(({ ctl: c }) => [c.kind, c.ch, c.num].join('/')))
    expect(addresses).toEqual(new Set([
      ...Array.from({ length: 21 }, (_, i) => 'cc/1/' + (25 + i)),
      ...Object.keys(notes).map(n => 'note/10/' + n),
    ]))
    expect(['key', 'pad', 'bank', 'param'].map(k => maps.filter(m => m.target.kind === k).length)).toEqual([31, 0, 0, 11])
    expect(calls).toEqual([])
    block(true)
    for (const n of [36, 37, 38, 39, 40, 41, 49]) both(0x99, n, 90)
    send(0, 0xb0, 27, 127)
    block(false)
    for (const n of [25, 26, 27, 28, 29]) for (const v of [127, 64, 0]) both(0xb0, n, v)
    expect(calls).toEqual(['ArrowLeft', 'ArrowRight', 'MidiPlay', 'MidiPause', 'KeyR'])
    midi.press({ kind: 'bank', index: 1 })
    const start = calls.length
    for (let n = 30; n <= 45; n++) for (const v of [0, 64, 127]) both(0xb0, n, v)
    both(0xb0, 32, 123)
    const forward = ['MidiCamShape', 'MidiCamTreatment', 'MidiMaskNext', 'MidiCamBackground', 'MidiVs3PresetNext']
    expect(calls.slice(start)).toEqual([...forward.flatMap(code => [code, code]), 'MidiMaskPrev'])
    expect(midi.get().bank).toBe(1)
    for (let n = 36; n <= 67; n++) {
      const before = calls.length
      both(0x99, n, 1)
      both(0x89, n, 64)
      both(0x99, n, 0)
      expect(calls.slice(before), 'note ' + n).toEqual(notes[n] ? [notes[n]] : [])
      expect(midi.get().bank).toBe(1)
    }
    inputs.get('0')!.state = 'disconnected'
    both(0xb0, 28, 127)
    expect(calls.at(-1)).toBe('MidiPause')
    expect(saves()).toBe(0)
  })

  test('P1 · only the exact previous factory layout gets the new camera order, in memory', async () => {
    const old = structuredClone(SMC_PAD)
    for (const { ctl, target } of old) {
      if (ctl.kind !== 'note' || ctl.ch !== 10) continue
      if (ctl.num === 38) target.code = 'MidiCamNext'
      if (ctl.num === 39) target.code = 'KeyC'
    }
    const edited = structuredClone(old)
    edited[0].target.code = 'KeyT'
    for (const raw of [old, edited, old.slice(0, 36), [...old, null]]) {
      const before = structuredClone(raw)
      const { midi, calls, saves, stored } = setup(raw)
      const { a, send } = access(master, mirror)
      await midi.start(async () => a)
      midi.load()
      expect(midi.get()).toMatchObject({ profile: 'saved', maps: raw === old ? SMC_PAD : mappingsOf(before) })
      for (const n of [38, 39, 54, 55]) for (const i of [0, 1]) {
        send(i, 0x99, n, 100)
        send(i, 0x89, n, 64)
        send(i, 0x99, n, 0)
      }
      const camera = raw === old ? ['KeyC', 'MidiCamNext'] : ['MidiCamNext', 'KeyC']
      expect(calls).toEqual([...camera, 'KeyM', 'KeyC'])
      expect(stored()).toEqual(before)
      expect(saves()).toBe(0)
    }
  })

  test('W1 · unrelated Bluetooth inputs, outputs, MCP and partial model names never load the preset', async () => {
    const { midi, saves } = setup(undefined)
    const { a } = access('Bluetooth MIDI IN', 'SMC-PAD (Bluetooth MIDI OUT)', `MIDIIN3 (${sinco})`,
      'SMC-PAD -MCP (Bluetooth MIDI IN)', 'other ' + sinco, sinco + ' 2', `MIDIIN3 (${bt})`, 'Other ' + bt, bt + '-MCP', bt + '2')
    await midi.start(async () => a)
    expect(midi.get()).toMatchObject({ smc: false, profile: 'none', maps: [] })
    expect(saves()).toBe(0)
  })

  test('W1 · only one SMC-PAD-bt handle fires, the duplicate takes over on disconnect', async () => {
    const { midi, calls, saves } = setup(undefined)
    const { a, inputs, send, plug } = access(bt, bt)
    await midi.start(async () => a)
    for (const i of [0, 1]) for (const v of [127, 0]) send(i, 0xb0, 26, v)
    expect(calls).toEqual(['ArrowRight'])
    const stale = inputs.get('0')!.onmidimessage!
    inputs.delete('0')
    plug()
    stale({ data: new Uint8Array([0xb0, 26, 127]) } as MIDIMessageEvent)
    send(1, 0x99, 36, 100)
    expect(calls).toEqual(['ArrowRight', 'KeyD'])
    expect(saves()).toBe(0)
  })

  test.each(['SMC-PAD', 'M-VAVE SMC-PAD', ' mvave   smc pad ', 'SMC-PAD - Master', 'smc-pad private', bluetooth, ' smc-pad  -  bluetooth ',
    bt, ' m-vave  smc-pad - BT ', `MIDIIN2 (${bt})`,
    sinco, ' m-vave   smc-pad  ( bluetooth  midi  in ) ', `MIDIIN (${sinco})`, `MIDIIN2 (${sinco})`,
    'MIDIIN2 (SMC-PAD)', 'MIDIIN2(SMC-PAD)', 'MIDIIN(SMC-PAD)', '2- SMC-PAD'])(
    'C2 · %s supplies a default only while present', async name => {
      const { midi, calls } = setup(undefined)
      const { a, inputs, send, plug } = access('Other', 'SMC-PAD -MCP', master + ' 2', 'MIDIIN3 (SMC-PAD)', 'other SMC-PAD')
      await midi.start(async () => a)
      expect(midi.get().maps).toEqual([])
      inputs.set('5', { name, state: 'connected', onmidimessage: null })
      plug()
      expect(midi.get().maps).toHaveLength(42)
      for (let i = 0; i <= 5; i++) {
        send(i, 0x99, 36, 100)
        send(i, 0xb0, 27, 127)
      }
      midi.message([0x99, 36, 100])
      expect(calls).toEqual(['KeyD', 'MidiPlay'])
      inputs.delete('5')
      plug()
      expect(midi.get().maps).toEqual([])
    })

  test.each([bluetooth, bt, sinco, `MIDIIN2 (${sinco})`])('C2 · %s repeats presses and yields to Private without carrying over partial turns', async name => {
    const { midi, calls, saves } = setup(undefined)
    const { a, inputs, send, plug } = access(name, 'Other ' + name, name + ' 2', name + ' -MCP')
    await midi.start(async () => a)
    expect(midi.get().maps).toHaveLength(42)
    expect(calls).toEqual([])
    for (let i = 0; i < inputs.size; i++) {
      for (const num of [26, 26, 25]) for (const v of [127, 0]) send(i, 0xb0, num, v)
      for (const n of [38, 39]) for (const v of [80, 78]) {
        send(i, 0x99, n, v)
        send(i, 0x89, n, 64)
        send(i, 0x99, n, 0)
      }
    }
    expect(calls).toEqual(['ArrowRight', 'ArrowRight', 'ArrowLeft', 'KeyC', 'KeyC', 'MidiCamNext', 'MidiCamNext'])
    send(0, 0xb0, 31, 0)
    inputs.set('4', { name: mirror, state: 'connected', onmidimessage: null })
    plug()
    for (const i of [0, 4]) {
      send(i, 0xb0, 31, 100)
      send(i, 0xb0, 31, 104)
      send(i, 0xb0, i === 4 ? 26 : 25, 127)
    }
    const stale = inputs.get('4')!.onmidimessage!
    inputs.delete('4')
    stale({ data: new Uint8Array([0xb0, 26, 127]) } as MIDIMessageEvent)
    send(0, 0xb0, 31, 20) // Bluetooth wins before statechange, with a fresh anchor
    send(0, 0xb0, 31, 24)
    expect(calls.slice(7)).toEqual(['MidiCamTreatment', 'ArrowRight', 'MidiCamTreatment'])
    expect(saves()).toBe(0)
  })

  test.each([
    { raw: undefined, profile: 'none' }, { raw: [], profile: 'cleared' },
    { raw: [key], profile: 'saved' }, { raw: 'bad', profile: 'invalid' },
  ])('W2 · try the preset on just the second identical input, then restore $profile', async ({ raw, profile }) => {
    const { midi, calls, stored, saves, stopStrobe } = setup(raw)
    const { a, send, plug } = access('Bluetooth MIDI IN', 'Bluetooth MIDI IN')
    const play = (i: number) => {
      for (const v of [127, 0]) send(i, 0xb0, 26, v)
      for (const n of [36, 38, 39]) send(i, 0x99, n, 100)
      for (const v of [40, 44]) send(i, 0xb0, 31, v)
    }
    await midi.start(async () => a)
    const before = midi.get()
    play(0)
    play(1)
    expect(calls).toEqual([])
    midi.tryPreset(before, 1)
    expect(midi.get()).toMatchObject({ trial: true, primary: 1, profile: 'preset' })
    expect(midi.get().maps).toHaveLength(42)
    plug()
    midi.setLearn(true, true)
    midi.arm(P)
    midi.remove(0, true)
    midi.clear()
    expect(midi.get()).toMatchObject({ learn: false, armed: null })
    play(0)
    send(0, 0x90, 36, 100)
    expect(calls).toEqual([])
    play(1)
    expect(calls.splice(0)).toEqual(['ArrowRight', 'KeyD', 'KeyC', 'MidiCamNext', 'MidiCamTreatment'])
    stopStrobe.mockClear()
    midi.load()
    expect(stopStrobe).toHaveBeenCalled()
    expect(midi.get()).toMatchObject({ trial: false, smc: false, profile, maps: before.maps })
    for (const i of [0, 1]) {
      play(i)
      send(i, 0x90, 36, 100)
    }
    expect(calls).toEqual(profile === 'saved' ? ['KeyT', 'KeyT'] : [])
    expect(stored()).toEqual(raw)
    expect(saves()).toBe(0)
  })

  test('W2 · refuse unsupported ports, unready, Learn and stale selections, never follow a matching name', async () => {
    const { midi, calls, ready, saves } = setup([])
    const { a, inputs, send, plug } = access('Other', 'SMC-PAD -MCP', 'MIDIIN3 (' + bt + ')', master + ' 2')
    await midi.start(async () => a)
    const before = midi.get()
    for (const i of [1, 2, 3]) midi.tryPreset(before, i)
    ready(false)
    midi.tryPreset(before, 0)
    ready(true)
    expect(midi.get()).toBe(before)
    midi.setLearn(true)
    midi.arm(P)
    midi.tryPreset(midi.get(), 0)
    expect(midi.get()).toMatchObject({ learn: true, armed: P })
    midi.setLearn(false)
    const old = midi.get()
    const stale = inputs.get('0')!.onmidimessage!
    const replace = () => inputs.set('0', { name: 'Other', state: 'connected', onmidimessage: null })
    replace()
    plug()
    midi.tryPreset(old, 0)
    expect(midi.get().trial).toBe(false)
    midi.tryPreset(midi.get(), 0)
    expect(midi.get().trial).toBe(true)
    stale({ data: new Uint8Array([0xb0, 26, 127]) } as MIDIMessageEvent)
    replace()
    plug()
    send(0, 0xb0, 26, 127)
    expect(midi.get()).toMatchObject({ trial: false, profile: 'cleared' })
    midi.tryPreset(midi.get(), 0)
    midi.stop()
    await midi.start(async () => a)
    send(0, 0xb0, 26, 127)
    expect(midi.get()).toMatchObject({ trial: false, profile: 'cleared' })
    expect(calls).toEqual([])
    expect(saves()).toBe(0)
  })

  test('W2 · a recognised input takes over before statechange, only the usual winner can try the preset', async () => {
    const { midi, calls, saves } = setup([key])
    const { a, inputs, send, plug } = access('Other')
    await midi.start(async () => a)
    midi.tryPreset(midi.get(), 0)
    send(0, 0xb0, 26, 127)
    inputs.set('1', { name: bt, state: 'connected', onmidimessage: null })
    send(0, 0xb0, 26, 127)
    expect(midi.get()).toMatchObject({ trial: false, profile: 'saved' })
    plug()
    midi.tryPreset(midi.get(), 0)
    expect(midi.get().trial).toBe(false)
    midi.tryPreset(midi.get(), 1)
    send(1, 0xb0, 26, 127)
    inputs.set('2', { name: master, state: 'connected', onmidimessage: null })
    plug()
    expect(midi.get()).toMatchObject({ trial: false, primary: 2, profile: 'saved' })
    midi.tryPreset(midi.get(), 1)
    for (const i of [0, 1, 2]) send(i, 0xb0, 26, 127)
    send(2, 0x90, 36, 100)
    expect(calls).toEqual(['ArrowRight', 'ArrowRight', 'KeyT'])
    expect(saves()).toBe(0)
  })

  test('W2 · library reload ends a trial and reads the new rows, automatic presets need no trial', async () => {
    const { midi, kept } = rig([])
    const { a } = access(bt)
    await midi.start(async () => a)
    midi.tryPreset(midi.get(), 0)
    expect(midi.get().trial).toBe(true)
    kept.v = [key]
    midi.load()
    expect(midi.get()).toMatchObject({ trial: false, profile: 'saved', maps: [key] })
    kept.v = undefined
    midi.load()
    midi.tryPreset(midi.get(), 0)
    expect(midi.get()).toMatchObject({ trial: false, profile: 'preset' })
  })

  test('C2 · prefer Master, then MIDIIN2, then bare, with rapid notes, immediate fallback and stale handlers', async () => {
    const { midi, calls } = setup(undefined)
    const { a, inputs, send, plug } = access('SMC-PAD', 'MIDIIN2 (SMC-PAD)', master)
    await midi.start(async () => a)
    for (const [i, n] of [36, 39, 58].entries()) send(i, 0x99, n, 88)
    expect(calls).toEqual(['KeyN'])
    inputs.delete('2')
    const primary = inputs.get('1')!, stale = primary.onmidimessage!
    for (const i of [0, 1, 1, 0]) send(i, 0x99, i === 1 ? 36 : 39, 88)
    expect(calls).toEqual(['KeyN', 'KeyD', 'KeyD'])
    primary.state = 'disconnected'
    send(0, 0xb0, 25, 127)
    plug()
    primary.state = 'connected'
    plug()
    stale({ data: new Uint8Array([0x99, 36, 88]) } as MIDIMessageEvent)
    expect(calls).toEqual(['KeyN', 'KeyD', 'KeyD', 'ArrowLeft'])
    midi.stop()
    expect(midi.get().maps).toEqual([])
  })

  test.each([master, bt, sinco])('C3 · library reload overrides %s, saved Learn still works globally', async name => {
    const { midi, calls, kept } = rig()
    kept.v = undefined
    midi.load()
    const { a, send } = access(name, 'Other')
    await midi.start(async () => a)
    expect(midi.get().maps).toHaveLength(42)
    kept.v = [key]
    midi.load()
    for (const i of [0, 1]) {
      send(i, 0x90, 36, 1)
      send(i, 0x99, 36, 1)
    }
    expect(calls.key).toEqual(['KeyT', 'KeyT'])
    for (const raw of [[], null, 'bad', {}, [{}]]) {
      kept.v = raw
      midi.load()
      expect(midi.get().maps).toEqual([])
      send(0, 0x99, 36, 1)
    }
    expect(calls.key).toHaveLength(2)
  })

  test('C3 · gate edits and dispatch on readiness, failed clear retains default, clear survives reconnect', async () => {
    const { midi, calls, saves, ready, fail, stored } = setup(undefined)
    const { a, send } = access(master)
    ready(false)
    await midi.start(async () => a)
    midi.load()
    send(0, 0x99, 36, 99)
    midi.clear()
    midi.setLearn(true, true)
    expect(midi.get().learn).toBe(false)
    expect(saves()).toBe(0)
    ready(true)
    fail(true)
    midi.clear()
    expect(midi.get().error).toBe('quota')
    send(0, 0x99, 36, 99)
    fail(false)
    midi.clear()
    midi.stop()
    await midi.start(async () => a)
    send(0, 0x99, 36, 99)
    expect(calls).toEqual(['KeyD'])
    expect(stored()).toEqual([])
    expect(saves()).toBe(1)
  })

  test('C3 · hotplug cancels old Learn, copying the preset to a global profile requires consent and an edit', async () => {
    const { midi, saves, stored } = setup(undefined)
    const { a, inputs, send, plug } = access('Other')
    await midi.start(async () => a)
    midi.setLearn(true)
    midi.arm(P)
    inputs.set('1', { name: master, state: 'connected', onmidimessage: null })
    plug()
    expect(midi.get().learn).toBe(false)
    midi.setLearn(true)
    midi.arm(P)
    send(0, 0xb0, 21, 70)
    midi.remove(0)
    expect(saves()).toBe(0)
    midi.setLearn(true, true)
    midi.arm(P)
    expect(saves()).toBe(0)
    send(0, 0xb0, 21, 70)
    expect(stored()).toHaveLength(43)
    expect(saves()).toBe(1)
  })

  test('C4 · only successful opt-in restores ordinary granted MIDI, never in safe start or after Off', async () => {
    let value: string | null = null, requests = 0, checks = 0
    const prefs = { getItem: () => value, setItem: (_: string, v: string) => { value = v }, removeItem: () => { value = null } }
    const { midi } = setup(undefined, prefs)
    const grant = { safeStart: false, permission: async (): Promise<PermissionState> => { checks++; return 'granted' } }
    const request = async () => { requests++; return access(master).a }
    await midi.start(request, grant)
    expect([checks, requests]).toEqual([0, 0])
    await midi.start(async () => { throw Error('denied') })
    expect(value).toBeNull()
    await midi.start(request)
    expect(value).toBe('1')
    const reload = setup(undefined, prefs)
    await reload.midi.start(request, { ...grant, safeStart: true })
    expect(checks).toBe(0)
    for (const state of ['prompt', 'denied'] as const) await reload.midi.start(request, { safeStart: false, permission: async () => state })
    await reload.midi.start(request, { safeStart: false, permission: async () => { throw Error('unsupported') } })
    const broken = setup(undefined, { ...prefs, getItem() { throw Error('unreadable') } })
    await broken.midi.start(request, grant)
    expect(requests).toBe(1)
    await reload.midi.start(request, grant)
    expect(reload.midi.get().on).toBe(true)
    expect(reload.calls).toEqual([])
    reload.midi.stop()
    expect(value).toBeNull()
    await setup(undefined, prefs).midi.start(request, grant)
    expect([checks, requests]).toEqual([1, 2])
  })

  test('C4 · Off cancels pending grant checks and access requests', async () => {
    const { midi } = setup(undefined, { getItem: () => '1', setItem() {}, removeItem() {} })
    const { a } = access(master)
    let requests = 0
    const request = async () => { requests++; return a }
    const restoring = midi.start(request, { safeStart: false, permission: async () => 'granted' })
    midi.stop()
    await restoring
    expect(requests).toBe(0)
    const pending = midi.start(request)
    midi.stop()
    await pending
    expect(midi.get().on).toBe(false)
    expect(a.onstatechange).toBeNull()
  })

  test('L1 · learn and reload live buttons, only the deliberate Master press fires', async () => {
    const codes = ['ArrowLeft', 'ArrowRight', 'MidiPlay', 'MidiStop', 'KeyR']
    const maps = codes.map((code, i) => button(25 + i, { kind: 'key', code }))
    const { midi, calls, stored, block } = setup([])
    const { a, inputs, send } = access(master, mirror, 'Other')
    await midi.start(async () => a)
    midi.setLearn(true)
    for (const { ctl, target } of maps) {
      midi.arm(target)
      send(0, 0xb0, ctl.num, 127)
      send(0, 0xb0, ctl.num, 127)
    }
    expect(stored()).toEqual(maps)
    midi.load()
    expect(midi.get().maps).toEqual(maps)
    for (const { ctl: { num } } of maps) {
      block(true)
      send(0, 0xb0, num, 127)
      block(false)
      for (const v of [0, 64, 126]) send(0, 0xb0, num, v)
      send(2, 0xb0, num, 127)
      midi.message([0xb0, num, 127])
    }
    expect(calls).toEqual([])
    for (const { ctl: { num } } of maps) for (const port of [1, 0]) {
      send(port, 0xb0, num, 127)
      send(port, 0xb0, num, 0)
    }
    inputs.get('0')!.state = 'disconnected'
    send(0, 0xb0, 29, 127)
    expect(calls).toEqual(codes)
  })

  test.each(['KeyD', 'KeyC', 'KeyH', 'KeyN'])('L2 · explicit %s aliases survive A–D, re-Learn and theft by note or action', code => {
    const alias = (num: number): Mapping => ({ ctl: { ...PAD36, num }, target: { kind: 'key', code } })
    const maps = [alias(40), alias(56), key, cc, note(38, 1)]
    const { midi, calls, hit, block, saves } = setup(maps)
    for (let index = 0; index < 4; index++) {
      midi.press({ kind: 'bank', index })
      hit(40)
      hit(56)
    }
    block(true)
    hit(40)
    block(false)
    hit(38)
    midi.message([176, 21, 0])
    expect(calls).toEqual([...Array(8).fill(code), 50, 'zoom'])
    midi.setLearn(true)
    const learn = (m: Mapping) => { midi.arm(m.target); hit(m.ctl.num) }
    for (const m of maps.slice(0, 2)) {
      learn(m)
      expect(midi.get()).toMatchObject({ armed: null, maps, conflict: [] })
    }
    for (const m of [alias(42), { ...key, ctl: maps[0].ctl }, note(56, 2)]) {
      learn(m)
      expect(midi.get().conflict[0]).toEqual(m)
    }
    expect(saves()).toBe(0)
    midi.remove(0)
    learn(alias(42)) // a single legacy note moves as before
    expect(midi.get().maps).toEqual([...maps.slice(2), alias(42)])
    expect(saves()).toBe(2)
  })

  test.each([[master, mirror], [mirror, master]])('P1 · paired inputs with %s first deliver each gesture once, even rapid hits', async (first, second) => {
    const pad = { ...note(36, 0), ctl: { ...PAD36, ch: 10 } }
    const { midi, calls, saves } = setup([pad, key, button(38, P)])
    const { a, send, inputs } = access(first, second)
    await midi.start(async () => a)
    const both = (...bytes: number[]) => { send(0, ...bytes); send(1, ...bytes) }
    both(0x99, 36, 108)
    both(0x99, 36, 108)
    both(0x90, 36, 1)
    both(0xb0, 38, 60)
    expect(calls).toEqual([1, 1, 'KeyT', 'zoom'])
    midi.setLearn(true)
    midi.arm(note(37, 1).target)
    both(0x90, 37, 100)
    expect(saves()).toBe(1)
    expect(calls).toHaveLength(4)
    midi.stop()
    for (const port of inputs.values()) expect(port.onmidimessage).toBeNull()
  })

  test('P1 · Private falls back immediately, a stale Master stays silent, MCP and other notes remain independent', async () => {
    const { midi, calls } = setup([note(36, 0)])
    const { a, inputs, send, plug } = access(master, mirror, 'SMC-PAD -MCP', 'Other')
    await midi.start(async () => a)
    const port = inputs.get('0')!, stale = port.onmidimessage!
    const hit = (i: number) => send(i, 0x90, 36, 1)
    hit(1)
    expect(calls).toEqual([])
    port.state = 'disconnected'
    hit(1)
    midi.setLearn(true)
    plug()
    expect(midi.get().learn).toBe(false)
    hit(1)
    port.state = 'connected'
    plug()
    stale({ data: new Uint8Array([0x90, 36, 1]) } as MIDIMessageEvent)
    hit(1)
    expect(calls).toEqual([1, 1])
    for (const i of [0, 2, 3]) hit(i)
    expect(calls).toHaveLength(5)
  })

  test.each([master, mirror])('P2 · %s alone learns and reloads only explicit ch1 CC25–29 bank and key presses', async name => {
    const { midi, calls, stored, block, ready } = setup([note(36, 0)])
    const { a, send } = access(name, 'SMC-PAD -MCP', master + ' 2', 'Other')
    await midi.start(async () => a)
    const ignored = () => {
      for (const i of [1, 2, 3]) send(i, 0xb0, 29, 127)
      for (const num of [24, 30, 38, 39, 40, 41, 42, 43, 44, 45]) send(0, 0xb0, num, 127)
      send(0, 0xb1, 29, 127)
      send(0, 0xb0, 29, 126)
      send(0, 0xb0, 29, 0)
      midi.message([0xb0, 29, 127])
    }
    send(0, 0xb0, 29, 127) // unassigned
    midi.setLearn(true)
    midi.arm(note(37, 1).target)
    send(0, 0xb0, 29, 127)
    expect(midi.get().armed).toEqual(note(37, 1).target)
    const maps = [button(29, key.target), ...[25, 26, 27, 28].map((num, index) => button(num, { kind: 'bank', index }))]
    for (const { ctl, target } of maps) {
      midi.arm(target)
      ignored()
      expect(midi.get().armed).toEqual(target)
      send(0, 0xb0, ctl.num, 127)
      send(0, 0xb0, 29, 127) // still learning
    }
    expect(stored()).toEqual([note(36, 0), ...maps])
    midi.load()
    expect(midi.get().maps).toEqual(stored())
    ignored()
    block(true)
    send(0, 0xb0, 26, 127)
    block(false)
    ready(false)
    send(0, 0xb0, 29, 127)
    ready(true)
    expect(midi.get().bank).toBe(0)
    expect(calls).toEqual([])
    send(0, 0xb0, 26, 127)
    send(0, 0xb0, 25, 0)
    send(0, 0x90, 36, 108)
    for (const value of [127, 0, 127, 0]) send(0, 0xb0, 29, value)
    expect(calls).toEqual([17, 'KeyT', 'KeyT'])
  })

  test('P2 · a CC on a parameter still learns zero and scales the complete range', async () => {
    const { midi, calls } = rig()
    const { a, send } = access(master, mirror)
    await midi.start(async () => a)
    midi.setLearn(true)
    midi.arm(P)
    send(0, 0xb0, 25, 0)
    midi.setLearn(false)
    for (const value of [0, 64, 127]) for (const i of [0, 1]) send(i, 0xb0, 25, value)
    expect(calls.param).toEqual([['zoom', 0.5], ['zoom', scale(64, 0.5, 2)], ['zoom', 2]])
  })

  test('P3 · CC actions preserve legacy mappings and conflict by tuple or target in either order', async () => {
    const param = button(25, P), toggle = button(25, key.target)
    const bank = note(26, 1, 'bank'), clash = button(26, bank.target)
    const pairs = [param, key, toggle, { ...toggle }, bank, clash, { ...clash }, note(27, 0), button(27, { kind: 'bank', index: 2 })]
    for (const original of [pairs, [...pairs].reverse()]) {
      const { midi, calls, saves } = setup(original)
      const { a, send } = access(master)
      await midi.start(async () => a)
      expect(midi.get().maps).toHaveLength(7)
      expect(midi.get().disabled).toEqual(new Set([toggle, bank, clash]))
      send(0, 0xb0, 25, 127)
      send(0, 0x90, 36, 100)
      send(0, 0xb0, 26, 127)
      send(0, 0x90, 26, 100)
      expect(midi.get().bank).toBe(0)
      send(0, 0xb0, 27, 127)
      send(0, 0x90, 27, 100)
      expect(calls).toEqual(['zoom', 'KeyT', 33])
      expect(saves()).toBe(0)
    }
    expect(mappingsOf([button(24, key.target), button(30, bank.target), button(38, key.target),
      { ...toggle, ctl: { ...toggle.ctl, ch: 2 } }, button(25, note(36, 0).target), button(25, { kind: 'key', code: 'KeyF' })])).toEqual([])
  })

  test('P3 · Learn requires explicit unbind in both directions, quota failure keeps the old binding', async () => {
    const toggle = button(29, key.target)
    const { midi, calls, fail, saves } = setup([key])
    const { a, send } = access(master, mirror)
    await midi.start(async () => a)
    const learn = (m: Mapping) => {
      midi.setLearn(true)
      midi.arm(m.target)
      for (const i of [1, 0]) send(i, 0xb0, 29, 127)
    }
    learn(toggle)
    expect(midi.get().conflict).toEqual([toggle, key])
    midi.remove(0)
    learn(toggle)
    learn(toggle)
    expect(saves()).toBe(2)
    learn(button(29, P))
    expect(midi.get().conflict).toEqual([button(29, P), toggle])
    fail(true)
    midi.remove(0)
    expect(midi.get().error).toBe('quota')
    for (const value of [127, 0]) for (const i of [1, 0]) send(i, 0xb0, 29, value)
    expect(calls).toEqual(['KeyT'])
    fail(false)
    midi.remove(0)
    learn(button(29, P))
    expect(midi.get().maps).toEqual([button(29, P)])
  })

  test('all distinct pairs participate before exclusion, regardless of load order', () => {
    const a = note(36, 0), b = note(37, 0), c = note(37, 1, 'bank'), d = note(38, 2)
    for (const original of [[a, b, c, d, key, cc, { ...d }], [cc, key, c, b, a, d]]) {
      const { midi, calls, stored, hit } = setup(original)
      midi.load()
      expect(stored()).toBe(original)
      expect(midi.get().disabled).toEqual(new Set([a, b, c]))
      expect(midi.get().maps).toHaveLength(6)
      hit(36)
      hit(37)
      hit(38)
      midi.message([176, 21, 127])
      expect(calls).toEqual(['KeyT', 3, 'zoom'])
      expect(midi.get().bank).toBe(0)
    }
    expect(mappingsOf([note(36, -1), note(36, 16), note(36, 4, 'bank'), note(36, 1.5), { ...note(36, 0), ctl: CC21 }])).toEqual([])
  })

  test('positive Note On, reuse across banks, no replay or launch on bank selection', () => {
    const { midi, calls, hit, block } = setup([note(36, 0), note(51, 15), note(55, 1, 'bank'), note(57, 3, 'bank')])
    for (const bytes of [[144, 36], [144, 36, 1, 2], [400, 36, 9], [144, 36.2, 99], [144, 36, -1], [144, 36, 128], [144, 36, 0], [128, 36, 1], [176, 36, 1]]) midi.message(bytes)
    block(true)
    hit(55)
    hit(36)
    block(false)
    expect(calls).toEqual([])
    hit(36)
    hit(51)
    hit(55)
    hit(36)
    hit(57)
    hit(51)
    expect(calls).toEqual([1, 16, 17, 64])
    midi.press({ kind: 'pad', index: 16 })
    midi.press({ kind: 'bank', index: -1 })
    expect(midi.get().bank).toBe(3)
    expect(calls).toHaveLength(4)
  })

  test('explicit unbind in either direction, no dispatch throughout Learn, failed write retains dispatch', () => {
    const a = note(37, 1)
    const original = [key, a, cc]
    const { midi, hit, stored, calls, ready, fail } = setup(original)
    ready(false)
    midi.setLearn(true)
    hit(37)
    expect(midi.get().learn).toBe(false)
    ready(true)
    midi.setLearn(true)
    for (const m of [note(36, 0), note(38, 1), { ctl: a.ctl, target: key.target }]) {
      midi.arm(m.target)
      midi.message([176, 21, 127])
      hit(m.ctl.num)
      hit(36)
      expect(midi.get().conflict[0]).toEqual(m)
      expect(midi.get().conflict.length).toBeGreaterThan(1)
      expect(midi.get().armed).toBeNull()
    }
    midi.arm(a.target)
    hit(37)
    expect(midi.get().conflict).toEqual([])
    expect(stored()).toBe(original)
    expect(calls).toEqual([])
    fail(true)
    midi.remove(1)
    hit(37)
    expect(calls).toEqual([2])
    expect(stored()).toBe(original)
    fail(false)
    midi.remove(1)
    midi.setLearn(true)
    midi.arm(note(37, 2).target)
    hit(37)
    midi.setLearn(false)
    hit(37)
    expect(calls).toEqual([2, 3])
  })

  test('a vanished or replaced port cannot deliver, disconnect cancels Learn, reconnect never launches', async () => {
    const { midi, calls } = setup([note(36, 0)])
    const { a, inputs, send, plug } = access('A', 'B')
    await midi.start(async () => a)
    const port = inputs.get('0')!
    const stale = port.onmidimessage!
    const msg = { data: new Uint8Array([144, 36, 1]) } as MIDIMessageEvent
    port.state = 'disconnected'
    stale(msg)
    port.state = 'connected'
    inputs.delete('0')
    stale(msg)
    midi.setLearn(true)
    midi.arm(note(36, 2).target)
    plug()
    expect(port.onmidimessage).toBeNull()
    expect(midi.get().learn).toBe(false)
    inputs.set('0', port)
    plug()
    stale(msg)
    expect(calls).toEqual([])
    send(0, 144, 36, 1)
    send(1, 144, 36, 1)
    expect(calls).toEqual([1, 1])
  })

  const show = { rehearsal: false, editor: false, shader: false, panel: false, browse: false, analysisView: false }
  test('Set and Pads accept live controls, Builder and blocked screens never do', () => {
    for (const action of ['live', 'program', 'pad'] as const) {
      expect(padMode(show, 'builder', false, action)).toBe(false)
      for (const surface of ['show', 'set', 'pads'] as const) {
        expect(padMode(show, surface, false, action)).toBe(surface !== 'set' || action !== 'pad')
        expect(padMode(show, surface, true, action)).toBe(false)
        for (const key of Object.keys(show)) {
          expect(padMode({ ...show, [key]: true }, surface, false, action))
            .toBe(key === 'rehearsal' && surface === 'set' && action === 'live')
        }
      }
    }
  })

  test('rehearsal permits visual gestures and protects the single cue and transport', () => {
    for (const code of ['KeyD', 'KeyF', 'KeyC', 'KeyH', 'MidiCamNext', 'MidiMaskTurn', 'MidiGlitch', 'Digit1'])
      expect(padAction(code)).toBe('live')
    for (const code of ['Space', 'KeyR', 'KeyP', 'MidiPlay', 'ArrowRight', 'ArrowUp', 'MidiVs3PresetTurn'])
      expect(padAction(code)).toBe('program')
  })

  test('Set routes Note 36 once even in rehearsal, without enabling learned row or bank triggers', () => {
    const calls: (string | number)[] = []
    const state = { ...show }
    const midi = createMidi({
      load: () => [{ ctl: PAD36, target: { kind: 'key', code: 'KeyD' } },
        { ctl: { ...PAD36, num: 37 }, target: { kind: 'key', code: 'ArrowRight' } },
        note(38, 1), note(39, 2, 'bank')],
      save: vi.fn(),
    }, {
      scene: () => 's1', layers: () => [], param: vi.fn(), key: code => calls.push(code),
      take: pos => { calls.push(pos); return null }, padMode: action => padMode(state, 'set', false, action),
    })
    for (const rehearsal of [false, true]) {
      state.rehearsal = rehearsal
      for (const n of [36, 37, 38, 39]) {
        midi.message([144, n, 127])
        midi.message([144, n, 0])
      }
      expect(calls.splice(0)).toEqual(rehearsal ? ['KeyD'] : ['KeyD', 'ArrowRight'])
      expect(midi.get().bank).toBe(0)
    }
  })
})
