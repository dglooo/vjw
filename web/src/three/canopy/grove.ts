import { BufferGeometry, Float32BufferAttribute, type PerspectiveCamera } from 'three'
import { distance, type Pose, rest } from '../bison/gait'

// Walk through the near roots. Lift the gaze, then follow the giant back down.
export function walk(camera: InstanceType<typeof PerspectiveCamera>,aspect: number,p: Pose,orbit: number) {
  const { uClock: t, uFlow: flow, uWake: wake } = p
  const tread = Math.sin(2.73*t+.24*flow)
  const turn = Math.sin(.37*t-.81)
  const height = Math.max(887,Math.min(1005,941*(16/9/aspect)**.28))
  camera.aspect = aspect
  camera.fov = 360/Math.PI*Math.atan(.5*height/distance)
  camera.updateProjectionMatrix()
  camera.position.set(
    orbit*(-49*Math.cos(.327*t)+9*Math.sin(.67*flow)),
    orbit*(8*Math.sin(.76*t)+4*tread),
    distance+orbit*(-19+43*turn+23*wake))
  camera.lookAt(orbit*13*Math.sin(.39*t),orbit*(10+23*turn+3*tread+8*wake),0)
}

type Layer = 'sky' | 'wood' | 'roots' | 'oak' | 'silk'

// Cross sections of the mossy trunk, at the grip and down into the roots.
const trunk = [
  [-290,511,708],[0,375,617],[67,338,595],[128,313,575],[196,268,559],
  [276,227,536],[337,196,524],[409,130,512],[470,74,507],[545,-4,516],
  [585,-64,532],[645,-143,597],[703,-235,661],[762,-365,726],
]
const clamp = (v: number) => Math.max(0,Math.min(1,v))
const sq = (v: number) => v*v

export function grove(layer: Layer, tile: boolean) {
  const points: number[] = [], uv: number[] = [], aux: number[] = [], faces: number[] = []
  function grid(w: number,h: number,visit: (u: number,v: number) => number[]) {
    for (let j=0; j<=h; j++) for (let i=0; i<=w; i++) {
      const [x,y,z,a=0,b=0] = visit(i/w,j/h)
      const p = rest(x,y,z), k = points.length/3
      points.push(p.x,p.y,p.z)
      uv.push(x,y)
      aux.push(a,b)
      if (i*j) faces.push(k-w-2,k-w-1,k, k,k-1,k-w-2)
    }
  }
  if (layer==='sky') grid(1,1,(u,v) => [-830+3335*u,-478+1890*v,-5813])
  if (layer==='wood') grid(tile ? 90 : 162,tile ? 37 : 73,(u,v) => {
    const x = -583+2838*u, y = -259+1381*v
    const left = Math.exp(-sq((x-714+.05*(y-429))/188))
    const right = Math.exp(-sq((x-1410-.61*(y-434))/235))
    const centre = Math.exp(-sq((x-1027-.31*(y-470))/173))
    return [x,y,-480+588*left+878*right+631*centre]
  })
  if (layer==='roots') grid(tile ? 119 : 242,tile ? 48 : 110,(u,v) => {
    const x = -622+2920*u, y = 337+951*v
    const bank = clamp((Math.abs(x-928)-132)/578)
    const rise = clamp((y-670+124*bank)/283)
    const rocks = Math.sin(.027*x+.018*y)*Math.cos(.052*y-.021*x)
    let z = 226+1126*rise+bank*411+34*rocks
    const roots = clamp((x-542)/279)
    z = (1395+9*rocks)*(1-roots)+z*roots
    const d = Math.hypot((x-377-.101*(y-821))/58,(y-814)/94)
    z += 34*clamp(1.76-1.67*d)
    return [x,y,z]
  })
  if (layer==='oak') grid(tile ? 33 : 74,tile ? 43 : 128,(u,v) => {
    const y = -290+1052*v, i = Math.max(1,trunk.findIndex(row => row[0]>=y))
    const l = trunk[i-1], r = trunk[i]
    const [,a,b] = l.map((k,j) => k+(r[j]-k)*(y-l[0])/(r[0]-l[0]))
    const x = a+(b-a)*u
    const z = 1124+169*Math.sqrt(4*u*(1-u))+4*Math.sin(.055*x+.025*y)
    return [x,y,z,u,v]
  })
  if (layer==='silk') for (let i=0; i<2; i++) grid(23,tile ? 24 : 64,(u,v) => {
    const width = 19+6*Math.sin(v*3.7)+2*Math.sin(29*v+i)
    const tail = .74*Math.sin(32*u)+.64*Math.sin(95*u)
    const x = 449+(u-.5)*width*(.71+.29*v)+(i ? 38 : 9)*v + 3*Math.sin(8*v+i)
    const y = 638+(i ? 124 : 168)*v+v**8*(17*tail+13*Math.sin(6*u))
    const z = 1412-6*i+3.6*Math.sin(7*u+4.1*v)
    return [x,y,z,u,i+v*.8]
  })
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('aStrip',new Float32BufferAttribute(aux,2))
  g.setIndex(faces)
  return g
}
