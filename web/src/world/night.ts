// Night Shift • Wolf by Quaternius, CC0 (web/THIRD_PARTY.md).
import { CatmullRomCurve3, Vector3 } from 'three'
import type { ManualDrop } from '../frame'
import { inspect } from '../three/worldAsset'
import { parseWorld, type Shot, type Vec3 } from './spec'
import { interpolateShot, type createTravel } from './travel'

function view(target: Vec3, yaw: number, horizontal: number, rise: number, fov: number): Shot {
  return { target, yaw, pitch: Math.atan2(rise, horizontal) * 180 / Math.PI, radius: Math.hypot(horizontal, rise), fov }
}
const side = view([0, 1.31, 0], 0, 6.38, -.29, 38)

export async function nightShift() {
  const response = await fetch(import.meta.env.BASE_URL + 'models/Wolf.glb')
  if (!response.ok) throw Error('Wolf.glb is missing. Restore the bundled model.')
  const bytes = await response.arrayBuffer()
  const leadCost = inspect(bytes, 'Wolf.glb')
  inspect(bytes, 'Wolf.glb', leadCost)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
  const spec = parseWorld({
    v: 1, stage: 'night-shift', assets: [digest], trigger: 'phrase',
    instances: [
      { id: 'lead', role: 'lead', digest, visible: true, translation: [0, 0, 0], rotation: [0, -1.24 * 180 / Math.PI, 0], scale: 1, clip: 11 },
      { id: 'runner', role: 'runner', digest, visible: true, translation: [0, 0, 0], rotation: [0, 0, 0], scale: .75, clip: 3 },
    ],
    shots: [view([1.78, 1.65, 0], 27, 7.22, -.51, 48), view([-1.81, 2.16, .63], -35, 2.79, .08, 30)],
    lights: {
      fill: { color: '#91cdff', intensity: .9 },
      key: { color: '#ffb56d', intensity: 8.5, direction: [-4, 3, 1.22] },
    },
  })
  return { spec, bytes }
}

const path = new CatmullRomCurve3([
  [3.3, -6.6], [-5.1, -3.4], [-3.5, -1.65], [0, -1.55], [3.5, -1.55],
  [5, 0], [3.5, 1.55], [0, 1.55], [-4, 1.65], [-9, 1.65],
].map(([x, z]) => new Vector3(x, 0, z)))

const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)

export function crossing(t: number, reverse: boolean) {
  const u = Math.min(1, t * 1.13)
  const dir = path.getTangentAt(u)
  // Turn around off camera for the return run, then settle back onto the starting mark.
  const turn = reverse ? Math.PI * smooth((1 - t) / .1) * smooth(t / .06) : 0
  return { at: path.getPointAt(u), facing: Math.atan2(dir.x, dir.z) + turn }
}

// Only directed takes enter on the longer back lane. Join the stock path before the turn.
const entry = new CatmullRomCurve3([
  [4.1, -8.7], [5.1, -7], [5.85, -5.5], [4.4, -4.65], [.35, -4], [-3.6, -3.35], [-4.9, -2.1], [-2, -1.6],
].map(([x, z]) => new Vector3(x, 0, z)).concat(crossing(.4, false).at))
const lengths = entry.getLengths(400)
const extraStride = 13 / 24 // one complete cycle of the bundled run clip

export function directedCrossing(t: number) {
  if (t >= .4) return { ...crossing(t, false), stride: extraStride }
  const u = t / .4
  const tangent = entry.getTangent(u)
  const index = u * 400, i = Math.floor(index)
  const distance = lengths[i] + (lengths[i + 1] - lengths[i]) * (index - i)
  const stride = distance / lengths[400] * (2.4 + extraStride) - t * 6
  return { at: entry.getPoint(u), facing: Math.atan2(tangent.x, tangent.z), stride }
}

export function nightPhase(progress: number, duration: number) {
  const elapsed = progress * duration
  const left = duration - elapsed
  const distance = duration - .425
  return duration <= .85 ? progress
    : elapsed < .35 ? elapsed * elapsed / .7 / distance
    : left < .5 ? 1 - left * left / distance : (elapsed - .175) / distance
}

type Travel = ReturnType<ReturnType<typeof createTravel>>

export function nightMotion(seed?: { gait: number; idle: number; t: number }) {
  let bass = 0, dropAt = Infinity, lastDrop = 0, gait = seed?.gait ?? .43, idle = seed?.idle ?? 0, previous = seed?.t ?? 0
  return (travel: Travel, dt: number, low: number, drop: number, directed = false, hand?: ManualDrop) => {
    const { to, progress, duration, from, end } = travel
    const elapsed = progress * duration
    if (!duration || !progress || hand?.reset) dropAt = Infinity
    if (duration && drop > lastDrop && dropAt === Infinity) dropAt = elapsed
    lastDrop = drop
    bass += (low - bass) * (1 - Math.exp(-dt / (low > bass ? .05 : .22)))
    const p = nightPhase(progress, duration)
    const age = elapsed - dropAt
    const pull = Math.min(.06, .19 / duration) * smooth(age / .12) * (1 - smooth((age - .12) / .5))
    if (hand && progress < 1 && (age === 0 || pull > 0)) hand.busy = true
    const advanced = p + (1 - p) * pull
    const t = to ? advanced : 1 - advanced
    const a = to ? from : end, b = to ? end : from
    const shot = t <= .275 ? interpolateShot(a, side, t / .275) : interpolateShot(side, b, (t - .678) / .322)
    const distanceRun = Math.abs((to ? p : 1 - p) - previous) * 6
    previous = to ? p : 1 - p
    gait += distanceRun * (1 + .12 * bass)
    idle += duration ? distanceRun : dt
    if (directed) {
      const { at, facing, stride } = directedCrossing(t)
      return { t, shot, gait: gait + stride, idle, at, facing }
    }
    return { t, shot, gait, idle, ...crossing(t, to === 0) }
  }
}
