// The vjw-shader skill's CLI (deploy/skill/vjw-shader/scripts/vjw.mjs) on a fake fetch: its arguments, what it sends, and
// its error messages. Here, not beside the script: the gate (npm test) runs src/ only.
import { afterAll, beforeAll, expect, test } from 'vitest'
// @ts-expect-error -- a plain .mjs (the skill ships one script, no types), so its exports are `any` here
import { main, OLD_RELAY, USAGE } from '../../deploy/skill/vjw-shader/scripts/vjw.mjs'

// the app tsconfig has no node types (presets.test.ts): node:fs and node:os by name, typed by hand
interface Fs {
  mkdtempSync(prefix: string): string
  readFileSync(path: string): Uint8Array
  rmSync(path: string, opts: { recursive: true; force: true }): void
  writeFileSync(path: string, text: string): void
}
const ids = { fs: 'node:fs', os: 'node:os' }
const CODE = 'void mainImage(out vec4 fragColor, in vec2 fragCoord) { fragColor = vec4(1.0); }'
const SITE = 'https://example.test/vjw' // no default: the site's address comes from its owner (VJW_URL)
let fs: Fs
let dir = ''
let glsl = ''
beforeAll(async () => {
  fs = (await import(/* @vite-ignore */ ids.fs)) as Fs
  const { tmpdir } = (await import(/* @vite-ignore */ ids.os)) as { tmpdir(): string }
  dir = fs.mkdtempSync(`${tmpdir()}/vjw-skill-`)
  glsl = `${dir}/rings.glsl`
  fs.writeFileSync(glsl, CODE)
})
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

type Reply = Response | ((url: string, init: RequestInit) => Response)
/** One run on a fake fetch: `reply` answers every call (a function that throws = no network). `opts`: main's other
 *  options (`stills`). */
async function run(args: string[], reply: Reply = Response.json({ ok: true }), env: Record<string, string> = { VJW_URL: SITE, VJW_AI_TOKEN: 'tok-0123' }, opts = {}) {
  const lines: string[] = []
  const calls: { url: string; init: RequestInit }[] = []
  const fetch = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return typeof reply === 'function' ? reply(url, init) : reply
  }
  const code = await main(args, { env, fetch, log: (l: string) => lines.push(l), ...opts })
  return { code, out: lines.join('\n'), calls, body: calls[0] && JSON.parse(String(calls[0].init.body ?? 'null')) }
}

test('arguments: usage, the site, the token, the room, and what each command sends', async () => {
  for (const args of [[], ['push'], ['export'], ['list'], ['--no-still', 'push']]) expect(await run(args)).toMatchObject({ code: 2, out: USAGE, calls: [] })
  const noSite = 'error: set VJW_URL to the site address from the site owner (export VJW_URL=https://<host>/<path>)'
  for (const env of [{}, { VJW_AI_TOKEN: 'tok-0123', VJW_URL: ' ' }] as Record<string, string>[]) expect(await run(['state'], undefined, env)).toMatchObject({ code: 2, out: noSite, calls: [] })
  expect(await run(['guide'], undefined, {})).toMatchObject({ code: 2, out: noSite, calls: [] })
  expect(await run(['state'], undefined, { VJW_URL: SITE })).toMatchObject({ code: 2, out: expect.stringContaining('set VJW_AI_TOKEN'), calls: [] })

  const env = { VJW_AI_TOKEN: ' tok-0123\n', VJW_URL: 'https://example.test/site/', VJW_ROOM: ' x7k2p\n' }
  const push = await run(['push', glsl, '--no-still', 'Rings'], Response.json({ ok: true, errors: [], status: 'Playing' }), env)
  expect(push).toMatchObject({ code: 0, out: 'Playing', body: { code: CODE, name: 'Rings', still: false } })
  expect(push.calls[0].url).toBe('https://example.test/site/__ai/shader')
  expect(push.calls[0].init).toMatchObject({ method: 'POST', headers: { authorization: 'Bearer tok-0123', 'x-vjw-room': 'x7k2p', 'content-type': 'application/json' } })

  const shot = await run(['push', glsl], Response.json({ ok: true, errors: [], status: 'Playing', png: `data:image/png;base64,${btoa('a png')}` }))
  expect(shot.calls[0].url).toBe(`${SITE}/__ai/shader`)
  expect(shot.body).toEqual({ code: CODE }) // the still by default
  expect(shot.calls[0].init.headers).toMatchObject({ 'x-vjw-room': 'main' }) // no VJW_ROOM: main, the relay's room before rooms
  expect(shot.out).toBe(`Playing\nstill: ${dir}/rings.png`) // beside the shader, for the agent to open
  expect(new TextDecoder().decode(fs.readFileSync(`${dir}/rings.png`))).toBe('a png')
  expect((await run(['push', glsl, '--layer', '1'])).body).toEqual({ code: CODE, layer: 1 }) // plan 10.5: G's layer target
  for (const args of [['push', glsl, '--layer'], ['push', glsl, '--layer', '1.5']]) expect(await run(args)).toMatchObject({ code: 2, out: USAGE, calls: [] })

  const ex = await run(['export', 'Neon tunnel'], Response.json({ ok: true, file: 'Neon tunnel.glsl', status: "Downloaded in the user's browser" }))
  expect(ex).toMatchObject({ code: 0, out: "exported: Neon tunnel.glsl\nDownloaded in the user's browser", body: { name: 'Neon tunnel' } })
  const state = await run(['state'], Response.json({ ok: true, code: 'x', errors: [], author: 'user' }))
  expect([state.code, JSON.parse(state.out).author, state.calls[0].init.method]).toEqual([0, 'user', undefined])
  const guide = await run(['guide'], new Response('# AI shader guide'), { VJW_URL: SITE }) // public: no token needed, none sent
  expect(guide).toMatchObject({ code: 0, out: '# AI shader guide' })
  expect(guide.calls[0].init.headers).toEqual({})
})

test('--room <code>: over VJW_ROOM, anywhere in the line; without its code, usage', async () => {
  const env = { VJW_URL: SITE, VJW_AI_TOKEN: 'tok-0123', VJW_ROOM: 'red' }
  for (const args of [['state', '--room', 'blue2'], ['--room', ' blue2 ', 'state']]) expect((await run(args, undefined, env)).calls[0].init.headers).toMatchObject({ 'x-vjw-room': 'blue2' })
  expect((await run(['state'], undefined, env)).calls[0].init.headers).toMatchObject({ 'x-vjw-room': 'red' })
  const push = await run(['push', glsl, '--room', 'blue2', 'Rings', '--no-still'], Response.json({ ok: true, errors: [], status: 'Playing' }), env)
  expect(push).toMatchObject({ code: 0, out: 'Playing', body: { code: CODE, name: 'Rings', still: false } })
  expect(push.calls[0].init.headers).toMatchObject({ 'x-vjw-room': 'blue2' })
  expect(await run(['state', '--room'], undefined, env)).toMatchObject({ code: 2, out: USAGE, calls: [] })
})

test('errors: a wrong token, no editor, GLSL errors, a missing file, no network, not the relay', async () => {
  const refused = Response.json({ ok: false, error: 'a wrong or missing token: send Authorization: Bearer <token>' }, { status: 401 })
  expect(await run(['state'], refused)).toMatchObject({ code: 1, out: 'error: the server refused the token (401): check VJW_AI_TOKEN' })
  const none = 'no G editor open in room main: the user opens the site, presses Start, then G, then Remote AI → Connect; the room code beside Connect is the one to send'
  const hint = 'hint: ask the user for the room code beside Connect (site → Start → G → Remote AI), then run again with --room <code>'
  expect(await run(['push', glsl], Response.json({ ok: false, error: none }))).toMatchObject({ code: 1, out: `error: ${none}\n${hint}` })
  const bad = Response.json({ ok: false, errors: [{ line: 3, msg: "'x' : undeclared identifier" }], status: 'The last good shader keeps playing.' })
  expect(await run(['push', glsl], bad)).toMatchObject({ code: 1, out: "line 3: 'x' : undeclared identifier\nThe last good shader keeps playing." })
  expect(await run(['push', `${dir}/nope.glsl`])).toMatchObject({ code: 2, out: `error: cannot read ${dir}/nope.glsl (ENOENT)`, calls: [] })
  const offline = () => {
    throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } })
  }
  expect(await run(['state'], offline)).toMatchObject({ code: 1, out: `error: cannot reach ${SITE}/__ai/state (ENOTFOUND): check VJW_URL` })
  const html = new Response('<html>502</html>', { status: 502, statusText: 'Bad Gateway' })
  expect(await run(['export', 'x'], html)).toMatchObject({ code: 1, out: expect.stringMatching(/^error: HTTP 502 Bad Gateway from .*__ai\/export, not the relay/) })
})

/** A fake relay that answers each call by its `what`. */
const by = (answers: Record<string, object>) => (_: string, init: RequestInit) => Response.json(answers[JSON.parse(String(init.body)).what])
const sent = (r: { calls: { init: RequestInit }[] }) => r.calls.map((c) => JSON.parse(String(c.init.body)))

test('T-CLI1 a scene file\'s "code": "@file:<path>" is that file\'s text (relative to the scene file); a missing file is an error before any request', async () => {
  const FX = 'void mainImage(out vec4 o, in vec2 p) { o = texture(iChannel0, p / iResolution.xy); }'
  fs.writeFileSync(`${dir}/fx.glsl`, FX)
  const scene = (gen: string, fx: string) => ({ v: 1, id: 'u1', name: 'Rings', star: false, layers: [{ gen: { ref: 'toy/rings', code: gen }, fx: [{ ref: 'toy/fx', code: fx }], blend: 'normal', opacity: 1, speed: 1, res: 1 }], post: { ref: 'native/finish', code: 'kept' } })
  fs.writeFileSync(`${dir}/scene.json`, JSON.stringify(scene('@file:rings.glsl', `@file:${dir}/fx.glsl`)))
  for (const cmd of ['check', 'put']) {
    const r = await run(['scene', cmd, `${dir}/scene.json`, '--base', '7'])
    expect(sent(r)).toHaveLength(1)
    expect(r.body.scene).toEqual(scene(CODE, FX)) // the test's cwd is web/: rings.glsl is found beside the scene file
  }
  fs.writeFileSync(`${dir}/gone.json`, JSON.stringify(scene('@file:nope.glsl', 'x')))
  const gone = `error: cannot read ${dir}/nope.glsl (ENOENT), named by "@file:" in ${dir}/gone.json (a path relative to the scene file)`
  for (const cmd of ['check', 'put']) expect(await run(['scene', cmd, `${dir}/gone.json`])).toMatchObject({ code: 2, out: gone, calls: [] })
  expect(await run(['scene', 'put', `${dir}/none.json`])).toMatchObject({ code: 2, out: `error: cannot read ${dir}/none.json (ENOENT)`, calls: [] })
  fs.writeFileSync(`${dir}/broken.json`, '{ "v": 1,')
  expect(await run(['scene', 'check', `${dir}/broken.json`])).toMatchObject({ code: 2, out: expect.stringMatching(/^error: .*broken\.json is not JSON \(/), calls: [] })
})

test('T-CLI2 a scene command against a relay from before POST /__ai/call (its own 404): ask the site owner to redeploy the relay', async () => {
  expect(OLD_RELAY).toBe('the relay is older than this CLI (no POST /__ai/call, 404): ask the site owner to redeploy the relay')
  const old = () => Response.json({ ok: false, error: 'no POST /__ai/call: see GET /__ai/guide' }, { status: 404 })
  for (const args of [['contract'], ['scene', 'get'], ['scene', 'save'], ['stats']]) {
    const r = await run(args, old)
    expect(r).toMatchObject({ code: 1, out: `error: ${OLD_RELAY}` })
    expect(r.calls.map((c) => c.url)).toEqual([`${SITE}/__ai/call`]) // a write stops at its rev read
  }
  const nginx = () => new Response('<html>404</html>', { status: 404, statusText: 'Not Found' }) // not the relay at all
  expect(await run(['contract'], nginx)).toMatchObject({ code: 1, out: `error: HTTP 404 Not Found from ${SITE}/__ai/call, not the relay: check VJW_URL` })
})

test('scene commands: what each sends to POST /__ai/call; usage on a wrong word, flag or number', async () => {
  fs.writeFileSync(`${dir}/plain.json`, '{ "v": 1 }')
  const sends: [string[], object][] = [
    [['contract'], { what: 'contract', refs: false }], // plan 10.8: slim by default
    [['contract', '--full'], { what: 'contract' }],
    [['contract', 'native/finish'], { what: 'contract', ref: 'native/finish' }], // plan 10.7: one ref
    [['scene', 'check', `${dir}/plain.json`], { what: 'scene.check', scene: { v: 1 } }],
    [['scene', 'put', `${dir}/plain.json`, '--base', '3', '--no-still'], { what: 'scene.put', scene: { v: 1 }, still: false, base: 3 }],
    [['scene', 'get'], { what: 'scene.get' }],
    [['scene', 'save', 'Neon arch', '--new', '--base', '3'], { what: 'scene.save', name: 'Neon arch', as: 'new', base: 3 }],
    [['scene', 'list'], { what: 'scene.list' }],
    [['scene', 'list', '--mine'], { what: 'scene.list', mine: true }], // plan 10.7: no built-in
    [['scene', 'open', 'u-123', '--base', '3'], { what: 'scene.open', sceneId: 'u-123', base: 3 }],
    [['version', 'save', 'before the drop', '--base', '3'], { what: 'version.save', note: 'before the drop', base: 3 }],
    [['version', 'list'], { what: 'version.list' }],
    [['--base', '0', 'version', 'restore', '2', '--room', 'x7k2p'], { what: 'version.restore', n: 2, still: true, base: 0 }],
    [['stats'], { what: 'stats' }],
    [['still', '--layer', '0', '--pass', 'A'], { what: 'still', layer: 0, pass: 'A' }],
  ]
  for (const [args, body] of sends) {
    const r = await run(args)
    expect([r.code, r.out, r.calls.length, r.calls[0].url, r.calls[0].init.method, r.body]).toEqual([0, 'ok', 1, `${SITE}/__ai/call`, 'POST', body])
  }
  const wrong = [['scene'], ['scene', 'nope'], ['scene', 'put'], ['scene', 'get', 'x'], ['scene', 'open'], ['version', 'restore', 'two'], ['scene', 'save', 'a', 'b'], ['contract', '--bogus'], ['contract', 'a', 'b'], ['scene', 'get', '--base', '-1'], ['still', '--layer', '1.5'], ['still', '--pass'], ['still', '--layer']]
  for (const args of wrong) expect(await run(args)).toMatchObject({ code: 2, out: USAGE, calls: [] })
})

test('scene commands: a write without --base reads the rev first and says so; the answer as JSON, issue lines, a still, the hints', async () => {
  const save = await run(['scene', 'save', 'Rings'], by({ 'scene.get': { ok: true, rev: 12, scene: {} }, 'scene.save': { ok: true, id: 4, name: 'Rings (AI)', rotation: false } }))
  expect(sent(save)).toEqual([{ what: 'scene.get' }, { what: 'scene.save', name: 'Rings', base: 12 }])
  const read = 'base: rev 12, read just now by scene get (send --base <the rev you read> to have the call refused if the scene changed since you read it)'
  expect(save).toMatchObject({ code: 0, out: `${read}\n${JSON.stringify({ name: 'Rings (AI)', rotation: false }, null, 2)}` }) // no ok, no ask id
  const file = `${dir}/plain.json`
  const bad = { ok: false, errors: [{ at: 'layers[0].gen.code', pass: 'B', line: 12, msg: "'x' : undeclared identifier" }, { at: 'layers[1].ref', msg: 'unknown ref toy' }], warnings: [{ at: 'layers[0].gen.values.speed', msg: 'toy/rings has no input speed' }], rev: 12 }
  expect(await run(['scene', 'put', file, '--base', '12'], by({ 'scene.put': bad }))).toMatchObject({ code: 1, out: `layers[0].gen.code: B:12 'x' : undeclared identifier\nlayers[1].ref: unknown ref toy\nwarning: layers[0].gen.values.speed: toy/rings has no input speed\n{\n  "rev": 12\n}` })

  const png = `data:image/png;base64,${btoa('a png')}`
  const shot = await run(['scene', 'put', file, '--base', '12'], by({ 'scene.put': { ok: true, rev: 13, png, stats: { fps: 60 } } }))
  expect(JSON.parse(shot.out)).toEqual({ rev: 13, stats: { fps: 60 }, still: `${dir}/plain.png` }) // beside the scene file
  expect(new TextDecoder().decode(fs.readFileSync(`${dir}/plain.png`))).toBe('a png')
  expect(JSON.parse((await run(['still'], by({ still: { ok: true, png } }), undefined, { stills: dir })).out)).toEqual({ still: `${dir}/still.png` })
  expect(JSON.parse((await run(['still', `${dir}/b.png`, '--pass', 'B'], by({ still: { ok: true, png } }))).out)).toEqual({ still: `${dir}/b.png` })

  const slow = await run(['scene', 'put', file, '--base', '12'], by({ 'scene.put': { ok: false, error: 'the G editor did not answer in 30 s' }, 'scene.get': { ok: true, rev: 13 } }))
  expect(sent(slow).map((b) => b.what)).toEqual(['scene.put', 'scene.get'])
  expect(slow).toMatchObject({ code: 1, out: 'error: the G editor did not answer in 30 s\nhint: the call may still land: the editor holds rev 13 now (you sent base 12); run scene get to see the scene before you send it again' })
  const stale = await run(['scene', 'put', file, '--base', '12'], by({ 'scene.put': { ok: false, error: 'the scene changed since rev 12', rev: 14 } }))
  expect(stale).toMatchObject({ code: 1, out: '{\n  "rev": 14\n}\nerror: the scene changed since rev 12\nhint: run scene get to see what changed, then send your change again with --base 14' })
  const oldTab = await run(['contract'], by({ contract: { ok: false, error: 'what: push, state or export, not contract', id: 3 } }))
  expect(oldTab).toMatchObject({ code: 1, out: "error: what: push, state or export, not contract\nhint: the user's G editor is an older build of the site, without this call: ask the user to reload the site's page; if that does not help, ask the site owner to rebuild the site" })
})
