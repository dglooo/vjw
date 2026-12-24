// The Camera Mixer's angle list (design_multicam MC1, MC5, MC6; response M3, M6), pure: what is stored, what a damaged or
// missing store reads as, where the picture goes when its source is lost, and what each angle's row says. camera.ts owns
// the sources and never imports this module.
import type { SourceRef, sourceStatus } from './camera'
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
