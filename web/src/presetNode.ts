import { defaults, legacySlits, type SceneDoc, type SceneId } from './doc'
import { scoreError, SLIT_LOOP_SCENE, type Score } from './composition'
import type { NodePath } from './edit'
import type { EffectDef, Input, Value } from './fx/types'
import { factory, presetOf, type Preset } from './presets'
import { faceCutsBind } from './scenes/faceCutsMotion'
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
type Target = NonNullable<ReturnType<typeof presetNode>>
type Values = Record<string, Value>
export type ClipTarget = Pick<Target, 'path' | 'ref' | 'def'> & { baseline: Values; clips: Values[] }
export type CueGuard = (() => boolean) & { target?: ClipTarget }

function accepts(i: Input, v: Value) {
  const bounded = (x: unknown, k: number) => {
    const lo = Array.isArray(i.min) ? i.min[k] : i.min
    const hi = Array.isArray(i.max) ? i.max[k] : i.max
    return typeof x === 'number' && Number.isFinite(x) &&
      (typeof lo !== 'number' || x >= lo) && (typeof hi !== 'number' || x <= hi)
  }
  if (i.type === 'bool') return typeof v === 'boolean'
  if (i.type === 'float' || i.type === 'long') return typeof v === 'number' && bounded(v, 0) &&
    (i.type === 'float' || Number.isInteger(v)) && (!i.values || i.values.includes(v))
  if (!Array.isArray(v) || v.length !== (i.type === 'color' ? 4 : 2)) return false
  for (let k = 0; k < v.length; k++) if (!Object.hasOwn(v, k) || !bounded(v[k], k)) return false
  return true
}

function inputs(t: Target) {
  return t.def.inputs.filter(i => ['float', 'long', 'bool', 'point2D', 'color'].includes(i.type) && !t.def.flash?.includes(i.name))
}

/** The same filter serves the picker and entry. A partial preset may only override eligible inputs. */
export function fragmentPresets(t: Target) {
  const eligible = new Map(inputs(t).map(i => [i.name, i]))
  return t.list.filter(p => p.name.trim() && t.list.filter(q => q.name === p.name).length === 1 &&
    Object.entries(p.values).every(([key, v]) => {
      const i = eligible.get(key) ?? legacySlits(t.ref, key)
      return !!i && accepts(i, v)
    }))
}

function stock(doc: SceneDoc) {
  const [l] = doc.layers
  if (doc.id !== SLIT_LOOP_SCENE || doc.layers.length !== 1 || doc.post ||
    l.gen.ref !== 'native/slit-vision-ii' || l.gen.code !== undefined || l.fx.length ||
    l.blend !== 'normal' || l.opacity !== 1 || l.speed !== 1 || l.res !== 1 ||
    l.world || l.mask || l.clip || l.xf || Object.keys(l.bind ?? {}).length) return false
  const bindings = l.gen.bind
  return bindings && Object.keys(bindings).length === Object.keys(faceCutsBind).length &&
    Object.entries(faceCutsBind).every(([name, expected]) => {
      const actual = bindings[name]
      return actual && Object.keys(actual).length === Object.keys(expected).length &&
        Object.entries(expected).every(([k, v]) => actual[k as keyof typeof actual] === v)
    })
}

function sameTarget(a: Target | undefined, b: Target | undefined) {
  return a === b || !!a && !!b && a.ref === b.ref && a.def === b.def &&
    a.path.layer === b.path.layer && a.path.node === b.path.node
}

function scoreGuard(scene: SceneId, score: Score, saved: Lookup, working: Lookup,
  resolve: (doc: SceneDoc) => Target | undefined): CueGuard {
  const { fragments } = score
  const portrait = fragments.some(f => f.portrait)
  const source = saved(scene)
  const initial = source && resolve(source)
  const named = fragments.map(f => f.preset ? initial?.list.find(p => p.name === f.preset) : undefined)

  function matches(doc: SceneDoc, t: Target | undefined) {
    if (doc.id !== scene || !sameTarget(initial, t) || (portrait && !stock(doc))) return false
    if (!t) return fragments.every(f => !f.preset && !f.portrait)
    if (!inputs(t).every(i => accepts(i, t.cur[i.name]))) return false
    const choices = fragmentPresets(t)
    return fragments.every((f, k) => {
      const p = named[k]
      return !f.preset || !!p && p.name === f.preset && choices.includes(p) &&
        (f.portrait !== 'phrase' || factory(t.ref).includes(p))
    })
  }

  const check: CueGuard = () => {
    const a = saved(scene), b = working(scene)
    if (!a || !b || scoreError(scene, score)) return false
    const t = resolve(a)
    if (!matches(a, t) || (a !== b && !matches(b, resolve(b)))) return false
    if (t && !check.target) {
      const { path, ref, def } = t
      const baseline = structuredClone(Object.fromEntries(inputs(t).map(i => [i.name, t.cur[i.name]])))
      const clips = named.map(p => structuredClone({ ...baseline, ...p?.values }))
      check.target = { path, ref, def, baseline, clips }
    }
    return true
  }
  return check
}

/** Nodes have no stored ID. Pin their path and effect, plus the actual named preset (Save replaces it).
 *  Keep this check for one command, so a substitution between request and entry fails too. */
export function presetGuard(cue: Pick<Cue, 'scene' | 'preset' | 'composition'>, saved: Lookup, working: Lookup,
  resolve: (doc: SceneDoc) => ReturnType<typeof presetNode>): CueGuard {
  const { scene, preset, composition } = cue
  if (composition) return scoreGuard(scene, composition, saved, working, resolve)
  if (!preset) return () => cue.scene === scene && cue.preset === preset
  function target(doc?: SceneDoc) {
    return doc?.id === scene ? resolve(doc) : undefined
  }
  const initial = target(saved(scene))
  const named = initial?.list.find(p => p.name === preset)
  function matches(doc?: SceneDoc) {
    const t = target(doc)
    return !!named && !!t && sameTarget(initial, t) &&
      t.list.find(p => p.name === preset) === named
  }
  return () => cue.scene === scene && cue.preset === preset && matches(saved(scene)) && matches(working(scene))
}
