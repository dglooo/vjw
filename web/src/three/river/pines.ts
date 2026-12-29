import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { stems } from './course'

const { sin, cos, exp, max, PI } = Math
type Point = InstanceType<typeof Vector3>
const point = (x:number,y:number,z:number) => new Vector3(x,y,z)

export function pines(tile:boolean) {
  let seed = 1007
  const rnd = () => (seed = (seed*16807)%2147483647)/2147483647
  const range = (a:number,b:number) => a+(b-a)*rnd()
  const positions:number[] = [], kind:number[] = [], index:number[] = [], grain:number[] = []
  function add(x:number,y:number,z:number,surface:number,bark=x+.61*z) {
    positions.push(x,y,z)
    kind.push(surface)
    grain.push(bark)
  }
  function join(n:number, loop=true) {
    const k=kind.length-n
    for(let i=0;i<(loop?n:n-1);i++) {
      const a=k+i, b=k+(i+1)%n
      index.push(a-n,a,b,b,b-n,a-n)
    }
  }
  function blade(a:Point,b:Point,w:number) {
    const k=kind.length, h=w/max(.001,Math.hypot(a.x-b.x,a.y-b.y))
    const x=h*(b.y-a.y),y=h*(a.x-b.x)
    add(a.x+x,a.y+y,a.z,2)
    add(a.x-x,a.y-y,a.z,2)
    add(b.x,b.y,b.z,2)
    index.push(k,k+1,k+2)
  }
  function bough(base:Point, span:number, angle:number, near:boolean) {
    const dir=point(cos(angle),range(-.24,.22),sin(angle)).multiplyScalar(span)
    const reach = (t:number) => {
      const p=base.clone().addScaledVector(dir,t)
      p.y-=span*.129*sin(PI*t)
      return p
    }
    blade(base,reach(.43),span*.016)
    blade(reach(.3),reach(.81),span*.011)
    blade(reach(.68),reach(1),span*.006)
    const forks=near?21:9
    for(let i=0;i<forks;i++) {
      const k=range(.13,1), a=reach(k)
      const w=span*(.442-.19*k)
      const b=a.clone().addScaledVector(dir,range(.073,.17))
      b.y+=range(-1.17,.57)*w
      b.z+=range(-1,1)*w
      b.x+=range(-.31,.31)*w
      blade(a,b,w*.027)
      for(let j=0;j<(tile?2:near?25:6);j++) {
        const c=a.clone().lerp(b,rnd())
        const e=c.clone().addScaledVector(dir,range(-.004,.026))
        e.x+=w*range(-.14,.14)
        e.y+=w*range(-.32,.153)
        e.z+=w*range(-.11,.14)
        blade(c,e,w*(near?range(.011,.037):range(.021,.068)))
      }
    }
  }

  const floor = (x:number,d:number) => -.63-.023*d+.047*x+.127*sin(x*.91+d*.47)
    +.079*cos(4.27*x+1.6*d)-.134*max(0,d-11)
  function pine(x:number,d:number,r:number,y:number,lean:number,near:boolean) {
    const h=floor(x,d), sides=tile?8:near?43:8, n=tile?7:near?52:9
    const phase=range(0,6.28)
    function axis(a:number) {
      return x+lean*(h+a-y)+r*.098*sin(a*1.24+phase)
    }
    for(let i=0;i<=n;i++) {
      const t=i/n, a=t*t*(d*1.52+2.7)-.48*r
      const rad=r*(1.096-.34*t*t+.86*exp(-max(0,a)/r*1.95))
      for(let j=0;j<=sides;j++) {
        const u=2*PI*j/sides-PI*.5
        const width=rad*(1+.045*cos(9*u+t*2.3)+.047*sin(4*u-t)+.023*cos(17*u+3*a))
        add(axis(a)+width*cos(u),h+a,-d+width*sin(u),0,u*r)
      }
      if(i) join(sides+1,false)
    }
    if(near) for(let j=0;j<11;j++) {
      const angle=j*2*PI/11+range(-.091,.091)
      for(let i=0;i<=8;i++) {
        const f=i/8,k=r*(.52+3.65*f)
        const u=angle+range(-.091,.091), w=(1.02-f)*r
        const a=axis(0)+k*cos(u),b=d-k*sin(u)
        for(let l=0;l<7;l++) {
          const v=PI*l/6, dx=.54*w*cos(v)
          add(a+dx*sin(u),floor(a,b)+w*(.54*sin(v)+1.76*exp(-9*f)-.15),-b-dx*cos(u),0)
        }
        if(i) join(7,false)
      }
    }
    for(let j=0;j<(near?13:6);j++) {
      const a=near?d*range(d>16?1.06:d<6?.943:.87,1.19)-h:d*range(.19,1.11)
      const size=near?d*range(.157,.31):range(1.43,4.28)
      bough(point(axis(a),h+a,-d),size,2.4*j+phase,near)
    }
  }
  for(const {centre:p,radius} of stems) pine(p.x,-p.z,radius,p.y,p.x<0?.113:0,true)
  pine(11.27,10.43,.267,2.96,-.099,true)
  pine(3.87,15.1,.337,4.79,-.037,false)
  bough(point(3.98,3.08,-15.1),3.44,.42,true)
  bough(point(3.93,3.47,-15.1),3.38,3.57,true)
  pine(16.9,19.4,.217,6.41,-.049,false)
  for(let i=0;i<(tile?84:166);i++) {
    const d=range(14.8,58),x=range(-1.16,1.16)*d
    // Keep the opening behind the elbow, looking up the full reach.
    if(x>.35*d && d<33) continue
    pine(x,d,range(.153,.47),0,range(-.071,.065),false)
  }

  const cols=tile?64:277,rows=tile?37:116
  for(let i=0;i<=rows;i++) {
    const d=1.15*19**(i/rows)
    for(let j=0;j<cols;j++) {
      const x=2.46*d*(j/(cols-1)-.5)
      add(x,floor(x,d)+range(-.049,.043),-d,1)
    }
    if(i) join(cols,false)
  }
  for(let i=0;i<(tile?64:760);i++) {
    const d=range(3,13), x=range(-.92,.92)*d
    const p=point(x,floor(x,d)-.063,-d)
    const span=range(.12,.39)
    for(let j=0;j<7;j++) {
      blade(p,p.clone().add(point(range(-1,1),range(.12,1),range(-.6,.6)).multiplyScalar(span)),span*.036)
    }
  }
  // Short brush against the blue, and clods of earth between the nearest roots.
  for(let i=0;i<(tile?18:93);i++) {
    const d=range(5,12), x=range(-.94,.94)*d
    const p=point(x,floor(x,d)-.055,-d)
    for(let j=0;j<4;j++) {
      const tip=p.clone().add(point(range(-.31,.31),range(.17,.49),range(-.21,.21)))
      blade(p,tip,.013)
      for(let k=0;k<14;k++) {
        const c=p.clone().lerp(tip,range(.5,1.09))
        blade(c,c.clone().add(point(range(-.11,.11),range(-.017,.076),range(-.12,.12))),range(.007,.016))
      }
    }
  }
  for(let i=0;i<(tile?18:178);i++) {
    const d=range(4,11), x=range(-.97,.97)*d, y=floor(x,d)-.034
    const r=range(.09,.52), h=range(.12,.57)*r
    for(let j=0;j<4;j++) {
      const w=r*(1.09-.35*j)
      for(let k=0;k<8;k++) {
        const a=k*PI/4, b=w*range(.8,1.13)
        add(x+b*cos(a),y+h*(j*.39+range(-.22,.21)),-d+b*sin(a),1)
      }
      if(j) join(8)
    }
  }
  const back=kind.length
  for(const x of [-146,146]) for(const y of [-71,139]) add(x,y,-75,3)
  index.push(back,back+1,back+2,back+2,back+1,back+3)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('kind',new Float32BufferAttribute(kind,1))
  g.setAttribute('grain',new Float32BufferAttribute(grain,1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
