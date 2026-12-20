// Presets (user 2026-11-20: «одна сцена… возможность выбирать пресеты, как у них»): a named set of input values for one
// node (a native or a shader, by its ref), applied onto the edited scene's node in one undo step (gl/live.ts
// panel.setValues). Never a scene nor a library entry. The factory's ship per ref: vs3/presets.json, written once by
// scripts/vs3-presets.mjs from the friends' factory list (every vs3 scene's, 2026-11-21; their post chain and macros
// on the look inputs, plan_vs3_engine S7.1), each with its thumb in public/vs3/thumbs/presets/. The user's are kept
// beside the marks (library.ts), as are the ☆ favourites of both (ui/Presets.tsx, the browser).
import type { EffectDef, Value } from './fx/types'
import FACTORY from './vs3/presets.json'

/** `thumb`: a factory preset's picture, a file in public/vs3/thumbs/presets/ (thumbUrl). */
export interface Preset { name: string; values: Record<string, Value>; thumb?: string }

/** native/finish's looks (GPU engine 6.3): the Look block's picker (ui/Panel.tsx Looks), no thumbs, never in the
 *  browser. The grade and the bloom, never the scene's exposure nor ⚡ hit; each holds the same keys, so a pick lands
 *  the same from any look. Clean is the finish's defaults. Tuned by eye on Cosmic Portal HDR. */
const LOOKS: Preset[] = [
  { name: 'Clean', values: { bloom: 0.04, radius: 1, aber: 0, vignette: 0, grain: 0, contrast: 1, saturation: 1, tint: [1, 1, 1, 0.5] } },
  { name: 'Film', values: { bloom: 0.15, radius: 2, aber: 0.6, vignette: 0.5, grain: 1.6, contrast: 0.85, saturation: 0.75, tint: [1, 0.85, 0.62, 0.5] } },
  { name: 'Neon punch', values: { bloom: 0.45, radius: 1.5, aber: 1.2, vignette: 0.25, grain: 0, contrast: 1.4, saturation: 1.8, tint: [1, 1, 1, 0.5] } },
  { name: 'Bleach', values: { bloom: 0.08, radius: 1, aber: 0, vignette: 0.3, grain: 0.5, contrast: 1.6, saturation: 0.3, tint: [0.9, 0.97, 1, 0.3] } },
  { name: 'Dream', values: { bloom: 0.6, radius: 3, aber: 0.8, vignette: 0.35, grain: 0, contrast: 0.8, saturation: 1.15, tint: [1, 0.8, 1, 0.5] } },
]
// Leave manual eye placement and the rhythm bindings alone when changing the score.
const PRINT = { ink: [.01, 1, .49, 1], zoom: 1, contour: .84, slits: 1 }
const EYES = { ...PRINT, gaze: false, gazeMode: 0 }
const GAZE = { ...EYES, passage: 0, gaze: true }
const SLIT: Preset[] = [
  { name: 'Journey', thumb: 'slit-journey.jpg', values: { ...EYES, passage: 1 } },
  { name: 'Eyes', thumb: 'slit-eyes.jpg', values: { ...EYES, passage: 0 } },
  { name: 'Gaze', thumb: 'slit-gaze.jpg', values: GAZE },
]
const PORTRAITS: Preset[] = [
  { name: 'Clean Drop', thumb: 'slit-clean-drop.jpg', values: { ...PRINT, gazeMode: 3 } },
  { name: 'Original', thumb: 'slit-gaze.jpg', values: { ...PRINT, gazeMode: 1 } },
  { name: 'Phaser', thumb: 'slit-phaser.jpg', values: { ...PRINT, gazeMode: 2 } },
]
const ALL = { ...FACTORY, 'native/finish': LOOKS, 'native/slit-vision': SLIT, 'native/slit-vision-ii': PORTRAITS } as Record<string, Preset[] | undefined>
/** A ref's factory presets. */
export const factory = (ref: string): readonly Preset[] => ALL[ref] ?? []
/** The refs with factory presets, in presets.json's order (the browser's: the finish's looks stay out). */
export const factoryRefs = Object.keys(FACTORY)
/** A thumb's URL under the app's base (a deploy's sub-path). */
export const thumbUrl = (thumb: string) => `${import.meta.env.BASE_URL}vs3/thumbs/presets/${thumb}`

/** A preset's value against the node's: a colour or a point item by item. */
const same = (a: Value | undefined, b: Value) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]))
/** The first preset whose every value the node holds now (`cur`: its doc values over the def's defaults); undefined:
 *  custom. */
export const presetOf = (list: readonly Preset[], cur: Readonly<Record<string, Value>>) => list.find((p) => Object.entries(p.values).every(([k, v]) => same(cur[k], v)))

/** What Save as preset keeps of a node: each value-bearing input's value, less the def's ⚡ inputs (an impulse drives
 *  them), events and texts (a preset is a look: native/text keeps its words). */
export const savable = (def: EffectDef, cur: Readonly<Record<string, Value>>): Record<string, Value> =>
  Object.fromEntries(def.inputs.filter((i) => i.type !== 'event' && i.type !== 'text' && !def.flash?.includes(i.name) && cur[i.name] !== undefined).map((i) => [i.name, cur[i.name]]))

// The preset glide (user 2026-11-21, the donor's preset morph: original main.js stepPresetMorph, its palette's time in
// kit/lib/palette.js): a picked preset's values arrive over MORPH_S, not at once (gl/live.ts Live.glide).
/** s */
export const MORPH_S = 1.8
/** The glide's in-out ease of its time share `k` (clamped to 0 … 1): the donor's cosine. */
export const ease = (k: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, k)))) / 2
/** One node's glide: the values on screen it starts from, the preset's, the inputs that ease, its first frame's time
 *  (NaN until that frame). */
export interface Glide { from: Record<string, Value>; to: Record<string, Value>; eased: ReadonlySet<string>; t0: number }
/** A glide onto `values` from `cur`, the node's values on screen (mid-glide: the in-between ones). `prev`: the node's
 *  unfinished glide, whose other inputs glide on to their targets. */
export function glideTo(cur: Readonly<Record<string, unknown>>, values: Readonly<Record<string, Value>>, eased: ReadonlySet<string>, prev?: Glide): Glide {
  const to = { ...prev?.to, ...values }
  const from = Object.fromEntries(Object.keys(to).map((k) => [k, Array.isArray(cur[k]) ? [...(cur[k] as number[])] : (cur[k] as Value)])) // a copy: a binding writes into the live array
  return { from, to, eased, t0: NaN }
}
/** The glide's values `k` of the way through it (by time; from 1 on exactly `to`): an `eased` number, or each item of
 *  an eased colour or point, follows the ease; any other value (a select, a checkbox) switches at the midpoint. */
export function between(g: Glide, k: number): Record<string, Value> {
  if (k >= 1) return { ...g.to }
  const e = ease(k)
  return Object.fromEntries(Object.entries(g.to).map(([n, b]) => {
    const a = g.from[n]
    if (!g.eased.has(n) || a === undefined) return [n, k < 0.5 && a !== undefined ? a : b]
    if (typeof a === 'number' && typeof b === 'number') return [n, a + (b - a) * e]
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return [n, b.map((x: number, i) => a[i] + (x - a[i]) * e)]
    return [n, k < 0.5 ? a : b]
  }))
}
/** One frame of every node's glide (live.ts, one per node: a pick on one never cuts another's short, backlog L76):
 *  each one's values at `time` into its node; a done one leaves `on`. */
export function glideFrame<U>(on: Map<U, Glide>, time: number, write: (u: U, name: string, v: Value) => void) {
  for (const [u, g] of on) {
    if (Number.isNaN(g.t0)) g.t0 = time // its first frame: the values it found
    const k = (time - g.t0) / MORPH_S
    for (const [name, v] of Object.entries(between(g, k))) write(u, name, v)
    if (k >= 1) on.delete(u)
  }
}
