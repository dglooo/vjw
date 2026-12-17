// A shader as a file on the user's disk (user 2026-11-20): `<name>.glsl`, a header over the code (name, author, date,
// the source scene), as the shader editor's Export downloads it and the dev AI channel (vite.config.ts) writes it into
// web/user-shaders/; Import reads either back. Also the channel's request checks, the open editor's answer to an ask
// (dev, and the remote relay; held after a GPU loss), the GPU loss counter and the Remote AI row's token and room.
// Pure, its one import (fx/toy.ts) pure and import-free too: vite.config.ts runs it in Node (tsconfig.node.json: hence
// the `.ts` in the path), Shader.tsx in the page.
import { splitToy } from './fx/toy.ts'

/** The channel's code limit: doc.ts CODE_MAX, a toy's (shaderfile.test.ts pins the two together). */
export const SHADER_MAX = 65536
const MAGIC = '// VeeJay Wizard shader'
const FIELD = /^\/\/ (\w+): (.*)$/

/** A file name stem: [A-Za-z0-9 _-] only (no dot, no slash: no path out of the folder), spaces squeezed, ≤ 64 chars;
 *  '' when nothing is left. */
export const safeName = (name: string) => name.replace(/[^A-Za-z0-9 _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 64)

export interface ShaderMeta { name: string; author: 'AI' | 'user'; date: string; source?: string }
const one = (v: string) => v.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) // a field stays one comment line

/** The file's text: the header (MAGIC, then one `// Key: value` line per field), a blank line, then the code without
 *  any header it had, so an export of an import never stacks two. */
export function writeShader(code: string, m: ShaderMeta) {
  const head = [MAGIC, `// Name: ${one(m.name)}`, `// Author: ${m.author}`, `// Date: ${one(m.date)}`, ...(m.source ? [`// Source: ${one(m.source)}`] : [])]
  return `${head.join('\n')}\n\n${readShader(code).code}`
}

/** A file's code and its header's fields (keys lower case); a text without our header is all code. */
export function readShader(text: string): { code: string; meta: Record<string, string> } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const end = lines.indexOf('')
  if (lines[0] !== MAGIC || end < 0 || !lines.slice(1, end).every((l) => FIELD.test(l))) return { code: text, meta: {} }
  const meta = Object.fromEntries(lines.slice(1, end).map((l) => FIELD.exec(l)!.slice(1, 3)).map(([k, v]) => [k.toLowerCase(), v]))
  return { code: lines.slice(end + 1).join('\n'), meta }
}

const fields = (body: unknown) => (body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null)
/** Text, not a binary: no control character but tab, line feed and carriage return. */
const text = (s: string) => ![...s].some((c) => c < ' ' && c !== '\t' && c !== '\n' && c !== '\r')

/** A layer index as sent: a whole number from 0 (the editor checks the scene has it). */
const index = (x: unknown) => Number.isInteger(x) && (x as number) >= 0
const LAYER = 'layer: a layer index from 0 (scene.get: scene.layers), or none'
const STILL = 'still: true or false (default true)'

/** POST /__ai/shader's JSON body: `{ code, name?, layer?, still? }`, code GLSL text of 1 to SHADER_MAX chars, `layer` the
 *  layer whose shader it replaces (G's layer target, plan 10.5; none: the one G edits), `still: false` no still taken
 *  (plan 10.7; default true). The fields, or why not. */
export function checkPush(body: unknown): { code: string; name?: string; layer?: number; still?: boolean } | string {
  const b = fields(body)
  if (!b) return 'the body is not a JSON object'
  if (typeof b.code !== 'string' || !b.code.trim()) return 'code: not a non-empty string'
  if (b.code.length > SHADER_MAX) return `code: ${b.code.length} chars, at most ${SHADER_MAX}`
  if (!text(b.code)) return 'code: not plain text (control characters)'
  if (b.name !== undefined && typeof b.name !== 'string') return 'name: not a string'
  if (b.layer !== undefined && !index(b.layer)) return LAYER
  if (b.still !== undefined && typeof b.still !== 'boolean') return STILL
  return { code: b.code, name: b.name, layer: b.layer as number | undefined, still: b.still as boolean | undefined }
}

/** POST /__ai/export's JSON body: `{ name, overwrite? }`. `file`: the name through safeName, never empty. */
export function checkExport(body: unknown): { name: string; file: string; overwrite: boolean } | string {
  const b = fields(body)
  if (!b) return 'the body is not a JSON object'
  const file = typeof b.name === 'string' ? safeName(b.name) : ''
  if (!file) return 'name: give one with letters or digits ([A-Za-z0-9 _-] are kept)'
  return { name: one(b.name as string), file, overwrite: b.overwrite === true }
}

/** A request's Origin header: none (a CLI, curl) or this machine's page. A page of another site can send a simple POST
 *  without a CORS preflight, so the channel refuses its Origin. */
export const localOrigin = (origin: string | undefined) => origin === undefined || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)

/** A toy code's warnings (fx/toy.ts splitToy, design C7): a doubtful directive line, such as `// @bufer A`, stays a
 *  comment and never stops the swap. They never read the library (an unknown include is an issue: a compile error). */
export const toyWarnings = (code: string) => splitToy(code, new Map()).warnings

/** deploy/ai-relay.mjs's RESULT_MAX and CALL_MAX, bytes (the page cannot import the relay; shaderfile.test.ts pins the
 *  two): the relay refuses an answer or a call above them. */
export const RESULT_MAX = 2 * 1024 * 1024
export const CALL_MAX = 2 * 1024 * 1024
/** An answer above RESULT_MAX (a long scene), measured as the editor sends it (design L2). */
export const TOO_LARGE = 'the answer is too large'
/** The warning of an answer sent without its still: with it, the answer was above RESULT_MAX. */
export const STILL_TOO_LARGE = 'the still was too large to send'
/** The calls the open editor answers (design §5.3), the whitelist: the relay and the dev channel know none. */
export const CALLS = ['contract', 'scene.get', 'scene.check', 'scene.put', 'scene.open', 'scene.save', 'scene.list', 'version.save', 'version.list', 'version.restore', 'stats', 'still', 'push', 'state', 'export'] as const
/** The calls that change the draft or what is stored (plans 10.3, 10.4): each needs `base`, none runs while paused or busy. */
const WRITES: readonly unknown[] = ['scene.put', 'scene.open', 'scene.save', 'version.save', 'version.restore']
export const WORLD_REFUSAL = { ok: false, error: 'World scenes are unsupported on this channel' } as const

type Reply = Record<string, unknown>
/** What the open G editor does for the channel (Shader.tsx). */
interface AskEditor {
  /** Whether the addressed scene, or the current scene when omitted, has a World. */
  worldAt(sceneId?: string): boolean
  /** contract.ts contract: the engine's limits, sources, blends, refs, library and caps, built now. */
  contract(): Promise<Reply>
  /** The draft: `scene`, `rev` (edit.ts), `saved` (no edit since its last save), `errors`. */
  get(): Reply
  /** contract.ts sceneCheck on `scene`: `errors`, `warnings`; nothing changes. */
  check(scene: unknown): Promise<Reply>
  state(): Reply
  /** `code` onto layer `layer` (G's layer target, 7.4; none: the one G edits); `still` false: no `png`. */
  push(code: string, name: string | undefined, layer: number | undefined, still: boolean): Promise<Reply>
  export(name: string): Reply
  /** renderStats of the scene on stage now: what the stats line shows. */
  stats(): ReturnType<typeof renderStats>
  /** `png`: the stage; layer `layer` alone; or buffer `pass` of a layer's generator (layer none: the one G edits).
   *  Drawn into a private target, never on the stage (design C4). */
  still(layer?: number, pass?: string): Promise<Reply>
  /** edit.ts rev now: what a write's `base` must be. */
  rev(): number
  /** The user's typing in G is not on stage yet (its compile pending): a write now would race it. */
  busy(): boolean
  /** aisave.ts scenePut on `scene`, then the play: `rev`, `stats`, `warnings`, `png` unless `still` is false. `base` is
   *  rev now; the put checks it again once its compiles are done. */
  put(scene: unknown, base: number, still: boolean): Promise<Reply>
  /** The editor cuts to scene `sceneId` (one of list's); answers as get. */
  open(sceneId: string): Promise<Reply>
  /** The draft into the library as the AI's (aisave.ts saveTarget): `sceneId`, `name`, `created`, `rotation`, `reason`. */
  save(name: string | undefined, asNew: boolean): Promise<Reply>
  /** The scenes open may cut to: `scenes[]` (id, name, star, created?, ai?, versions?: an AI scene's ring size); `mine`:
   *  no built-in (plan 10.7: ≈ 240 of them, too long for a ChatGPT Action). */
  list(mine: boolean): Promise<Reply>
  /** aisave.ts versionSave: the draft into the ring of its save target: `n`. */
  versionSave(note: string | undefined): Promise<Reply>
  /** The versions in the ring of the draft's save target: `versions[]` (n, name, note?). */
  versions(): Promise<Reply>
  /** The scene held by version `n` of that ring, or undefined. */
  version(n: number): Promise<unknown>
  /** Stage S (design C3 rule 5): true after a GPU loss until the user confirms the notice (app.ts aiPaused). */
  paused(): boolean
  /** The codes of the drafts parked after a GPU loss (aidb.ts; a draft that plays no Shadertoy has none). */
  parked(): Promise<readonly (string | undefined)[]>
}
export const PAUSED = 'paused after a GPU loss'
export const PARKED = 'this code was on stage at a GPU loss (a parked draft): push a changed one'
/** A write's refusal while paused: why, and what ends it. */
export const PAUSED_WRITE = `${PAUSED}: ask the user to press "OK, resume remote AI" on the app's notice, then retry`
export const PARKED_PUT = 'a shader of this scene was on stage at a GPU loss (a parked draft): change it, then put again'
/** G's note for an answer that held a write after a GPU loss (backlog L71: the user sees why the AI's change did not
 *  land), else null. */
export const heldNote = ({ error: e }: Reply) =>
  typeof e !== 'string' ? null : e.startsWith(PAUSED) ? 'Remote AI paused after a GPU loss: press OK on the notice' : e === PARKED || e === PARKED_PUT ? `Remote AI: ${e}` : null
/** A write's refusal while the user's typing in G is on its way to the stage. */
export const BUSY = 'the user is typing in this shader (G) right now: wait a second, read scene.get and retry'

/** Why a write's `base` is refused, or null when it is the draft's rev now (design §5.6, C5 rule 4; plan 10.3): an AI
 *  reads scene.get before it writes, so it never replaces a change it has not seen. The CLIs match "changed since rev". */
export function staleBase(base: unknown, rev: number) {
  if (base === rev) return null
  return typeof base === 'number'
    ? `the draft changed since rev ${base} (now ${rev}: a hand edit, another write or another scene on stage): read scene.get and retry`
    : `base is missing (now rev ${rev}): send the rev of your last scene.get as base, as the draft may have changed since rev you read; read scene.get and retry`
}
/** Every toy code in a scene as sent, read loosely: its shape is checked later. */
const list = (x: unknown) => (Array.isArray(x) ? (x as unknown[]) : [])
const codesIn = (scene: unknown) => list(fields(scene)?.layers).flatMap((l) => [fields(l)?.gen, ...list(fields(l)?.fx)]).map((n) => fields(n)?.code)
export const hasWorld = (scene: unknown) => list(fields(scene)?.layers).some((layer) => fields(fields(layer)?.gen)?.ref === 'native/world')

/** One ask to the open editor, `{ id, what, … }`, from the dev server (its HMR socket) or the remote relay
 *  (deploy/ai-relay.mjs, its event stream), and the answer `{ …, id }`. Only a call of CALLS runs; its fields are checked
 *  here (a push's and an export's as the dev server checks them, since the relay forwards them as they came; a
 *  scene.check's `scene` by checkScene, the one validator). A push's answer also holds the code's `warnings`
 *  (toyWarnings; an old client ignores the key). After a GPU loss (C3 rule 5: an AI's retry cannot cause the second
 *  loss) the pause holds the writing calls only: a push never reaches the field, PAUSED until the user's confirm, then
 *  PARKED for a parked draft's code. The read-only calls (contract, scene.get, scene.check, scene.list, version.list,
 *  state) still answer: scene.check compiles but builds and draws nothing. The writes of plan 10.3 (scene.put, scene.open,
 *  scene.save) and of plan 10.4 (version.save, version.restore: a put of the version's scene) need `base`, the rev of
 *  the AI's last scene.get (staleBase), and wait out the pause and the user's typing; each refusal holds the current
 *  `rev`. The scene's id travels as `sceneId`: `id` is the ask's. Plan 10.5: `stats` and `still` only read (they answer
 *  while paused); push, state and export answers also hold `stats` and `rev`. An answer above RESULT_MAX as sent (JSON,
 *  UTF-8) goes without its `png` (a push's, a put's, a still's) and with STILL_TOO_LARGE in its warnings; still above it,
 *  it becomes TOO_LARGE. Never throws: an error is an answer too. */
export async function answerAsk(m: unknown, ed: AskEditor): Promise<Reply> {
  const b = fields(m) ?? {}
  let r: Reply
  try {
    r = await call(b, ed)
  } catch (e) {
    r = { ok: false, error: String(e) }
  }
  const a: Reply = { ...r, id: b.id }, fits = () => new TextEncoder().encode(JSON.stringify(a)).length <= RESULT_MAX
  if (fits()) return a
  if (typeof a.png === 'string') {
    delete a.png
    a.warnings = [...list(a.warnings), { msg: STILL_TOO_LARGE }]
    if (fits()) return a
  }
  return { ok: false, error: TOO_LARGE, id: b.id }
}

/** contract's slim forms (plan 10.7: the whole one, ≈ 295 KB, is about 3× a ChatGPT Action's 100 000 characters):
 *  `refs: false` gives each ref as its id, name and kind only (≈ 32 KB); `ref: "<id>"` answers that one ref in full and
 *  its `slot` (plan 10.8: no envelope): `gen` (a generator), `fx` (a filter), `post` (native/finish, which plays only
 *  there) or `none` (a transition: the app's fade between scenes, never in a scene). */
function contractOf(b: Record<string, unknown>, c: Reply): Reply {
  if (b.refs !== undefined && typeof b.refs !== 'boolean') return { ok: false, error: 'refs: false (each ref as id, name and kind only), or none' }
  if (b.ref !== undefined && typeof b.ref !== 'string') return { ok: false, error: 'ref: a ref id (contract with refs: false lists them), or none' }
  const refs = list(c.refs).map((r) => fields(r) ?? {})
  if (b.ref !== undefined) {
    const one = refs.find((r) => r.id === b.ref)
    const slot = one?.id === 'native/finish' ? 'post' : one?.kind === 'generator' ? 'gen' : one?.kind === 'filter' ? 'fx' : 'none'
    return one ? { ok: c.ok, refs: [one], slot } : { ok: false, error: `ref: no ref ${String(b.ref)} (contract with refs: false lists them)` }
  }
  return b.refs === false ? { ...c, refs: refs.map(({ id, name, kind }) => ({ id, name, kind })) } : c
}

async function call(b: Record<string, unknown>, ed: AskEditor): Promise<Reply> {
  if ((b.what === 'scene.get' || b.what === 'push' || WRITES.includes(b.what)) && ed.worldAt()) return WORLD_REFUSAL
  if (b.what === 'scene.open' && typeof b.sceneId === 'string' && ed.worldAt(b.sceneId)) return WORLD_REFUSAL
  if ((b.what === 'scene.put' || b.what === 'scene.check') && hasWorld(b.scene)) return WORLD_REFUSAL
  const now = () => ({ stats: ed.stats(), rev: ed.rev() }) // push, state, export (plan 10.5)
  if (b.what === 'contract') return contractOf(b, await ed.contract())
  if (b.what === 'scene.get') return ed.get()
  if (b.what === 'scene.check') return ed.check(b.scene)
  if (b.what === 'state') return { ...ed.state(), ...now() }
  if (b.what === 'scene.list') return b.mine === undefined || typeof b.mine === 'boolean' ? ed.list(b.mine === true) : { ok: false, error: 'mine: true (no built-in scenes) or none' }
  if (b.what === 'version.list') return ed.versions()
  if (b.what === 'stats') return { ok: true, ...ed.stats() }
  if (b.what === 'still') {
    if (b.layer !== undefined && !index(b.layer)) return { ok: false, error: LAYER }
    if (b.pass !== undefined && !(typeof b.pass === 'string' && /^[A-D]$/.test(b.pass))) return { ok: false, error: 'pass: a buffer A, B, C or D, or none' }
    return ed.still(b.layer as number | undefined, b.pass as string | undefined)
  }
  if (WRITES.includes(b.what)) {
    if (ed.paused()) return { ok: false, error: PAUSED_WRITE }
    const rev = ed.rev(), why = ed.busy() ? BUSY : staleBase(b.base, rev)
    if (why) return { ok: false, error: why, rev }
    if (b.what === 'scene.open') return typeof b.sceneId === 'string' ? ed.open(b.sceneId) : { ok: false, error: 'sceneId: the id of a scene from scene.list' }
    if (b.what === 'scene.save') {
      if (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim())) return { ok: false, error: 'name: a non-empty string, or none (the draft\'s)' }
      if (b.as !== undefined && b.as !== 'new') return { ok: false, error: `as: 'new' (a new scene every time), or none` }
      return ed.save(typeof b.name === 'string' ? one(b.name) : undefined, b.as === 'new')
    }
    if (b.what === 'version.save') {
      if (b.note !== undefined && typeof b.note !== 'string') return { ok: false, error: 'note: a string, or none' }
      return ed.versionSave(typeof b.note === 'string' ? one(b.note) : undefined)
    }
    if (b.still !== undefined && typeof b.still !== 'boolean') return { ok: false, error: STILL }
    let scene = b.scene
    if (b.what === 'version.restore') {
      if (!Number.isInteger(b.n)) return { ok: false, error: 'n: a version number from version.list' }
      scene = await ed.version(b.n as number)
      if (scene === undefined) return { ok: false, error: `no version ${b.n as number} of this draft: take an n from version.list`, rev }
      if (hasWorld(scene)) return WORLD_REFUSAL
    }
    const parked = await ed.parked()
    if (ed.worldAt()) return WORLD_REFUSAL
    if (codesIn(scene).some((c) => typeof c === 'string' && parked.includes(c))) return { ok: false, error: PARKED_PUT, rev }
    return ed.put(scene, rev, b.still !== false)
  }
  if (b.what === 'push') {
    const p = checkPush(b)
    if (typeof p === 'string') return { ok: false, error: p }
    const held = ed.paused() ? PAUSED : (await ed.parked()).includes(p.code) ? PARKED : null
    if (ed.worldAt()) return WORLD_REFUSAL
    if (held) return { ok: false, error: held }
    return { ...(await ed.push(p.code, p.name, p.layer, p.still !== false)), warnings: toyWarnings(p.code), ...now() }
  }
  if (b.what === 'export') {
    const e = checkExport(b)
    return typeof e === 'string' ? { ok: false, error: e } : { ...ed.export(e.name), ...now() }
  }
  return { ok: false, error: `what: ${CALLS.slice(0, -1).join(', ')} or ${CALLS.at(-1)}, not ${String(b.what)}` }
}

/** U5 (design §6.5): this browser's count of WebGL context losses, localStorage `vjw.losses` (a missing or broken value
 *  counts as 0). The AI's `stats` shows it (stage 10). */
export const losses = (s: { getItem(k: string): string | null }) => Number(s.getItem('vjw.losses')) || 0
/** app.ts's loss handler: one more loss; the new count. */
export function countLoss(s: { getItem(k: string): string | null; setItem(k: string, v: string): void }) {
  const n = losses(s) + 1
  s.setItem('vjw.losses', String(n))
  return n
}

/** The AI's `stats` (design §5.3, plan 10.5) from the numbers the app keeps (Shader.tsx statsOf): fps, the scene's GPU
 *  ms (none: no GPU timer, so null; a reading is never 0, which would read as "free": under 0.005 ms it says 0.01), the
 *  median JS ms per frame, the render scale, the late frames (the governor's drops), the share of frames the flash
 *  limiters held back, the points drawn, the GPU losses (U5). */
export const renderStats = (n: { fps: number; gpuMs?: number; jsMs: number; scale: number; late: number; limited: number; points: number; losses: number }) => ({
  ...n,
  gpuMs: n.gpuMs === undefined ? null : Math.max(0.01, +n.gpuMs.toFixed(2)),
  jsMs: +n.jsMs.toFixed(2),
  scale: +n.scale.toFixed(2),
})

/** A room code of the remote relay (deploy/ai-relay.mjs ROOM): 1 to 16 of a–z and 0–9, case folded; null if not one. */
export const roomCode = (s: string) => {
  const r = s.trim().toLowerCase()
  return /^[a-z0-9]{1,16}$/.test(r) ? r : null
}
const ROOM_ABC = 'abcdefghjkmnpqrstuvwxyz23456789' // no 0 o 1 i l: a code read aloud or typed again stays the same
/** A new room code: 5 of ROOM_ABC (31⁵ ≈ 29 M codes; the relay holds 32 rooms). `rand` ∈ [0, 1): the tests' seam. */
export const newRoom = (rand = Math.random) => Array.from({ length: 5 }, () => ROOM_ABC[Math.floor(rand() * ROOM_ABC.length)]).join('')
/** The Remote AI row's settings, localStorage `vjw.ai` (Shader.tsx): `{ token, room }` as JSON, or a bare token (before
 *  rooms, 2026-11-21). A token without a valid room gets a new code (G connects with it at once; the caller stores it,
 *  so it is made once); no token: no room yet, the first Connect makes it. */
export function aiSettings(raw: string | null, rand = Math.random) {
  let o: Record<string, unknown> | null = null
  try {
    o = fields(JSON.parse(raw ?? ''))
  } catch {
    // a bare token, or nothing stored yet
  }
  const token = o ? (typeof o.token === 'string' ? o.token : '') : (raw ?? '')
  return { token, room: (typeof o?.room === 'string' && roomCode(o.room)) || (token ? newRoom(rand) : '') }
}
