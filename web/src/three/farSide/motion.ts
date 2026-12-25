import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
export const floor = -323.5, lens = 1320, jamb = 276
const { sin, cos, exp } = Math
const smooth = MathUtils.smoothstep

export function gesture(p: Pose, stroke: number, snare: number) {
  const { uOpen: r, uFlow: flow, uPressure: low, uClock: t } = p
  // The opening lasts 1.36 beats. The cast starts at once, the glance on
  // the following beat. Torso, foot and the weight of the door trail it.
  const shadow = smooth(r,0,.27)
  const glance = smooth(r,.38,.91)
  const step = smooth(.74*r+.26*p.uWake,.43,1)
  const swing = smooth(.54*r+.46*p.uWake,.23,.98)
  let kick = 0
  for (const age of p.uStrokes) {
    if (age < .68) kick += sin(age*22)*exp(-6.8*age)
  }
  const force = stroke*(.84*low+.65*kick+.22*snare)
  const wind = .18+.084*sin(t*.94)+force
  const angle = -1.511+.385*swing+.018*sin(flow*.93)+.036*force
  const weight = 2*sin(flow*1.15)+3.7*force
  return { shadow, glance, step, swing, force, wind, angle, weight, kick, t, flow }
}

export type Gesture = ReturnType<typeof gesture>

export function track(camera: InstanceType<typeof PerspectiveCamera>, aspect: number, g: Gesture, orbit: number) {
  const height = 930
  const dolly = Math.min(1.17,orbit)
  const x = orbit*(27*sin(g.flow*.27)+11*sin(.81*g.t)-16*g.swing)
  const approach = dolly*(126*g.swing-48+24*sin(.32*g.t)+7*g.force)
  camera.position.set(x,orbit*3.7*sin(g.flow*.78),lens-approach)
  camera.aspect = aspect
  camera.fov = 360/Math.PI*Math.atan(height/(2*lens))
  camera.updateProjectionMatrix()
  // Hold the threshold on the centre line and leave headroom for the step.
  camera.projectionMatrix.elements[8] = (23+39*g.swing-x)*2/(height*aspect)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

// The hinge carries the planted palm, even in the earlier shadow pose.
export function skeleton(g: Gesture, casting: boolean) {
  const { step, weight, angle, wind, flow } = g
  const turn = casting ? g.shadow : g.glance
  const torso = casting ? g.shadow : step
  const yaw = -.055-.82*torso+.038*sin(flow*.66)
  const glance = 2.96-2.48*turn+.074*sin(flow*.77)
  const boot = new Vector3(-24-57*step,floor+34*sin(step*Math.PI),-11+93*step)
  const hip = new Vector3(47-19*step,floor-7*sin(step*Math.PI)-weight,8+57*step)
  const shoulder = hip.clone().add(new Vector3(75*cos(yaw),537,-75*sin(yaw)))
  const wrist = new Vector3(jamb+56*cos(angle)+10*sin(angle),floor+474,-56*sin(angle)+10*cos(angle))
  return { boot, hip, yaw, glance, turn, shoulder, wrist, wind }
}
