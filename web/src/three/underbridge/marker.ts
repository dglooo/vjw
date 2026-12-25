import { BufferGeometry, Float32BufferAttribute } from 'three'
import { unproject } from '../coils/anatomy'

// Film pixels are measured at the rest pose. The stake leans away from
// its buried end. Both ribbons and the free strands start inside the knot.
export function marker() {
  const points: number[] = [], coords: number[] = [], index: number[] = []
  const { sin, cos } = Math
  function add(x: number, y: number, d: number, kind: number, u: number, v: number) {
    const p = unproject(x,y,d)
    points.push(p.x,p.y,p.z)
    coords.push(kind,u,v)
  }
  function stitch(n: number, closed: boolean) {
    const start = points.length/3-n
    for (let i=0;i<(closed?n:n-1);i++) {
      const a = start+i, b = start+(i+1)%n
      index.push(a-n,b-n,a,a,b-n,b)
    }
  }
  const root = [
    [1158,831,388,9],[1163,787,402,8],[1167,757,409,7],[1173,703,425,7],
    [1179,677,433,8],[1186,665,436,6],[1198,633,443,6],[1208,592,457,6],
    [1220,568,463,7],[1248,538,472,5.9],[1263,509,484,6],[1298,448,501,5],
    [1320,422,507,5],[1357,368,522,4],[1371,356,525,4],[1389,327,529,3],
    [1404,304,533,2.6],[1436,261,548,.3],
  ]
  for (const [j,[x,y,d,r]] of root.entries()) {
    for (let i=0;i<16;i++) {
      const a = Math.PI*i/8, radius = r*(1+.18*sin(7*j+5*a))
      add(x+sin(a)*radius,y+.51*sin(a)*radius,d-.39*radius*cos(a),0,a,y)
    }
    if (j) stitch(16,true)
  }
  for (let j=0;j<=26;j++) {
    const f = j/26, y = 587-34*f
    for (let i=0;i<32;i++) {
      const a = i*Math.PI/16, r = 8+sin(f*3.13)*(10+2*sin(23*f+a)+2*cos(14*f))
      add(1220+sin(a)*r+.47*(568-y),y+.48*r*sin(a),463-.42*r*cos(a),1,a,f)
    }
    if (j) stitch(32,true)
  }
  for (let piece=0;piece<2;piece++) {
    const n = 36
    for (let j=0;j<=46;j++) {
      const t = j/46
      for (let i=0;i<=n;i++) {
        const u = i/n, s = u*2-1
        const hem = 13*sin(u*5+piece)+7*cos(13*u)+19*sin(61*u)**16
        const fold = sin(14*u+3*t+.44*sin(t*11))+.41*cos(29*u-5*t)
        const y = 569+t*(125+piece*7)+t**6*hem
        const x = 1221+s*(9+5*sin(3.2*t))+t*(12+25*piece)+3*sin(8*t)+fold
        add(x,y,463-3.6*piece+1.7*fold+1.8*sin(7*t),2+piece,u,t)
      }
      if (j) stitch(n+1,false)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('cloth',new Float32BufferAttribute(coords,3))
  g.setIndex(index)
  return g
}
