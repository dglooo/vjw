// Original bust loft. Rings run from the crown to the chin, then down
// the neck. Each section is [height, front, back, half-width].
const knots = [
  [.565,-.04,-.04,0], [.55,.105,-.21,.116], [.516,.23,-.33,.211],
  [.45,.323,-.44,.277], [.363,.38,-.518,.325], [.26,.402,-.56,.35],
  [.154,.414,-.565,.356], [.109,.417,-.56,.362], [.062,.403,-.547,.36],
  [.014,.402,-.525,.357], [-.059,.407,-.49,.348], [-.115,.404,-.45,.341],
  [-.162,.417,-.432,.33], [-.216,.426,-.418,.314], [-.252,.423,-.401,.307],
  [-.302,.417,-.383,.288], [-.346,.412,-.371,.261], [-.378,.43,-.368,.246],
  [-.418,.412,-.361,.231], [-.45,.356,-.363,.228], [-.48,.245,-.365,.219],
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
    const orbit = bell((a-.152)/.099), lid = y - .02 - .12*(a-.15)
    x += orbit * (.029*bell((y-.105)/.05) - .084*bell(lid/.069) + .045*bell(lid/.031))
    x += .051*bell((a-.206)/.106)*bell((y+.057)/.083) - .03*bell((a-.222)/.08)*bell((y+.218)/.11)
    tone -= orbit*(.91*bell(lid/.079) - 1.52*bell((lid-.016)/.006))
    // Nose ridge, bulb, alae and nostrils.
    const tip = bell((y+.11)/.048), nostril = bell((a-.051)/.021)*bell((y+.144)/.013)
    x += (.115*bell((y+.071)/.108)+.056*tip)*bell(a/(.044+.034*tip)) + .06*bell((a-.067)/.036)*bell((y+.126)/.033)
    x -= .025*nostril + .016*bell((y+.164)/.015)*bell(a/.043)
    // Cupid's bow, mouth seam, lower lip and chin.
    const lip = y + .252 + .014*bell((a-.112)/.048), mouth = bell((a/.123)**2)
    x += mouth*(.059*bell((lip-.022-.007*bell((a-.038)/.025))/.024) + .054*bell((lip+.029)/.024)
      - .007*bell(lip/.008) - .017*bell((lip+.068)/.019))
    tone *= (1-.92*nostril)*(1-.94*mouth*bell(lip/.008))
  }
  // Turn the meridians under the jaw earlier towards the ears.
  y += .055 * (1-c) * bell((y+.4)/.175)
  return [x,y,z,tone]
}

// Central differences follow the ridges and valleys as the camera turns.
export function bust(tile: boolean) {
  const points: number[] = []
  const step = tile ? 3 : 1
  const rows = 237 / step, cols = 81 / step
  const grid = Array.from({ length: rows + 1 }, (_, i) => {
    const ring = section((i+.1)/(rows+.2) * (knots.length-1))
    return Array.from({ length: cols + 1 }, (_, j) => {
      const u = j/cols
      // Extra meridians at the centre of the face. Curl them over the bone.
      const angle = (2.4*u+1.9*u*u-.44)
        + .14*Math.sin(ring[0]*7 + u*5)*Math.sin(Math.PI*u)
      return vertex(ring, angle)
    })
  })
  for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) {
    const [x,y,z,tone] = grid[i][j]
    const l = grid[i][j-1], r = grid[i][j+1], t = grid[i-1][j], b = grid[i+1][j]
    const dx = r[0]-l[0], dy = r[1]-l[1], dz = r[2]-l[2]
    const sx = b[0]-t[0], sy = b[1]-t[1], sz = b[2]-t[2]
    points.push(x,y,z,0, dy*sz-dz*sy, dz*sx-dx*sz, dx*sy-dy*sx, tone)
  }
  // Delicate arched eyelids meet at the tear duct.
  for (let i = 0; i < 45/step; i++) for (const arch of [-1,1]) {
    const u = i*step/45, z = .072 + u*.163
    const y = .015 + .015*u + arch*.014*Math.sin(Math.PI*u)
    const [x] = vertex([y,.403,-.525,.357],Math.asin(z/.357))
    points.push(x,y,z,3,.2,arch*.7,.56,arch > 0 ? .96 : .32)
  }
  // Three folds of the visible ear, behind the cheek.
  for (let i = 0; i < 117/step; i++) for (let j = 0; j < 9/step; j++) {
    const a = i*step*.054, r = (1-j*step*.1)*(1+.15*Math.sin(a)), z = .352+.027*Math.cos(j*step*1.27)
    points.push(-.083+.067*r*Math.cos(a)-.009*Math.sin(a),-.04+.108*r*Math.sin(a),z,2,
      Math.cos(a),Math.sin(a),.51,z>.35 ? .69 : .07)
  }
  return new Float32Array(points)
}
