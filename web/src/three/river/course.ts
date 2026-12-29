import { CatmullRomCurve3, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from 'three'

// Camera-facing survey of the channel: lens x/y, depth, bank x/y offset and forward reach.
// At the bend the far shore turns into the near shore.
export const pitch = .31
const bends = [
  [-.23,.135,3.12,-.05,.19,.73],
  [-.02,.103,3.53,-.022,.205,.99],
  [.166,.116,4.5,-.055,.158,1.15],
  [.296,.241,5.63,-.039,.133,1.22],
  [.412,.363,6.85,-.033,.115,1.23],
  [.537,.42,8.65,.003,.104,1.36],
  [.68,.401,10.32,.026,.079,.93],
  [.763,.325,13.14,.041,.063,1.08],
  [.84,.25,16.39,.048,.044,.57],
  [.886,.197,20.4,.047,.026,.44],
  [.91,.148,25.2,.039,-.007,.52],
  [.837,.143,31,.006,-.031,.68],
  [.732,.166,39.8,-.009,-.023,.81],
  [.613,.189,52,-.007,-.014,.88],
]
const world = (x:number,y:number,d:number) =>
  new Vector3((x-.5)*16/9*d,(.5-y)*d,-d).applyAxisAngle(new Vector3(1,0,0),pitch)
export const stems = [2,5,7,9].map((i,j) => {
  const [x,y,d] = bends[i]
  // The upper bark enters the water on the uphill side of the spine.
  return { centre:world(x,y,d+[.67,.72,.51,.38][j]), radius:[.702,.551,.352,.28][j] }
})

// Both the mesh and the shed spray sample the same 3D spine and local cross-section.
export function channel() {
  const centre = bends.map(([x,y,d]) => world(x,y,d))
  const bank = bends.map(([x,y,d,dx,dy,dz],i) => world(x+dx,y+dy,d-dz).sub(centre[i]))
  const n = 512, data = new Uint16Array(8*n)
  for (const [row,points] of [centre,bank].entries()) {
    const curve = new CatmullRomCurve3(points,false,'catmullrom')
    for (let i=0;i<n;i++) {
      const p = curve.getPoint(i/(n-1))
      const k = 4*(n*row+i)
      data[k] = DataUtils.toHalfFloat(p.x)
      data[k+1] = DataUtils.toHalfFloat(p.y)
      data[k+2] = DataUtils.toHalfFloat(p.z)
    }
  }
  const map = new DataTexture(data,n,2,RGBAFormat,HalfFloatType)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

// A held kick launches one crest. Keep earlier crests in flight across following hits.
export function kickFronts() {
  const positions = new Float32Array(4).fill(-10)
  let last = 0, next = 0
  function advance(kick: number, dt: number, reset: boolean) {
    if (reset) {
      positions.fill(-10)
      last = next = 0
      return
    }
    for (let i = 0; i < positions.length; i++) positions[i] -= dt * 15.8
    if (kick > .53 && last <= .53) {
      positions[next] = 9.4
      next = (next + 1) % positions.length
    }
    last = kick
  }
  return { positions, advance }
}
