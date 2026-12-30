import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'
import { frame,lap } from './line'

const {sin,cos,PI}=Math

export function pines(tile:boolean,near=false) {
  let seed=917013
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const pos:number[]=[],data:number[]=[],index:number[]=[]
  const origins:number[]=[],row:number[]=[],vertical:number[]=[]
  function tree(s:number,x:number,h:number) {
    const {at,height,r,n,f}=frame(s)
    const p=at(x,height(x)-.23), a=rnd()*2*PI
    origins.push(p.x,p.y,p.z,s)
    const w=r.multiplyScalar(cos(a)).addScaledVector(f,sin(a))
    row.push(w.x,w.y,w.z,h)
    vertical.push(n.x,n.y,n.z,.74+.59*rnd())
  }
  if(near) {
    tree(-11.8,-5.36,29)
    tree(-5.6,-4.11,21)
    tree(-5.35,-7.96,22.4)
    tree(-.7,-7.38,17.2)
    tree(6,-3.8,14)
    tree(9,3.55,11.2)
  } else for(let i=0;i<(tile?444:746);i++) {
    const s=2*lap*(i+rnd())/(tile?444:746)-17
    const x=(2.33+rnd()*4.94)*(i%2?1:-1)
    if((s<7 && x>0) || s>2*lap-36) continue
    if(s<2 && x<0) continue
    const far=s>lap-31
    const h=(5.7+10.1*rnd()**1.38)*(s>102 && s<165 ? 1.62 : s>165 && s<237?.55:1)
    tree(s,x,far && s<lap+227 ? h*.46 : h)
  }
  if(!near) for(let j=0;j<52;j++){
    const s=-6+rnd()*22
    tree(s,-5.7-(s<8?8:3.38)*rnd(),8+9*rnd())
  }
  const point=(x:number,y:number,z:number,kind:number,tone:number)=>{
    pos.push(x,y,z)
    data.push(0,0,kind,tone)
    return pos.length/3-1
  }
  const count=near?18:7, rings=near?12:7
  for(let i=0;i<=rings;i++){
    const t=i/rings
    for(let j=0;j<=count;j++) {
      const a=j*2*PI/count
      const rad=(near?.016:.011)*(1-.925*t+.59*Math.exp(-31*t))*(.91+.18*rnd())
      const k=point(rad*cos(a),t,rad*sin(a),2,j/count)
      if(i && j) {
        const u=k-count-1
        index.push(u-1,u,k,k,k-1,u-1)
      }
    }
  }
  const boughs=tile?27:near?91:54
  for(let i=0;i<boughs;i++) {
    const t=.006+(near?.635:.79)*(i+rnd())/boughs
    const a=i*2.39+rnd()*.44, c=cos(a),s=sin(a)
    const w=(.062+.092*rnd())*t**.63
    const slope=.08+.34*rnd()
    // Intersecting fans give the sprays volume even along the trunk.
    for(const sign of [-1,1]) {
      const count=near?4:2
      for(let j=0;j<=count;j++) {
        const q=j/count
        for(const v of [0,1]) {
          const side=(v-.317)*sign*.404
          const y=1-t-w*(q*slope+.124*sin(q*PI)+(v-.317)*.51)
          const k=point(w*(q*c-s*side),y,w*(q*s+c*side),3,v)
          data[4*k]=q
          if(j && v) index.push(k-3,k-2,k,k,k-1,k-3)
        }
      }
    }
  }
  const g=new InstancedBufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('details',new Float32BufferAttribute(data,4))
  g.setAttribute('origin',new InstancedBufferAttribute(new Float32Array(origins),4))
  g.setAttribute('east',new InstancedBufferAttribute(new Float32Array(row),4))
  g.setAttribute('pole',new InstancedBufferAttribute(new Float32Array(vertical),4))
  g.instanceCount=origins.length/4
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
