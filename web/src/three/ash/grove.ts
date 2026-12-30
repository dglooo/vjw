// ПЕПЕЛ · planting. Which trees stand where, and which piece of ash belongs to which of them.
import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, type Vector3 } from 'three'
import type { Shot } from './shots'

export const TREES = 84, ROWS = 3
type Tree = readonly [x: number, z: number, radius: number, seed: number, height: number, broken: number, boughs: number]
type Point = InstanceType<typeof Vector3>
const { max, min, tan, PI } = Math

/** `side` mirrors the picture, `place` is another part of the wood. The hero comes first. */
export function plant(s: Shot, eye: Point, aim: Point, side: number, place: number): Tree[] {
  let state = 20270101 + 7919 * place
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const trees: Tree[] = [], ex = eye.x, ez = eye.z, at = (aside: number, deep: number) => [ex + aside, ez - deep] as const
  if (s.hero) trees.push([aim.x, aim.z, s.hero[0], .137, s.hero[1], 0, 46])
  for (const [aside, deep, r, h] of s.posts) trees.push([...at(side * aside, deep), r, rand(), h, h < 6 ? 1 : 0, h < 6 ? 3 : 40])
  // Nothing grows in the view over the whole travel of the lens, nor in the clearing.
  const reach = Math.hypot(aim.x - ex, aim.z - ez), views = [-1.3, -.65, 0, .65, 1.3].map(k => {
    const q = k * s.sweep * PI / 180, x = (ex - aim.x) * Math.cos(q) + (ez - aim.z) * Math.sin(q), z = (ez - aim.z) * Math.cos(q) - (ex - aim.x) * Math.sin(q), l = Math.hypot(x, z) || 1
    return [aim.x + x, aim.z + z, -x / l, -z / l] as const
  })
  const [from, to, gap, step] = s.rows, wide = tan(s.fov * PI / 360) * 1.9
  for (let deep = from, row = 0; deep < to; deep += step, row++) {
    const half = 2.5 + (s.up < -40 || s.up > 40 ? 12 : wide * max(0, deep))
    for (let aside = -half + gap * .5 * (row % 2); aside < half; aside += gap) {
      const [x, z] = at(aside + gap * .55 * (rand() - .5), deep + step * .6 * (rand() - .5)), r = .13 + .2 * rand() ** 1.6, seed = rand(), low = rand() < s.broken, h = low ? 3 + 9 * rand() : 18 + 8 * rand()
      const free = views.every(([vx, vz, fx, fz]) => {
        const along = (x - vx) * fx + (z - vz) * fz, off = Math.abs((x - vx) * fz - (z - vz) * fx)
        return Math.hypot(x - vx, z - vz) > .9 + r && (along < 0 || along > reach + .7 || off > .35 + r + s.lane * along)
      })
      if (!free || s.rings && Math.hypot(x, z) < 5.2 || trees.some(q => Math.hypot(q[0] - x, q[1] - z) < .5 + q[2] + r)) continue
      trees.push([x, z, r, seed, h, low ? 1 : 0, low ? 12 : 46])
    }
  }
  const near = (q: Tree) => Math.hypot(q[0] - ex, q[1] - ez), hero = s.hero ? 1 : 0
  return [...trees.slice(0, hero), ...trees.slice(hero).sort((a, b) => near(a) - near(b))].slice(0, TREES)
}

/** One primitive for a crowd: seats say which tree and which place on it. */
export function crowd(position: readonly number[], index: readonly number[], room: number) {
  const g = new InstancedBufferGeometry(), seats = new InstancedBufferAttribute(new Float32Array(2 * room), 2)
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setAttribute('aSeat', seats)
  g.setIndex(index)
  g.instanceCount = 0
  return { g, seats, room, clear() { g.instanceCount = 0 }, take(tree: number, n: number) {
    const a = seats.array as Float32Array
    let k = g.instanceCount
    for (let i = 0; i < n && k < room; i++, k++) {
      a[2 * k] = tree
      a[2 * k + 1] = i
    }
    g.instanceCount = k
    seats.needsUpdate = true
  } }
}
export type Crowd = ReturnType<typeof crowd>

/** `n` × `m` cells over a unit square around `at`. `ring` folds the outer line of them down (z = 1). */
export function sheet(n: number, m: number, at = .5, ring = false) {
  const pos: number[] = [], index: number[] = []
  const step = (i: number, k: number) => ring ? min(1, max(0, (i - 1) / (k - 2))) : i / k
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const k = pos.length / 3
    pos.push(step(i, n) - at, step(j, m) - at, ring && (i % n === 0 || j % m === 0) ? 1 : 0)
    if (i && j) index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
  }
  return [pos, index] as const
}

/** Who gets how much of the bark, the ash, the limbs and the smoke. Close trees first. */
export function share(s: Shot, trees: readonly Tree[], eye: Point, aim: Point, up: number, aspect: number, table: Float32Array, to: { plates: Crowd; chips: Crowd; flakes: Crowd; limbs: Crowd; ghosts: Crowd }) {
  table.fill(0)
  for (const c of Object.values(to)) c.clear()
  const lens = tan(s.fov * PI / 360), steep = Math.abs(s.up) > 40, l = Math.hypot(aim.x - eye.x, aim.z - eye.z) || 1, dx = (aim.x - eye.x) / l, dz = (aim.z - eye.z) / l
  const seen = trees.map(([x, z, r, , h]) => {
    const flat = Math.hypot(x - eye.x, z - eye.z), far = max(.4, Math.hypot(flat, steep ? .5 * (aim.y - eye.y) : 0) - r)
    // The part of the trunk that the lens can see, and a little more.
    const mid = eye.y + (steep ? 0 : up * flat), half = 1.5 * lens * far + .35
    const deep = (x - eye.x) * dx + (z - eye.z) * dz, aside = Math.abs((x - eye.x) * dz - (z - eye.z) * dx)
    const [y0, y1] = steep ? [0, h] : aside > 1.2 * lens * aspect * max(0, deep) + r + 1.4 ? [0, 0] : [max(0, mid - half), min(h, mid + half)]
    return { r, far, y0, y1, h }
  })
  const mass = seen.map(q => max(0, q.y1 - q.y0) * q.r / q.far), all = mass.reduce((a, b) => a + b, 0)
  seen.forEach(({ r, far, y0, y1, h }, i) => {
    const [x, z, , seed, , broken, boughs] = trees[i], blur = 15 * s.iris * Math.abs((s.focus || s.far) / (far + r) - 1)
    // Nobody counts the plates of a tree that is out of focus.
    const size = max(s.bark * max(.55, r / .34), max(15, .8 * min(26, blur)) * lens * far / 540), around = min(76, max(5, Math.round(2 * PI * r / size))), rows = max(0, Math.round((y1 - y0) / (1.45 * size)))
    table.set([x, z, r, seed], 4 * i)
    table.set([y0, y1, around, max(1, rows)], 4 * (TREES + i))
    table.set([h, broken, boughs, 0], 4 * (2 * TREES + i))
    if (y1 <= y0) return
    const bark = size * 540 > 34 * lens * far ? to.plates : to.chips
    if (bark.g.instanceCount + around * rows <= bark.room) bark.take(i, around * rows)
    else table[4 * (TREES + i) + 3] = 1
    to.flakes.take(i, Math.ceil(min(.22, mass[i] / all) * to.flakes.room))
    if (y1 > 2.2 || broken) to.limbs.take(i, 5 * boughs)
    to.ghosts.take(i, 7)
  })
}
