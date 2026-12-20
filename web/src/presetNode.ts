import { defaults, type SceneDoc, type SceneId } from './doc'
import type { NodePath } from './edit'
import type { EffectDef } from './fx/types'
import { factory, presetOf, type Preset } from './presets'
import type { Cue } from './setlist'

/** Playback order: bottom layer first, generator before effects, factory presets before user presets. */
export function presetNode(doc: SceneDoc, catalog: ReadonlyMap<string, EffectDef>, presets: (ref: string) => readonly Preset[]) {
  for (const [layer, { gen, fx }] of doc.layers.entries())
    for (const [k, n] of [gen, ...fx].entries()) {
      const def = catalog.get(n.ref), own = factory(n.ref)
      const list = [...own, ...presets(n.ref)]
      if (!def || !list.length) continue
      const cur = { ...defaults(def), ...n.values }
      const path: NodePath = { layer, node: k ? k - 1 : 'gen' }
      return { path, ref: n.ref, def, list, factory: own.length, cur, now: presetOf(list, cur) }
    }
}

type Lookup = (id: SceneId) => SceneDoc | undefined

/** Nodes have no stored ID. Pin their path and effect, plus the actual named preset (Save replaces it).
 *  Keep this check for one command, so a substitution between request and entry fails too. */
export function presetGuard(cue: Pick<Cue, 'scene' | 'preset'>, saved: Lookup, working: Lookup,
  resolve: (doc: SceneDoc) => ReturnType<typeof presetNode>) {
  const { scene, preset } = cue
  if (!preset) return () => cue.scene === scene && cue.preset === preset
  function target(doc?: SceneDoc) {
    return doc?.id === scene ? resolve(doc) : undefined
  }
  const initial = target(saved(scene))
  const named = initial?.list.find(p => p.name === preset)
  function matches(doc?: SceneDoc) {
    const t = target(doc)
    return !!initial && !!named && !!t && t.ref === initial.ref && t.def === initial.def &&
      t.path.layer === initial.path.layer && t.path.node === initial.path.node &&
      t.list.find(p => p.name === preset) === named
  }
  return () => cue.scene === scene && cue.preset === preset && matches(saved(scene)) && matches(working(scene))
}
