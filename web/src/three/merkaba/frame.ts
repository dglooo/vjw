// МЕРКАБА · the frame: a tetrahedron of six wedge beams, the planes a ray meets in it, and the shards. Pure data, no GL.
type V = readonly [number, number, number]
const TOP = 2, RAD = 2.3, OPEN = .47, CORE = .53 // the apex, the base radius, the hole in each face, how deep the wedges go
export const REACH = TOP
const add = (a: V, b: V, k = 1): V => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V): V => add([0, 0, 0], a, 1 / Math.hypot(...a))
const mix = (a: V, b: V, k: number) => add(a, add(b, a, -1), k)
const corner: readonly V[] = [[0, TOP, 0], ...[-90, 30, 150].map(a => [RAD * Math.cos(a * Math.PI / 180), -TOP / 3, RAD * Math.sin(a * Math.PI / 180)] as const)]
const BEAMS = ['01', '02', '03', '12', '23', '13']

/** Every wedge shows two outer strips and two walls of the holes. */
const quads = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]].flatMap(f => {
  const n = cross(add(corner[f[1]], corner[f[0]], -1), add(corner[f[2]], corner[f[0]], -1)), g = dot(n, corner[f[0]]) < 0 ? [f[0], f[2], f[1]] : f
  const mid = add(add(corner[g[0]], corner[g[1]]), corner[g[2]]), c: V = [mid[0] / 3, mid[1] / 3, mid[2] / 3]
  return [0, 1, 2].flatMap(i => {
    const a = corner[g[i]], b = corner[g[(i + 1) % 3]], beam = BEAMS.indexOf([g[i], g[(i + 1) % 3]].sort().join(''))
    const a1 = mix(c, a, OPEN), b1 = mix(c, b, OPEN), a2 = add([0, 0, 0], a, CORE), b2 = add([0, 0, 0], b, CORE)
    return [[a, b, b1, a1], [a1, b1, b2, a2]].map((q, wall) => ({ q, wall, beam, n: unit(cross(add(q[1], q[0], -1), add(q[3], q[0], -1))) }))
  })
})
const plane = ({ q, n }: { q: readonly V[]; n: V }) => [...n, dot(n, q[0])] as [number, number, number, number]
/** n·p ≤ w is inside: the four faces of the solid, then the two walls of each beam. */
export const FACES = [0, 6, 12, 18].map(i => plane(quads[i]))
export const WALLS = BEAMS.flatMap((_, beam) => quads.filter(o => o.wall && o.beam === beam).map(plane))

/** `nx` × `ny` cells on every strip. Neighbours share the places of their borders, so a displacement by place opens no crack. */
export function frame(nx: number, ny: number) {
  const position: number[] = [], normal: number[] = [], along: number[] = [], uv: number[] = [], rim: number[] = [], index: number[] = []
  quads.forEach(({ q, n, beam, wall }, k) => {
    const t = unit(add(q[1], q[0], -1)), b = cross(n, t), width = dot(add(q[3], q[0], -1), b), first = position.length / 3
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const p = mix(mix(q[0], q[1], i / nx), mix(q[3], q[2], i / nx), j / ny), v = width * j / ny
      position.push(...p)
      normal.push(...n)
      along.push(...t)
      uv.push(dot(p, t) + k * 1.37, v + k * .61)
      rim.push(v, width - v, beam, wall)
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const o = first + j * (nx + 1) + i, u = o + nx + 1
      index.push(o, o + 1, u + 1, o, u + 1, u)
    }
  })
  return { position, normal, along, uv, rim, index }
}

/** One long flat splinter of cast glass: twelve real facets, three corners each. */
export function shard() {
  const ring: V[] = [[-.34, .1, .02], [-.05, .3, -.13], [.3, .06, .03], [.12, -.22, .15]], ends: V[] = [[.06, 1, .04], [-.1, -.72, -.03]]
  const position: number[] = [], normal: number[] = [], bary: number[] = []
  for (const e of ends) for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4], n = unit(cross(add(b, a, -1), add(e, a, -1))), out = dot(n, add(a, b)) < 0 ? -1 : 1
    for (const [k, p] of (out > 0 ? [a, b, e] : [b, a, e]).entries()) {
      position.push(...p)
      normal.push(n[0] * out, n[1] * out, n[2] * out)
      bary.push(+(k === 0), +(k === 1), +(k === 2))
    }
  }
  return { position, normal, bary }
}
