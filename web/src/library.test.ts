import { legacyEyes } from './legacyEyes.fixture'
import { afterEach, expect, test, vi } from 'vitest'
import mixFile from '../../docs/VJ-MIX-32.json'
import { ZERO_SYNC } from './audio/sync'
import { createDirector } from './director'
import { SOURCE_IDS, type Binding } from './bind'
import { defaults, parseScene, type LayerDoc, type NodeDoc, type SceneDoc } from './doc'
import { docs, MUSIC_TIME, newShader, toyCode } from './edit'
import { catalog } from './fx/catalog'
import { DRAW_REF, readsPoints, splitToy } from './fx/toy'
import { finish } from './gl/finish'
import { appKnown, byName, chainOffForLegacy, createLibrary, GROUPS, needsPoints, OPENER, sameRender, type Db, type Disk } from './library'
import { MILK_SCENES } from './milkdrop/presets'
import { BUILTIN } from './scenes/builtin'
import { posterLines } from './scenes/negativeLettering'
import { firstLightBind } from './scenes/flight'
import { builderDraft, openScore, SLIT_LOOP_SCENE, type Composition } from './composition'
import { compositionCue, type Cue, duplicateCue, importSets, setFile } from './setlist'
import { chainState, frame, type LookValues } from './vs3/chain'
import type { Signal } from './vs3/host'
import look from './vs3/look.json'

// The natives, gl/finish and vs3/chain's GL half take the page's canvas + WebGL at import (gl/scene.test.ts's mocks)
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} })) // reads window at import; milk/* stay in the catalog
vi.mock('./audio/input', () => ({ analyser: {}, ctx: {} })) // reads location at import
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) })) // milkdrop's shared texture, at import
vi.mock('./app', () => ({ settings: { get: () => ({ custom: [] }) } })) // appKnown's custom bands (T-HW12)

/** checkScene's facts as library.ts appKnown gives them: the catalog with finish, the sources with one custom band. */
const KNOWN = { refs: new Map([...catalog, [finish.id, finish]]), sources: [...SOURCE_IDS, 'u:1'], size: [1920, 1080] as const }
const B: Binding = { source: 'bass', amount: 1, attack: 0, release: 0.15, min: 0, max: 1 }
const scene = (id: string, over: Partial<SceneDoc> = {}): SceneDoc => ({
  v: 1, id, name: id, star: false, layers: [{ gen: { ref: 'native/tunnel' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }], ...over,
})
/** The playlist's order of `ids` in the list's order (user 2026-11-21): the opener first. */
const opened = (ids: string[]) => (ids.includes(OPENER) ? [OPENER, ...ids.filter((id) => id !== OPENER)] : ids)
const STARRED = opened(BUILTIN.filter((d) => d.star).sort(byName).map((d) => d.id)) // the playlist's order
const file = (x: unknown) => new File([typeof x === 'string' ? x : JSON.stringify(x)], 'f.json')
type Lib = ReturnType<typeof createLibrary>
/** `ids` in the playlist's order: the list's (by name), the opener first. */
const inOrder = (lib: Lib, ids: string[]) => opened(ids.map((id) => lib.get(id)!).sort(byName).map((d) => d.id))

/** What the browser keeps across a reload (IndexedDB rows, localStorage) and the downloads; `open()` is a page load.
 *  `marks`: the dev server's web/scene-marks.json (`text` undefined: none yet). `baked`: a build's defaults. */
function browser(marks?: { text?: string; unreadable?: boolean }, baked?: unknown) {
  const rows = new Map<string, unknown>()
  const kv = new Map<string, string>()
  const files: { name: string; text: string }[] = []
  const db: Db = {
    all: async () => [...rows.values()].map((r) => structuredClone(r)),
    put: async (d) => rows.set(d.id, structuredClone(d)),
    commit: async (batch) => { for (const d of batch) rows.set(d.id, structuredClone(d)) },
    del: async (id) => rows.delete(id),
  }
  const disk: Disk | undefined = marks && {
    read: async () => {
      if (marks.unreadable) throw new Error('unreadable')
      return marks.text === undefined ? null : JSON.parse(marks.text)
    },
    write: (text) => void (marks.text = text),
  }
  const open = () =>
    createLibrary(db, { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v) }, (name, text) => void files.push({ name, text }), disk, baked, async () => KNOWN)
  return { rows, kv, files, open, db, disk }
}
async function loaded(b = browser()) {
  const lib = b.open()
  await lib.load()
  return lib
}
/** The library's next change notification. */
const changed = (lib: Lib) =>
  new Promise<void>((ok) => {
    const off = lib.onChange(() => {
      off()
      ok()
    })
  })

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  docs.clear()
})

test('a stored scene survives a reload; user scenes list oldest first, an overwrite keeps its place', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(scene('u-late', { created: 200 }))
  await lib.put(scene('u-early', { created: 100 }))
  vi.setSystemTime(300)
  await lib.put(scene('u-now')) // no created: now
  await lib.put(scene('u-early', { name: 'Renamed' })) // over the stored one: its created stays
  expect(lib.all().map((d) => [d.id, d.name, d.created])).toEqual([['u-early', 'Renamed', 100], ['u-late', 'u-late', 200], ['u-now', 'u-now', 300]])
  const again = b.open()
  expect(again.all()).toEqual([])
  await again.load()
  expect(again.all()).toStrictEqual(lib.all())
  expect(again.get('builtin:tunnel')).toStrictEqual(BUILTIN[0])
  expect(again.get('nope')).toBeUndefined()
})

test('a shader editor scene (one Shadertoy layer on the music clock) saves and loads back as a shader scene', async () => {
  const b = browser()
  const lib = await loaded(b)
  const code = 'void mainImage(out vec4 c, in vec2 p) {\n  c = vec4(p / iResolution.xy, 0.5 + 0.5 * sin(iTime), 1.0);\n}'
  const d = newShader(code)
  expect(docs.get(d.id)).toBe(d) // the draft plays before it is saved, as New's
  await lib.put({ ...d, id: 'u-shader', name: 'Mine', created: 1 }) // Save as…
  const back = (await loaded(b)).get('u-shader')!
  expect(back).toStrictEqual({ ...d, id: 'u-shader', name: 'Mine', created: 1 })
  expect(toyCode(back)).toBe(code) // the shader editor reopens it on its code
  expect(back.layers[0].bind).toEqual({ speed: MUSIC_TIME })
  expect(toyCode(scene('u-1'))).toBeUndefined() // a native's scene opens a new draft instead
})

test('put refuses what would not load back: an invalid scene, a built-in id', async () => {
  const b = browser()
  const lib = await loaded(b)
  await expect(lib.put(scene('u-1', { name: '' }))).rejects.toThrow(/^name: /)
  await expect(lib.put({ ...BUILTIN[0] })).rejects.toThrow(/^id: builtin:tunnel is a built-in/)
  expect(b.rows.size).toBe(0)
  expect(lib.all()).toEqual([])
  expect(lib.get('builtin:tunnel')).toStrictEqual(BUILTIN[0])
})

test('load skips a corrupt row and a row under a built-in id, with a console error each', async () => {
  const b = browser()
  b.rows.set('u-1', scene('u-1'))
  b.rows.set('bad', { v: 1, id: 'bad' })
  b.rows.set('builtin:tunnel', { ...BUILTIN[0], name: 'Shadow' })
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const lib = await loaded(b)
  expect(lib.all().map((d) => d.id)).toEqual(['u-1'])
  expect(lib.get('builtin:tunnel')!.name).toBe('Tunnel')
  expect(error).toHaveBeenCalledTimes(2)
})

test('export → import round-trips every user scene into an empty browser, and survives its reload', async () => {
  const src = browser()
  const from = await loaded(src)
  const rich = scene('u-1', {
    name: 'My tunnel', star: true, created: 5,
    layers: [{
      gen: { ref: 'toy/x', code: 'void mainImage(out vec4 o, vec2 p) { o = vec4(1); }', credit: 'me', values: { k: [1, 2], on: true } },
      fx: [{ ref: 'isf/Kaleidoscope', values: { angle: 0.1 }, bind: { angle: { ...B, source: 'lfo', shape: 'saw', rate: 2 } } }],
      blend: 'add', opacity: 0.5, speed: 2, res: 0.5, bind: { opacity: B },
    }],
  })
  await from.put(rich)
  await from.put(scene('u-2', { created: 9 }))
  from.exportLibrary()
  expect(src.files).toHaveLength(1)
  const { name, text } = src.files[0]
  expect(JSON.parse(text)).toStrictEqual({ v: 1, scenes: from.all() })

  const dst = browser()
  const to = await loaded(dst)
  expect(await to.importFile(new File([text], name))).toBeNull()
  expect(to.all()).toStrictEqual(from.all())
  expect(to.get('u-1')).toStrictEqual(rich)
  const reloaded = await loaded(dst)
  expect(reloaded.all()).toStrictEqual(from.all())
  expect(reloaded.playlist()).toEqual(inOrder(reloaded, [...STARRED, 'u-1']))
})

test('export names the file by the local date, either side of midnight', async () => {
  const b = browser()
  const lib = await loaded(b)
  for (const h of [0, 23]) {
    vi.setSystemTime(new Date(2026, 9, 28, h, 30))
    lib.exportLibrary()
  }
  expect(b.files.map((f) => f.name)).toEqual(['veejay-library-2026-10-28.json', 'veejay-library-2026-10-28.json'])
  expect(JSON.parse(b.files[0].text)).toStrictEqual({ v: 1, scenes: [] })
})

test('import refuses bad JSON, another version or one bad scene, and then changes nothing', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(scene('u-1', { name: 'Kept' }))
  expect(await lib.importFile(file('{ nope'))).toMatch(/JSON/)
  expect(await lib.importFile(file({ v: 2, scenes: [] }))).toBe('v: unsupported library version 2')
  expect(await lib.importFile(file({ ...scene('u-1'), v: 2 }))).toBe('v: unsupported scene version 2')
  expect(await lib.importFile(file({ v: 1, scenes: [scene('u-1', { name: 'Lost' }), { ...scene('u-2'), layers: [] }] }))).toMatch(/^scenes\[1\] "u-2": layers: /)
  expect(await lib.importFile(file('[]'))).toMatch(/^library: not an object/)
  expect(lib.all().map((d) => d.name)).toEqual(['Kept'])
  expect([...b.rows.keys()]).toEqual(['u-1'])
})

test('import id collisions: a user id overwrites, the last of a repeated id wins, a built-in id comes in as new', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(scene('u-1', { name: 'Old', created: 7 }))
  const scenes = [scene('u-1', { name: 'New' }), scene('u-2', { name: 'First' }), scene('u-2', { name: 'Second' }), { ...BUILTIN[0], name: 'My tunnel' }]
  expect(await lib.importFile(file({ v: 1, scenes }))).toBeNull()
  expect(lib.get('u-1')).toMatchObject({ name: 'New', created: 7 })
  expect(lib.get('u-2')!.name).toBe('Second')
  const mine = lib.all().find((d) => d.name === 'My tunnel')!
  expect(mine.id).toMatch(/^[0-9a-f-]{36}$/)
  expect(mine.layers).toStrictEqual(BUILTIN[0].layers)
  expect(lib.get('builtin:tunnel')).toStrictEqual(BUILTIN[0])
  expect(lib.all().map((d) => d.id)).toEqual(['u-1', 'u-2', mine.id])
  expect([...b.rows.keys()]).toEqual(['u-1', 'u-2', mine.id])
  const ids = lib.playlist()
  expect(ids).toEqual(inOrder(lib, [...STARRED, mine.id])) // the copy is starred, as its built-in was; no id twice
  expect(await lib.importFile(file(scene('u-3')))).toBeNull() // a single scene
  expect(lib.get('u-3')).toBeDefined()
})

test('T-EXP1 Export scene then Import: the same document; a built-in comes in under a new id', async () => {
  const src = browser()
  const from = await loaded(src)
  const mine = scene('u-1', { name: 'My: tunnel/2', created: 5, genre: 'dnb', post: { ref: 'native/finish', values: { exposure: 1.5 } } })
  mine.layers[0].gen.bind = { speed: { ...B, source: 'u:1' } } // a custom band of this browser
  await from.put(mine)
  const hdr = BUILTIN.find((d) => d.id === 'builtin:cosmic-portal-hdr')!
  from.exportScene(from.get('u-1')!)
  from.exportScene(from.get(hdr.id)!)
  expect(src.files.map((f) => f.name)).toEqual(['My tunnel2.json', 'Cosmic Portal HDR.json'])
  expect(JSON.parse(src.files[0].text)).toStrictEqual(mine)

  const dst = browser()
  const to = await loaded(dst)
  for (const { name, text } of src.files) expect(await to.importFile(new File([text], name))).toBeNull()
  expect(to.get('u-1')).toStrictEqual(mine)
  const got = to.all().find((d) => d.name === hdr.name)!
  expect(got.id).toMatch(/^[0-9a-f-]{36}$/) // the id rule: a built-in's comes in as a new scene
  expect(got).toStrictEqual({ ...hdr, id: got.id, created: got.created })
  expect((await loaded(dst)).get(got.id)).toStrictEqual(got)
})

test('T-EXP2 a broken file: Import shows <field path>: <problem> and stores nothing; a warning does not block', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(scene('u-1', { name: 'Kept' }))
  const gen = (g: NodeDoc, id = 'u-2') => scene(id, { layers: [{ gen: g, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }] })
  const unknown = gen({ ref: 'native/nope' })
  expect(await lib.importFile(file(unknown))).toBe('layers[0].gen.ref: unknown ref native/nope')
  expect(await lib.importFile(file(gen({ ref: 'native/tunnel', bind: { speed: { ...B, source: 'u:9' } } })))).toBe('layers[0].gen.bind.speed.source: unknown source u:9')
  expect(await lib.importFile(file(gen({ ref: 'toy/t', code: '#include <nope>\nvoid mainImage(out vec4 o, vec2 p) { o = vec4(1); }' })))).toBe('layers[0].gen.code: image:1 unknown include <nope>')
  expect(await lib.importFile(file({ v: 1, scenes: [scene('u-3'), unknown] }))).toBe('scenes[1] "u-2": layers[0].gen.ref: unknown ref native/nope') // one bad scene refuses the file, named (backlog L76)
  expect(lib.all().map((d) => d.name)).toEqual(['Kept'])
  expect([...b.rows.keys()]).toEqual(['u-1'])

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await lib.importFile(file(gen({ ref: 'native/tunnel', values: { sped: 1 } }, 'u-4')))).toBeNull()
  expect(warn).toHaveBeenCalledWith('import: layers[0].gen.values.sped: native/tunnel has no input sped')
  expect(lib.get('u-4')).toBeDefined()
})

test("T-HW12 appKnown: Import judges at the reference draw size, never the stage's (the gl/engine mock has no shotSize)", async () => {
  expect((await appKnown()).size).toEqual(DRAW_REF)
  expect(DRAW_REF).toEqual([1920, 1080])
})

test('T-AISTRIP Save, Save as and Import store the document without ai', async () => {
  const b = browser()
  const lib = await loaded(b)
  const ai = scene('u-1', { ai: true })
  expect(parseScene(ai).ai).toBe(true) // the relay's mark survives a parse: the paths below drop it
  await lib.put(ai) // Save: gl/live.ts panel.save()
  await lib.put({ ...ai, id: 'u-2', name: 'Copy', star: false, created: 3 }) // Save as: panel.saveAs()
  expect(await lib.importFile(file({ ...ai, id: 'u-3' }))).toBeNull() // Import
  for (const id of ['u-1', 'u-2', 'u-3']) {
    expect(lib.get(id)).not.toHaveProperty('ai')
    expect(b.rows.get(id)).not.toHaveProperty('ai')
  }
})

test('stars: the starred scenes, built-in and user alike, in the list order; built-in stars survive a reload', async () => {
  const b = browser()
  const lib = await loaded(b)
  expect(lib.playlist()).toEqual(STARRED)
  lib.setStar('builtin:tunnel', false)
  const rest = STARRED.filter((id) => id !== 'builtin:tunnel')
  expect(lib.playlist()).toEqual(rest)
  expect(lib.get('builtin:tunnel')!.star).toBe(false)
  expect(BUILTIN[0].star).toBe(true) // the built-in itself is untouched
  await lib.put(scene('u-late', { star: true, created: 20 }))
  await lib.put(scene('u-early', { star: true, created: 10 }))
  await lib.put(scene('u-off', { created: 5 }))
  expect(lib.playlist()).toEqual(inOrder(lib, [...rest, 'u-early', 'u-late']))

  const again = b.open()
  expect(again.playlist()).toEqual([]) // no rotation before the stored exclusions and documents load
  await again.load()
  expect(again.playlist()).toEqual(inOrder(again, [...rest, 'u-early', 'u-late']))
  const off = changed(again)
  again.setStar('u-late', false)
  await off
  expect(again.playlist()).toEqual(inOrder(again, [...rest, 'u-early']))
  expect(b.rows.get('u-late')).toMatchObject({ star: false, created: 20 })
  again.setStar('builtin:tunnel', true)
  expect(again.playlist()).toEqual(inOrder(again, [...STARRED, 'u-early']))
  expect((await loaded(b)).playlist()).toEqual(inOrder(again, [...STARRED, 'u-early']))
  again.setStar('nope', true) // unknown: nothing
  expect(again.playlist()).toEqual(inOrder(again, [...STARRED, 'u-early']))
})

const ROTATION = 'vjw.rotation.v1'

test('ROT T1/T2/T9/T10 hidden Builder example never seeds a fresh or reset picker but authored drafts survive', async () => {
  const lib = await loaded()
  const demo = builderDraft(lib.canTake)
  expect(demo.value.scene).toBe(SLIT_LOOP_SCENE)
  const saved = { ...demo.value, id: 'saved' }
  const draft = openScore(saved, saved)
  const cue = compositionCue(saved)
  const d = createDirector([OPENER], { canTake: lib.canTake })
  const stale = lib.publicScenes().find(doc => doc.id === SLIT_LOOP_SCENE)!
  const privateIds = BUILTIN.map(doc => doc.id)
  expect(lib.setRotation({ ...lib.rotation(), privateIds })).toBeNull()
  expect(lib.publicScenes()).toEqual([])
  expect(lib.publicListed('all', 'all')).toEqual([])
  expect(d.cut(stale.id)).toBe(false)
  expect(d.update(1, ZERO_SYNC)?.from).toBe(OPENER)
  expect(builderDraft(lib.canTake).value.scene).toBe('')
  expect(builderDraft(lib.canTake, demo).value.scene).toBe('')
  expect(builderDraft(lib.canTake, draft)).toBe(draft)
  expect(lib.renderable(cue.scene)).toBe(true)
  d.arm([cue])
  expect(d.update(2, ZERO_SYNC)?.to).toBe(cue.scene)
  expect(lib.setRotation({ ...lib.rotation(), privateIds: [] })).toBeNull()
  expect(builderDraft(lib.canTake).value).toEqual(demo.value)
})

test('ROT T3 pending mirror, loaded private opener and a generated draft share the public cut boundary', async () => {
  const b = browser({})
  let resolve!: (data: unknown) => void
  b.disk!.read = () => new Promise(done => { resolve = done })
  const lib = b.open()
  const draft = newShader('void mainImage(out vec4 c, in vec2 p) { c = vec4(1.); }')
  const first = 'builtin:tunnel'
  b.kv.set(ROTATION, JSON.stringify({ ...lib.rotation(), privateIds: [OPENER], source: 'favourite' }))
  const d = createDirector(null, { canTake: lib.canTake })
  lib.onChange(invalid => d.setPlaylist(lib.pool(false, false), lib.rotation(), invalid))
  const load = lib.load()
  expect(d.cut(draft.id)).toBe(false)
  expect(d.update(20, ZERO_SYNC)).toBeNull()
  resolve({ favourite: [OPENER, first], stars: {} })
  await load
  expect(d.update(21, ZERO_SYNC)?.from).toBe(first)
  expect(d.cut(OPENER)).toBe(false)
  expect(d.cut('missing')).toBe(false)
  expect(d.cut(draft.id)).toBe(true)
  await lib.put(draft)
  expect(d.update(22, ZERO_SYNC)?.from).toBe(draft.id)
  await lib.del(draft.id)
  expect(d.update(23, ZERO_SYNC)).toBeNull()
  expect(d.cut(draft.id)).toBe(false)
  d.next()
  expect(d.update(24, ZERO_SYNC)?.from).toBe(first)
  lib.quarantine.add(first)
  expect(d.update(25, ZERO_SYNC)).toBeNull()
  expect(d.peek()).toBeUndefined()
})

test('ROT T4/T8 saved star changes preserve both fade branches and the armed cue. Replacing render content invalidates its ID', async () => {
  const lib = await loaded()
  await lib.putMany([scene('A'), scene('B')])
  lib.setRotation({ ...lib.rotation(), source: 'group:mine' })
  const d = createDirector(lib.pool(false, false))
  const evicted: string[] = []
  lib.onChange(invalid => {
    evicted.push(...invalid)
    d.setPlaylist(lib.pool(false, false), lib.rotation(), invalid)
  })
  d.next()
  d.update(0, ZERO_SYNC)
  const first = changed(lib)
  lib.setStar('B', true)
  await first
  expect(d.update(1, ZERO_SYNC)).toEqual({ from: 'A', to: 'B', mix: .5 })
  d.arm([{ scene: 'B', bars: 'hold' }])
  d.update(3, ZERO_SYNC)
  const second = changed(lib)
  lib.setStar('B', false)
  await second
  expect(d.update(4, ZERO_SYNC)?.from).toBe('B')
  expect(d.cue()?.suspended).toBe(false)
  expect(evicted).toEqual([])
  await lib.put(scene('B', { layers: [{ ...scene('B').layers[0], opacity: .5 }] }))
  expect(evicted).toEqual(['B'])
  expect(d.update(5, ZERO_SYNC)).toBeNull()
  expect(d.cue()?.suspended).toBe(true)
})

test('ROT T1/T11 privacy follows exact IDs through every source, reload and replacement without touching the mirror', async () => {
  const ids = ['u', 'builtin:tunnel']
  const set = { name: 'Show', cues: ids.map(scene => ({ scene, bars: 4 })) }
  const disk = { text: JSON.stringify({ favourite: ids, stars: {}, sets: [set], midi: ['pad'] }) }
  const b = browser(disk)
  b.rows.set('u', scene('u', { star: true }))
  b.rows.set('twin', scene('twin', { star: true }))
  const lib = await loaded(b)
  const before = disk.text
  const lists = [{ id: 'custom', name: '  Show  ', ids: ['absent', ...ids, OPENER, 'u'] }]
  expect(lib.setRotation({ ...lib.rotation(), lists, privateIds: [...ids, 'absent', 'u'] })).toBeNull()
  expect(lib.rotation()).toMatchObject({
    source: 'all', privateIds: [...ids, 'absent'], lists: [{ id: 'custom', name: 'Show', ids: ['absent', ...ids, OPENER] }],
  })
  expect(lib.publicListed('all', 'mine').map(d => d.id)).toEqual(['twin'])
  expect(lib.publicListed('favourite', 'all')).toEqual([])
  expect(lib.privateScenes().map(d => d.id).sort()).toEqual([...ids].sort())
  for (const source of ['all', 'favourite', 'group:ours', 'list:custom'] as const) {
    expect(lib.setRotation({ ...lib.rotation(), source, order: 'shuffle' })).toBeNull()
    for (const id of ids) {
      expect(lib.pool(true, true)).not.toContain(id)
      expect(lib.canTake(id)).toBe(false)
      expect(lib.get(id)?.star).toBe(true)
    }
  }
  const again = await loaded(b)
  expect(again.rotation()).toEqual(lib.rotation())
  expect(again.sets()).toEqual([set])
  expect(again.midi()).toEqual(['pad'])
  expect(again.marks().favourite).toEqual(new Set(ids))
  await again.put(scene('u', { name: 'Replacement' }))
  await again.put(scene('absent'))
  expect(again.privateScenes().map(d => d.id).sort()).toEqual([...ids, 'absent'].sort())
  expect(again.pool(true, true)).toEqual([OPENER])
  expect(again.setRotation({ ...again.rotation(), privateIds: [] })).toBeNull()
  expect(again.privateScenes()).toEqual([])
  expect(again.pool(true, true)).toEqual(['absent', ...ids, OPENER])
  expect(disk.text).toBe(before)
})

test('ROT T1 legacy favourite migrates once, filters only browse, explicit group includes unstarred scenes', async () => {
  const b = browser()
  b.kv.set('vjw.view', '"favourite"')
  b.kv.set('vjw.group', '"milk"')
  b.rows.set('u', scene('u'))
  const lib = await loaded(b)
  expect(lib.rotation()).toMatchObject({ source: 'favourite', order: 'ordered' })
  expect(lib.pool(true, true)).toEqual([])
  lib.setView('all')
  lib.setGroup('mine')
  expect((await loaded(b)).pool(true, true)).toEqual([])
  lib.mark('favourite', 'u', true)
  lib.mark('favourite', OPENER, true)
  expect(lib.pool(true, true)).toEqual([OPENER, 'u'])
  lib.setRotation({ ...lib.rotation(), source: 'all' })
  expect(lib.pool(true, true)).toEqual(STARRED)
  lib.setRotation({ ...lib.rotation(), source: 'group:mine' })
  lib.setGroup('all')
  expect(lib.pool(true, true)).toEqual(['u'])
  await lib.del('u')
  expect(lib.pool(true, true)).toEqual([])
})

test('ROT T4 named order has no fallback through unavailable, marked, missing or deleted entries', async () => {
  const b = browser()
  const lib = await loaded(b)
  const camera = 'builtin:dj-inside', points = 'builtin:the-choir'
  const ids = ['u', camera, points, 'missing', 'builtin:tunnel', 'builtin:spectrum', OPENER]
  await lib.put(scene('u'))
  lib.mark('trash', 'builtin:tunnel', true)
  lib.mark('rework', 'builtin:spectrum', true)
  lib.quarantine.add(OPENER)
  lib.setRotation({ ...lib.rotation(), source: 'list:x', lists: [{ id: 'x', name: 'X', ids }] })
  expect(lib.pool(true, true)).toEqual(['u', camera, points])
  expect(lib.pool(true, false)).toEqual(['u', camera])
  expect(lib.pool(false, true)).toEqual(['u'])
  expect(lib.canTake(camera)).toBe(true)
  expect(lib.canTake(OPENER)).toBe(false)
  expect(lib.canTake('missing')).toBe(false)
  await lib.del('u')
  expect(lib.pool(false, false)).toEqual([])
  expect(lib.rotation().lists[0].ids).toEqual(ids)
  expect(lib.setRotation({ ...lib.rotation(), lists: [] })).toBeNull()
  const again = await loaded(b)
  expect(again.rotation().source).toBe('list:x')
  expect(again.pool(true, true)).toEqual([])
})

test('ROT T8 a saved star or title changes metadata only, changed render content invalidates the shot', async () => {
  const lib = await loaded()
  await lib.put(scene('u'))
  const first = lib.get('u')!
  const saved = changed(lib)
  lib.setStar('u', true)
  await saved
  expect(lib.get('u')).not.toBe(first)
  expect(sameRender(first, lib.get('u')!)).toBe(true)
  expect(lib.pool(true, true)).toContain('u')
  await lib.put(scene('u', { name: 'Changed title' }))
  expect(sameRender(first, lib.get('u')!)).toBe(true)
  await lib.put(scene('u', { layers: [{ ...first.layers[0], opacity: 0.4 }] }))
  expect(sameRender(first, lib.get('u')!)).toBe(false)
})

test('ROT T11 malformed and unreadable data blocks public reads until successful retry or explicit reset', async () => {
  const b = browser()
  const lib = b.open()
  expect(lib.canTake(OPENER)).toBe(false)
  expect(lib.publicListed()).toEqual([])
  expect(lib.pool(true, true)).toEqual([])
  expect(lib.resetRotation()).toBeTruthy()
  const settings = { ...lib.rotation(), privateIds: [OPENER] }
  b.kv.set(ROTATION, JSON.stringify(settings))
  const get = b.kv.get.bind(b.kv)
  const read = vi.spyOn(b.kv, 'get').mockImplementation(k => {
    if (k === ROTATION) throw Error('storage')
    return get(k)
  })
  await lib.load()
  expect(lib.ready()).toBe(true)
  expect(lib.rotationError()).toMatch(/storage/)
  expect(lib.publicListed()).toEqual([])
  read.mockRestore()
  expect(lib.retryRotation()).toBeNull()
  expect(lib.canTake(OPENER)).toBe(false)
  const previous = lib.rotation()
  for (const raw of ['{', 'null', '{}', JSON.stringify({ ...settings, privateIds: [1] }),
    JSON.stringify({ ...settings, source: 'group:constructor' }), JSON.stringify({ ...settings, order: 'random' })]) {
    b.kv.set(ROTATION, raw)
    expect(lib.retryRotation()).toBeTruthy()
    expect(lib.rotation()).toBe(previous)
    expect(lib.privateScenes()).toEqual([])
    expect(lib.setRotation(settings)).toBeTruthy()
    expect(lib.pool(true, true)).toEqual([])
    expect(b.kv.get(ROTATION)).toBe(raw)
  }
  expect(lib.resetRotation()).toBeNull()
  expect(lib.rotationError()).toBeNull()
  expect((await loaded(b)).pool(true, true)).toEqual(STARRED)
})

test('ROT T11 failed writes and invalid list edits never publish, all-private stays empty on cold start', async () => {
  const b = browser()
  const lib = await loaded(b)
  const list = { id: 'show', name: 'Main', ids: [OPENER] }
  const privateIds = BUILTIN.map(d => d.id)
  expect(lib.setRotation({ ...lib.rotation(), privateIds, lists: [list] })).toBeNull()
  const again = await loaded(b)
  const prior = again.rotation()
  const raw = b.kv.get(ROTATION)
  const notify = vi.fn()
  again.onChange(notify)
  expect(again.pool(true, true)).toEqual([])
  expect(again.publicListed()).toEqual([])
  for (const [id, name] of [['show', 'Other'], ['x', ' mAIN '], ['y', ' '], ['', 'Other']]) {
    expect(again.setRotation({ ...prior, lists: [list, { id, name, ids: [] }] })).toBeTruthy()
  }
  vi.spyOn(b.kv, 'set').mockImplementation(() => { throw Error('quota') })
  expect(again.setRotation({ ...prior, source: 'favourite', lists: [], privateIds: [] })).toMatch(/quota/)
  expect(again.resetRotation()).toMatch(/quota/)
  expect(again.rotation()).toBe(prior)
  expect(again.privateScenes()).toHaveLength(privateIds.length)
  expect(again.rotationError()).toBeNull()
  expect(b.kv.get(ROTATION)).toBe(raw)
  expect(notify).not.toHaveBeenCalled()
})

test('nothing starred: no fallback to built-ins, including after reload', async () => {
  const b = browser()
  const lib = await loaded(b)
  for (const d of BUILTIN) lib.setStar(d.id, false)
  expect(STARRED.length).toBeGreaterThan(0)
  expect(lib.playlist()).toEqual([])
  const again = await loaded(b)
  expect(BUILTIN.filter((d) => again.get(d.id)!.star)).toEqual([]) // every star kept, not only the last
  expect(again.playlist()).toEqual([])
  await lib.put(scene('u-1', { star: true }))
  expect(lib.playlist()).toEqual(['u-1'])
  const off = changed(lib)
  lib.setStar('u-1', false)
  await off
  expect(lib.playlist()).toEqual([])
})

test('T-PL1 rework and trash never rotate, even if no unmarked built-in remains', async () => {
  const lib = await loaded()
  const [a, b, ...rest] = STARRED
  expect(rest.length).toBeGreaterThan(0)
  lib.mark('rework', a, true) // a suspect of a GPU loss (stage S)
  lib.mark('trash', b, true)
  expect(lib.playlist()).toEqual(rest)
  for (const id of rest) lib.mark('rework', id, true)
  expect(lib.playlist()).toEqual([])
})

test('no live camera: a scene that needs one (a camera node or a masked layer) sits out of the playlist (user 2026-11-16)', async () => {
  const DJ = ['builtin:face-cuts', 'builtin:dj-over-tunnel', 'builtin:dj-inside', 'builtin:dj-ghost']
  expect(STARRED).toEqual(expect.arrayContaining(DJ))
  const rest = STARRED.filter((id) => !DJ.includes(id))
  const plain = scene('x').layers[0]
  const lib = await loaded()
  await lib.put(scene('u-outline', { star: true, created: 1, layers: [plain, { ...plain, gen: { ref: 'native/outline' } }] }))
  await lib.put(scene('u-mask', { star: true, created: 2, layers: [{ ...plain, mask: 'background' }] }))
  await lib.put(scene('u-plain', { star: true, created: 3 }))
  expect(lib.playlist(false)).toEqual(inOrder(lib, [...rest, 'u-plain']))
  expect(lib.playlist(true)).toEqual(inOrder(lib, [...STARRED, 'u-outline', 'u-mask', 'u-plain'])) // the camera plays: they join again
  expect(lib.playlist()).toEqual(lib.playlist(true))
  const only = await loaded() // only camera scenes starred, no camera
  for (const id of rest) only.setStar(id, false)
  expect(only.playlist(true)).toEqual(inOrder(only, DJ))
  expect(only.playlist(false)).toEqual([])
})

test('T-PT10 a points scene (a toy reading hands, a pinchL binding) sits out unless the camera is live and the switch is on; a manual pick still places it (C10, G9)', async () => {
  const plain = scene('x').layers[0]
  const lib = await loaded()
  await lib.put({ ...newShader('// @channel1 hands\nvoid mainImage(out vec4 c, in vec2 p) { c = texture(iChannel1, p); }'), id: 'u-hands', star: true, created: 1 })
  await lib.put(scene('u-pinch', { star: true, created: 2, layers: [{ ...plain, bind: { opacity: { ...B, source: 'pinchL' } } }] }))
  await lib.put(scene('u-plain', { star: true, created: 3 }))
  const POINTS = ['u-hands', 'u-pinch']
  expect(POINTS.map((id) => needsPoints(lib.get(id)!))).toEqual([true, true])
  expect(lib.playlist(true, false)).toEqual(inOrder(lib, [...STARRED, 'u-plain'])) // the switch off: only they sit out
  for (const p of [lib.playlist(true, false), lib.playlist(false, true), lib.playlist(false, false)]) {
    expect(p).toContain('u-plain')
    for (const id of POINTS) expect(p).not.toContain(id)
  }
  expect(lib.playlist(true, true)).toEqual(inOrder(lib, [...STARRED, ...POINTS, 'u-plain'])) // both on: they join
  expect(lib.playlist()).toEqual(lib.playlist(true, true))
  for (const id of POINTS) expect(lib.slot(id, false, false)).toBeTypeOf('number') // director.cut opens it in its place
})

test('T-PT-LIB only The Choir requires points in rotation, manual preview stays available', async () => {
  const id = 'builtin:the-choir'
  expect(BUILTIN.filter(needsPoints).map((d) => d.id)).toEqual([id])
  const lib = await loaded()
  lib.setGroup('camera')
  lib.setRotation({ ...lib.rotation(), source: 'group:camera' })
  expect(lib.playlist(true, false)).not.toContain(id)
  expect(lib.playlist(false, true)).not.toContain(id)
  expect(lib.playlist(true, true)).toContain(id)
  expect(lib.slot(id, false, false)).toBeTypeOf('number')
})

test('P-TOY1 scripts/points-toy.json (the runner\'s and the S7 check\'s scene): Import takes it; a points scene whose passes read the hands and the face', async () => {
  const fsId = 'node:fs' // the app tsconfig has no node types (presets.test.ts)
  const { readFileSync } = (await import(/* @vite-ignore */ fsId)) as { readFileSync(p: URL, enc: 'utf8'): string }
  const lib = await loaded()
  expect(await lib.importFile(file(readFileSync(new URL('../scripts/points-toy.json', import.meta.url), 'utf8')))).toBeNull() // parseLibrary + checkScene
  const toy = lib.get('points-toy')!
  expect(needsPoints(toy)).toBe(true)
  expect(readsPoints(splitToy(toy.layers[0].gen.code!, new Map()).passes)).toBe(3) // users.ts HANDS | FACE
})

test('corrupt built-in stars in localStorage: the built-ins keep their own', async () => {
  for (const bad of ['{ oops', 'null', '5', '{"builtin:tunnel":0}']) {
    const b = browser()
    b.kv.set('vjw.stars', bad)
    const lib = await loaded(b)
    expect(lib.playlist()).toEqual(STARRED)
    lib.setStar('builtin:tunnel', false)
    expect(JSON.parse(b.kv.get('vjw.stars')!)).toMatchObject({ 'builtin:tunnel': false })
    expect((await loaded(b)).playlist()).not.toContain('builtin:tunnel')
  }
})

test('I-LIB1: the GPU3D demos are built-ins, all unstarred, none in the playlist (with or without a camera)', async () => {
  const DEMOS = ['builtin:demo-fluid', 'builtin:demo-particles', 'builtin:demo-model'] // plan_gpu3d: S3.2, S1.5, S4.7 (exactly 3)
  expect(BUILTIN.filter((d) => d.id.startsWith('builtin:demo-')).map((d) => [d.id, d.star])).toEqual(DEMOS.map((id) => [id, false]))
  const lib = await loaded()
  for (const cam of [true, false]) expect(lib.playlist(cam).filter((id) => DEMOS.includes(id))).toEqual([])
})

test('marks survive a reload (the favourites under their old key), apart from the stars and the export; a corrupt value → none', async () => {
  const b = browser()
  const lib = await loaded(b)
  const none = { favourite: new Set(), trash: new Set(), rework: new Set() }
  expect(lib.marks()).toEqual(none)
  const off = changed(lib)
  lib.mark('favourite', 'builtin:spectrum', true)
  await off
  const before = lib.marks()
  lib.mark('favourite', 'builtin:tunnel', true)
  lib.mark('rework', 'builtin:tunnel', true)
  lib.mark('trash', 'builtin:glitch', true)
  lib.mark('favourite', 'builtin:spectrum', false)
  expect(before.favourite).toEqual(new Set(['builtin:spectrum'])) // a snapshot: a change makes a new set
  const now = { favourite: new Set(['builtin:tunnel']), trash: new Set(['builtin:glitch']), rework: new Set(['builtin:tunnel']) }
  expect(lib.marks()).toEqual(now)
  expect(b.open().marks()).toEqual(now)
  expect(JSON.parse(b.kv.get('vjw.favs')!)).toEqual(['builtin:tunnel'])
  expect(lib.get('builtin:glitch')!.star).toBe(true) // the stars apart
  await lib.put(scene('u-1'))
  lib.exportLibrary()
  expect(b.files[0].text).not.toContain('builtin:')
  for (const bad of ['{ oops', 'null', '5', '{"own/bloom":true}', '[1,null]']) {
    b.kv.set('vjw.favs', bad)
    expect(b.open().marks().favourite).toEqual(new Set())
  }
})

test('the browser and rotation share name order, but only an explicit source change selects Favourites', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(scene('u-1', { name: 'Aaa user', star: true }))
  await lib.put(scene('u-2', { name: 'Bbb user' })) // unstarred
  const list = lib.listed('all').map((d) => d.id)
  expect(list.length).toBe(BUILTIN.length + 2)
  expect(lib.listed('all')).toEqual([...lib.listed('all')].sort(byName))
  // All: the list less the unstarred (a built-in starred off stays listed), top to bottom, the opener first.
  const rotation = opened(list.filter((id) => lib.get(id)!.star))
  expect(lib.playlist()).toEqual(rotation)
  expect(rotation).not.toContain('builtin:demo-fluid')
  expect(list).toContain('builtin:demo-fluid')
  // ←/→ from a scene out of the rotation: on from its place in the list.
  const after = list.slice(list.indexOf('builtin:demo-fluid') + 1).find((id) => rotation.includes(id))
  expect(rotation[lib.slot('builtin:demo-fluid')!]).toBe(after)
  expect(lib.slot('builtin:spectrum')).toBe(rotation.indexOf('builtin:spectrum'))
  expect(lib.slot('nope')).toBeUndefined()

  // Trash: out of All, the favourites and the rotation; its own view lists it, and plays All's.
  lib.mark('trash', 'builtin:tunnel', true)
  lib.mark('trash', 'u-1', true)
  expect(lib.listed('trash').map((d) => d.id)).toEqual(['u-1', 'builtin:tunnel'])
  expect(lib.listed('all').map((d) => d.id)).toEqual(list.filter((id) => id !== 'builtin:tunnel' && id !== 'u-1'))
  const all = rotation.filter((id) => id !== 'builtin:tunnel' && id !== 'u-1')
  expect(lib.playlist()).toEqual(all)
  lib.setView('trash')
  expect(lib.playlist()).toEqual(all)

  // Browsing Favourites preserves All. The explicit source can be empty.
  lib.setView('favourite')
  expect(lib.listed()).toEqual([])
  expect(lib.playlist()).toEqual(all)
  lib.setRotation({ ...lib.rotation(), source: 'favourite' })
  expect(lib.playlist()).toEqual([])
  for (const id of ['builtin:spectrum', 'builtin:demo-fluid', 'builtin:tunnel']) lib.mark('favourite', id, true)
  expect(lib.playlist()).toEqual(inOrder(lib, ['builtin:spectrum', 'builtin:demo-fluid']))
  expect(lib.listed().map((d) => d.id)).toEqual(lib.playlist())
  expect(b.open().view()).toBe('favourite')
  // Rework lists marked items but never changes playback.
  expect(all).toContain('builtin:glitch') // starred
  lib.mark('rework', 'builtin:glitch', true)
  lib.setView('rework')
  expect(lib.listed().map(d => d.id)).toEqual(['builtin:glitch'])
  expect(lib.playlist()).toEqual(inOrder(lib, ['builtin:spectrum', 'builtin:demo-fluid']))
  lib.setRotation({ ...lib.rotation(), source: 'all' })
  lib.setView('all')
  expect(lib.listed().map((d) => d.id)).toContain('builtin:glitch')
  expect(lib.playlist()).toEqual(all.filter((id) => id !== 'builtin:glitch'))
  for (const bad of ['"toString"', '"nope"', '{ oops', '5']) {
    b.kv.set('vjw.view', bad)
    expect(b.open().view()).toBe('all')
  }
})

test('groups (user 2026-11-20): read off the nodes; every built-in in one, the camera scenes also in ours', () => {
  const of = (d: SceneDoc) => Object.entries(GROUPS).filter(([, f]) => f(d)).map(([g]) => g)
  const DJ = ['builtin:face-cuts', 'builtin:dj-over-tunnel', 'builtin:dj-inside', 'builtin:dj-ghost', 'builtin:dead-signal', 'builtin:slit-vision', 'builtin:facets', 'builtin:echo-skin', 'builtin:alter-ego', 'builtin:the-choir', 'builtin:membrane', 'builtin:black-gravity', 'builtin:wall-of-eyes', 'builtin:stereo-lenses', 'builtin:split-flap', 'builtin:unzip', 'builtin:iris-core', 'builtin:shadow', 'builtin:short-circuit', 'builtin:short-circuit-22', 'builtin:short-circuit-23', 'builtin:short-circuit-24', 'builtin:atletika-dj', 'builtin:atletika-plasma', 'builtin:atletika-dj-tesla', 'builtin:atletika-dj-tesla-2', 'builtin:atletika-plasma-tesla', 'builtin:atletika-mantle-tesla', 'builtin:atletika-mantle-three', 'builtin:atletika-volt', 'builtin:atletika-volt-blue', 'builtin:ridgeline', 'builtin:canopy-cam', 'builtin:escape-cam', 'builtin:cinder', 'builtin:latemirrors', 'builtin:manyhands', 'builtin:negative-type', 'builtin:negative-noir', 'builtin:negative-redline', 'builtin:black-box-red-shift-three', 'builtin:black-box-red-shift', 'builtin:black-box-mono', 'builtin:black-box-tesseract', 'builtin:black-box-live', 'builtin:black-box', 'builtin:show-frame-cam', 'builtin:emerald-gate']
  const MILK = MILK_SCENES.map((d) => d.id) // not by id: builtin:milk-honey-smoke-bile is a synScene
  for (const d of BUILTIN) {
    const id = d.id
    const own = DJ.includes(id) ? ['ours', 'camera'] : MILK.includes(id) ? ['milk'] : id.startsWith('builtin:vs3-') ? ['vs3'] : null
    if (own) expect(of(d), id).toEqual(own)
    else expect([['ours'], ['vs2']], id).toContainEqual(of(d))
  }
  const count = (g: keyof typeof GROUPS) => BUILTIN.filter(GROUPS[g]).length
  expect([count('vs3'), count('vs2'), count('camera'), count('mine')]).toEqual([38, 88, DJ.length, 0]) // 85 donor ports + two originals + PRIMITIV_logik V2
  expect(of(BUILTIN.find((d) => d.id === 'builtin:vs3-limitless')!)).toEqual(['vs3']) // a vs3 filter over our tunnel
  const plain = scene('x').layers[0]
  expect(of(scene('u-1', { layers: [plain, { ...plain, gen: { ref: 'milk/x' } }] }))).toEqual(['milk', 'ours', 'mine'])
  expect(of(newShader('void mainImage(out vec4 c, in vec2 p) {}'))).toEqual(['ours', 'mine'])
})

test.each([
  ['dj', false],
  ['plasma', true],
] as const)('the separate %s Tesla look preserves camera mode and rhythm bindings', (slug, plasma) => {
  const old = BUILTIN.find(d => d.id === `builtin:atletika-${slug}`)!
  const added = BUILTIN.find(d => d.id === old.id + '-tesla')!
  const gen = old.layers[0].gen
  expect({ ...defaults(catalog.get(gen.ref)!), ...gen.values }).toMatchObject({ plasma, tesla: false, mantle: false })
  expect(added.name).toBe(old.name + ' Тесла')
  expect(added.layers[0].gen).toEqual({ ...gen, values: { plasma, tesla: true } })
  expect(GROUPS.camera(added)).toBe(true)
})

test('Мантия opts a single DJ Tesla camera into the solar transition', () => {
  const dj = BUILTIN.find(d => d.id === 'builtin:atletika-dj-tesla')!.layers[0]
  const mantle = BUILTIN.find(d => d.id === 'builtin:atletika-mantle-tesla')!
  expect(mantle.name).toBe('АТЛЕТИКА ЗВУКА · Мантия')
  expect(mantle.layers).toEqual([{ ...dj, gen: { ...dj.gen, values: { ...dj.gen.values, mantle: true } } }])
})

test('DJ Тесла 2 is DJ Тесла with another current, and a build that charges it', () => {
  const old = BUILTIN.find(d => d.id === 'builtin:atletika-dj-tesla')!.layers[0]
  const next = BUILTIN.find(d => d.id === 'builtin:atletika-dj-tesla-2')!
  expect(defaults(catalog.get(old.gen.ref)!).volt).toBe(false)
  const { snare, ...bind } = old.gen.bind!
  expect(snare).toBeDefined() // there a ⚡ light that takes a flash of its own; here only a strike asks for light
  expect(next.layers).toEqual([{ ...old, gen: { ...old.gen, values: { ...old.gen.values, volt: true }, bind: { ...bind, build: firstLightBind.fold } } }])
  expect(GROUPS.camera(next)).toBe(true)
})

test('Мантия 3D opts the same camera and transition into a separate Three.js storm', () => {
  const old = BUILTIN.find(d => d.id === 'builtin:atletika-mantle-tesla')!.layers[0]
  const storm = BUILTIN.find(d => d.id === 'builtin:atletika-mantle-three')!
  expect(defaults(catalog.get(old.gen.ref)!).storm3d).toBe(false)
  expect(storm.layers).toEqual([{ ...old, gen: { ...old.gen, values: { ...old.gen.values, storm3d: true } } }])
})

test('Синяя is DJ Разряд with nothing changed but the colours', () => {
  const steel = BUILTIN.find(d => d.id === 'builtin:atletika-volt')!.layers[0]
  const blue = BUILTIN.find(d => d.id === 'builtin:atletika-volt-blue')!
  expect(defaults(catalog.get(steel.gen.ref)!).blue).toBe(false)
  expect(blue.layers).toEqual([{ ...steel, gen: { ...steel.gen, values: { blue: true } } }])
})

test.each([
  ['negative-type', 0, false],
  ['negative-noir', 1, false],
  ['negative-redline', 0, true],
] as const)('%s preserves its portrait and fill through a saved text edit', async (slug, portrait, redline) => {
  const b = browser()
  const lib = await loaded(b)
  const copy = parseScene(lib.get(`builtin:${slug}`))
  const gen = copy.layers[0].gen
  gen.values = { ...gen.values, text: 'НИЗКИЕ ЧАСТОТЫ' }
  await lib.put({ ...copy, id: 'u-poster' })
  const back = (await loaded(b)).get('u-poster')!
  expect(GROUPS.camera(back)).toBe(true)
  const saved = back.layers[0].gen
  expect({ ...defaults(catalog.get(saved.ref)!), ...saved.values }).toMatchObject({ style: 0, portrait, redline, text: 'НИЗКИЕ ЧАСТОТЫ' })
})

test('PARENTAL ADVISORY keeps both bands and stays out of camera shows after a Cyrillic edit', async () => {
  const b = browser()
  const lib = await loaded(b)
  const copy = parseScene(lib.get('builtin:parental-advisory'))
  const gen = copy.layers[0].gen
  expect(posterLines(String(gen.values?.text))).toEqual(['PARENTAL', 'ADVISORY'])
  gen.values = { ...gen.values, text: 'АТЛЕТИКА ЗВУКА' }
  expect(parseScene(lib.get('builtin:atletika-advisory')).layers).toEqual(copy.layers)
  await lib.put({ ...copy, id: 'u-label' })
  const saved = (await loaded(b)).get('u-label')!
  expect(GROUPS.camera(saved)).toBe(false)
  const { values } = saved.layers[0].gen
  expect(values?.style).toBe(3)
  expect(posterLines(String(values?.text))).toEqual(['АТЛЕТИКА', 'ЗВУКА'])
})

test('a saved Negative Type copy enters the camera group only in Portrait style', () => {
  for (const [name, style] of [['negative-strings', 1], ['negative-shutters', 2], ['atletika-rose', 5]] as const) {
    const d = parseScene(BUILTIN.find(x => x.id === `builtin:${name}`))
    d.id = 'u-poster'
    const gen = d.layers[0].gen
    expect(gen).toMatchObject({ ref: 'native/negative-type', values: { style } })
    expect(GROUPS.camera(d)).toBe(false)
    gen.values = { style: 0, text: 'НИЗКИЕ ЧАСТОТЫ' }
    expect(GROUPS.camera(d)).toBe(true)
  }
})

test.each([
  { id: 'builtin:primitiv-logik', group: 'vs2', ref: 'syn/primitiv_logik_original' },
  { id: 'builtin:plus', group: 'vs2', ref: 'syn/PLUS_original' },
  { id: 'builtin:wireform', group: 'ours', ref: 'native/wireform-original' },
] as const)('$id original keeps its layer settings and defaults to manual selection in All', async ({ id, group, ref }) => {
  const lib = await loaded(browser())
  const current = lib.get(id)!
  const original = lib.get(`${id}-original`)!
  expect(GROUPS[group](original)).toBe(true)
  expect(original.star).toBe(false)
  expect(lib.playlist()).not.toContain(original.id)
  const [layer] = current.layers
  expect(layer.gen.ref).not.toBe(ref)
  expect(original.layers).toEqual([{ ...layer, gen: { ...layer.gen, ref } }])
})

test('PRIMITIV_logik V2 keeps the original layer settings with a separate manual VS2 generator', async () => {
  const lib = await loaded(browser())
  const [layer] = lib.get('builtin:primitiv-logik-original')!.layers
  const v2 = lib.get('builtin:primitiv-logik-v2')!
  expect(GROUPS.vs2(v2)).toBe(true)
  expect(lib.playlist()).not.toContain(v2.id)
  expect(v2.layers).toEqual([{ ...layer, gen: { ...layer.gen, ref: 'syn/primitiv_logik_v2' } }])
})

test('an explicit group plays its own eligible scenes, regardless of the browser view or stars', async () => {
  const b = browser()
  const lib = await loaded(b)
  const VS3 = BUILTIN.filter((d) => d.id.startsWith('builtin:vs3-')).map((d) => d.id)
  expect(BUILTIN.filter((d) => VS3.includes(d.id) && !d.star)).toEqual([]) // all starred by default (user 2026-11-21): All plays them
  expect(lib.playlist()).toEqual(expect.arrayContaining(VS3))
  expect(lib.group()).toBe('all')
  lib.setGroup('vs3')
  const list = inOrder(lib, VS3)
  expect(lib.listed().map((d) => d.id)).toEqual(list)
  expect(lib.playlist()).toEqual(STARRED)
  lib.setRotation({ ...lib.rotation(), source: 'group:vs3' })
  expect(lib.playlist()).toEqual(list)
  lib.mark('trash', VS3[0], true)
  const rest = list.filter((id) => id !== VS3[0])
  expect(lib.playlist()).toEqual(rest)
  lib.setView('trash') // the group's trash lists, and plays the group's All
  expect(lib.listed().map((d) => d.id)).toEqual([VS3[0]])
  expect(lib.playlist()).toEqual(rest)
  lib.setView('favourite')
  expect(lib.playlist()).toEqual(rest) // no favourite in the group yet
  lib.mark('favourite', VS3[1], true)
  lib.mark('favourite', 'builtin:tunnel', true) // another group's
  expect(lib.listed().map(d => d.id)).toEqual([VS3[1]])
  expect(lib.playlist()).toEqual(rest)
  lib.mark('rework', VS3[1], true)
  expect(lib.playlist()).toEqual(rest.filter((id) => id !== VS3[1]))
  lib.mark('rework', VS3[1], false)
  expect(b.open().group()).toBe('vs3')

  lib.setView('all')
  lib.setGroup('mine')
  expect(lib.listed()).toEqual([])
  expect(lib.playlist()).toEqual(rest)
  lib.setRotation({ ...lib.rotation(), source: 'group:mine' })
  expect(lib.playlist()).toEqual([])
  await lib.put(scene('u-1')) // unstarred, still plays in its group
  expect(lib.playlist()).toEqual(['u-1'])
  lib.setGroup('camera') // Dead Signal, Slit Vision, Echo Skin, Alter Ego, Iris Core, Shadow, Negative Type and Black Box can also run autonomously.
  lib.setRotation({ ...lib.rotation(), source: 'group:camera' })
  const DJ = ['builtin:face-cuts', 'builtin:dj-over-tunnel', 'builtin:dj-inside', 'builtin:dj-ghost', 'builtin:the-choir']
  expect(lib.playlist(true)).toEqual(inOrder(lib, [...DJ, 'builtin:dead-signal', 'builtin:slit-vision', 'builtin:facets', 'builtin:echo-skin', 'builtin:alter-ego', 'builtin:membrane', 'builtin:black-gravity', 'builtin:wall-of-eyes', 'builtin:stereo-lenses', 'builtin:split-flap', 'builtin:unzip', 'builtin:iris-core', 'builtin:shadow', 'builtin:short-circuit', 'builtin:short-circuit-22', 'builtin:short-circuit-23', 'builtin:short-circuit-24', 'builtin:atletika-dj', 'builtin:atletika-plasma', 'builtin:atletika-dj-tesla', 'builtin:atletika-dj-tesla-2', 'builtin:atletika-plasma-tesla', 'builtin:atletika-mantle-tesla', 'builtin:atletika-mantle-three', 'builtin:atletika-volt', 'builtin:atletika-volt-blue', 'builtin:ridgeline', 'builtin:canopy-cam', 'builtin:escape-cam', 'builtin:cinder', 'builtin:latemirrors', 'builtin:manyhands', 'builtin:negative-type', 'builtin:negative-noir', 'builtin:negative-redline', 'builtin:black-box-red-shift-three', 'builtin:black-box-red-shift', 'builtin:black-box-mono', 'builtin:black-box-tesseract', 'builtin:black-box-live', 'builtin:black-box', 'builtin:show-frame-cam', 'builtin:emerald-gate'])) // the show template and the done-criterion scene: unstarred, in their group
  expect(lib.playlist(false)).toEqual(inOrder(lib, ['builtin:dead-signal', 'builtin:echo-skin', 'builtin:slit-vision', 'builtin:facets', 'builtin:alter-ego', 'builtin:membrane', 'builtin:black-gravity', 'builtin:wall-of-eyes', 'builtin:stereo-lenses', 'builtin:split-flap', 'builtin:unzip', 'builtin:iris-core', 'builtin:shadow', 'builtin:short-circuit', 'builtin:short-circuit-22', 'builtin:short-circuit-23', 'builtin:short-circuit-24', 'builtin:atletika-dj', 'builtin:atletika-plasma', 'builtin:atletika-dj-tesla', 'builtin:atletika-dj-tesla-2', 'builtin:atletika-plasma-tesla', 'builtin:atletika-mantle-tesla', 'builtin:atletika-mantle-three', 'builtin:atletika-volt', 'builtin:atletika-volt-blue', 'builtin:ridgeline', 'builtin:canopy-cam', 'builtin:escape-cam', 'builtin:cinder', 'builtin:latemirrors', 'builtin:manyhands', 'builtin:negative-type', 'builtin:negative-noir', 'builtin:negative-redline', 'builtin:black-box-red-shift-three', 'builtin:black-box-red-shift', 'builtin:black-box-mono', 'builtin:black-box-tesseract', 'builtin:black-box-live', 'builtin:black-box']))
  for (const bad of ['"all"', '"toString"', '"favourite"', '{ oops', '5']) {
    b.kv.set('vjw.group', bad)
    expect(b.open().group()).toBe('all')
  }
})

test('dev marks file (web/scene-marks.json): ours start it, each change mirrors it sorted, it wins at load, an unreadable one is left alone', async () => {
  const disk: { text?: string; unreadable?: boolean } = {}
  const b = browser(disk)
  b.kv.set('vjw.favs', JSON.stringify(['builtin:tunnel'])) // favourites from before the file
  b.kv.set('vjw.stars', JSON.stringify({ 'builtin:tunnel': false, 'builtin:glitch': 0 })) // a corrupt star stays out
  const lib = await loaded(b)
  expect(JSON.parse(disk.text!)).toEqual({ favourite: ['builtin:tunnel'], trash: [], rework: [], stars: { 'builtin:tunnel': false } })
  lib.mark('trash', 'u-b', true)
  lib.mark('trash', 'u-a', true)
  lib.mark('rework', 'builtin:spectrum', true)
  lib.setStar('builtin:demo-fluid', true)
  const marks = { favourite: ['builtin:tunnel'], trash: ['u-a', 'u-b'], rework: ['builtin:spectrum'], stars: { 'builtin:demo-fluid': true, 'builtin:tunnel': false } }
  expect(disk.text).toBe(`${JSON.stringify(marks, null, 2)}\n`)
  const wiped = browser(disk) // a browser data wipe: the file brings the marks and stars back, into localStorage too
  const again = await loaded(wiped)
  expect(again.marks()).toEqual({ favourite: new Set(marks.favourite), trash: new Set(marks.trash), rework: new Set(marks.rework) })
  expect([again.get('builtin:demo-fluid')!.star, again.get('builtin:tunnel')!.star]).toEqual([true, false])
  expect(wiped.open().marks()).toEqual(again.marks())
  expect(wiped.open().get('builtin:tunnel')!.star).toBe(false)
  disk.text = JSON.stringify({ favourite: ['builtin:glitch'], trash: [], rework: [] }) // a file from before the stars
  await loaded(wiped)
  expect(JSON.parse(disk.text)).toEqual({ favourite: ['builtin:glitch'], trash: [], rework: [], stars: marks.stars }) // gets ours
  disk.unreadable = true
  const text = disk.text
  expect((await loaded(browser(disk))).marks().trash).toEqual(new Set())
  expect(disk.text).toBe(text)
})

test('dev marks file: a change before load() has read it never writes over a hand edit (backlog L69)', async () => {
  const hand = `${JSON.stringify({ favourite: ['builtin:glitch'], trash: [], rework: [], stars: { 'builtin:tunnel': true }, presetFavs: { r: ['a'] } }, null, 2)}\n`
  const disk = { text: hand }
  const lib = browser(disk).open()
  lib.mark('trash', 'builtin:glitch', true)
  lib.setStar('builtin:tunnel', false)
  lib.setPresetFav('r', 'b', true)
  expect(disk.text).toBe(hand)
  await lib.load() // the file wins
  expect([lib.marks().favourite, lib.marks().trash, lib.get('builtin:tunnel')!.star, lib.presetFavs()]).toEqual([new Set(['builtin:glitch']), new Set(), true, { r: ['a'] }])
  expect(disk.text).toBe(hand)
  lib.mark('trash', 'u-1', true) // after load a change mirrors it again
  expect(JSON.parse(disk.text).trash).toEqual(['u-1'])
})

test('a build bakes scene-marks.json in (user 2026-11-20): a stored mark or star beats it, it beats a built-in own star', async () => {
  const baked = { favourite: ['builtin:glitch'], trash: ['builtin:tunnel'], rework: ['builtin:spectrum'], stars: { 'builtin:spectrum': false, 'builtin:demo-fluid': true, 'builtin:glitch': false } }
  const b = browser(undefined, baked)
  b.kv.set('vjw.favs', JSON.stringify(['builtin:particles'])) // stored
  b.kv.set('vjw.rework', '{ oops') // corrupt: as none stored
  b.kv.set('vjw.stars', JSON.stringify({ 'builtin:demo-fluid': false }))
  const lib = await loaded(b)
  expect(lib.marks()).toEqual({ favourite: new Set(['builtin:particles']), trash: new Set(['builtin:tunnel']), rework: new Set(['builtin:spectrum']) })
  const star = (id: string) => lib.get(id)!.star
  expect([star('builtin:demo-fluid'), star('builtin:spectrum'), star('builtin:particles')]).toEqual([false, false, true]) // stored, baked, own
  expect(lib.playlist()).toEqual(STARRED.filter((id) => !['builtin:tunnel', 'builtin:spectrum', 'builtin:glitch'].includes(id)))
  lib.setStar('builtin:glitch', true) // a visitor's change: stored, and only it, so a later build's defaults still reach the rest
  expect(JSON.parse(b.kv.get('vjw.stars')!)).toEqual({ 'builtin:demo-fluid': false, 'builtin:glitch': true })
  expect(b.open().get('builtin:glitch')!.star).toBe(true)
  for (const junk of [null, 5, 'x', [1], { favourite: 'builtin:tunnel', stars: [true] }, { stars: {} }]) { // the last: a fresh mirror's
    const none = await loaded(browser(undefined, junk)) // no defaults: today's library
    expect([none.playlist(), none.marks().favourite]).toEqual([STARRED, new Set()])
  }
})

test('user presets (presets.ts): saved per ref after a reload, a name saved again moves to the end, delete; mirrored and baked as the marks', async () => {
  const disk: { text?: string } = {}
  const b = browser(disk)
  const lib = await loaded(b)
  const ref = 'native/vs3-tendril'
  lib.savePreset(ref, 'a', { mode: 1, fill: 0.2 })
  lib.savePreset(ref, 'b', { mode: 2, fill: 0.4 })
  lib.savePreset(ref, 'a', { mode: 3, fill: 0.6 }) // over a: it moves to the end
  lib.savePreset('native/vs3-locus', 'c', { shape: 0.5 })
  const tendril = [{ name: 'b', values: { mode: 2, fill: 0.4 } }, { name: 'a', values: { mode: 3, fill: 0.6 } }]
  expect((await loaded(b)).presets(ref)).toEqual(tendril) // a reload
  expect(JSON.parse(disk.text!).presets).toEqual({ [ref]: tendril, 'native/vs3-locus': [{ name: 'c', values: { shape: 0.5 } }] })
  lib.deletePreset('native/vs3-locus', 'c')
  expect(lib.presets('native/vs3-locus')).toEqual([])
  expect(Object.keys(JSON.parse(disk.text!).presets)).toEqual([ref]) // an empty ref leaves the file
  const wiped = await loaded(browser(disk)) // a browser data wipe: the dev file brings them back
  expect(wiped.presets(ref)).toEqual(tendril)
  const baked = browser(undefined, { presets: { [ref]: [{ name: 'x', values: { fill: 1 } }, { name: 'bad', values: { fill: 'no' } }, { values: {} }] } })
  expect((await loaded(baked)).presets(ref)).toEqual([{ name: 'x', values: { fill: 1 } }]) // a build's defaults, the corrupt ones left out
  baked.kv.set('vjw.presets', JSON.stringify({ [ref]: [{ name: 'y', values: { fill: 0 } }] }))
  expect((await loaded(baked)).presets(ref)).toEqual([{ name: 'y', values: { fill: 0 } }]) // a stored one beats them
})

test('preset favourites (ui/Presets.tsx): ☆ per ref over a reload, mirrored into the marks file (none: left out), back after a wipe, baked', async () => {
  const disk: { text?: string } = {}
  const b = browser(disk)
  const lib = await loaded(b)
  const ref = 'native/vs3-tendril'
  lib.setPresetFav(ref, '★ lace', true)
  lib.setPresetFav(ref, 'mine', true)
  lib.setPresetFav('native/vs3-ink', '★ tripped', true)
  lib.setPresetFav(ref, '★ lace', false)
  const favs = { [ref]: ['mine'], 'native/vs3-ink': ['★ tripped'] }
  expect((await loaded(b)).presetFavs()).toEqual(favs) // a reload
  expect(JSON.parse(disk.text!).presetFavs).toEqual(favs)
  expect((await loaded(browser(disk))).presetFavs()).toEqual(favs) // a browser data wipe: the dev file brings them back
  lib.setPresetFav(ref, 'mine', false)
  lib.setPresetFav('native/vs3-ink', '★ tripped', false)
  expect([lib.presetFavs(), JSON.parse(disk.text!).presetFavs]).toEqual([{}, undefined]) // none: left out of the file
  const baked = browser(undefined, { presetFavs: { [ref]: ['x', 5], 'native/vs3-ink': 'no' } })
  expect((await loaded(baked)).presetFavs()).toEqual({ [ref]: ['x'] }) // a build's defaults, the corrupt ones left out
  baked.kv.set('vjw.presetFavs', JSON.stringify({ [ref]: ['y'] }))
  expect((await loaded(baked)).presetFavs()).toEqual({ [ref]: ['y'] }) // a stored one beats them
})

test('C3 · only a missing MIDI field allows an automatic profile, preserve personal data on a malformed mirror', async () => {
  const disk = { text: '{"stars":{},"midi":null}' }
  const b = browser(disk)
  expect((await loaded()).midi()).toBeUndefined()
  expect((await loaded(b)).midi()).toBeNull()
  const local = browser()
  local.kv.set('vjw.midi', 'null')
  expect((await loaded(local)).midi()).toBeNull()
  const maps = [{ ctl: { kind: 'note', ch: 1, num: 36 }, target: { kind: 'key', code: 'KeyT' } }]
  b.kv.set('vjw.midi', JSON.stringify(maps))
  expect((await loaded(b)).midi()).toEqual(maps)
  expect(disk.text).toBe('{"stars":{},"midi":null}')
})

test.each([null, { unreadable: true }])('C3 · an unrelated Set save preserves malformed MIDI %j across reload', async midi => {
  const disk = { text: JSON.stringify({ stars: {}, midi }) }
  const lib = await loaded(browser(disk))
  expect(lib.setSets([{ name: 'Show', cues: [{ scene: 'builtin:tunnel', bars: 8 }] }])).toBeNull()
  expect(JSON.parse(disk.text).midi).toEqual(midi)
  expect((await loaded(browser(disk))).midi()).toEqual(midi)
  expect(lib.setMidi([])).toBeNull()
  expect(JSON.parse(disk.text).midi).toBeUndefined()
})

test('MIDI mappings (midi.ts): stored over a reload, mirrored into the marks file (empty: left out), back after a wipe, baked', async () => {
  const disk: { text?: string } = {}
  const b = browser(disk)
  const lib = await loaded(b)
  const maps = [{ ctl: { kind: 'note', ch: 1, num: 36 }, target: { kind: 'key', code: 'KeyT' } }]
  lib.setMidi(maps)
  expect((await loaded(b)).midi()).toEqual(maps)
  expect(JSON.parse(disk.text!).midi).toEqual(maps)
  expect((await loaded(browser(disk))).midi()).toEqual(maps) // a browser data wipe: the dev file brings them back
  lib.setMidi([])
  expect(JSON.parse(disk.text!).midi).toBeUndefined()
  expect((await loaded(browser(undefined, { midi: maps }))).midi()).toEqual(maps) // a build's defaults
})

test.each([
  ['clean browser', undefined, 0],
  ['missing mirror', {}, 1],
  ['empty mirror', { text: '{}' }, 1],
  ['previous marks and MIDI', { text: '{"stars":{},"favourite":["builtin:tunnel"],"midi":[]}' }, 0],
] as const)('M1 · %s gets the complete Mix in memory only', async (_, disk, existingWrites) => {
  const b = browser(disk)
  const write = b.disk && vi.spyOn(b.disk, 'write')
  const lib = b.open()
  expect(lib.sets()).toEqual([])
  await lib.load()
  expect(lib.ready()).toBe(true)
  expect(lib.sets()).toHaveLength(1)
  expect(lib.sets()).toEqual(mixFile.sets)
  const [mix] = lib.sets()
  expect(mix.cues).toHaveLength(337)
  expect(mix.cues.every(c => lib.get(c.scene) && c.bars === 32 && c.transition === 'own/crossfade')).toBe(true)
  if (write) expect(write).toHaveBeenCalledTimes(existingWrites)
  lib.mark('rework', 'builtin:tunnel', true)
  expect(b.kv.has('vjw.sets')).toBe(false)
  for (const [text] of write?.mock.calls ?? []) expect(JSON.parse(text)).not.toHaveProperty('sets')
})

test('M1 · mirror beats local beats baked, including edits, explicit empty arrays and malformed input', async () => {
  const baked = [{ name: 'Friday', cues: [] }]
  const edit = [{ name: mixFile.sets[0].name, cues: [{ scene: 'builtin:tunnel', bars: 4 }] }]
  const disk = { text: '{"stars":{}}' }
  const b = browser(disk, { sets: baked })
  expect((await loaded(b)).sets()).toEqual(baked)
  b.kv.set('vjw.sets', JSON.stringify(edit))
  const edited = await loaded(b)
  expect(edited.sets()).toEqual(edit)
  expect(edited.mixToAdd()).toBeUndefined()
  disk.text = '{"stars":{},"sets":[]}'
  expect((await loaded(b)).sets()).toEqual([])
  expect(b.kv.get('vjw.sets')).toBe('[]')
  disk.text = '{"stars":{}}'
  expect((await loaded(b)).sets()).toEqual([])
  b.kv.set('vjw.sets', 'null')
  expect((await loaded(b)).sets()).toEqual([])
  expect((await loaded(browser({ text: '{"stars":{},"sets":{}}' }))).sets()).toEqual([])
  expect((await loaded(browser(undefined, { sets: [] }))).sets()).toEqual([])
})

test('M1 · only a successful Set write owns the Mix, and deleting the last Set sticks', async () => {
  const disk = { text: '{"stars":{}}' }
  const b = browser(disk)
  const lib = await loaded(b)
  const initial = lib.sets()
  vi.spyOn(b.kv, 'set').mockImplementationOnce(() => { throw Error('quota') })
  expect(lib.setSets([])).toContain('quota')
  expect(lib.sets()).toBe(initial)
  lib.mark('trash', 'u', true)
  expect(JSON.parse(disk.text)).not.toHaveProperty('sets')
  expect(lib.setSets([])).toBeNull()
  expect(JSON.parse(disk.text)).not.toHaveProperty('sets')
  const reload = await loaded(b)
  expect(reload.sets()).toEqual([])
  expect(reload.mixToAdd()).toEqual(mixFile.sets[0])
  expect(reload.setSets([reload.mixToAdd()!])).toBeNull()
  expect(reload.mixToAdd()).toBeUndefined()
  expect(JSON.parse(disk.text).sets).toEqual(mixFile.sets)
})

test('set lists (setlist.ts): stored over a reload, mirrored into the marks file (none: left out), back after a wipe, baked, a bad cue left out', async () => {
  const disk: { text?: string } = {}
  const b = browser(disk)
  const lib = await loaded(b)
  const sets = [{ name: 'Friday', cues: [{ scene: 'builtin:tunnel', bars: 4 }, { scene: 'builtin:plexus', preset: 'x', bars: 'hold' as const, transition: 'gl/Swirl' }] }]
  lib.setSets(sets)
  expect((await loaded(b)).sets()).toEqual(sets) // a reload
  expect(JSON.parse(disk.text!).sets).toEqual(sets)
  expect((await loaded(browser(disk))).sets()).toEqual(sets) // a browser data wipe: the dev file brings them back
  lib.setSets([])
  expect(JSON.parse(disk.text!).sets).toBeUndefined()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const baked = await loaded(browser(undefined, { sets: [{ name: 'B', cues: [{ scene: 'builtin:tunnel', bars: 8 }, { scene: 'builtin:tunnel', bars: -1 }] }] }))
  expect(baked.sets()).toEqual([{ name: 'B', cues: [{ scene: 'builtin:tunnel', bars: 8 }] }]) // a build's defaults, the bad cue left out
  expect(warn).toHaveBeenCalledWith('set list: set "B", cue 2: bars -1: a whole number ≥ 1 or "hold" (left out)')
})

test('the opener (user 2026-11-21): the playlist starts on it, then by name; out of the rotation, the order by name', async () => {
  const lib = await loaded()
  const p = lib.playlist()
  expect(p[0]).toBe(OPENER)
  expect(lib.get(OPENER)!.name).toBe('Martin - disco mix')
  const rest = p.slice(1).map((id) => lib.get(id)!)
  expect(rest.map((d) => d.id)).not.toContain(OPENER)
  expect(rest).toEqual([...rest].sort(byName)) // → from the opener: the list from the top
  expect(lib.listed().filter((d) => d.name.startsWith('_'))).toEqual([]) // the «_» names lost it: none sorts ahead
  expect(lib.slot(OPENER)).toBe(0)
  lib.setStar(OPENER, false)
  expect(lib.playlist()).toEqual(p.slice(1)) // absent: today's order
})

test('deleted built-ins (user 2026-11-21): a cue on one, or a stored user scene on a deleted file, is left out at load with its reason', async () => {
  const gone = 'builtin:milk-flexi-martin-geiss-painterly-rogue-wave-strike-color-emboss-mix' // the user's Set 1 cued it 3×
  const cues = [{ scene: gone, bars: 16 }, { scene: 'builtin:tunnel', bars: 8 }, { scene: 'u-copy', bars: 4 }, { scene: 'u-ok', bars: 2 }]
  const b = browser({ text: JSON.stringify({ stars: {}, sets: [{ name: 'Set 1', cues }] }) })
  b.rows.set('u-copy', scene('u-copy', { layers: [{ gen: { ref: 'own/fractal' }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 0.5 }] })) // a Save as of Fractal
  b.rows.set('u-ok', scene('u-ok'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const lib = await loaded(b)
  for (const id of [gone, ...['fractal', 'liquid-chrome', 'sdf-shapes', 'spiral-mesh', 'tunnel-mesh', 'wave-landscape', 'worley-cells'].map((s) => `builtin:${s}`)]) expect(lib.get(id), id).toBeUndefined()
  expect(lib.get('u-copy')).toBeUndefined()
  expect(error).toHaveBeenCalledWith('library: a stored scene skipped: u-copy "u-copy": own/fractal was deleted with the trash scenes')
  expect(lib.sets()).toEqual([{ name: 'Set 1', cues: [cues[1], cues[3]] }])
  expect(warn).toHaveBeenCalledWith(`set list: set "Set 1", cue 1: scene ${gone}: not in the library (left out)`)
  expect(warn).toHaveBeenCalledWith('set list: set "Set 1", cue 3: scene u-copy: not in the library (left out)')
})

test("setStar stars the panel's unsaved copy along, so a later save keeps it", async () => {
  const lib = await loaded()
  docs.set('builtin:tunnel', structuredClone(BUILTIN[0]))
  lib.setStar('builtin:tunnel', false)
  expect(docs.get('builtin:tunnel')!.star).toBe(false)
  await lib.put(scene('u-1'))
  docs.set('u-1', { ...scene('u-1'), name: 'Unsaved' })
  const off = changed(lib)
  lib.setStar('u-1', true)
  await off
  expect(docs.get('u-1')).toMatchObject({ star: true, name: 'Unsaved' })
  expect(lib.get('u-1')).toMatchObject({ star: true, name: 'u-1' }) // the unsaved edit stays unsaved
})

test('onChange after every change until unsubscribed; del forgets a scene; persist is asked until granted', async () => {
  const persist = vi.fn(async () => true)
  vi.stubGlobal('navigator', { storage: { persist } })
  const b = browser()
  const lib = b.open()
  const cb = vi.fn()
  const off = lib.onChange(cb)
  await lib.load()
  expect(cb).toHaveBeenCalledTimes(1)
  await lib.put(scene('u-1'))
  expect(cb).toHaveBeenCalledTimes(2)
  lib.setStar('builtin:tunnel', false)
  expect(cb).toHaveBeenCalledTimes(3)
  await lib.importFile(file(scene('u-2')))
  expect(cb).toHaveBeenCalledTimes(4)
  await lib.del('u-1')
  expect(cb).toHaveBeenCalledTimes(5)
  expect(lib.get('u-1')).toBeUndefined()
  expect([...b.rows.keys()]).toEqual(['u-2'])
  off()
  await lib.put(scene('u-3'))
  expect(cb).toHaveBeenCalledTimes(5)
  expect(persist).toHaveBeenCalledTimes(1)
  expect(b.kv.get('vjw.persisted')).toBe('1')

  const denied = vi.fn(async () => false)
  vi.stubGlobal('navigator', { storage: { persist: denied } })
  const c = browser()
  const other = await loaded(c)
  await other.put(scene('u-1'))
  await other.put(scene('u-2'))
  expect(denied).toHaveBeenCalledTimes(2) // not granted: asked again on the next save
  expect(c.kv.has('vjw.persisted')).toBe(false)
})

test('the camera scenes (plan_camera S2.3): each parses; L0, the fallback, has no person; every person layer fades with presence', () => {
  const person = (l: LayerDoc) => !!l.mask || ['native/camera', 'native/outline'].includes(l.gen.ref)
  for (const id of ['builtin:dj-over-tunnel', 'builtin:dj-inside', 'builtin:dj-ghost']) {
    const d = BUILTIN.find((x) => x.id === id)!
    expect(parseScene(JSON.parse(JSON.stringify(d))), id).toStrictEqual(d)
    expect(person(d.layers[0]), id).toBe(false)
    expect(d.layers.filter(person).length, id).toBeGreaterThan(0)
    for (const l of d.layers.filter(person)) expect(l.bind?.opacity, id).toEqual({ source: 'presence', amount: 1, attack: 0.3, release: 1.5, min: 0, max: 1 })
    const sources = d.layers.flatMap((l) => [l.bind, l.gen.bind, ...l.fx.map((n) => n.bind)]).flatMap((b) => Object.values(b ?? {}).map((x) => x!.source))
    for (const s of sources) expect(SOURCE_IDS, id).toContain(s)
  }
})

// C8 (plan_vs3_engine S4.1): a vs3 user copy saved before the post chain keeps its layer fx; the chain is off for it.
/** A user copy of vs3 Ink as saved before the chain: the built-in's mirror both ways and feedback (builtin.ts, 2026-11-21). */
const legacy = (id: string, gen: NodeDoc = { ref: 'native/vs3-ink' }, fx: NodeDoc[] = [{ ref: 'isf/Mirror', values: { horizontal: true, vertical: true } }, { ref: 'own/feedback-zoom', values: { decay: 0.97, rotate: 0.001 } }]) =>
  scene(id, { layers: [{ gen, fx, blend: 'normal', opacity: 1, speed: 1, res: 1 }] })
const OFF = { trails: 0, mirror: 0 }

test('C8a a legacy vs3 copy keeps its edited fx and gets trails 0, mirror 0; each of the three fx marks it', () => {
  const d = legacy('u-a', { ref: 'native/vs3-ink', values: { speed: 0.7 } })
  d.layers[0].fx[1].values = { decay: 0.8, rotate: 0 } // the user's edit of own/feedback-zoom
  const fx = structuredClone(d.layers[0].fx)
  const [l] = chainOffForLegacy(d).layers
  expect(l.fx).toStrictEqual(fx)
  expect(l.gen.values).toEqual({ speed: 0.7, ...OFF })
  for (const ref of ['isf/Mirror', 'isf/Kaleidoscope', 'own/feedback-zoom']) expect(chainOffForLegacy(legacy('u-a', undefined, [{ ref }])).layers[0].gen.values, ref).toEqual(OFF)
})

test('C8b a copy that holds trails or mirror is untouched', () => {
  for (const d of [legacy('u-b', { ref: 'native/vs3-ink', values: { trails: 0.4 } }), legacy('u-b', { ref: 'native/vs3-ink', values: { mirror: 3 } })])
    expect(chainOffForLegacy(structuredClone(d))).toStrictEqual(d)
})

test('C8c a second run changes nothing', () => {
  const once = chainOffForLegacy(legacy('u-c'))
  expect(once.layers[0].gen.values).toEqual(OFF)
  expect(chainOffForLegacy(structuredClone(once))).toStrictEqual(once)
})

test('C8d a non-vs3 doc with the fx, and a vs3 copy without them, are untouched', () => {
  for (const d of [legacy('u-d', { ref: 'native/tunnel' }), legacy('u-d', undefined, [])]) expect(chainOffForLegacy(structuredClone(d))).toStrictEqual(d)
})

test('C8e a migrated copy of each vs3 scene: frame() draws no fold and no feedback', () => {
  const rows = look.scenes as Record<string, Partial<LookValues> | undefined>, late = look.lateTrails as Record<string, number | undefined>
  const s: Signal = { onKick: 0, kick: 0, onMid: 0, onHigh: 0, sub: 0.3, mids: 0.4, highs: 0.2, air: 0.1, energy: 0.5, specHi: new Float32Array(192) }
  for (const name of [...Object.keys(rows), 'aurora']) { // aurora: no row, the base (the donor's BASE_POST)
    const { gen } = chainOffForLegacy(legacy('u-e', { ref: `native/vs3-${name}` })).layers[0]
    const v = { ...look.base, ...rows[name], ...gen.values } as LookValues // the native's defaults under the doc's values
    const facts = { hint: null, wet: 1, grain: 0, lateTrails: late[name] ?? 0, filter: false, bloomRow: v.bloomMul, gainBase: look.base.brightness, vigRange: 0.8 }
    const cf = frame(v, facts, s, 0, chainState(), [0.5, 0.5, 0.5], 1 / 60, 1 / 60, 0, 16 / 9)
    expect([cf.mirror, cf.feedback], name).toEqual([false, false])
  }
})

test('C8g a legacy vs3 Limitless copy (its vs3 node a filter) gets the zeros on that node and keeps its fx', () => {
  const d = legacy('u-g', { ref: 'native/tunnel' }, [{ ref: 'native/vs3-limitless' }, { ref: 'own/feedback-zoom', values: { decay: 0.85, rotate: 0 } }]) // builtin:vs3-limitless's layer, 2026-11-21
  const [l] = d.layers
  expect(chainOffForLegacy(structuredClone(d)).layers[0]).toStrictEqual({ ...l, fx: [{ ref: 'native/vs3-limitless', values: OFF }, l.fx[1]] })
})

test('C8f put() (Save as, import) and load() both give the migrated copy; a knob the doc holds survives a reload', async () => {
  const b = browser()
  const lib = await loaded(b)
  await lib.put(legacy('u-saved'))
  expect(await lib.importFile(file(legacy('u-imported')))).toBeNull()
  b.rows.set('u-stored', legacy('u-stored')) // a row saved before this epic
  b.rows.set('u-knob', legacy('u-knob', { ref: 'native/vs3-ink', values: { trails: 0.4 } }))
  const again = await loaded(b)
  for (const d of [lib.get('u-saved'), lib.get('u-imported'), again.get('u-saved'), again.get('u-stored')]) expect(d!.layers[0].gen.values).toEqual(OFF)
  expect((b.rows.get('u-saved') as SceneDoc).layers[0].gen.values).toEqual(OFF) // put() stores the migrated doc
  expect(again.get('u-knob')!.layers[0].gen.values).toEqual({ trails: 0.4 }) // parseScene keeps a key that is no input yet
})

test('T1–2 legacy and linked Sets survive a local reload with all linked scenes missing', async () => {
  const b = browser()
  const lib = await loaded(b)
  const sets = [
    { name: 'legacy', cues: [{ scene: 'builtin:tunnel', bars: 8 }] },
    { name: 'linked', cues: [
      { scene: 'unavailable', bars: 8, onDrop: { cueId: '2' }, mask: 'Fine slits' as const },
      { scene: 'unavailable', bars: 4, id: '2', stageFx: 'scanlines' as const },
    ] },
  ]
  lib.setSets(sets)
  expect((await loaded(b)).sets()).toEqual(sets)
})

test('LC-T7 exact durations survive import, duplicate, export and reload', async () => {
  const b = browser()
  const lib = await loaded(b)
  const cues = [128, 186, 256].map((bars) => ({ scene: 'builtin:tunnel', bars }))
  const all = [...cues, ...[0, 1.5, '1e2', 2 ** 51, '', 'Hold'].map((bars) => ({ scene: 'builtin:tunnel', bars }))]
  const imported = importSets([], JSON.stringify([{ name: 'Exact', cues: all }]))
  expect(imported.dropped).toHaveLength(6)
  expect(imported.sets).toEqual([{ name: 'Exact', cues }])
  const edited = { ...imported.sets[0], cues: duplicateCue(imported.sets[0].cues, 1) }
  expect(edited.cues.map((cue) => cue.bars)).toEqual([128, 186, 186, 256])
  lib.setSets(importSets([], setFile([edited])).sets)
  expect((await loaded(b)).sets()).toEqual([edited])
})

test('ST-T6 Studio validation uses boot availability without changing authored identity', async () => {
  const lib = await loaded()
  await lib.put(scene('gone'))
  const draft = { name: 'Show', cues: [{ scene: 'builtin:tunnel', bars: 8 }, { scene: 'gone', bars: 186 }] }
  const row = draft.cues[1]
  expect(lib.validateSet(draft)).toBeNull()
  await lib.del('gone')
  const before = lib.sets()
  expect(lib.validateSet(draft)).toMatch(/Строка 2.*gone/)
  expect(lib.sets()).toBe(before)
  expect(draft.cues[1]).toBe(row)
  expect(row).not.toHaveProperty('id')
  const linked = { ...draft, cues: [{ ...draft.cues[0], onDrop: { cueId: 'dest' } }, { ...row, id: 'dest' }] }
  expect(lib.validateSet(linked)).toBeNull()
  expect(lib.validateSet({ ...draft, cues: linked.cues.slice(0, 1) })).toMatch(/Строка 1/)
  expect(lib.validateSet({ ...draft, cues: [{ ...draft.cues[0], bars: 0 }] })).toMatch(/Строка 1/)
  const extra = { ...draft.cues[0], futureField: 1 }
  expect(lib.validateSet({ ...draft, cues: [extra] })).toMatch(/Строка 1.*futureField/)
})

test('ST-T7 rejected writes leave references, armed index and later mirror alone until retry', async () => {
  const old = { name: 'Show', cues: [] }
  const disk = { text: JSON.stringify({ stars: {}, sets: [old], midi: [{ old: true }] }) }
  const b = browser(disk)
  const lib = await loaded(b)
  const sets = lib.sets(), midi = lib.midi(), prev = disk.text
  const notify = vi.fn()
  lib.onChange(notify)
  let index: number | null = 0
  const remove = () => lib.setSets([], () => { index = null })
  const bad = { ...old, toJSON() { throw Error('json') } }
  expect(lib.setSets([bad])).toContain('json')
  expect(lib.setMidi([bad])).toContain('json')
  const quota = vi.spyOn(b.kv, 'set').mockImplementation(() => { throw Error('quota') })
  expect(remove()).toContain('quota')
  expect(lib.setMidi([])).toContain('quota')
  expect(lib.sets()).toBe(sets)
  expect(lib.midi()).toBe(midi)
  expect(index).toBe(0)
  expect(notify).not.toHaveBeenCalled()
  expect(disk.text).toBe(prev)
  quota.mockRestore()
  lib.mark('trash', 'u', true)
  expect(JSON.parse(disk.text)).toMatchObject({ sets, midi })
  expect(remove()).toBeNull()
  expect(index).toBeNull()
  expect(lib.setMidi([])).toBeNull()
  expect(lib.midi()).toEqual([])
  expect(lib.sets()).toEqual([])
})

test('ST-T8 ready follows mirror, database, availability filtering and MIDI reload, with no replay', async () => {
  const local = [{ name: 'Local', cues: [] }]
  const b = browser({}, { sets: local })
  let mirror!: (x: unknown) => void, rows!: (x: unknown[]) => void
  b.disk!.read = () => new Promise((resolve) => { mirror = resolve })
  b.db.all = () => new Promise((resolve) => { rows = resolve })
  const lib = b.open()
  const events: string[] = []
  lib.onMidiLoad(() => events.push(`${lib.status()}:${lib.midi()}:${lib.sets()[0].cues.length}`))
  lib.onChange(() => events.push(lib.status()))
  const pending = lib.load()
  function blocked() {
    expect(lib.status()).toBe('loading')
    expect(lib.setSets([])).toBeTruthy()
    expect(lib.setMidi([])).toBeTruthy()
    expect(events).toEqual([])
  }
  blocked()
  expect(lib.sets()).toEqual(local)
  expect(b.kv.size).toBe(0)
  const set = { name: 'Mirror', cues: [{ scene: 'user', bars: 4 }] }
  mirror({ stars: {}, midi: ['pad'], sets: [{ ...set, cues: [...set.cues, { scene: 'absent', bars: 8 }] }] })
  await vi.waitFor(() => expect(rows).toBeTypeOf('function'))
  blocked()
  rows([scene('user')])
  await pending
  expect(events).toEqual(['loading:pad:1', 'ready'])
  expect(lib.sets()).toEqual([set])
  expect(lib.midi()).toEqual(['pad'])
})

test('ST-T8 first run opens, failed sources stay closed even on later changes', async () => {
  expect((await loaded(browser({}))).status()).toBe('ready')
  for (const source of ['mirror', 'db', 'midi', 'storage']) {
    const disk = { unreadable: source === 'mirror', text: undefined as string | undefined }
    const b = browser(disk)
    if (source === 'db') b.db.all = async () => { throw Error('db') }
    if (source === 'storage') b.kv.get = () => { throw Error('storage') }
    const lib = b.open()
    if (source === 'midi') lib.onMidiLoad(() => { throw Error('midi') })
    await lib.load()
    expect(lib.status()).toBe('failed')
    expect(lib.sets()).toEqual([])
    expect(lib.mixToAdd()).toBeUndefined()
    expect(lib.loadError()).toBeTruthy()
    expect(lib.publicListed()).toEqual([])
    expect(lib.pool(true, true)).toEqual([])
    expect(lib.canTake(OPENER)).toBe(false)
    expect(lib.setMidi([])).toBeTruthy()
    expect(lib.setSets([])).toBeTruthy()
    lib.mark('trash', 'u', true)
    expect(disk.text).toBeUndefined()
  }
})

test('SB-T1 Studio validates nested Set data by value and refuses lossy saves', async () => {
  const lib = await loaded()
  const cues: Cue[] = [
    { scene: 'builtin:tunnel', bars: 8, onDrop: { cueId: 'dest' } },
    { ...compositionCue(legacyEyes()), id: 'dest' },
  ]
  expect(lib.validateSet({ name: 'A', cues })).toBeNull()
  const changed = structuredClone(cues)
  Object.assign(changed[1].composition!.fragments[1], { values: {} })
  const bad = { name: 'B', cues: changed }
  expect(lib.validateSet(bad)).toMatch(/Строка 2.*Фрагмент 2.*values/)
  expect(lib.setSets([bad])).toMatch(/cue 2/)
})

test('SB-T12 readiness, isolated saves, stale identity, quota rejection and retry', async () => {
  const disk = { text: JSON.stringify({ stars: {} }) }
  const b = browser(disk)
  const lib = b.open()
  const draft = legacyEyes()
  expect(typeof lib.saveComposition(draft, null)).toBe('string')
  await lib.load()
  const generic = vi.fn(), specific = vi.fn()
  lib.onChange(generic)
  const stop = lib.subscribeCompositions(specific)
  const first = lib.saveComposition(draft, null) as Composition
  expect(first.fragments[0]).not.toBe(draft.fragments[0])
  const before = lib.compositions(), text = disk.text
  const quota = vi.spyOn(b.kv, 'set').mockImplementation(() => { throw Error('quota') })
  expect(lib.saveComposition(draft, first)).toMatch(/quota/)
  expect(lib.deleteComposition(first)).toMatch(/quota/)
  quota.mockRestore()
  expect(lib.compositions()).toBe(before)
  expect(disk.text).toBe(text)
  const renamed = lib.saveComposition({ ...draft, name: 'B' }, first) as Composition
  expect(renamed.id).toBe(first.id)
  const copy = lib.saveComposition(renamed, null) as Composition
  expect(copy.id).not.toBe(first.id)
  expect(copy.fragments[0]).not.toBe(renamed.fragments[0])
  expect(typeof lib.saveComposition(first, first)).toBe('string')
  expect(lib.deleteComposition(first)).toBeTruthy()
  expect(lib.compositions()[0]).toBe(renamed)
  expect(specific).toHaveBeenCalledTimes(3)
  stop()
  expect(lib.deleteComposition(renamed)).toBeNull()
  expect(lib.deleteComposition(copy)).toBeNull()
  expect(specific).toHaveBeenCalledTimes(3)
  expect(generic).not.toHaveBeenCalled()
  expect(JSON.parse(disk.text).compositions).toEqual([])
})

test('SB-T12 corrupt sibling, invalid JSON and wrong shape block every POST but allow local marks and Sets', async () => {
  const item = { ...legacyEyes(), id: 'first' }
  const invalid = [item, { ...item, id: 'second', fragments: [{}] }]
  for (const key of ['local', 'json', 'null', 'mirror', 'bake'] as const) {
    const disk = { text: JSON.stringify({ compositions: key === 'mirror' ? invalid : [] }) }
    const original = disk.text
    const b = browser(disk, { compositions: key === 'bake' ? invalid : [item] })
    const raw = { local: JSON.stringify(invalid), json: '[', null: 'null', mirror: JSON.stringify([item]), bake: undefined }[key]
    if (raw) b.kv.set('vjw.compositions', raw)
    const lib = await loaded(b)
    expect(lib.ready()).toBe(true)
    expect(lib.compositionError()).toMatch(key === 'mirror' ? /scene-marks.*Сцена 2/ : key === 'bake' ? /Сборка/ : /vjw.compositions/)
    expect(lib.compositions()).toEqual(key === 'bake' ? [] : [item])
    expect(lib.saveComposition(item, null)).toBe(lib.compositionError())
    expect(lib.deleteComposition(item)).toBe(lib.compositionError())
    lib.mark('trash', 'u', true)
    expect(lib.setSets([])).toBeNull()
    expect(b.kv.get('vjw.trash')).toBe('["u"]')
    expect(b.kv.get('vjw.compositions')).toBe(raw)
    expect(disk.text).toBe(original)
  }
})

test('SB-T12 a missing field keeps local compositions, explicit empty clears them over baked defaults', async () => {
  const item = { ...legacyEyes(), id: 'saved' }
  const disk = { text: JSON.stringify({ stars: {} }) }
  const b = browser(disk, { compositions: [item] })
  b.kv.set('vjw.compositions', JSON.stringify([{ ...item, name: 'Local' }]))
  const lib = b.open()
  expect(lib.compositions()).toEqual([])
  await lib.load()
  expect(lib.compositions()[0].name).toBe('Local')
  disk.text = JSON.stringify({ stars: {}, compositions: [] })
  expect((await loaded(b)).compositions()).toEqual([])
  disk.text = '{}'
  expect((await loaded(b)).compositions()).toEqual([])
  expect(JSON.parse(disk.text).compositions).toEqual([])
})
