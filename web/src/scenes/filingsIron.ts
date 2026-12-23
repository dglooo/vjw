// The electromagnet, its chains and the hall, as one indexed mesh. Seven floats per vertex: position, normal, material.
// Materials: 0 worn plate, 1 copper winding, 2 chain, 3 hall steel, 4 hall window, 5 handrail.
type Vec = readonly [number, number, number]

export function filingsIron() {
  const vertices: number[] = [], indices: number[] = []
  const put = (p: Vec, n: Vec, m: number) => vertices.push(...p, ...n, m) / 7 - 1
  const strip = (rows: number, cols: number, at: (i: number, j: number) => [Vec, Vec], m: number) => {
    const base = vertices.length / 7
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) put(...at(i, j), m)
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = base + i * (cols + 1) + j, b = a + cols + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  // Each step of the profile keeps its own normal, so the turned edges stay crisp.
  const lathe = (profile: readonly (readonly [number, number])[], sides: number, m: number, cx = 0, cz = 0) => {
    for (let k = 1; k < profile.length; k++) {
      const [r0, y0] = profile[k - 1], [r1, y1] = profile[k], d = Math.hypot(r1 - r0, y1 - y0)
      strip(1, sides, (i, j) => {
        const a = 2 * Math.PI * j / sides, s = Math.sin(a), c = Math.cos(a), r = i ? r1 : r0, nr = (y1 - y0) / d
        return [[cx + r * s, i ? y1 : y0, cz + r * c], [nr * s, (r0 - r1) / d, nr * c]]
      }, m)
    }
  }
  const box = ([x, y, z]: Vec, [w, h, l]: Vec, m: number, yaw = 0, roll = 0) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll)
    const turn = ([a, b, c]: Vec): Vec => {
      const u = a * cr - b * sr, v = a * sr + b * cr
      return [u * cy + c * sy, v, c * cy - u * sy]
    }
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const at = (p: number, q: number): Vec => {
        const v = [0, 0, 0]
        v[axis] = side
        v[(axis + 1) % 3] = p
        v[(axis + 2) % 3] = q
        return [v[0] * w, v[1] * h, v[2] * l]
      }
      const n = turn(at(0, 0).map(Math.sign) as unknown as Vec)
      strip(1, 1, (i, j) => {
        const [a, b, c] = turn(at(2 * i - 1, 2 * j - 1))
        return [[x + a, y + b, z + c], n]
      }, m)
    }
  }
  // A chain hangs from `foot` along `dir`. Every other link is turned a quarter.
  const chain = (foot: Vec, dir: Vec, links: number, twist: number) => {
    const long = .155, bend = .135, bar = .060, pitch = 2 * (long + bend - bar), arc = Math.PI * bend, lap = 4 * long + 2 * arc
    const side: Vec = [Math.cos(twist), 0, Math.sin(twist)]
    const deep: Vec = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
    for (let k = 0; k < links; k++) {
      const [u, w] = k % 2 ? [deep, side] : [side, deep], h = pitch * k
      strip(28, 9, (i, j) => {
        let s = i / 28 * lap, x: number, y: number, nx: number, ny: number
        const half = s >= lap / 2
        if (half) s -= lap / 2
        if (s < 2 * long) [x, y, nx, ny] = [bend, s - long, 1, 0]
        else {
          const a = (s - 2 * long) / bend
          ;[x, y, nx, ny] = [bend * Math.cos(a), long + bend * Math.sin(a), Math.cos(a), Math.sin(a)]
        }
        if (half) [x, y, nx, ny] = [-x, -y, -nx, -ny]
        const a = 2 * Math.PI * j / 9, c = Math.cos(a), o = Math.sin(a)
        const n = [0, 1, 2].map(q => c * (nx * u[q] + ny * dir[q]) + o * w[q]) as unknown as Vec
        return [[0, 1, 2].map(q => foot[q] + dir[q] * (h + y) + u[q] * x + bar * n[q]) as unknown as Vec, n]
      }, 2)
    }
  }

  lathe([[0, 0], [2.70, 0], [2.84, .035], [2.90, .08], [2.90, .19], [2.86, .22], [2.05, .22]], 96, 0)
  lathe([[2.12, .22], [2.12, .50]], 48, 0)
  lathe([[2.05, .50], [2.90, .50], [2.95, .52], [2.95, .585], [2.89, .60], [2.89, .80], [2.84, .84], [1.3, .90], [1.2, 1.12], [0, 1.12]], 96, 0)
  const ring = (n: number, r: number, phase: number, each: (x: number, z: number, a: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + phase) / n
      each(r * Math.sin(a), r * Math.cos(a), a)
    }
  }
  ring(26, 2.52, 0, (x, z) => lathe([[.225, .22], [.225, .50]], 14, 1, x, z))
  ring(26, 2.66, .5, (x, z) => lathe([[.03, .22], [.03, .50]], 6, 0, x, z))
  for (const a of [-2.1, -.47, .58, 2.2]) {
    const x = 2.93 * Math.sin(a), z = 2.93 * Math.cos(a)
    box([x, .43, z], [.12, .39, .045], 0, a)
    box([x, .70, z], [.25, .135, .05], 0, a)
    for (const y of [.10, .70]) for (const roll of [.2, .985]) box([x * 1.022, y, z * 1.022], [.042, .042, .03], 2, a, roll)
  }
  for (const a of [-2.7, -1.36, -.42, .42, 1.36, 2.7]) {
    const x = 2.66 * Math.sin(a), z = 2.66 * Math.cos(a), lean = Math.hypot(.48, 1)
    box([x, .90, z], [.17, .11, .05], 0, a)
    chain([x, 1.06, z], [-Math.sin(a) * .48 / lean, 1 / lean, -Math.cos(a) * .48 / lean], 13, a + .6)
  }

  // Two walls of the foundry run away from the audience: columns, crane rails, windows and walkways.
  for (const side of [-1, 1]) {
    const at = (x: number) => side * x
    for (let k = 0; k < 5; k++) {
      const z = 1.2 - 2.9 * k
      for (const f of [-.24, .24]) box([at(7.6), 3, z + f], [.2, 7, .045], 3)
      box([at(7.72), 3, z], [.05, 7, .24], 3)
      box([at(7.05), 4.25, z], [.42, .06, .06], 3, 0, side * .75)
      for (let y = -1.2; y < 9; y += 1.3) box([at(7.62), y, z], [.1, .05, .27], 3)
      for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if (k % 3 !== (side < 0 ? 0 : 1))
        box([at(7.9), 1.3 + j * .42 + (k % 2 ? 0 : 1.6), z - 1.45 + (i - 1.5) * .6], [.02, .18, .27], 4)
    }
    for (const [y, x] of [[4.7, 7.15], [7.4, 7.4]]) {
      for (const f of [-.3, .3]) box([at(x), y + f, -4.5], [.16, .045, 7], 3)
      box([at(x), y, -4.5], [.03, .3, 7], 3)
    }
    // Walkways with handrails on the levels a crane driver would use.
    for (const [y, x] of side < 0 ? [[2.35, 6.75], [-.35, 6.9]] : [[1.15, 6.7], [3.3, 7]]) {
      box([at(x + .3), y, -4.5], [.42, .05, 7], 3)
      box([at(x - .1), y - .12, -4.5], [.03, .14, 7], 3)
      for (const h of [.34, .64]) box([at(x - .1), y + h, -4.5], [.017, .017, 7], 5)
      for (let z = 2.4; z > -11.5; z -= .9) box([at(x - .1), y + .33, z], [.015, .33, .015], 5)
    }
    for (let z = 1; z > -10; z -= 5.8) box([at(7.5), 2.3, z - 1.4], [.05, 4.6, .05], 3, Math.PI / 2, .62)
  }
  // A blower housing on the right breaks the mirror.
  for (const [r, z, w] of [[.95, -2.6, .42], [1.03, -2.2, .06], [1.03, -3, .06]])
    strip(1, 30, (i, j) => {
      const a = Math.PI * 1.25 * j / 30 - .3, c = Math.cos(a), s = Math.sin(a)
      return [[6.75 + r * c, -.75 + r * s, z + (i ? w : -w)], [c, s, 0]]
    }, 3)
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }
}
