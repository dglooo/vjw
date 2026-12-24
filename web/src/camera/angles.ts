// The Camera Mixer's angle list (design_multicam MC1, MC5, MC6; response M2, M3, M6), pure: what is stored, what a damaged
// or missing store reads as, where the picture goes when its source is lost, what each angle's row says, and when a press
// cuts. Then the list in use, its take (S4.3), which cuts through camera.ts air(), and its failover to the main angle (S4.4).
// camera.ts owns the sources and never imports this module.
import { ZERO_SYNC, type Sync } from '../audio/sync'
import { held } from '../gl/post'
import type { LightGate } from '../lightGate'
import { air, closeSource, holdAir, sourceStatus, type SourceRef } from './camera'
import type { Crop } from './crop'
import { ranges, type Axis } from './frameSettings'

/** One angle: a device, or a part of one (two angles may share a device), or the local clip. `name` is free text.
 *  `enabled` is the operator's word: only an enabled angle opens its device (R7). No `mask`: a take leaves the person
 *  mask's edge and softness as they are. */
export interface Angle { name: string; source: SourceRef | null; enabled: boolean; crop: Crop; mirror: boolean; mask?: { edge: number; softness: number } }
export type Timing = 'now' | 'beat' | 'bar'
export interface AngleList { v: 1; angles: Angle[]; main: number; timing: Timing } // ≤ 4 angles; main = its index, 0 in an empty list
export type AngleState = 'off' | 'opening' | 'warm' | 'stalled' | 'missing' | 'failed'

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const within = (x: unknown, keys: Axis[]) =>
  isObj(x) && keys.every((k) => typeof x[k] === 'number' && x[k] >= ranges[k][0] && x[k] <= ranges[k][1])
const isSource = (x: unknown) => x === null || (isObj(x) && (x.kind === 'device'
  ? typeof x.id === 'string' && x.id !== '' && typeof x.label === 'string'
  : x.kind === 'file' && typeof x.name === 'string'))
const isAngle = (x: unknown) => isObj(x) && typeof x.name === 'string' && isSource(x.source) &&
  typeof x.enabled === 'boolean' && typeof x.mirror === 'boolean' && within(x.crop, ['zoom', 'panX', 'panY']) &&
  (x.mask === undefined || within(x.mask, ['edge', 'softness']))
const isList = (x: unknown): x is AngleList => isObj(x) && x.v === 1 &&
  Array.isArray(x.angles) && x.angles.length <= 4 && x.angles.every(isAngle) &&
  Number.isInteger(x.main) && Number(x.main) >= 0 && Number(x.main) < Math.max(1, x.angles.length) &&
  (x.timing === 'now' || x.timing === 'beat' || x.timing === 'bar')

/** The stored list, taken whole or not at all: anything wrong in it reads as no list. Then the one camera saved before the
 *  list existed (`legacyId`) is the main angle, on, as Start opens it today; without one the list is empty. Never throws,
 *  writes nothing. */
export function parseAngles(raw: string | null, legacyId: string | null): AngleList {
  try {
    const l: unknown = JSON.parse(raw ?? 'null')
    if (isList(l)) return l
  } catch {
    // not JSON: no list
  }
  return {
    v: 1,
    angles: legacyId ? [{ name: '', source: { kind: 'device', id: legacyId, label: '' }, enabled: true, crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true }] : [],
    main: 0,
    timing: 'now',
  }
}

/** The list as it is stored: a clip is this session's only (M6), a page cannot reopen a file. */
export function stored(l: AngleList): AngleList {
  return { ...l, angles: l.angles.map((a) => (a.source?.kind === 'file' ? { ...a, source: null } : a)) }
}

/** Where the picture goes by itself (MC5, M3): null = it stays, the source on air is not `lost`; else the main angle when
 *  it can go on air (`warm`), or 'off'. Never another angle: the operator did not ask for that camera. */
export function fallback(l: AngleList, air: number, lost: boolean, warm: (i: number) => boolean): number | 'off' | null {
  if (!lost) return null
  return l.main !== air && warm(l.main) ? l.main : 'off'
}

/** What the angle's row says. `status` is its source's, null when it never opened or closed. An open source speaks for
 *  itself: `deviceIds` (listCameras) is empty until a camera is allowed, also while the first one opens. It only tells a
 *  camera that is gone from one that is there and refuses. */
export function angleState(a: Angle, deviceIds: readonly string[], status: ReturnType<typeof sourceStatus>): AngleState {
  if (!a.enabled) return 'off'
  if (!a.source || !status) return 'missing'
  if (status.state !== 'ended') return status.state
  if (a.source.kind === 'file') return 'failed'
  return status.fail && deviceIds.includes(a.source.id) ? 'failed' : 'missing'
}

/** s, the take on the one light record (lightGate.ts). It waits TAKE_GAP after the last light move. From HOLD_AHEAD before
 *  its line it keeps the others out: they need .5 s. Its flash slots stay held for HOLD_AFTER past the cut (takeStep). */
export const HOLD_AHEAD = 0.5, TAKE_GAP = 0.4, HOLD_AFTER = 0.1
/** A take that waits, however long. `beat`, `bar`: the counts on its last frame. `forced`: a failover (M3). */
export type Pending = { angle: number; beat: number; bar: number; forced: boolean }
/** Its frame. `last`: gate.last as it was before this frame's write (N3). `admit` spends a flash: a yes must cut. */
export interface TakeIn { t: number; sync: Sync; timing: Timing; air: number; warm(i: number): boolean; last: number; admit(): boolean }

/** The last press wins, whatever waited. One for the angle on air takes it back; one for the angle that a failover waits for
 *  leaves it a failover, which waits for no line. */
export function press(p: Pending | null, angle: number, i: Pick<TakeIn, 'sync' | 'air'>): Pending | null {
  return angle === i.air ? null : { angle, beat: Math.floor(i.sync.beat), bar: Math.floor(i.sync.bar), forced: p?.angle === angle && p.forced }
}

/** One frame of the take that waits (M2). `commit`: the angle to cut to now, or null; the one on air is legal, for a view
 *  edit. `refused`: its line came and the angle is not warm, the shot stays (R7). `hold`: keep the gate, also as it cuts. */
export function stepTake(p: Pending | null, i: TakeIn): { pending: Pending | null; commit: number | null; hold: boolean; refused: boolean } {
  const out = { pending: null, commit: null, hold: false, refused: false }
  if (!p) return out
  const { timing, sync: { bpm, beat, bar } } = i
  const next = { ...p, beat: Math.floor(beat), bar: Math.floor(bar) } // on every frame: the timing can change while it waits
  const now = p.forced || timing === 'now' || !bpm
  if (now || next[timing] !== p[timing]) { // its line; a grid that jumps, back too, is one
    if (!i.warm(p.angle)) return { ...out, refused: true }
    if (i.t - i.last >= TAKE_GAP && i.admit()) return { ...out, commit: p.angle, hold: true }
  }
  const left = timing === 'beat' ? next.beat + 1 - beat : 4 * (next.bar + 1 - bar) // beats to the next line
  return { ...out, pending: next, hold: now || (left * 60) / bpm <= HOLD_AHEAD }
}

let list = parseAngles(null, null)
let onAir = -1 // its angle on air, -1: none of them
let pending: Pending | null = null
let cutAt = -Infinity // s, the last cut
let grid = ZERO_SYNC // the last frame's: a press comes between two frames
let lost = false // the source on air was, on the last frame; one that closed stays so until a take lands

/** A new list, at Start: none of its angles is on air yet, and nothing waits. */
export function setList(l: AngleList) {
  list = l
  onAir = -1
  pending = null
  lost = false
}

/** camera.ts's key of an angle's source; '' = it has none. */
const key = (i: number) => {
  const { source: s } = list.angles[i]
  return s?.kind === 'file' ? 'file' : (s?.id ?? '')
}
/** The angle can go on air: enabled, and its source has a picture to show. */
const warm = (i: number) => angleState(list.angles[i], [], sourceStatus(key(i))) === 'warm'

/** The take's one entry: keys, pads, the panel. An index without an angle does nothing. */
export function takeAngle(i: number) {
  if (list.angles[i]) pending = press(pending, i, { sync: grid, air: onAir })
}
export const takeMain = () => takeAngle(list.main)

const LOST_STARVE = { file: 1, device: 1 } // s with no new picture until a source is lost, knob (Q5)

/** The failover (M3, N1, N8): the take to main that a lost source on air calls for, or null. It passes the light gate and the
 *  flash budget as any take does, but waits for no line. It is due on every frame until a take lands, so nothing can lose it;
 *  only a press for another angle, after the loss, goes before it. With no warm main a dead source closes, as a lone camera
 *  does, and main still cuts in once it is warm; a muted or a frozen source stays open: it may come back. */
function failover(): Pending | null {
  const was = lost, s = onAir < 0 ? null : sourceStatus(key(onAir))
  if (onAir >= 0) {
    lost = !s || s.state === 'ended' || s.muted ||
      (s.starve >= LOST_STARVE[list.angles[onAir].source!.kind] && s.starve < Infinity) // Infinity: just opened, its first picture is on the way
  }
  const to = fallback(list, onAir, lost, warm)
  if (to === 'off' && (!s || s.state === 'ended')) {
    if (s && !s.fail) closeSource(key(onAir)) // a failed open holds no device: it keeps its reason
    onAir = -1
  }
  const forced = typeof to === 'number' ? { angle: to, beat: 0, bar: 0, forced: true } : null
  if (pending?.forced || (forced && (!was || !pending))) pending = forced
  return forced
}

/** The take's frame, a key step on the light gate (lightGate.ts rule 6): after the camera tick, before the scenes spend the
 *  flash budget. `admit` = post.ts admitTake. One angle and no take waiting: the gate is left alone. */
export function takeStep(t: number, gate: LightGate, sync: Sync, admit: () => boolean) {
  grid = sync // before the return: a press counts from here
  if (list.angles.length < 2 && !pending) {
    held.n = 0
    holdAir(false)
    return
  }
  let forced = failover()
  const { last } = gate // before the hold's write (N3): t − (t − .4) rounds below .4 for minutes on end, and nothing would cut
  const r = stepTake(pending, { t, sync, timing: list.timing, air: onAir, warm, last, admit })
  pending = r.pending
  if (r.hold) gate.last = Math.max(last, t - TAKE_GAP)
  if (r.commit !== null) {
    const { crop, mirror } = list.angles[r.commit]
    if (air(key(r.commit), { crop, mirror }, { t, gate })) {
      onAir = r.commit
      cutAt = t
      forced = null
    }
  }
  pending ??= forced // still lost: a refused press or an air() that failed leaves the failover waiting, with its slots
  holdAir(!!forced) // until the cut the last picture stays, also while a press for another angle waits
  held.n = pending || t < cutAt + HOLD_AFTER ? 2 : 0
}
