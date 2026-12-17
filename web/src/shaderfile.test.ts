import { describe, expect, test } from 'vitest'
// @ts-expect-error -- a plain .mjs (the server copies one file), so no types: its exports are `any` here
import { CALL_MAX as RELAY_CALL_MAX, RESULT_MAX as RELAY_RESULT_MAX } from '../../deploy/ai-relay.mjs'
import { CODE_MAX } from './doc'
import { toyErrors } from './fx/glsl'
import { aiSettings, answerAsk, BUSY, CALL_MAX, CALLS, checkExport, checkPush, countLoss, heldNote, localOrigin, losses, newRoom, PARKED, PARKED_PUT, PAUSED, PAUSED_WRITE, readShader, renderStats, RESULT_MAX, roomCode, safeName, SHADER_MAX, staleBase, STILL_TOO_LARGE, TOO_LARGE, writeShader } from './shaderfile'

const CODE = 'void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n    fragColor = vec4(0.5);\n}\n'
/** The fake editor's version 2: a scene with one toy layer. */
const TWO = { v: 1, name: 'two', layers: [{ gen: { ref: 'toy/a', code: CODE } }] }
/** The fake editor's stats (plan 10.5): a push's, a state's and an export's answer holds them, with rev 7. */
const S = renderStats({ fps: 60, gpuMs: 1.234, jsMs: 0.5, scale: 1, late: 0, limited: 0, points: 0, losses: 0 })
const PNG = 'data:image/png;base64,AAAA'

describe('safeName', () => {
  test('keeps [A-Za-z0-9 _-] only: no dots, slashes or anything that leaves the folder', () => {
    expect(safeName('Neon tunnel_v2-b')).toBe('Neon tunnel_v2-b')
    expect(safeName('../../etc/passwd')).toBe('etcpasswd')
    expect(safeName('a/b\\c.glsl')).toBe('abcglsl')
    expect(safeName('  Неон  tunnel \n x ')).toBe('tunnel x') // Cyrillic is dropped, spaces squeezed
    expect(safeName('Неон')).toBe('')
    expect(safeName('x'.repeat(100))).toHaveLength(64)
  })
})

describe('writeShader / readShader', () => {
  const meta = { name: 'Neon tunnel', author: 'AI' as const, date: '2026-11-20T14:03:00.000Z', source: 'Toy plasma' }

  test('the header round-trips with the code as it was', () => {
    const file = writeShader(CODE, meta)
    expect(file.split('\n').slice(0, 6)).toEqual(['// VeeJay Wizard shader', '// Name: Neon tunnel', '// Author: AI', '// Date: 2026-11-20T14:03:00.000Z', '// Source: Toy plasma', ''])
    expect(readShader(file)).toEqual({ code: CODE, meta: { name: 'Neon tunnel', author: 'AI', date: '2026-11-20T14:03:00.000Z', source: 'Toy plasma' } })
  })

  test('no source, no Source line; a re-export of an import keeps one header', () => {
    const file = writeShader(CODE, { ...meta, source: undefined })
    expect(file).not.toContain('Source')
    const again = writeShader(file, { ...meta, author: 'user' })
    expect(again.match(/VeeJay Wizard shader/g)).toHaveLength(1)
    expect(readShader(again)).toEqual({ code: CODE, meta: { name: 'Neon tunnel', author: 'user', date: meta.date, source: 'Toy plasma' } })
  })

  test('a field stays on its line: a newline in a name cannot add code', () => {
    const file = writeShader(CODE, { ...meta, name: 'a\n}\nvoid evil() {' })
    expect(readShader(file).code).toBe(CODE)
    expect(readShader(file).meta.name).toBe('a } void evil() {')
  })

  test('a file without our header is all code; CRLF reads as LF', () => {
    expect(readShader(CODE)).toEqual({ code: CODE, meta: {} })
    expect(readShader('// VeeJay Wizard shader\n// not a field\n\nx')).toEqual({ code: '// VeeJay Wizard shader\n// not a field\n\nx', meta: {} })
    expect(readShader(writeShader(CODE, meta).replace(/\n/g, '\r\n')).code).toBe(CODE)
  })
})

describe('the AI channel checks (vite.config.ts)', () => {
  test('the code limit is a toy code limit (doc.ts)', () => expect(SHADER_MAX).toBe(CODE_MAX))

  test('push: a JSON object with GLSL text of 1 to SHADER_MAX chars, an optional string name', () => {
    expect(checkPush({ code: CODE })).toEqual({ code: CODE, name: undefined })
    expect(checkPush({ code: CODE, name: 'x' })).toEqual({ code: CODE, name: 'x' })
    expect(checkPush({ code: 'x'.repeat(SHADER_MAX) })).not.toBeTypeOf('string')
    expect(checkPush({ code: 'x'.repeat(SHADER_MAX + 1) })).toBe(`code: ${SHADER_MAX + 1} chars, at most ${SHADER_MAX}`)
    for (const bad of [null, [], 'code', 42, {}, { code: '' }, { code: '  \n' }, { code: 1 }, { code: CODE, name: 3 }]) expect(checkPush(bad)).toBeTypeOf('string')
    expect(checkPush({ code: 'void main() {}\0' })).toBe('code: not plain text (control characters)')
    expect(checkPush({ code: '\tx\r\n' })).not.toBeTypeOf('string')
  })

  test('export: a name that keeps a letter or digit; overwrite only when true', () => {
    expect(checkExport({ name: ' Neon/../tunnel ' })).toEqual({ name: 'Neon/../tunnel', file: 'Neontunnel', overwrite: false })
    expect(checkExport({ name: 'a', overwrite: true })).toEqual({ name: 'a', file: 'a', overwrite: true })
    expect(checkExport({ name: 'a', overwrite: 'yes' })).toMatchObject({ overwrite: false })
    for (const bad of [null, { name: '' }, { name: '../..' }, { name: 'Неон' }, { name: 5 }]) expect(checkExport(bad)).toBeTypeOf('string')
  })

  test('origin: none (a CLI) or this machine; another site is refused', () => {
    for (const ok of [undefined, 'http://localhost:5173', 'http://127.0.0.1:5177', 'http://[::1]:5173', 'https://localhost']) expect(localOrigin(ok)).toBe(true)
    for (const no of ['https://evil.com', 'http://localhost.evil.com', 'http://evil.com/?http://localhost:5173', 'null', '']) expect(localOrigin(no)).toBe(false)
  })
})

describe('answerAsk: the open editor answers the dev server and the remote relay alike', () => {
  /** A fake editor: what it was asked, in order. */
  const editor = () => {
    const did: unknown[][] = []
    return {
      did,
      worldAt: () => false,
      contract: async () => (did.push(['contract']), { ok: true, v: 1 }),
      get: () => (did.push(['scene.get']), { ok: true, rev: 7 }),
      check: async (scene: unknown) => (did.push(['scene.check', scene]), { ok: true, errors: [], warnings: [] }),
      state: () => (did.push(['state']), { ok: true, code: CODE }),
      push: async (code: string, name?: string) => (did.push(['push', code, name]), { ok: true, status: 'Playing' }),
      export: (name: string) => (did.push(['export', name]), { ok: true, file: `${name}.glsl` }),
      paused: () => false,
      parked: async (): Promise<(string | undefined)[]> => [],
      rev: () => 7,
      busy: () => false,
      put: async (scene: unknown, base: number, still: boolean) => (did.push(['scene.put', scene, base, still]), { ok: true, rev: 8 }),
      open: async (sceneId: string) => (did.push(['scene.open', sceneId]), { ok: true, rev: 8 }),
      save: async (name: string | undefined, asNew: boolean) => (did.push(['scene.save', name, asNew]), { ok: true, sceneId: 'u-1' }),
      list: async () => (did.push(['scene.list']), { ok: true, scenes: [] }),
      versionSave: async (note?: string) => (did.push(['version.save', note]), { ok: true, n: 3 }),
      versions: async () => (did.push(['version.list']), { ok: true, versions: [] }),
      version: async (n: number) => (did.push(['version', n]), n === 2 ? TWO : undefined),
      stats: () => S,
      still: async (layer?: number, pass?: string) => (did.push(['still', layer, pass]), { ok: true, png: PNG }),
    }
  }

  test('each ask to its handler, the answer under its id', async () => {
    const ed = editor()
    expect(await answerAsk({ id: 1, what: 'state' }, ed)).toEqual({ id: 1, ok: true, code: CODE, stats: S, rev: 7 })
    expect(await answerAsk({ id: 2, what: 'push', code: CODE, name: 'Rings' }, ed)).toEqual({ id: 2, ok: true, status: 'Playing', warnings: [], stats: S, rev: 7 })
    expect(await answerAsk({ id: 3, what: 'export', name: ' Neon tunnel ', overwrite: true }, ed)).toEqual({ id: 3, ok: true, file: 'Neon tunnel.glsl', stats: S, rev: 7 })
    expect(ed.did).toEqual([['state'], ['push', CODE, 'Rings'], ['export', 'Neon tunnel']])
  })

  test('a bad ask answers its error under its id and runs nothing; a handler that throws still answers', async () => {
    const ed = editor()
    expect(await answerAsk({ id: 4, what: 'push', code: '' }, ed)).toEqual({ id: 4, ok: false, error: 'code: not a non-empty string' })
    expect(await answerAsk({ id: 5, what: 'push', code: 'x'.repeat(SHADER_MAX + 1) }, ed)).toMatchObject({ id: 5, ok: false })
    expect(await answerAsk({ id: 6, what: 'export', name: '../..' }, ed)).toMatchObject({ id: 6, ok: false })
    expect(await answerAsk({ id: 7, what: 'eval' }, ed)).toEqual({ id: 7, ok: false, error: 'what: contract, scene.get, scene.check, scene.put, scene.open, scene.save, scene.list, version.save, version.list, version.restore, stats, still, push, state or export, not eval' })
    expect(await answerAsk('not an ask', ed)).toMatchObject({ ok: false })
    expect(ed.did).toEqual([])
    const boom = () => {
      throw new Error('boom')
    }
    expect(await answerAsk({ id: 8, what: 'state' }, { ...ed, state: boom })).toEqual({ id: 8, ok: false, error: 'Error: boom' })
    expect(await answerAsk({ id: 9, what: 'push', code: CODE }, { ...ed, push: async () => boom() })).toEqual({ id: 9, ok: false, error: 'Error: boom' })
  })

  test('T-ASK1 a push whose code holds "// @bufer A": ok, and one warning with its line (C7: a near-miss never blocks)', async () => {
    const r = await answerAsk({ id: 10, what: 'push', code: `// rings\n// @bufer A\n${CODE}` }, editor())
    expect(r).toMatchObject({ id: 10, ok: true, status: 'Playing' })
    expect(r.warnings).toEqual([{ line: 2, msg: expect.stringContaining('the form is "// @buffer A-D [WxH [f32]]"') }])
  })

  test('T-ASK1b an error answer carries its pass: an error on line 3 of buffer B reads { pass: B, line: 3 }', async () => {
    const code = ['// @buffer B', 'void mainImage(out vec4 c, in vec2 p) {', '  c = nope;', '}', '// @image', '// @channel0 B', CODE].join('\n')
    const log = "ERROR: B:3: 'nope' : undeclared identifier" // live.ts toyLog: the pass where GL writes the source string
    const push = async (c: string) => ({ ok: false, errors: toyErrors(log, c.split('\n').length), status: 'The last good shader keeps playing.' }) // Shader.tsx's
    expect(await answerAsk({ id: 11, what: 'push', code }, { ...editor(), push })).toEqual({
      id: 11, ok: false, errors: [{ pass: 'B', line: 3, msg: "'nope' : undeclared identifier" }], warnings: [], status: 'The last good shader keeps playing.', stats: S, rev: 7,
    })
  })

  // Stage S (design C3 rule 5): after a GPU loss.
  const OTHER = CODE.replace('0.5', '0.6')

  test('T-S5a paused: a push is refused and never reaches the field (the draft unchanged); state and export still answer', async () => {
    const ed = editor()
    const held = { ...ed, paused: () => true, parked: async () => [] }
    expect(await answerAsk({ id: 20, what: 'push', code: OTHER, name: 'Retry' }, held)).toEqual({ id: 20, ok: false, error: PAUSED })
    expect(PAUSED).toBe('paused after a GPU loss')
    expect(ed.did).toEqual([])
    expect(await answerAsk({ id: 21, what: 'state' }, held)).toMatchObject({ id: 21, ok: true })
    expect(await answerAsk({ id: 22, what: 'export', name: 'x' }, held)).toMatchObject({ id: 22, ok: true })
  })

  test('T-S5b confirmed: a parked draft\'s code is still refused, another code is accepted', async () => {
    const ed = editor()
    let paused = true
    const held = { ...ed, paused: () => paused, parked: async () => [undefined, CODE] } // a draft with no Shadertoy has no code
    expect(await answerAsk({ id: 23, what: 'push', code: CODE }, held)).toMatchObject({ ok: false, error: PAUSED })
    paused = false // the notice's confirm
    expect(await answerAsk({ id: 24, what: 'push', code: CODE }, held)).toEqual({ id: 24, ok: false, error: PARKED })
    expect(await answerAsk({ id: 25, what: 'push', code: OTHER }, held)).toEqual({ id: 25, ok: true, status: 'Playing', warnings: [], stats: S, rev: 7 })
    expect(ed.did).toEqual([['push', OTHER, undefined]])
  })

  test('T-ASK2 the whitelist: each call of CALLS reaches its own handler with its fields; any other what lists them and runs nothing; paused, the read-only calls still answer', async () => {
    expect(CALLS).toEqual(['contract', 'scene.get', 'scene.check', 'scene.put', 'scene.open', 'scene.save', 'scene.list', 'version.save', 'version.list', 'version.restore', 'stats', 'still', 'push', 'state', 'export'])
    const ed = editor(), scene = { v: 1, layers: [] }
    expect(await answerAsk({ id: 30, what: 'contract', scene }, ed)).toEqual({ id: 30, ok: true, v: 1 })
    expect(await answerAsk({ id: 31, what: 'scene.get' }, ed)).toEqual({ id: 31, ok: true, rev: 7 })
    expect(await answerAsk({ id: 32, what: 'scene.check', scene }, ed)).toEqual({ id: 32, ok: true, errors: [], warnings: [] })
    expect(await answerAsk({ id: 33, what: 'scene.check' }, ed)).toMatchObject({ id: 33 }) // checkScene answers a missing scene (at: scene)
    expect(ed.did).toEqual([['contract'], ['scene.get'], ['scene.check', scene], ['scene.check', undefined]])
    const list = 'what: contract, scene.get, scene.check, scene.put, scene.open, scene.save, scene.list, version.save, version.list, version.restore, stats, still, push, state or export'
    for (const what of ['scene.delete', 'Contract', 'scene', '__proto__', 'toString', 7, null, undefined]) expect(await answerAsk({ id: 34, what }, ed)).toEqual({ id: 34, ok: false, error: `${list}, not ${String(what)}` })
    expect(ed.did).toHaveLength(4)
    const paused = { ...editor(), paused: () => true }
    for (const what of ['contract', 'scene.get', 'scene.check', 'scene.list', 'version.list', 'state', 'stats', 'still']) expect(await answerAsk({ id: 35, what }, paused)).toMatchObject({ id: 35, ok: true })
    expect(await answerAsk({ id: 36, what: 'push', code: CODE }, paused)).toEqual({ id: 36, ok: false, error: PAUSED })
    expect(paused.did.map(([w]) => w)).toEqual(['contract', 'scene.get', 'scene.check', 'scene.list', 'version.list', 'state', 'still'])
  })

  test('T-C5c a write with a stale or missing base is refused with the current rev and reaches nothing (the draft unchanged); with rev it goes through, the scene id as sceneId', async () => {
    const ed = editor(), scene = { v: 1 }
    for (const what of ['scene.put', 'scene.open', 'scene.save', 'version.save', 'version.restore']) {
      const stale = await answerAsk({ id: 50, what, scene, sceneId: 'u-2', n: 2, base: 6 }, ed)
      expect(stale).toEqual({ id: 50, ok: false, rev: 7, error: expect.stringContaining('the draft changed since rev 6 (now 7') })
      expect(stale.error).toMatch(/read scene\.get and retry$/)
      for (const base of [undefined, '7', null, { rev: 7 }]) expect(await answerAsk({ id: 51, what, scene, sceneId: 'u-2', n: 2, base }, ed)).toEqual({ id: 51, ok: false, rev: 7, error: expect.stringContaining('changed since rev') })
    }
    expect(staleBase(7, 7)).toBeNull()
    expect(ed.did).toEqual([])
    expect(await answerAsk({ id: 52, what: 'scene.put', scene, base: 7 }, ed)).toEqual({ id: 52, ok: true, rev: 8 })
    expect(await answerAsk({ id: 53, what: 'scene.put', scene, base: 7, still: false }, ed)).toMatchObject({ ok: true })
    expect(await answerAsk({ id: 54, what: 'scene.open', sceneId: 'u-2', base: 7 }, ed)).toMatchObject({ id: 54, ok: true })
    expect(await answerAsk({ id: 55, what: 'scene.save', base: 7, name: ' Neon\nrain ' }, ed)).toEqual({ id: 55, ok: true, sceneId: 'u-1' }) // the ask's id stays the transport's
    expect(await answerAsk({ id: 56, what: 'scene.save', base: 7, as: 'new' }, ed)).toMatchObject({ ok: true })
    expect(ed.did).toEqual([['scene.put', scene, 7, true], ['scene.put', scene, 7, false], ['scene.open', 'u-2'], ['scene.save', 'Neon rain', false], ['scene.save', undefined, true]])
    // fields: each wrong one says what it takes, and nothing runs
    expect(await answerAsk({ id: 57, what: 'scene.open', base: 7 }, ed)).toEqual({ id: 57, ok: false, error: 'sceneId: the id of a scene from scene.list' })
    expect(await answerAsk({ id: 58, what: 'scene.put', scene, base: 7, still: 'no' }, ed)).toMatchObject({ ok: false, error: expect.stringContaining('still: true or false') })
    expect(await answerAsk({ id: 59, what: 'scene.save', base: 7, name: ' ' }, ed)).toMatchObject({ ok: false, error: expect.stringContaining('name:') })
    expect(await answerAsk({ id: 60, what: 'scene.save', base: 7, as: 'over' }, ed)).toMatchObject({ ok: false, error: expect.stringContaining("as: 'new'") })
    expect(ed.did).toHaveLength(5)
  })

  test('the version calls (plan 10.4): version.save passes its note as one line and answers n, version.list only reads, version.restore puts the version\'s scene as scene.put does; a wrong or unknown n, a bad note or a parked code runs nothing', async () => {
    const ed = editor()
    expect(await answerAsk({ id: 70, what: 'version.save', base: 7, note: ' before\nthe drop ' }, ed)).toEqual({ id: 70, ok: true, n: 3 })
    expect(await answerAsk({ id: 71, what: 'version.save', base: 7 }, ed)).toEqual({ id: 71, ok: true, n: 3 })
    expect(await answerAsk({ id: 72, what: 'version.list' }, ed)).toEqual({ id: 72, ok: true, versions: [] })
    expect(await answerAsk({ id: 73, what: 'version.restore', n: 2, base: 7 }, ed)).toEqual({ id: 73, ok: true, rev: 8 })
    expect(await answerAsk({ id: 74, what: 'version.restore', n: 2, base: 7, still: false }, ed)).toMatchObject({ ok: true })
    expect(ed.did).toEqual([['version.save', 'before the drop'], ['version.save', undefined], ['version.list'], ['version', 2], ['scene.put', TWO, 7, true], ['version', 2], ['scene.put', TWO, 7, false]])
    expect(await answerAsk({ id: 75, what: 'version.save', base: 7, note: 7 }, ed)).toEqual({ id: 75, ok: false, error: 'note: a string, or none' })
    for (const n of [undefined, '2', 1.5]) expect(await answerAsk({ id: 76, what: 'version.restore', n, base: 7 }, ed)).toEqual({ id: 76, ok: false, error: 'n: a version number from version.list' })
    expect(await answerAsk({ id: 77, what: 'version.restore', n: 9, base: 7 }, ed)).toEqual({ id: 77, ok: false, error: 'no version 9 of this draft: take an n from version.list', rev: 7 })
    expect(await answerAsk({ id: 78, what: 'version.restore', n: 2, base: 7 }, { ...ed, parked: async () => [CODE] })).toEqual({ id: 78, ok: false, error: PARKED_PUT, rev: 7 })
    expect(ed.did.slice(7)).toEqual([['version', 9], ['version', 2]])
  })

  test('T-PAUSE2 paused after a GPU loss: a put (an open, a save) is refused with what ends the pause, and reaches nothing; the user typing in G refuses it too; a parked code is refused once resumed', async () => {
    const ed = editor(), scene = { v: 1, layers: [{ gen: { ref: 'toy/a', code: CODE } }] }
    const paused = { ...ed, paused: () => true }
    for (const what of ['scene.put', 'scene.open', 'scene.save', 'version.save', 'version.restore']) expect(await answerAsk({ id: 61, what, scene, sceneId: 'u-2', n: 2, base: 7 }, paused)).toEqual({ id: 61, ok: false, error: PAUSED_WRITE })
    expect(PAUSED_WRITE).toMatch(/^paused after a GPU loss: .*OK, resume remote AI/)
    expect(await answerAsk({ id: 62, what: 'scene.put', scene, base: 7 }, { ...ed, busy: () => true })).toEqual({ id: 62, ok: false, error: BUSY, rev: 7 })
    expect(await answerAsk({ id: 63, what: 'scene.put', scene, base: 7 }, { ...ed, parked: async () => [CODE] })).toEqual({ id: 63, ok: false, error: PARKED_PUT, rev: 7 })
    expect(ed.did).toEqual([])
  })

  test('heldNote: G says why a write was held after a GPU loss (backlog L71); any other answer, none', () => {
    expect(heldNote({ ok: false, error: PAUSED })).toBe('Remote AI paused after a GPU loss: press OK on the notice')
    expect(heldNote({ ok: false, error: PAUSED_WRITE })).toBe('Remote AI paused after a GPU loss: press OK on the notice')
    expect(heldNote({ ok: false, error: PARKED })).toBe(`Remote AI: ${PARKED}`)
    expect(heldNote({ ok: false, error: PARKED_PUT, rev: 7 })).toBe(`Remote AI: ${PARKED_PUT}`)
    expect(heldNote({ ok: false, error: BUSY })).toBeNull()
    expect(heldNote({ ok: true })).toBeNull()
  })

  test('T-ASK3 the size rule: an answer above RESULT_MAX bytes as sent (JSON, UTF-8) is "the answer is too large" under its id; at RESULT_MAX it goes as it is; one with a still goes without it first, with a warning (plan 10.5)', async () => {
    expect(RESULT_MAX).toBe(RELAY_RESULT_MAX) // the relay's caps, which the page cannot import
    expect(CALL_MAX).toBe(RELAY_CALL_MAX)
    expect(TOO_LARGE).toBe('the answer is too large')
    const sized = (code: string) => ({ ...editor(), state: () => ({ ok: true, code }) })
    const head = JSON.stringify(await answerAsk({ id: 40, what: 'state' }, sized(''))).length
    const fits = 'x'.repeat(RESULT_MAX - head)
    expect(await answerAsk({ id: 40, what: 'state' }, sized(fits))).toEqual({ ok: true, code: fits, stats: S, rev: 7, id: 40 })
    expect(await answerAsk({ id: 40, what: 'state' }, sized(`${fits}x`))).toEqual({ ok: false, error: TOO_LARGE, id: 40 })
    const wide = 'é'.repeat(Math.ceil((RESULT_MAX - head + 1) / 2)) // fewer chars than RESULT_MAX, 2 bytes each
    expect(await answerAsk({ id: 40, what: 'state' }, sized(wide))).toEqual({ ok: false, error: TOO_LARGE, id: 40 })
    // a push, a put (a version restore is one), a still: the answer goes on without its png, so the AI learns it played
    const png = `data:image/png;base64,${'A'.repeat(RESULT_MAX)}`, warned = { msg: STILL_TOO_LARGE }
    expect(STILL_TOO_LARGE).toBe('the still was too large to send')
    expect(await answerAsk({ id: 41, what: 'push', code: CODE }, { ...editor(), push: async () => ({ ok: true, status: 'Playing', png }) })).toEqual({ ok: true, status: 'Playing', warnings: [warned], stats: S, rev: 7, id: 41 })
    expect(await answerAsk({ id: 42, what: 'scene.put', scene: TWO, base: 7 }, { ...editor(), put: async () => ({ ok: true, rev: 8, warnings: [{ msg: 'w' }], png }) })).toEqual({ ok: true, rev: 8, warnings: [{ msg: 'w' }, warned], id: 42 })
    expect(await answerAsk({ id: 43, what: 'still', layer: 0 }, { ...editor(), still: async () => ({ ok: true, png, layer: 0 }) })).toEqual({ ok: true, layer: 0, warnings: [warned], id: 43 })
    expect(await answerAsk({ id: 44, what: 'push', code: CODE }, { ...editor(), push: async () => ({ ok: true, status: 'x'.repeat(RESULT_MAX), png }) })).toEqual({ ok: false, error: TOO_LARGE, id: 44 }) // too large without it too
  })

  test('T-STATS1 stats: fps, gpuMs, jsMs, scale, late, limited, points, losses; gpuMs is null without a GPU timer, never 0', async () => {
    const n = { fps: 60, jsMs: 1.234, scale: 0.8549, late: 2, limited: 0.05, points: 131072, losses: 1 }
    expect(renderStats(n)).toEqual({ fps: 60, gpuMs: null, jsMs: 1.23, scale: 0.85, late: 2, limited: 0.05, points: 131072, losses: 1 })
    expect(renderStats({ ...n, gpuMs: undefined }).gpuMs).toBeNull()
    for (const ms of [0, 0.001, 0.0049]) expect(renderStats({ ...n, gpuMs: ms }).gpuMs).toBe(0.01) // a timer that read ≈ 0: never 0
    expect(renderStats({ ...n, gpuMs: 3.456 }).gpuMs).toBe(3.46)
    const ed = editor()
    expect(Object.keys(S).sort()).toEqual(['fps', 'gpuMs', 'jsMs', 'late', 'limited', 'losses', 'points', 'scale'])
    expect(await answerAsk({ id: 80, what: 'stats' }, ed)).toEqual({ id: 80, ok: true, ...S })
    expect(ed.did).toEqual([])
  })

  test('still (plan 10.5): the stage, layer i alone, or buffer A-D (of the layer G edits by default); a wrong layer or pass runs nothing. push takes a layer (7.4\'s target)', async () => {
    const ed = editor()
    expect(await answerAsk({ id: 81, what: 'still' }, ed)).toEqual({ id: 81, ok: true, png: PNG })
    expect(await answerAsk({ id: 82, what: 'still', layer: 1, pass: 'A' }, ed)).toMatchObject({ id: 82, ok: true })
    expect(await answerAsk({ id: 83, what: 'still', pass: 'D' }, ed)).toMatchObject({ id: 83, ok: true })
    expect(ed.did).toEqual([['still', undefined, undefined], ['still', 1, 'A'], ['still', undefined, 'D']])
    for (const layer of [-1, 1.5, '1', null]) expect(await answerAsk({ id: 84, what: 'still', layer }, ed)).toEqual({ id: 84, ok: false, error: expect.stringMatching(/^layer: a layer index from 0/) })
    for (const pass of ['E', 'a', 'AB', '', 1, ['A'], null]) expect(await answerAsk({ id: 85, what: 'still', pass }, ed)).toEqual({ id: 85, ok: false, error: 'pass: a buffer A, B, C or D, or none' })
    expect(ed.did).toHaveLength(3)
    expect(checkPush({ code: CODE, layer: 2 })).toEqual({ code: CODE, layer: 2 })
    for (const layer of [-1, 0.5, '2', null]) expect(checkPush({ code: CODE, layer })).toMatch(/^layer: a layer index from 0/)
    let got: unknown[] = []
    const at = { ...editor(), push: async (code: string, name?: string, layer?: number) => ((got = [code, name, layer]), { ok: true, status: 'Playing' }) }
    expect(await answerAsk({ id: 86, what: 'push', code: CODE, layer: 1 }, at)).toEqual({ id: 86, ok: true, status: 'Playing', warnings: [], stats: S, rev: 7 })
    expect(got).toEqual([CODE, undefined, 1])
    expect(await answerAsk({ id: 87, what: 'push', code: CODE, layer: '1' }, at)).toMatchObject({ id: 87, ok: false, error: expect.stringMatching(/^layer:/) })
  })

  test('plan 10.7: contract { refs: false } (id, name, kind) and { ref } (that one, in full), scene.list { mine }, push { still: false }; a wrong field runs nothing', async () => {
    const refs = [{ id: 'native/finish', name: 'Finish', kind: 'filter', inputs: [{ name: 'hit', type: 'float', flash: true }] }, { id: 'own/x', name: 'X', kind: 'generator', inputs: [] }]
    const lists: boolean[] = [], stills: boolean[] = []
    const ed = { ...editor(), contract: async () => ({ ok: true, v: 1, limits: { layers: 8 }, refs }), list: async (mine: boolean) => (lists.push(mine), { ok: true, scenes: [] }), push: async (_c: string, _n: string | undefined, _l: number | undefined, still: boolean) => (stills.push(still), { ok: true, status: 'Playing' }) }
    expect(await answerAsk({ id: 90, what: 'contract' }, ed)).toEqual({ id: 90, ok: true, v: 1, limits: { layers: 8 }, refs }) // the call's default: whole (the CLI's: refs false)
    expect(await answerAsk({ id: 91, what: 'contract', refs: false }, ed)).toEqual({ id: 91, ok: true, v: 1, limits: { layers: 8 }, refs: [{ id: 'native/finish', name: 'Finish', kind: 'filter' }, { id: 'own/x', name: 'X', kind: 'generator' }] })
    // 10.8: one ref is that ref and its slot only, no envelope
    expect(await answerAsk({ id: 92, what: 'contract', ref: 'native/finish' }, ed)).toEqual({ id: 92, ok: true, refs: [refs[0]], slot: 'post' })
    expect(await answerAsk({ id: 92, what: 'contract', ref: 'own/x' }, ed)).toEqual({ id: 92, ok: true, refs: [refs[1]], slot: 'gen' })
    expect(await answerAsk({ id: 93, what: 'contract', ref: 'own/nope' }, ed)).toEqual({ id: 93, ok: false, error: 'ref: no ref own/nope (contract with refs: false lists them)' })
    for (const bad of [{ refs: 'no' }, { refs: 0 }, { ref: 7 }, { ref: null }]) expect(await answerAsk({ id: 94, what: 'contract', ...bad }, ed)).toMatchObject({ id: 94, ok: false, error: expect.stringMatching(/^refs?: /) })
    await answerAsk({ id: 95, what: 'scene.list' }, ed)
    await answerAsk({ id: 96, what: 'scene.list', mine: true }, ed)
    expect(await answerAsk({ id: 97, what: 'scene.list', mine: 'yes' }, ed)).toEqual({ id: 97, ok: false, error: 'mine: true (no built-in scenes) or none' })
    expect(lists).toEqual([false, true])
    expect(await answerAsk({ id: 98, what: 'push', code: CODE, still: false }, ed)).toMatchObject({ id: 98, ok: true, status: 'Playing' })
    await answerAsk({ id: 99, what: 'push', code: CODE }, ed)
    expect(await answerAsk({ id: 100, what: 'push', code: CODE, still: 'no' }, ed)).toEqual({ id: 100, ok: false, error: 'still: true or false (default true)' })
    expect(stills).toEqual([false, true])
    expect(checkPush({ code: CODE, still: false })).toEqual({ code: CODE, still: false }) // the dev channel passes it on (vite.config.ts)
  })
})

test('T-U5 the loss counter: localStorage vjw.losses grows by 1 per loss, from 0 when missing or broken', () => {
  const m = new Map<string, string>()
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  expect([countLoss(s), countLoss(s), countLoss(s)]).toEqual([1, 2, 3])
  expect(m.get('vjw.losses')).toBe('3')
  m.set('vjw.losses', 'junk')
  expect(countLoss(s)).toBe(1)
  expect([losses(s), losses({ getItem: () => null })]).toEqual([1, 0]) // what stats shows (plan 10.5)
})

describe('the Remote AI room (Shader.tsx, deploy/ai-relay.mjs)', () => {
  test('roomCode: 1 to 16 of a–z 0–9, case folded and trimmed; anything else is null', () => {
    expect(['main', ' Ab12 ', 'x7k2p', 'z'.repeat(16)].map(roomCode)).toEqual(['main', 'ab12', 'x7k2p', 'z'.repeat(16)])
    for (const bad of ['', '  ', 'a b', 'a_b', 'a-b', '../x', 'ü', 'z'.repeat(17), 'a\nb']) expect(roomCode(bad), bad).toBeNull()
  })

  test('newRoom: 5 characters with no 0 o 1 i l, a valid code; rand picks them', () => {
    expect(newRoom(() => 0)).toBe('aaaaa')
    expect(newRoom(() => 0.9999)).toBe('99999')
    const seen = new Set(Array.from({ length: 200 }, () => newRoom()))
    expect(seen.size).toBeGreaterThan(190) // ≈ 29 M codes: two friends never draw one
    for (const r of seen) expect([r, roomCode(r)]).toEqual([expect.stringMatching(/^[a-hjkmnp-z2-9]{5}$/), r])
  })

  test('aiSettings: { token, room } as stored; a token without a room (before rooms) gets one; no token, no room yet', () => {
    const rand = () => 0.5 // 's' each (ROOM_ABC[15])
    expect(aiSettings('{"token":"abc","room":"Red"}', rand)).toEqual({ token: 'abc', room: 'red' })
    expect(aiSettings('0f3a9c', rand)).toEqual({ token: '0f3a9c', room: 'sssss' }) // the old vjw.ai: the token itself
    expect(aiSettings('123456', rand)).toEqual({ token: '123456', room: 'sssss' }) // a digits-only token parses as a number
    expect(aiSettings(null, rand)).toEqual({ token: '', room: '' }) // the first Connect makes it
    expect(aiSettings('{"token":"","room":""}', rand)).toEqual({ token: '', room: '' })
    expect(aiSettings('{"token":"abc","room":"a b"}', rand)).toEqual({ token: 'abc', room: 'sssss' })
    expect(aiSettings('{"room":"blue","token":7}', rand)).toEqual({ token: '', room: 'blue' })
  })
})
