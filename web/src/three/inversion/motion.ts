import { Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { smooth } from '../../scenes/flight'
import type { MusicFrame } from '../../scenes/musicTail'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
export const lens = 1900
const { abs, sin, cos, min, max, PI } = Math

// Pelagia owns the latch. Run the same path forward and backward. A release
// during the lean cannot skip ahead to a turn, even for one frame.
export function passage() {
  let last = NaN, sound = NaN, previous = 0, progress = 0, scrubbing = false, rain = 0
  return (time: number, music: MusicFrame, p: Pose, seconds: number, reveal: number) => {
    const dt = time-last, delta = music.now-sound
    const reset = music.manualDrop?.reset || !Number.isFinite(dt) || dt<0 || dt>.5 || delta<0 || delta>.5
    const scrub = reveal>0 && p.uOpen===reveal
    const hand = music.manualDrop
    const closing = hand?.owned && hand.action==='release'
    const forward = p.uOpen>0 && p.uOpen>=previous && !closing
    const duration = 1.55+seconds
    if (scrub || (scrubbing && p.uOpen===0)) progress = reveal
    else if (reset) progress = 0
    else progress = max(0,min(1,progress+(forward ? dt : -dt)/duration))
    last = time
    sound = music.now
    previous = p.uOpen
    scrubbing = scrub
    if (hand && !scrub && progress>0) hand.busy = true
    const age = progress*duration
    const reach = smooth(age/1.1)
    const roll = smooth((age-1.55)/seconds)
    if (!reset) rain += dt*cos(PI*roll)
    return { reach, roll, rain }
  }
}

export function track(camera: InstanceType<typeof PerspectiveCamera>, aspect: number, p: Pose,
  reach: number, roll: number, orbit: number) {
  const a = PI*roll, t = p.uClock, flow = p.uFlow
  // Ease in on the hands. The lower boot describes the largest circle.
  const foot = abs(371*sin(a)-312*cos(a))
  const widen = smooth((foot-243)/218)*smooth((roll-.22)/.21)*smooth((1-roll)/.2)
  const height = max(1090/aspect,918-72*reach-142*sin(a)**2+371*widen)
  camera.position.set(
    orbit*(32*sin(.29*t)+10*sin(.61*flow)+51*sin(a)),
    orbit*(12*cos(.44*t)-4*p.uPressure+20*sin(2*a)),
    lens+orbit*(23*cos(.32*t)+7*sin(.63*flow)),
  )
  camera.lookAt(0,0,0)
  camera.rotateZ(a)
  camera.aspect = aspect
  camera.fov = 360/PI*Math.atan(.5*height/lens)
  camera.updateProjectionMatrix()
}

type Point = InstanceType<typeof Vector3>
const point = (x:number,y:number,z=0) => new Vector3(x,y,z)
function pivot(m: InstanceType<typeof Matrix4>, a: Point, b: Point) {
  return m.setPosition(b.clone().sub(a.clone().applyMatrix4(m)))
}

// Each bank has its own gravity. All joints here are in that body's bind
// space, with y toward the soles and the index finger ending at (816,470).
export function dancer(inverted: boolean) {
  const bones = Array.from({length:11},()=>new Matrix4())
  const hips = inverted ? point(623,622) : point(611,637)
  const neck = inverted ? point(675,496) : point(642,523)
  const shoulder = inverted ? point(674,537) : point(654,541)
  const wrist = inverted ? point(781,478) : point(775,491)
  const tip = point(816,470)
  const front = inverted ? point(658,736) : point(656,773)
  const back = inverted ? point(548,734) : point(467,754)
  const elbow = inverted ? point(736,500) : point(720,517)
  const knee = inverted ? point(651,662) : point(675,684)
  const rearKnee = inverted ? point(579,681) : point(537,701)
  const eye = point(0,0,1)

  function link(j: number, a: Point, b: Point, from: Point, to: Point) {
    const bind = b.clone().sub(a)
    const aim = to.clone().sub(from)
    const ratio = aim.length()/bind.length()
    const y = eye.clone().cross(aim).normalize()
    const z = aim.clone().cross(y).normalize()
    const basis = new Matrix4().makeBasis(bind.normalize(),eye.clone().cross(bind),eye)
    bones[j].makeBasis(aim.normalize().multiplyScalar(ratio),y,z).multiply(basis.transpose())
    pivot(bones[j],a,from)
  }
  function bend(j: number, a: Point, middle: Point, b: Point, from: Point, to: Point) {
    const arm = j===3
    const offset = to.clone().sub(from)
    const span = offset.length()
    const l = a.distanceTo(middle)+(arm ? 1.8 : 0)
    const r = b.distanceTo(middle)+(arm ? 1.8 : 0)
    const along = (l*l-r*r+span*span)/(2*span)
    const axis = offset.normalize()
    const pole = axis.clone().cross(eye).multiplyScalar(arm ? -.125 : .83)
    pole.z = arm ? -.992 : j===6 ? .56 : -.56
    const joint = from.clone().addScaledVector(axis,along)
      .addScaledVector(pole,Math.sqrt(max(0,l*l-along*along)))
    link(j,a,middle,from,joint)
    link(j+1,middle,b,joint,to)
  }

  function update(p: Pose, reach: number, stroke: number) {
    const t = p.uClock, phase = inverted ? 2.1 : 0
    const sway = sin(.98*t+phase)+.47*sin(1.61*p.uFlow+.5*phase)
    const breath = sin(2.34*t+phase)
    const load = p.uPressure*stroke
    const kick = Math.exp(-min(...p.uStrokes)*8)*stroke
    const rest = 1-reach
    const hip = hips.clone().add(point(5.5-13*rest+2.6*sway,3+3.4*load+3.1*kick+2*breath))
    const lean = -.117*rest+.019*sway+.014*load
    pivot(bones[1].makeRotationZ(lean),hips,hip)
    const hinge = neck.clone().applyMatrix4(bones[1])
    // His eyes are near (979,440) in her bank. Counter the torso lean so
    // her gaze stays on him as the camera circles their fingertips.
    const look = inverted
      ? Math.atan2(440-(hinge.y-19),979-hinge.x)+.023*breath
      : .041*sin(1.47*t+phase)+.031*breath+.114*rest+lean
    pivot(bones[2].makeRotationZ(look),neck,hinge)
    const hold = point(816-rest*(34+5*sway),470+rest*(10+7*breath))
    const joint = shoulder.clone().applyMatrix4(bones[1])
    const aim = Math.atan2(hold.y-joint.y,hold.x-joint.x)
    const turn = aim-Math.atan2(tip.y-wrist.y,tip.x-wrist.x)
    pivot(bones[5].makeRotationZ(turn+.062+.04*sway-.026*kick),tip,hold)
    const hand = wrist.clone().applyMatrix4(bones[5])
    bend(3,shoulder,elbow,wrist,joint,hand)
    bend(6,hips,knee,front,hip,front)
    bend(8,hips,rearKnee,back,hip,back)
    const away = inverted ? point(648,545) : point(615,543)
    pivot(bones[10].makeRotationZ(lean+.066*sway+.092*load),away,away.clone().applyMatrix4(bones[1]))
  }
  return { bones, update }
}
