// The vjw-shader skill's CLI (../SKILL.md): drives the G shader editor open in the VeeJay Wizard site through the site's
// AI relay. Node ≥ 18, built-ins only, standalone (the skill ships alone; the project's web/scripts/ai-shader.mjs runs its
// scene commands through this file). The commands, the env and the exit codes: USAGE, printed on a wrong command.
import { readFileSync, realpathSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The scene commands' part of USAGE (the project's CLI prints it too). */
export const SCENE_USAGE = `the scene (POST /__ai/call): the answer as JSON; its errors as "<field path>: msg" lines ("…: B:12 msg": buffer
B's line 12), then exit 1; its warnings as "warning: …" lines
  contract [ref] [--full]                    what a scene may hold: v, limits, sources (each with what it follows),
                                             blends, refs (id, name, kind), lib, caps (≈ 45 KB); with a ref id, that
                                             ref's inputs in full and its slot; --full: every ref's inputs (≈ 650 KB:
                                             redirect it into a file)
  scene check <scene.json>                   a dry run: the scene's errors and warnings; the stage does not change
  scene put <scene.json> [--no-still]        the scene plays as the editor's draft (one undo step): rev, stats and
                                             "still": a PNG beside the file; on an error nothing changes
  scene get                                  the draft: scene, rev, saved, errors
  scene save [name] [--new]                  the draft into the user's library as an AI scene "<name> (AI)" under
                                             Rework: its id and name (--new: always a new scene, as Save as)
  scene list [--mine]                        the scenes: id, name, star, created, ai, versions (an AI scene's);
                                             --mine: no built-in
  scene open <id>                            the editor cuts to that saved scene (an id from scene list): as scene get
  version save [note]                        a checkpoint of the draft: its number n
  version list                               the draft's checkpoints
  version restore <n> [--no-still]           checkpoint n plays as the draft, as scene put; nothing is saved
  stats                                      the render numbers: fps, gpuMs, jsMs, scale, late, limited, points,
                                             losses
  still [file.png] [--layer <i>] [--pass <A-D>]
                                             the stage, layers[i] alone (--layer) or one buffer (--pass), as a PNG:
                                             file.png, else still.png
In a scene file, "code": "@file:<path>" is replaced by that file's text (the path relative to the scene file).
scene put, save, open, version save and version restore write: each sends --base <rev> (the rev scene get gave you),
and the editor refuses it if the scene changed since. Without --base this CLI reads the rev just before and says so.`

export const USAGE = `usage: node vjw.mjs <command> [--room <code>]
the shader:
  push <file.glsl> [name] [--layer <i>] [--no-still]
                                             the code into the editor (--layer: onto layers[i], which G then edits):
                                             "Playing" + "still: <png beside the file>", or "line N: msg" / "B:N msg"
                                             lines (exit 1); "warning: line N: msg" lines
  state                                      the editor's code, its last errors, who wrote it last (JSON)
  export <name>                              the editor's shader as <name>.glsl, downloaded in the user's browser
  guide                                      the full guide (markdown; no token needed)
${SCENE_USAGE}
env VJW_URL: the site address (https://<host>/<path>) and VJW_AI_TOKEN: the token, both from the site owner and both
required; VJW_ROOM: the room code beside Connect in the user's G editor (default main: the relay's room before rooms).
Exit 0: ok, 1: refused (errors, no editor, a wrong token, no network), 2: usage or set-up.`

/** A new call against a relay from before POST /__ai/call. */
export const OLD_RELAY = 'the relay is older than this CLI (no POST /__ai/call, 404): ask the site owner to redeploy the relay'
const PNG = 'data:image/png;base64,'
/** The scene commands: [the call's `what`, the body key its word fills (`!`: required; `file`: the still's file), writes]. */
const CALLS = {
  contract: ['contract', 'ref'],
  'scene check': ['scene.check', 'scene!'],
  'scene put': ['scene.put', 'scene!', true],
  'scene get': ['scene.get'],
  'scene save': ['scene.save', 'name', true],
  'scene list': ['scene.list'],
  'scene open': ['scene.open', 'sceneId!', true], // not `id`: the relay's ask id takes that key (ai-relay.mjs ask)
  'version save': ['version.save', 'note', true],
  'version list': ['version.list'],
  'version restore': ['version.restore', 'n!', true],
  stats: ['stats'],
  still: ['still', 'file'],
}
/** An issue as G and Import show it: its field path, then a code's `B:12 ` (buffer B, line 12) or `line 12: `. */
const said = (x) => `${x.at ? `${x.at}: ` : ''}${x.pass ? `${x.pass}${x.line ? `:${x.line}` : ''} ` : x.line ? `line ${x.line}: ` : ''}${x.msg}`
const whole = (s) => s === undefined || /^\d+$/.test(s)

/** One run: `args` without node and the script; resolves to the exit code. `env`, `fetch` and `log` are the tests'
 *  seams; `usage` (the text of a wrong command) and `stills` (the folder of a still with no file of its own) the
 *  project CLI's. */
export async function main(args, { env = process.env, fetch = globalThis.fetch, log = console.log, usage = USAGE, stills = '' } = {}) {
  const opt = {} // --room <code> anywhere in the line; the scene commands' --base, --layer, --pass, --no-still, --new, --mine, --full
  const words = []
  for (let i = 0; i < args.length; i++) {
    const flag = /^--(room|base|layer|pass|no-still|new|mine|full)$/.exec(args[i])?.[1]
    if (!flag) words.push(args[i])
    else opt[flag] = ['no-still', 'new', 'mine', 'full'].includes(flag) || (args[++i] ?? '')
  }
  const [cmd, ...more] = words
  const key = cmd === 'scene' || cmd === 'version' ? `${cmd} ${more.shift()}` : cmd
  const [arg, name] = more
  const [what, word = '', writes = false] = Object.hasOwn(CALLS, key) ? CALLS[key] : []
  const fits = what
    ? more.length <= (word ? 1 : 0) && more.length >= (word.endsWith('!') ? 1 : 0) && !more.some((a) => a.startsWith('--')) && whole(opt.base) && whole(opt.layer) && (word !== 'n!' || whole(arg))
    : cmd === 'state' || cmd === 'guide' || ((cmd === 'push' || cmd === 'export') && arg && whole(opt.layer))
  if (opt.room === '' || opt.pass === '' || !fits) {
    log(usage)
    return 2
  }
  const site = env.VJW_URL?.trim().replace(/\/+$/, '')
  if (!site) {
    log('error: set VJW_URL to the site address from the site owner (export VJW_URL=https://<host>/<path>)')
    return 2
  }
  const token = env.VJW_AI_TOKEN?.trim()
  if (!token && cmd !== 'guide') {
    log('error: set VJW_AI_TOKEN to the token from the site owner (export VJW_AI_TOKEN=<token>)')
    return 2
  }
  const room = (opt.room ?? env.VJW_ROOM)?.trim() || 'main' // the relay routes each call to that room's editor
  /** One call to the relay: its JSON answer (the guide: `{ ok, text }`), or why none came. */
  const call = async (path, body) => {
    const url = `${site}/__ai/${path}`
    let r
    try {
      const headers = { ...(token && { authorization: `Bearer ${token}`, 'x-vjw-room': room }), ...(body && { 'content-type': 'application/json' }) }
      r = await fetch(url, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) })
    } catch (e) {
      return { ok: false, error: `cannot reach ${url} (${e.cause?.code ?? e.cause?.message ?? e.message}): check VJW_URL` }
    }
    if (r.status === 401) return { ok: false, error: 'the server refused the token (401): check VJW_AI_TOKEN' }
    const text = await r.text()
    if (path === 'guide' && r.ok) return { ok: true, text }
    try {
      const a = JSON.parse(text)
      return path === 'call' && r.status === 404 ? { ok: false, error: OLD_RELAY } : a // the old relay's own 404 answer
    } catch {
      return { ok: false, error: `HTTP ${r.status} ${r.statusText} from ${url}, not the relay: check VJW_URL` } // nginx's error pages are HTML
    }
  }

  let r
  let late = '' // after a write's timeout: the rev the editor holds now
  if (what) {
    const body = { what }
    if (word === 'scene!') {
      let text
      try {
        text = await readFile(arg, 'utf8')
      } catch (e) {
        log(`error: cannot read ${arg} (${e.code ?? e.message})`)
        return 2
      }
      try {
        // "code": "@file:<path>" → that file's text, the path relative to the scene file: the AI writes GLSL, not JSON escapes
        body.scene = JSON.parse(text, (k, v) => (k === 'code' && typeof v === 'string' && v.startsWith('@file:') ? readFileSync(resolve(dirname(arg), v.slice(6)), 'utf8') : v))
      } catch (e) {
        log(e.code ? `error: cannot read ${e.path} (${e.code}), named by "@file:" in ${arg} (a path relative to the scene file)` : `error: ${arg} is not JSON (${e.message})`)
        return 2
      }
    } else if (arg !== undefined && word !== 'file') body[word.replace('!', '')] = word === 'n!' ? Number(arg) : arg
    if (key === 'scene put' || key === 'version restore') body.still = !opt['no-still']
    if (key === 'scene save' && opt.new) body.as = 'new'
    if (key === 'scene list' && opt.mine) body.mine = true
    if (key === 'contract' && arg === undefined && !opt.full) body.refs = false // plan 10.8: the whole one prints ≈ 650 KB
    if (key === 'still') Object.assign(body, opt.layer && { layer: Number(opt.layer) }, opt.pass && { pass: opt.pass })
    if (writes && opt.base === undefined) {
      const g = await call('call', { what: 'scene.get' })
      if (g.ok === false) r = g
      else {
        body.base = g.rev
        log(`base: rev ${g.rev}, read just now by scene get (send --base <the rev you read> to have the call refused if the scene changed since you read it)`)
      }
    } else if (writes) body.base = Number(opt.base)
    if (!r) {
      r = await call('call', body)
      if (writes && /did not answer in/.test(r.error ?? '')) {
        const g = await call('call', { what: 'scene.get' })
        late =
          g.ok === false
            ? "hint: scene get did not answer either: ask the user to bring the site's tab into view, then run scene get"
            : `hint: the call may still land: the editor holds rev ${g.rev} now (you sent base ${body.base}); run scene get to see the scene before you send it again`
      }
    }
    if (typeof r.png === 'string' && r.png.startsWith(PNG)) {
      const file = word === 'scene!' ? arg.replace(/(\.[^./\\]*)?$/, '.png') : key === 'still' && arg ? arg : join(stills, 'still.png') // scene.json → scene.png
      await writeFile(file, Buffer.from(r.png.slice(PNG.length), 'base64'))
      r.still = file
    }
    const rest = Object.entries(r).filter(([k]) => !['ok', 'id', 'error', 'errors', 'warnings', 'png'].includes(k))
    for (const e of r.errors ?? []) log(said(e))
    for (const w of r.warnings ?? []) log(`warning: ${said(w)}`)
    if (rest.length) log(JSON.stringify(Object.fromEntries(rest), null, 2))
    else if (r.ok !== false && !r.errors?.length && !r.warnings?.length) log('ok')
  } else if (cmd === 'push') {
    let code
    try {
      code = await readFile(arg, 'utf8')
    } catch (e) {
      log(`error: cannot read ${arg} (${e.code ?? e.message})`)
      return 2
    }
    r = await call('shader', { code, ...(name && { name }), ...(opt.layer && { layer: Number(opt.layer) }), ...(opt['no-still'] && { still: false }) })
    if (typeof r.png === 'string' && r.png.startsWith(PNG)) {
      const file = arg.replace(/(\.[^./\\]*)?$/, '.png') // beside the shader: rings.glsl → rings.png
      await writeFile(file, Buffer.from(r.png.slice(PNG.length), 'base64'))
      r.still = file
    }
    for (const e of r.errors ?? []) log(said(e)) // B:12 msg: a pass's
    for (const w of r.warnings ?? []) log(`warning: ${w.line ? `line ${w.line}: ` : ''}${w.msg}`)
    if (r.status) log(r.status)
    if (r.still) log(`still: ${r.still}`)
  } else if (cmd === 'export') {
    r = await call('export', { name: arg })
    if (r.file) log(`exported: ${r.file}`)
    if (r.status) log(r.status)
  } else if (cmd === 'guide') {
    r = await call('guide')
    if (r.text) log(r.text)
  } else {
    r = await call('state')
    if (r.ok !== false) log(JSON.stringify(r, null, 2))
  }
  if (r.error) log(`error: ${r.error}`)
  if (r.error?.startsWith('no G editor open in room ')) log('hint: ask the user for the room code beside Connect (site → Start → G → Remote AI), then run again with --room <code>')
  if (r.error?.startsWith('what: push, state or export, not ')) log("hint: the user's G editor is an older build of the site, without this call: ask the user to reload the site's page; if that does not help, ask the site owner to rebuild the site")
  if (r.error?.includes('changed since rev')) log(`hint: run scene get to see what changed, then send your change again with --base ${r.rev ?? '<rev>'}`)
  if (late) log(late)
  return r.ok === false ? 1 : 0
}

/** Run as a command, not when a test imports it: argv[1] may be a symlink (the skill linked into ~/.claude/skills/). */
const direct = () => {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}
if (direct()) process.exitCode = await main(process.argv.slice(2))
