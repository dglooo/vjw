import { CatmullRomCurve3, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from 'three'

// Camera-facing survey of the channel: lens x/y, depth, bank x/y offset and forward reach.
// At the bend the far shore turns into the near shore.
export const pitch = .31
const bends = [
  [-.225,.247,3.26,-.05,.205,.81],
  [-.014,.087,3.91,-.012,.229,1.02],
  [.171,.103,4.85,-.026,.147,1.15],
  [.298,.273,5.98,-.033,.168,1.22],
  [.401,.37,7.13,-.024,.142,1.27],
  [.538,.421,8.81,.009,.116,1.26],
  [.675,.397,10.77,.036,.097,1.16],
  [.753,.331,13.16,.049,.066,1.31],
  [.839,.262,16.83,.047,.044,1.27],
  [.893,.202,20.81,.047,.032,.95],
  [.909,.151,25.42,.041,-.013,.86],
  [.831,.144,31,.004,-.029,1.01],
  [.739,.158,39.8,-.007,-.022,1.11],
  [.653,.181,52,-.006,-.012,1.25],
]
const world = (x:number,y:number,d:number) =>
  new Vector3((x-.5)*16/9*d,(.5-y)*d,-d).applyAxisAngle(new Vector3(1,0,0),pitch)
// The contact level and trunk axis are also the origins of the four vortices.
export const stems = [
  [.195,.158,5.97,.701], [.539,.396,9.47,.561],
  [.76,.325,13.51,.358], [.881,.206,21.42,.312],
].map(([x,y,d,radius]) => ({ centre:world(x,y,d), radius }))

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
