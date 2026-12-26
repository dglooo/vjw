import { Matrix4, Vector3 } from 'three'
import type { ManualDrop } from '../../frame'
import { smooth } from '../../scenes/flight'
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

// Follow the admitted gesture's direction. Only the animal's pose uses this clock.
export function ascent() {
  let last = NaN, sound = NaN, previous = 0, phase = 0, speed = 0, editing = false
  return (time: number, audio: number, open: number, seconds: number, reveal: number, hand?: ManualDrop) => {
    const dt = time-last, delta = audio-sound
    last = time
    sound = audio
    const scrub = reveal>0 && open===reveal
    if (scrub || (editing && open===0)) {
      phase = reveal
      speed = 0
    } else if (hand?.reset || !Number.isFinite(dt) || dt<0 || dt>.5 || delta<0 || delta>.5) {
      phase = speed = 0
    } else {
      const up = 1/seconds, down = 1/2.5
      const closing = hand?.owned && hand.action==='release'
      const target = open>0 && open>=previous && !closing ? up : -down
      // Gait eases both endpoints. Brake through zero when reversing in mid-air.
      if (phase===0 || phase===1) speed = target
      const limit = dt*(up+down)/.18
      const next = speed+Math.max(-limit,Math.min(limit,target-speed))
      phase = Math.max(0,Math.min(1,phase+dt*(speed+next)*.5))
      speed = next
    }
    previous = open
    editing = scrub
    if (hand && !scrub && phase>0) hand.busy = true
    return phase
  }
}

export function gait(p: Pose, wind: number) {
  const { uClock: t, uOpen: open, uWake: wake, uPressure: bass, uFlow: flow } = p
  const hit = Math.min(...p.uStrokes)
  const kick = Math.exp(-6.4*hit)*Math.sin(.26+13*hit)
  const stride = Math.sin(1.24*t+.17*flow)
  const chest = Math.sin(1.91*t) + 1.12*bass
  // The head moves first. Body mass follows the slower envelope even on a reversal.
  const alert = smooth(wake/.33)
  const plant = smooth((wake-.024)/.362)
  const rise = smooth(wake)
  const fold = 1-rise, strain = alert*fold, strength = .29+.71*rise
  const pitch = -.022-.176*fold + .046*plant*strain + .004*stride*strength
  const body = new Matrix4().makeRotationZ(pitch)
    .setPosition(43-92*fold+20*strain+strength*(8*stride+3*bass),
      -30-199*fold-8*strain+7*Math.sin(Math.PI*rise)+strength*(4.7*chest-5*kick),
      12-19*fold+4*chest)
  const nod = -.47+.33*alert+.205*strain+strength*(.026*Math.sin(1.46*t)-.025*kick+.013*chest)
  const look = .032*strength*Math.sin(.74*t)-.048*(1+alert)
  const hinge = neck.clone().applyMatrix4(body)
  hinge.x -= 26*(1-alert)
  hinge.y += 32*(1-alert)
  const head = pivot(new Matrix4().makeRotationY(look).multiply(new Matrix4().makeRotationZ(nod)),
    neck,hinge)
  const muzzle = nostril.clone().applyMatrix4(head)

  // The forefoot unfolds from under the chest before it bears the climbing mass.
  const joint = elbow.clone().applyMatrix4(body)
  joint.x += 19*fold
  joint.y += 64*fold
  const goal = foot.clone()
  goal.x += 15-229*(1-plant)
  goal.y += -38+19*Math.sin(Math.PI*plant)
  const d = Math.min(a+b,Math.hypot(goal.x-joint.x,goal.y-joint.y))
  const bend = Math.acos(Math.min(1,(a*a+d*d-b*b)/(2*a*d)))
  const upper = pivot(new Matrix4().makeRotationZ(angle(joint,goal)+bend-first),elbow,joint)
  const wrist = knee.clone().applyMatrix4(upper)
  const lower = pivot(new Matrix4().makeRotationZ(angle(wrist,goal)-second),knee,wrist)
  const hoof = foot.clone().applyMatrix4(lower)
  const blast = wind*(.25+.37*bass+.34*kick+.89*rise+2.1*Math.max(0,open-wake)+.45*strain)
  return { body, head, upper, lower, muzzle, hoof, blast, alert, rise }
}
