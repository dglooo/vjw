import type { Binding } from '../bind'

// Spirit, Chase and Abyss (animals.ts), sculpted as cross sections in a common 3D stage.
// x right, y up, z toward camera. Radii across the spine and in depth, in hundredths.
type Ring = [number, number, number, number, number?]
// Ink stores the pigment family (body, accent or eye) plus a fractional rim weight.
type Sweep = (ink: 0 | 1 | 2, ...rings: Ring[]) => void
const sides = [-1, 1]
const TAU = Math.PI * 2

function wolf(s: Sweep) {
  s(0, [-62, 1, 0, 0], [-53, 1, 0, 20, 14], [-38, 1, 0, 26, 19], [-9, 2, 0, 20, 14], [20, 4, 0, 15, 12], [42, 1, 0, 20, 15], [56, 0, 0, 0])
  // Mane, head, open jaws
  s(0, [-29, 0, 0, 22, 15], [-45, 25, 0, 23, 15], [-56, 40, 0, 16, 13], [-61, 50, 0, 12], [-70, 57, 0, 0])
  s(0, [-60, 47, 0, 10], [-72, 59, 0, 6, 7], [-81, 73, 0, 4], [-82, 76, 0, 0])
  s(0, [-58, 37, 0, 7], [-73, 44, 0, 4], [-88, 56, 0, 2], [-89, 59, 0, 0])
  for (const z of sides) {
    s(0, [-52, 46, z * 8, 10, 5], [-40, 55, z * 10, 6, 3], [-31 + 4 * z, 70, z * 12, 0])
    s(2, [-67, 49, z * 11, 0], [-62, 50, z * 13, 1.4], [-59, 51, z * 13, 0])
    for (let i = 0; i < 6; i++) {
      const y = 39 - 6 * i, x = -47 + 3 * i
      s(0, [x, y, 10 * z, 6], [x + 9, y - 6, 13 * z, 4], [x + 21, y - 11 - i, z * 15, 0])
    }
    const a = -43 - 10 * z, b = 43 + z * 14
    s(0, [-38, 8, 12 * z, 9], [a + 4, -21, 14 * z, 7], [a, -53, 15 * z, 4], [a + 1, -64, 15 * z, 4])
    s(0, [38, 4, 9 * z, 13, 9], [28 + z * 8, -18, z * 12, 10, 7], [b + 4, -40, z * 14, 5], [b, -64, z * 15, 3])
    for (const x of [a, b]) s(0, [x + 4, -64, z * 15, 2], [x - 3, -65, z * 15, 5, 6], [x - 13, -67, z * 15, 1])
  }
  s(0, [43, 6, 0, 12], [64, 0, 3, 11], [79, -19, 6, 13], [92, -35, 11, 10], [111, -41, 10, 0])
}

function eagle(s: Sweep) {
  s(0, [0, -47, -26, 0], [0, -29, -13, 12, 13], [0, 6, 4, 23, 20], [0, 20, 9, 18], [0, 32, 14, 7])
  s(1, [0, 14, 16, 12], [0, 35, 24, 14], [-5, 48, 25, 12], [-12, 55, 26, 0])
  s(1, [-8, 45, 31, 7], [-21, 43, 32, 5], [-28, 40, 33, 3], [-28, 32, 33, 0])
  s(2, [-13, 48, 36, 0], [-9, 48, 38, 1.4], [-6, 48, 38, 0])
  for (const z of sides) {
    s(0, [z * 12, 11, 5, 13], [z * 39, 25, 6, 17, 9], [z * 62, 45, 0, 13, 6], [z * 91, 50, -7, 0])
    for (let i = 0; i < 15; i++) {
      const a = i * 0.166, x = z * (63 - i * 3), y = 50 - i * 2.9
      const dx = z * (72 - i * 2) * Math.cos(a - 0.25), dy = (51 - i) * Math.sin(0.45 - a)
      s(i < 5 ? 1 : 0, [x, y, -i, 4, 2], [x + dx * 0.46, y + dy * 0.42 - 4, -8 - i, 7, 2], [x + dx * 0.84, y + dy * 0.88 - 3, -21 - i, 4, 1], [x + dx, y + dy, -23 - i, 0])
    }
    for (let i = 0; i < 4; i++) {
      const x = z * (i + 0.5) * 9
      s(1, [x * 0.23, -29, -15, 4], [x * 0.8, -65 + i * 3, -30, 5, 2], [x, -82 + i * 5, -35, 0])
    }
    s(1, [9 * z, -11, 8, 5], [13 * z, -26, 13, 3], [14 * z, -29, 23, 3])
    for (let i = -1; i <= 1; i++) s(1, [14 * z, -29, 23, 2], [14 * z + 4 * i, -29, 30, 1], [13 * z + 4 * i, -35, 30, 0])
  }
}

function panther(s: Sweep) {
  s(0, [-71, 8, 1, 0], [-57, 10, 0, 21, 16], [-40, 11, 0, 22, 17], [-14, 6, 1, 17, 14], [22, 6, 2, 22, 17], [41, 9, 3, 23, 16], [61, 12, 5, 15, 12])
  s(0, [49, 12, 6, 10], [65, 12, 9, 18, 15], [75, 8, 10, 15, 13], [88, 3, 11, 8, 11], [96, 6, 11, 0])
  s(0, [-56, 16, 0, 7], [-82, 20, -6, 5], [-103, 43, -11, 4], [-124, 52, -2, 4], [-135, 43, 5, 4], [-135, 33, 9, 0])
  for (const z of sides) {
    s(0, [61, 21, 8 + z * 9, 7, 4], [58, 32, 9 + z * 11, 6, 3], [52, 39, 9 + z * 12, 0])
    s(2, [67, 16, 10 + z * 15, 0], [72, 14, 10 + z * 14, 1], [74, 14, 10 + z * 12, 0])
    const a = 66 + 32 * z, b = -65 - 32 * z
    s(0, [35, 13, 13 * z, 11, 8], [34 + 18 * z, -9, z * 16, 10, 7], [a - 11, -34, z * 16, 6], [a, -48, z * 16, 4])
    s(0, [-48, 10, z * 12, 14, 10], [-43 - z * 14, -11, z * 15, 11, 8], [b - 2, -28, z * 16, 6], [b, -48, z * 15, 4])
    for (const x of [a, b]) s(0, [x - 4, -48, z * 16, 1], [x + 4, -48, z * 16, 6], [x + 14, -50, z * 16, 1])
  }
}

function stag(s: Sweep) {
  s(0, [0, -91, -31, 0], [0, -67, -24, 22], [0, -34, -14, 25], [0, -4, -11, 21], [0, 14, -5, 0])
  s(0, [0, -58, 36, 0], [0, -46, 33, 10], [0, -27, 17, 12], [0, -4, 6, 21], [0, 11, 1, 18], [0, 20, 0, 0])
  s(1, [-9, -43, 42, 0], [0, -44, 43, 4], [9, -43, 42, 0])
  for (const z of sides) {
    s(2, [12 * z, -11, 19, 0], [15 * z, -7, 19, 1.6], [18 * z, -6, 17, 0])
    s(0, [z * 15, 2, 0, 3], [z * 32, 5, -4, 8, 4], [z * 49, 15, -5, 0])
    s(1, [12 * z, 9, 0, 5], [23 * z, 25, 2, 4], [52 * z, 33, -9, 3], [78 * z, 44, -25, 3], [92 * z, 66, -37, 2], [89 * z, 87, -41, 0])
    for (let i = 0; i < 4; i++) {
      const x = 24 + 17 * i, y = 25 + 6 * i
      s(1, [z * x, y, -i * 8, 3], [z * (x + 4), y + 16, 6 - i * 7, 2], [z * (x - 5), y + 38 + i * 2, 14 - i * 7, 0])
    }
    s(1, [z * 73, 41, -21, 3], [z * 92, 45, -14, 2], [z * 105, 56, -7, 0])
  }
}

function shark(s: Sweep) {
  s(0, [-89, 0, 0, 5], [-62, 1, 0, 9], [-26, 0, 0, 18], [16, 1, 0, 25, 20], [57, 1, 0, 23, 20], [89, 3, 0, 15, 18], [117, 5, 0, 5, 10], [124, 5, 0, 0])
  s(0, [4, 20, 0, 20, 6], [-6, 39, 0, 11, 4], [-17, 62, 0, 0])
  s(0, [-46, 10, 0, 7, 3], [-57, 23, 0, 0])
  s(0, [-124, 66, 0, 0], [-98, 31, 0, 8, 3], [-86, 0, 0, 11, 5], [-96, -26, 0, 7, 3], [-116, -46, 0, 0])
  for (const z of sides) {
    s(0, [35, -11, z * 12, 16, 5], [17, -30, z * 35, 11, 4], [-13, -52, z * 64, 0])
    s(0, [-29, -11, z * 9, 7, 3], [-48, -26, z * 19, 0])
    s(2, [83, 7, z * 19, 0], [87, 7, z * 19, 1.8], [91, 8, z * 19, 0])
    for (let i = 0; i < 5; i++) {
      const x = 41 + i * 4
      s(1, [x + 3, 9, z * 19, 0], [x, -2, z * 21, 0.9], [x + 1, -12, z * 17, 0])
    }
    s(1, [74, -4, z * 19, 0], [89, -8, z * 17, 1], [112, -1, z * 8, 0])
  }
}

function jellyfish(s: Sweep) {
  s(0, [0, 14, 0, 45], [0, 10, 0, 55], [0, 17, 0, 61], [0, 39, 0, 54], [0, 58, 0, 38], [0, 69, 0, 17], [0, 71, 0, 0])
  for (let i = 0; i < 36; i++) {
    const a = TAU * i / 36, x = Math.cos(a), z = Math.sin(a)
    s(1, [0, 71, 0, 0], [35 * x, 60, 35 * z, 0.5], [56 * x, 37, 56 * z, 1], [61 * x, 16, 61 * z, 0])
    const r = i % 4 ? 48 : 21, w = i % 4 ? 0.65 : 4
    const h = (i % 4 ? 64 : 86) + 10 * Math.sin(3 * a)
    const cord: Ring[] = []
    for (let k = 0; k <= 9; k++) {
      const t = k / 9, phase = 10 * t + 3 * a
      cord.push([x * r + 5 * Math.sin(phase) - 23 * t * t, 15 - h * t, z * r + 6 * Math.cos(phase), w * (1 - t * t)])
    }
    s(i % 4 ? 0 : 1, ...cord)
  }
}

export const bodies = [wolf, eagle, panther, stag, shark, jellyfish]

// Interpolating splines keep each joint on its ring. Sample by approximate surface
// area, reserving a little extra dust for the eyes and narrow extremities.
type Section = { x: number; y: number; z: number; width: number; depth: number }
function section(a: Ring, b: Ring, c: Ring, d: Ring, t: number): Section {
  const spline = (k: number) => {
    const p = a[k] ?? a[3], q = b[k] ?? b[3], r = c[k] ?? c[3], s = d[k] ?? d[3]
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))
  }
  return { x: spline(0), y: spline(1), z: spline(2), width: Math.max(0, spline(3)), depth: Math.max(0, spline(4)) }
}

export function wildPoints(body: typeof wolf, count: number, normals = false) {
  let area = 0, seed = 8373
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const strips: { a: Section; b: Section; end: number; ink: number }[] = []
  body((ink, ...rings) => {
    let a = section(rings[0], rings[0], rings[1], rings[1], 0)
    for (let i = 1; i < rings.length; i++) {
      for (let j = 1; j <= 6; j++) {
        const b = section(rings[i - 2] ?? rings[0], rings[i - 1], rings[i], rings[i + 1] ?? rings[i], j / 6)
        const arc = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z, a.width - b.width, a.depth - b.depth)
        area += arc * (ink === 2 ? 6 : 2.5 + (a.width + b.width + a.depth + b.depth) / 4)
        strips.push({ a, b, ink, end: area })
        a = b
      }
    }
  })

  const stride = normals ? 7 : 4
  const out = new Float32Array(stride * count)
  let k = 0
  for (let i = 0; i < count; i++) {
    const at = area * (i + rand()) / count
    while (at > strips[k].end) k++
    const { a, b, ink } = strips[k]
    const start = strips[k - 1]?.end ?? 0
    const t = (at - start) / (strips[k].end - start)
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
    const xy = Math.hypot(dx, dy), len = Math.hypot(xy, dz)
    const nx = xy ? -dy / xy : 1, ny = xy ? dx / xy : 0
    // Alternate coherent meridians, diffuse points and a crisp grazing rim.
    const theta = i % 4 === 0 ? Math.floor(rand() * 18) * TAU / 18 : TAU * rand()
    const r = i % 5 === 0 ? Math.sqrt(rand()) : 0.98 + 0.04 * rand()
    const u = r * Math.cos(theta) * (a.width + t * (b.width - a.width))
    const v = r * Math.sin(theta) * (a.depth + t * (b.depth - a.depth))
    out[i * stride] = (a.x + t * dx + nx * u - ny * dz / len * v) / 100
    out[i * stride + 1] = (a.y + t * dy + ny * u + nx * dz / len * v) / 100
    out[i * stride + 2] = (a.z + t * dz + xy / len * v) / 100
    out[i * stride + 3] = ink + 0.97 * r * Math.cos(theta) ** 8
    if (normals) {
      // Radial direction in the moving cross-section frame, before the pose animation.
      const c = Math.cos(theta), s = Math.sin(theta)
      out[i * stride + 4] = nx * c - ny * dz / len * s
      out[i * stride + 5] = ny * c + nx * dz / len * s
      out[i * stride + 6] = xy / len * s
    }
  }
  // Stable left-to-right mass quantiles. Nearby surface points travel together.
  const offsets = new Uint32Array(512)
  const bucket = (i: number) => Math.floor(256 + 128 * out[i])
  for (let i = 0; i < out.length; i += stride) offsets[bucket(i) + 1] += stride
  for (let i = 1; i < offsets.length; i++) offsets[i] += offsets[i - 1]
  const sorted = new Float32Array(out.length)
  for (let i = 0; i < out.length; i += stride) {
    const slot = bucket(i)
    let j = offsets[slot]
    for (let k = 0; k < stride; k++) sorted[j++] = out[i + k]
    offsets[slot] = j
  }
  return sorted
}

export const wildBind: Record<string, Binding> = {
  surge: { source: 'bass', amount: 1, attack: 0.05, release: 0.23, min: 0, max: 1 },
  ring: { source: 'kick', amount: 1, attack: 0, release: 0.19, min: 0, max: 1 },
  shimmer: { source: 'hats', amount: 1, attack: 0, release: 0.09, min: 0, max: 1 },
  scatter: { source: 'build', amount: 1, attack: 0.55, release: 0.2, min: 0, max: 1 },
  next: { source: 'drop', amount: 1, attack: 0, release: 0.1, min: 0, max: 1 },
}
