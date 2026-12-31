import { bindable, type Binding } from '../bind'
import { defaults, legacySlits, type LayerDoc, type NodeDoc, type SceneDoc } from '../doc'
import { toyDef } from '../fx/toydef'
import type { EffectDef, ShaderDef } from '../fx/types'

const direct = (b: Binding) => b.source === 'drop' && !b.clock && b.amount > 0 && b.min !== b.max

// Match gl/live.ts bindInto. Only authored bindings count, never the def's suggestions.
function bound(n: NodeDoc, def?: EffectDef) {
  if (!n.bind) return false
  for (const [key, b] of Object.entries(n.bind)) {
    if (!direct(b) || legacySlits(n.ref, key)) continue
    def ??= toyDef(n)
    const [name, component, extra] = key.split('.')
    const input = def.inputs.find(i => i.name === name)
    if (!input || !bindable(input) || extra !== undefined) continue
    const value = n.values?.[name] ?? defaults(def)[name]
    if (Array.isArray(value)) {
      const i = Number(component)
      if (component && Number.isInteger(i) && i >= 0 && i < value.length) return true
    } else if (value !== undefined && component === undefined) return true
  }
  return false
}

/** A manual D route on stage, independent of the current cooldown, gesture owner or keyboard focus. */
export function studioDrop(doc: SceneDoc, effects: ReadonlyMap<string, EffectDef>, finish: EffectDef) {
  function node(n: NodeDoc, layer?: LayerDoc) {
    if (n.ref.startsWith('toy/')) return !!n.code && bound(n)
    const def = effects.get(n.ref)
    if (!def || def.kind !== (layer ? 'generator' : 'filter')) return false
    if ((def as ShaderDef).raws?.some(([name]) => name === 'syn_Intensity')) return true
    if (n.ref === 'native/fluid') return true
    if (n.ref === 'native/world' && layer?.world?.stage === 'night-shift') return true
    if (n.ref === 'native/slit-vision' || n.ref === 'native/slit-vision-ii') {
      const { gaze, gazeMode } = { ...defaults(def), ...n.values }
      if ((gaze ?? true) && (gazeMode === 2 || gazeMode === 3)) return true
    }
    return bound(n, def)
  }

  for (const l of doc.layers) {
    if (l.bind && Object.entries(l.bind).some(([key, b]) => direct(b)
      && (key === 'opacity' || key === 'speed' || (l.xf && Object.hasOwn(l.xf, key))))) return true
    if (node(l.gen, l) || l.fx.some(n => node(n))) return true
  }
  return doc.post?.ref === finish.id && bound(doc.post, finish)
}
