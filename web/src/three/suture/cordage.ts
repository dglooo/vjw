import { BufferGeometry, Float32BufferAttribute } from 'three'
import { fixing } from './forest'

// Six plies travel in opposite groups of three over a continuous inner core.
// The halves share a winding phase across the centre, but can tear independently.
export function cordage(tile:boolean) {
  const anchor:number[]=[], reach:number[]=[], other:number[]=[], strand:number[]=[], index:number[]=[]
  function span(side:number, level:number, row:number, farLevel:number) {
    const root=fixing(side,level), far=fixing(-side,farLevel)
    const hitch=row>=6
    const loose=hitch ? 0 : tile ? 3 : row<2 ? 33 : 6
    const left=fixing(side,farLevel).y, right=fixing(-side,level).y
    for(let j=-6;j<=loose;j++) {
      const hair=j>0
      const steps=tile ? 23 : hitch ? 69 : hair ? 76 : j===0 ? 42 : 86
      const n=hair ? 2 : tile ? 6 : j===0 ? 11 : 9
      for(let k=0;k<=steps;k++) {
        for(let a=0;a<n;a++) {
          anchor.push(root.x,root.y,root.z)
          reach.push(far.x,far.y,row)
          other.push(left,right)
          strand.push(k/steps,hair ? 2*a-1 : a/(n-1),j)
          if(k && a) {
            const q=anchor.length/3-1
            index.push(q-n-1,q-n,q-1,q-1,q-n,q)
          }
        }
      }
    }
  }
  for(const side of [-1,1]) {
    for(let row=0;row<6;row++) {
      span(side,row,row,row+1)
      span(side,row+1,row,row)
    }
    for(let level=0;level<=6;level++) span(side,level,6,level)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(anchor,3))
  g.setAttribute('reach',new Float32BufferAttribute(reach,3))
  g.setAttribute('other',new Float32BufferAttribute(other,2))
  g.setAttribute('strand',new Float32BufferAttribute(strand,3))
  g.setIndex(index)
  return g
}
