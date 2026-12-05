// VeeJay Wizard, 2026
// The AI's writing calls (design_gpu_engine_2026-12-04 §5.3, §5.5, §5.6, C5, C10; plan_gpu_engine step 10.3), pure: what
// scene.put plays, where scene.save writes, when scene.open may leave the draft, what a put's play warns of. One rule
// under them all (C5): no AI call changes or removes a scene the user saved by hand. shaderfile.ts answerAsk routes the
// calls (base, the pause, the user's typing); Shader.tsx holds the page's half (the stage, the still, the library).
import { sceneCheck } from './contract'
import { parseScene, type SceneDoc, type SceneId } from './doc'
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

/** scene.save's target (design C5 rule 2): a draft whose stored doc is the AI's (`ai`) saves over it. Any other draft (a
 *  hand-made scene, an imported one, a built-in, one the user saved by hand since, a New one never stored) saves into
 *  the AI copy made for it before (`made`: draft id → copy id) while that copy is still the AI's, else a new id. `asNew`:
 *  a new id. Never a stored scene without `ai`. */
export function saveTarget(draft: SceneDoc, lib: { get(id: SceneId): SceneDoc | undefined }, made: ReadonlyMap<SceneId, SceneId>, asNew = false): SceneId {
  const ais = (id: SceneId | undefined): id is SceneId => id !== undefined && lib.get(id)?.ai === true
  if (asNew) return crypto.randomUUID()
  if (ais(draft.id)) return draft.id
  const copy = made.get(draft.id)
  return ais(copy) ? copy : crypto.randomUUID()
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
