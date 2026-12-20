// Original bust loft. Rings run from the crown to the chin, then down
// the neck. Each section is [height, front, back, half-width].
const knots = [
  [.61,-.055,-.055,0], [.592,.082,-.215,.116], [.546,.211,-.337,.211],
  [.466,.31,-.443,.28], [.363,.37,-.512,.326], [.26,.402,-.54,.35],
  [.154,.414,-.542,.356], [.109,.417,-.531,.354], [.062,.403,-.523,.352],
  [.014,.402,-.51,.357], [-.059,.407,-.49,.353], [-.115,.404,-.45,.341],
  [-.162,.417,-.432,.33], [-.216,.426,-.418,.312], [-.252,.423,-.401,.303],
  [-.302,.409,-.383,.282], [-.346,.394,-.371,.253], [-.378,.412,-.368,.236],
  [-.418,.396,-.361,.224], [-.45,.345,-.363,.22], [-.48,.245,-.365,.219],
  [-.52,.181,-.366,.217],
  [-.555,.124,-.37,.217], [-.652,.166,-.4,.261], [-.715,.238,-.447,.36],
  [-.763,.327,-.504,.578], [-.825,.451,-.578,.84], [-.93,.529,-.623,1.002],
  [-1.11,.594,-.651,1.12], [-1.5,.628,-.707,1.19],
]

function section(row: number) {
  const i = Math.floor(row), t = row - i
  return knots[i].map((b, k) => {
    const a = knots[Math.max(0,i-1)][k], c = knots[i+1][k], d = knots[Math.min(i+2,knots.length-1)][k]
    return b + .5 * t * (c-a + t * (2*a-5*b+4*c-d + t * (3*(b-c)+d-a)))
  })
}

const bell = (x: number) => Math.exp(-x*x)
const eyelid = (a: number) => .011 + .14*(a-.15) + .011*((a-.15)/.09)**2
function vertex([y, front, back, width]: number[], angle: number) {
  const c = Math.cos(angle), z = width * Math.sin(angle), a = Math.abs(z)
  let x = (front + back + (front - back)*c) / 2
  let tone = 1
  const neck = 1 / (1 + Math.exp(39*(y+.51)))
  if (y < -.42) {
    x += .036 * neck * Math.cos(angle * 3 + y*2) * bell((y+.64)/.35)
    y += neck * (.055 * bell((a-.62)/.24) - .045 * c)
    x *= 1 + .66 / (1 + Math.exp(18*(y+.78)))
  } else if (c > 0) {
    // Brow, orbit, closed lid, malar arch and hollow below the cheekbone.
    const orbit = bell((a-.152)/.099), lid = y - eyelid(a)
    const brow = y - .092 - .026*bell((a-.196)/.076)
    const malar = bell((a-.21)/.094)*bell((y+.066-.19*(a-.18))/.067)
    x += orbit * (.034*bell(brow/.044) - .092*bell(lid/.073) + .049*bell((lid-.01)/.036))
    x += .067*malar - .047*bell((a-.225)/.078)*bell((y+.197)/.091)
    tone += orbit*(.78*bell((brow-.012)/.02) - .89*bell((lid-.015)/.064)) + .67*malar
    tone *= 1-.82*orbit*bell(lid/.009)
    // Nose ridge, bulb, alae and nostrils.
    const tip = bell((y+.105)/.041), nostril = bell((a-.046)/.022)*bell((y+.139)/.012)
    const bridge = bell(a/(.047+.02*tip))*bell((y+.062)/.131)
    x += .111*bridge + .048*tip*bell(a/.058) + .067*bell((a-.063)/.031)*bell((y+.116)/.032)
    x -= .026*nostril + .026*bell((y+.168)/.025)*bell(a/.059)
    tone += .75*bridge - .54*bell((y+.15)/.028)*bell(a/.09)
    // Cupid's bow, mouth seam, lower lip and chin.
    const lip = y + .252 - .01*bell((a-.121)/.043), mouth = bell((a/.133)**2)
    const upper = lip-.021-.009*bell((a-.036)/.025), lower = lip+.027
    x += mouth*(.047*bell(upper/.022) + .045*bell(lower/.023)
      - .021*bell(lip/.009) - .019*bell((lip+.068)/.024))
    x += .011*bell((a-.025)/.013)*bell((y+.194)/.025)
    tone += mouth*(.7*bell(upper/.011) + 1.15*bell((lower-.007)/.012))
    tone *= (1-.95*nostril)*(1-.99*mouth*bell(lip/.011))
  }
  // Turn the meridians under the jaw earlier towards the ears.
  y += .079 * (1-c) * bell((y+.4)/.175)
  return [x,y,z,tone]
}

// Central differences follow the ridges and valleys as the camera turns.
export function bust(tile: boolean) {
  const points: number[] = []
  const step = tile ? 3 : 1
  const rows = 237 / step, cols = 123 / step
  const grid = Array.from({ length: rows + 1 }, (_, i) => {
    const ring = section((i+.1)/(rows+.2) * (knots.length-1))
    return Array.from({ length: cols + 1 }, (_, j) => {
      const u = j/cols
      // Extra meridians at the centre of the face. Curl them over the bone.
      const angle = (2.48*u+1.84*u*u-.81)
        + .095*Math.sin(ring[0]*7 + u*5)*Math.sin(Math.PI*u)
      return vertex(ring, angle)
    })
  })
  for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) {
    const [x,y,z,tone] = grid[i][j]
    const l = grid[i][j-1], r = grid[i][j+1], t = grid[i-1][j], b = grid[i+1][j]
    const dx = r[0]-l[0], dy = r[1]-l[1], dz = r[2]-l[2]
    const sx = b[0]-t[0], sy = b[1]-t[1], sz = b[2]-t[2]
    // A bright meridian every fourth sweep gives the soft surface a wire edge.
    const line = tile ? 1 : j%4 === 0 ? 1.64 : .78
    points.push(x,y,z,0, dy*sz-dz*sy, dz*sx-dx*sz, dx*sy-dy*sx, tone*line)
  }
  // The lash and the fold above it trace the same curved socket.
  for (let i = 0; i < 72/step; i++) for (const arch of [0,1]) {
    const u = i*step/72, z = .068 + u*.184, arc = Math.sin(Math.PI*u)
    const y = eyelid(z) + .034*arch*arc
    const [x] = vertex([y,.403,-.525,.357],Math.asin(z/.357))
    points.push(x+.012*arc,y,z,3,.5,.26,.6,arc*(arch ? .34 : 1.22))
  }
  // Three folds of the visible ear, behind the cheek.
  for (let i = 0; i < 117/step; i++) for (let j = 0; j < 9/step; j++) {
    const a = i*step*.054, r = (1-j*step*.1)*(1+.24*Math.sin(a)), z = .35+.024*Math.cos(j*step*1.27)
    points.push(-.079+.06*r*Math.cos(a)-.021*Math.sin(a),-.06+.108*r*Math.sin(a),z,2,
      Math.cos(a),Math.sin(a),.51,z>.35 ? .58 : .07)
  }
  return new Float32Array(points)
}
