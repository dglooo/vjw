import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three'

type Point = InstanceType<typeof Vector3>
type Knot = [number, number, number, number]
const tau = Math.PI * 2
export const tilt = Math.atan(.68 * .56)
export const eye = .355

// Lay out the arch in the central 16:9 view. Each knot has its own depth
// and half-width. Its section and its hanging roots grow in world units.
export function knot(x: number, y: number, depth: number) {
  const slope = (1 - 2 * y) * .56
  const scale = depth / (Math.cos(tilt) - slope * Math.sin(tilt))
  return new Vector3((x - .5) * 1.12 * 16 / 9 * scale,
    eye + (Math.sin(tilt) + slope * Math.cos(tilt)) * scale, -depth)
}

export function thicketWood(tile: boolean) {
  let state = 5778
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const between = (a: number, b: number) => a + (b - a) * rand()
  const signed = () => 2 * rand() - 1
  const pos: number[] = [], norm: number[] = [], bark: number[] = [], sway: number[] = [], index: number[] = []
  const tangent = new Vector3(), across = new Vector3(), around = new Vector3()

  // Parallel transport keeps the grain continuous around a crooked limb.
  function limb(path: Point[], radii: number[], sides: number, bank = 0, drag = 0) {
    let length = rand() * 3
    const phase = rand() * tau
    across.set(1, 0, 0)
    for (let i = 0; i < path.length; i++) {
      const p = path[i], r = radii[i]
      if (i) length += p.distanceTo(path[i - 1])
      tangent.subVectors(path[i + 1] ?? p, path[i - 1] ?? p).normalize()
      if (Math.abs(across.dot(tangent)) > .999) across.set(0, 0, 1)
      around.crossVectors(tangent, across).normalize()
      across.crossVectors(around, tangent)
      const start = pos.length / 3
      for (let j = 0; j < sides; j++) {
        const angle = j * tau / sides, c = Math.cos(angle), s = Math.sin(angle)
        const x = across.x*c + around.x*s, y = across.y*c + around.y*s, z = across.z*c + around.z*s
        const k = r * (1 + .067 * Math.sin(j * 42.8 + phase) + .044 * Math.sin(2*i + 3*j))
        pos.push(p.x + k*x, p.y + k*y, p.z + k*z)
        norm.push(x, y, z)
        bark.push(angle * radii[0] + phase, length)
        sway.push(bank, i / (path.length - 1) * drag, phase)
        if (i) {
          const a = start + j, b = start + (j + 1) % sides
          index.push(a - sides, b - sides, a, b - sides, b, a)
        }
      }
    }
  }

  function sprig(p: Point, v: Point, r: number, bank = 0) {
    const end = p.clone().add(v)
    const bend = p.clone().lerp(end, between(.28, .73))
    bend.x += .16 * v.length() * signed()
    bend.y += .15 * v.length() * signed()
    limb([p, bend, end], [r, .61*r, .001], 3, bank, .67)
  }

  function pine(x: number, d: number, radius: number, lean: number) {
    const base = (x - .5) * 1.12 * 16 / 9 * (Math.cos(tilt)*d - Math.sin(tilt)*eye)
    const near = d < 16, far = d > 35
    const n = near ? 26 : far ? 8 : 14
    const path: Point[] = [], radii: number[] = []
    const sweep = between(-.048, .048)
    for (let i = 0; i <= n; i++) {
      const t = i/n, y = (1.68*t + (i === n ? .62 : 0)) * d - .08
      const kink = .076 * radius * signed()
      path.push(new Vector3(base + lean*y + .18*radius*Math.sin(7*t) + kink, y, -d + sweep*y + .65*kink))
      radii.push(radius * (1 - .71*t + .74*Math.exp(-Math.max(0, y)*2.4/radius) + .046*signed()))
    }
    limb(path, radii, near ? 12 : far ? 5 : 7)

    const boughs = tile ? 5 : far ? 5 : near ? 14 : 11
    for (let j = 0; j < boughs; ++j) {
      const t = between(.025, .84) * n, i = Math.floor(t)
      const p = path[i].clone().lerp(path[i+1], t-i)
      const r = radii[i] * between(.054, .138)
      const angle = j * 2.4 + .8 * signed()
      const length = Math.min(d*.51, between(.8, 4.35) * (.75 + radius))
      const out = new Vector3(Math.cos(angle), between(-.58, .56), Math.sin(angle)).multiplyScalar(length)
      const q = p.clone().addScaledVector(out, .34)
      q.y += between(-.16, .23)*length
      q.z -= .14*length*signed()
      const tip = p.clone().add(out)
      const elbow = q.clone().lerp(tip, .53)
      elbow.y += .094*length*signed()
      limb([p,q,elbow,tip], [1.3*r,.78*r,.49*r,.003], 4, 0, .35)
      const canopy = p.y > .68*d && Math.abs(p.x) > d*.28
      const count = tile ? 1 : canopy ? 8 : far ? 1 : near ? 5 : 3
      for (let k = 0; k < count; k++) {
        const at = (k%2 ? q : elbow).clone().lerp(k%2 ? elbow : tip, rand())
        const v = out.clone().multiplyScalar(between(.02, .3))
        v.y += (canopy ? between(-.48, -.16) : between(-.24, .28))*length
        v.z += .19*length*signed()
        v.x += .105*length*signed()
        sprig(at, v, r * between(.21, .44))
        if (canopy && !tile && !far) {
          for (let m = 0; m < 2; m++) {
            const needle = new Vector3(signed()*.09, between(-.21, -.06), .095*signed()).multiplyScalar(length)
            sprig(at.clone().addScaledVector(v, rand()), needle, .31*r)
          }
        }
      }
    }

    if (d < 31) {
      for (let k = 0; k < (tile ? 6 : 16); k++) {
        const a = 2.4*k, reach = radius * between(3, 9)
        const root: Point[] = [], widths: number[] = []
        for (let j = 0; j <= 6; j++) {
          const t = j/6
          const dir = a + .18 * signed()
          root.push(new Vector3(base + reach*t*Math.cos(dir),
            radius * (between(1.2, 2.9)*Math.exp(-9*t) + .21*signed() - .025), -d + reach*t*Math.sin(dir)))
          widths.push(radius * .56 * (1-t) * between(.56, 1.16))
        }
        limb(root, widths, 5)
      }
    }
  }

  pine(-.004, 4.2, .294, .003)
  pine(1.012, 4.45, .274, .024)
  pine(-.21, 3.1, .293, -.045)
  pine(1.24, 3.55, .408, .055)
  for (const [x,d,r,lean] of [
    [.118,9,.27,.058], [.178,11,.21,-.042], [.257,10.5,.224,.029], [.294,14,.147,-.03],
    [.37,15,.308,.046], [.413,11,.192,.027], [.464,16,.208,-.022], [.486,22,.246,.013], [.501,31,.219,.018], [.529,39,.312,.027],
    [.559,28,.269,-.004], [.601,16.7,.223,.003], [.631,12.6,.228,.044], [.738,13,.182,.015], [.799,10,.22,-.071],
    [.842,14,.171,-.032], [.952,8,.24,-.023],
  ]) pine(x,d,r,lean)

  for (const side of [-1,1]) {
    for (let j = 0; j < (tile ? 21 : 43); j++) {
      const d = 15 + 84 * (j/44)**1.4 + between(0, 6)
      const x = .517 + side * (1.61/d + rand()**1.54 * .66)
      pine(x,d,between(.075,.45), .064*signed())
    }
  }

  // Deadfall on the banks and at the waterline.
  for (let i = 0; i < (tile ? 145 : 670); ++i) {
    const d = 1.4 + 18*rand()**2, dir = i%2 ? -1 : 1
    const r = between(.005, .044)
    const x = dir*(1.46 + d*.052 + rand()**1.6*3.9)
    const p = new Vector3(x, between(-.027, .016), -d)
    const end = new Vector3(x + signed()*.9, -.025, -d + signed())
    const mid = p.clone().lerp(end, .5)
    mid.y += between(.002, .071)
    limb([p,mid,end], [r,1.6*r,.38*r], 4)
    if (rand() < .32) sprig(mid, new Vector3(.64*signed(), between(.01,.21), signed()), r*.46)
  }

  // A root bundle is a family of independently torn fibres. Their depth,
  // lay and separation vary along the same curved spine.
  function roots(side: number, count: number, fall: number, knots: Knot[]) {
    const points = knots.map(([x,y,d]) => knot(x,y,d))
    const spine = new CatmullRomCurve3(points, false, 'catmullrom', .39)
    const radii = knots.map(([,y,d,w]) => w*1.12*d/(Math.cos(tilt) - (1-2*y)*.56*Math.sin(tilt)))
    const n = (tile ? 4 : 7) * (points.length - 1)
    const frames = Array.from({ length: n+1 }, (_,i) => {
      const t = i/n
      const p = spine.getPoint(t), dir = spine.getTangent(t)
      const x = new Vector3().crossVectors(p, dir).normalize()
      const z = new Vector3().crossVectors(x, dir).normalize()
      const s = t*(points.length - 1), k = Math.min(points.length - 2, Math.floor(s))
      const r = radii[k] + (radii[k+1]-radii[k])*(s-k)
      return { p,x,z,r }
    })

    for (let j = 0; j < (tile ? count*.56 : count); ++j) {
      const bank = side * between(.305, .655)
      const loose = j%3 === 1
      const radius = loose ? between(.011, .043) : between(.043, .136)
      const dist = loose ? between(.83,1.42) : rand()**.71
      const phase = j*2.4, twist = 2.7*signed()
      const first = loose ? Math.floor(n*rand()*.51) : 0
      const last = j%5 === 1 ? Math.ceil(n*between(.66,1)) : n
      const strand: Point[] = [], widths: number[] = []
      for (let i = first; i <= last; i++) {
        const { p,x,z,r } = frames[i]
        const t = i/n, a = phase + twist*t + .33*Math.sin(t*14 + phase)
        const h = (loose ? .2 : .082)*signed() + .128*Math.sin(26*t + 2.5*phase)
        const w = r * (dist + h)
        const point = p.clone().addScaledVector(x, w*Math.sin(a)).addScaledVector(z, w*Math.cos(a))
        point.y -= (loose ? .052 : .021) * signed()
        strand.push(point)
        widths.push((radius*r + .004) * between(.78,1.24) * Math.min(1, (last-i)*.38 + .07))
      }
      limb(strand,widths, loose ? 3 : 5, bank, loose ? .81 : .22)

      for (let m = 0; m < (tile ? 1 : 3); ++m) {
        const start = Math.floor(between(0, strand.length-1))
        const p = strand[start], r = widths[start]
        const blade = [p], width = [Math.min(.052, r*.8)]
        const span = fall * between(.06,1.02), bend = signed()*.21
        const reach = strand[Math.min(strand.length-1, start+1)].clone().sub(p).normalize()
        for (let k = 1; k <= 8; k++) {
          const t = k/8
          const q = p.clone().addScaledVector(reach, span*t*(.75 - .48*t))
          q.x += span*t*(bend + .049*Math.sin(11*t+phase)) + .031*signed()
          q.y -= span * t * (.48 + .57*t)
          q.z += span * .036 * signed()
          blade.push(q)
          width.push((width[0] + .006) * (1-t) * between(.62,1.37))
          if (k === 3 && !tile) {
            sprig(q, new Vector3(.38*signed(), -.55*rand(), .27*signed()), .014, bank)
          }
        }
        limb(blade,width,3,bank,1)
      }
    }
  }

  // Left shoulder, reaching elbow and the fingers sweeping behind the near spruce.
  roots(-1,37,2.35,[
    [.541,.072,10,.017], [.492,.142,11,.057], [.42,.17,12,.06],
    [.353,.205,11.2,.053], [.301,.307,11.8,.024], [.228,.397,12,.009],
  ])
  roots(-1,23,1.79,[
    [.38,.174,11,.011], [.316,.281,11.6,.032], [.26,.351,11,.033],
    [.209,.439,10,.054], [.181,.545,8.3,.043], [.111,.717,7,.012],
  ])
  roots(-1,15,1.04,[
    [.254,.375,10.2,.008], [.204,.459,9.05,.035], [.139,.566,9.6,.023], [.079,.774,8.7,.006],
  ])
  roots(-1,10,.53,[
    [.301,.295,11,.002], [.218,.411,11,.019], [.134,.475,10,.009], [.038,.565,8.9,.003],
  ])

  roots(1,32,2.67,[
    [.53,.121,10.2,.008], [.574,.195,11.7,.037], [.627,.228,11,.055],
    [.669,.339,12,.035], [.726,.433,11.7,.019], [.805,.527,12.4,.004],
  ])
  roots(1,23,1.69,[
    [.653,.303,11.5,.008], [.694,.393,12.5,.036], [.748,.439,11.5,.033],
    [.797,.543,10,.048], [.854,.766,9,.026], [.904,.85,8,.001],
  ])
  roots(1,19,1.37,[
    [.703,.394,12,.014], [.765,.453,11,.029], [.838,.53,10.5,.029],
    [.911,.584,9,.014], [1.01,.71,7.7,.006],
  ])

  // The back of the skull folds over an empty slit. Cables under the chin
  // are much shorter than the ones trailing off the shoulder blades.
  roots(-1,31,1.01,[
    [.396,.172,12,.009], [.475,.126,10.2,.039], [.521,.065,9.82,.034],
    [.545,.053,9.15,.023], [.535,.086,9,.018], [.515,.17,8.55,.005],
  ])
  roots(1,21,.83,[
    [.512,.072,10.05,.01], [.541,.043,9.42,.02], [.564,.068,9.34,.021],
    [.573,.117,9,.015], [.558,.178,9.25,.012], [.544,.217,9.13,.002],
  ])
  roots(-1,23,1.17,[
    [.539,.049,9.62,.008], [.515,.085,9.3,.03], [.502,.169,9.1,.03],
    [.493,.236,9.05,.008], [.493,.329,9.8,.001],
  ])

  roots(-1,25,2.58,[
    [.493,.126,11.41,.02], [.441,.235,12,.043], [.423,.359,12,.041],
    [.401,.535,12.6,.032], [.37,.792,13.9,.006],
  ])
  roots(-1,17,2.08,[
    [.402,.173,11.7,.014], [.405,.265,12,.028], [.381,.459,12.6,.022], [.376,.646,13,.004],
  ])
  roots(1,24,2.39,[
    [.558,.152,11.76,.008], [.574,.238,12,.024], [.592,.376,13.6,.022],
    [.627,.572,14.3,.016], [.685,.746,15,.006],
  ])

  // Three broken, crossing spars leave a window all the way to the water.
  roots(-1,13,1.12,[
    [.364,.418,13.73,.008], [.448,.337,13.27,.014], [.504,.29,13,.01], [.571,.24,12.43,.002],
  ])
  roots(1,10,.81,[
    [.401,.485,12.38,.005], [.489,.371,13.4,.011], [.548,.306,12.84,.008], [.581,.267,12.31,.002],
  ])
  roots(-1,14,1.34,[
    [.334,.559,15.5,.001], [.409,.531,13.8,.015], [.473,.459,13.3,.017],
    [.548,.393,13.7,.012], [.603,.341,14.35,.001],
  ])

  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(pos, 3))
  mesh.setAttribute('normal', new Float32BufferAttribute(norm, 3))
  mesh.setAttribute('uv', new Float32BufferAttribute(bark, 2))
  mesh.setAttribute('sway', new Float32BufferAttribute(sway, 3))
  mesh.setIndex(index)
  return mesh
}
