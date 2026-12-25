import { BufferGeometry, Float32BufferAttribute } from 'three'

const { sin, cos, PI, exp } = Math
const circle = 2*PI

// Horizontal contours in the local bone frame. One draw per joint, including trim.
function contours() {
  const xyz: number[] = [], part: number[] = [], index: number[] = []
  function point(k: number, x: number, y: number, z: number) {
    xyz.push(x,y,z)
    part.push(k)
  }
  function join(n: number, loop = true) {
    const next = part.length - n
    for (let i = 0; i < (loop ? n : n-1); i++) {
      const a = next+i, b = next+(i+1)%n
      index.push(a-n,b-n,a,a,b-n,b)
    }
  }
  function rings(k: number, rows: number[][], n = 24) {
    for (const [i,[y,w,r,x = 0,z = 0]] of rows.entries()) {
      for (let j = 0; j < n; j++) {
        const a = circle*j/n
        point(k,x+w*sin(a),y,z+r*cos(a))
      }
      if (i) join(n)
    }
  }
  function ball(k: number, x: number, y: number, z: number, w: number, h: number, d: number, n = 12) {
    rings(k,Array.from({length: 11},(_,i) => {
      const a = (i*.1-.5)*PI
      return [y+h*sin(a),w*cos(a),d*cos(a),x,z]
    }),n)
  }
  function finish() {
    const g = new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(xyz,3))
    g.setAttribute('part',new Float32BufferAttribute(part,1))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  return { point, join, rings, ball, finish }
}

export function greatcoat() {
  const g = contours(), n = 148
  // Broken, scalloped hem. Keep the pleats continuous over the gathered waist.
  const rows = [[96,122,87],[118,121,86],[155,118,85],[201,113,82],[257,103,76],
    [314,91,65],[372,79,59],[419,70,52],[438,66,49],[450,66,48],[481,71,51],
    [524,80,54],[553,87,49],[565,84,44],[576,64,38],[586,47,34],[588,23,28]]
  for (const [i,[h,w,d]] of rows.entries()) {
    const loose = Math.max(0,(424-h)/328)
    for (let j = 0; j < n; j++) {
      const a = circle*j/n
      const fold = .57*sin(13*a-h*.004)+.31*sin(19*a+.6)+.22*sin(27*a-h*.008)
      const f = 1+(.061+.09*loose)*fold
      const split = exp(-24*(1-cos(a+.16))) + .56*exp(-45*(1-cos(a-2.87)))
      const rag = 9*sin(9*a)+4*cos(23*a)+8*sin(47*a)+4*sin(52*a)
      g.point(0, w*f*sin(a),h+loose**6*(rag+83*split),d*f*cos(a))
    }
    if (i) g.join(n)
  }
  g.rings(7,[[425,65,48],[428,69,52],[441,69,52],[444,67,47]],48)
  g.rings(7,[[574,41,34],[584,45,39],[600,41,36],[603,39,35],[601,33,29]],48)
  g.rings(2,[[578,27,26],[600,29,27,2],[618,26,26,5],[632,23,23,6]])
  g.ball(7,2,595,0,40,13,35,32)
  return g.finish()
}

export function head() {
  const g = contours(), n = 64
  // From the jaw to the crown. Forehead, recessed orbit and a narrow bridge
  // cast different silhouettes through the turn.
  const profile = [[0,6,17,30],[3,14,8,33],[8,21,-7,35],[12,23,-14,32],
    [15,25,-21,34],[17,25,-24,32],[19,26,-26,34],[22,27,-28,31],
    [25,28,-31,32,3],[28,29,-33,32,12],[31,30,-34,32,13],[38,31,-36,32,6],
    [42,31,-37,32,3,-5],[46,32,-37,35,2,-1],[51,32,-37,35],[62,31,-35,31],
    [73,25,-29,25],[81,15,-16,14],[84,1,0,1]]
  for (const [i,[y,w,back,front,nose=0,orbit=0]] of profile.entries()) {
    for (let j = 0; j < n; j++) {
      const a = circle*j/n, x = sin(a)
      const lip = nose*exp(-28*x*x)+orbit*exp(-38*(Math.abs(x)-.49)**2)
      g.point(2,w*x,y,.5*(front+back+(front-back)*cos(a))+(cos(a)>0 ? lip : 0))
    }
    if (i) g.join(n)
  }
  for (const s of [-1,1]) {
    g.ball(2,s*31,33,-1,4,10,6)
    g.ball(3,s*14,47,29,11,1.8,3)
  }
  // Windblown, layered curls with finer loose ends along the lit contour.
  g.ball(3,0,60,-7,37,33,41,40)
  g.ball(3,0,38,-23,34,31,22,32)
  for (let i = 0; i < 173; i++) {
    const a = i*2.39996, h = (i%29)/29, brow = Math.max(0,cos(a))
    const low = 5+41*brow+10*sin(11*a)+6*sin(i*1.68)
    const base = 77-h*(72-low)
    const w = i%5 ? 4.7+1.8*sin(i) : 1.2
    const strand = []
    for (let k = 0; k <= 8; k++) {
      const t = k/8, angle = a-.24*t+.104*sin(t*6+i)
      const y = base+16*t, r = w*(.068+sin(t*PI))
      const width = 38*Math.sqrt(Math.max(.018,1-((Math.max(y,51)-53)/42)**2))
      const curl = width+2*sin(i*.53+t*6)+1.6*sin(i*5.2)
      strand.push([y,r,r,sin(angle)*curl,-7+cos(angle)*(curl+3)])
    }
    g.rings(3,strand,6)
  }
  return g.finish()
}

export function boot() {
  const g = contours()
  g.rings(1,[[0,21,40,0,13],[2,22,43,0,13],[7,22,43,0,13],[9,21,40,0,13],
    [17,21,39,0,12],[21,20,33,0,8],[31,19,23],[42,19,21],[49,19,21]])
  g.rings(8,[[34,19,21],[39,23,22],[46,22,22],[51,19,20],[55,23,25],[62,20,21],
    [68,22,23],[88,21,24],[121,23,25],[153,26,28],[176,27,29]])
  return g.finish()
}

export function sleeve(forearm: boolean) {
  const g = contours()
  // Local +Y runs down the arm. The cuff narrows around the wrist.
  if (forearm) {
    g.rings(7,[[-13,12,13],[0,26,27],[18,27,28],[26,24,25],[31,26,28],[46,24,26],
      [57,26,25],[67,23,24],[89,23,24],[92,25,26],[111,26,26],[113,19,19],[114,12,10]])
  } else {
    g.rings(7,[[-27,5,5],[-24,17,19],[-16,26,28],[4,32,34],[22,32,33],
      [49,29,32],[58,30,32],[65,28,29],[80,28,30],[89,30,32],[95,27,28],
      [111,28,30],[124,26,27],[135,18,21],[139,5,5]])
  }
  return g.finish()
}

export function hand() {
  const g = contours()
  g.rings(2,[[-13,10,11,0,3],[7,15,11,0,3],[19,16,10,2,1],[34,16,9,3],[39,11,7,4]])
  for (let j = 0; j < 4; j++) {
    const x = -9+j*8, len = [31,36,34,27][j]
    g.rings(2,[[32,4.2,5,x,0],[43,4,4.6,x+1,-1],
      [34+len*.67,3.7,4,x+3,-2],[32+len,3,3.4,x+5,-3],[34+len,.6,.7,x+5,-3]],10)
  }
  g.rings(2,[[4,5,7,-8,3],[18,6,6,-17,1],[31,5,5,-22,-1],[41,1,2,-23,-3]])
  return g.finish()
}

export const span = 407
export function oak() {
  const g = contours()
  for (let i = 0; i <= 84; i++) {
    const a = PI*i/84
    const x = span*(.5-.5*cos(a))
    const h = 510+207*sin(a)
    // One solid slab, with an exposed arris on the near edge.
    for (const [y,z] of [[2,0],[h,0],[h,-22],[2,-22]]) g.point(4,x,y,z)
    if (i) g.join(4)
  }
  for (const x of [0,span]) {
    for (const z of [-22,0]) {
      g.point(4,x,2,z)
      g.point(4,x,510,z)
    }
    g.join(2,false)
  }
  g.rings(5,[[402,8,1,296,6],[409,21,7,296,6],[451,23,8,296,6],
    [460,19,5,296,6],[465,6,1,296,6]])
  g.ball(5,296,436,14,10,10,13)
  return g.finish()
}

export function knocker() {
  const g = contours()
  for (let i = 0; i <= 64; i++) {
    const a = circle*i/64
    for (let j = 0; j < 12; j++) {
      const t = circle*j/12
      g.point(5,(37+5*cos(t))*sin(a),(38+5*cos(t))*cos(a)-38,4.8*sin(t))
    }
    if (i) g.join(12)
  }
  g.ball(6,-3,-76,0,19,13,12)
  g.ball(6,9,-76,6,11,14,10)
  g.ball(6,-10,-76,6,11,14,10)
  // Two torn lengths on one knot. Extra loops at the hem form the fray.
  for (const s of [-1,1]) {
    for (let i = 0; i <= 56; i++) {
      const t = i/56
      for (let j = 0; j <= 32; j++) {
        const u = j/16-1
        const y = -80-(161+17*s)*t - t**18*(11*sin(j*4.74)+6*cos(j)+12*u)
        const x = s*(6+10*t+7*sin(t*6)) + u*(11+7*t)
        const z = 4+8*t+3*s+4*sin(7*u+t*5)+1.6*sin(19*u+t*8)
        g.point(6,x,y,z)
      }
      if (i) g.join(33,false)
    }
  }
  return g.finish()
}
