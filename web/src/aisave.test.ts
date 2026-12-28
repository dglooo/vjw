import { expect, test, vi } from 'vitest'
import { createRing, RING, type RingStore, type Version } from './aidb'
import { aiName, aiSave, handEdits, KEPT, LIMITED_WARN, playWarnings, REPLACED, saveTarget, scenePut, versionSave, type PutTo, type Saves } from './aisave'
import { SOURCE_IDS } from './bind'
import type { NodeDoc, SceneDoc, SceneId } from './doc'
import { dirty, docs, newShader, nextScene, rev, setDoc, setValue } from './edit'
import { createLibrary, type Db } from './library'
import { staleBase } from './shaderfile'

// The natives, gl/finish and vs3/chain's GL half take the page's canvas + WebGL at import (library.test.ts's mocks)
vi.mock('./gl/engine', () => ({ fullscreenProgram: () => () => {}, program: () => ({}), renderTarget: () => ({ fit() {} }), gl: {} }))
vi.mock('butterchurn', () => ({ default: {} }))
vi.mock('./audio/input', () => ({ analyser: {}, ctx: {} }))
vi.mock('twgl.js', async (real: () => Promise<object>) => ({ ...(await real()), createTexture: () => ({}) }))

const MAIN = 'void mainImage(out vec4 c, in vec2 p) { c = vec4(0.5); }'
const layer = (code: string) => ({ gen: { ref: 'toy/t', code }, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 })
/** An AI's scene: two shader layers (a toy needs no catalog ref). */
const scene = (code = MAIN, over: object = {}) => ({ v: 1, id: 'ai-1', name: 'Neon rain', star: true, layers: [layer(MAIN), { ...layer(code), blend: 'add' }], ...over })
/** The page's compile (gl/live.ts checkToy), faked: a code with "nope" fails as GL logs it. */
const compile = async (n: NodeDoc) => {
  const i = n.code!.split('\n').findIndex((s) => s.includes('nope'))
  return i < 0 ? null : `ERROR: 0:${i + 1}: 'nope' : undeclared identifier`
}
/** scene.put's page side over edit.ts's real draft: `d` the draft, applied with edit.setDoc (live.ts panel.setDoc's doc half). */
const page = (d: SceneDoc, over: Partial<PutTo> = {}): PutTo => ({
  draft: () => docs.get(d.id) ?? d, rev, busy: () => false, known: { refs: new Map(), sources: SOURCE_IDS, size: [1920, 1080] }, compile,
  apply: (doc) => void setDoc(docs.get(d.id) ?? d, doc), ...over,
})
/** A library over an in-memory IndexedDB and localStorage (library.test.ts's browser()); `drop`: its delete's ring seam. */
function lib(drop?: (id: SceneId) => Promise<unknown>) {
  const rows = new Map<string, unknown>(), kv = new Map<string, string>()
  const db: Db = { all: async () => [...rows.values()], put: async (d) => rows.set(d.id, structuredClone(d)), del: async (id) => rows.delete(id) }
  return { rows, l: createLibrary(db, { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v) }, () => {}, undefined, undefined, undefined, drop) }
}
/** An in-memory `ring` store (aidb.ts RingStore): rows by id and n, each id's in n order. */
function ringStore(): RingStore {
  let rows: Version[] = []
  return {
    of: async (id) => rows.filter((v) => v.id === id).sort((a, b) => a.n - b.n).map((v) => structuredClone(v)),
    put: async (v) => void (rows = [...rows.filter((r) => r.id !== v.id || r.n !== v.n), structuredClone(v)]),
    del: async (id, n) => void (rows = rows.filter((r) => r.id !== id || (n !== undefined && r.n !== n))),
  }
}

test('T-PUT1 a put with an error leaves the draft and rev as they were; a good one is the draft under its id, star and created, rev + 1', async () => {
  const d = newShader(MAIN), r0 = rev(), before = structuredClone(docs.get(d.id))
  // a GLSL error: its node's code, line; a shape error: its path; a put whose base went stale meanwhile
  expect(await scenePut(scene(`${MAIN}\nfloat x = nope;`), r0, page(d))).toEqual({ ok: false, errors: [{ at: 'layers[1].gen.code', pass: 'image', line: 2, msg: "'nope' : undeclared identifier" }], warnings: [], rev: r0, status: KEPT })
  expect(await scenePut(scene(MAIN, { layers: [] }), r0, page(d))).toMatchObject({ ok: false, errors: [{ at: 'layers' }], rev: r0 })
  expect(docs.get(d.id)).toEqual(before)
  expect(rev()).toBe(r0)

  const r = await scenePut(scene(), r0, page(d))
  expect(r).toEqual({ ok: true, warnings: [], rev: r0 + 1 })
  const now = docs.get(d.id)!
  expect(now).toMatchObject({ id: d.id, name: 'Neon rain', star: false, layers: [{ gen: { code: MAIN } }, { blend: 'add' }] }) // the AI's star: true is not taken
  expect(now.ai).toBeUndefined()
  expect(dirty.has(d.id)).toBe(true)
  // the step's undo half (live.ts act() records setDoc's return as its inverse)
  setDoc(now, before!)
  expect(docs.get(d.id)).toEqual(before)

  // lead 2026-12-06: the rev is page-wide, so a scene change moves it; a base read on one scene never passes on another
  const r1 = rev()
  nextScene()
  expect(staleBase(r1, rev())).toContain(`changed since rev ${r1}`)
  expect(await scenePut(scene(), r1, page(d))).toMatchObject({ ok: false, error: expect.stringContaining('changed since rev'), rev: r1 + 1 })
})

test('T-C5c a put whose draft moved during its compile, or while the user types, changes nothing; scene.open is refused over unsaved hand edits', async () => {
  const d = newShader(MAIN), r0 = rev(), before = structuredClone(docs.get(d.id))
  const slow = async (n: NodeDoc) => (setValue(d, { layer: 0, node: 'layer' }, 'opacity', 0.5), compile(n)) // a hand edit lands mid-compile
  expect(await scenePut(scene(), r0, page(d, { compile: slow }))).toMatchObject({ ok: false, error: expect.stringContaining(`changed since rev ${r0}`), rev: r0 + 2 })
  const edited = structuredClone(docs.get(d.id))
  expect(await scenePut(scene(), rev(), page(d, { busy: () => true }))).toMatchObject({ ok: false, error: expect.stringContaining('typing') })
  expect(docs.get(d.id)).toEqual(edited)
  expect(before!.layers[0].opacity).toBe(1)

  // scene.open's rule (design C5 rule 4)
  const stored: SceneDoc = { ...structuredClone(before!), id: 'u-hand', name: 'Hand' }
  const s = { dirty: true, rev: 10, stored, undo: false }
  expect(handEdits({ ...stored, layers: [{ ...stored.layers[0], opacity: 0.5 }] }, s)).toBe(true) // a hand edit unsaved
  expect(handEdits(stored, s)).toBe(false) // edited and undone: as stored
  expect(handEdits({ ...stored, name: 'x' }, { ...s, dirty: false })).toBe(false) // saved
  expect(handEdits({ ...stored, name: 'x' }, { ...s, aiRev: 10 })).toBe(false) // the AI's own last write, nothing since
  expect(handEdits({ ...stored, name: 'x' }, { ...s, aiRev: 9 })).toBe(true) // a hand edit after it
  expect(handEdits(stored, { ...s, stored: undefined })).toBe(false) // a New draft untouched (dirty from birth)
  expect(handEdits(stored, { ...s, stored: undefined, undo: true })).toBe(true) // a New draft typed into
})

test('T-C5b a hand Save of an AI scene clears ai; the next AI save makes a new id and leaves the hand-saved scene as it was', async () => {
  const { rows, l } = lib()
  await l.load()
  const made = new Map<string, string>()
  const draft = { ...(scene() as unknown as SceneDoc), id: 'u-hand', star: false }
  await l.put(draft) // a hand-made scene
  const to = saveTarget(draft, l, made)
  expect(to).not.toBe('u-hand')
  await l.putAi({ ...draft, id: to, name: aiName(draft.name) })
  made.set(draft.id, to)
  expect(l.get(to)).toMatchObject({ ai: true, star: false, name: 'Neon rain (AI)' })
  expect(l.marks().rework.has(to)).toBe(true)
  expect(saveTarget(draft, l, made)).toBe(to) // made once per draft, while the copy is the AI's
  expect(saveTarget(l.get(to)!, l, made)).toBe(to) // the AI copy's own draft saves over it
  expect(saveTarget(draft, l, made, true)).not.toBe(to) // as: 'new'

  await l.put(l.get(to)!) // the user's Save of the AI scene
  expect(l.get(to)!.ai).toBeUndefined()
  const hand = JSON.stringify(rows.get(to))
  const next = saveTarget(l.get(to)!, l, made)
  expect([to, 'u-hand']).not.toContain(next)
  expect(saveTarget(draft, l, made)).not.toBe(to)
  await expect(l.putAi({ ...draft, id: to })).rejects.toThrow('saved by hand') // the library's own guard
  await expect(l.putAi({ ...draft, id: 'builtin:spectrum' })).rejects.toThrow()
  expect(JSON.stringify(rows.get(to))).toBe(hand)
  expect(l.get('u-hand')!.ai).toBeUndefined()
  expect(aiName('X (AI)')).toBe('X (AI)')
})

test('ROT T1/T2 a private AI copy cannot be reused, overwritten or versioned by a public save', async () => {
  const { rows, l } = lib(), ring = createRing(ringStore())
  await l.load()
  const draft = newShader(MAIN)
  const s: Saves = { lib: l, ring, made: new Map() }
  const to = await aiSave(draft, 'First', false, s)
  const before = structuredClone(rows.get(to))
  l.setRotation({ ...l.rotation(), privateIds: [to] })
  await expect(aiSave(draft, 'Second', false, s)).rejects.toThrow('not available')
  await expect(versionSave(draft, s)).rejects.toThrow('not available')
  expect(await ring.list(to)).toEqual([])
  expect(rows.get(to)).toEqual(before)
  expect(l.publicScenes().some(d => d.id === to)).toBe(false)
  expect(l.renderable(to)).toBe(true)
})

test('T-C10 an AI-saved scene is listed and stays out of every rotation even when browsing Rework', async () => {
  const { l } = lib()
  await l.load()
  await l.put({ ...(scene() as unknown as SceneDoc), id: 'u-mine', name: 'Mine', star: true })
  await l.putAi({ ...(scene() as unknown as SceneDoc), id: 'u-ai', name: 'Neon rain (AI)', star: true })
  expect(l.get('u-ai')).toMatchObject({ ai: true, star: false })
  for (const g of ['all', 'ours', 'mine'] as const) {
    l.setGroup(g)
    expect(l.playlist()).not.toContain('u-ai')
    expect(l.listed('all', g).map((d) => d.id)).toContain('u-ai')
  }
  expect(l.playlist()).toContain('u-mine') // group Mine: the hand-saved one rotates
  l.setView('rework')
  expect(l.listed().map(d => d.id)).toContain('u-ai')
  expect(l.playlist()).not.toContain('u-ai')
})

test('a put warns when the flash limiter held back more than 10 % of its frames, naming the fix; never about ms', () => {
  expect(LIMITED_WARN).toBe(0.1)
  expect(playWarnings(0.1)).toEqual([])
  expect(playWarnings(0.4)).toEqual([{ msg: expect.stringMatching(/^the flash limiter held back 40 % of frames: move the sound from light .* to shape/) }])
})

test('T-C5a scene.open S (hand-made), one scene.save, 20 version.save: S\'s stored document is byte-equal and in no ring; the saved scene has a new id; a save over it rings the AI document it replaces', async () => {
  const r = createRing(ringStore()), { rows, l } = lib(r.drop), s: Saves = { lib: l, ring: r, made: new Map() }
  await l.load()
  await l.put({ ...(scene() as unknown as SceneDoc), id: 'u-S', name: 'Hand', star: false })
  const before = JSON.stringify(rows.get('u-S'))
  const to = await aiSave(l.get('u-S')!, 'Hand', false, s) // scene.open S: its draft is the stored doc
  expect(to).not.toBe('u-S')
  expect(l.get(to)).toMatchObject({ ai: true, name: 'Hand (AI)' })
  // the draft of the copy (the editor moved there) or of S (the AI opened it again): both checkpoint into the copy's ring
  for (let i = 1; i <= 20; i++) expect(await versionSave(l.get(i % 2 ? to : 'u-S')!, s, `v${i}`)).toBe(i)
  expect(await aiSave(l.get(to)!, 'Hand', false, s)).toBe(to) // its stored AI doc goes in first: n 21, the oldest goes
  const vs = await r.list(to)
  expect(vs).toHaveLength(RING)
  expect(vs[0]).toEqual({ n: 2, name: 'Hand', note: 'v2' })
  expect(vs.at(-1)).toEqual({ n: 21, name: 'Hand (AI)', note: REPLACED })
  expect(JSON.stringify(rows.get('u-S'))).toBe(before)
  expect(await r.list('u-S')).toEqual([])
})

test('T-RING1 a ring keeps the newest 20 versions per id: the 21st save drops the oldest, the numbers go on, another id keeps its own', async () => {
  const r = createRing(ringStore()), d = scene() as unknown as SceneDoc
  expect(RING).toBe(20)
  for (let i = 1; i <= 21; i++) expect(await r.save('a', { ...d, name: `v${i}` }, i === 21 ? 'last' : undefined)).toBe(i)
  await r.save('b', d)
  const vs = await r.list('a')
  expect(vs.map((v) => v.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 2))
  expect(vs.at(-1)).toEqual({ n: 21, name: 'v21', note: 'last' })
  expect(await r.get('a', 1)).toBeUndefined()
  expect((await r.get('a', 2))?.name).toBe('v2')
  expect(await r.list('b')).toEqual([{ n: 1, name: 'Neon rain' }])
})

test('T-RING2 deleting a scene deletes its ring, no other; version.restore is a put of the version: one undo step, nothing saved', async () => {
  const r = createRing(ringStore()), { rows, l } = lib(r.drop), s: Saves = { lib: l, ring: r, made: new Map() }
  await l.load()
  for (const id of ['u-1', 'u-2']) {
    await l.putAi({ ...(scene() as unknown as SceneDoc), id })
    await r.save(id, l.get(id)!)
  }
  await l.del('u-1')
  expect(await r.list('u-1')).toEqual([])
  expect(await r.list('u-2')).toHaveLength(1)

  // a New draft: put A, version.save, put B, version.save; the save target is made once, before any save
  const d = newShader(MAIN)
  await scenePut(scene(MAIN, { name: 'A' }), rev(), page(d))
  const n1 = await versionSave(docs.get(d.id)!, s, 'A')
  await scenePut(scene(`${MAIN}\n// b`, { name: 'B' }), rev(), page(d))
  const n2 = await versionSave(docs.get(d.id)!, s)
  const to = s.made.get(d.id)!
  expect(await r.list(to)).toEqual([{ n: n1, name: 'A', note: 'A' }, { n: n2, name: 'B' }])
  const stored = JSON.stringify([...rows])
  // version.restore n1: shaderfile.ts sends the version's scene down scene.put's path
  const undo: SceneDoc[] = []
  expect(await scenePut(await r.get(to, n1), rev(), page(d, { apply: (doc) => void undo.push(setDoc(docs.get(d.id)!, doc)) }))).toMatchObject({ ok: true })
  expect(undo).toHaveLength(1) // one apply: one undo step (live.ts panel.setDoc)
  expect(docs.get(d.id)).toMatchObject({ id: d.id, name: 'A', layers: [{}, { gen: { code: MAIN } }] })
  setDoc(docs.get(d.id)!, undo[0]) // its undo
  expect(docs.get(d.id)).toMatchObject({ name: 'B', layers: [{}, { gen: { code: `${MAIN}\n// b` } }] })
  expect(JSON.stringify([...rows])).toBe(stored) // nothing saved
  // the first scene.save lands where the versions are; the New draft stays in memory (Save as's rule)
  expect(await aiSave(docs.get(d.id)!, 'B', false, s)).toBe(to)
  expect(await r.list(to)).toHaveLength(2)
  expect(docs.has(d.id)).toBe(true)
})

test('10.3 must-fix: an AI save that lands in another scene puts the draft\'s scene back to its stored doc, clean, so the user\'s Save there stores his scene, not the AI\'s', async () => {
  const { rows, l } = lib(), s: Saves = { lib: l, ring: createRing(ringStore()), made: new Map() }
  await l.load()
  await l.put({ ...(scene(MAIN, { layers: [layer(MAIN)] }) as unknown as SceneDoc), id: 'u-H', name: 'Hand', star: false })
  const row = JSON.stringify(rows.get('u-H'))
  // scene.open H, then the AI's put: H's draft holds the AI's scene, unsaved
  expect(await scenePut(scene(), rev(), page(l.get('u-H')!))).toMatchObject({ ok: true })
  expect(docs.get('u-H')).toMatchObject({ name: 'Neon rain', layers: [{}, { blend: 'add' }] })
  const to = await aiSave(docs.get('u-H')!, 'Neon rain', false, s)
  expect(l.get(to)).toMatchObject({ ai: true, name: 'Neon rain (AI)', layers: [{}, { blend: 'add' }] })
  // H's draft is its stored doc again (live.ts find: edit.ts docs first, then the library), and clean
  expect(docs.has('u-H')).toBe(false)
  expect(dirty.has('u-H')).toBe(false)
  // the user's Save of H later (live.ts save(): library.put of live(H).doc) stores his scene as it was
  await l.put(docs.get('u-H') ?? l.get('u-H')!)
  expect(JSON.stringify(rows.get('u-H'))).toBe(row)
})

test('10.8: a re-save over the draft\'s own AI scene answers rev + 1 and leaves the draft as stored: saved, ai, the new content', async () => {
  const { l } = lib(), s: Saves = { lib: l, ring: createRing(ringStore()), made: new Map() }
  await l.load()
  await l.putAi({ ...(scene() as unknown as SceneDoc), id: 'ai-X', name: 'Neon rain (AI)' }) // the first save's AI scene, open
  expect(await scenePut(scene(`${MAIN}\n// v2`), rev(), page(l.get('ai-X')!))).toMatchObject({ ok: true }) // the next put
  expect(dirty.has('ai-X')).toBe(true)
  const was = rev()
  expect(await aiSave(docs.get('ai-X')!, 'Neon rain', false, s)).toBe('ai-X')
  expect(rev()).toBe(was + 1)
  expect(docs.has('ai-X')).toBe(false) // live.ts find: the stored doc, ai and all
  expect(dirty.has('ai-X')).toBe(false) // scene.get: saved true
  expect(l.get('ai-X')).toMatchObject({ ai: true, name: 'Neon rain (AI)', layers: [{}, { gen: { code: `${MAIN}\n// v2` } }] })
})
