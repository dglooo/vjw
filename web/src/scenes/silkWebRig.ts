import { v3 } from 'twgl.js'
import type { SpiderPose } from './silkWebMotion'

type P = v3.Vec3
const { add, subtract: sub, normalize, dot, mulScalar: scale, distance, lerp } = v3
const { sin, cos, max, sqrt } = Math
export const lens = 1320

// Inverse project the hand-picked joints from the 1672×941 key art. Positive
// Z points at the lens. Feet run clockwise from the left foreground tarsus.
function pin(x: number, y: number, z: number) {
  return [(x - 836) * (1 - z/lens), (y - 470) * (1 - z/lens), z]
}
function leg(coxa: P, knee: P, ankle: P, toe: P, radius: number) {
  const axis = normalize(sub(ankle, coxa)), bend = sub(knee, coxa)
  return {
    coxa, ankle, toe, radius, upper: distance(coxa, knee), lower: distance(knee, ankle),
    pole: normalize(sub(bend, scale(axis, dot(bend, axis)))),
  }
}
const rest = [
  leg(pin(690,551,76), pin(587,442,213), pin(152,790,332), pin(42,1090,193), 39),
  leg(pin(657,428,-22), pin(429,189,48), pin(160,371,2), pin(112,496,-91), 31),
  leg(pin(708,395,-57), pin(556,30,0), pin(333,54,-90), pin(250,126,-122), 29),
  leg(pin(773,394,-73), pin(654,235,-150), pin(531,287,-222), pin(376,427,-180), 19),
  leg(pin(1071,454,-68), pin(1390,225,21), pin(1456,173,-68), pin(1521,210,-128), 25),
  leg(pin(1084,545,-30), pin(1454,377,60), pin(1563,569,9), pin(1554,684,-89), 29),
  leg(pin(1067,617,-46), pin(1248,700,7), pin(1231,790,-43), pin(1206,865,-102), 23),
  leg(pin(1064,650,92), pin(1274,576,209), pin(1364,709,341), pin(1689,1089,195), 40),
]

// Keep the heel on its tether. The bend pole fixes the side of the web
// towards which each of the two rigid links folds when the spider crouches.
function hinge(root: P, heel: P, { upper, lower, pole }: typeof rest[number]) {
  const span = sub(heel, root), d = v3.length(span), axis = normalize(span)
  const reach = (upper*upper - lower*lower + d*d) / (2*d)
  const normal = normalize(sub(pole, scale(axis, dot(axis, pole))))
  return add(add(root, scale(axis, reach)), scale(normal, sqrt(max(0, upper*upper - reach*reach))))
}

const shell = 2, crown = 3, eye = 4, tuft = 5, socket = 6
const head = pin(903, 473, 45)
export function spiderRig(parts: Float32Array, p: SpiderPose, range: number, silk: number) {
  let count = 0
  function part(a: P, b: P, radius: number, thickness: number, kind: number, hair: number) {
    parts.set([a[0],a[1],a[2],radius,b[0],b[1],b[2],thickness,kind,hair], 10 * count++)
  }
  function oval(c: P, axis: P, radius: number, depth: number, kind: number, hair = 0) {
    part(sub(c, axis), add(c, axis), radius, depth, kind, hair)
  }
  function ball(c: P, radius: number, kind = 1) {
    oval(c, [radius,0,0], radius, radius, kind)
  }
  const t = p.time, hunt = p.uOpen, lunge = range * (hunt + .50 * p.uLeap)
  const punch = 42*p.uKick + 27*p.uBass
  const roll = .042*sin(t*1.34) + .107*hunt*sin(t*2.1) - .16*lunge
  const yaw = .055*sin(t*1.7) + .15*hunt*sin(t*1.29)
  const height = 435*lunge + punch + (12 + 28*hunt)*sin(t*2.22)
  const center = add(head, [
    -63*lunge + (12 + 41*hunt)*sin(t*1.43),
    -24*lunge + (8 + 20*hunt)*sin(t*2.4) + .2*punch, height,
  ])
  function rotate([x, y, z]: P) {
    const h = x*cos(yaw) + z*sin(yaw)
    return [h*cos(roll) - y*sin(roll), h*sin(roll) + y*cos(roll), z*cos(yaw) - x*sin(yaw)]
  }
  const body = (a: P) => add(center, rotate(sub(a, head)))
  const face = (x: number, y: number, z: number) => add(center, rotate([x, y, z]))
  const tail = body(pin(1035,226,-139))
  const abdomen = add(tail, [12*sin(t*1.7), -9*p.uBass, -79*lunge + .61*punch + 10*cos(t*2.22)])
  const breath = 1 + .042*p.uBass + .034*p.uKick + .009*cos(2*t)
  oval(abdomen, rotate([275,-222,-28]), 262*breath, 223*breath, shell, 18)
  oval(center, rotate([159,28,0]), 112, 119, crown, 15)
  oval(face(-7,34,63), rotate([94,20,0]), 75, 79, crown, 12)
  for (const sign of [-1,1]) {
    const feel = sin(4.8*t + sign) + p.uKick
    const x = sign*35
    for (const [dx,dy,r] of [[20,-15,15],[21,15,13],[46,0,10],[62,-15,6]]) {
      const u = sign*dx, z = 139 - .005*(dx*dx + dy*dy)
      const bead = face(u-6-.216*dy, dy+19+.216*u, z)
      ball(bead, r*1.23, socket)
      ball(add(bead, rotate([0,0,r*.52])), r, eye)
    }
    const spread = 7*feel + hunt*12
    const jaw = face(x-17+sign*spread,111+sign*feel*3,105+spread)
    oval(jaw, rotate([-14+sign*spread*.52,59,18]), 33, 34, tuft, 34)
    const cheek = face(sign*84-9,61,57)
    const wrist = face(sign*(115+feel*9)-22,148+16*sign+feel*9,76+feel*21)
    part(cheek, wrist, 12, 7, 0, 16)
    ball(wrist, 12)
    oval(add(wrist,rotate([-12,38,14])), rotate([-12+feel*9,41,18]), 21, 22, tuft, 27)
  }
  const feet = new Float32Array(24)
  for (const [i, pose] of rest.entries()) {
    const front = i === 0 || i === 7, s = i < 4 ? -1 : 1
    const r = pose.radius, pluck = p.uPluck[i]
    const stride = hunt * max(0, sin(3.2*t + i*2.35))**5
    const lift = 46*pluck + 34*stride
    const target = add(pose.toe, [
      -s*(.60*lift + (front ? 92 : 16)*lunge),
      -lift - (front ? 60 : 15)*lunge,
      (front ? .85 : .36)*height + lift*1.65 + silk*(p.uLeap*84 + .34*punch),
    ])
    const shoulder = body(pose.coxa)
    const toe = sub(pose.toe,pose.ankle)
    const heel = sub(target, toe), d = distance(shoulder,heel)
    // The strand yields at full extension. Preserve both link lengths and
    // leave a slight bend so that the knee cannot pop through a straight leg.
    const reach = Math.min(pose.upper + pose.lower - 2, max(Math.abs(pose.upper-pose.lower) + 2, d))
    const ankle = lerp(shoulder, heel, reach/d)
    const foot = add(ankle,toe)
    feet.set(foot, 3*i)
    const root = lerp(center, shoulder, .42)
    const knee = hinge(shoulder, ankle, pose)
    const joint = lerp(knee, ankle, front ? .27 : .14)
    part(root, shoulder, r*.88, r, 0, r*.69)
    ball(shoulder, r)
    part(shoulder, knee, r*.97, r*.79, 0, r*1.1)
    ball(knee, r*.82)
    part(knee, joint, r*.86, r*.81, 0, r*.59)
    ball(joint, r*.85)
    part(joint, ankle, r*.77, r*(front ? .82 : .56), 0, r*1.36)
    ball(ankle, r*(front ? .81 : .55))
    part(ankle, foot, r*(front ? .72 : .52), r*.22, 0, r*.9)
    ball(foot, r*.32)
    for (const side of [-1,1]) {
      part(foot, add(foot, [side*r*.59, r*.52, -5]), r*.16, .6, 0, 6)
    }
  }
  return { count, feet, focus: center[2] + 135 }
}
