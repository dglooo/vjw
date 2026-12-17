// The panel's edits to a scene (design E6), pure: `gl/live.ts` applies each one to the edited scene's live instance. A
// built-in is immutable, so a scene's first edit clones it into `docs` under the same id; every edit marks it dirty
// (unsaved: the library clears that on save, S6). Each op takes the scene's current doc, as `live` finds it.
import type { PresetId } from './audio/presets'
import type { Binding } from './bind'
import { LAYERS_MAX, type Blend, type Clip, type LayerDoc, type MaskMode, type NodeDoc, type SceneDoc, type SceneId, type Xf } from './doc'
import { emptyWorld, type WorldSpec } from './world/spec'
import type { Value } from './fx/types'

/** number: an fx index; 'post': the scene's finish (doc.post, GPU engine 2.8), whose `layer` is never read (POST's 0). */
export type NodePath = { layer: number; node: 'gen' | 'layer' | 'post' | number }
export const POST: NodePath = { layer: 0, node: 'post' }
const LAYER_VALUES: readonly string[] = ['opacity', 'speed', 'res']

/** Scenes held in memory, found by `live` ahead of the built-ins: the edited copies, and ?bench's test docs. */
export const docs = new Map<SceneId, SceneDoc>()
/** The scenes edited since they were last saved. */
export const dirty = new Set<SceneId>()
let editCount = 0
/** The AI's `rev` (GPU engine 10.2, design L448): the edits so far. Every change to a scene's doc here adds to it (each
 *  goes through editable(); an undo or a redo runs its op again, so it counts too); it never goes back. One count for
 *  every scene, not one each: an AI's `base` then goes stale on any hand edit after its read, also one made after a
 *  switch to another scene. */
export const rev = () => editCount
/** The draft became another scene (app.ts, wherever the edited scene changes: a cut, scene.open, G's new draft, Save
 *  as): `rev` moves on too, so a `base` read on one scene never passes on another (plan 10.3). */
export const nextScene = () => void editCount++

/** The scene's own copy, cloned on its first edit; marks the scene dirty and counts the edit (rev). */
function editable(doc: SceneDoc): SceneDoc {
  let d = docs.get(doc.id)
  if (!d) docs.set(doc.id, (d = structuredClone(doc)))
  dirty.add(doc.id)
  editCount++
  return d
}

const nodeAt = (d: SceneDoc, p: NodePath) => (p.node === 'post' ? d.post! : p.node === 'gen' ? d.layers[p.layer].gen : d.layers[p.layer].fx[p.node as number])
/** The finish's light never takes a binding (design L525, I-FL1). ponytail: finish.ts's `bindable: false` inputs by
 *  name, so edit.ts stays free of GL; a new one joins this list. */
const POST_FIXED: readonly string[] = ['exposure', 'bloom']

/** A new node for an effect, with its suggested bindings (VJW_BIND, design E3) copied. */
export const newNode = (ref: string, bind?: Readonly<Record<string, Binding>>): NodeDoc => (bind ? { ref, bind: structuredClone(bind) } : { ref })

// The set ops return the old value, for undo (design S3). Unset (undefined, null) deletes the key, and the record with
// its last key, so the undo of a first value or binding gives back the doc it found.

/** A node's input value, or a layer's opacity, speed or res (other layer keys are ignored); undefined: the default. */
export function setValue(doc: SceneDoc, p: NodePath, input: string, v: Value | undefined) {
  const d = editable(doc)
  if (p.node === 'layer') {
    const l = d.layers[p.layer]
    const old = l[input as 'res']
    if (LAYER_VALUES.includes(input)) l[input as 'res'] = v as number
    return old
  }
  const n = nodeAt(d, p)
  const old = n.values?.[input]
  if (v !== undefined) (n.values ??= {})[input] = v
  else if (n.values) {
    delete n.values[input]
    if (!Object.keys(n.values).length) delete n.values
  }
  return old
}

/** Several of one node's inputs at once (a preset, presets.ts): exactly those keys. Returns their old values (undefined:
 *  the default), for undo. */
export const setValues = (doc: SceneDoc, p: NodePath, values: Readonly<Record<string, Value | undefined>>) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, setValue(doc, p, k, v)]))

/** Binds a node's input (`name`, or `name.i` for one component) or a layer's opacity/speed; null unbinds it. False:
 *  refused (the finish's exposure or bloom), nothing changed. */
export function setBinding(doc: SceneDoc, p: NodePath, key: string, b: Binding | null) {
  if (b && p.node === 'post' && POST_FIXED.includes(key)) return false
  const d = editable(doc)
  const o: { bind?: Record<string, Binding> } = p.node === 'layer' ? d.layers[p.layer] : nodeAt(d, p)
  const old = o.bind?.[key] ?? null
  if (b) (o.bind ??= {})[key] = b
  else if (o.bind) {
    delete o.bind[key]
    if (!Object.keys(o.bind).length) delete o.bind
  }
  return old
}

export function setBlend(doc: SceneDoc, layer: number, b: Blend) {
  const l = editable(doc).layers[layer]
  const old = l.blend
  l.blend = b
  return old
}

/** The layer's camera mask (S1.5): 'person' | 'background', undefined clears it. */
export function setMask(doc: SceneDoc, layer: number, m: MaskMode | undefined): MaskMode | undefined {
  const l = editable(doc).layers[layer]
  const old = l.mask
  if (m === undefined) delete l.mask
  else l.mask = m
  return old
}

/** The layer's frame clip (the show composition): inside or outside the scene's frame layer, undefined clears it. */
export function setClip(doc: SceneDoc, layer: number, c: Clip | undefined): Clip | undefined {
  const l = editable(doc).layers[layer]
  const old = l.clip
  if (c === undefined) delete l.clip
  else l.clip = c
  return old
}

/** The layer's transform (GPU engine 4.1): undefined clears it (the whole stage) and drops its x…rot bindings, which
 *  bind nothing without it (backlog L72); `bind` puts such bindings back (the undo). Returns what undoes it: the old xf
 *  and the bindings dropped. The caller keeps the doc's ranges. */
export function setXf(doc: SceneDoc, layer: number, xf: Xf | undefined, bind: LayerDoc['bind'] = {}): [Xf | undefined, NonNullable<LayerDoc['bind']>] {
  const l = editable(doc).layers[layer]
  const old = l.xf
  const dropped: NonNullable<LayerDoc['bind']> = {}
  if (xf === undefined) {
    delete l.xf
    for (const k of ['x', 'y', 'scale', 'rot'] as const) {
      if (!l.bind?.[k]) continue
      dropped[k] = l.bind[k]
      delete l.bind[k]
    }
    if (l.bind && !Object.keys(l.bind).length) delete l.bind
  } else {
    l.xf = xf
    if (Object.keys(bind).length) l.bind = { ...l.bind, ...bind }
  }
  return [old, dropped]
}

/** The layer's name (what a `layer:<name>` link reads): undefined clears it. The caller keeps doc.ts's charset; a bad
 *  one fails at Save (library.put parses). */
export function setName(doc: SceneDoc, layer: number, name: string | undefined): string | undefined {
  const l = editable(doc).layers[layer]
  const old = l.name
  if (name === undefined) delete l.name
  else l.name = name
  return old
}

/** The scene's finish (doc.post): a native/finish node turns the post path on, undefined turns it off. */
export function setPost(doc: SceneDoc, n: NodeDoc | undefined): NodeDoc | undefined {
  const d = editable(doc)
  const old = d.post
  if (n === undefined) delete d.post
  else d.post = n
  return old
}

/** The whole scene (the AI's scene.put, GPU engine 10.3): `next` under the scene's id. Returns the doc it replaced. */
export function setDoc(doc: SceneDoc, next: SceneDoc) {
  const old = editable(doc)
  docs.set(doc.id, { ...next, id: doc.id })
  return old
}

/** The scene's genre profile (doc.ts): a preset id, undefined clears it (the scene follows the top bar). */
export function setGenre(doc: SceneDoc, g: PresetId | undefined): PresetId | undefined {
  const d = editable(doc)
  const old = d.genre
  if (g === undefined) delete d.genre
  else d.genre = g
  return old
}

// The structural ops (design S2). Each one's inverse, for undo: addFx ↔ removeFx, moveFx(from, to) ↔ moveFx(to, from),
// setGen ↔ setGen(the old gen), insertLayer ↔ removeLayer, moveLayer(from, to) ↔ moveLayer(to, from).

/** Inserts an effect into a layer's chain at `at`; appends it without. */
export function addFx(doc: SceneDoc, layer: number, n: NodeDoc, at?: number) {
  const fx = editable(doc).layers[layer].fx
  fx.splice(at ?? fx.length, 0, n)
}

/** Removes one effect and returns it. */
export function removeFx(doc: SceneDoc, layer: number, i: number) {
  return editable(doc).layers[layer].fx.splice(i, 1)[0]
}

/** Moves a[from] so that it ends up at index `to` (gl/live.ts moves the built nodes and layers with it too). */
export function move<T>(a: T[], from: number, to: number) {
  a.splice(to, 0, ...a.splice(from, 1))
}
export const moveFx = (doc: SceneDoc, layer: number, from: number, to: number) => move(editable(doc).layers[layer].fx, from, to)
export const moveLayer = (doc: SceneDoc, from: number, to: number) => move(editable(doc).layers, from, to)

/** Replaces a layer's generator and returns the old one. */
export function setGen(doc: SceneDoc, layer: number, n: NodeDoc, world?: WorldSpec) {
  const l = editable(doc).layers[layer]
  const old = l.gen
  l.gen = n
  if (n.ref === 'native/world') l.world = world ?? emptyWorld()
  else delete l.world
  return old
}

export function setWorld(doc: SceneDoc, layer: number, next: WorldSpec) {
  const l = editable(doc).layers[layer]
  const old = l.world!
  l.world = next
  return old
}

/** Inserts a layer at `at` (0 = bottom), unless the scene has LAYERS_MAX already: false then, nothing changed. */
export function insertLayer(doc: SceneDoc, l: LayerDoc, at: number) {
  if (doc.layers.length >= LAYERS_MAX || (l.world && doc.layers.some(other => other.world))) return false
  editable(doc).layers.splice(at, 0, l)
  return true
}

/** A new layer at normal, opacity 1. */
export const newLayer = (gen: NodeDoc): LayerDoc => ({ gen, ...(gen.ref === 'native/world' && { world: emptyWorld() }), fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 })

/** A new top layer (insertLayer's limit). */
export const addLayer = (doc: SceneDoc, gen: NodeDoc) => insertLayer(doc, newLayer(gen), doc.layers.length)

/** The editor's New (2b S2.4): a one-layer scene under a fresh id, held in `docs` and dirty, so `live` finds it before
 *  it is ever saved. ponytail: a draft left unsaved stays in `docs` for the session; drop it on cut-away if that weighs. */
export function newScene(gen: NodeDoc): SceneDoc {
  const d: SceneDoc = { v: 1, id: crypto.randomUUID(), name: 'New scene', star: false, layers: [newLayer(gen)] }
  docs.set(d.id, d)
  dirty.add(d.id)
  return d
}

/** iTime on the music (after the friends' vs3 shader scene, where any pasted shader surges on the drop): a shader
 *  editor layer's clock runs at 0.6× between kicks and leaps on each one (2×, back in 0.3 s). Its layer's speed
 *  binding, so the editor (L) changes or removes it. */
export const MUSIC_TIME: Binding = { source: 'kick', amount: 1, attack: 0.02, release: 0.3, min: 0.6, max: 2 }

/** The shader editor's New (vs3 port): New's draft, its one layer playing Shadertoy `code` on MUSIC_TIME. */
export function newShader(code: string): SceneDoc {
  const d = newScene({ ref: `toy/${crypto.randomUUID()}`, code, credit: '' })
  d.name = 'New shader'
  d.layers[0].bind = { speed: { ...MUSIC_TIME } }
  return d
}

/** The Shadertoy code of a scene's layer `layer` (0: the bottom), when its generator plays one: what the shader editor
 *  opens (its layer target, plan_gpu_engine 7.4). */
export function toyCode(d: SceneDoc, layer = 0) {
  const g = d.layers[layer]?.gen
  return g?.ref.startsWith('toy/') ? g.code : undefined
}

/** Removes a layer and returns it, unless it is the last one: false then, nothing changed. */
export function removeLayer(doc: SceneDoc, i: number) {
  if (doc.layers.length <= 1) return false
  return editable(doc).layers.splice(i, 1)[0]
}
