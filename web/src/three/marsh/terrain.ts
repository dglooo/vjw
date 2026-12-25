import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three'
import { smooth } from '../../scenes/flight'
import type { pelagiaMotion } from '../../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
export const lens = 2360, eye = 72

// The surface is y=0. A point at any depth d projects to the study's (x,y)
// from the design eye, without baking camera position into the texture.
function grid(cols: number, rows: number, vertex: (u: number, v: number) => number[]) {
  const pos = [], uv = [], index = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const [x,y,d,s=x,t=y] = vertex(i/cols,j/rows)
      const k = pos.length/3
      pos.push((x-836)*d/lens, eye+(470.5-y)*d/lens, -d)
      uv.push(s,t)
      if (i && j) index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

export function woods(tile: boolean) {
  return grid(tile ? 130 : 394,32,(u,v) => {
    const x = 2660*u-490, y = -570+1075*v
    const trunk = Math.min(Math.abs(x-497+.04*(210-y))-28,Math.abs(x-85+.07*(150-y))-34)
    const distance = 5040+1120*Math.sin(x*.012)**2-1330*smooth(1-trunk/41)
    return [x,y+(eye*lens/distance-34.5)*smooth((y-350)/155),distance,x,y]
  })
}

export function pool(tile: boolean) {
  return grid(tile ? 64 : 192,tile ? 42 : 124,(u,v) => {
    const d = 22+970*v
    return [836+3520*(u-.5),470.5+d,lens*eye/d]
  })
}

// The two sides of each section follow the nose, lashes, brow and crown.
const sections = [
  [43,1472,1512],[45,1418,1537],[51,1376,1603],[56,1350,1644],
  [66,1327,1680],[76,1290,1726],[88,1267,1769],[102,1243,1809],
  [119,1221,1855],[135,1201,1902],[158,1178,1940],[171,1170,1969],
  [184,1165,1999],[200,1148,2019],[224,1124,2035],[248,1105,2040],
  [278,1087,2050],[311,1068,2060],[343,1050,2070],[362,1041,2080],
  [369,1033,2080],[379,1030,2080],[388,1033,2080],[404,1039,2080],
  [417,1037,2080],[426,1031,2080],[436,1021,2080],[446,1007,2080],
  [462,981,2080],[476,961,2080],[487,942,2080],[497,921,2080],
  [504,910,2080],[513,902,2080],[522,897,2080],[533,895,2080],
  [542,895,2080],[558,900,2080],[570,914,2080],[610,966,2080],
]
const lobe = (x: number, y: number) => Math.exp(-x*x-y*y)

export function portrait(tile: boolean) {
  const rows = sections.length-1
  return grid(tile ? 61 : 156,rows*(tile ? 1 : 3),(u,v) => {
    const j = Math.min(rows-1,Math.floor(v*rows)), f = v*rows-j
    const [top,a,b] = sections[j], [base,c,d] = sections[j+1]
    const left = a+(c-a)*f, y = top+(base-top)*f
    const arc = (.16+.84*u)*u
    const x = left+(b+(d-b)*f-left)*arc
    const dome = Math.sqrt(4*arc*(1-arc)*(1-Math.exp((43-y)/111)))
    const socket = 91*lobe((x-1140)/98,(y-421)/56)
    const lid = 43*lobe((x-1138)/48,(y-442)/24)
    const brow = 32*lobe((x-1131)/115,(y-349)/56)
    const cheek = 51*lobe((x-1180)/157,(y-542)/56)
    const depth = 2390-392*dome+socket-lid-brow-cheek
    return [x,y,depth,x,y-0.048*Math.max(y-456,0)]
  })
}

// Rotate about the ear. The inclination levels out just before the eye clears.
const ear = new Vector3(499,104,-2050)
export function bearing(p: Pose, phase: number) {
  const t = p.uClock, flow = p.uFlow
  const lift = smooth(phase), rest = 1-lift
  const nod = .045*rest+.006*Math.sin(.64*t)-.006*p.uPressure
  const turn = .015*Math.sin(.57*t)+.034*rest
  const pose = new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeRotationZ(nod))
  const offset = ear.clone().sub(ear.clone().applyMatrix4(pose))
  offset.x += 14*rest+4*Math.sin(.59*flow)
  offset.y += 1-238*rest+2.7*Math.sin(.86*t)+2.1*p.uPressure
  offset.z += 17*Math.cos(.31*t)-26*rest
  return pose.setPosition(offset)
}


export function bank() {
  return grid(31,25,(u,v) => {
    const x = -387+806*u, y = 540+810*v
    return [x,y,221+124*(1-v),x,y]
  })
}

export function reeds(tile: boolean) {
  const pos = [], uv = [], index = [], steps = tile ? 11 : 26
  for (const [x,y,bx,by,tx,ty,w] of [
    [9,636,79,455,151,374,9],[54,709,140,567,289,522,8],
    [121,816,144,646,116,490,5],[201,903,231,618,263,532,6],
    [210,810,251,648,313,614,9],[238,756,390,638,469,737,7],
    [370,893,397,706,426,621,7],[420,942,510,718,637,692,11],
    [255,924,320,754,326,635,3],[92,811,60,636,-44,525,9],
    [-45,603,17,420,58,356,4],[180,863,240,682,156,548,2],
  ]) {
    for (let i=0; i<=steps; i++) {
      const t = i/steps, r = 1-t
      const px = r*r*x+2*r*t*bx+t*t*tx, py = r*r*y+2*r*t*by+t*t*ty
      const a = Math.atan2(r*(by-y)+t*(ty-by),r*(bx-x)+t*(tx-bx))
      const z = eye*lens/(y-470.5)*(1-.17*t)
      const k = pos.length/3
      for (const s of [-1,1]) {
        const d = .53*w*Math.pow(r,.65)*s
        pos.push((px-836-d*Math.sin(a))*z/lens,eye+(470.5-py-d*Math.cos(a))*z/lens,-z)
        uv.push(s,t)
      }
      if (i) index.push(k-2,k-1,k,k-1,k+1,k)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}
