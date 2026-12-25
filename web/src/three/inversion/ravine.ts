import { BufferGeometry, Float32BufferAttribute } from 'three'
import { smooth } from '../../scenes/flight'
import { lens } from './motion'

const { sin, cos, max, min } = Math

// Rays from the original design eye. Each bank has an independent crest.
// Depth falls rapidly on the near side of the lip under the actors' boots.
const lower = [[-1800,653],[0,651],[135,668],[210,705],[289,730],[315,728],
  [386,752],[430,754],[460,771],[490,775],[531,776],[573,788],[624,792],[652,795],
  [698,799],[722,802],[746,816],[788,813],[870,823],[917,850],[962,857],[1002,899],
  [1110,927],[1242,937],[1540,1123],[2900,1491]]
const upper = [[-1800,671],[0,644],[144,648],[220,706],[312,695],[388,707],[411,701],
  [471,722],[520,743],[544,749],[582,757],[615,756],[654,754],[691,754],[745,759],
  [806,783],[835,796],[871,832],[913,857],[978,861],[1030,883],[1084,903],[1214,947],
  [1441,1140],[2900,1510]]

export function ridge(x: number, bank: number) {
  const profile = bank===1 ? lower : upper
  const i = max(1,profile.findIndex(([p])=>p>=x))
  const [a,b] = profile[i-1], [c,d] = profile[i]
  const rough = 1+4*smooth((Math.abs(x-555)-152)/132)
  return b+(d-b)*(x-a)/(c-a)+rough*(.44*sin(x*.63)+.59*sin(x*.122)+.28*sin(x*.34))
}

function mesh(pos: number[], uv: number[], index: number[]) {
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

export function terrain(bank: number, tile: boolean) {
  const xyz: number[]=[], uv: number[]=[], index: number[]=[]
  const cols = tile ? 130 : bank ? 672 : 305, rows = tile ? 13 : 46
  for(let j=0; j<=rows; j++) {
    for(let i=0; i<=cols; i++) {
      const x = bank ? -670+2840*i/cols : -2130+5900*i/cols
      const fall = 1470*(j/rows)**1.76
      const y = bank ? ridge(x,bank)+fall : -1730+4400*j/rows
      const strata = sin(.024*x+.013*y)*cos(.041*y)+.65*sin(.12*x+.034*y)
      const z = bank ? min(920,fall*1.96)+31*strata*smooth(fall/58)
        : -3650+910*sin(.008*x)+550*cos(x*.023)+440*cos(y*.009)
      const k = xyz.length/3, dir=bank || 1
      const s = dir*(1-z/lens)
      xyz.push((x-816)*s,(470-y)*s,z)
      uv.push(816+(x-816)*dir,470+(y-470)*dir)
      if (i&&j) index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  return mesh(xyz,uv,index)
}

// The old pine at the edge of the lower shelf stands in front of both
// distant forests. Wrap its bark around a taper, then unfold its boughs.
export function trunk() {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[]
  const cols=84
  for(let j=0; j<=57; j++) {
    const y=-540+1262*j/57
    for(let i=0; i<=cols; i++) {
      const x=-19+391*i/cols
      const r=68+27*smooth((y-530)/190)
      const d=(x-88+.025*y)/r
      const z=341+99*Math.sqrt(max(0,1-d*d))-63*smooth((y-470)/183)
      const k=xyz.length/3, s=1-z/lens
      xyz.push((x-816)*s,(470-y)*s,z)
      uv.push(x,y)
      if (i&&j) index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  return mesh(xyz,uv,index)
}

export function pines(tile: boolean) {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[]
  let seed=221635
  const rnd = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for (const bank of [1,-1]) {
    for (const [cx,top,z,size] of bank===1 ? [
      [-46,241,-1520,1.44],[181,443,-1708,.82],[334,505,-1155,.88],
      [452,588,-2038,.71],[514,630,-2330,.64],[597,665,-1948,.54],[732,642,-1387,.59],
      [858,681,-2080,.7],[1052,769,-1945,.78],[1261,716,-1147,.87],[1388,682,-980,.91],
      [1497,584,-431,1.54],[1567,654,-925,1.13],[1697,518,-712,1.75],[1800,610,-1779,1.81],
    ] : [
      [-145,335,-731,1.55],[101,432,-935,1.07],[229,401,-748,1.21],[288,536,-1464,.67],
      [367,544,-1120,.83],[495,614,-1793,.61],[558,648,-2272,.61],[623,616,-1723,.69],
      [745,641,-1321,.68],[894,652,-1800,.63],[1047,762,-1023,.87],[1200,682,-1571,.85],
      [1291,648,-811,.88],[1416,616,-738,.88],[1563,654,-1044,.98],[1718,507,-689,1.28],
    ]) {
      const scale=1-z/lens
      const base=(cx-816)*bank*scale
      function vertex(x:number,y:number,d:number,f:number) {
        xyz.push(base+x*scale*size,(470-top-y*size)*scale*bank,z+d*scale*size)
        uv.push(f,bank*size)
      }
      function blade(x:number,y:number,d:number,X:number,Y:number,D:number,w:number,f:number) {
        const a=xyz.length/3, angle=Math.atan2(Y-y,X-x)
        const dx=w*sin(angle),dy=w*cos(angle)
        vertex(x+dx,y-dy,d,f)
        vertex(x-dx,y+dy,d,f)
        vertex(X,Y,D,f)
        index.push(a,a+1,a+2)
      }
      blade(2,960,0,0,0,0,17,0)
      const count=tile ? 52 : 128
      for(let i=0;i<count;i++){
        const t=(i+1)/count, h=8+474*t
        const a=2.398*i+rnd()*.53, r=(11+132*t**.73)*(.4+.6*rnd())
        const x=r*cos(a), d=r*sin(a), y=h+r*(rnd()*.44-.087)
        blade(0,h,0,x,y,d,r*.022,.37)
        const twigs=tile ? 4 : 14
        for(let j=0;j<twigs;j++){
          const f=(j+.35)/twigs, p=f*x, q=h+f*(y-h)
          const n=r*(.31-.19*f)*(.35+.61*rnd()), drop=n*(rnd()*.95-.23)
          const dir=a+(j%2 ? 1 : -1)*.77
          const dx=n*cos(dir), dz=n*sin(dir)
          blade(p,q,d*f,p+dx,q+drop,d*f+dz,1.14+.077*n,.67)
          if (!tile) for (let side=-1;side<=1;side+=2) {
            blade(p+dx*.41,q+drop*.41,d*f+dz*.41,
              p+dx*.91+side*n*.26,q+drop*.69+n*(rnd()-.32),d*f+dz,1.35+.04*n,.93)
          }
        }
      }
    }
  }
  return mesh(xyz,uv,index)
}
