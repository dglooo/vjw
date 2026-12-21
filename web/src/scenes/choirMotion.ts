import type { FaceShapes, PointsState } from '../camera/points'
import { firstLightBind, smooth } from './flight'

const { buoyancy, spray, soar } = firstLightBind
export const choirBind = { bass: buoyancy, hats: spray, drop: soar }

interface Tracking {
  face: Pick<PointsState['face'], 'pts' | 'last' | 'on'>
  aspect: number
  mirror: boolean
  follow: number
  shapes: FaceShapes
  expression: number
}

const rest = [0, 0, 0]
const limit = (x: number, max: number) => Math.max(-max, Math.min(max, x))

// Forehead → chin measures tilt. Undo it on the outer eye corners to isolate yaw
// from a simultaneous nod. Camera y runs down and z uses the same scale as x.
function angles({ face: { pts: p, on }, aspect, mirror, follow }: Tracking) {
  const vx = p[152*3] - p[10*3], vy = (p[152*3+1] - p[10*3+1]) / aspect, vz = p[152*3+2] - p[10*3+2]
  const ex = p[263*3] - p[33*3], ey = (p[263*3+1] - p[33*3+1]) / aspect, ez = p[263*3+2] - p[33*3+2]
  const span = Math.hypot(vx, vy), width = Math.hypot(ex, ey, ez)
  if (!Number.isFinite(span + width + vz) || span < .02 || width < .01) return rest
  const pitch = Math.atan2(-vz, span)
  const x = (ex*vy - ey*vx) / span, y = (ex*vx + ey*vy) / span
  const yaw = Math.atan2(ez*Math.cos(pitch) + y*Math.sin(pitch), x)
  const sign = mirror ? -1 : 1
  return [
    sign * on * limit(1.45 * follow * yaw, 1.16),
    on * limit(1.18 * follow * pitch, .5),
    sign * on * limit(1.12 * follow * Math.atan2(vx, vy), .65),
  ]
}

// The model reports physical blendshapes independent of the head transform.
// Reject small resting offsets before amplifying the subtler corner and brow movements.
function expression({ shapes: s, expression: amount, face: { on } }: Tracking, bass: number) {
  const muscle = (x: number, floor: number, gain: number) =>
    x > floor ? Math.min(1, (x - floor) * gain * amount) : 0
  const smile = muscle(s.smile, .055, 1.35), pucker = muscle(s.pucker, .09, 1.4)
  // A little lip tension belongs to the grimace. Identify a distinct kiss or
  // smile before the amount slider can amplify that tension into another pose.
  const priority = Math.max(smooth((s.pucker - .31) / .38), smooth((s.smile - .07) / .46))
  const press = (1 - priority) * Math.max(muscle(s.frown, .025, 2.6), .56 * muscle(s.browDown, .09, 1.75))
  const bassFace = press * (.83 + .17 * bass)
  return [on * muscle(s.mouth, .025, 1.55), on * smile, on * bassFace, on * pucker * (1 - press)]
}

export function choirMotion() {
  let phase = 0, high = false, remaining = 0, open = 0
  let last = -Infinity
  const head = new Float32Array(3)
  const muscles = new Float32Array(4)
  return (dt: number, motionDt: number, bpm: number, drop: number, hold: number,
    reveal: number, rate: number, hats: number, bass: number, now: number, tracking?: Tracking) => {
    // Follow the camera clock even when the operator freezes the effects clock.
    // The points lane holds brief misses and ramps on/off. Also release a stalled source.
    const locked = tracking && tracking.face.on > 0 && now - tracking.face.last < .5
    const target = locked ? angles(tracking) : rest
    const shape = locked ? expression(tracking, bass) : null
    const mix = 1 - Math.exp(-Math.max(0, now - last) / (locked ? .044 : .13))
    for (let i = 0; i < 3; i++) head[i] += (target[i] - head[i]) * mix
    for (let i = 0; i < 4; i++) muscles[i] += ((shape?.[i] ?? 0) - muscles[i]) * mix
    last = now
    const hz = Math.max(60, Math.min(240, bpm || 174)) / 60
    phase += motionDt * hz * rate * (.29 + .42 * hats + .15 * bass)
    remaining -= dt * hz
    if (drop >= .5 && !high) remaining = hold
    high = drop >= .5
    // The shared gate admits the drop. Manual exposure and release always slew slowly.
    const goal = remaining > 0 ? 1 : reveal
    open += Math.max(-dt * 1.55, Math.min(goal - open, dt * (remaining > 0 ? 6.5 : 1.75)))
    return { phase, head, muscles, lift: smooth(open * 1.45), eyes: smooth((open - .44) / .56) }
  }
}
