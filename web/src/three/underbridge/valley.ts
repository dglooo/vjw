import { BufferGeometry, Float32BufferAttribute, PerspectiveCamera } from 'three'
import { lens } from '../coils/anatomy'

export const river = -124
const { abs, sin, min, max } = Math
export function ease(a: number, b: number, v: number) {
  const t = min(1,max(0,(v-a)/(b-a)))
  return t*t*(3-2*t)
}

export function track(c: InstanceType<typeof PerspectiveCamera>, aspect: number,
  t: number, open: number, orbit: number) {
  const h = .966*min(941,1672/aspect)
  c.aspect = aspect
  c.fov = 360/Math.PI*Math.atan(.5*h/lens)
  const side = orbit*(8*sin(.233*t) + 2.3*sin(.47*t))
  const walk = 11*(1-Math.cos(.192*t)) + 1.4*sin(.69*t) + 6*open
  c.position.set(side,1.14*orbit*sin(.56*t), -walk*orbit)
  c.updateProjectionMatrix()
  // Shift the gate down on scope screens to hold the inverted heads.
  c.projectionMatrix.elements[8] = -side*.83/(h*aspect)
  c.projectionMatrix.elements[9] = -2*min(28,max(0,886-h)*.2)/h
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
}

// The river occupies a horizontal plane. Above it the arch intrados recedes
// behind the stonework, between the two nearer stands of oaks.
const shore = [
  [509,898,973], [515,667,1042], [535,548,1165], [550,467,1296], [571,270,1370],
  [611,280,1470], [669,415,1431], [714,500,1325], [761,561,1236], [810,635,1140],
  [855,724,1020], [891,867,919],
]

export function terrain(tile: boolean) {
  const positions: number[] = [], water: number[] = [], index: number[] = []
  const step = tile ? 9 : 4
  const n = Math.floor(1704/step)+1
  let bank = 1
  for (let y = -16; y <= 962; y += step) {
    while (bank < shore.length-1 && y > shore[bank][0]) ++bank
    const [top,l,r] = shore[bank-1], [bottom,ll,rr] = shore[bank]
    const f = min(1,max(0,(y-top)/(bottom-top)))
    const left = l+f*(ll-l), right = r+f*(rr-r)
    const d = -river*lens/max(41,y-470.5)
    for (let i = 0; i < n; i++) {
      const x = -16+i*step, edge = min(x-left,right-x,y-509,891-y)
      const ax = (x-853)/201
      const arch = 518-136*Math.sqrt(max(0,1-ax*ax))
      const gap = ease(-2,11,min(y-arch,(1-abs(ax))*200))
      const oak = min(abs(x-514-.0018*(y-224)**2)-71,abs(x-1204-.34*y)-34)
      const roof = 329+.000352*(x-822)**2
      const near = max(ease(98,-1,oak),ease(585,787,abs(x-829)))
      const depth = 7300-4560*near
      const bridge = 3270 + gap*3540 + 142*ax*ax
      const forest = depth + ease(-8,4,y-roof)*(min(bridge,depth)-depth)
      const bankDepth = d*(1-.26*ease(1,194,-edge))
      const z = forest + ease(418,512,y)*(bankDepth-forest)
      const side = ease(496,801,abs(x-830))*ease(432,190,y)
      const dist = z*(1-.48*side)
      const j = positions.length/3
      positions.push((x-836)*dist/lens,(470.5-y)*dist/lens,-dist)
      water.push(ease(0,15,edge))
      if (i && j>=n) index.push(j-n-1,j-1,j,j-n-1,j,j-n)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('water',new Float32BufferAttribute(water,1))
  g.setIndex(index)
  return g
}
