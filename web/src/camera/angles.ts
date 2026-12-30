// The Camera Mixer's angle list (design_multicam MC1, MC5, MC6; response M2, M3, M6), pure: what is stored, what a damaged
// or missing store reads as, where the picture goes when its source is lost, what each angle's row says, and when a press
// cuts. Then the list in use, its take (S4.3), which cuts through camera.ts air(), its failover to the main angle (S4.4), and
// Start, the edits, the storage and what the panel reads (S5.1). camera.ts owns the sources and never imports this module.
import { ZERO_SYNC, type Sync } from '../audio/sync'
import { held } from '../gl/post'
import type { LightGate } from '../lightGate'
import { store } from '../store'
import { air, cam, CAM_KEY, closeSource, holdAir, openSource, readCameraSetting, resetStream, saveCameraSetting, selectCamera, sourceStatus, sourceVideo, video, type SourceRef } from './camera'
import type { Crop } from './crop'
import { ranges, type Axis } from './frameSettings'

/** One angle: a device, or a part of one (two angles may share a device), or the local clip. `name` is free text.
 *  `enabled` is the operator's word: only an enabled angle opens its device (R7). No `mask`: a take leaves the person
 *  mask's edge and softness as they are. */
export interface Angle { name: string; source: SourceRef | null; enabled: boolean; crop: Crop; mirror: boolean; mask?: { edge: number; softness: number } }
export type Timing = 'now' | 'beat' | 'bar'
export interface AngleList { v: 1; angles: Angle[]; main: number; timing: Timing } // ≤ 4 angles; main = its index, 0 in an empty list
export type AngleState = 'off' | 'opening' | 'warm' | 'stalled' | 'missing' | 'failed'
const NEW: Angle = { name: '', source: null, enabled: false, crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true }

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
    angles: legacyId ? [{ ...NEW, source: { kind: 'device', id: legacyId, label: '' }, enabled: true }] : [],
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
 *  itself, and it is opening until its first picture: `deviceIds` (listCameras) is empty until a camera is allowed, also while
 *  the first one opens. It only tells a camera that is gone from one that is there and refuses. */
export function angleState(a: Angle, deviceIds: readonly string[], status: ReturnType<typeof sourceStatus>): AngleState {
  if (!a.enabled) return 'off'
  if (!a.source || !status) return 'missing'
  if (status.state !== 'ended') return status.starve === Infinity ? 'opening' : status.state
  if (a.source.kind === 'file') return 'failed'
  return status.fail && deviceIds.includes(a.source.id) ? 'failed' : 'missing'
}

/** s, the take on the one light record (lightGate.ts). It waits TAKE_GAP after the last light move. From HOLD_AHEAD before
 *  its line it keeps the others out: they need .5 s. Its flash slots stay held for HOLD_AFTER past the cut (takeStep). */
export const HOLD_AHEAD = 0.5, TAKE_GAP = 0.4, HOLD_AFTER = 0.1
/** `beat`, `bar`: the counts on its last frame. `forced`: a failover (M3). `live`: a next/previous angle pad press. */
export type Pending = { angle: number; beat: number; bar: number; forced: boolean; live?: boolean }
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
  const now = p.forced || p.live || timing === 'now' || !bpm
  if (now || next[timing] !== p[timing]) { // its line; a grid that jumps, back too, is one
    if (!i.warm(p.angle)) return { ...out, refused: true }
    if (i.t - i.last >= TAKE_GAP && i.admit()) return { ...out, commit: p.angle, hold: true }
  }
  const left = timing === 'beat' ? next.beat + 1 - beat : 4 * (next.bar + 1 - bar) // beats to the next line
  return { ...out, pending: next, hold: now || (left * 60) / bpm <= HOLD_AHEAD }
}

const LIST_KEY = 'vjw.camAngles.v1'
const read = () => parseAngles(readCameraSetting(LIST_KEY) ?? null, readCameraSetting(CAM_KEY) ?? null)
let list = read() // here, not only at Start: an edit before it goes into the list that is stored
let disk = stored(list) // what the storage gets: the same edits, but a source only once it has opened (edit, open)
let clip: File | undefined // the one local clip, for an angle that is turned on again
let onAir = -1 // its angle on air, or that will be as soon as its source opens; -1: none of them
let pending: Pending | null = null
let cutAt = -Infinity // s, the last cut
let grid = ZERO_SYNC // the last frame's: a press comes between two frames
let lost = false // the source on air was, on the last frame; one that closed stays so until a take lands

/** A new list, at Start and after Off: none of its angles is on air yet, and nothing waits. `saved`: its stored form. */
export function setList(l: AngleList, saved = stored(l)) {
  list = l
  disk = saved
  onAir = -1
  pending = null
  lost = false
  publish()
}

/** camera.ts's key of an angle's source; '' = it has none. */
const key = (i: number) => {
  const { source: s } = list.angles[i]
  return s?.kind === 'file' ? 'file' : (s?.id ?? '')
}
const isOpen = (k: string) => (sourceStatus(k)?.state ?? 'ended') !== 'ended' // or opening
/** The angle can go on air: enabled, and its source has a picture to show. */
const warm = (i: number) => angleState(list.angles[i], [], sourceStatus(key(i))) === 'warm'

/** The take's one entry: keys, pads, the panel. An index without an angle does nothing. */
export function takeAngle(i: number) {
  if (list.angles[i]) pending = press(pending, i, { sync: grid, air: onAir })
}
export const takeMain = () => takeAngle(list.main)

export function takeNextAngle({ live = false, direction = 1 }: { live?: boolean; direction?: 1 | -1 } = {}) {
  const n = list.angles.length
  if (pending?.forced || n < 2) return
  // Rapid taps count from the last warm request, even before the light gate opens.
  const from = live && pending?.live && warm(pending.angle) ? pending.angle : onAir
  const start = from < 0 && direction < 0 ? n : from // off air, previous starts at the last angle
  for (let offset = 1; offset <= n; offset++) {
    const i = (start + direction * offset + n) % n
    if (i === from || !warm(i)) continue
    takeAngle(i)
    if (live && pending) pending.live = true
    return
  }
}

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

const HOLD_STARVE = 0.1 // s with no new picture until the last one is held, knob: it lapses at .25 s, a cutout's mask lags behind it

/** The source on air gives no picture, and main can take over: what is on air must not lapse before the cut (failover). */
function frozen() {
  const s = onAir < 0 ? null : sourceStatus(key(onAir))
  return !!s && s.starve >= HOLD_STARVE && s.starve < Infinity && fallback(list, onAir, true, warm) !== 'off'
}

/** The take's frame, a key step on the light gate (lightGate.ts rule 6): after the camera tick, before the scenes spend the
 *  flash budget. `admit` = post.ts admitTake. Then the panel hears what the frame changed. */
export function takeStep(t: number, gate: LightGate, sync: Sync, admit: () => boolean) {
  grid = sync // a press counts from here
  step(t, gate, sync, admit)
  const { angles, camAir, camPending } = store.getSnapshot()
  if (camAir !== onAir || camPending !== (pending?.angle ?? null) || angles.some((a, i) => a.state !== state(i))) publish()
}

/** One angle and no take waiting: the gate is left alone. */
function step(t: number, gate: LightGate, sync: Sync, admit: () => boolean) {
  if (list.angles.length < 2 && !pending) {
    held.n = 0
    holdAir(false)
    if (onAir >= 0 && !sourceStatus(key(onAir))) onAir = -1 // a lone camera that was unplugged: camera.ts closed it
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
  holdAir(!!forced || frozen()) // until the cut the last picture stays, also while a press for another angle waits
  held.n = pending || t < cutAt + HOLD_AFTER ? 2 : 0
}

const state = (i: number) => angleState(list.angles[i], store.getSnapshot().cameras.map((c) => c.id), sourceStatus(key(i)))

/** The list for the panel, and `camera`, the source on air, for the picker; one that has closed is not shown again. */
function publish() {
  const source = onAir >= 0 && sourceStatus(key(onAir)) ? list.angles[onAir].source : null
  store.patch({
    angles: list.angles.map((a, i) => ({ ...a, state: state(i), fail: sourceStatus(key(i))?.fail ?? null })),
    camAir: onAir, camMain: list.main, camPending: pending?.angle ?? null, camTiming: list.timing,
    ...((onAir >= 0 || store.getSnapshot().camAir >= 0) && { camera: source?.kind === 'device' ? { kind: 'device', id: source.id } : source }),
  })
}

/** The stored list, and main's camera under the key that a build before the list reads. */
function save() {
  const main = disk.angles[disk.main]
  saveCameraSetting(LIST_KEY, JSON.stringify(disk))
  saveCameraSetting(CAM_KEY, main?.enabled && main.source?.kind === 'device' ? main.source.id : null)
}

/** Closes a source that no angle which is on has any more: also one that is still opening, so none is left open (K-7). */
function release(k: string) {
  if (k && !list.angles.some((a, i) => a.enabled && key(i) === k)) closeSource(k)
}

/** Opens the source of angle `i`; an open device is shared, and so is the clip unless its file is new (`fresh`). When it has
 *  opened, its angles are stored, and the one that waits for the air with it gets it, cold. By key, not by `i`: the list may
 *  be another by then. An open that was superseded has no `fail` and changes nothing. */
async function open(i: number, fresh = false) {
  const source = list.angles[i].source!, k = key(i), waits = () => onAir >= 0 && key(onAir) === k
  store.patch({ camFail: null })
  const opens = source.kind === 'file' && !fresh && isOpen(k) ? k : openSource(source, clip)
  publish()
  if (await opens) {
    const angles = list.angles.map((a, j) => a.enabled && a.source?.kind === 'device' && key(j) === k ? a : disk.angles[j])
    if (angles.some((a, j) => a !== disk.angles[j])) {
      disk.angles = angles
      save()
    }
    if (waits() && !(cam.live && video === sourceVideo(k))) {
      const { crop, mirror } = list.angles[onAir]
      air(k, { crop, mirror })
    }
  } else {
    const fail = sourceStatus(k)?.fail
    if (!fail) return
    store.patch({ camFail: fail })
    if (waits()) failover()
  }
  publish()
}

/** Every edit of an angle; `i` just past the end adds one (≤ 4). The source that it had closes, its own opens only while the
 *  angle is on (R7), and only when the edit turns it on or gives it one. An edit is stored at once, but a source and `enabled`
 *  only by open(), so that a clip, a failed pick and a camera chosen while off leave the last camera as it was (M6). */
async function edit(i: number, patch: Partial<Angle>, file?: File) {
  const was = list.angles[i], old = was ? key(i) : '', a = { ...(was ?? NEW), ...patch }, d = disk.angles[i] ?? NEW
  if (!was && (i !== list.angles.length || i > 3)) return
  a.enabled ||= i === onAir
  if (a.source && a.source.kind !== was?.source?.kind) a.mirror = patch.mirror ?? a.source.kind === 'device'
  list.angles[i] = a
  disk.angles[i] = { ...a, source: a.source && d.source, enabled: a.enabled && d.enabled, mirror: a.source?.kind === 'file' ? d.mirror : a.mirror }
  if (file) {
    clip = file
    list.angles = list.angles.map((b) => (b.source?.kind === 'file' ? { ...b, source: a.source } : b))
  }
  release(old) // the new one is in the list: no frame takes the old one for a loss
  if (i === onAir && key(i) !== old && cam.live) resetStream() // another angle keeps it open: it leaves the air all the same
  if ((patch.source || patch.enabled) && a.source && a.enabled) {
    if (onAir < 0) onAir = i // from now, as a pick always showed at once
    await open(i, !!file)
  } else save()
  publish()
}

/** Start: every angle that is on opens its device, and main goes on air. Nothing when a source was picked before, in any angle. */
export async function startAngles() {
  if (store.getSnapshot().camera || list.angles.some((_, i) => isOpen(key(i)))) return
  setList(read())
  const on = (a?: Angle) => a?.enabled && !!a.source
  if (on(list.angles[list.main])) onAir = list.main
  await Promise.all(list.angles.map((a, i) => on(a) && open(i)))
}

/** The source of angle `i`. A device opens only while the angle is on; a file is the operator's act, so it turns the angle on. */
export const setSource = (i: number, ref: SourceRef | null, file?: File) =>
  edit(i, { source: ref, ...(ref?.kind === 'file' && { enabled: true }) }, file)

/** An edit of angle `i`, a new angle at the end, or null: the angle goes. The one on air can be neither turned off nor removed. */
export function setAngle(i: number, patch: Partial<Angle> | null) {
  if (patch) return void edit(i, patch)
  if (!list.angles[i] || i === onAir) return
  const old = key(i), after = (j: number) => (j > i ? j - 1 : j)
  for (const l of [list, disk]) l.angles.splice(i, 1)
  onAir = after(onAir)
  list.main = disk.main = list.main === i ? Math.max(onAir, 0) : after(list.main)
  if (pending) pending = pending.angle === i ? null : { ...pending, angle: after(pending.angle) }
  release(old)
  save()
  publish()
}

export function setMain(i: number) {
  if (!list.angles[i]) return
  list.main = disk.main = i
  save()
  publish()
}

export function setTiming(t: Timing) {
  list.timing = disk.timing = t
  save()
  publish()
}

/** Off: every source closes, also one that is still opening, no angle is on, and nothing opens at the next Start. */
export function allOff() {
  void selectCamera('off')
  const off = (l: AngleList) => ({ ...l, angles: l.angles.map((a) => ({ ...a, enabled: false })) })
  setList(off(list), off(disk))
  save()
}
publish()
