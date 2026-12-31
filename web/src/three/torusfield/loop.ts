// ТОР · the meridian. One closed line, by arc length, turned round the axis: the whole field hangs on it. Pure logic, no GL.
export const LOOP = 512
type Line = readonly (readonly [radius: number, height: number])[]

// From the middle of the throat up, over the rim, down the outside and back. The rim is wide, the throat a needle.
const FIELD: Line = [[.03, -.1], [.042, -.03], [.09, .05], [.24, .14], [.47, .245], [.73, .355], [.91, .415], [1.01, .385], [1.05, .22], [1.01, .03], [.88, -.12], [.62, -.235], [.3, -.265], [.07, -.2]]
const RING: Line = [[.01, -.03], [.012, .02], [.03, .07], [.1, .13], [.2, .175], [.33, .185], [.43, .16], [.5, .09], [.52, 0], [.47, -.09], [.36, -.145], [.22, -.155], [.1, -.13], [.025, -.08]]
const FINE = 8 // steps of the curve per entry

/** Fills `out` (radius, height by arc length) and says where on it the rim is. `shut`: 0 the open field, 1 the dense ring; `throat`: its narrowest radius. */
export function loop(out: Float32Array, shut: number, throat: number, tall = 1) {
  const n = FIELD.length, at = (i: number, k: 0 | 1) => { const j = (i + n) % n, x = FIELD[j][k] + (RING[j][k] - FIELD[j][k]) * shut; return k ? x * tall : Math.hypot(x, throat) }
  const total = LOOP * FINE, points = new Float32Array(2 * total + 2), length = new Float32Array(total + 1)
  for (let i = 0; i <= total; i++) {
    const q = i / total * n, j = Math.floor(q), f = q - j
    for (const k of [0, 1] as const) { // Catmull-Rom
      const [a, b, c, d] = [at(j - 1, k), at(j, k), at(j + 1, k), at(j + 2, k)]
      points[2 * i + k] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    }
    if (i) length[i] = length[i - 1] + Math.hypot(points[2 * i] - points[2 * i - 2], points[2 * i + 1] - points[2 * i - 1])
  }
  for (let i = 0, j = 0; i < LOOP; i++) {
    const goal = i / LOOP * length[total]
    while (length[j + 1] < goal) j++
    const f = (goal - length[j]) / (length[j + 1] - length[j] || 1)
    for (const k of [0, 1]) out[2 * i + k] = points[2 * j + k] + f * (points[2 * j + 2 + k] - points[2 * j + k])
  }
  let top = 0
  for (let i = 0; i < LOOP; i++) if (out[2 * i + 1] > out[2 * top + 1]) top = i
  return top / LOOP
}
