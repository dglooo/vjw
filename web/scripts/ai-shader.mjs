// The AI channel's CLI (docs/ai-shader-guide.md): drives the user's open G editor from a shell, through the dev server
// (vite.config.ts aiChannel) or the published site's relay (deploy/ai-relay.mjs). The commands, the env and the exit
// codes: USAGE, printed on a wrong command. The scene commands (POST /__ai/call) run through the skill's CLI
// (deploy/skill/vjw-shader/scripts/vjw.mjs main), with this CLI's server, token, room and stills folder.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { main, SCENE_USAGE } from '../../deploy/skill/vjw-shader/scripts/vjw.mjs'

const BASE = (process.env.VJW_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
const TOKEN = process.env.VJW_AI_TOKEN
const ROOM = process.env.VJW_ROOM?.trim() || 'main' // the relay's room (deploy/ai-relay.mjs); the dev server has none
const STILLS = new URL('../../scratchpad/ai/stills/', import.meta.url)
const PNG = 'data:image/png;base64,'
const USAGE = `usage (cwd = web/): node scripts/ai-shader.mjs <command>
the shader:
  push <file.glsl> [name]                    the code into the editor: "Playing" + the still's path, or the errors by
                                             line ("B:12 msg": buffer B's); its warnings
  export <name> [--overwrite]                the editor's shader as <name>.glsl: dev into web/user-shaders/, remote
                                             into the user's downloads
  state                                      the editor's code, its last errors, author, scene (JSON)
  list                                       the files in web/user-shaders/, newest first (JSON; dev only)
${SCENE_USAGE}
env VJW_URL: the server (default http://localhost:5173; remote: https://<host>/<base>), VJW_AI_TOKEN: the relay's token
(remote only), VJW_ROOM: the room code beside Connect in the user's G editor (remote only; default main; a scene command
also takes --room <code>). A still with no file of its own (a remote push's, a scene command's) goes into
scratchpad/ai/stills/.
Exit 0: ok, 1: refused (errors, no editor), 2: usage.`
const [cmd, arg, more] = process.argv.slice(2)
const call = async (path, body) => {
  const headers = { ...(TOKEN && { authorization: `Bearer ${TOKEN}`, 'x-vjw-room': ROOM }), ...(body && { 'content-type': 'application/json' }) }
  const r = await fetch(`${BASE}/__ai/${path}`, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) })
  return r.json().catch(() => ({ ok: false, error: `HTTP ${r.status} ${r.statusText}` })) // nginx's error pages are HTML
}
const out = (r) => {
  if (r.error) console.log(`error: ${r.error}`)
  process.exitCode = r.ok === false ? 1 : 0
}

if (cmd === 'push' && arg) {
  const r = await call('shader', { code: await readFile(arg, 'utf8'), name: more })
  if (typeof r.png === 'string' && r.png.startsWith(PNG)) {
    await mkdir(STILLS, { recursive: true })
    const f = new URL(`still-${Date.now()}.png`, STILLS)
    await writeFile(f, Buffer.from(r.png.slice(PNG.length), 'base64'))
    r.still = fileURLToPath(f)
  }
  for (const e of r.errors ?? []) console.log(`${e.pass ? `${e.pass}${e.line ? `:${e.line}` : ''} ` : e.line ? `line ${e.line}: ` : ''}${e.msg}`) // G's form: B:12 msg
  for (const w of r.warnings ?? []) console.log(`warning: ${w.line ? `line ${w.line}: ` : ''}${w.msg}`)
  if (r.status) console.log(r.status)
  if (r.still) console.log(`still: ${r.still}`)
  out(r)
} else if (cmd === 'export' && arg) {
  const r = await call('export', { name: arg, overwrite: more === '--overwrite' })
  if (r.file) console.log(`exported: ${r.file}`)
  if (r.status) console.log(r.status)
  out(r)
} else if (cmd === 'state' || cmd === 'list') {
  const r = await call(cmd)
  console.log(JSON.stringify(r, null, 2))
  out(r)
} else if (['contract', 'scene', 'version', 'stats', 'still'].includes(cmd)) {
  await mkdir(STILLS, { recursive: true })
  // ponytail: the dev server takes no token but the skill's CLI wants one, so a stand-in goes (a relay answers it 401);
  // a no-token option on main() if that ever misleads
  const env = { ...process.env, VJW_URL: BASE, VJW_AI_TOKEN: TOKEN || 'dev', VJW_ROOM: ROOM }
  process.exitCode = await main(process.argv.slice(2), { env, usage: USAGE, stills: fileURLToPath(STILLS) })
} else {
  console.log(USAGE)
  process.exitCode = 2
}
