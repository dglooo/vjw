import { expect, test, vi } from 'vitest'
import { aiName, handEdits, KEPT, LIMITED_WARN, playWarnings, saveTarget, scenePut, type PutTo } from './aisave'
import { SOURCE_IDS } from './bind'
import type { NodeDoc, SceneDoc } from './doc'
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
/** A library over an in-memory IndexedDB and localStorage (library.test.ts's browser()). */
function lib() {
  const rows = new Map<string, unknown>(), kv = new Map<string, string>()
  const db: Db = { all: async () => [...rows.values()], put: async (d) => rows.set(d.id, structuredClone(d)), del: async (id) => rows.delete(id) }
  return { rows, l: createLibrary(db, { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => void kv.set(k, v) }, () => {}) }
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

test('T-C10 an AI-saved scene is listed but out of the rotation: playlist() for view All with groups All, Ours and Mine holds none; its Rework view plays it', async () => {
  const { l } = lib()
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
  expect(l.playlist()).toContain('u-ai')
})

test('a put warns when the flash limiter held back more than 10 % of its frames, naming the fix; never about ms', () => {
  expect(LIMITED_WARN).toBe(0.1)
  expect(playWarnings(0.1)).toEqual([])
  expect(playWarnings(0.4)).toEqual([{ msg: expect.stringMatching(/^the flash limiter held back 40 % of frames: move the sound from light .* to shape/) }])
})
