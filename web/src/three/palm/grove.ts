import { BufferGeometry, Float32BufferAttribute } from 'three'
import { rest } from '../bison/gait'

const { sin, cos, abs } = Math
export function grove(tile:boolean) {
  let seed=40703
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const xyz:number[]=[], details:number[]=[], faces:number[]=[]
  function point(x:number,y:number,z:number,kind:number,tone:number,sway=0) {
    const p=rest(x,y,z)
    xyz.push(p.x,p.y,p.z)
    details.push(kind,tone,sway)
    return xyz.length/3-1
  }
  // A turning whorl of boughs. The snow sits on the upper needles, catching
  // the light from the same side as the finger joints above them.
  function fir(x:number,y:number,z:number,h:number,kind=0,lean=0) {
    const width=h*.011
    const base=point(x-width,y+7,z,kind,.17)
    point(x+width,y+7,z,kind,.025)
    point(x+h*lean,y-h,z,kind,.67,.035*h)
    faces.push(base,base+1,base+2)
    const n=tile?19:kind===3?44:h>115?72:h>80?42:27
    for(let i=0;i<n;i++) {
      const t=(i+.32+rnd()*.55)/n
      const a=i*2.4+rnd()*.57
      const c=cos(a),s=sin(a)
      const r=h*(.096+.128*rnd())*t**.69
      const dx=r*c,dz=r*s,dy=r*(.03+.48*rnd())
      const bend=r*(.23+.27*rnd())
      const light=(.88-.39*c)*(.53+.56*rnd())
      const u=h*(1-t*.91)
      const shift=.034*h*(u/h)**2
      const twig=(q:number,f:number,d:number,tone:number) =>
        point(x+u*lean+dx*q-s*d,y-u+dy*q+f,z+dz*q+c*d,kind,tone,shift)
      const k=twig(0,0,0,.15)
      twig(.12,.028*h,0,.035)
      twig(1,0,0,.46*light)
      faces.push(k,k+1,k+2)
      const m=tile?2:kind===3?3:h>115?9:h>80?4:3
      for(let j=0;j<m;j++) {
        const q=.11+.89*(j+rnd())/m
        const b=bend*(.29+.5*rnd())*(j%2?1:-1)
        const fall=(.02+.31*rnd())*r+.11*q*dy
        const snow=light*(.55+.59*rnd())
        const v=twig(q-.13,-h*.007,0,snow)
        twig(q-.15,.023*h,0,.018)
        twig(q+.13,fall,b,.11*light)
        twig(q+.027,-h*.004,.44*b,snow)
        faces.push(v,v+1,v+2,v,v+2,v+3)
      }
    }
  }
  // The high crown behind the thumb, then the near bank of the falls.
  for(const [x,y,z,h] of [
    [1016,310,38,196],[1081,305,55,171],[960,311,67,149],[1047,326,92,156],
    [1107,332,87,167],[990,346,106,161],[885,329,68,133],[927,325,44,121],
    [723,350,26,120],[656,357,-20,154],[816,415,169,124],[861,421,176,137],
    [754,401,125,117],[1050,373,152,117],
  ]) fir(x,y,z,h)

  for(let i=0;i<104;i++) {
    const x=599+562*rnd(), q=rnd()
    const y=280+Math.max(0,935-x)*.269+65*q+14*rnd()
    const h=38+(.43+.57*rnd())*(x<700?57:x>891?80:76)
    fir(x,y,-1+174*q,h,0,.072*(rnd()-.5))
  }

  // Two forested crests on the far side of the ravine.
  for(const bank of [1,2]) {
    const z=bank===1?-2020:-961
    const level=(x:number)=> (bank===1?514-.39*abs(x-725):687-.21*abs(x-671))
      +26*sin(.005*x+bank)+16*sin(.014*x)+5*sin(.051*x)
    const step=tile?13:5
    for(let x=-650;x<2480;x+=step) {
      const y=level(x)
      const k=point(x,y,z,bank,.07)
      point(x,2000,z,bank,.13)
      if(x>-650) faces.push(k-2,k-1,k,k,k-1,k+1)
    }
    for(let i=0;i<(tile?281:1110);i++) {
      const x=-583+rnd()*2840,h=bank*(7+23*rnd())
      const y=level(x)+h*(.14+1.32*rnd())
      const r=h*(.074+.11*rnd())
      const d=z+25+53*rnd(), shade=.03+.24*rnd()
      const k=point(x,y-h,d,bank,shade)
      point(x-r,y+2,d,bank,shade+.15)
      point(x+r,y+2,d,bank,shade)
      faces.push(k,k+1,k+2)
      for(let j=0;j<4;j++) {
        const q=.2+j*.19
        const b=point(x,y-h+h*(q-.41),d+2,bank,shade)
        point(x-r*(q+.21),y-h+h*q,d+2,bank,shade+.19)
        point(x+r*(q+.21),y-h+h*q,d+2,bank,shade)
        faces.push(b,b+1,b+2)
      }
    }
  }
  for(let i=0;i<15;i++) {
    const x=213+rnd()*581
    fir(x,1071+58*rnd(),642+193*rnd(),136+122*rnd(),3)
  }
  // Below the canopy only a handful of drooping sprays enter the lens.
  function tree(x:number,z:number,r:number) {
    const trunk=(y:number)=>x-.175*y+3.7*cos(.014*y)
    function stem(a:number,b:number,c:number,d:number,w:number,depth:number,sway:number) {
      const k=point(a-w,b+w,depth,4,.07,sway)
      point(a+w,b-w,depth,4,.11,sway)
      point(c,d,depth+3,4,.05,sway)
      faces.push(k,k+1,k+2)
    }
    for(let y=-410;y<1600;y+=20) {
      const k=point(trunk(y)-r,y,z,4,.06)
      point(trunk(y)+r,y,z,4,.07)
      if(y>-410) faces.push(k-2,k-1,k,k,k-1,k+1)
    }
    for(let i=0;i<21;i++) {
      const y=-216+69*i+75*rnd(),x0=trunk(y)
      const span=(i%3?-1:1)*(y<25?214:y<597?42+38*rnd():47+96*rnd())
      const dy=span*(rnd()-.39)
      stem(x0,y,x0+span,y+dy,7,z,1)
      for(let j=0;j<35;j++) {
        const f=(j+rnd())/35,l=13+rnd()*73
        const a=x0+span*f,b=y+dy*f,dx=(rnd()-.44)*l,depth=z+46*sin(f*8+i)
        stem(a,b,a+dx,b+l,3,depth,2)
        for(let u=0;u<(tile?3:11);u++) {
          const q=rnd(),c=a+dx*q,d=b+l*q
          stem(c,d,c+dx*.36+(rnd()-.5)*29,d-3+20*rnd(),1.8,depth,2)
        }
      }
    }
  }
  tree(51,1230,57)
  tree(198,919,24)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('details',new Float32BufferAttribute(details,3))
  g.setIndex(faces)
  return g
}
