// VeeJay Wizard, 2026
// The AI's read-only calls (design_gpu_engine_2026-12-04 §5.3, §5.4, L782 rule 7; plan_gpu_engine step 10.2), pure:
// `contract`, the machine-readable half of the engine contract (the guide is the prose half), built at run time from
// what checkScene knows, so it cannot drift from what the checks accept; and `scene.check`, checkScene and then every
// shader's passes compiled by the page (Shader.tsx gives gl/live.ts checkToy).
import { checkScene, POST_FLASH_MAX } from './check'
import { BLENDS, CODE_MAX, LAYERS_MAX, parseScene, type NodeDoc, type SceneDoc } from './doc'
import { toyErrors } from './fx/glsl'
import { BUFFER_BYTES_MAX, POINTS_MAX, splitToy, type Issue } from './fx/toy'
import { lib } from './fx/toydef'
import type { Caps } from './gl/caps'
import { CALL_MAX } from './shaderfile'

/** What checkScene knows of the app (library.ts appKnown): the defs by id, the binding sources, the draw size. */
type Known = Parameters<typeof checkScene>[1]

/** The engine's contract (design §5.3): `v` the scene document's version; `limits` (`drawSize`: where a buffer without
 *  its own size counts toward `bufferBytes`; `postFlashBinds`: the ⚡ inputs a post scene binds at most); the binding
 *  `sources`; the layer `blends`; every node ref but `toy/…` (a toy node holds its own code), each with its inputs as
 *  the def declares them (type, label, min / max or values / labels, default, `bindable: false`), a ⚡ one marked
 *  `flash: true`; the `#include` library; this GPU's `caps` (gl/caps.ts). */
export function contract(known: Known, caps: Caps) {
  return {
    v: 1,
    limits: { codeChars: CODE_MAX, layers: LAYERS_MAX, bufferBytes: BUFFER_BYTES_MAX, points: POINTS_MAX, callBytes: CALL_MAX, drawSize: known.size, postFlashBinds: POST_FLASH_MAX },
    sources: known.sources,
    blends: BLENDS,
    refs: [...known.refs].map(([id, d]) => ({ id, name: d.name, kind: d.kind, inputs: d.inputs.map((i) => (d.flash?.includes(i.name) ? { ...i, flash: true } : i)) })),
    lib: [...lib.keys()],
    caps,
  }
}

/** A toy node's compile on the page, null once it would play, else its log (gl/live.ts checkToy). */
type Compile = (n: NodeDoc, gen: boolean) => Promise<string | null>

/** scene.check (design §5.4): checkScene (steps 1-5), then step 6: once the shape parses, every toy node whose code
 *  checkScene passed compiles, one `compile` each, all at once. A failure's log reads as the shader editor reads it
 *  (glsl.ts toyErrors): each error at the node's `….code`, with its `pass` (a one-pass code's: that pass) and its line
 *  of the code as written (0: none). Reads `x` only (parseScene makes fresh copies): no draft, no `rev` changes. */
export async function sceneCheck(x: unknown, known: Known, compile: Compile): Promise<{ errors: Issue[]; warnings: Issue[] }> {
  const { errors, warnings } = checkScene(x, known)
  let doc: SceneDoc
  try {
    doc = parseScene(x)
  } catch {
    return { errors, warnings } // step 1's error: nothing to compile
  }
  const toys = doc.layers
    .flatMap((l, i) => [{ n: l.gen, at: `layers[${i}].gen.code`, gen: true }, ...l.fx.map((n, k) => ({ n, at: `layers[${i}].fx[${k}].code`, gen: false }))])
    .filter((t) => t.n.ref.startsWith('toy/') && t.n.code && !errors.some((e) => e.at === t.at))
  const logs = await Promise.all(toys.map((t) => compile(t.n, t.gen)))
  toys.forEach(({ n, at }, j) => {
    const log = logs[j]
    if (log === null) return
    const code = n.code!, { passes } = splitToy(code, lib)
    errors.push(...toyErrors(log, code.split('\n').length).map((e) => ({ at, pass: e.pass ?? (passes.length === 1 ? passes[0].name : undefined), line: e.line, msg: e.msg })))
  })
  return { errors, warnings }
}
