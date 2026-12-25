import { Euler, Matrix4, PerspectiveCamera, Vector4 } from 'three'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { lens, surface, unproject } from './anatomy'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
type Matrix = InstanceType<typeof Matrix4>

export function frame(camera: InstanceType<typeof PerspectiveCamera>, aspect: number, t: number, orbit: number) {
  const height = Math.min(941,1672/aspect)*.963, width = height*aspect
  const pan = orbit*(17*Math.sin(.31*t)+4*Math.sin(.78*t))
  camera.aspect = aspect
  camera.fov = 360/Math.PI*Math.atan(.5*height/lens)
  camera.position.set(pan,orbit*6*Math.sin(.47*t),orbit*12*Math.sin(.39*t))
  camera.updateProjectionMatrix()
  // Shift the film gate on narrower projectors. Keep the waterline level so
  // the reflection can use the same lens below the water.
  camera.projectionMatrix.elements[8] = 2*(Math.max(0,1550-width)*.245 - .57*pan)/width
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

const pivot = unproject(1313,249,1338)
const back = new Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
const tilt = new Euler()
const sin = Math.sin

export function stalk(matrix: Matrix, pose: Pose, strength: number) {
  const { uClock: t, uFlow: flow, uPressure, uOpen, uWake } = pose
  const attack = .72*uOpen+.28*uWake, over = sin(Math.PI*attack)
  const weight = uPressure*strength
  const swing = sin(.757*flow), lift = sin(.97*t+.33*flow)
  const yaw = (.036+.043*attack)*swing + .183*attack
  tilt.set(.013*sin(.71*t), yaw, .091*attack+.018*lift+.01*weight, 'YXZ')
  matrix.makeRotationFromEuler(tilt)
  matrix.setPosition(
    pivot.x - 309*attack - 55*over + (21+25*attack)*swing - 9*weight,
    pivot.y - 181*attack - 36*over + (10+7*attack)*lift - 6*weight,
    pivot.z + 234*attack + 28*over + (27+29*attack)*sin(.89*flow) + 17*weight,
  ).multiply(back)
}

const beads = [
  unproject(1074,463,1232), unproject(1150,458,1276),
  unproject(1213,443,1298), unproject(1259,431,1317),
]

// A droplet keeps the position of its point of detachment through a return or relaunch.
export function dew() {
  const drops = beads.map(() => new Vector4(0,surface,0,3))
  const tips = [.91,.25,.63,.1].map(f => new Vector4(0,0,0,f))
  let last = 0
  function update(skull: Matrix, pose: Pose) {
    const dt = pose.uClock-last
    last = pose.uClock
    for (const [i,p] of drops.entries()) {
      p.w += dt
      const tip = tips[i], bead = beads[i]
      const next = tip.w+dt*(.39+.023*i+.49*pose.uFlutter+.32*pose.uOpen)
      tip.set(bead.x,bead.y-2,bead.z,1).applyMatrix4(skull)
      tip.w = next%1
      if (next >= 1) {
        p.set(tip.x,tip.y,tip.z,0)
      }
    }
  }
  return { drops, tips, update }
}
