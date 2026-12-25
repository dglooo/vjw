import { Euler, Matrix4, Quaternion, Vector3, Vector4 } from 'three'
import type { Sync } from '../../audio/sync'
import type { Value } from '../../fx/types'
import type { MusicFrame } from '../../scenes/musicTail'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { ease, river } from './valley'

type Pose = Pick<ReturnType<ReturnType<typeof pelagiaMotion>>, 'uOpen'|'uWake'|'uFlutter'|'uPressure'>
type Matrix = InstanceType<typeof Matrix4>
const { sin, cos, PI, min, max } = Math

// Shoulder opening and pitch, elbow flexion, inward sweep. The other
// arm answers two beats later. Only the second four counts open both sides.
const accents = [
  [.43, .24, .43,-.36], [.98,-.23,1.69, .21],
  [.46,-.21, .93, .93], [.85, .12,1.88,-.24],
  [.34, .13, .45,-.29], [.58,-.26,1.13, .81],
  [1.07,.06, .31,-.37], [.67,-.25,1.68, .18],
]

// Skeleton order in cloak.vert — pelvis, ribs, neck, then six joints on
// each side (upper arm, forearm, wrist, thigh, shin, boot).
export function twoStep(companion = 0) {
  const bones = Array.from({ length: 15 }, () => new Matrix4())
  const drape = new Vector4(), soles = [new Vector4(), new Vector4()]
  const angles = new Euler(), origin = new Matrix4(), spin = new Quaternion()
  const ankle = new Vector3(), knee = new Vector3(), hip = new Vector3()
  const axis = new Vector3(), pole = new Vector3(), up = new Vector3(0,1,0)
  let last = NaN, phase = 0, stopped = 0, kick = 0, snare = 0
  let strength = 0, drive = 0

  function hinge(bone: Matrix, x: number, y: number, z: number,
    rx: number, ry: number, rz: number, parent?: Matrix) {
    angles.set(rx*strength,ry*strength,rz*strength,'ZXY')
    bone.makeRotationFromEuler(angles).setPosition(x,y,z)
    bone.multiply(origin.makeTranslation(-x,-y,-z))
    if (parent) bone.premultiply(parent)
  }

  function leg(j: number, s: number, load: number, step: number) {
    // The traveller taps on the offbeat. Both shadows keep both boots planted.
    const stride = companion ? 0 : strength
    const travel = stride*ease(.03,.99,-s*load)
    ankle.set(.098*s+s*(.096*stride+.053*travel),.105+.124*travel,
      -.036*s*stride+travel*(.14+.061*step))
    angles.set(.33*travel,.15*s*stride,0,'ZXY')
    bones[j+2].makeRotationFromEuler(angles).setPosition(ankle)
      .multiply(origin.makeTranslation(-.098*s,-.105,0))

    // Two fixed lengths, solved from the planted ankle to the moving hip.
    hip.set(.098*s,.905,0).applyMatrix4(bones[0])
    axis.subVectors(hip,ankle)
    const d = axis.length()
    axis.normalize()
    pole.set(.34*s,0,1)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    knee.copy(ankle).lerp(hip,.5).addScaledVector(pole,Math.sqrt(max(0,.16-d*d*.25)))
    axis.subVectors(knee,ankle).normalize()
    bones[j+1].makeRotationFromQuaternion(spin.setFromUnitVectors(up,axis))
      .setPosition(ankle).multiply(origin.makeTranslation(-.098*s,-.105,0))
    axis.subVectors(hip,knee).normalize()
    bones[j].makeRotationFromQuaternion(spin.setFromUnitVectors(up,axis))
      .setPosition(knee).multiply(origin.makeTranslation(-.098*s,-.505,0))
    if (s<0) drape.set(knee.x,knee.z,0,0)
    else { drape.z = knee.x; drape.w = knee.z }
  }

  function arm(j: number, s: number, beat: number, hats: number) {
    const beatSide = beat + (s>0 ? 2 : 0)
    const i = Math.floor(beatSide), t = ease(0,1,beatSide-i)
    const a = accents[i%8], b = accents[(i+1)%8]
    const at = (k: number) => a[k]+(b[k]-a[k])*t
    const accent = snare*(.55+.45*s*sin(PI*.5*beat))
    hinge(bones[j],.21*s,1.446,0,at(1)-.12*accent,0,s*(at(0)+.17*accent),bones[1])
    hinge(bones[j+1],.287*s,1.11,.007,-at(2)-.14*accent,-s*at(3),0,bones[j])
    const flick = hats*sin(beat*4*PI+.93*s)
    hinge(bones[j+2],.269*s,.753,.133,.17+.26*flick,.23*s,s*(.21*flick-.12),bones[j+1])
  }

  function eight(turn: number, pose: Pose) {
    // One lateral sweep and two forward folds per bar. Hips lead, then
    // shoulders and finally the hood. The right shadow answers just behind.
    const t = turn+PI*.25-(companion>0 ? .34 : 0)
    const sway = companion*sin(t), lead = companion*sin(t+.31)
    const fold = .5+.5*sin(2*t)
    const sink = .074+.126*fold+.054*kick+.038*pose.uPressure
    hinge(bones[0],0,.905,0,0,companion*(.18*fold-.08*cos(t)),.089*lead)
    const pelvis = bones[0].elements
    pelvis[12] += strength*(.261*lead+.052*companion*fold)
    pelvis[13] -= strength*sink
    pelvis[14] -= strength*(.047+.141*fold)
    const curl = -.19+1.14*fold+.127*kick+.16*pose.uPressure
    const turnIn = -.46*companion*cos(t-.2)
    hinge(bones[1],0,.925,0,curl,turnIn,-.965*sway,bones[0])
    hinge(bones[2],0,1.514,.026,.26*sin(2*t-.48),-.66*turnIn,.27*companion*cos(t),bones[1])
    for (const s of [-1,1]) {
      const j = s<0 ? 3 : 9
      const reach = s*companion*sin(t-.32)
      const wing = .92+.48*reach+.21*snare
      hinge(bones[j],.21*s,1.446,0,-.23-.33*fold,0,s*wing,bones[1])
      hinge(bones[j+1],.287*s,1.11,.007,-.84-.48*reach,-s*(.16+.43*fold),0,bones[j])
      const trail = s*companion*cos(t-.52)
      hinge(bones[j+2],.269*s,.753,.133,.32*trail,.24*s,-s*(.22+.24*pose.uFlutter),bones[j+1])
      leg(j+3,s,0,0)
    }
  }

  function update(sync: Sync, music: MusicFrame, pose: Pose, v: Readonly<Record<string,Value>>) {
    const elapsed = music.now-last
    last = music.now
    if (!Number.isFinite(elapsed) || elapsed<0 || elapsed>.5) {
      phase = sync.beat
      stopped = kick = snare = strength = drive = 0
      return
    }
    stopped = elapsed===0 ? stopped+music.dt : 0
    const live = !music.silent && stopped<.083
    const dt = min(.1,music.dt)
    const raw = live ? +(companion ? v.eights : v.dance) : 0
    drive += (raw-drive)*(1-Math.exp(-dt*(live ? 12 : 7)))
    const appear = ease(.25,.77,pose.uWake)*ease(.04,.62,pose.uOpen)
    strength = drive*appear
    if (strength<.0005) {
      phase = sync.beat
      strength = kick = snare = 0
      return
    }
    // Follow live phase without a discontinuity on a cue or tempo relock.
    phase += elapsed*(sync.bpm || 150)/60
    const error = sync.beat-phase
    if (sync.bpm>0) phase += (error-Math.round(error))*sync.confidence*(1-Math.exp(-9*dt))
    const beat = (phase%8+8)%8
    const turn = beat*PI*.5, swing = sin(turn-.19), load = cos(turn-.19)
    const bar = sin(.5*turn)
    const dip = .5+.5*cos(beat*2*PI-.54)
    kick += ((live ? +v.kick : 0)-kick)*(1-Math.exp(-dt*21))
    snare += ((live ? +v.snare : 0)-snare)*(1-Math.exp(-dt*26))
    if (companion) return eight(turn,pose)
    const depth = .046+.078*dip+.036*kick+.022*pose.uPressure
    const sway = .175*load
    hinge(bones[0],0,.905,0,0,-.15*swing,.051*load)
    const pelvis = bones[0].elements
    pelvis[12] += strength*sway
    pelvis[13] -= strength*depth
    pelvis[14] -= strength*(.068+.053*dip)
    const roll = -.136*load+.051*swing+.117*snare*swing
    const twist = .59*swing+.128*bar
    hinge(bones[1],0,.925,0,.15+.153*dip+.091*kick,twist,roll,bones[0])
    const nod = .128*cos(beat*2*PI-1.28)+.094*kick-.032
    hinge(bones[2],0,1.514,.026,nod,-.71*twist,-.55*roll,bones[1])
    arm(3,-1,beat,pose.uFlutter)
    arm(9,1,beat,pose.uFlutter)
    leg(6,-1,load,bar)
    leg(12,1,load,bar)
  }

  return {
    update, soles,
    contact(model: Matrix) {
      for (let i=0;i<2;i++) {
        const side = i ? 1 : -1
        ankle.set(.098*side,0,.047).applyMatrix4(bones[8+i*6]).applyMatrix4(model)
        const age = ((phase+(i ? 1 : 3))%4+4)%4
        soles[i].set(ankle.x,ankle.z,ease(14,0,ankle.y-river),age)
      }
    },
    uniforms: (mirror: boolean) => ({
      uDance: { get value() { return mirror && !companion ? 0 : strength } },
      uBones: { value: bones }, uDrape: { value: drape },
    }),
  }
}
