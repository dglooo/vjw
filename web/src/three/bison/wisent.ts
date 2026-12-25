import { BufferGeometry, Float32BufferAttribute } from 'three'
import { rest } from './gait'

// Stations along the spine (or down a limb), silhouette limits, centre depth, half girth.
type Ring = [number, number, number, number, number]
const trunk: Ring[] = [
  [-550,638,681,-490,37],[-170,493,695,-372,104],[0,433,676,-293,139],
  [98,382,664,-218,171],[186,339,659,-151,182],[254,308,672,-128,199],
  [288,284,673,-95,208],[368,241,659,-72,209],[431,205,647,-46,223],
  [491,169,650,-22,237],[533,158,641,-8,245],[600,136,626,0,258],
  [665,120,647,0,255],[710,102,628,0,235],[766,89,601,0,224],
  [844,73,595,0,215],[902,63,572,0,207],[958,68,548,0,188],
  [985,76,514,0,172],[1008,86,523,0,154],[1023,91,530,0,144],[1041,96,534,0,134],
  [1054,115,529,0,126],[1067,121,519,0,113],[1083,128,498,0,92],
  [1101,169,479,0,62],[1125,265,377,0,20],
]
const skull: Ring[] = [
  [122,1105,1112,14,4],[129,1080,1140,17,54],[133,1056,1179,24,77],
  [148,1031,1203,29,107],[171,1011,1221,34,128],[181,1003,1250,39,137],
  [199,997,1269,42,143],[218,996,1291,43,146],[250,995,1307,45,149],
  [278,1000,1315,46,143],[303,1008,1319,47,135],[329,1019,1315,48,123],
  [348,1029,1286,48,117],[375,1040,1292,48,112],[413,1052,1295,51,103],
  [424,1058,1294,55,94],[435,1061,1283,55,90],[443,1068,1259,51,87],
  [454,1082,1272,48,86],[466,1088,1257,42,78],[482,1093,1230,40,71],
  [505,1107,1219,35,62],[532,1123,1205,32,42],[551,1145,1186,32,25],[569,1151,1166,32,9],
]
const arm: Ring[] = [
  [292,853,887,120,10],[331,815,929,147,64],[397,802,976,164,88],
  [462,806,983,185,93],[488,816,972,199,97],[510,814,988,217,93],
  [538,823,1022,231,91],[558,833,1055,233,91],[579,846,1074,230,84],
  [597,856,1088,229,80],[622,868,1099,229,68],[641,928,1110,228,65],
  [663,987,1127,228,54],[693,1008,1141,224,46],[712,1040,1149,223,43],
  [724,1060,1153,223,39],[735,1083,1146,221,26],[740,1106,1134,220,13],[741,1118,1122,220,2],
]

const pines = [
  [18,396,52],[42,388,32],[85,354,47],[115,331,50],[168,321,43],[222,297,35],
  [247,286,64],[294,266,27],[315,241,46],[372,214,41],[400,181,56],[470,181,36],
  [497,138,56],[537,178,117],[559,143,37],[564,166,72],[578,106,56],[606,143,117],
  [635,110,32],[658,87,62],[690,92,33],[720,56,74],[751,70,35],[775,111,69],
  [804,55,99],[824,131,52],[851,38,102],[901,55,61],[906,108,62],[954,44,94],
]

export function wisent(tile: boolean) {
  const pos: number[] = [], uv: number[] = [], rig: number[] = [], faces: number[] = []
  let seed = 103316
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function point(x: number, y: number, z: number, part: number, a = 0, b = 0, u = x, v = y) {
    const p = rest(x,y,z)
    pos.push(p.x,p.y,p.z)
    uv.push(u,v)
    rig.push(part,a,b)
    return pos.length/3-1
  }
  function loft(part: number, rings: Ring[], alongSpine = false) {
    const sides = tile ? 20 : 48
    const fur = part !== 2
    for (let i = 1; i < rings.length; i++) {
      const start = rings[i-1], end = rings[i]
      const count = Math.ceil((end[0]-start[0])/(tile ? 11 : 4))
      for (let j = i===1 ? 0 : 1; j <= count; j++) {
        const [s,lo,hi,z,depth] = start.map((v,k) => v+(end[k]-v)*j/count)
        const base = pos.length/3
        for (let k = 0; k < sides; k++) {
          const phi = k*Math.PI*2/sides
          const w = Math.sin(phi)
          const shag = alongSpine && w>.84 || part===4 && w<-.85 && s>520 && s<690
          const ruffle = fur ? (rand()-.5)*(shag ? 14 : 2.6) : 0
          const q = lo + (hi-lo)*(.5+.5*w)+ruffle
          const x = alongSpine ? s : q, y = alongSpine ? q : s
          const relief = fur ? 3.6*Math.sin(x*.038+y*.017)*Math.cos(y*.059-x*.011) : 0
          const d = z+(depth+relief)*Math.cos(phi)
          const idx = point(x,y,d,part,w)
          if (i>1 || j) {
            const next = base+(k+1)%sides
            faces.push(idx-sides,idx,next, next,next-sides,idx-sides)
          }
        }
      }
    }
  }
  loft(0,trunk,true)
  loft(1,skull)
  // The bases on opposite sides of the skull taper, curl out, then turn up.
  loft(2,[[164,1187,1189,213,1],[172,1178,1187,215,5],[190,1159,1179,219,10],
    [208,1144,1172,224,14],[231,1134,1171,227,19],[250,1134,1178,217,22],
    [269,1145,1184,196,19],[278,1164,1179,176,7]])
  loft(2,[[190,1304,1306,-97,1],[209,1309,1319,-103,5],[230,1309,1327,-111,9],
    [247,1301,1326,-112,12],[264,1280,1320,-94,18],[281,1266,1308,-78,21]])
  loft(3,[[486,604,694,-108,53],[596,569,676,-122,46],[678,524,643,-128,42],
    [746,522,638,-126,37]])
  loft(3,[[395,782,919,-127,82],[566,770,882,-119,67],[651,759,868,-108,47],
    [723,748,875,-102,40]])
  loft(4,arm)

  function fringe(part: number, line: number[][], z: number, size: number) {
    for (let i = 1; i < line.length; i++) {
      const [x,y] = line[i-1], [a,b] = line[i]
      const count = Math.ceil(Math.hypot(x-a,y-b)*(tile ? .3 : .73))
      for (let j=0; j<count; j++) {
        const q = j/count, u = x+(a-x)*q, v = y+(b-y)*q - 18*rand()
        const d = z + rand()*61, length = size*(.2+.8*rand()**2)
        const lean = (rand()-.65)*length*.83+3*Math.sin(u*.14), width = .24+rand()*.92
        const k = point(u-width,v,d,part,.9)
        point(u+width,v,d+1,part,.9)
        point(u+lean*.4,v+length*.6,d+4,part,.9,.55,u,v-3)
        point(u+lean*.4+width*.68,v+length*.58,d+4,part,.9,.55,u+1,v-3)
        point(u+lean+3*rand(),v+length,d+8,part,.9,1,u,v+2)
        faces.push(k,k+2,k+1,k+1,k+2,k+3,k+2,k+4,k+3)
      }
    }
  }
  fringe(0,[[993,512],[1024,526],[1043,531],[1069,510],[1090,486]],80,39)
  fringe(1,[[1092,477],[1119,527],[1164,549],[1199,528],[1225,470]],63,34)
  fringe(4,[[851,556],[874,608],[925,627],[971,617],[997,654],[1021,692]],252,26)

  function spruce(x: number, y: number, h: number, anchor: number, part: number) {
    const twig = (dx: number, dy: number, dz: number, light: number) =>
      point(x+dx,y-dy,anchor+dz,part,(dy/h)**2,light)
    const root = twig(-.018*h,-.06*h,0,.27)
    twig(.018*h,-.06*h,0,.18)
    twig(0,h,0,.82)
    faces.push(root,root+1,root+2)
    const count = tile ? 24 : part===6 ? 46 : 71
    for (let j = 0; j < count; j++) {
      const a = j*2.399+rand()*.37, c = Math.cos(a), s = Math.sin(a)
      const t = (j+rand())/count, u = h*(1-.86*t)
      const spread = h*(.123+.163*rand())*t**.67
      const dx = c*spread, dz = s*spread, dy = spread*(.11+rand()*.51)
      const k = twig(0,u,0,.59+rand()*.27)
      twig(0,u-h*.084,0,.06)
      twig(dx,u-dy,dz,.46+rand()*.29)
      faces.push(k,k+1,k+2)
      // Snow rests along the upper face of each bough.
      const white = .48+.48*rand()
      const cap = twig(0,u+.019*h,0,white)
      twig(dx*.16,u-h*.02,dz*.16,.22)
      twig(dx*1.09,u-dy+h*.009,dz*1.09,white)
      faces.push(cap,cap+1,cap+2)
      if (tile) continue
      for (let l=0; l<6; l++) {
        const f = .2 + .74*rand(), bend = (l%2 ? -1 : 1)*spread*(.1+.22*rand())
        const tip = twig(dx*f,u-dy*f,dz*f,.4+.55*rand())
        twig(dx*(f-.24),u-dy*f-h*.045,dz*(f-.24),.13)
        twig(dx*f-s*bend,u-dy*f-spread*(.1+.42*rand()),dz*f+c*bend,.29+rand()*.54)
        faces.push(tip,tip+1,tip+2)
      }
    }
  }
  // Intersect the actual girth of the ridge at each pine's root.
  for (const [x,top,h] of pines) {
    const i = trunk.findIndex(r => r[0]>=x)
    const l = trunk[i-1], r = trunk[i]
    const [,lo,hi,z,d] = l.map((v,k) => v+(r[k]-v)*(x-l[0])/(r[0]-l[0]))
    const y = top+h
    const anchor = z+d*Math.sqrt(Math.max(0,1-((2*y-lo-hi)/(hi-lo))**2))-8
    spruce(x,y,h,anchor,5)
  }
  // A separate stand on the valley floor breaks the sleeping silhouette.
  for (let i=0; i<42; i++) {
    const x = 514+24*(i+rand())
    const offset = (x-1230)/104
    const cluster = Math.exp(-offset*offset)
    spruce(x,742+22*rand(),42+48*rand()+cluster*(76+49*rand()),376+40*rand(),6)
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('aPart',new Float32BufferAttribute(rig,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
