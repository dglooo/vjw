import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { edge, frame, lap } from './line'

const {sin,cos,PI,abs}=Math
export function land(tile:boolean) {
  let seed=7405
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const pos:number[]=[],data:number[]=[],index:number[]=[]
  function point(v:InstanceType<typeof Vector3>,x:number,s:number,kind:number,tone:number) {
    pos.push(v.x,v.y,v.z)
    data.push(x,s,kind,tone)
    return pos.length/3-1
  }
  function bridge(k:number,n:number) {
    index.push(k-n-1,k-n,k,k,k-1,k-n-1)
  }
  const N=tile?360:1060, W=tile?18:44
  for(let i=0;i<=2*N;i++) {
    if(i===2*N) seed=7405
    const s=lap*i/N, {at,height}=frame(s)
    for(let j=-3;j<=W+3;j++) {
      const q=Math.max(-j,j-W,0)/3
      const u=Math.max(-1,Math.min(1,2*j/W-1))
      const width=edge(u<0?s+lap:s)
      const x=(7.45+(width-7.45)*u*u-q*(1-q)*rnd()*.95)*u
      const h=(height(x)+(.15*rnd()-.07)*Math.min(1,abs(x)))*(1-q)
      const k=point(at(x,h),x,s,0,q)
      if(i && j>-3) bridge(k,W+7)
    }
  }

  // Fine roots run over the lip before hanging below the seam.
  const bundles=tile?64:236
  for(let i=0;i<bundles;i++) {
    const s=rnd()*192
    const {at}=frame(s)
    const length=(1.9+rnd()**2*8.3)*(s<88?1:.54)
    for(let branch=0;branch<3;branch++) {
      const r=(.044+.087*rnd())/(1+.81*branch), phase=6*rnd()
      const reach=length*(1-.24*branch)
      for(let k=0;k<=12;k++){
        const u=k/12,w=r*(1.01-u)
        const x=edge(s)-.43+1.46*(1-Math.exp(-12*u))+.17*sin(11*u+phase)+.144*rnd()
        const y=1.86-reach*u
        const z=.13*cos(14*u+phase)+.24*rnd()+branch*.12
        const p=at(x,y,z)
        for(let j=0;j<5;j++) {
          const a=PI*j*.5
          const v=p.clone().add(new Vector3(cos(a)*w,sin(a)*w*.37,sin(a)*w))
          const h=point(v,u,s,8,rnd())
          if(j && k) bridge(h,5)
        }
      }
    }
  }

  // One traveller on the first bank. Cross sections of coat, hood, sleeves and boots.
  const bank=frame(0)
  function garment(section:number[][],side=0) {
    for(const [i,[y,w,d,x=0]] of section.entries()) {
      for(let j=0;j<=24;j++) {
        const a=2*PI*j/24, wave=1+.055*sin(11*a+y)
        const k=point(bank.at(.29+x*side+w*cos(a)*wave,1.035+y,d*sin(a)*wave),a,0,4,y)
        if(i && j) bridge(k,25)
      }
    }
  }
  garment([[.34,.35,.23],[.59,.29,.18],[1,.19,.14],[1.37,.22,.15],[1.48,.205,.102],[1.54,.08,.09]])
  garment([[1.46,.116,.115],[1.54,.137,.111],[1.68,.111,.12],[1.76,.084,.09],[1.788,0,0]])
  for(const sign of [-1,1]){
    garment([[0,.069,.15,.11],[.12,.057,.08,.11],[.54,.078,.075,.098]],sign)
    garment([[.82,.025,.026,.245],[.9,.058,.064,.244],[1.19,.068,.069,.219],[1.44,.079,.072,.193],[1.47,0,0,.17]],sign)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('details',new Float32BufferAttribute(data,4))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
