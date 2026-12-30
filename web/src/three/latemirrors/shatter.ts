// ОПОЗДАВШИЕ ЗЕРКАЛА · how a mirror breaks: rays run from the blow to the frame, chords join them. Pure logic, no GL.
export type P2 = readonly [x: number, y: number]
export interface Piece { ring: readonly P2[]; border: readonly boolean[]; heart: P2; size: number; seed: number }

/** 0..1, the same for the same number. */
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453
  return x - Math.floor(x)
}
interface Shape { ring: P2[]; border: boolean[] }
/** The part of a convex shape on the left side of the line from a to b. An edge keeps its mark, the cut is no border. */
function half({ ring, border }: Shape, a: P2, b: P2): Shape {
  const side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), out: Shape = { ring: [], border: [] }
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], s = side(p), t = side(q)
    if (s >= 0) {
      out.ring.push(p)
      out.border.push(border[i])
    }
    if (s >= 0 === t >= 0) return
    const k = s / (s - t)
    out.ring.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k])
    out.border.push(s < 0 && border[i])
  })
  return out
}
export const area = (ring: readonly P2[]) => ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length][1] - p[1] * ring[(i + 1) % ring.length][0], 0) / 2

/** The pieces of a sheet of 1 × 1 that was hit at `blow`. `tall`: how much taller than wide it stands, so that the rays spread evenly. `first`: how far from the blow the first chords lie. */
export function shatter(seed: number, blow: P2, rays: number, chords: number, tall = 1, first = .16): Piece[] {
  const sheet: Shape = { ring: [[0, 0], [1, 0], [1, 1], [0, 1]], border: [true, true, true, true] }, h = (n: number) => hash(seed * 31.7 + n)
  const way = (k: number): P2 => {
    const a = (k % rays + .62 * h(k % rays)) / rays * 2 * Math.PI
    return [Math.cos(a), Math.sin(a) / tall]
  }
  const pieces: Piece[] = []
  for (let k = 0; k < rays; k++) {
    const a = way(k), b = way(k + 1), end = (d: P2, s: number): P2 => [blow[0] + d[0] * s, blow[1] + d[1] * s]
    let rest = half(half(sheet, blow, end(a, 1)), end(b, 1), blow)
    for (let j = 0; j <= chords; j++) {
      // The rings lie closer together near the blow, and no two sectors break at the same distance.
      const at = first * 2.1 ** j, from = end(a, at * (.75 + .5 * h(10 * k + j))), to = end(b, at * (.75 + .5 * h(10 * k + j + 5)))
      const near = j < chords ? half(rest, from, to) : rest
      if (j < chords) rest = half(rest, to, from)
      if (near.ring.length < 3 || area(near.ring) < 1e-5) continue
      const n = near.ring.length, heart: P2 = [near.ring.reduce((s, p) => s + p[0], 0) / n, near.ring.reduce((s, p) => s + p[1], 0) / n]
      pieces.push({ ...near, heart, size: Math.sqrt(area(near.ring)), seed: h(100 + 10 * k + j) })
    }
  }
  return pieces
}

/** Every piece as a small prism. `at`: x, y of the sheet and the side of it (±.5); `out`: its normal; `cell`: the middle of the piece, its size, its number; `id`: mirror, face (0 front, 1 back, 2 cut), 1 on the frame, 0 on the outline to 1 in the middle. */
export function prisms(sheets: readonly Piece[][]) {
  const at: number[] = [], out: number[] = [], cell: number[] = [], id: number[] = []
  sheets.forEach((pieces, m) => pieces.forEach(({ ring, border, heart, size, seed }) => ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], edge = +border[i], nx = q[1] - p[1], ny = p[0] - q[0], len = Math.hypot(nx, ny) || 1
    const put = (x: P2, z: number, n: readonly number[], face: number, rim: number) => {
      at.push(x[0], x[1], z)
      out.push(...n)
      cell.push(heart[0], heart[1], size, seed)
      id.push(m, face, edge, rim)
    }
    for (const [z, n, face] of [[.5, [0, 0, 1], 0], [-.5, [0, 0, -1], 1]] as const) for (const [x, rim] of [[p, 0], [q, 0], [heart, 1]] as const) put(x, z, n, face, rim)
    for (const [x, z] of [[p, -.5], [q, -.5], [q, .5], [p, -.5], [q, .5], [p, .5]] as const) put(x, z, [nx / len, ny / len, 0], 2, 0)
  })))
  return { at: new Float32Array(at), out: new Float32Array(out), cell: new Float32Array(cell), id: new Float32Array(id) }
}
