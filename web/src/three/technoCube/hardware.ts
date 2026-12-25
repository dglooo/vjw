// Each prototype is welded once on the CPU. All its copies share one draw.
import {
  BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute,
  InstancedMesh, LatheGeometry, Matrix4, RawShaderMaterial, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const black = 0, graphite = 1, alloy = 2, polished = 3, rim = 4, tape = 5, emitter = 6, plasma = 7
type Geometry = InstanceType<typeof BufferGeometry>
type Matrix = InstanceType<typeof Matrix4>
type Material = InstanceType<typeof RawShaderMaterial>

// Local x follows the stock. The cut face of a housing looks along local z.
function stock() {
  const pieces: Geometry[] = []
  function add(g: Geometry, finish: number, x: number, y: number, z: number) {
    if (g.index) g = g.toNonIndexed()
    g.translate(x,y,z)
    g.setAttribute('finish',new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(finish),1))
    pieces.push(g)
  }
  function box(f: number, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0) {
    const g = bevel ? new RoundedBoxGeometry(w,h,d,1,bevel) : new BoxGeometry(w,h,d)
    add(g,f,x,y,z)
  }
  function button(f: number, x: number, y: number, z: number, r: number, depth: number, sides = 12) {
    const g = new CylinderGeometry(r*.91,r,depth,sides).rotateX(Math.PI/2)
    add(g,f,x,y,z)
  }
  function socket(x: number, y: number, z: number, r: number) {
    const n = r>.02 ? 12 : 8
    const lip = [new Vector2(r,0),new Vector2(.78*r,.34*r),new Vector2(.55*r,.09*r)]
    add(new LatheGeometry(lip,n).rotateX(Math.PI/2),polished,x,y,z+.001)
    add(new CircleGeometry(r*.61,n),black,x,y,z+.002)
    add(new CircleGeometry(r*.42,n),emitter,x,y,z+.0025)
  }
  return { box,button,socket,done: () => mergeGeometries(pieces) }
}

const sides = [-1,1]
function mounts() {
  const edges: Matrix[] = [], faces: Matrix[] = [], slides: Matrix[] = [], corners: Matrix[] = [], caps: Matrix[] = []
  const axes = [new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)]
  for (let i=0; i<3; i++) for (const sign of sides) {
    const normal = axes[i].clone().multiplyScalar(sign)
    for (const pair of sides) for (let j=0; j<2; j++) {
      const radial = axes[(i+1+j)%3].clone().multiplyScalar(pair)
      const basis = new Matrix4().makeBasis(new Vector3().crossVectors(radial,normal),radial,normal)
      const seat = basis.clone().multiply(new Matrix4().makeTranslation(0,.94,.94))
      if (j===0) {
        edges.push(seat)
        for (const x of sides) caps.push(seat.clone().multiply(new Matrix4().makeTranslation(.94*x,0,0)))
      }
      faces.push(seat)
      // Orthogonal pairs pass on separate tracks, like two sliding doors.
      slides.push(basis.multiply(new Matrix4().makeTranslation(0,0,j ? .925 : .973)))
    }
  }
  for (const x of sides) for (const y of sides) for (const z of sides) {
    corners.push(new Matrix4().makeTranslation(.94*x,.94*y,.94*z))
  }
  return { edges,faces,slides,corners,caps }
}

function spine() {
  const p = stock()
  p.box(graphite,0,0,0,1.78,.114,.114,.015)
  // An anodised fin and a polished splitter face the inside of the cage.
  for (const d of [-.032,0,.032]) {
    p.box(d ? alloy : tape,0,-.056,d,1.77,.007,.009)
    p.box(d ? alloy : tape,0,d,-.056,1.77,.009,.007)
  }
  return p.done()
}

function bed() {
  const p = stock()
  p.box(black,0,0,.057,1.77,.074,.004)
  for (const side of sides) {
    p.box(polished,0,side*.044,.055,1.77,.022,.017,.005)
    p.box(rim,0,side*.049,.064,1.76,.004,.002)
    p.box(alloy,0,side*.016,.059,1.76,.012,.007)
  }
  for (let i=-2; i<=2; i++) {
    const x = i*.32
    p.box(tape,x,0,.059,.215,.011,.004)
    for (const s of sides) {
      p.box(graphite,x+s*.135,0,.065,.039,.071,.017)
      p.socket(x+s*.135,0,.073,.012)
    }
  }
  for (const s of sides) {
    p.box(alloy,s*.838,0,.058,.085,.119,.031,.007)
    for (let i=-2; i<=2; i++) p.box(graphite,s*.838+i*.012,0,.074,.006,.085,.007)
  }
  return p.done()
}

function cap() {
  const p = stock()
  p.box(graphite,0,0,.061,.121,.121,.021,.007)
  p.button(polished,0,0,.074,.047,.012,8)
  p.button(black,0,0,.079,.038,.009,16)
  p.button(alloy,0,0,.084,.032,.009,16)
  p.socket(0,0,.088,.024)
  for (const a of sides) for (const b of sides) {
    p.button(polished,a*.043,b*.043,.072,.009,.005,6)
    p.button(black,a*.043,b*.043,.075,.004,.003,6)
  }
  return p.done()
}

function crossbar() {
  const p = stock()
  p.box(graphite,0,0,0,1.784,.065,.039,.006)
  p.box(black,0,0,.02,1.77,.032,.006)
  for (const side of sides) {
    p.box(polished,0,side*.025,.02,1.776,.014,.009,.004)
    p.box(rim,0,side*.026,.025,1.755,.004,.002)
    p.box(alloy,side*.85,0,0,.09,.081,.044,.006)
    for (let i=0; i<6; i++) p.box(black,side*(.825+.01*i),0,.023,.004,.053,.004)
  }
  for (let i=-3; i<=3; i++) {
    const x = i*.224
    p.box(tape,x,0,.023,.13,.007,.003)
    p.socket(x-.092,0,.023,.013)
    p.socket(x+.092,0,.023,.013)
  }
  return p.done()
}

function cage() {
  const p = stock()
  p.box(alloy,0,0,0,1.867,.097,.097,.014)
  for (const a of sides) {
    p.box(plasma,0,.04*a,.04*a,1.83,.025,.025)
    p.box(plasma,0,.04*a,-.04*a,1.83,.025,.025)
    p.box(graphite,a*.94,0,0,.134,.134,.134)
    p.box(polished,a*.818,0,0,.048,.116,.116)
    p.socket(a*.94,0,.067,.046)
  }
  for (let i=-3; i<=3; i++) {
    p.box(black,.223*i,0,.049,.203,.049,.007)
    p.box(tape,.223*i,0,.054,.163,.017,.006)
    p.box(tape,.223*i,.05,0,.163,.006,.017)
  }
  return p.done()
}

export function machinery(material: Material) {
  const m = mounts()
  function batch(geometry: Geometry, seats: Matrix[]) {
    const mesh = new InstancedMesh(geometry,material,seats.length)
    seats.forEach((matrix,i) => mesh.setMatrixAt(i,matrix))
    mesh.frustumCulled = false
    return mesh
  }
  const block = stock()
  block.box(graphite,0,0,0,.132,.132,.132,.012)
  const bars = batch(crossbar(),m.slides)
  const cell = cage()
  const rotors = [batch(cell,m.edges),batch(cell,m.edges),batch(cell,m.edges)]
  const parts = [batch(spine(),m.edges),batch(bed(),m.faces),batch(block.done(),m.corners),
    batch(cap(),m.caps),bars,...rotors]
  const offset = new Matrix4(), driven = new Matrix4()
  function move(t: number, flow: number, open: number, bass: number, kick: number) {
    // Each carriage overshoots the opening and parks inside the outer stock.
    offset.makeTranslation(0,.312+.63*open,0)
    m.slides.forEach((basis,i) => bars.setMatrixAt(i,driven.multiplyMatrices(basis,offset)))
    bars.instanceMatrix.needsUpdate = true
    const radius = .263+.173*open+.039*bass-.026*kick
    rotors.forEach((r,i) => {
      const twist = (i===1 ? -1 : 1)*(.29*t+.13*flow+.67*open)
      r.rotation.set(.25*Math.cos(t*.52+i)+i*twist*.43,twist+.14*i,.29*Math.sin(t*.72+i)+i*open*.5)
      r.scale.setScalar(radius * [1,.585,.338][i])
      r.position.set(.05*Math.sin(t*.7),.071+.031*Math.sin(.88*flow)+.035*kick,.044*Math.cos(t*.53))
    })
  }
  return { parts, bars, rotors, move }
}
