import { BoxGeometry, Float32BufferAttribute, Vector3 } from 'three'
import type { Object3D, PerspectiveCamera } from 'three'
import type { tesseractPose } from '../../scenes/blackBoxTesseract'

export type Pose = ReturnType<ReturnType<typeof tesseractPose>>

// The original camera looks up from below. Its optical centre sits below the image centre.
export function frame(camera: InstanceType<typeof PerspectiveCamera>, w: number, h: number, view: number[], open: number) {
  const [distance,lens,s,c] = view, unit = Math.min(h,w*.93)
  camera.position.set(0,-distance*s,distance*c)
  camera.rotation.x = Math.atan2(s,c)
  camera.fov = 360/Math.PI * Math.atan(.5*h/(lens*unit))
  camera.setViewOffset(w,h,0,-(.032+.014*open)*unit,w,h)
}

export function place(part: InstanceType<typeof Object3D>, { uBody,uSpin }: Pose, i: number) {
  const j = 4*i
  part.position.fromArray(uBody,j)
  part.rotation.set(0,Math.atan2(uSpin[j+1],uSpin[j]),Math.atan2(uSpin[j+3],uSpin[j+2]),'ZYX')
}

// Seven intervals leave a single flat face between two three-segment bevels.
// Four more rows per cut form a recessed floor with a moving lip on each side.
export function mill(extent: InstanceType<typeof Vector3>, i: number) {
  const courses = i >= 2 && i <= 5 ? (i < 4 ? 4 : 5) : 0
  const pitch = i < 4 ? .021 : .043
  const radius = i >= 16 ? .006 : .012
  const flat = extent.clone().subScalar(radius)
  const knots = (f: number) => [f,f+radius/3,f+radius*2/3,f+radius]
  const axis = (f: number) => [...knots(f).reverse().map(x => -x),...knots(f)]
  const xs = axis(flat.x), ys = axis(flat.y), zs = axis(flat.z)
  for (let k = 1; k <= courses; k++) {
    const y = -extent.y+k*pitch
    ys.splice(4*k,0,y-.0031,y-.0014,y+.0014,y+.0031)
  }
  const g = new BoxGeometry(1,1,1,7,ys.length-1,7)
  const { position,normal } = g.attributes
  const p = new Vector3(), n = new Vector3(), low = flat.clone().negate()
  const slot = new Float32BufferAttribute(new Float32Array(position.count*2),2)
  for (let j = 0; j < position.count; j++) {
    const y = Math.round((position.getY(j)+.5)*(ys.length-1))
    p.set(xs[Math.round((position.getX(j)+.5)*7)],ys[y],zs[Math.round((position.getZ(j)+.5)*7)])
    n.copy(p).clamp(low,flat)
    p.sub(n).normalize()
    normal.setXYZ(j,p.x,p.y,p.z)
    p.multiplyScalar(radius).add(n)
    if (y >= 4 && y < ys.length-4) {
      // Only the narrow ends of the front four rails receive the cutter.
      const end = i%2 ? -p.x-flat.x : p.z-flat.z
      const floor = y%4 === 1 || y%4 === 2 ? Math.max(0,end/radius) : 0
      if (i%2) p.x += .007*floor
      else p.z -= .007*floor
      slot.setXY(j,y%4 < 2 ? -.0026 : .0026,floor)
    }
    position.setXYZ(j,p.x,p.y,p.z)
  }
  g.setAttribute('slot',slot)
  return g
}
