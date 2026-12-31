// ДЕВЯТЬ ЛЕЗВИЙ · the figure. Nine triangles, five down and four up, cross in one Sri Yantra: 43 solid cells in five rings, and pits between them. Pure logic, no GL.
// The lines come from the classical 48-part division, corrected (least squares, offline) until all its triple points really meet.
/** One cell a row: x, z of its corners, thousandths of the radius; ring by ring, clockwise from the far tip. */
const RINGS = [
  [[-208, -729, 208, -729, 0, -1000], [208, -729, 394, -486, 558, -729], [394, -486, 553, -278, 666, -486], [553, -278, 759, -9, 961, -278], [759, -9, 556, 260, 966, 260], [556, 260, 379, 496, 689, 496], [379, 496, 189, 749, 502, 749], [-189, 749, 0, 1000, 189, 749], [-189, 749, -379, 496, -502, 749], [-379, 496, -556, 260, -689, 496], [-556, 260, -759, -9, -966, 260], [-553, -278, -961, -278, -759, -9], [-394, -486, -666, -486, -553, -278], [-558, -729, -394, -486, -208, -729]],
  [[0, -729, -137, -486, 137, -486], [394, -486, 137, -486, 254, -278], [254, -278, 407, -5, 553, -278], [407, -5, 263, 260, 556, 260], [263, 260, 136, 496, 379, 496], [136, 496, -136, 496, 0, 749], [-136, 496, -263, 260, -379, 496], [-263, 260, -407, -5, -556, 260], [-254, -278, -553, -278, -407, -5], [-254, -278, -137, -486, -394, -486]],
  [[0, -486, -125, -278, 125, -278], [254, -278, 125, -278, 186, -177], [186, -177, 256, -60, 310, -177], [351, 98, 256, -60, 184, 98], [263, 260, 184, 98, 109, 260], [109, 260, -109, 260, 0, 496], [-263, 260, -109, 260, -184, 98], [-351, 98, -184, 98, -256, -60], [-186, -177, -310, -177, -256, -60], [-186, -177, -125, -278, -254, -278]],
  [[0, -278, -49, -177, 49, -177], [186, -177, 49, -177, 106, -60], [106, -60, 163, 56, 256, -60], [184, 98, 163, 56, 130, 98], [-130, 98, 0, 260, 130, 98], [-184, 98, -130, 98, -163, 56], [-106, -60, -256, -60, -163, 56], [-106, -60, -49, -177, -186, -177]],
  [[106, -60, -106, -60, 0, 98]],
]
export const R = 3.4, STRETCH = 1.3
export type P2 = readonly [x: number, z: number]
export interface Cell { ring: number; at: number; group: number; corners: P2[]; centre: P2 }
/** Neighbours of a ring go to different groups: four rings by two, and the centre. Nine levels. */
export const CELLS: readonly Cell[] = RINGS.flatMap((cells, ring) => cells.map((c, at) => {
  const corners = [0, 2, 4].map(i => [c[i] * R / 1000, c[i + 1] * R / 1000] as const)
  return { ring, at, group: 2 * ring + at % 2, corners, centre: [0, 1].map(k => (corners[0][k] + corners[1][k] + corners[2][k]) / 3) as unknown as P2 }
}))
/** The labyrinth: two stepped channels, the right half. The inner one runs through, the outer one has a gate at the side. */
const HALF: readonly (readonly P2[])[] = [
  [[1, -6.8], [1, -3.4], [3.3, -3.4], [3.3, -2.25], [4.75, -2.25], [4.75, 1.95], [3.42, 1.95], [3.42, 3.05], [1.25, 3.05], [1.25, 6.4]],
  [[1.7, -6.8], [1.7, -4.1], [4, -4.1], [4, -2.95], [5.45, -2.95], [5.45, -.75]],
  [[5.45, .3], [5.45, 2.65], [4.12, 2.65], [4.12, 3.75], [1.95, 3.75], [1.95, 6.4]],
]
export const WALLS = HALF.flatMap(line => [line, line.map(([x, z]) => [-x, z] as const)])
/** The mouth of the shaft: the inner channel closed. */
const MOUTH: readonly P2[] = [[-3.3, -3.4], [3.3, -3.4], [3.3, -2.25], [4.75, -2.25], [4.75, 1.95], [3.42, 1.95], [3.42, 3.05], [-3.42, 3.05], [-3.42, 1.95], [-4.75, 1.95], [-4.75, -2.25], [-3.3, -2.25]]
/** The nine triangles themselves, the widest first: base, half its width, tip. They lie under the ash until the drop; the small ones are drawn larger there, or the tower would end in a needle. */
const NINE = [[.278, .961, -1], [-.26, .966, 1], [.486, .666, -.749], [-.496, .689, .729], [.729, .558, -.098], [-.749, .502, .278], [-.098, .351, .486], [.177, .31, -.496], [.06, .256, -.26]]
const GROW = [1.08, 1.08, 1.24, 1.24, 1.6, 1.55, 1.95, 1.9, 2.45]
export const FRAMES = NINE.map(([y, w, tip], i) => {
  const mid = (2 * y + tip) / 3, k = GROW[i] * R
  return { centre: [0, -mid * R] as P2, corners: [[-w, y], [w, y], [0, tip]].map(([a, b]) => [a * k, -mid * R - (b - mid) * k] as const) }
})
/** Parts in the pose arrays: blades, frames, walls, the point in the middle. */
export const TOWER = CELLS.length, WALL = TOWER + FRAMES.length, BINDU = WALL + WALLS.length, PARTS = BINDU + 1
export const FACE = 0, BEVEL = 1, SIDE = 2, GOLD = 3, SPARK = 4
const WIDE = .27, CUT = .03

type V3 = readonly [number, number, number]
/** Flat triangles: position (y = 0 on top, -1 at the foot), normal, centre of the part, and [part, kind, distance to the edge, way along the edge]. */
export function mesh() {
  const position: number[] = [], normal: number[] = [], centre: number[] = [], data: number[] = []
  function tri(part: number, kind: number, mid: P2, out: V3, p: readonly V3[], edge: readonly number[], along: readonly number[]) {
    const u = [0, 1, 2].map(i => p[1][i] - p[0][i]), v = [0, 1, 2].map(i => p[2][i] - p[0][i])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1
    for (const i of flip < 0 ? [0, 2, 1] : [0, 1, 2]) {
      position.push(...p[i])
      normal.push(...n.map(x => flip * x / l))
      centre.push(...mid)
      data.push(part, kind, edge[i], along[i])
    }
  }
  function quad(part: number, kind: number, mid: P2, out: V3, p: readonly V3[], edge: readonly number[], along: readonly number[]) {
    for (const t of [[0, 1, 2], [0, 2, 3]]) tri(part, kind, mid, out, t.map(i => p[i]), t.map(i => edge[i]), t.map(i => along[i]))
  }
  return { position, normal, centre, data, tri, quad }
}
export type Mesh = ReturnType<typeof mesh>
const at = (p: P2, y: number): V3 => [p[0], y, p[1]]

/** One blade: three facets that meet in a low ridge, a cut bevel round them, straight sides down to the foot. */
function blade(m: Mesh, part: number, { corners, centre }: Cell) {
  const len = [0, 1, 2].map(i => Math.hypot(corners[(i + 1) % 3][0] - corners[(i + 2) % 3][0], corners[(i + 1) % 3][1] - corners[(i + 2) % 3][1])), round = len[0] + len[1] + len[2]
  const heart = [0, 1].map(k => (len[0] * corners[0][k] + len[1] * corners[1][k] + len[2] * corners[2][k]) / round) as unknown as P2
  const [a, b, c] = corners, inner = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / round, cut = Math.min(.075, .21 * inner)
  const inset = corners.map(p => [0, 1].map(k => heart[k] + (p[k] - heart[k]) * (1 - cut / inner)) as unknown as P2)
  for (let i = 0, way = 0; i < 3; i++) {
    const j = (i + 1) % 3, l = len[(i + 2) % 3], out: V3 = [(corners[i][0] + corners[j][0]) / 2 - heart[0], .01, (corners[i][1] + corners[j][1]) / 2 - heart[1]], run = [way, way + l]
    m.tri(part, FACE, centre, [0, 1, 0], [at(inset[i], 0), at(inset[j], 0), at(heart, .2 * inner)], [0, 0, inner], [...run, way + l / 2])
    m.quad(part, BEVEL, centre, [out[0], 1, out[2]], [at(corners[i], -cut), at(corners[j], -cut), at(inset[j], 0), at(inset[i], 0)], [0, 0, 1, 1], [...run, run[1], run[0]])
    m.quad(part, SIDE, centre, out, [at(corners[i], -cut), at(corners[j], -cut), at(corners[j], -1), at(corners[i], -1)], [0, 0, 1, 1], [...run, run[1], run[0]])
    way += l
  }
  m.tri(part, FACE, centre, [0, -1, 0], corners.map(p => at(p, -1)), [1, 1, 1], [0, 0, 0])
}

/** A bar of steel along a stepped line, its corners mitred, its top worn to gold. */
export function bar(m: Mesh, part: number, line: readonly P2[], closed = false, frame?: P2) {
  const top = frame ? FACE : GOLD, rim = frame ? BEVEL : GOLD, cut = frame ? .075 : CUT, wide = frame ? .46 : WIDE
  const n = line.length, dir = (i: number): P2 => {
    const a = line[(i + n) % n], b = line[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  }
  const across = line.map((_, i): P2 => {
    const p = closed || i > 0 ? dir(i - 1) : undefined, q = closed || i < n - 1 ? dir(i) : undefined
    const mitre = p && q ? 1 + p[0] * q[0] + p[1] * q[1] : 1
    return [-((p?.[1] ?? 0) + (q?.[1] ?? 0)) / mitre, ((p?.[0] ?? 0) + (q?.[0] ?? 0)) / mitre]
  })
  const off = (i: number, w: number, y: number): V3 => [line[i][0] + across[i][0] * w, y, line[i][1] + across[i][1] * w]
  let way = 0
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, d = dir(i), l = Math.hypot(line[j][0] - line[i][0], line[j][1] - line[i][1]), run = [way, way + l, way + l, way], w = wide / 2, mid: P2 = frame ?? (closed ? [0, 0] : line[1])
    m.quad(part, top, mid, [0, 1, 0], [off(i, w - cut, 0), off(j, w - cut, 0), off(j, cut - w, 0), off(i, cut - w, 0)], frame ? [.1, .1, .1, .1] : [0, 0, 1, 1], run)
    for (const s of [1, -1]) {
      const out: V3 = [-d[1] * s, .01, d[0] * s]
      m.quad(part, rim, mid, [out[0], 1, out[2]], [off(i, s * w, -cut), off(j, s * w, -cut), off(j, s * (w - cut), 0), off(i, s * (w - cut), 0)], frame ? [0, 0, 1, 1] : [0, 0, 0, 0], run)
      m.quad(part, SIDE, mid, out, [off(i, s * w, -cut), off(j, s * w, -cut), off(j, s * w, -1), off(i, s * w, -1)], [0, 0, 1, 1], run)
    }
    if (frame) m.quad(part, FACE, mid, [0, -1, 0], [off(i, w, -1), off(j, w, -1), off(j, -w, -1), off(i, -w, -1)], [1, 1, 1, 1], run)
    way += l
    for (const [e, s] of closed ? [] : [[0, -1], [n - 1, 1]]) if (e === (s < 0 ? i : j)) m.quad(part, SIDE, mid, [d[0] * s, 0, d[1] * s], [off(e, w, -cut), off(e, -w, -cut), off(e, -w, -1), off(e, w, -1)], [0, 0, 1, 1], [0, wide, wide, 0])
  }
}

export function figure() {
  const m = mesh()
  CELLS.forEach((cell, i) => blade(m, i, cell))
  FRAMES.forEach((f, i) => bar(m, TOWER + i, f.corners, true, f.centre))
  WALLS.forEach((line, i) => bar(m, WALL + i, line))
  const r = .055, tips: V3[] = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]]
  for (let i = 0; i < 4; i++) for (const y of [1.5 * r, -1.5 * r]) {
    const a = tips[i], b = tips[(i + 1) % 4]
    m.tri(BINDU, SPARK, [0, 0], [a[0] + b[0], y, a[2] + b[2]], [a, b, [0, y, 0]], [0, 0, 1], [0, 0, 0])
  }
  return m
}
export function shaft() {
  const m = mesh()
  bar(m, 0, MOUTH, true)
  return m
}

const between = (x: number, z: number, a: P2, b: P2) => {
  const u = b[0] - a[0], v = b[1] - a[1], q = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)))
  return Math.hypot(x - a[0] - q * u, z - a[1] - q * v)
}
/** How far a point of the ground is from the steel: from the labyrinth, from the figure. */
export function near(x: number, z: number): readonly [wall: number, blade: number] {
  let wall = 9, edge = 9
  for (const l of WALLS) for (let i = 1; i < l.length; i++) wall = Math.min(wall, between(x, z, l[i - 1], l[i]))
  for (const c of CELLS) if (!c.ring) for (let i = 0; i < 3; i++) edge = Math.min(edge, between(x / STRETCH, z, c.corners[i], c.corners[(i + 1) % 3]))
  return [Math.max(0, wall - WIDE / 2), edge]
}
