// БЕСКОНЕЧНЫЙ УЗЕЛ · the one closed line, in every shape it takes. Pure logic, no GL.
export const N = 2048
export const LIFT = .15 // how far a pass lies above or below the middle
const STEP = .8, RISE = .6, BEND = .3
type P3 = readonly [x: number, y: number, z: number]
/** A turn on the lattice: p counts the lines that rise to the right, q the ones that fall. Where two edges share a place, layer says which one lies on top. */
type Turn = readonly [p: number, q: number, layer?: -1 | 1]
export interface Form { at: Float32Array; up: Float32Array; flat: boolean; length: number; keys: readonly (readonly [s: number, z: number])[]; bends: readonly number[] }

const L = 2.6, R = 2.45, E = 2.95, S = 2.13
// The knot of the picture: small loops above and below, the great left corner, the great right corner. One line, eighteen turns.
const GREAT: readonly Turn[] = [
  [-1, -L, -1], [-L, -L, -1], [-L, -1, -1], [S, -1], [S, -S], [1, -S], [1, R, 1], [R, R, 1], [R, 0, 1],
  [-L, 0, 1], [-L, -L, 1], [0, -L, 1], [0, R, -1], [R, R, -1], [R, 1, -1], [-S, 1], [-S, S], [-1, S],
]
// The knot of the old temples: six closed loops round the same nine crossings.
const TEMPLE: readonly Turn[] = [[-1, S], [-S, S], [-S, 1], [E, 1], [E, 0], [-E, 0], [-E, -1], [S, -1], [S, -S], [1, -S], [1, E], [0, E], [0, -E], [-1, -E]]
export const smoothstep = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

/** Dense points on a closed line, laid out again at N equal steps. */
function even(dense: readonly (readonly number[])[]) {
  const run = [0], n = dense.length, at = new Float32Array(3 * N)
  for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(...[0, 1, 2].map(k => dense[i % n][k] - dense[i - 1][k])))
  for (let i = 0, j = 0; i < N; i++) {
    const s = i / N * run[n]
    while (run[j + 1] < s) j++
    const f = (s - run[j]) / (run[j + 1] - run[j] || 1)
    for (let k = 0; k < 3; k++) at[3 * i + k] = dense[j][k] + f * (dense[(j + 1) % n][k] - dense[j][k])
  }
  return { at, length: run[n] }
}

/** Straight bands with round turns; at every crossing the line goes over one time and under the next. */
function woven(turns: readonly Turn[], sign = 1): Form {
  const n = turns.length, plan = turns.map(([p, q]) => [STEP * (p + q), RISE * (q - p)]), dense: number[][] = [], keys: [number, number][] = [], bends: number[] = []
  const way = plan.map((a, i) => { const b = plan[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l] })
  const cut = way.map((d, i) => { const e = way[(i + n - 1) % n]; return BEND * Math.tan(Math.acos(d[0] * e[0] + d[1] * e[1]) / 2) })
  let s = 0
  for (let i = 0; i < n; i++) {
    const d = way[i], e = way[(i + n - 1) % n], angle = Math.acos(d[0] * e[0] + d[1] * e[1]), turn = Math.sign(e[0] * d[1] - e[1] * d[0]), [x, y] = [plan[i][0] - e[0] * cut[i], plan[i][1] - e[1] * cut[i]]
    const layer = turns[i][2]
    bends.push(s + BEND * angle / 2)
    if (layer) keys.push([s + BEND * angle / 2, layer])
    for (let k = 0; k < 24; k++) {
      const a = angle * k / 24
      dense.push([x + BEND * (Math.sin(a) * e[0] - turn * (1 - Math.cos(a)) * e[1]), y + BEND * (Math.sin(a) * e[1] + turn * (1 - Math.cos(a)) * e[0]), 0])
    }
    s += BEND * angle
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
      const [ax, ay] = [STEP * (p + q) - plan[i][0], RISE * (q - p) - plan[i][1]], t = ax * d[0] + ay * d[1]
      if (Math.abs(ax * d[1] - ay * d[0]) < 1e-6 && t > cut[i] && t < d[2] - cut[(i + 1) % n]) keys.push([s + t - cut[i], sign * ((p + q) % 2 ? 1 : -1) * Math.sign(d[0] * d[1])])
    }
    const long = d[2] - cut[i] - cut[(i + 1) % n], m = Math.ceil(long / .03)
    for (let k = 0; k < m; k++) dense.push([plan[i][0] + d[0] * (cut[i] + long * k / m), plan[i][1] + d[1] * (cut[i] + long * k / m), 0])
    s += long
  }
  keys.sort((a, b) => a[0] - b[0])
  const { at, length } = even(dense), up = new Float32Array(3 * N)
  for (let i = 0; i < N; i++) {
    const x = i / N * length, k = keys.findIndex(([y]) => y > x), b = keys[k < 0 ? 0 : k], a = keys[(k < 0 ? 0 : k) - 1] ?? keys[keys.length - 1]
    const from = a[0] > x ? a[0] - length : a[0], to = b[0] < x ? b[0] + length : b[0]
    at[3 * i + 2] = LIFT * (a[1] + (b[1] - a[1]) * smoothstep((x - from) / (to - from)))
    up[3 * i + 2] = 1
  }
  return { at, up, flat: true, length, keys, bends: bends.map(b => b / length) }
}

/** Huge loops right through the room. The section is carried along without a twist, so no strand ever folds over; what is missing at the end is spread over the whole line. */
function loops(f: (a: number) => P3): Form {
  const { at, length } = even(Array.from({ length: 6000 }, (_, i) => f(i / 6000 * 2 * Math.PI))), up = new Float32Array(3 * N)
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: number[]) => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) }
  const cross = (a: readonly number[], b: readonly number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const way = (i: number) => unit([0, 1, 2].map(k => at[3 * ((i + 1) % N) + k] - at[3 * ((i + N - 1) % N) + k])), sides: number[][] = []
  for (let i = 0, v = [.3, 1, .2]; i <= N; i++) {
    const t = way(i % N), d = dot(v, t)
    sides.push(v = unit(v.map((x, k) => x - d * t[k])))
  }
  const rest = Math.atan2(dot(cross(sides[0], sides[N]), way(0)), dot(sides[0], sides[N]))
  for (let i = 0; i < N; i++) {
    const c = Math.cos(rest * i / N), k = Math.sin(rest * i / N), w = cross(way(i), sides[i])
    up.set(sides[i].map((x, j) => c * x - k * w[j]), 3 * i)
  }
  return { at, up, flat: false, length, keys: [], bends: Array.from({ length: 16 }, (_, i) => i / 16) }
}
const { sin, cos } = Math
const turned = (t: readonly Turn[]): Turn[] => t.map(([p, q, l]) => [q, -p, l] as const)
export const FORMS = {
  great: woven(GREAT),
  temple: woven(TEMPLE),
  other: woven(turned(TEMPLE), -1),
  // Wound round the middle, where the lens is: near passes and far ones, no sharp turn anywhere.
  burst: loops(a => { const r = 4.7 + 2.6 * cos(5 * a); return [1.15 * r * cos(2 * a), 3.1 * sin(5 * a) + .8 * sin(2 * a), r * sin(2 * a)] }),
  halo: loops(a => { const r = 4.4 + 1.9 * cos(5 * a); return [1.3 * r * cos(3 * a), .82 * r * sin(3 * a), 3.4 * sin(5 * a)] }),
}
export type Shape = keyof typeof FORMS

export interface Pull { from: Shape; to: Shape; mix: number; tight: number; press: number; shake: number; spin: number; time: number; wave: number; since: number }
/** The line of this frame: place and how much the band swells there; then the way its flat side looks. */
export function compose(out: Float32Array, o: Pull) {
  const a = FORMS[o.from], b = FORMS[o.to], m = o.mix, c = cos(o.spin), k = sin(o.spin), wave = o.wave * Math.exp(-3 * o.since) * smoothstep(o.since / .05)
  const flat = a !== b && a.flat && b.flat
  for (let i = 0; i < N; i++) {
    const w = i / N * 2 * Math.PI
    let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0
    for (let j = 0; j < 2; j++) {
      const f = j ? b : a, g = j ? m : 1 - m
      if (!g) continue
      let x = f.at[3 * i], y = f.at[3 * i + 1], z = f.at[3 * i + 2], ux = f.up[3 * i], uz = f.up[3 * i + 2]
      if (f.flat) {
        x *= o.tight
        y *= o.tight
        z = z * o.press + wave * sin(3.4 * Math.sqrt(x * x + y * y) - 15 * o.since) // a snare runs through the glass like a ring through water
      } else {
        const x0 = x, u0 = ux
        x = c * x + k * z
        z = c * z - k * x0
        ux = c * ux + k * uz
        uz = c * uz - k * u0
      }
      px += g * x; py += g * y; pz += g * z
      nx += g * ux; ny += g * f.up[3 * i + 1]; nz += g * uz
    }
    if (flat) pz += 1.5 * sin(Math.PI * m) * sin(3 * w + 1) // from one weave to the next the passes go round each other, not through
    const q = o.shake * sin(61 * w + 83 * o.time) * sin(7 * w - 9 * o.time), n = 4 * i, e = 4 * (N + i)
    out[n] = px + .6 * q; out[n + 1] = py + .8 * q; out[n + 2] = pz + q
    out[e] = nx; out[e + 1] = ny; out[e + 2] = nz
  }
  return out
}
