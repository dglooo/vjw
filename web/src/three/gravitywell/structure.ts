import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three'

// Dimensions in metres. Positive depth runs away from the viewer.
export function structure() {
  const box = new BoxGeometry().toNonIndexed()
  const p = box.getAttribute('position'), n = box.getAttribute('normal')
  const points: number[] = [], axes: number[] = [], detail: number[] = []
  function block(x:number, y:number, d:number, w:number, h:number, l:number, type=0) {
    for (let i=0; i<p.count; i++) {
      points.push(x+p.getX(i)*w, y+p.getY(i)*h, -d+p.getZ(i)*l)
      axes.push(n.getX(i), n.getY(i), n.getZ(i))
      detail.push(type, (.5-p.getY(i))*h, (.5-p.getZ(i))*l)
    }
  }
  for (const sign of [-1,1]) {
    block(8.5*sign, 0, 30, 1,16,68)
    block(0, 8.5*sign, 30, 16,1,68)
  }

  // Each end of this run is hidden beyond the lens or behind the void.
  // The steps fold out of the right wall under the new gravity.
  for(let j=-1; j<3; j++) {
    for(let i=0; i<50; i++) {
      const x=4.85+.127*Math.min(i,49-i)
      block(x+1.7,.4,j*22+i*.44,3.4,8.3,.44,7)
    }
  }

  // Three flights meet the transverse landings in mutually incompatible frames.
  for (let i=0; i<40; i++) {
    block(-6.96,-7.45+i*.365,4.6+i*.376,2.13,.365,1.37,2)
    block(6.84,-6.8+i*.36,10.41-i*.144,2.36,.36,1.12,3)
  }
  for (let i=0; i<20; i++) {
    block(1.45,-7.35+i*.172,1.95+i*.51,7.72,1.2,.51,5)
  }
  block(0,7.83,14.5,16,.98,8.4)
  block(1.45,-3.31,12.895,7.72,1.2,2)
  block(6.76,-.7,17.5,2.47,8.5,2.1)
  block(-7.48,0,21.3,1.1,16,3.3)
  for (let i=0; i<32; i++) {
    block(-6.1+i*.37,6.43-i*.092,18.06,.37,1.18,2.9,4)
    block(-5.73,-2.79+i*.24,20+i*.29,2.2,1.09,.29,1)
    block(6.83,-5.17+i*.26,19.8-i*.31,2.4,1.12,.31,1)
    block(-6.6+i*.397,-1.87-i*.118,15.19,.397,1.23,2.6,4)
  }

  for (let j=0; j<3; j++) {
    const d=23+9.2*j, sign=j%2===0?1:-1
    for (const k of [-1,1]) {
      block(0,6.82*k,d,16,2.37,1.45)
      block(6.82*k,0,d,2.37,11.3,1.45)
      if (j<2) for(let i=0; i<32; i++) {
        block(6.7*k, sign*(i*.338-5.2), d+i*.29, 2.7,1.32,.29,1)
        block((5.28-i*.34)*k, k*6.79, d+2.15+i*.25, .34,2.45,1.1,4)
      }
    }
  }
  block(0,0,43,16,16,1,6)
  box.dispose()
  const g=new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points,3))
  g.setAttribute('normal', new Float32BufferAttribute(axes,3))
  g.setAttribute('detail', new Float32BufferAttribute(detail,3))
  return g
}
