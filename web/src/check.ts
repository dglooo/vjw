// VeeJay Wizard, 2026
// The one scene validator for Import, the relay and the AI (design_gpu_engine_2026-12-04 §5.4 steps 1-5, L782 rule 7,
// C6 b, C8 b, C9's fallback; plan_gpu_engine step 8.1), pure: no GL. Step 6 (every pass compiles) needs the page.
import { bindable, type Binding } from './bind'
import { defaults, legacySlits, parseScene, type NodeDoc, type SceneDoc } from './doc'
import { BUFFER_BYTES_MAX, bufferBytes, splitToy, type Issue } from './fx/toy'
import { lib, toyDef } from './fx/toydef'
import type { EffectDef, Input } from './fx/types'
import { straight } from './gl/scene'

/** Plan 6.1's result: each ⚡ input spends its own flash slot, so two in a post scene take turns. The ⚡ inputs a post
 *  scene binds, over its layers and its finish, at most (also the AI's contract: contract.ts). */
export const POST_FLASH_MAX = 1

/** gl/live.ts bindInto's rule, kept alike: why `key` (`name`, or `name.i` for one component) cannot drive an input of a
 *  node that holds `values` (its def's defaults under its own); nothing when it can. */
function unbindable(key: string, inputs: readonly Input[], values: Record<string, unknown>) {
  const [name, idx] = key.split('.'), i = idx === undefined ? -1 : Number(idx), v = values[name]
  const input = inputs.find((x) => x.name === name)
  if (!input) return `no input ${name}`
  if (!bindable(input)) return `${name} is not bindable`
  if (v === undefined || (i < 0 ? Array.isArray(v) : !(Array.isArray(v) && i < v.length))) return `cannot bind ${key}`
}

/** A scene from outside → its errors (any one refuses it), its warnings (none does) and, without an error, its checked
 *  fresh copy (parseScene's). Step 1 stops at the first shape problem; after it every finding is listed. `at`: a field
 *  path as parseScene writes it. `known.refs`: every def a node other than a toy may name, by id: the catalog AND
 *  gl/finish.ts's `finish` (not in the catalog; without it a post scene fails on post.ref); `sources`: the binding
 *  sources (bind.ts SOURCE_IDS and any custom band); `size`: the stage's draw size in px, at which a buffer without its
 *  own size counts (design L782). The caller passes the defs, so this module never loads the natives (GL, Butterchurn). */
export function checkScene(x: unknown, known: { refs: ReadonlyMap<string, EffectDef>; sources: readonly string[]; size: readonly [number, number] }): { doc?: SceneDoc; errors: Issue[]; warnings: Issue[] } {
  let doc: SceneDoc
  try {
    doc = parseScene(x) // 1 shape
  } catch (e) {
    const { at, message } = e as Error & { at?: string }
    return { errors: [{ at, msg: at ? message.slice(at.length + 2) : message }], warnings: [] }
  }
  const errors: Issue[] = [], warnings: Issue[] = [], flashes: string[] = []
  const source = (b: Binding, at: string) => {
    if (!known.sources.includes(b.source)) errors.push({ at: `${at}.source`, msg: `unknown source ${b.source}` })
  }
  /** Design C8 b: a `layer:<name>` link in layer i reads the one layer of that name, and it lies below i. */
  const link = (c: string, i: number) => {
    const name = c.slice('layer:'.length), js = doc.layers.flatMap((l, j) => (l.name === name ? [j] : []))
    if (!js.length) return `${c} reads nothing: no layer has the name ${name}`
    if (js.length > 1) return `${c} is ambiguous: ${js.map((j) => `layers[${j}]`).join(', ')} have the name ${name}`
    if (js[0] >= i) return `${c} names layers[${js[0]}], which is not below this layer (layers[${i}])`
  }
  /** One node of layer i (-1: the post node). */
  const node = (n: NodeDoc, at: string, i: number, gen: boolean) => {
    const toy = n.ref.startsWith('toy/')
    // ponytail: toyDef memoises every checked code for the session, played or not (as G's compiles do); bound that memo
    // when an AI loop's drafts make it big.
    const def = toy ? (n.code ? toyDef(n) : undefined) : known.refs.get(n.ref) // 2 refs
    if (!def) {
      errors.push(toy ? { at: `${at}.code`, msg: 'missing: a toy/… node holds its code' } : { at: `${at}.ref`, msg: `unknown ref ${n.ref}` })
      return
    }
    // the slot (plan 10.8, finding f): gen a generator, fx a filter but native/finish (gl/live.ts builds it only as post:
    // in fx it is an unknown ref), post native/finish (parseScene), a transition none (the app's fade between scenes); a
    // toy fits gen and fx alike (in fx it reads `input`). Same rule: shaderfile.ts contractOf's slot.
    const slot = gen ? 'gen' : i < 0 ? 'post' : 'fx', fits = n.ref === 'native/finish' ? 'post' : def.kind === 'generator' ? 'gen' : def.kind === 'filter' ? 'fx' : undefined
    if (!toy && fits !== slot) {
      errors.push({ at: `${at}.ref`, msg: fits ? `${n.ref} (${def.kind}) goes in ${fits}, not ${slot}` : `${n.ref} (${def.kind}) is the app's fade between scenes: it goes in no slot` })
      return
    }
    for (const k of Object.keys(n.values ?? {})) if (!def.inputs.some((x) => x.name === k) && !legacySlits(n.ref, k)) warnings.push({ at: `${at}.values.${k}`, msg: `${n.ref} has no input ${k}` }) // 3 values
    const values = { ...defaults(def), ...n.values }
    for (const [k, b] of Object.entries(n.bind ?? {})) { // 4 bindings
      source(b, `${at}.bind.${k}`)
      if (legacySlits(n.ref, k)) continue
      const why = unbindable(k, def.inputs, values)
      if (why) errors.push({ at: `${at}.bind.${k}`, msg: why })
      if (def.flash?.includes(k.split('.')[0])) flashes.push(`${at}.bind.${k}`)
    }
    if (gen && doc.layers[i].blend === 'mask' && !straight(def)) warnings.push({ at: `layers[${i}].blend`, msg: 'this mask hides nothing: its generator writes alpha 1 (a shader keeps its own under // @image alpha)' }) // design C6 b
    if (!toy) return
    const { passes, issues, warnings: w } = splitToy(n.code ?? '', lib) // 5 sections, links, the cap
    errors.push(...issues.map((x) => ({ at: `${at}.code`, ...x })))
    warnings.push(...w.map((x) => ({ at: `${at}.code`, ...x })))
    const bytes = bufferBytes(passes, known.size)
    if (bytes > BUFFER_BYTES_MAX) errors.push({ at: `${at}.code`, msg: `the buffers need ${bytes} bytes at ${known.size.join('x')}: a shader holds at most ${BUFFER_BYTES_MAX}` })
    for (const p of passes) for (const c of new Set(p.channels)) {
      const msg = c.startsWith('layer:') ? link(c, i) : gen && c === 'input' ? "input is the node before, and a generator has none (put this shader in a layer's effects)" : undefined
      if (msg) errors.push({ at: `${at}.code`, pass: p.name, msg })
    }
  }
  doc.layers.forEach((l, i) => {
    node(l.gen, `layers[${i}].gen`, i, true)
    l.fx.forEach((n, k) => node(n, `layers[${i}].fx[${k}]`, i, false))
    for (const [k, b] of Object.entries(l.bind ?? {})) {
      source(b, `layers[${i}].bind.${k}`)
      if (!l.xf && k !== 'opacity' && k !== 'speed') errors.push({ at: `layers[${i}].bind.${k}`, msg: `cannot bind ${k}: the layer has no xf` }) // live.ts LAYER_INPUTS
    }
  })
  if (doc.post) node(doc.post, 'post', -1, false)
  if (doc.post && flashes.length > POST_FLASH_MAX) errors.push({ at: flashes[POST_FLASH_MAX], msg: `a post scene binds one ⚡ input at most: ${flashes.join(', ')} are bound` })
  return { ...(!errors.length && { doc }), errors, warnings }
}
