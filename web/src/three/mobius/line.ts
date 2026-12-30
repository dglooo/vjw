import { CatmullRomCurve3, Vector3 } from 'three'

const {sin,cos,abs,PI} = Math
// Survey stations in metres. The last bend runs behind the spectator.
const knots = [
  [-9.55,-9.44,-31, 0,1,0], [-8.52,-10.36,-42, -.02,1,.08],
  [2,-10.1,-53, -.09,1,.07], [20,-7.75,-66, -.16,1,.06],
  [42,-2.2,-76, -.35,1,.12], [56,6,-82,-1,.83,.35],
  [59,18,-88, -1,-.32,.52], [52,29,-95, -.64,-1,.28],
  [42,37.3,-101, -.21,-1,.13], [17,36.2,-109, .13,-1,.1],
  [-15,30,-115, .23,-1,.09], [-42,23,-117, .22,-1,.04],
  [-55,17,-106, .24,-1,-.1], [-56,10,-83, .36,-1,-.08],
  [-49,1,-48, .24,-1,0], [-49,-7,-14, 0,-1,0],
  [-44,-10,10, 0,-1,0], [-26,-10,19, 0,-1,0],
  [-11,-10,11, 0,-1,0], [-6.1,-10,-1, 0,-1,0],
  [-6.8,-10,-16, 0,-1,0],
]
const path=new CatmullRomCurve3(knots.map(([x,y,z])=>new Vector3(x,y,z)),true)
path.arcLengthDivisions=1600
export const lap=path.getLength()
const normals=knots.map(k=>new Vector3(...k.slice(3)).normalize())
normals.push(normals[0].clone().negate())

// One half twist. After one lap the same trail continues on the reverse face.
export function frame(s:number) {
  const cycle=Math.floor(s/lap), u=s/lap-cycle
  const t=path.getUtoTmapping(u,0), i=Math.min(knots.length-1,Math.floor(t*knots.length))
  const f=path.getTangent(t)
  const guide=normals[i].clone().lerp(normals[i+1],t*knots.length-i)
  const r=f.clone().cross(guide).normalize().multiplyScalar(cycle%2?-1:1)
  const n=r.clone().cross(f)
  const p=path.getPoint(t)
  const at=(x:number,h:number,z=0)=>p.clone().addScaledVector(r,x).addScaledVector(n,h).addScaledVector(f,z)
  const height=(x:number)=>{
    const q=s/lap*2*PI
    const a=.31*sin(9*q+.93*x)+.19*cos(27*q+.63*x)+.122*sin(58*q+1.73*x)
    const rise=1.89*Math.exp(-(((s+8-Math.round((s+8)/(2*lap))*2*lap)/14)**2))*Math.min(1,Math.max(0,-x*.18))
    return 1.04+rise+Math.min(1,Math.max(0,(abs(x)-.85)*.63))*(.34+.073*abs(x)+a)
  }
  return {p,r,f,n,at,height}
}

export function edge(s:number) {
  const left=(s+8)%(2*lap)-lap
  return 7.45+.32*sin(83*s/lap*PI*2)+.18*sin(151*s/lap*PI*2)+9.3*Math.exp(-((left/15)**2))
}
