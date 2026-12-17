import type { FrameInput } from '../frame'
import { FOCAL } from '../gl/view'
import { cast, score, shots, version } from './wildformShots'

const levels = [1400, 4000, 6000, 8600]
const labels = { M: 'mirror', P: 'poise', A: 'move' } as const
type Class = keyof typeof labels

// One centroid per authored class, in first-example order.
export function fitScore(data: Record<string, readonly string[]>) {
  if (!data || Object.keys(data).length !== cast.length) return
  for (const name of cast) {
    const rows = data[name]
    if (!Array.isArray(rows) || rows.length !== 4) return
    for (const row of rows) if (typeof row !== 'string' || !/^[MPA]{4}$/.test(row)) return
  }
  return cast.map(name => data[name].map((row, i) => {
    const classes = [...row] as Class[]
    return [...new Set(classes)].map(key => {
      const cols = levels.map((_, col) => col).filter(c => classes[c] === key)
      return {
        label: labels[key], ids: cols.map(c => `${name}/${i}/${c}`),
        mean: Math.round(cols.reduce((sum, c) => sum + levels[c], 0) / cols.length),
      }
    })
  }))
}

const model = fitScore(score)
export function choose(to: number, row: number, energy: number) {
  const bins = model?.[to]?.[row]
  if (!bins || !Number.isFinite(energy) || energy < 0 || energy > 1) return
  const tick = Math.round(energy * 10000)
  // Stable sort preserves first authored example on ties.
  const [first, second] = bins.map(b => ({ ...b, distance: Math.abs(b.mean - tick) }))
    .sort((a, b) => a.distance - b.distance)
  return { ...first, margin: second ? second.distance - first.distance : null }
}

type Pose = { yaw: number; pitch: number; fit: number; x: number; y: number }
type Label = typeof labels[Class]
type Travel = { from: number; to: number; progress: number; latched: boolean; dropFlight: boolean }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

function blend(a: Pose, b: Pose, t: number): Pose {
  if (t >= 1) return b
  // All authored and stock angles lie within ±60°, so the shortest arc never wraps.
  return {
    yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t),
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t),
    fit: a.fit * (b.fit / a.fit) ** t,
  }
}

function key(to: number, index: number, aspect: number): Pose {
  const [yaw, pitch, landscape, x, y, narrow] = shots[to][index]
  const fit = aspect < 4 / 3 ? narrow * aspect * .75 :
    mix(narrow, landscape, Math.min(1, (aspect - 4 / 3) * 2.25))
  return { yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, fit, x, y }
}

function transit(out: Pose, start: Pose, t: number, drop: boolean, aspect: number) {
  const wide = Math.min(.62, aspect / 2.65)
  const open = smooth(t / (drop ? .17 : .25))
  const land = smooth((t - .65) / .35)
  const pose = blend(out, start, smooth(t))
  const center = { ...pose, fit: wide, x: 0, y: .09 }
  const frame = blend(blend(out, center, open), start, land)
  return { ...frame, yaw: pose.yaw, pitch: pose.pitch }
}

const pushLimits = [.09, .02, .025, .04, .025, .025]
type Cue = { cue: number; phase: number; bar: number | null }
export function cameraDirector() {
  let anchor: number | null = null, previous: number | null = null, pending: Cue | undefined
  let shown: Pose | undefined, outgoing: Pose | undefined, handoff: Pose | undefined
  let label: Label = 'mirror', mode = 'stock', elapsed = 0, ease = 0, first = true
  let silent = false, dwell = 0, flying = false, destination = -1
  return (f: FrameInput, dt: number, path: Travel, stock: Pose, enabled: boolean, energy: number, scatter: number) => {
    const { time, sync, width, height } = f
    const { to, progress, dropFlight } = path
    const aspect = width / height
    const audible = f.energy.bands.some(x => x > 1e-6)
    dwell = audible === silent ? dwell + dt : 0
    if (dwell >= (silent ? .25 : .5)) {
      silent = !silent
      dwell = 0
    }
    const valid = sync.bpm > 0 && Number.isFinite(sync.bpm + sync.bar + sync.confidence)
    const bar = valid && sync.confidence >= .3 ? sync.bar : null
    const backwards = bar !== null && previous !== null && previous > bar
    const outgoingBar = backwards ? previous : bar
    const phase = anchor !== null && outgoingBar !== null && (outgoingBar - anchor) % 8 >= 4 ? 1 : 0
    if (bar === null || backwards) {
      anchor = null
      if (pending) pending = { cue: pending.cue, phase: 0, bar: null }
    }
    if (anchor === null) anchor = bar
    previous = bar
    if (path.latched) pending = { cue: time, phase, bar }
    const takeoff = progress === 0 && to !== destination
    destination = to
    const landing = (progress === 1 || takeoff) && flying
    flying = progress < 1
    const edge = takeoff && dropFlight ? pending : undefined
    if (takeoff) {
      if (edge?.bar != null) anchor = edge.bar
      pending = undefined
      outgoing = shown ?? stock
      first = false
    }
    const next = !enabled ? 'stock' : silent ? 'silent' :
      !valid || !model || !Number.isFinite(energy) || energy < 0 || energy > 1 ? 'invalid' :
      bar === null ? 'weak' : 'directed'
    const change = next !== mode
    if (change || (backwards && !edge)) {
      handoff = shown ?? stock
      ease = 0
    }
    mode = next
    let target = stock
    let decision
    if (mode === 'directed' || mode === 'weak') {
      const event = edge ? 1 : 0
      const phrase = edge?.phase ?? (backwards ? 0 : phase)
      const choice = takeoff || change ? choose(to, 2 * event + phrase, mode === 'weak' ? 0 : energy) : undefined
      if (choice) label = choice.label
      const index = label === 'move' ? 2 : label === 'poise' ? 1 : 0
      const start = key(to, index, aspect)
      const end = index === 2 ? key(to, 3, aspect) : start
      if (choice) decision = {
        ...choice, time, version, event, energy, phase: phrase, animal: cast[to], anchor,
        quality: bar === null ? 'weak' : 'relative', cue: edge?.cue ?? time, start, end,
        reason: edge ? 'drop' : takeoff ? 'scheduled' : shown ? 'resume' : 'entry',
      }
      if (flying) {
        target = transit(outgoing ?? stock, start, progress, dropFlight, aspect)
      } else {
        elapsed = landing || change ? 0 : elapsed + dt
        target = blend(start, end, smooth(elapsed / (first ? 1.5 : 1.8)))
        // scatter already carries the build envelope, independent of the flight windup.
        const limit = index === 2 ? pushLimits[to] : .12
        target = { ...target, fit: target.fit * (1 + limit * Math.min(1, Math.max(0, scatter))) }
      }
    }
    if (handoff) {
      target = blend(handoff, target, smooth(ease / .45))
      ease += dt
      if (ease > .45) handoff = undefined
    }
    // Keep the reflection ray above the water by at least 0.10 world units.
    const minPitch = Math.asin(Math.max(-1, (-.415 - target.y) * target.fit / FOCAL))
    shown = target.pitch < minPitch ? { ...target, pitch: minPitch } : target
    return { pose: shown, decision, mode, landing }
  }
}
