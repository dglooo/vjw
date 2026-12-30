import { IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'
import { edge, frame, lap } from './line'

export function scree(tile:boolean) {
  const g=new InstancedBufferGeometry().copy(new IcosahedronGeometry(1))
  let seed=33617
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const base:number[]=[], east:number[]=[], up:number[]=[], form:number[]=[]
  function stone(s:number,x:number,y:number,a:number,b:number,c:number,kind:number) {
    const {at,r,n}=frame(s), p=at(x,y)
    base.push(p.x,p.y,p.z,s)
    east.push(r.x,r.y,r.z,a)
    up.push(n.x,n.y,n.z,b)
    form.push(c,rnd(),kind,rnd())
  }

  // The foliation follows local gravity. Large shelves with small rubble
  // between them make a broken edge even when viewed from below.
  for(let i=0;i<(tile?750:2480);i++) {
    const s=i*2*lap/(tile?750:2480)
    const height=(i%4-1.5)*.84+rnd()*.67-.33
    const w=.43+rnd()
    stone(s,edge(s)-.16+rnd()*.54,height,.48+w*.37,.31+w*.32,.47+w*1.12,5)
    if(rnd()>.39) stone(s,edge(s)+.37,height+.4,.51,.14+rnd()*.26,.91+rnd(),5)
    if(s<93 && rnd()<.12) stone(s,edge(s)+.16,-2-rnd()*4,.17,.14+rnd()*.48,.16+rnd()*.11,7)
  }

  // Mossy shoulders and worn pieces of shale around the wet trail.
  for(let i=0;i<(tile?1400:6900);i++) {
    const s=rnd()*2*lap-18
    const x=(1.05+6.6*rnd()**1.62)*(i%2?-1:1)
    const w=(.13+.78*rnd()**1.72)*Math.min(1,Math.abs(x)*.51)
    const y=frame(s).height(x)
    stone(s,x,y-w*.09,w*(.64+rnd()*.76),w*(.22+rnd()*.52),w*(.92+rnd()*.8),6)
  }
  for(let i=0;i<(tile?200:1240);i++) {
    const s=rnd()*44-18,x=(1.06+rnd()**2*3.9)*(i%2?-1:1)
    const w=.044+rnd()**2*.18
    stone(s,x,frame(s).height(x),w,.62*w,1.64*w,6)
  }
  for(const [key,data] of Object.entries({origin:base,east,pole:up,form})) {
    g.setAttribute(key,new InstancedBufferAttribute(new Float32Array(data),4))
  }
  g.instanceCount=base.length/4
  return g
}
