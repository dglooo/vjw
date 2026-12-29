// ДОМИНО · draw the rails in floor coordinates, then lay the hinges at equal arc length.
import { CubicBezierCurve, CurvePath, Vector2 } from 'three'
import type { Density } from '../scenes/density'

export const width = .59, height = 1.04, depth = .093
const rails = [
  // Main S, from the foreground through the two turns.
  [-8.4, 12.31, -3, 9.08, -.64, 7.62, 4.6, 4.75, 7.06, 3.41, 7.18, .79, 5.24, -.69,
    3, -2.5, -1, -3.4, -5.3, -4.76, -8.5, -5.72, -10.6, -8.45, -7.56, -11.32,
    -4.6, -14.68, .4, -19, 4, -22.1],
  // Interleaved snare and kick lanes. The free ends turn away from the centre.
  [-4.6, -6.98, -1, -9.64, 2.6, -12.3, 6.2, -14.96,
    9.55, -17.43, 12.71, -12.77, 8.51, -10.12, 5.87, -8.45, 3.23, -6.78, .59, -5.11],
  [3.56, 1.65, 1.26, 3.24, -1.04, 4.84, -3.34, 6.43,
    -6.23, 8.43, -7.75, 4.71, -5.45, 3, -3.94, 1.88, -2.43, .76, -.92, -.36],
  [5.57, -2.16, 10, -5.77, 14, -9.03, 18, -12.29],
  [-5.25, -1.54, -7.77, .34, -10.29, 2.22, -12.81, 4.10],
  [-14, -9.5, -9.8, -13.3, -5.6, -17.1, -1.4, -20.9],
  [1.4, 11.08, 4.72, 8.46, 8.04, 5.84, 11.36, 3.22],
]

function rail(points: number[]) {
  const path = new CurvePath()
  const point = (i: number) => new Vector2(points[i], points[i + 1])
  for (let i = 0; i + 7 < points.length; i += 6) {
    path.add(new CubicBezierCurve(point(i), point(i + 2), point(i + 4), point(i + 6)))
  }
  const count = Math.round(path.getLength() / .377)
  return Array.from({ length: count }, (_, i) => {
    const p = path.getPoint(i / count), t = path.getTangent(i / count)
    return [p.x, p.y, t.x, t.y]
  })
}

const ease = (x: number) => {
  const u = Math.max(0, Math.min(x, 1))
  return u * u * (3 - 2 * u)
}

export function dominoField() {
  const rows = rails.map(rail)
  // Skew the first bank into the bend. Neighbouring faces still overlap
  // across the lane, while the lens can see the full lacquered back.
  for (const pin of rows[0]) {
    const yaw = Math.atan2(pin[3], pin[2]) - .79 * ease((pin[1] - 3.1) / 2.6)
    pin[2] = Math.cos(yaw)
    pin[3] = Math.sin(yaw)
  }
  const roots = new Float32Array(rows.flat(2)), lean = new Float32Array(roots.length / 4)
  const gap = lean.slice(), stop = lean.slice().fill(Math.PI / 2)
  // Distance to the next hinge plane, reduced by the inner corner on curved runs.
  let n = 0
  for (const row of rows) {
    for (let j = 0; j < row.length - 1; j++) {
      const [x, z, u, v] = row[j], [a, b, c, d] = row[j + 1]
      gap[n] = (a - x) * c + (b - z) * d - width * .5 * Math.abs(u * d - v * c)
      // Do not tuck the lower back edge under the preceding hinge.
      stop[n + 1] = Math.acos(depth / gap[n])
      n++
    }
    n++
  }

  const waves: { row: number; at: number; span: number }[] = []
  let travel = 107, kick = false, snare = false, lo = 0, hi = 0, lift = 0
  let lowRail = 0, highRail = 0

  function update(m: Density, dt: number, force: number) {
    if (m.reset) {
      kick = snare = false
      lo = hi = lift = 0
    }
    const k = m.kick > .25 || (kick && m.kick > .09)
    const s = m.snare > .27 || (snare && m.snare > .11)
    const bass = Math.min(1, force * (.8 * m.sub + .4 * m.reese))
    if (k && !kick && force > 0) {
      lo = m.kick * force
      waves.push({ row: [2, 4, 2, 6][lowRail++ % 4], at: 0, span: (17 + 12 * bass) * force })
    }
    if (s && !snare && force > 0) {
      hi = m.snare * force
      waves.push({ row: [1, 3][highRail++ % 2], at: 0, span: (13 + 8 * bass) * force })
    }
    kick = k
    snare = s
    lo *= Math.exp(-dt * 6)
    hi *= Math.exp(-dt * 9)
    lift += (m.hats * force - lift) * (1 - Math.exp(-dt * 37))
    travel = (travel + dt * (2.2 + 17 * bass + 29 * lo + 17 * hi + 9 * m.density * force)) % 130
    for (let w = waves.length - 1; w >= 0; w--) {
      const wave = waves[w]
      wave.at += dt * (25 + 19 * bass + (wave.row % 2 ? 14 + 23 * hi : 21 * lo))
      if (wave.at - wave.span >= rows[wave.row].length) waves.splice(w, 1)
    }

    let end = 0
    for (const [r, row] of rows.entries()) {
      end += row.length
      let next = 0
      for (let j = row.length - 1; j >= 0; j--) {
        const i = end - row.length + j
        let a = .038 * lift * (.5 + .5 * Math.cos(2.3 * j + travel * (10 * Math.PI / 130)))
        if (r === 0) {
          const d = (travel - j + 260) % 130
          const ripple = ease(Math.abs(d - 54) / 17)
          const returnLift = .42 * ease((row[j][1] - 1.8) / 3.4)
          a = Math.max(a, Math.min(1.34 * ease(d / 3), (.46 + (.88 - returnLift) * ripple)) * ease((113 - d) / 12))
        } else {
          if (r === 5) a = Math.max(a, ease((j + 3) / 8) * (1 + .28 * Math.cos((8 * Math.PI / 130) * (travel - j))))
          for (const wave of waves) if (wave.row === r) {
            const d = wave.at - j
            a = Math.max(a, 1.31 * ease(d / 3) * ease((wave.span - d) / 7))
          }
        }
        // Work backwards from the leader. Each tip can advance only until it
        // touches the next back. The leading bottom edge remains on the floor.
        const reach = j === row.length - 1 ? 0 : next + Math.asin((gap[i] * Math.cos(next) - depth) / height)
        next = lean[i] = Math.min(a, reach, stop[i])
      }
    }
  }

  return { roots, lean, update }
}
