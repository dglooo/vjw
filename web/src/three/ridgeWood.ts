import { BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'

// A fixed long view. At depth d, d world units subtend the height of the
// frame. The crests overlap and change order across the valley.
const distances = [415, 283, 199, 139, 95, 65, 43, 28, 16]
const heights = [.024, .029, .038, .045, .063, .088, .129, .195, .342]
const hill = (x: number, width: number) => Math.exp(-x * x / (width * width))
function crest(i: number, x: number) {
  switch (i) {
    case 0: return .414 + .126 * hill(x, .70)
    case 1: return .514 - .061 * hill(x + .025, .436) + .016 * Math.sin(9*x)
    case 2: return .68 - .148 * hill(x - .27, .43) - .158 * hill(x - .91, .34)
    case 3: return .483 + .159 * hill(x - .48, .96) + .02 * Math.sin(6.6*x)
    case 4: return .768 - .119 * hill(x - .32, .34) - .203 * hill(x - .98, .49)
    case 5: return .805 - .21 * hill(x + .91, .68) - .076 * hill(x + .07, .36)
    case 6: return .888 - .254 * hill(x - .82, .47) + .039 * Math.sin(5*x)
    case 7: return .954 - .159 * hill(x + .11, .36) - .279 * hill(x + .83, .45)
    default: return .926 - .128 * hill(x + .49, .38) - .106 * hill(x - .69, .29)
  }
}

function meshData() {
  const pos: number[] = [], light: number[] = [], faces: number[] = []
  function point(x: number, y: number, z: number, shade: number, wet = 0) {
    pos.push(x,y,z)
    light.push(shade,wet)
    return pos.length/3 - 1
  }
  function build(instanced = false) {
    const geo = instanced ? new InstancedBufferGeometry() : new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(pos,3))
    geo.setAttribute('aLight', new Float32BufferAttribute(light,2))
    geo.setIndex(faces)
    return geo
  }
  return { point, faces, build }
}

function spruce(lod: number, rand: () => number) {
  const { point, faces, build } = meshData()
  const layers = [3, 5, 6, 1][lod], sides = lod === 0 ? 4 : 6
  for (let ring = 0; ring < layers; ring++) {
    const t = (ring + 1) / layers
    const tip = point(0, -Math.max(0, (ring - .7)/layers), 0, .32, .15)
    for (let j = 0; j < sides; j++) {
      const a = j*6.283/sides + ring * .81
      const r = lod === 3 ? .011 : t ** .79 * (lod === 2 ? .089 : .166) * (.74 + .57*rand())
      point(r*Math.cos(a), -t*(.93+.19*rand()), r*Math.sin(a), .025 + .35*rand())
      faces.push(tip, tip + j + 1, tip + 1 + (j+1)%sides)
    }
  }
  if (!lod) return build(true)
  const n = [0, 13, 35, 88][lod]
  for (let j = 0; j < n; j++) {
    const t = .017 + .938*(j+rand())/n
    const a = j*2.4 + rand()*.7, c = Math.cos(a), s = Math.sin(a)
    const r = (.126+.122*rand()) * t**(lod === 3 ? .58 : .72) * (lod >= 2 ? 1.2 : 1)
    const bend = (.31*rand() - .108) * r
    const dew = rand() ** 3
    const root = point(0, -t, 0, .12)
    const tip = point(c*r, -t+bend, s*r, .44, dew)
    const base = point(0, -t-r*(lod === 3 ? .098 : .36), 0, .025)
    faces.push(root,tip,base)
    // Drooping secondary sprays branch out on both sides of the sunlit spine.
    const spray = lod === 3 ? 11 : lod === 2 ? 4 : 0
    for (let k = 0; k < spray; k++) {
      const q = .13 + .8*(k+rand())/spray
      const outward = (k%2 ? 1 : -1) * r*(.38-q*.25)*(.42+rand())
      const w = r*(lod === 3 ? .12 : .31)
      const x = c*r*q, y = -t+bend*q, z = s*r*q
      const len = r*(.1+.24*rand())*(1-.71*q)
      const end = point(x + c*len - s*outward, y - r*(.036+.38*rand()), z + s*len + c*outward, .08)
      const shine = (.069+.98 * rand()**2)*(.53+.47*dew)
      const neck = point(x-c*w, y+.002, z-s*w, .44, shine)
      const bud = point(x+c*w, y-.009, z+s*w, .13)
      faces.push(neck,bud,end)
      if (lod === 3) {
        const needle = point(x-s*outward*.8, y+r*(.12*rand()-.05), z+c*outward*.8, .2, shine)
        faces.push(neck,needle,end)
      }
    }
  }
  return build(true)
}

export function ridgeWood(tile: boolean) {
  let seed = 859921
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const { point, faces, build } = meshData()
  const sets = Array.from({ length: tile ? 3 : 4 }, () => ({ roots: [] as number[], crowns: [] as number[] }))

  for (let i = 0; i < distances.length; i++) {
    const d = distances[i], h = heights[i]
    const y = (x: number) => crest(i,x) + .004*Math.sin(33*x+5*i) + .0026*Math.sin(79*x-4*i)
    const depth = (x: number) => d * (1 + .077*Math.sin(6*x+i) + .034*Math.sin(17*x-i))
    for (let j = 0; j <= 320; j++) {
      const x = 2.96*(j/320-.5), rim = y(x), z = depth(x)
      const top = point(x*z, z*(.5-rim-.48*h), -z, .26*rand(), rim)
      point(x*z*.79, -z*.68, -z*.79, .1, rim)
      if (j) faces.push(top-2,top-1,top, top-1,top+1,top)
    }
    const lod = i < 3 ? 0 : i < 6 ? 1 : i < 8 ? 2 : 3
    const rows = i === 8 ? 1 : tile ? 2 : 3
    for (let row = 0; row < rows; row++) {
      const set = sets[Math.min(lod,sets.length-1)]
      const count = Math.ceil(2.88/(h*(i===8 ? .32 : .168)))
      for (let j = 0; j < count; j++) {
        const x = 2.88*((j+rand())/count - .5), rim = y(x)
        const z = depth(x) * (1.03 - .069*row + .036*rand())
        const foot = rim+h*(.83+.43*row+.21*rand())
        const height = h*(.65+.61*rand())
        set.roots.push(x*z, (.5-foot)*z, -z, height*z)
        set.crowns.push(rand()*6.283, .69+.59*rand(), rim, rand())
      }
    }
  }
  const trees = sets.map(({ roots, crowns }, lod) => {
    const geometry = spruce(lod,rand)
    geometry.setAttribute('aRoot', new InstancedBufferAttribute(new Float32Array(roots),4))
    geometry.setAttribute('aCrown', new InstancedBufferAttribute(new Float32Array(crowns),4))
    geometry.instanceCount = roots.length / 4
    return geometry
  })
  return { ground: build(), trees, close: branches(rand, tile) }
}

// Two spruce fans just inside the lens, at slightly different focal distances.
// Coordinates are relative to the nearest lateral edge of the frustum.
function branches(rand: () => number, tile: boolean) {
  const { point, faces, build } = meshData()
  function bough(side: number, x: number, y: number, dx: number, dy: number, width: number, level: number) {
    const z = 1.3 + .07*side + .065*rand(), a = Math.atan2(dy,dx)
    const c = Math.cos(a)*width, s = Math.sin(a)*width
    const p = (u: number, v: number, wet = 0) => point(u*z, (.5-v)*z, -side*z, .032, wet)
    const k = p(x-s,y+c)
    p(x+s,y-c)
    p(x+dx-s*.1,y+dy+c*.1)
    p(x+dx+s*.1,y+dy-c*.1)
    faces.push(k,k+1,k+2, k+1,k+2,k+3)
    if (!level) return
    const n = level === 1 ? (tile ? 16 : 58) : 11
    for (let j = 0; j < n; j++) {
      const q = (j+rand())/n, fork = j%2 ? -1 : 1
      const phi = a + fork*(.28+.97*rand()) + .21
      const len = (.5+.85*rand())*(1-.56*q) * (level === 1 ? .034 : .108)
      const u = x+dx*q, v = y+dy*q
      bough(side,u,v,len*Math.cos(phi),len*Math.sin(phi), width*(level === 1 ? .37 : .55), level-1)
      if (level === 1 && rand() > .88) {
        const r = (.0013+.003*rand()), h = .7 + rand()**2*3.5
        const i = p(u-r, v-r, h)
        p(u+r,v-r,h)
        p(u+r,v+r,h)
        p(u-r,v+r,h)
        faces.push(i,i+1,i+2, i,i+2,i+3)
      }
    }
  }
  bough(-1, -.072,.888,.197,-.334,.018,2)
  bough(-1, -.086,.793,.381,-.124,.015,2)
  bough(-1, -.053,.856,.42,.104,.019,2)
  bough(1, -.047,.922,.199,-.253,.015,2)
  bough(1, -.094,.912,.321,-.132,.016,2)
  bough(1, -.083,.873,.36,.116,.023,2)
  return build()
}
