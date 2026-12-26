import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
import { lens, unproject } from '../coils/anatomy'
import { ease } from './valley'

type Body = InstanceType<typeof Mesh>

// All four poses use the same pattern. Part numbers distinguish boot, coat,
// sleeve, bare hand, hood, hood lining and face for the joint weights and light.
export function stranger(tile: boolean) {
  const point: number[] = [], part: number[] = [], index: number[] = []
  const { sin, cos, abs } = Math
  function ring(kind: number, n: number, join: number,
    sample: (a: number) => number[], side = 0) {
    const k = part.length/2
    for (let j = 0; j < n; j++) {
      point.push(...sample(2*Math.PI*j/n))
      part.push(kind,side)
      if (!join) continue
      const u = k+j, v = k+(j+1)%n
      index.push(u-n,v-n,u,u,v-n,v)
    }
  }

  // Circular cuts from the bottom up. Radial compression produces the
  // flatter front of the coat and the denser pleating around each elbow.
  function cut(kind: number, side: number, folds: number, rows: number[][]) {
    const n = (kind === 3 ? 8 : kind === 1 ? 88 : 32)/(tile ? 2 : 1)
    for (const [i,[h,w,r,z,x=0]] of rows.entries()) {
      ring(kind,n,i,a => {
        const t = Math.sin(2.4*h+a) + .28*sin(h*17+a*3)
        const crease = .53*sin(11*a+t)+.31*cos(7*a-2*t)+.26*sin(17*a+2*t)
        const k = 1+folds*crease
        const hem = kind === 1 ? (1-ease(.32,.61,h))*(.036*sin(2*a)+.016*sin(7*a)+.018*crease+.054*cos(a)) : 0
        const cuff = kind === 2 ? (1-ease(.77,.93,h))*(.027*cos(a)-.042*side*sin(a)+.012*crease) : 0
        return [side*x + w*k*sin(a),h+hem+cuff,z+r*k*cos(a)]
      },side)
    }
  }

  for (const s of [-1,1]) {
    cut(0,s,.04,[
      [0,.054,.127,.052,.098],[.044,.069,.144,.042,.098],[.081,.064,.095,.025,.1],
      [.112,.057,.071,0,.103],[.18,.072,.078,-.006,.098],[.26,.076,.073,0,.09],
      [.42,.083,.087,.01,.084],[.65,.09,.093,0,.091],
    ])
    cut(2,s,.105,[
      [.754,.046,.051,.127,.268],[.748,.055,.061,.125,.268],
      [.772,.058,.063,.121,.272],[.806,.055,.065,.101,.277],
      [.836,.068,.076,.094,.278],[.864,.059,.07,.082,.28],
      [.924,.066,.087,.068,.284],[1.052,.069,.09,.018,.286],
      [1.092,.081,.103,.006,.288],[1.117,.068,.089,-.005,.285],
      [1.148,.079,.11,-.016,.284],[1.246,.078,.114,-.027,.278],
      [1.406,.095,.113,-.012,.25],[1.478,.079,.102,.006,.225],
      [1.511,.052,.083,.006,.209],[1.533,.015,.034,.008,.178],
    ])
    cut(3,s,0,[
      [.667,.027,.043,.168,.274],[.7,.036,.052,.154,.273],
      [.732,.034,.044,.14,.27],[.777,.035,.039,.129,.269],[.83,.037,.042,.098,.269],
    ])
    for (let i = -2; i < 2; i++) {
      const z = .177+i*.021, h = .578+.009*abs(i), x = .27+.003*i
      cut(3,s,0,[
        [h,.003,.004,z+.009,x-.017],[h+.013,.008,.009,z+.011,x-.011],
        [.647,.01,.009,z+.007,x],[.686,.012,.011,z,x],
      ])
    }
    cut(3,s,0,[[.635,.005,.006,.219,.24],[.655,.011,.012,.215,.239],[.717,.018,.019,.178,.265]])
  }
  cut(1,0,.128,[
    [.306,.318,.223,-.066],[.404,.302,.218,-.056],[.502,.274,.204,-.046],
    [.619,.262,.188,-.029],[.748,.241,.172,-.016],[.844,.223,.173,-.012],
    [.969,.205,.169,-.011],[1.07,.197,.146,-.009],[1.18,.203,.151,-.025],
    [1.26,.213,.153,-.015],[1.345,.225,.155,-.008],[1.42,.255,.144,-.012],
    [1.48,.264,.121,-.013],[1.51,.237,.106,0],[1.546,.154,.091,.003],
    [1.561,.104,.08,.009],[1.688,.096,.097,.029],
  ])
  // Gathered cowl and an open hood, rolled back over the lining.
  cut(4,0,.12,[
    [1.354,.179,.173,0],[1.395,.214,.179,.013],[1.434,.211,.176,.018],
    [1.449,.191,.171,.016],[1.469,.228,.171,.012],[1.503,.223,.157,.022],
    [1.53,.206,.139,.018],[1.551,.191,.132,.019],[1.63,.132,.117,.022],
  ])
  const hood = [
    [-.177,.006,.012],[-.165,.069,.086],[-.123,.119,.169],[-.091,.139,.19],
    [-.025,.148,.211],[.024,.146,.22],[.091,.142,.214],
    [.16,.133,.204],[.208,.126,.193],[.223,.117,.185],
    [.218,.111,.18],[.192,.107,.177],[.148,.1,.168],[.105,.093,.155],
    [.071,.073,.115],[.059,.003,.005],
  ]
  for (const [i,[z,w,h]] of hood.entries()) {
    ring(i<11 ? 4 : 5,tile ? 32 : 80,i,a => {
      const f = sin(7*a+z*3)+.41*sin(15*a+z*8)
      const y = -cos(a)
      return [w*sin(a)*(.96-.26*y+.059*f),1.702+h*(y+.031*f),
        z+(.073*y-.024*abs(sin(a))+.008*f)*ease(-.03,.218,z)]
    })
  }
  cut(6,0,0,[
    [1.543,.013,.033,.123],[1.577,.056,.063,.105],[1.621,.064,.068,.106],
    [1.638,.063,.063,.104],[1.672,.078,.063,.112],[1.69,.078,.058,.106],
    [1.717,.083,.052,.106],[1.749,.081,.068,.112],[1.813,.063,.049,.098],
  ])
  cut(6,0,0,[
    [1.651,.011,.011,.17],[1.665,.016,.019,.179],[1.682,.014,.021,.181],
    [1.714,.01,.014,.165],[1.749,.013,.012,.16],
  ])
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(point,3))
  geometry.setAttribute('section',new Float32BufferAttribute(part,2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// Virtual bodies below the surface live exclusively in the reflection target.
// The green channel distinguishes the traveller from its two companions.
export function mirrored(material: InstanceType<typeof Mesh>['material'], geometry: ReturnType<typeof stranger>) {
  return [[764,654,108],[864,657,123],[957,653,105]].map(([x,y,h],i) => {
    const body = new Mesh(geometry,material), d = 3460+Math.abs(i-1)*64
    const scale = h*d/lens/1.91
    body.position.copy(unproject(x,y,d))
    body.scale.set(scale,-scale,scale)
    body.rotation.y = [.27,-.15,-.31][i]
    body.frustumCulled = false
    return body
  })
}

export function rise(body: Body, t: number, wake: number, dance = 0, reveal = 0) {
  const climb = ease(.12,.965,wake), approach = ease(.47,1,wake)
  const x = -185+32*approach+(1-dance)*2.3*Math.sin(.71*t)
  const z = -712+145*approach + (1-dance)*6*Math.sin(.961*t)
  body.position.set(x,-462+338*climb,z)
  body.scale.setScalar(127)
  body.rotation.y = Math.atan2(-x,-z) - .46*(1-approach) + (1-dance)*.038*Math.sin(.88*t)
  body.frustumCulled = false
  // The exponential wake can settle a fraction above the slider at double precision.
  return climb>0 && Math.fround(wake)>Math.fround(reveal)
}
