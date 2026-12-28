// VeeJay Wizard, 2026
// The AI's writing calls (design_gpu_engine_2026-12-04 §5.3, §5.5, §5.6, C5, C10; plan_gpu_engine steps 10.3, 10.4),
// pure: what scene.put plays, where scene.save and version.save write, when scene.open may leave the draft, what a put's
// play warns of. One rule under them all (C5): no AI call changes or removes a scene the user saved by hand.
// shaderfile.ts answerAsk routes the calls (base, the pause, the user's typing); Shader.tsx holds the page's half (the
// stage, the still, the cut).
import type { Ring } from './aidb'
import { sceneCheck } from './contract'
import { parseScene, type SceneDoc, type SceneId } from './doc'
import { dirty, docs, nextScene } from './edit'
import type { Issue } from './fx/toy'
import { BUSY, staleBase } from './shaderfile'

/** What scene.put needs of the page: the draft now, its rev, the user's typing in flight, checkScene's facts, a toy's
 *  compile (gl/live.ts checkToy) and the one-undo-step apply (gl/live.ts panel.setDoc). */
export interface PutTo {
  draft(): SceneDoc
  rev(): number
  busy(): boolean
  known: Parameters<typeof sceneCheck>[1]
  compile: Parameters<typeof sceneCheck>[2]
  apply(doc: SceneDoc): void
}

/** scene.put (design §5.3): `x` checked and every toy compiled (contract.ts sceneCheck), then, unless the draft moved
 *  while they compiled, the draft's doc in one undo step: the scene's layers, finish, name and genre under the draft's
 *  id, star and created (library data, which no AI call changes). Any error changes nothing. `rev`: the draft's after. */
export async function scenePut(x: unknown, base: number, to: PutTo) {
  const { errors, warnings } = await sceneCheck(x, to.known, to.compile)
  if (errors.length) return { ok: false as const, errors, warnings, rev: to.rev(), status: KEPT }
  const why = to.busy() ? BUSY : staleBase(base, to.rev())
  if (why) return { ok: false as const, error: why, rev: to.rev() }
  const d = to.draft()
  to.apply({ ...parseScene(x), id: d.id, star: d.star, created: d.created, ai: undefined })
  return { ok: true as const, warnings, rev: to.rev() }
}

/** A put's refusal: nothing changed, and what to do. */
export const KEPT = 'nothing changed: the last good scene keeps playing; fix the errors (at, pass, line) and put again'

/** The name of an AI save: `<name> (AI)`, the suffix once. */
export const aiName = (name: string) => (name.endsWith(' (AI)') ? name : `${name} (AI)`)

/** scene.save's target (design C5 rule 2), and the ring of its versions: a draft whose stored doc is the AI's (`ai`)
 *  saves over it. Any other draft (a hand-made scene, an imported one, a built-in, one the user saved by hand since, a
 *  New one never stored) saves into the AI copy made for it before (`made`: draft id → copy id; version.save makes it
 *  before the first save) while that copy is still the AI's or not stored yet, else a new id. `asNew`: a new id. Never a
 *  stored scene without `ai`. */
export function saveTarget(draft: SceneDoc, lib: Saves['lib'], made: ReadonlyMap<SceneId, SceneId>, asNew = false): SceneId {
  if (!lib.canSaveCopy(draft.id)) throw Error('The draft is not available for public editing')
  const copy = made.get(draft.id), was = copy === undefined ? undefined : lib.get(copy)
  const reusable = lib.get(draft.id)?.ai ? draft.id : copy !== undefined && (!was || was.ai) ? copy : undefined
  const to = asNew || !reusable ? crypto.randomUUID() : reusable
  if (!lib.canSaveCopy(to)) throw Error('The AI copy is not available for public editing')
  return to
}

/** What the AI's saves need: the library's get and putAi, the versions' ring (aidb.ts), each draft's AI copy (`made`). */
export interface Saves { lib: { get(id: SceneId): SceneDoc | undefined; canSaveCopy(id: SceneId): boolean; putAi(doc: SceneDoc): Promise<unknown> }; ring: Pick<Ring, 'save'>; made: Map<SceneId, SceneId> }
/** The note on the version a scene.save replaced. */
export const REPLACED = 'the stored AI scene that a scene.save replaced'

/** version.save (design §5.5; plan 10.4): the draft as the next version in its save target's ring, the target kept for
 *  the draft (`made`), so a later scene.save writes where its versions are. Resolves n. */
export async function versionSave(d: SceneDoc, s: Saves, note?: string) {
  const to = saveTarget(d, s.lib, s.made)
  if (to !== d.id) s.made.set(d.id, to)
  return s.ring.save(to, d, note)
}

/** scene.save (design C5 rules 2-3, §5.5; plans 10.3, 10.4): the AI document at the draft's save target into that
 *  target's ring first (the one this save replaces: saveTarget never names a hand-saved one), then the draft over it as
 *  the AI's, named `<name> (AI)`. Then the draft's scene goes back to its stored doc and is clean (a New draft has no
 *  stored doc and stays): over the draft's own AI scene that is the doc just stored (`ai`, the name; plan 10.8), and
 *  `rev` moves on, as the cut to another scene moves it. A target other than the draft's own id is another scene, as
 *  after Save as (gl/live.ts saveAs), and the caller moves the editor there. So a hand Save of that scene later never
 *  writes the AI's work over it. Resolves the target. */
export async function aiSave(d: SceneDoc, name: string, asNew: boolean, s: Saves) {
  const to = saveTarget(d, s.lib, s.made, asNew), was = s.lib.get(to)
  if (was) await s.ring.save(to, was, REPLACED)
  if (!s.lib.canSaveCopy(to)) throw Error('The AI copy is not available for public editing')
  await s.lib.putAi({ ...d, id: to, name: aiName(name) })
  if (!s.lib.canSaveCopy(to)) throw Error('The saved copy is unavailable. The draft was kept.')
  s.made.set(d.id, to)
  if (s.lib.get(d.id)) docs.delete(d.id)
  dirty.delete(d.id)
  if (to === d.id) nextScene()
  return to
}

/** Why an AI save is out of the autopilot (design C10): the answer's `reason` beside `rotation: false`. */
export const REWORK = 'an AI save carries the Rework mark: the autopilot leaves it out until the user removes the mark (L, view Rework); a hand pick plays it now'

/** Design C5 rule 4: the draft holds unsaved hand edits, which scene.open would leave behind. It is unsaved (`dirty`)
 *  and changed since the AI's last write to it (`aiRev`: the rev that write left); then a stored scene's draft counts
 *  when it differs from the stored doc, a never-stored one (New) once it has an undo step. */
export const handEdits = (draft: SceneDoc, s: { dirty: boolean; rev: number; aiRev?: number; stored?: SceneDoc; undo: boolean }) =>
  s.dirty && s.rev !== s.aiRev && (s.stored ? JSON.stringify(draft) !== JSON.stringify(s.stored) : s.undo)

/** The refusal of scene.open over hand edits: why, and what ends it. */
export const HAND = (name: string) => `the draft "${name}" holds unsaved hand edits that opening another scene would leave behind: ask the user to save them (Save in G or L), then retry`

/** § Knobs: above this share of frames held back by the flash limiter, a put warns (a hint, never a gate). */
export const LIMITED_WARN = 0.1
/** A put's warnings from its play (design L436): the flash limiter's share, with the fix. No ms warning (R13 rev 3). */
export const playWarnings = (limited: number): Issue[] =>
  limited > LIMITED_WARN ? [{ msg: `the flash limiter held back ${Math.round(limited * 100)} % of frames: move the sound from light (brightness, exposure, flashes) to shape, motion or colour` }] : []
