// VeeJay Wizard, 2026
// A pasted Shadertoy node's def (design E5) and the toys' `#include` library, pure: no GL, no page. Moved out of
// fx/catalog.ts (which re-exports both) so check.ts runs in Node without the natives (plan_gpu_engine step 8.1).
import type { NodeDoc } from '../doc'
import { commentParams, wrapGeo, wrapToy } from './glsl'
import { splitToy, type ToyPass } from './toy'
import type { Input, ShaderDef } from './types'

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
