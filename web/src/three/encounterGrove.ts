import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three'

type Point = InstanceType<typeof Vector3>
const tau = 2 * Math.PI

function surface() {
  const position: number[] = [], material: number[] = [], index: number[] = []
  function add(x: number, y: number, z: number, kind: number, weight = 0) {
    position.push(x, y, z)
    material.push(kind, weight)
  }
  function join(n: number, loop = true) {
    const start = position.length / 3 - n
    for (let j = 0; j < (loop ? n : n - 1); j++) {
      const a = start + j, b = start + (j + 1) % n
      index.push(a - n, b - n, a, a, b - n, b)
    }
  }
  function geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(position, 3))
    g.setAttribute('surface', new Float32BufferAttribute(material, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  return { add, join, geometry }
}

// World-space height below the lens. The ridge falls away behind the last row.
function floor(x: number, d: number) {
  return -.84 - .045*d - .287*x - .27*Math.min(1, Math.max(0, x*.25))
    - .058*Math.sin(.85*x - .7*d) - .04*Math.sin(.36*d + x*.79) - .15*Math.max(d - 13, 0)
}

// Profiles in the centred 16:9 view, with distance, stature and a low knot of hair.
const cast = [
  [.168, 13.24, .989, 1], [.328, 9.5, 1.06, 0], [.395, 14.4, .975, 0],
  [.535, 5.08, 1, 1], [.628, 12.8, .955, 0], [.769, 10.95, 1.031, 1], [.887, 14.9, .98, 0],
]

function coat(seed: number) {
  const g = surface()
  // The shoulders and hem have different centres. The neck projects past the collar.
  function cloth(side: number, rings: number[][], pleats = 0) {
    const n = pleats ? 48 : 14
    for (const [i, [h, w, r, z, x = 0]] of rings.entries()) {
      for (let j = 0; j < n; j++) {
        const a = tau*j/n, twist = Math.sin(h*2 + seed)
        const fold = .55*Math.sin(11*a + twist) + .34*Math.cos(7*a - twist) + .29*Math.cos(17*a)
        const k = 1 + pleats*Math.max(0, 1.28 - h)*fold
        g.add(side*x + w*Math.sin(a)*k, h, z + r*Math.cos(a)*k, 3)
      }
      if (i) g.join(n)
    }
  }
  cloth(0, [
    [-.145,.272,.24,-.026], [.072,.266,.231,-.029], [.31,.25,.207,-.012],
    [.61,.229,.175,-.009], [.76,.201,.156,-.006], [.91,.181,.143,-.004],
    [1.04,.151,.114,-.009], [1.19,.161,.119,-.012], [1.29,.163,.128,-.01],
    [1.372,.168,.111,-.017], [1.398,.183,.103,-.013], [1.424,.17,.091,-.008],
    [1.46,.105,.081,.005], [1.477,.069,.071,.019], [1.491,.073,.068,.025],
    [1.496,.056,.049,.027], [1.576,.061,.064,.067],
  ], .11)
  for (const s of [-1, 1]) {
    const hand = .071 + .041*Math.sin(seed*2 + s)
    cloth(s, [
      [.69,.009,.011,hand+.026,.219], [.735,.016,.046,hand+.012,.218],
      [.795,.023,.047,hand,.212], [.836,.025,.03,hand,.211],
      [.847,.055,.064,hand,.211], [.931,.047,.058,hand*.55,.213],
      [1.083,.044,.052,-.025,.216], [1.119,.054,.059,-.036,.214],
      [1.21,.058,.064,-.033,.202], [1.344,.063,.076,-.013,.174],
      [1.393,.051,.067,-.012,.17], [1.426,.027,.035,-.009,.144], [1.432,.004,.005,0,.138],
    ])
  }
  return g.geometry()
}

function portrait(bun: number) {
  const g = surface(), n = 40
  // Transverse slices, from the chin to the crown. Keep the ridge of the
  // nose narrow enough for the profile to disappear as it turns into view.
  const skull = [
    [.004,.008,.062,.086], [.009,.029,.019,.103], [.026,.047,-.027,.109],
    [.041,.056,-.051,.101], [.05,.058,-.06,.106], [.055,.06,-.064,.102],
    [.061,.061,-.069,.108], [.072,.065,-.077,.102,.004], [.078,.067,-.081,.097,.019],
    [.086,.07,-.086,.095,.037], [.092,.072,-.088,.095,.037],
    [.114,.078,-.097,.097,.017], [.128,.079,-.102,.091,.013,-.011],
    [.141,.079,-.106,.1,.007], [.15,.081,-.109,.104,.003],
    [.166,.083,-.11,.102], [.186,.086,-.107,.098], [.201,.088,-.103,.097],
    [.219,.081,-.09,.086], [.236,.069,-.077,.068], [.25,.05,-.055,.053],
    [.26,.025,-.032,.028], [.263,.001,-.001,.001],
  ]
  for (const [i, [h, w, back, front, nose = 0, socket = 0]] of skull.entries()) {
    for (let j = 0; j < n; j++) {
      const a = tau*j/n, c = Math.cos(a), x = Math.sin(a)
      const ridge = nose*Math.exp(-x*x*22) + socket*Math.exp(-45*(Math.abs(x)-.43)**2)
      const hair = c < -.06 || h > .194 + .012*Math.cos(a*4) || (h > .126 && c < .57)
      const z = (back + front + c*(front - back))*.5 + (c > 0 ? ridge : 0)
      g.add(w*x, h, z, 4, +hair)
    }
    if (i) g.join(n)
  }
  function ellipsoid(x: number, y: number, z: number, w: number, h: number, r: number) {
    for (let i = 0; i <= 10; i++) {
      const a = (i/10 - .5)*3.134
      for (let j = 0; j < 14; j++) {
        const t = tau*j/14
        g.add(x + w*Math.cos(a)*Math.sin(t), y + h*Math.sin(a),
          z + r*Math.cos(a)*Math.cos(t), 4, x === 0 ? 1 : .32)
      }
      if (i) g.join(14)
    }
  }
  for (const s of [-1, 1]) ellipsoid(.075*s,.103,-.001,.013,.03,.019)
  if (bun) ellipsoid(0,.097,-.095,.056,.057,.057)
  return g.geometry()
}

export function strangers(mat: InstanceType<typeof Mesh>['material']) {
  return cast.map(([u,d,scale,bun], i) => {
    const x = (u-.5)*1.6*d, yaw = Math.PI/2 - Math.atan2(x, d)
    const body = new Mesh(coat(i), mat), head = new Mesh(portrait(bun), mat)
    body.position.set(x, floor(x,d), -d)
    body.scale.setScalar(scale)
    body.rotation.y = yaw
    head.scale.setScalar(scale)
    head.position.copy(body.position).add(new Vector3(.068*Math.sin(yaw),1.49,.068*Math.cos(yaw)).multiplyScalar(scale))
    return { body, head }
  })
}

export function turn(people: ReturnType<typeof strangers>, eye: Point, open: number) {
  for (const [i, { body, head }] of people.entries()) {
    const { x, y, z } = head.position
    const yaw = Math.atan2(eye.x - x, eye.z - z)
    const pitch = Math.atan2(y - eye.y, Math.hypot(x - eye.x, z - eye.z))
    head.rotation.set((.452 + .082*Math.sin(i*3.7))*(1-open) + pitch*open,
      body.rotation.y*(1-open) + yaw*open, .046*Math.sin(2*i)*open, 'YXZ')
  }
}

export function grove(tile: boolean) {
  const g = surface()
  let seed = 1147
  const rand = () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296
  const between = (a: number, b: number) => a + rand()*(b-a)
  const angle = new Vector3(), side = new Vector3(), axis = new Vector3()
  function limb(path: Point[], radii: number[], n: number, flex = 0, kind = 0, root = 0) {
    const phase = rand()*tau
    angle.set(0,0,1)
    for (let i = 0; i < path.length; i++) {
      const p = path[i]
      axis.subVectors(path[i+1] ?? p, path[i-1] ?? p).normalize()
      if (Math.abs(angle.dot(axis)) > .99) angle.set(1,0,0)
      side.crossVectors(axis,angle).normalize()
      angle.crossVectors(side,axis)
      for (let j = 0; j < n; j++) {
        const a = tau*j/n
        const r = radii[i]*(1 + .062*Math.sin(j*7.71 + phase) + .036*Math.cos(i*1.3 + j*2.81))
        const c = r*Math.cos(a), s = r*Math.sin(a)
        g.add(p.x + c*angle.x + s*side.x, p.y + c*angle.y + s*side.y,
          p.z + c*angle.z + s*side.z, kind, root + (flex-root)*i/(path.length-1))
      }
      if (i) g.join(n)
    }
  }

  // Give the nearest roots, figures and trunks one continuous shadow on the soil.
  const shade = cast.map(([u,d]) => [(u-.5)*1.6*d,d,.21])
  function branch(base: Point, v: Point, r: number, forks: number, root = 0) {
    const end = base.clone().add(v), span = v.length()
    const a = base.clone().lerp(end,.38), b = base.clone().lerp(end,.72)
    a.y += between(-.12,.15)*span
    b.z += between(-.097,.09)*span
    b.y += between(-.08,.12)*span
    limb([base,a,b,end], [r,.68*r,.43*r,.0009], forks ? 5 : 3, .38, 0, root)
    for (let i = 0; i < forks; i++) {
      const f = rand(), p = i%2 ? a.clone().lerp(b,f) : b.clone().lerp(end,f)
      const twig = new Vector3(v.x*.16, between(-.21,.19)*span, between(-.15,.18)*span)
      branch(p,twig,between(.14,.38)*r,0,.38*((i%2 ? 1 : 2)+f)/3)
    }
  }
  function fir(u: number, d: number, w: number, lean: number) {
    const x = (u-.5)*1.6*d, y = floor(x,d), r = w*1.6*d
    const near = d < 9, far = d > 19
    const path: Point[] = [], radii: number[] = []
    const n = tile ? 9 : far ? 7 : near ? 32 : 15
    const drift = between(-.06,.04), h = 1.1*d - y
    for (let i = 0; i <= n; i++) {
      const t = i/n, a = h*t*t - .53*r
      const b = between(-.049,.049)*r
      path.push(new Vector3(x + lean*a + r*.111*Math.sin(8*t) + b, y+a, -d + drift*a - b))
      radii.push(r*(1 - .32*t*t + .8*Math.exp(-Math.max(0,a)/r*1.65) + between(-.03,.03)))
    }
    limb(path,radii,tile ? 6 : near ? 19 : far ? 6 : 10)
    if (near && d > 3) shade.push([x,d,r])
    if (near && d > 3 && !tile) {
      for (let i = 0; i < 11; i++) {
        const a = rand()*tau, span = between(2,5)*r
        const root: Point[] = [], widths: number[] = []
        for (let j = 0; j <= 5; j++) {
          const s = j/5, t = a + between(-.13,.13), k = span*s
          const xx = x + Math.cos(t)*k, depth = d + Math.sin(t)*k
          root.push(new Vector3(xx,floor(xx,depth) + r*(1.9*Math.exp(-6*s) - .038),-depth))
          widths.push(r*.44*(1.03-s))
        }
        limb(root,widths,6)
      }
    }
    const count = tile ? 3 : far ? 4 : near ? 14 : 8
    for (let i = 0; i < count; i++) {
      const t = n*between(near && d > 3 ? .555 : .36,.9), j = Math.floor(t)
      const p = path[j].clone().lerp(path[j+1], t-j)
      const a = i*2.4 + rand(), length = between(.053,.172)*d
      branch(p, new Vector3(Math.cos(a),between(-.61,.52),Math.sin(a)).multiplyScalar(length),
        Math.min(.032*length, r*between(.048,.104)), tile || far ? 0 : near ? 5 : 2)
    }
  }
  for (const [u,d,r,lean] of [
    [.004,1.42,.068,-.013], [.085,4.9,.025,.069], [.203,10.5,.011,.052],
    [.258,5.92,.019,.042], [.294,8.32,.012,.022], [.437,7.58,.011,.018],
    [.703,5.35,.023,-.014], [.845,6.97,.012,-.036], [1.01,1.84,.054,.004],
    [-.099,7.8,.031,.009], [1.092,7.35,.039,-.033],
  ]) fir(u,d,r,lean)
  // Fade the more tightly packed stands into the mist behind the figures.
  for (let layer = 0; layer < 4; layer++) {
    const count = 22 + layer*13
    for (let i = 0; i < count; i++) {
      const u = (i + rand())*1.57/count - .281
      if (layer === 0 && (cast.some(([f]) => Math.abs(f-u)<.055) || Math.abs(u-.22)<.035)) continue
      const d = 12.5 + layer*7.6 + rand()*6
      fir(u,d, between(.078,.277)/d, between(-.045,.057))
    }
  }

  const nx = tile ? 98 : 303, nz = tile ? 53 : 154
  for (let j = 0; j <= nz; j++) {
    const d = 1.04 + 16.9*(j/nz)**1.58
    for (let i = 0; i <= nx; i++) {
      const x = (i/nx-.5)*(d*2.88 + 1.4)
      let light = 1
      for (const [xx,depth,r] of shade) {
        const dz = depth-d
        if (dz < -.12 || dz > 6.8) continue
        const edge = Math.abs(x-xx-dz*.39) - r - .032*dz
        light = Math.min(light, Math.min(1,Math.max(.029,.31 + edge*7.1)) + .010*dz*dz)
      }
      const rough = .014*Math.sin(11*x + 21*d) + .017*Math.cos(6*x - 8*d)
      g.add(x, floor(x,d) + rough + between(-.017,.018), -d, 1, light)
    }
    if (j) g.join(nx+1,false)
  }

  // Each wet frond has a bowed rachis with staggered, curling leaflets.
  function frond(u: number, d: number, reach: number, rise: number, drop: number, depth: number) {
    const x = (u-.5)*1.6*d, y = floor(x,d)
    const n = tile ? 10 : 20, path: Point[] = [], radii: number[] = []
    for (let i = 0; i <= n; i++) {
      const t = i/n
      const p = new Vector3(x + reach*t, y + rise*t*(2-t) - drop*t*t, -d + t*depth)
      path.push(p)
      radii.push(.0046*(1.1-t))
      if (i < 3 || i === n) continue
      for (const s of [-1, 1]) {
        const span = Math.abs(reach)*(.16+.13*Math.sin(t*3))*(1-t*t)*between(.75,1.07)
        const q = p.clone().lerp(path[i-1],s === 1 ? .04 : .46)
        const dir = new Vector3(Math.sign(reach)*.48 - s*.14, -.04 - .32*s, .75*s)
        const bend = between(.25,.58), curl = between(-.15,.15)
        for (let j = 0; j <= 5; j++) {
          const f = j/5
          const a = q.clone().addScaledVector(dir,f*span)
          a.y -= span*(bend*f*f + curl*f)
          const width = span*.074*Math.sin((f+.05)*2.97)*between(.66,1.2)
          for (const k of [-1, 1]) {
            g.add(a.x + k*width, a.y + k*width*.57, a.z, 2, t + .27*f)
          }
          if (j) g.join(2,false)
        }
      }
    }
    limb(path,radii,4,1,2.25)
  }
  for (const [u,d,reach,rise,drop,depth] of [
    [.028,1.68,.526,.513,.182,.097], [.015,1.62,.37,.423,.231,-.31],
    [.091,1.43,.704,.434,.203,.156], [.098,1.45,.34,.582,.362,-.095],
    [.195,1.37,.567,.38,.171,.026], [.176,1.37,-.397,.363,.187,.013],
    [.242,1.39,.663,.423,.213,.128], [.216,1.43,.31,.412,.233,.218],
  ]) frond(u,d,reach,rise,drop,depth)
  for (let i = 0; i < (tile ? 9 : 34); i++) {
    const u = between(-.22,1.12), d = between(2.4,13), span = between(.23,.58)
    frond(u,d,span*(i%2 ? -1 : 1),span*.91,span*.37,span*between(-.64,.4))
  }
  for (let i = 0; i < (tile ? 105 : 770); i++) {
    const d = between(1.85,14), x = between(-1,1)*d
    const p = new Vector3(x,floor(x,d)-.03,-d)
    const v = new Vector3(between(-.21,.21),between(.034,.235),between(-.21,.21))
    branch(p,v,between(.003,.011),i%3)
  }
  return g.geometry()
}
