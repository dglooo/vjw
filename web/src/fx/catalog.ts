// Every effect by id: the bundled ISF files (`isf/<file stem>` ported, `own/<file stem>` ours) and the natives. A file
// that fails to parse is logged and skipped, so one bad file never breaks the show.
import { milkdrop } from '../milkdrop/native'
import { calib } from '../scenes/calib'
import { camera, outline } from '../scenes/camera'
import { creatures } from '../scenes/creatures'
import { echo } from '../scenes/echo'
import { fluid } from '../scenes/fluid'
import { frame } from '../scenes/frame'
import { glitch } from '../scenes/glitch'
import { isobars } from '../scenes/isobars'
import { lasers } from '../scenes/lasers'
import { model } from '../scenes/model'
import { orb } from '../scenes/orb'
import { rgbaDelay, slitScan, timeMachine } from '../scenes/history'
import { particles } from '../scenes/particles'
import { plexus } from '../scenes/plexus'
import { scatter, swarm } from '../scenes/points'
import { portal } from '../scenes/portal'
import { scope } from '../scenes/scope'
import { serpent } from '../scenes/serpent'
import { shatter } from '../scenes/shatter'
import { spectrum } from '../scenes/spectrum'
import { text } from '../scenes/text'
import type { NodeDoc } from '../doc'
import { tunnel } from '../scenes/tunnel'
import { video } from '../scenes/video'
import { vortex } from '../scenes/vortex'
import { wireform } from '../scenes/wireform'
import { VS3 } from '../vs3/host'
import { commentParams, wrapGeo, wrapToy, wrapTransition } from './glsl'
import { parseIsf } from './isf'
import { parseSyn } from './syn'
import { splitToy, type ToyPass } from './toy'
import type { EffectDef, Input, ShaderDef } from './types'

const files = import.meta.glob(['./isf/*.fs', './own/*.fs'], { query: '?raw', import: 'default', eager: true })

export const catalog = new Map<string, EffectDef>([tunnel, spectrum, particles, glitch, rgbaDelay, camera, outline, timeMachine, slitScan, swarm, scatter, scope, plexus, creatures, isobars, lasers, serpent, shatter, wireform, vortex, orb, fluid, model, calib, text, frame, video, portal, echo, ...milkdrop, ...VS3].map((d) => [d.id, d] as const))
/** Every bundled `.fs` file's raw text by id: the editor library reads its `// Look: TD` header (parseIsf drops it). */
export const rawFs = new Map<string, string>()
for (const [path, src] of Object.entries(files)) {
  const id = path.slice('./'.length, -'.fs'.length) // isf/<stem> or own/<stem>
  rawFs.set(id, src)
  try {
    catalog.set(id, parseIsf(src, id))
  } catch (e) {
    console.error(e)
  }
}

// Donor synScenes (fx/syn.ts): `syn/<stem>`, the preamble excluded.
const synFiles = import.meta.glob(['./syn/*.glsl', '!./syn/preamble.glsl'], { query: '?raw', import: 'default', eager: true })
for (const [path, src] of Object.entries(synFiles)) {
  const id = path.slice('./'.length, -'.glsl'.length)
  try {
    const d = parseSyn(src as string, id)
    if (d.unsupported) throw new Error(`${id}: unsupported: ${d.unsupported}`) // fx/syn.test.ts keeps the bundled ones clean
    catalog.set(id, d)
  } catch (e) {
    console.error(e)
  }
}

// Transitions (design E7): a copied gl-transitions file names its Author and becomes `gl/<Name>`; ours `own/<stem>`.
const transitionFiles = import.meta.glob('./transitions/*.glsl', { query: '?raw', import: 'default', eager: true })
export const transitions: readonly string[] = Object.entries(transitionFiles).map(([path, src]) => {
  const name = path.slice('./transitions/'.length, -'.glsl'.length)
  const author = /^\/\/ Author: (.+)$/m.exec(src)?.[1]
  const def: ShaderDef = { id: `${author ? 'gl' : 'own'}/${name}`, name, kind: 'transition', credit: author ?? 'VeeJay Wizard', glsl: 300, passes: [], ...wrapTransition(src) }
  catalog.set(def.id, def)
  return def.id
})

// A toy's `#include <name>` library (design R6): `fx/lib/<name>.glsl`. live.ts splits a toy's code with it again (issues,
// buffer bytes).
export const lib = new Map(Object.entries(import.meta.glob('./lib/*.glsl', { query: '?raw', import: 'default', eager: true })).map(([path, src]) => [path.slice('./lib/'.length, -'.glsl'.length), src]))
const toys = new Map<string, ShaderDef & { prefixLines: number; alpha?: 'straight' }>()
/** A geometry pass's camera (design §2.3): gl/view.ts orbitVP's yaw and pitch, in degrees, bindable. At 0, 0 the z = 0
 *  plane lands on the 2D stage. */
const ORBIT: readonly Input[] = [{ name: 'yaw', type: 'float', min: -180, max: 180, default: 0 }, { name: 'pitch', type: 'float', min: -80, max: 80, default: 0 }]
const hw = (c: string) => `#define HW_PERFORMANCE 1\n${c}`
const drawOf = (p?: ToyPass) => ((p?.kind === 'points' || p?.kind === 'lines') && p.count ? { mode: p.kind, count: p.count } : undefined)
/** A pass's program: a `// @points` / `// @lines` pass's (glsl.ts wrapGeo), else today's toy wrapper; a buffer keeps the
 *  alpha its code wrote (design §2.3: four channels of state), an image only under `// @image alpha`. */
const wrapPass = (p: ToyPass | undefined, code: string) => {
  const draw = drawOf(p)
  return draw ? wrapGeo(draw, hw(p!.code)) : wrapToy(hw(p?.code ?? code), p?.alpha || p?.kind === 'buffer')
}
/** A pasted Shadertoy node (design E5): its inline code as a generator, memoised by the code. Shadertoy's own prefix
 *  defines HW_PERFORMANCE (1: a capable GPU), so ours does too. One pass per section (fx/toy.ts), in the order written:
 *  a buffer is a persistent float TARGET A-D at its size (none: the node's), `f32` when declared; the image draws the
 *  node output; a `// @points` / `// @lines` pass sets `draw` and draws into the node output too. `vs` / `fs` are the
 *  image's program (no image: the first pass's); a pass sets its own only where it differs from that, and `channels`
 *  only where they are not audio, noise, noise, noise. Every pass shares the whole code's `// =` sliders; a code with a
 *  geometry pass also gets ORBIT. A code without a section or an include is one pass, its line n line n + prefixLines
 *  of `fs`; else the `#line`s number every log in the code's lines (prefixLines 0). A buffer keeps its code's alpha; an
 *  image under `// @image alpha` does too, and the def is `alpha: 'straight'` (gl/scene.ts straight(): off live.ts's
 *  direct path). */
export function toyDef(node: NodeDoc) {
  const code = node.code ?? ''
  let def = toys.get(code)
  if (!def) {
    const { passes } = splitToy(code, lib)
    const image = passes.find((p) => p.kind === 'image')
    const w = wrapPass(image ?? passes[0], code)
    // ponytail: a slider declared in two sections is listed twice in `inputs`; dedupe by name when an author does that.
    def = {
      id: node.ref, name: 'Shadertoy', kind: 'generator', credit: node.credit ?? '', glsl: 300, vs: w.vs, fs: w.fs, ...(image?.alpha && { alpha: 'straight' as const }),
      inputs: passes.some((p) => drawOf(p)) ? [...commentParams(code), ...ORBIT] : commentParams(code),
      prefixLines: passes[0]?.code === code ? wrapToy('').prefixLines + 1 : 0, // + 1: hw's line
      passes: passes.map((p) => {
        const { vs, fs } = wrapPass(p, code), draw = drawOf(p)
        return {
          ...(p.kind === 'buffer' ? { target: p.name, persistent: true, float: true, ...(p.size && { width: `${p.size[0]}`, height: `${p.size[1]}` }), ...(p.f32 && { f32: true }) } : { persistent: false, float: false }),
          ...(vs !== w.vs && { vs }),
          ...(fs !== w.fs && { fs }),
          ...(draw && { draw }),
          ...(p.channels.join() !== 'audio,noise,noise,noise' && { channels: p.channels }),
        }
      }),
    }
    toys.set(code, def)
  }
  return def
}
