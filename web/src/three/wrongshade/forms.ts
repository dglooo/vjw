// ЧУЖАЯ ТЕНЬ · the outlines. The first three belong to the shadows, the last three to the plaster. Each is one closed
// line round the origin, about one unit in radius: forms.frag turns it into a field of distances, stage.ts into a solid.
export type Point = readonly [x: number, y: number]
export const SPIRAL = 0, STAIRS = 1, STAR = 2, SQUARE = 3, CONE = 4, DISC = 5
export const SPAN = 1.3 // half a tile of the sheet of fields

const round = (n: number, at: (i: number) => Point) => Array.from({ length: n }, (_, i) => at(i))
const polar = (r: number, a: number): Point => [r * Math.cos(a), r * Math.sin(a)]
const ease = (x: number) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q) }

/** An arm that winds out of a blunt hook and grows as it goes. */
function spiral(): Point[] {
  const N = 240, TURNS = 2.7, k = Math.log(2.02) / (2 * Math.PI), end = TURNS * 2 * Math.PI, r0 = .9 / Math.exp(k * end)
  const side = (i: number, s: number) => {
    const u = i / N, a = u * end, r = r0 * Math.exp(k * a)
    return polar(r * (1 + s * (.17 + .07 * u) * Math.sqrt(ease(u / .05 + .12)) * ease((1 - u) / .17)), a - 1.1)
  }
  return [...round(N + 1, i => side(i, 1)), ...round(N, i => side(N - 1 - i, -1))]
}
/** A flight of steps that is as thin as a ribbon and grows a little towards its top. */
function stairs(): Point[] {
  const up: Point[] = [], N = 13
  let x = -1.2, y = -.86
  for (let i = 0; i < N; i++) {
    const s = .118 * 1.05 ** i
    up.push([x, y], [x, y += s * .72])
    x += s
  }
  up.push([x, y])
  const down = up.slice(1).map(([a, b], i): Point => [a + .1 + .004 * i, b - .1 - .004 * i])
  return [...down, ...up.reverse()]
}
const RAYS = [1.2, .6, .95, .66, 1.12, .56, .86, .7, 1.02]
const star = () => RAYS.flatMap((r, i): Point[] => {
  const a = (i + .22 * Math.sin(i * 2.4)) * 2 * Math.PI / RAYS.length + .35
  return [polar(r, a), polar(.27 + .05 * Math.sin(i * 3.1), a + Math.PI / RAYS.length)]
})
export const FORMS: readonly (readonly Point[])[] = [
  spiral(), stairs(), star(),
  [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]], [[-.42, -.95], [.42, -.95], [0, 1.05]], round(96, i => polar(.86, i / 96 * 2 * Math.PI)),
]
/** All sides of all forms, four numbers each, and where each form begins. */
export function sides() {
  const data: number[] = [], from: number[] = []
  for (const f of FORMS) {
    from.push(data.length / 4)
    f.forEach((p, i) => data.push(...p, ...f[(i + 1) % f.length]))
  }
  return { data: new Float32Array(data), from: [...from, data.length / 4] }
}
