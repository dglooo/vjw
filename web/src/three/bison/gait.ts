import { Matrix4, Vector3 } from 'three'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
// Rest camera units. An untouched point on any ring projects to (x,y) on the source.
export const distance = 2600
export function rest(x: number, y: number, z: number) {
  const k = 1-z/distance
  return new Vector3((x-836)*k,(470.5-y)*k,z)
}

const elbow = rest(892,533,228), knee = rest(1032,592,228), foot = rest(1098,719,228)
const neck = rest(1024,282,30), nostril = rest(1258,436,140)
const a = elbow.distanceTo(knee), b = knee.distanceTo(foot)
const angle = (p: typeof elbow, q: typeof elbow) => Math.atan2(q.y-p.y,q.x-p.x)
const first = angle(elbow,knee), second = angle(knee,foot)

function pivot(matrix: typeof Matrix4.prototype, from: typeof neck, to: typeof neck) {
  return matrix.setPosition(to.clone().sub(from.clone().applyMatrix4(matrix)))
}

export function gait(p: Pose, wind: number) {
  const { uClock: t, uOpen: open, uWake: wake, uPressure: bass, uFlow: flow } = p
  const hit = Math.min(...p.uStrokes)
  const kick = Math.exp(-6.4*hit)*Math.sin(.26+13*hit)
  const stride = Math.sin(1.24*t+.17*flow)
  const chest = Math.sin(1.91*t) + 1.12*bass
  const lift = Math.sin(open*Math.PI)
  const load = open * (1-wake)
  const body = new Matrix4().makeRotationZ(-.022*open + .004*stride)
    .setPosition(43*open + 8*stride + 3*bass,
      -30*open + 12*lift - 5*kick + 4.7*chest, 12*wake + 4*chest)
  const nod = .043*lift - .14*wake - .053*load + .026*Math.sin(1.46*t) - .025*kick + .013*chest
  const look = .032*Math.sin(.74*t) - .096*open
  const head = pivot(new Matrix4().makeRotationY(look).multiply(new Matrix4().makeRotationZ(nod)),
    neck,neck.clone().applyMatrix4(body))
  const muzzle = nostril.clone().applyMatrix4(head)

  // Inverse kinematics keeps the fetlock planted even while the rib cage sinks.
  const joint = elbow.clone().applyMatrix4(body)
  const goal = foot.clone()
  goal.x += 15*open + 20*lift + (1-open)*6*stride
  goal.y += -38*open + 55*lift + (1-open)*(8*stride - 3*kick)
  const d = Math.min(a+b,Math.hypot(goal.x-joint.x,goal.y-joint.y))
  const bend = Math.acos(Math.min(1,(a*a+d*d-b*b)/(2*a*d)))
  const upper = pivot(new Matrix4().makeRotationZ(angle(joint,goal)+bend-first),elbow,joint)
  const wrist = knee.clone().applyMatrix4(upper)
  const lower = pivot(new Matrix4().makeRotationZ(angle(wrist,goal)-second),knee,wrist)
  const hoof = foot.clone().applyMatrix4(lower)
  const blast = wind*(.25 + .37*bass + .34*kick + .89*wake + 1.62*load)
  return { body, head, upper, lower, muzzle, hoof, blast }
}
