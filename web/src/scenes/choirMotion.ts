import type { FaceShapes, PointsState } from '../camera/points'
import { faceMuscles, trackedFace } from './faceKit'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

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

export function choirMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let phase = 0, open = 0
  let last = -Infinity
  const head = new Float32Array(3)
  const muscles = new Float32Array(4)
  return (music: MusicFrame, motionDt: number, bpm: number, drop: number, hold: number,
    reveal: number, rate: number, hats: number, bass: number, now: number, tracking?: Tracking) => {
    // Follow the camera clock even when the operator freezes the effects clock.
    // The points lane holds brief misses and ramps on/off. Also release a stalled source.
    const locked = tracking && trackedFace(tracking.face, now)
    const target = locked ? angles(tracking) : rest
    const shape = locked ? faceMuscles(tracking.shapes, tracking.face.on, tracking.expression, bass) : null
    const mix = 1 - Math.exp(-Math.max(0, now - last) / (locked ? .044 : .13))
    for (let i = 0; i < 3; i++) head[i] += (target[i] - head[i]) * mix
    for (let i = 0; i < 4; i++) muscles[i] += ((shape?.[i] ?? 0) - muscles[i]) * mix
    last = now
    const hz = Math.max(60, Math.min(240, bpm || 174)) / 60
    phase += motionDt * hz * rate * (.29 + .42 * hats + .15 * bass)
    const { dt } = music
    const held = tail({ ...music, bpm: bpm || 174, drop: Number(drop >= .5), hold })
    // The shared gate admits the drop. Manual exposure and release always slew slowly.
    const goal = held ? 1 : reveal
    open += Math.max(-dt * 1.55, Math.min(goal - open, dt * (held ? 6.5 : 1.75)))
    returning(music.manualDrop, open > reveal)
    return { phase, head, muscles, lift: smooth(open * 1.45), eyes: smooth((open - .44) / .56) }
  }
}
