// ПОДО ЛЬДОМ · a broken plate of ice: polished faces, a rough side, a chipped band around both faces. Pure geometry, no GL calls.
import { ShapeUtils, Vector2 } from 'three'

export type P2 = readonly [number, number]
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Broken lines between random heights: they fold the surface into facets. Closed after `n` steps. */
const jag = (x: number, n: number, seed: number) => {
  const i = Math.floor(x), h = (k: number) => hash(((k % n) + n) % n * 12.9 + seed * 78.2)
  return mix(h(i), h(i + 1), x - i)
}

/** `outline` runs around the front face in metres. `rim` is 0 on a polished face and 1 where the ice has broken. */
export function plate(outline: readonly P2[], thick: number, seed: number, step = .1, chip = .17) {
  const area = outline.reduce((a, [x, y], i) => { const [u, v] = outline[(i + 1) % outline.length]; return a + x * v - u * y }, 0)
  const line = area > 0 ? outline : [...outline].reverse(), walk: P2[] = []
  line.forEach(([x, y], i) => {
    const [u, v] = line[(i + 1) % line.length], n = Math.max(2, Math.ceil(Math.hypot(u - x, v - y) / step))
    for (let k = 0; k < n; k++) walk.push([mix(x, u, k / n), mix(y, v, k / n)])
  })
  const N = walk.length, out = walk.map((_, i): P2 => {
    const [a, b] = walk[(i + N - 2) % N], [c, d] = walk[(i + 2) % N], l = Math.hypot(c - a, d - b) || 1
    return [(d - b) / l, (a - c) / l]
  })
  const position: number[] = [], rim: number[] = [], index: number[] = []
  const wide = Math.max(3, Math.round(N / 9)), fine = Math.max(5, Math.round(N / 3))
  // Large bites out of the edge, small ones in them. Every row across the side has its own.
  const bite = (i: number, row: number) => chip * (.95 * jag(i / N * wide, wide, seed) ** 2 + .5 * jag(i / N * fine, fine, seed + 3 + .37 * row) + .22 * hash(i * 3.7 + row * 17.1 + seed) - .3)
  const band = (i: number, back: number) => chip * (.16 + 1.25 * jag(i / N * wide * 2, wide * 2, seed + 7 + back) ** 2 + .3 * hash(i * 1.9 + seed + back)), lip = (i: number, back: number) => Math.min(.3 * thick, chip * (.12 + .62 * jag(i / N * fine, fine, seed + 11 + back)))
  const ring = (inset: (i: number) => number, z: (i: number) => number, rough: number) => {
    for (let i = 0; i < N; i++) {
      const k = inset(i)
      const along = rough === 1 ? step * 1.1 * (hash(i * 9.7 + position.length * .013 + seed) - .5) : 0 // no even rows of teeth
      position.push(walk[i][0] - out[i][0] * k - out[i][1] * along, walk[i][1] - out[i][1] * k + out[i][0] * along, z(i))
      rim.push(rough)
    }
  }
  const rows = Math.max(2, Math.round(thick / (1.5 * step)))
  ring(i => bite(i, 0) + band(i, 0), () => 0, 0)
  ring(i => bite(i, 0) + band(i, 0) * (.3 + .4 * hash(i * 5.1 + seed)), i => -lip(i, 0) * (.2 + .4 * hash(i * 2.3 + seed)), .6)
  for (let r = 0; r <= rows; r++) ring(i => bite(i, r), i => mix(-lip(i, 0), lip(i, 5) - thick, Math.min(1, Math.max(0, (r + (r % rows ? .7 * (hash(i * 7.7 + r * 3.1 + seed) - .5) : 0)) / rows))), 1)
  ring(i => bite(i, rows) + band(i, 5) * (.3 + .4 * hash(i * 4.3 + seed)), i => lip(i, 5) * (.2 + .4 * hash(i * 6.1 + seed)) - thick, .6)
  ring(i => bite(i, rows) + band(i, 5), () => -thick, 0)
  const rings = rows + 5
  for (let r = 0; r + 1 < rings; r++) for (let i = 0; i < N; i++) {
    const a = r * N + i, b = r * N + (i + 1) % N, c = a + N, d = b + N
    if ((i + r) % 2) index.push(a, c, b, b, c, d)
    else index.push(a, c, d, a, d, b)
  }
  for (const [r, back] of [[0, false], [rings - 1, true]] as const) {
    const face = Array.from({ length: N }, (_, i) => new Vector2(position[3 * (r * N + i)], position[3 * (r * N + i) + 1]))
    for (const [a, b, c] of ShapeUtils.triangulateShape(face, [])) index.push(r * N + a, r * N + (back ? c : b), r * N + (back ? b : c))
  }
  return { position: new Float32Array(position), rim: new Float32Array(rim), index: new Uint32Array(index) }
}
