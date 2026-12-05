// The AI channel's CLI (docs/ai-shader-guide.md): drives the user's open G editor from a shell, through the dev server
// (vite.config.ts aiChannel) or the published site's relay (deploy/ai-relay.mjs). The commands, the env and the exit
// codes: USAGE, printed on a wrong command. push and the scene commands (POST /__ai/call) run through the skill's CLI
// (deploy/skill/vjw-shader/scripts/vjw.mjs main), with this CLI's server, token, room and stills folder.
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { main, SCENE_USAGE } from '../../deploy/skill/vjw-shader/scripts/vjw.mjs'

const BASE = (process.env.VJW_URL ?? 'http://localhost:5173').replace(/\/+$/, '')
const TOKEN = process.env.VJW_AI_TOKEN
const ROOM = process.env.VJW_ROOM?.trim() || 'main' // the relay's room (deploy/ai-relay.mjs); the dev server has none
const STILLS = new URL('../../scratchpad/ai/stills/', import.meta.url)
const USAGE = `usage (cwd = web/): node scripts/ai-shader.mjs <command>
the shader:
  push <file.glsl> [name] [--layer <i>] [--no-still]
                                             the code into the editor (--layer: onto layers[i], which G then edits):
                                             "Playing" + the still's path, or the errors by line ("B:12 msg": buffer
                                             B's); its warnings
  export <name> [--overwrite]                the editor's shader as <name>.glsl: dev into web/user-shaders/, remote
                                             into the user's downloads
  state                                      the editor's code, its last errors, author, scene (JSON)
  list                                       the files in web/user-shaders/, newest first (JSON; dev only)
${SCENE_USAGE}
env VJW_URL: the server (default http://localhost:5173; remote: https://<host>/<base>), VJW_AI_TOKEN: the relay's token
(remote only), VJW_ROOM: the room code beside Connect in the user's G editor (remote only; default main; push and a
scene command also take --room <code>). A dev push's still: the dev server writes it into scratchpad/ai/stills/; a
remote push's goes beside the shader (my.glsl → my.png), a scene put's beside the scene file, a still without a file
name into scratchpad/ai/stills/still.png.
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

if (cmd === 'export' && arg) {
  const r = await call('export', { name: arg, overwrite: more === '--overwrite' })
  if (r.file) console.log(`exported: ${r.file}`)
  if (r.status) console.log(r.status)
  out(r)
} else if (cmd === 'state' || cmd === 'list') {
  const r = await call(cmd)
  console.log(JSON.stringify(r, null, 2))
  out(r)
} else if (['push', 'contract', 'scene', 'version', 'stats', 'still'].includes(cmd)) {
  await mkdir(STILLS, { recursive: true })
  // ponytail: the dev server takes no token but the skill's CLI wants one, so a stand-in goes (a relay answers it 401);
  // a no-token option on main() if that ever misleads
  const env = { ...process.env, VJW_URL: BASE, VJW_AI_TOKEN: TOKEN || 'dev', VJW_ROOM: ROOM }
  process.exitCode = await main(process.argv.slice(2), { env, usage: USAGE, stills: fileURLToPath(STILLS) })
} else {
  console.log(USAGE)
  process.exitCode = 2
}
