import type { Sync } from '../audio/sync'
import type { Shot, Vec3, WorldSpec } from './spec'

export interface Bounds {
  min: Vec3
  max: Vec3
}

const radians = Math.PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const wrap = (angle: number) => ((angle + 180) % 360 + 360) % 360 - 180

function direction({ yaw, pitch }: Shot): Vec3 {
  const y = yaw * radians
  const p = pitch * radians
  return [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)]
}

export function shotPosition(shot: Shot): Vec3 {
  const [x, y, z] = direction(shot)
  return [shot.target[0] + x * shot.radius, shot.target[1] + y * shot.radius, shot.target[2] + z * shot.radius]
}

function sphere({ min, max }: Bounds) {
  const spans: Vec3 = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
  if (!spans.every((n) => Number.isFinite(n) && n >= 0)) throw Error('Cannot frame invalid World bounds.')
  const center: Vec3 = [min[0] + spans[0] / 2, min[1] + spans[1] / 2, min[2] + spans[2] / 2]
  return { center, radius: Math.hypot(...spans) / 2 }
}

/** Fit the bounding sphere inside the narrower half of the horizontal and vertical cone. */
export function fitShot(bounds: Bounds, aspect: number, view: Pick<Shot, 'yaw' | 'pitch' | 'fov'>): Shot {
  if (!Number.isFinite(aspect) || aspect <= 0) throw Error('Cannot frame at an invalid aspect ratio.')
  const { center, radius } = sphere(bounds)
  const halfVertical = view.fov * radians / 2
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * aspect)
  return { ...view, target: center, radius: Math.max(0.05, 1.1 * radius / Math.sin(Math.min(halfVertical, halfHorizontal))) }
}

/** Set clipping planes from the current view and bounds, including during travel. */
export function shotClipping(shot: Shot, bounds: Bounds) {
  const { center, radius } = sphere(bounds)
  const [x, y, z] = direction(shot)
  const depth = shot.radius - (center[0] - shot.target[0]) * x - (center[1] - shot.target[1]) * y - (center[2] - shot.target[2]) * z
  const near = Math.max(0.01, (depth - radius) * 0.9)
  return { near, far: Math.max(near + 0.01, (depth + radius) * 1.1) }
}

export function interpolateShot(a: Shot, b: Shot, progress: number): Shot {
  if (progress <= 0) return a
  if (progress >= 1) return b
  const t = progress * progress * (3 - 2 * progress)
  return {
    target: [mix(a.target[0], b.target[0], t), mix(a.target[1], b.target[1], t), mix(a.target[2], b.target[2], t)],
    yaw: wrap(a.yaw + wrap(b.yaw - a.yaw) * t),
    pitch: mix(a.pitch, b.pitch, t),
    radius: mix(a.radius, b.radius, t),
    fov: mix(a.fov, b.fov, t),
  }
}

const lockedTempo = (sync: Sync) => sync.confidence >= .3 && Number.isFinite(sync.bpm) && sync.bpm > 0

/** Each owner arms against a fresh grid. Ignore duplicates on re-lock and discontinuous seeks. */
export function createPhraseCue() {
  let previousBar = NaN
  let lastBoundary = -Infinity
  return (sync: Sync) => {
    const bar = lockedTempo(sync) && Number.isFinite(sync.bar) ? sync.bar : NaN
    const boundary = Math.floor(bar / 8) * 8
    // A new grid starts at bar zero. Confidence dips on a continuing grid preserve duplicate suppression.
    if (sync.bpm === 0) lastBoundary = -Infinity
    const cue = previousBar < boundary && boundary > lastBoundary && bar - previousBar <= 0.25
    if (Number.isFinite(boundary)) lastBoundary = Math.max(lastBoundary, boundary)
    previousBar = bar
    return cue
  }
}

/** One director per runtime. Times are in seconds and manual is a one-frame press. */
export function createTravel(to: 0 | 1 = 0) {
  let flight: { from: Shot; end: Shot; start: number; duration: number } | undefined
  let crossing = createPhraseCue()
  return (world: Pick<WorldSpec, 'shots' | 'trigger'>, now: number, sync: Sync, manual = false, reset = false) => {
    if (reset) crossing = createPhraseCue()
    const cue = crossing(sync)
    if (!flight && (manual || (world.trigger === 'phrase' && cue))) {
      const next = to === 0 ? 1 : 0
      flight = {
        from: structuredClone(world.shots[to]),
        end: structuredClone(world.shots[next]),
        start: now,
        duration: lockedTempo(sync) ? 4 * 4 * 60 / sync.bpm : 6,
      }
      to = next
    }
    if (!flight) return { shot: world.shots[to], from: world.shots[to], end: world.shots[to], to, progress: 1, duration: 0 }
    const { from, end, start, duration } = flight
    const progress = Math.min(1, Math.max(0, (now - start) / duration))
    if (progress === 1) flight = undefined
    return { shot: interpolateShot(from, end, progress), from, end, to, progress, duration }
  }
}
