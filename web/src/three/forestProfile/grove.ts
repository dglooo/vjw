import { BufferGeometry, Float32BufferAttribute } from 'three'
import { smooth } from '../../scenes/flight'
import { eye, horizon, lens } from './track'

const { min, sin, abs } = Math

// Every vertex is surveyed from one point on the rail. A trunk and an
// overhanging branch can share film coordinates but differ by 25 metres.
function survey() {
  const pos: number[] = [], uv: number[] = [], wood: number[] = [], index: number[] = []
  function grid(cols: number, rows: number, point: (u: number,v: number) => number[]) {
    for (let j=0; j<=rows; j++) {
      for (let i=0; i<=cols; i++) {
        const [x,y,d,sway=0,edge=80,key=0,s=x,t=y] = point(i/cols,j/rows)
        const k = pos.length/3
        pos.push((x-836)*d/lens,eye+(horizon-y)*d/lens,-d)
        uv.push(s,t)
        wood.push(sway,edge,key)
        if (i && j) index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
      }
    }
  }
  function finish() {
    const g = new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setAttribute('wood',new Float32BufferAttribute(wood,3))
    g.setIndex(index)
    return g
  }
  return { grid, finish }
}

export function distance(tile: boolean) {
  const { grid, finish } = survey()
  grid(tile ? 68 : 212,24,(u,v) => {
    const x = 3520*u-930, y = 1540*v-660
    // Interpolate reciprocal depth so that no disocclusion splits the
    // right trunk from the bank on the far end of the traverse.
    const edge = smooth((x-.079*y-1035)/503)
    const d = 1/((1-edge)/8370+edge/4060)
    return [x,y,d,.94*(1-v)]
  })
  return finish()
}

export function forest(tile: boolean) {
  const { grid, finish } = survey()
  const rows = tile ? 58 : 178

  // Far timber, then the great leaning trunks.
  grid(tile ? 92 : 218,rows,(u,v) => {
    const y = -480+1340*v, x = -896+u*(1616-.079*y+11*sin(.05*y))
    const d = 4330+215*sin(.024*(x+.091*y))
    return [x,y,d,.45*(1-v),1330*(1-u),.65]
  })
  for (const [top,base,width,z] of [
    [112,6,34,2580],[256,142,89,1550],[322,255,32,2870],[465,355,60,2110],
    [523,458,27,3300],[639,578,49,1710],[696,660,31,2850],[768,727,21,2340],
    [814,771,20,3800],
  ]) {
    grid(tile ? 9 : 24,rows,(u,v) => {
      const y = -380+1310*v, t = y/780, r = 2*u-1
      const foot = smooth((y-563)/260)
      const w = width*(.72+.44*v+1.08*foot)+3*sin(.036*y)
      const x = top+(base-top)*t+w*r
      const d = z+width*(r*r-.8)*z/lens
      return [x,y,d,.23*(1-v),w*(1-abs(r)),.85]
    })
  }

  // The two closest edge trunks extend the stage on scope screens.
  for (const side of [-1,1]) {
    grid(tile ? 9 : 27,rows,(u,v) => {
      const y = -180+1150*v, r = 2*u-1, ground = smooth((y-513)/287)
      const w = 48+15*v+66*ground
      const x = side>0 ? 1773+.063*y+w*r : -5-.106*y+w*r
      const d = (side>0 ? 3170 : 2670)+w*r*r
      const t = y*.9+41
      const s = 245-.137*t-w*r*side
      return [x,y,d,.07*(1-v),w*(1-abs(r)),.73,s,t]
    })
  }

  // The nearer firs reach across the stream. Their sprays interlock at
  // the design eye. Within a spray depth varies from crotch to tip.
  function limb(x0: number, y0: number, x1: number, y1: number,
    root: number, radius: number, depth: number, bow: number) {
    const long = abs(x1-x0)>235
    grid(long ? tile ? 28 : 85 : tile ? 8 : 19,long ? 14 : 5,(u,v) => {
      const r = v*2-1, arc = 4*u*(1-u), s = x0*.127+y1
      const x = x0+(x1-x0)*u
      const w = (root+(radius-root)*u)*(1+.095*sin(x*.078+s)+.045*sin(x*.272))
      const y = y0+(y1-y0)*u+w*r+bow*arc
      const edge = min(w*(1-abs(r)),abs(x-x1),abs(x-x0))
      const d = depth+(1-u)*(.11*depth*sin(s))+w*(r*r-.5)*.26
      return [x,y,d,(.14+u*u)*(long ? 1 : .71),edge,1]
    })
  }
  for (const [x,y,w,d,lean] of [
    [912,61,145,1950,.52],[987,153,91,1680,.48],[1031,234,90,2090,.47],
    [982,320,73,1590,.39],[1048,399,69,1850,.41],[1104,462,77,1440,.5],
    [1057,560,68,1790,.46],[1025,616,61,1290,.45],[1016,707,92,1580,.32],
  ]) {
    limb(377,y-(x-377)*lean,x,y,w+18,w,d,18*sin(d))
  }

  // A separate rear tree becomes the ragged bank silhouette off axis.
  for (let i=0; i<39; i++) {
    const y = i*20-66, base = 814-y*.055
    for (const side of [-1,1]) {
      const span = 55+41*sin(i*1.351+side)+28*sin(i*3.18)
      const dx = span*side*(1-.43*smooth((y-500)/240))
      limb(base-12*side,y,base+dx,y+19+.41*span,16,4,3780+80*sin(i),-8)
    }
  }
  // The fir rising between the two taller crowns, with its own bole.
  grid(12,rows,(u,v) => {
    const y = 45+688*v, w = 7+12*v
    return [917+(2*u-1)*w,y,1970+16*(u-.5)**2,.59*(1-v),w*(1-abs(2*u-1)),1]
  })
  for (let i=0; i<15; i++) {
    const y = 52+i*11, span = i*3.8+13
    limb(905,y,917+span,y+12+.36*span,12,5,1970+7*sin(i),-6)
    limb(928,y,914-span,y+13+.34*span,11,6,1980+4*sin(i),-6)
  }
  return finish()
}


export function roots(tile: boolean) {
  const { grid, finish } = survey()
  const n = tile ? 89 : 246
  grid(n,36,(u,v) => {
    const x = -950+1934*u, a = abs(x)
    // Let the added trunk meet the ground below the opening in the brush.
    const top = 554+.282*a+14*sin(.018*x)+153*smooth(-x/72)
    const y = top+(1290-top)*v
    const d = 1510+2920*smooth((a-435)/547)-161*smooth((y-714)/241)
    return [x,y,d,.12,min(y-top,984-x),smooth((a-768)/148)]
  })
  grid(n,29,(u,v) => {
    const x = 1105+1370*u
    const top = 832-.244*(x-1105)-13*sin(.018*x)
    const y = top+(996-top)*v
    const d = 4400-1350*smooth((x-1340)/465)
    return [x,y,d,.09,min(y-top,x-1105),1.1]
  })
  grid(7,19,(u,v) => {
    const x = 1272+30*u, y = 732+84*v
    return [x,y,4391-8*sin(Math.PI*u),.08*(1-v),80,1.23]
  })
  return finish()
}

export function stream(tile: boolean) {
  const { grid, finish } = survey()
  grid(tile ? 56 : 168,tile ? 43 : 104,(u,v) => {
    const height = 32+482*v
    return [836+4430*(u-.5),horizon+height,eye*lens/height]
  })
  return finish()
}
