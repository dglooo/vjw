// АТЛЕТИКА ЗВУКА · DJ Разряд · the letters as bodies: contours of the artist's own print, how far any point is from them,
// and where every letter hangs. Pure logic, no GL.
import { poster } from '../../scenes/negativeLettering'

export type P2 = readonly [number, number]
export type P3 = readonly [number, number, number]
/** The print: 940 units wide, two rows. x runs from its middle, y from the foot of the row upwards. */
export const HALF = 470, ROWS = ['АТЛЕТИКА', 'ЗВУКА'] as const, SIZE = .0031, DEEP = .2 // m for one unit, m of steel
const PAD = 42, CELL = 2, GRID = [(2 * HALF + 2 * PAD) / CELL, (230 + 2 * PAD) / CELL] as const // texels of one row
export const FIELD = [GRID[0], 2 * GRID[1]] as const
export interface Glyph { row: number; rings: P2[][]; box: readonly [number, number, number, number]; rim: { at: P2; out: P2; ring: number }[] }

/** M, L, H, V, Q and Z are all the pen of the print knows. */
export function trace(path: string, tall: number): P2[][] {
  const rings: P2[][] = []
  let ring: P2[] = [], x = 0, y = 0
  const to = (a: number, b: number) => { x = a; y = b; ring.push([a - HALF, tall - b]) }
  for (const [, pen, rest] of path.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
    const n = rest.match(/-?[\d.]+/g)?.map(Number) ?? []
    if (pen === 'M') rings.push(ring = [])
    if (pen === 'M' || pen === 'L') to(n[0], n[1])
    else if (pen === 'H') to(n[0], y)
    else if (pen === 'V') to(x, n[0])
    else if (pen === 'Q') for (let i = 1, a = x, b = y; i < 9; i++) {
      const t = i / 8, s = 1 - t
      to(s * s * a + 2 * s * t * n[0] + t * t * n[2], s * s * b + 2 * s * t * n[1] + t * t * n[3])
    }
  }
  return rings.map(r => r.filter(([a, b], i) => { const [c, d] = r[(i + 1) % r.length]; return Math.hypot(a - c, b - d) > .01 }))
}
const each = (rings: P2[][], fn: (a: P2, b: P2, ring: number) => void) => rings.forEach((r, k) => r.forEach((a, i) => fn(a, r[(i + 1) % r.length], k)))
/** Signed distance to one letter, in units; inside is negative. */
export function away(g: Pick<Glyph, 'rings'>, x: number, y: number) {
  let best = Infinity, inside = false
  each(g.rings, ([ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy))
    if (ay > y !== by > y && x < ax + dx * (y - ay) / dy) inside = !inside
  })
  return inside ? -best : best
}
export const TALL = ROWS.map(word => poster[word][0]) // how high both words are printed
export const GLYPHS: readonly Glyph[] = ROWS.flatMap((word, row) => {
  const [tall, paths] = poster[word]
  return paths.map(path => {
    const rings = trace(path, tall), all = rings.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]), rim: Glyph['rim'] = []
    each(rings, (a, b, ring) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), n = Math.max(1, Math.round(len / 5))
      let out: P2 = [dy / len, -dx / len]
      if (away({ rings }, (a[0] + b[0]) / 2 + out[0], (a[1] + b[1]) / 2 + out[1]) < 0) out = [-out[0], -out[1]]
      for (let i = 0; i < n; i++) rim.push({ at: [a[0] + dx * (i + .5) / n, a[1] + dy * (i + .5) / n], out, ring })
    })
    return { row, rings, rim, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const }
  })
})
/** Distance to the nearest outline for every texel, the upper word in the lower half. */
export function field() {
  const out = new Float32Array(FIELD[0] * FIELD[1]).fill(PAD)
  for (const g of GLYPHS) {
    const [x0, y0, x1, y1] = g.box, cell = (v: number) => (v + PAD) / CELL
    for (let j = Math.max(0, Math.floor(cell(y0 - PAD))); j < Math.min(GRID[1], cell(y1 + PAD)); j++) for (let i = Math.max(0, Math.floor(cell(x0 - PAD + HALF))); i < Math.min(GRID[0], cell(x1 + PAD + HALF)); i++) {
      const k = (g.row * GRID[1] + j) * GRID[0] + i
      out[k] = Math.min(out[k], away(g, (i + .5) * CELL - PAD - HALF, (j + .5) * CELL - PAD))
    }
  }
  return out
}

/** Where a row stands: its middle, and how far it has turned about the vertical. The upper word is two wings of a gate. */
export interface Row { at: P3; turn: number }
export const wing = (letter: number) => letter > 7 ? 2 : letter > 3 ? 1 : 0
export function rows(open: number, upright: boolean): Row[] {
  const gap = .012 + .53 * open, back = .34 - .5 * open, turn = .46 * open
  return upright // on a tall stage the gate opens upwards, over the head
    ? [{ at: [-.012, 1.03 + 1.36 * open, .34 - .2 * open], turn: .2 * open }, { at: [.012, 1.03 + 1.36 * open, .34 - .2 * open], turn: -.2 * open }, { at: [0, .02, .86], turn: 0 }]
    : [{ at: [-gap, 1.03, back], turn }, { at: [gap, 1.03, back], turn: -turn }, { at: [0, .02, .86], turn: 0 }]
}
/** A letter hangs from its head (or stands on its foot): pitch, turn, up, to the lens. */
export type Sway = Float32Array
export const place = ({ at, turn }: Row, [x, y, z]: P3): P3 => { const c = Math.cos(turn), s = Math.sin(turn); return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c] }
/** A point of a letter (units of the print, z in m) in the room. */
export function stand(letter: number, x: number, y: number, z: number, all: readonly Row[], sway: Sway): P3 {
  const g = GLYPHS[letter], hinge = g.row ? 0 : g.box[3] * SIZE, k = 4 * letter, mid = (g.box[0] + g.box[2]) / 2 * SIZE
  const c = Math.cos(sway[k]), s = Math.sin(sway[k]), q = y * SIZE - hinge, u = q * c - z * s, w = q * s + z * c
  const e = Math.cos(sway[k + 1]), f = Math.sin(sway[k + 1]), r = x * SIZE - mid
  return place(all[wing(letter)], [mid + r * e + w * f, hinge + u + sway[k + 2], -r * f + w * e + sway[k + 3]])
}
/** The place on the outline of a letter that is nearest to (u, v) of its box. */
export function spot(letter: number, u: number, v: number) {
  const { rim, box } = GLYPHS[letter], x = box[0] + u * (box[2] - box[0]), y = box[1] + v * (box[3] - box[1])
  return rim.reduce((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) <= Math.hypot(b.at[0] - x, b.at[1] - y) ? a : b)
}
/** A walk along the edge of a letter, `n` steps of 5 units, away from the place that is nearest to (x, y). */
export function walk(letter: number, x: number, y: number, n: number): P2[] {
  const { rim } = GLYPHS[letter], from = rim.reduce((a, b, i) => Math.hypot(b.at[0] - x, b.at[1] - y) < Math.hypot(rim[a].at[0] - x, rim[a].at[1] - y) ? i : a, 0), ring = rim.filter(p => p.ring === rim[from].ring), at = ring.indexOf(rim[from])
  return Array.from({ length: Math.min(Math.abs(n), ring.length - 2) }, (_, i) => { const { at: p, out } = ring[(at + Math.sign(n) * i + ring.length) % ring.length]; return [p[0] + 1.5 * out[0], p[1] + 1.5 * out[1]] as const })
}
const found = new Map<string, readonly [P2, P2]>()
/** Where a letter comes nearest to its neighbour, at about this height. */
export function bridge(i: number, j: number, height: number): readonly [P2, P2] {
  const level = Math.round(height / 10) * 10, key = `${i} ${j} ${level}`, known = found.get(key) // some thousand pairs of points: looked at once
  if (known) return known
  let best = Infinity, pair: readonly [P2, P2] = [GLYPHS[i].rim[0].at, GLYPHS[j].rim[0].at]
  for (const a of GLYPHS[i].rim) for (const b of GLYPHS[j].rim) {
    const d = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) + .35 * Math.abs((a.at[1] + b.at[1]) / 2 - level)
    if (d < best) [best, pair] = [d, [a.at, b.at]]
  }
  found.set(key, pair)
  return pair
}
