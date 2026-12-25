import { BufferGeometry, Float32BufferAttribute, Matrix4 } from 'three'
import { type Pose, rest } from '../bison/gait'

export function bend(p: Pose, wind: number) {
  const { uClock: t, uOpen: open, uWake: wake, uFlow: flow, uPressure: bass } = p
  const age = Math.min(...p.uStrokes)
  const hit = Math.exp(-6*age)*Math.sin(15*age)
  const breath = Math.sin(.96*t+.12*flow)
  const lean = .73*open+.27*wake
  const swing = Math.sin(.69*t+.094*flow)
  const shoulder = .047*lean-.016*swing-.024*hit
  const body = new Matrix4().makeRotationZ(shoulder)
    .setPosition(-62*lean + 13*swing, -127*lean + 12*breath-15*bass-18*hit, 403*lean+22*breath)
  // A bowed head comes forward from behind the treetops and clears them.
  const x = 946-23*lean+26*swing+12*Math.sin(.44*flow)
  const y = 105+213*lean-16*breath+9*bass+11*hit+10*Math.sin(1.3*t)
  const head = new Matrix4().makeRotationZ(.31-.225*lean+.08*swing)
    .multiply(new Matrix4().makeRotationY(-.09+.151*Math.sin(.72*t)+.043*lean))
    .multiply(new Matrix4().makeRotationX(.155-.17*lean+.08*breath+.051*hit))
    .setPosition(rest(x,y,-281+1220*lean+42*bass+34*hit+45*breath))
  const grip = .16+.13*breath+.48*bass+.39*hit+.54*lean
  const gust = wind*(.35+.28*open+.39*bass+1.7*open*(1-wake))
  return { head, body, grip, gust }
}

// Each ring gives the station, two profile limits, depth and half thickness.
// The knuckles reach around the trunk. The fingertips curve back into the bark.
const fingers = [
  [[247,246,255,1103,2],[263,218,255,1199,16],[296,153,236,1258,23],
    [306,145,226,1275,23],[346,136,201,1302,21],[389,130,194,1326,20],
    [399,131,196,1328,20],[431,147,202,1323,19],[451,159,200,1316,16],
    [461,168,195,1309,11],[464,177,190,1305,7],[464.5,181,183,1304,1]],
  [[193,310,317,1108,1],[213,263,330,1222,21],[232,247,322,1240,23],
    [290,212,279,1292,22],[327,199,272,1325,23],[344,199,273,1333,23],
    [385,214,284,1349,23],[418,231,293,1352,23],[455,258,303,1343,21],
    [466,269,300,1331,16],[472,278,293,1326,9],[473,284,286,1325,1]],
  [[183,343,376,1153,3],[196,306,378,1250,18],[252,278,347,1319,25],
    [285,268,333,1344,24],[301,269,332,1356,23],[350,289,340,1359,21],
    [400,307,348,1341,18],[414,316,345,1333,11],[420,325,339,1325,6],
    [421,331,333,1324,1]],
]

const shoulders = [
  [225,612,759,-1534,1],[463,581,796,-1419,253],[665,437,807,-1390,336],
  [729,402,816,-1339,399],[774,367,829,-1309,414],[837,316,846,-1255,440],
  [874,289,858,-1210,451],[920,242,877,-1199,469],
  [985,209,893,-1177,477],[1036,156,881,-1188,457],[1092,95,846,-1237,455],
  [1160,83,807,-1293,484],[1259,57,782,-1321,511],[1319,51,769,-1356,473],
  [1373,59,744,-1398,442],[1438,83,736,-1370,416],[1501,125,707,-1395,375],
  [1574,196,691,-1475,336],[1697,336,655,-1584,284],[1929,591,632,-1707,9],
]

const skull = [
  [-189,-3,3,46,3],[-187,-21,21,47,26],[-180,-39,39,49,47],[-168,-56,56,44,67],
  [-146,-86,86,22,99],[-127,-105,105,14,111],[-93,-121,121,6,125],
  [-51,-134,134,0,139],[-22,-141,141,-4,146],[16,-143,143,-4,151],
  [61,-150,150,-8,158],[98,-144,144,-10,151],[130,-129,129,-11,139],
  [152,-109,109,-9,114],[176,-78,78,-7,83],[190,-43,43,-6,49],[195,-4,4,-7,7],
]

export function giant(tile: boolean) {
  const pos: number[] = [], uv: number[] = [], rig: number[] = [], index: number[] = []
  let seed = 1451
  const random = () => (seed = seed * 16807 % 2147483647)/2147483647
  function point(x: number,y: number,z: number,u: number,v: number,part: number,a: number,b: number) {
    pos.push(x,y,z)
    uv.push(u,v)
    rig.push(part,a,b)
    return pos.length/3-1
  }
  const sides = tile ? 24 : 56
  function ring(side: number,k: number) {
    const next = side === sides-1 ? k-sides+1 : k+1
    index.push(k-sides,k,next,next,next-sides,k-sides)
  }
  function loft(part: number, profile: number[][]) {
    for (let i=1; i<profile.length; i++) {
      const l = profile[i-1], r = profile[i]
      const prev = profile[Math.max(0,i-2)], next = profile[Math.min(profile.length-1,i+1)]
      const steps = Math.ceil((r[0]-l[0])/(tile ? 14 : part ? 3 : 7))
      for (let j=i===1 ? 0 : 1; j<=steps; j++) {
        const t = j/steps
        // Match tangents at the jaw and the shoulder ridge.
        const [s,lo,hi,z,d] = l.map((x,k) => {
          const a = (r[k]-prev[k])/(r[0]-prev[0]), b = (next[k]-x)/(next[0]-l[0])
          return x+(r[k]-x)*t*t*(3-2*t)+(a*(1-t)-b*t)*t*(1-t)*(r[0]-l[0])
        })
        for (let k=0; k<sides; k++) {
          const a = Math.PI*2*k/sides
          const w = Math.sin(a), front = Math.cos(a)
          const v = .5*(hi+lo+(hi-lo)*w)
          let idx
          if (part===2) {
            const feature = (x: number, y: number, sx: number, sy: number) =>
              Math.exp(-(((Math.abs(v)-x)/sx)**2 + ((s-y)/sy)**2))
            const profile = 23*feature(0,-44,18,22) + 15*feature(0,-12,13,47)
              - 11*feature(55,1,36,16) + 6*feature(62,31,48,12) + 10*feature(73,-42,34,30)
              + 7*feature(0,-98,37,20) + 13*feature(0,-150,51,27)
            idx = point(v,s,z+front*d+Math.max(front,0)*profile,v,-s,part,front,0)
          } else {
            const r = part ? 0 : (random()-.5)*2.6
            const p = rest(s,v+r,z+d*front)
            idx = point(p.x,p.y,p.z,s,v,part,w,front)
          }
          if (i>1 || j) ring(k,idx)
        }
      }
    }
  }
  loft(0,shoulders)
  loft(2,skull)
  fingers.forEach((profile,i) => loft(i+4,profile))
  // The upper collar is in head space and the lower in chest space.
  for (let j=0; j<=16; j++) {
    const t = j/16
    for (let k=0; k<sides; k++) {
      const a = Math.PI*2*k/sides
      const x = Math.sin(a), z = Math.cos(a)
      const root = rest(1069+139*x,375-72*x,-1211+219*z)
      const idx = point(root.x,root.y,root.z,x,z,1,t,0)
      if (j) ring(k,idx)
    }
  }
  // Wet locks over the ears, then loose strands rising from the crown.
  const steps = tile ? 14 : 32
  for (let i=0; i<(tile ? 136 : 506); i++) {
    const side = i%2 ? 1 : -1
    const root = random(), start = -.16+1.52*root
    const span = .69+.95*random()+root*.25
    const phase = random()*6.28, loose = random()**3
    const wave = 4+loose*14, length = 17+48*random()
    const depth = (random()-.55)*149
    const width = .47 + .74*random()**2
    const spread = 5+(random()-.5)*12+loose*15
    for (let j=0; j<=steps; j++) {
      const q = j/steps, a = Math.min(2.16,start+q*span)
      const radius = Math.sqrt(1-(depth/184)**2)
      const curl = phase+q*(14+6*Math.sin(phase))
      const volume = spread*Math.sin(2.8*q)-14*(1-q)**3
      const x = side*((147+volume)*Math.sin(a)*radius+wave*Math.sin(curl)+q*7)
      const y = (192+.71*volume)*Math.cos(a)*radius-length*q*q+wave*Math.cos(curl)
      const z = depth+wave*Math.cos(1.14*curl)
      const r = width*(1-.68*q)
      const dx = r*side*Math.sin(a), dy = r*Math.cos(a)
      const k = point(x-dx,y-dy,z,x,y,3,q,phase)
      point(x+dx,y+dy,z,x,y,3,q,phase)
      if (j) index.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('aRig',new Float32BufferAttribute(rig,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
