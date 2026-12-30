// ВОЛОСЫ · planting. Where each lock grows, and how many hairs the lens deserves to see in it.
import { crowd } from '../ash/grove'
import { LOCKS, SKULL, type Seat } from './comb'
import type { Shot } from './shots'

interface Point { x: number; y: number; z: number }
const { abs, atan2, cos, hypot, max, min, PI, round, sin, sqrt, tan } = Math
const dice = (seed: number) => {
  let state = 20270101 + 7919 * seed
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}

/** The wood. `side` mirrors the picture, `place` is another part of the wood. */
export function wood(s: Shot, eye: Point, aim: Point, side: number, place: number): Seat[] {
  const rand = dice(place), seats: Seat[] = []
  const hang = (x: number, z: number, r: number, tip: number) => {
    if (seats.length < LOCKS) seats.push({ x, y: s.high, z, out: [.06 * (rand() - .5), -1, .06 * (rand() - .5)], long: s.high - tip, r, seed: rand(), layer: 0 })
  }
  for (const [aside, deep, r, tip] of s.posts) hang(eye.x + side * aside, eye.z - deep, r, tip)
  const [from, to, gap, step] = s.rows
  if (to === from) { // two curtains, and what is left between them
    for (let k = 0; k < 2; k++) for (const w of [-1, 1]) for (let i = 0; i < 44; i++) hang(w * (.085 + .1 * i + .03 * rand()), aim.z - .34 * k - .16 * rand(), .11 + .05 * rand(), -3 - 2 * rand())
    return seats
  }
  const wide = tan(s.fov * PI / 360) * 1.95, reach = hypot(aim.x - eye.x, aim.z - eye.z)
  for (let deep = from, row = 0; deep < to; deep += step * (1 + .02 * row), row++) {
    const half = abs(s.up) > 40 ? 8 : 1.4 + wide * max(0, deep)
    for (let aside = -half + gap * .5 * (row % 2); aside < half; aside += gap) {
      const cx = eye.x + aside + gap * .7 * (rand() - .5), cz = eye.z - deep - step * .7 * (rand() - .5), many = round(s.bunch * (.5 + rand())), spread = s.spread * (.6 + .8 * rand())
      if (abs(cx - eye.x) < s.lane * min(deep, reach) && deep < reach) continue
      if (rand() < .14 || abs(cx - eye.x) < s.gate) continue // a gap to breathe through, and the way for the light
      for (let i = 0; i < many; i++) hang(cx + spread * (rand() + rand() - 1), cz + .7 * spread * (rand() - .5), s.lock[0] + (s.lock[1] - s.lock[0]) * rand() ** 1.6, s.tips[0] + (s.tips[1] - s.tips[0]) * rand() ** .6)
    }
  }
  return seats
}

/** The scalp of the giant, evenly covered (Fibonacci). He looks away from us, along -z. */
export function scalp(): Seat[] {
  const rand = dice(7), [cx, cy, cz, ax, ay, az] = SKULL
  for (let all = 760; ; all -= 6) {
    const seats: Seat[] = []
    for (let i = 0; i < all; i++) {
      const y = 1 - 2 * (i + .5) / all, r = sqrt(1 - y * y), a = i * 2.399963, x = r * sin(a), z = r * cos(a), round_ = atan2(abs(x), z) / PI
      // The line where the hair begins: the nape, above the ears, the brow.
      if (y < (round_ < .5 ? -.74 + 1.24 * round_ ** 1.6 * 1.45 : -.15 + 1.1 * (round_ - .5))) continue
      // Combed away from the parting and to the back.
      const side = x < .03 ? -1 : 1, top = max(0, y)
      const n = [x / ax * 13, y / ay * 13, z / az * 13], out = [n[0] + side * .9 * top, n[1] * .8 + .1, n[2] + .35 * top], l = hypot(...out)
      const root = cy + ay * y
      seats.push({ x: cx + ax * x + side * .16 * top, y: root, z: cz + az * z, out: [out[0] / l, out[1] / l, out[2] / l], long: root + 12 + 13 * rand(), r: 1.05 + .5 * rand(), seed: rand(), layer: max(0, min(1, .5 + .5 * y)) })
    }
    if (seats.length <= LOCKS) return seats
  }
}

type Crowd = ReturnType<typeof crowd>
/** Fills the table of the locks and hands out the hairs, the near and wide ones first. */
export function share(s: Shot, seats: readonly Seat[], eye: Point, aim: Point, aspect: number, table: Float32Array, to: Record<'near' | 'far' | 'pool' | 'heart' | 'beads' | 'spray', Crowd>) {
  table.fill(0)
  for (const c of Object.values(to)) c.clear()
  const lens = tan(s.fov * PI / 360), dx = aim.x - eye.x, dy = aim.y - eye.y, dz = aim.z - eye.z, l = hypot(dx, dy, dz) || 1, steep = abs(s.up) > 40
  const seen = seats.map(q => {
    if (s.head) return { from: 0, till: 1, wide: q.r / max(4, hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z)) }
    const deep = (q.x - eye.x) * dx / l + (q.z - eye.z) * dz / l, flat = max(.3, hypot(q.x - eye.x, q.z - eye.z) - q.r), aside = abs((q.x - eye.x) * dz - (q.z - eye.z) * dx) / l
    if (!steep && (deep < .1 || aside > 1.15 * lens * aspect * deep + 1.2)) return { from: 0, till: 0, wide: 0 }
    // The part of it that the lens can see, straight or in the water.
    const mid = eye.y + dy / l * flat, half = 1.35 * lens * flat + .3, low = steep ? 0 : mid - half, high = steep ? s.high : max(mid + half, -low)
    return { from: max(0, (s.high - high) / q.long), till: min(1, (s.high - max(-.2, low)) / q.long), wide: q.r / (steep ? max(1, hypot(flat, .4 * s.high)) : flat) }
  })
  // Two meshes: a fine one for what hangs close to the lens. Every lock gets its part of the hairs that its mesh has.
  const close = seen.map(q => !s.head && q.wide / lens * 540 > 34), all = [0, 0], wides = seen.reduce((a, q) => a + q.wide, 0)
  seen.forEach((q, i) => { all[+close[i]] += q.wide ** 1.4 })
  seats.forEach((q, i) => {
    const { from, till, wide } = seen[i], pixels = wide / lens * 540
    table.set([q.r, q.seed, from, till], 4 * i)
    table.set([s.hair, s.curl * q.long, q.long, 0], 4 * (LOCKS + i))
    if (till <= from) return
    const bin = close[i] ? to.near : to.far, n = round(min(1.8 * pixels + 30, 900, wide ** 1.4 / all[+close[i]] * bin.room))
    bin.take(i, n)
    to.pool.take(i, round(n * .24))
    to.heart.take(i, 1)
    to.spray.take(i, round(min(40, wide / wides * to.spray.room)))
    if (close[i]) to.beads.take(i, round(s.beads[1] * to.beads.room / 12))
  })
}
