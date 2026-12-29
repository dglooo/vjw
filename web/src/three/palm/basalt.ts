import { BufferGeometry, Float32BufferAttribute } from 'three'
import { rest } from '../bison/gait'

// Inner and outer tangent points in the design eye, axial depth and half girth.
// The axes turn from the radial edge into the wrist, then down out of view.
type Ring = [number, number, number, number, number, number]
const wrist: Ring[] = [
  [511,404,516,466,13,23],[561,371,562,542,11,84],[620,354,623,579,13,108],
  [683,325,686,610,10,147],[757,312,756,634,2,181],[825,291,822,666,-18,220],
  [906,283,907,706,-33,227],[976,280,974,764,-11,254],[1043,274,1039,841,24,261],
  [1117,270,1099,914,39,269],[1192,250,1155,1000,74,272],[1286,256,1227,1116,98,284],
  [1354,314,1359,1270,122,299],[1413,448,1519,1381,159,275],[1527,514,1832,1455,204,253],
  [1658,588,2160,1571,291,238],[2230,815,2510,1659,362,162],
]

// From little finger to thumb. Rings 4 and 7 pass through the two hinges.
const digits: Ring[][] = [
  [
    [258,262,260,260,94,1],[250,272,275,253,94,16],[250,285,296,251,99,30],
    [258,298,311,257,104,36],[284,322,333,272,106,42],[303,337,354,279,111,45],
    [325,377,385,300,117,49],[351,410,413,343,117,53],[392,444,444,372,115,52],
    [425,467,493,392,112,58],[468,493,530,393,102,60],[526,525,586,410,88,65],
    [602,572,673,441,69,66],[657,565,712,481,41,35],
  ],[
    [352,182,354,180,-45,1],[342,194,371,175,-42,17],[343,212,397,178,-39,31],
    [359,237,414,186,-36,41],[380,260,448,207,-31,47],[398,295,469,232,-28,49],
    [419,318,493,266,-21,51],[450,351,519,282,-18,56],[502,395,553,307,-10,57],
    [565,440,631,328,-3,63],[673,466,728,343,6,74],[713,432,780,373,10,31],
  ],[
    [462,126,464,125,-212,1],[454,139,480,119,-206,18],[453,154,504,121,-202,33],
    [465,179,523,130,-199,46],[491,200,553,159,-190,49],[507,239,579,177,-182,52],
    [528,272,600,211,-171,54],[554,300,625,244,-165,53],[598,342,665,266,-145,59],
    [677,389,752,290,-118,71],[769,412,831,315,-85,54],
  ],[
    [647,93,649,92,-362,1],[638,105,663,86,-355,18],[635,121,686,87,-349,32],
    [642,144,702,95,-340,43],[659,166,733,124,-332,52],[668,203,758,150,-314,56],
    [687,236,781,195,-280,59],[721,273,811,220,-258,62],[782,310,871,255,-231,70],
    [874,361,980,276,-171,76],[965,391,1042,307,-131,49],
  ],[
    [1120,24,1122,23,24,1],[1108,40,1138,16,28,20],[1102,62,1163,23,35,37],
    [1105,96,1186,40,44,53],[1116,141,1213,73,51,62],[1140,174,1250,87,59,72],
    [1180,217,1292,114,65,81],[1182,241,1327,173,73,86],[1162,283,1358,217,86,99],
    [1130,327,1387,255,102,118],[1119,373,1409,330,102,132],
    [1150,477,1425,432,108,142],[1255,544,1417,538,112,89],
  ],
]
function hinge(n: number) {
  return digits.map(rings => {
    const [a,b,x,y,z] = rings[n]
    return rest((x+a)/2,(y+b)/2,z)
  })
}
export const endJoint = hinge(4), knuckle = hinge(7)

export function basalt(tile: boolean) {
  const xyz:number[]=[], uv:number[]=[], skin:number[]=[], faces:number[]=[]
  let seed=46522
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  function fringe(x:number,y:number,z:number,part:number,station:number,len:number,ice:boolean) {
    const count=ice?2:5, root=rest(x,y,z)
    const width=(ice ? .87 : .67)+1.5*random()**3
    const drift=(random()-.63)*len*.19
    const shade=(ice ? 1.05 : .27)*(.4+.6*random())
    for(let j=0;j<=count;j++) {
      const t=j/count
      const bend=drift*t+(ice ? .7 : 4.)*(random()-.5)
      const u=xyz.length/3
      for(const side of [-1,1]) {
        xyz.push(root.x+side*width*(1-t)+bend,root.y-len*t,root.z+t*5)
        uv.push(-1,shade*(side<0?1:.18)*(1.-.55*t))
        skin.push(part,Math.max(0,Math.min(1,7.8-station)),Math.max(0,Math.min(1,4.7-station)))
      }
      if(j) faces.push(u-2,u-1,u,u,u-1,u+1)
    }
  }
  function loft(rings:Ring[], part:number) {
    const count=tile ? 18 : part ? 48 : 96
    let previous=-1
    for(let i=1;i<rings.length;i++) {
      const lo=rings[i-1], hi=rings[i]
      const steps=Math.ceil(Math.max(Math.hypot(lo[0]-hi[0],lo[1]-hi[1]),Math.hypot(lo[2]-hi[2],lo[3]-hi[3]))/(tile?15:5))
      for(let j=i===1?0:1;j<=steps;j++) {
        const t=j/steps, station=i-1+t
        const [a,b,c,d,z,r]=lo.map((s,k)=>s+(hi[k]-s)*t)
        if(part<5 && (part===0 || station>1)) {
          const x=part?a:c, y=part?b:d
          if(x<1180 && random()<.67) for(let n=0;n<2;n++) {
            const ice=part>0&&random()>.26
            const len=12+(part?26:57)*random()**3
            fringe(x+random()*5,y-7,z+random()*18,part,station,len,ice)
          }
        }
        const base=xyz.length/3
        for(let k=0;k<count;k++) {
          const angle=2*Math.PI*k/count
          const q=.5-.5*Math.cos(angle)
          const x=a+(c-a)*q,y=b+(d-b)*q
          // Sheared basalt columns fracture across the face, with chips along the lip.
          const cell=(x-.39*y)*.048
          const flute=1-(Math.abs(cell-Math.round(cell))*2)**6
          const relief=flute*8+4*Math.sin(.058*x+.014*y)+3*Math.cos(.061*y)+3*(random()-.5)
          const depth=z+(r+relief*Math.min(1,r/33))*Math.sin(angle)
          const p=rest(x,y,depth), chip=.7+Math.min(r/44,1.6)
          xyz.push(p.x+(random()-.5)*chip,p.y+(random()-.5)*chip,p.z)
          uv.push(x,y)
          skin.push(part,Math.max(0,Math.min(1,7.8-station)),Math.max(0,Math.min(1,4.7-station)))
          const u=base+k,v=base+(k+1)%count
          if(previous>=0) faces.push(previous+k,u,v,v,previous+(k+1)%count,previous+k)
        }
        previous=base
      }
    }
  }
  loft(wrist,0)
  digits.forEach((rings,k)=>loft(rings,k+1))
  for(const [x,y,z] of [[490,406,160],[529,408,164],[685,449,156],[748,442,179],
    [785,431,181],[887,467,201],[1031,476,282],[1189,459,348]]) {
    for(let j=0;j<11;j++) {
      const u=16*(random()-.5)
      fringe(x+u,y+7*random(),z+3*random(),0,0,9+74*random()**2,true)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('skin',new Float32BufferAttribute(skin,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}
