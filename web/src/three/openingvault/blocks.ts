// СВОД · the masonry. Every stone is one mitred bar between two points of a plan, cut at `d` (across) and `z` (along the axis, + is towards us). Pure numbers, no GL.
// A star of tip radius 1 is two squares turned by 45°. Moving its outline outwards by d moves the tips by d·√2, so a ring needs no corners of its own.
export const PITCH = 1.35, TIERS = 16, FULL = 7 // tiers with all their stones; the ones behind them are too small to show any
export const RINGS = [1, 1.06, 1.078, 1.096, 1.114, 1.14], RIBS = [2.62]
const { PI, cos, sin, SQRT2 } = Math, NOTCH = SQRT2 / (cos(PI / 8) + sin(PI / 8))
const hash = (n: number) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

/** Cells of the honeycomb in one eighth of the plan: angle in degrees from the tip, distance, size, height. */
const CELLS = [[22.5, 1.2, .19, .42], [11.2, 1.4, .1, .3], [-11.2, 1.4, .1, .3], [22.5, 1.72, .3, .92], [10.6, 1.76, .13, .5], [-10.6, 1.76, .13, .5], [7, 2.2, .25, 1.05], [-7, 2.2, .25, 1.05], [22.5, 2.42, .36, 1.12], [13.6, 2.78, .26, 1], [-13.6, 2.78, .26, 1], [0, 2.75, .28, .9]] as const
/** Rows of corbels that run along the axis: angle, distance of the first one, arm, how far they come towards us. */
const ROWS = [[0, 1.42, .27, 1.22], [13.6, 1.42, .26, 1.16], [-13.6, 1.42, .26, 1.16], [15.4, 2, .42, 1.26], [-15.4, 2, .42, 1.26]] as const

export function blocks() {
  const line: number[] = [], mitre: number[] = [], cut: number[] = [], mark: number[] = []
  let seed = 0
  // mark: tier, ring of the star (or -1 - occlusion), the way its shutter slides, seed
  const bar = (a: readonly number[], m: readonly number[], c: readonly number[], tier: number, kind: number, way: number) => {
    line.push(...a)
    mitre.push(...m)
    cut.push(...c)
    mark.push(tier, kind, way, hash(++seed))
  }
  for (let tier = 0; tier < TIERS; tier++) {
    const near = tier < FULL
    for (let s = 0; s < 8; s++) {
      const way = s * PI / 4
      for (let k = 0; k < RINGS.length + (near ? RIBS.length : 0); k++) for (const side of [-1, 1]) {
        const n = way + side * PI / 8, rib = k >= RINGS.length, z = rib ? 0 : k * .022
        bar([0, 0, 0, 0], [SQRT2 * cos(way), SQRT2 * sin(way), NOTCH * cos(n), NOTCH * sin(n)], rib ? [0, .06, -.1, .16] : [0, .15, z - (k ? .05 : .11), z + .02], tier, k, way)
      }
      for (const [i, [angle, r, size, tall]] of CELLS.entries()) {
        if (!near && i) break
        const a = way + angle * PI / 180, floors = near ? 6 : 2
        for (let j = 0; j < floors; j++) {
          // A cell narrows storey by storey away from us; every storey is laid a little out of true.
          const q = 1 + .09 * (hash(j + 7 * i + 31 * s) - .5), o = size * q, w = size * (.62 - .46 * j / floors + .08 * hash(j * 3 + i)), turn = a + .1 * (hash(j * 5 + i + s) - .5)
          const c = [r * cos(a) + .012 * (hash(j + i) - .5), r * sin(a) + .012 * (hash(j - i) - .5)], z = -.08 + tall * j / floors
          for (let e = 0; e < 6; e++) {
            const p = turn + e * PI / 3, n = p + PI / 3, m = 1 / cos(PI / 6)
            bar([c[0] + o * m * cos(p), c[1] + o * m * sin(p), c[0] + o * m * cos(n), c[1] + o * m * sin(n)], [m * cos(p), m * sin(p), m * cos(n), m * sin(n)], [-w, 0, z, z + tall / floors * (.72 + .2 * hash(e + j))], tier, -1 - .8 * (1 - j / (floors - 1 || 1)), a)
          }
        }
      }
      const rows: (readonly [number, number, number, number])[] = [...ROWS]
      for (let i = 0; i < 10; i++) { // splinters that hang close round the star
        const h = (n: number) => hash(n + 17 * i + 5 * s), angle = 45 * ((i + h(1)) / 10 - .5), fold = Math.abs(angle) * PI / 180
        rows.push([angle, 1.3 / (cos(fold) + sin(fold)) + .5 * h(2) * h(3), .05 + .06 * h(4), .16 + .3 * h(5)])
      }
      if (near) for (const [i, [angle, r, arm, far]] of rows.entries()) {
        const a = way + angle * PI / 180 + (i < ROWS.length ? -.5 * Math.sign(angle) : .9 * (hash(i + s) - .5)), at0 = way + angle * PI / 180, count = Math.round(far / .068)
        for (let j = 0; j < count; j++) {
          const h = (n: number) => hash(n + 13 * j + 101 * i + 7 * s), out = r + .16 * j / count + .03 * (j % 3) + (i < ROWS.length ? .1 : .05) * (h(1) - .5), z = .06 + far * j / count
          for (const side of [-1, 1]) {
            const open = (.92 + .16 * (h(2) - .5)) * side, e = a + open, n = e - side * PI / 2, long = arm * (.7 + .7 * h(3 + side)), at = [out * cos(at0), out * sin(at0)]
            const m = 1 / sin(Math.abs(open))
            bar([...at, at[0] + long * cos(e), at[1] + long * sin(e)], [m * cos(a), m * sin(a), cos(n), sin(n)], [0, .1 + .07 * h(5), z, z + .05 + .012 * h(6)], tier, -1 - .25 * h(7), a)
          }
        }
      }
    }
  }
  return { line: new Float32Array(line), mitre: new Float32Array(mitre), cut: new Float32Array(cut), mark: new Float32Array(mark), count: mark.length / 4 }
}

/** One bar: eight faces along it, four of them bevels, and two ends. Position: which d, which z, which end. Bevel: how far that corner is cut on each axis, and the kind of face. */
export function bar() {
  const ring = [[0, 1, 0, 1], [0, 1, 1, 0], [1, 1, 1, 0], [1, 1, 0, 1], [1, 0, 0, 1], [1, 0, 1, 0], [0, 0, 1, 0], [0, 0, 0, 1]], position: number[] = [], bevel: number[] = [], index: number[] = []
  const put = (i: number, end: number, kind: number) => {
    const [d, z, bd, bz] = ring[i % 8]
    position.push(d, z, end)
    bevel.push(bd, bz, kind)
  }
  for (let f = 0; f < 8; f++) {
    const o = position.length / 3
    for (const [i, end] of [[f, 0], [f + 1, 0], [f + 1, 1], [f, 1]]) put(i, end, f % 2 ? 0 : 1)
    index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  for (const end of [0, 1]) {
    const o = position.length / 3
    for (let i = 0; i < 8; i++) put(i, end, 2)
    for (let i = 1; i < 7; i++) index.push(o, o + i, o + i + 1)
  }
  return { position: new Float32Array(position), bevel: new Float32Array(bevel), index }
}
