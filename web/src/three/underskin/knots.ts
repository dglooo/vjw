// ПОД КОЖЕЙ · what holds the sheet: ten knots between two pines, or the hands of the wind once it is torn off.
import { cells, KNOTS, SHEET } from './cloth'

type Floats = Float32Array<ArrayBuffer>
/** Twelve holds: x, y, z and strength in the world; column, row, reach and gather on the sheet. */
export interface Hands { knots: Floats; ties: Floats }
export type P3 = readonly [number, number, number]
export type Wind = readonly [number, number, number, number]

const X = SHEET[0] / 2 * .985
/** u, v on the sheet and the place of the knot. There is more cloth than room between two knots, so it falls in swags. */
export const TIED = [
  [.008, .985, -X, 11.5], [.004, .62, -X, 7.9], [.004, .3, -X, 4.7], [.01, .015, -X, 1.75],
  [.992, .985, X, 11.7], [.996, .66, X, 8.2], [.996, .33, X, 4.9], [.99, .015, X, 1.6],
  [.33, .992, -3.05, 11.75], [.7, .992, 3.45, 11.6],
] as const
export function hands(): Hands {
  return { knots: new Float32Array(4 * KNOTS), ties: new Float32Array(4 * KNOTS) }
}
/** Tied to the pines. `hold` 0 … 1 pulls it tight, `give` lets the ropes follow the pressure, m. */
export function hang(out: Hands, tile: boolean, hold: number, give = 0) {
  const [w, h] = cells(tile)
  out.knots.fill(0)
  TIED.forEach(([u, v, x, y], i) => {
    const top = i > 7
    out.knots.set([x * (1 - .012 * give), y - (top ? .16 * give : 0), give * (top ? .5 : .32), hold], 4 * i)
    out.ties.set([u * (w - 1), v * (h - 1), .55, .3], 4 * i)
  })
  return out
}

/** Cells of the free sheet that the wind can take hold of: corners, middles of the edges, the heart. */
const GRIPS = [[.01, .99], [.99, .99], [.01, .01], [.99, .01], [.5, .99], [.5, .01], [.01, .5], [.99, .5], [.5, .5]] as const
const TL = 0, TR = 1, BL = 2, BR = 3
interface Gesture { at: Partial<Record<number, P3>>; wind: Wind; /** Somebody the sheet closes around for an instant. */ body?: 'palm' | 'claw' }
// Three corners held and one loose. Two would let the sheet run together into a scarf, four would blow it up like a balloon.
export const GESTURES: readonly Gesture[] = [
  { at: { [TL]: [-7.4, 10.9, -3], [TR]: [5.8, 11.4, 2], [BL]: [-8, 2.6, 2] }, wind: [9, -3, 6, 13] }, // a sail
  { at: { [TL]: [-8, 11, -5], [TR]: [5.4, 11.4, 5], [BR]: [6.8, 3.6, 4.5] }, wind: [-15, 1, 4, 13] }, // from the far trees past the lens
  { at: { [TL]: [-6.2, 11, 4], [BL]: [-7.2, 3.2, 4.5], [TR]: [7.6, 10.2, -4] }, wind: [15, 1, 3, 13] }, // and back
  { at: { [TL]: [-8.2, 10.4, -2], [TR]: [6.8, 11.4, 2], [BL]: [-8, 2.4, 1] }, wind: [14, 5, 3, 13] }, // a corner whips over the top
  { at: { [TL]: [-7, 10.4, -6], [TR]: [6.8, 11.6, -7], [BL]: [-5.6, 12.4, 2.5] }, wind: [6, 11, 0, 13] }, // a canopy
  { at: { [TL]: [-7.4, 11.4, -2.5], [TR]: [7.4, 11.7, -2.5], [BL]: [-7, 2.2, -2.5], [BR]: [7.2, 1.9, -2.5] }, wind: [0, 0, -14, 2], body: 'palm' },
  { at: { [TL]: [-7.6, 11.8, -2.2], [TR]: [7.2, 11.4, -2.6], [BL]: [-7.2, 2, -2.2], [BR]: [7, 2.3, -2.6] }, wind: [0, 0, -14, 2], body: 'claw' },
]
/** The wind takes hold of the torn sheet. `k` runs 0 … 1 from one gesture to the next. */
export function seize(out: Hands, tile: boolean, a: number, b: number, k: number, side: number, strength: number) {
  const [w, h] = cells(tile), from = a < 0 ? undefined : GESTURES[a].at, to = GESTURES[b].at
  out.knots.fill(0)
  GRIPS.forEach(([u, v], i) => {
    out.ties.set([(side < 0 ? 1 - u : u) * (w - 1), v * (h - 1), .8, .45], 4 * i)
    const p = from?.[i], q = to[i]
    if (!p && !q) return
    const s = p ?? q!, e = q ?? p!, hold = (p ? 1 - k : 0) + (q ? k : 0)
    out.knots.set([side * (s[0] + (e[0] - s[0]) * k), s[1] + (e[1] - s[1]) * k, s[2] + (e[2] - s[2]) * k, strength * hold], 4 * i)
  })
  return out
}
