import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { incline } from './wave'

export const lens = 1495
const { min, max, sin, cos, PI } = Math
const scale = 941/lens
const xy = (u:number, d:number) => (u-.5)*1672*d/lens
const places = [
  [1275,424],[748,265],[526,182],[359,122],[226,90],
]
export const line = places.map(([u,ppm]) => {
  const d = lens/ppm, x = (u-836)/ppm
  return { x, y: ground(x,d), d, yaw: -Math.atan2(x,d) }
})
function ground(x: number, d: number) {
  const ridge = max(0,x+.59*d-3.68)
  const trail = incline*x-.14*d-.441
  return trail + .118*ridge - .0039*max(0,d-11)**2
}

type Point = InstanceType<typeof Vector3>
const point = (x=0,y=0,z=0) => new Vector3(x,y,z)

// Roots, curved pines, needles, shore and ferns share one draw. Branches
// store their axial attachment so each subtree follows the local tangent.
export function hill(tile: boolean) {
  const position: number[] = [], info: number[] = [], index: number[] = []
  let seed = 21421
  const rnd = () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const rand = (a:number,b:number) => a+(b-a)*rnd()
  let height=0, tree=0, attach=0
  const origin=point()
  function add(x:number,y:number,z:number,kind:number,weight=0) {
    position.push(x+origin.x,y+origin.y,z+origin.z)
    info.push(attach, height, tree, kind+weight*.1)
  }
  function join(n:number,loop=true) {
    const p=position.length/3-n
    for(let j=0; j<(loop?n:n-1); j++) {
      const a=p+j, b=p+(j+1)%n
      index.push(a-n,a,b,b,b-n,a-n)
    }
  }
  const columns=tile?53:222, rows=tile?36:142
  for(let i=0; i<=rows; i++) {
    const d=1.5*15**(i/rows)
    for(let j=0;j<columns;j++) {
      const x=xy(j/(columns-1)*1.65-.325,d)
      const rubble=rand(-.009,.008)+.006*sin(22*x+3*d)*sin(41*d)
      let shadow=1
      for (const o of line) {
        shadow=min(shadow,.19+6.1*(d-o.d)**2+.88*(x-o.x)**2)
      }
      add(x,ground(x,d)+rubble,-d,1,shadow)
    }
    if(i) join(columns,false)
  }
  const dir=point(), lateral=point(), up=point()
  function taper(path:Point[], size:number[], sides:number) {
    up.set(0,1,0)
    for(let i=0;i<path.length;i++) {
      const o=path[i]
      dir.subVectors(path[i+1] ?? o,path[i-1] ?? o).normalize()
      if(Math.abs(dir.dot(up))>.98) up.set(0,0,1)
      lateral.crossVectors(dir,up).normalize()
      up.crossVectors(lateral,dir)
      for(let j=0;j<sides;j++) {
        const a=j*2*PI/sides, r=size[i]
        const p=o.clone().addScaledVector(lateral,r*cos(a)).addScaledVector(up,r*sin(a))
        add(p.x,p.y,p.z,0)
      }
      if(i) join(sides)
    }
  }
  function blade(base:Point, end:Point, w:number, shade:number) {
    const k=position.length/3
    const dy=end.y-base.y, dx=end.x-base.x
    const s=w/Math.max(.0001,Math.hypot(dx,dy))
    add(base.x-dy*s,base.y+dx*s,base.z,2,shade)
    add(end.x,end.y,end.z,2,shade)
    add(base.x+dy*s,base.y-dx*s,base.z,2,shade)
    index.push(k,k+1,k+2)
  }
  function branch(root:Point, v:Point, r:number, dense:boolean) {
    const span=v.length()
    const elbow=root.clone().addScaledVector(v,.37)
    const wrist=root.clone().addScaledVector(v,.73)
    const tip=root.clone().add(v)
    elbow.y-=rand(.05,.17)*span
    wrist.y+=rand(-.132,.053)*span
    wrist.z+=rand(-.11,.14)*span
    taper([root,elbow,wrist,tip],[r,r*.75,r*.36,.001],dense?5:3)
    const forks=dense?8:4
    for (let i=0;i<forks;i++) {
      const t=i/forks
      const a=t<.5?elbow.clone().lerp(wrist,t*2):wrist.clone().lerp(tip,t*2-1)
      const b=a.clone().addScaledVector(v,rand(.11,.28))
      b.y+=rand(-.111,.182)*span
      b.z+=rand(-.178,.173)*span
      blade(a,b,r*.165,.08)
      const buds=tile?2:dense?21:7
      const length=(dense?.057:.048)*span
      for(let j=0;j<buds;j++) {
        const c=a.clone().lerp(b,rnd())
        const e=c.clone().addScaledVector(v,rand(.002,.024))
        e.y+=rand(-.7,1)*length
        e.z+=rand(-.73,.87)*length
        e.x+=rand(-.21,.33)*length
        blade(c,e,rand(.031,.082)*length,rnd())
      }
    }
  }

  // Fine vertical strata behind the arches. A few naked whorls show through the mist.
  for(let i=0; i<(tile?36:89); i++) {
    const d=rand(18.8,43), x=xy(rand(-.23,1.3),d)
    const y=ground(x,d), r=rand(.071,.358), drift=rand(-.18,.12)
    origin.set(x,y,-d)
    const path:Point[]=[], sizes:number[]=[]
    for(let j=0;j<=10;j++) {
      const h=j*.11*d
      path.push(point(h*drift+r*.23*sin(i+j*.852),h,0))
      sizes.push((1.02-.048*j)*r)
      if(j<2 || j>6 || rnd()<.37) continue
      const v=point(rand(-.162,.16)*d,rand(-.061,.053)*d,rand(-.095,.097)*d)
      branch(path[j],v,.18*r,false)
    }
    taper(path,sizes,tile?4:7)
  }
  const roots:number[]=[]
  const pines=[
    [.968,7.53,.884,.084],[.551,10.1,.693,.052],[.488,11.6,.592,.038],
    [.373,12.4,.479,.038],[.317,13.6,.412,.031],[.259,15.5,.365,.028],
    [.203,17.3,.298,.023],[.159,19.6,.259,.02],
  ]
  for(const [i,[u,d,h,w]] of pines.entries()) {
    const x=xy(u,d), y=ground(x,d), r=w*d*scale
    origin.set(x,y,-d)
    roots.push(x,y)
    tree=i
    height=h*d*scale
    const n=tile?25:i<3?71:45, sides=tile?8:i<3?34:17
    const phase=rand(0,5)
    for(let j=0; j<=n; j++) {
      const t=j/n
      attach=(-.036+2.124*t)*height
      const width=r*(1-.64*t+.92*Math.exp(-42*t))*min(1,4.3*(1-t)+.016)
      const drift=r*(.052*sin(phase+t*14)+.116*cos(12*t))
      for(let k=0; k<sides; k++) {
        const a=k*2*PI/sides
        const radius=width*(1+.041*sin(13*a+t*7)+.03*sin(6*a)+rand(-.018,.018))
        add(drift+radius*cos(a),attach,radius*sin(a)+drift*.34,0)
      }
      if(j) join(sides)
    }
    attach=0
    for(let k=0;k<9;k++) {
      const a=k*2*PI/9
      const foot=[.4,1.16,2.2,4.1].map((q,l)=>{
        const dx=q*r*cos(a), dz=q*r*sin(a)
        const bed=ground(x+dx,d-dz)-y
        return point(dx,bed+[.92,.43,.14,-.12][l]*r,dz)
      })
      taper(foot,[.53*r,.37*r,.18*r,.012],6)
    }
    for(let k=0; k<(tile?12:37); k++) {
      const t=rand(1.043,2.031), a=k*2.39996
      attach=t*height
      const span=rand(.187,.539)*height*(1.36-.31*t)
      const v=point(span*cos(a),span*rand(.16,.85),span*sin(a)*.57)
      branch(point(0,attach,0),v,r*rand(.052,.199),i<3)
    }
  }

  // Low ferns and loose needles, foreshortened right against the lens.
  height=tree=attach=0
  origin.set(0,0,0)
  for(let i=0;i<(tile?19:65);i++) {
    const d=i<5?rand(2.68,3.69):rand(2.21,6.1), u=i<5?i*.028:rand(-.13,1.13)
    const x=xy(u,d), y=ground(x,d)-.013
    const long=i<5?rand(.44,.57):rand(.073,.226)*(u<.162||u>.936?1:.29)
    for(let j=0;j<5;j++) {
      const a=rand(0,2*PI), length=long*rand(.51,1.4)
      const steps=tile?7:17
      let prev=point(x,y,-d)
      for(let k=1;k<=steps;k++) {
        const t=k/steps, h=length*t
        const p=point(x+h*cos(a),y+h*(1.59-1.02*t),-d+h*sin(a))
        blade(prev,p,length*.01,.14)
        for(const s of [-1,1]) {
          const f=.19*length*(1-t*t)
          const end=p.clone().add(point(f*(.19*cos(a)+s*sin(a)),f*(.38-t),-f*s*cos(a)))
          blade(prev,end,f*.136,rnd())
        }
        prev=p
      }
    }
  }
  for(let k=0;k<(tile?340:5400);k++) {
    const d=rand(2.02,10.1), x=xy(rand(-.13,1.13),d), y=ground(x,d)-.007
    const root=point(x,y,-d)
    const tip=point(x+rand(-.093,.072),y+rand(.008,.048),-d+rand(-.065,.072))
    blade(root,tip,rand(.0013,.0058),rnd())
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('growth',new Float32BufferAttribute(info,4))
  g.setIndex(index)
  g.computeVertexNormals()
  return { g, roots:new Float32Array(roots) }
}
