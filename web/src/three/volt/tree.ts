// АТЛЕТИКА ЗВУКА · how the current finds its way: a strike (one channel, older strokes close beside it, the branches of its leader),
// and small arcs that jump or creep. As in photos of lightning: straight little pieces and sharp turns at every scale, a branch where
// the channel turns away from its old direction, long bare stretches in between. Pure logic, no GL.
import type { P3 } from './letters'

/** One piece: from xyz, power · to xyz, power · when the leader comes by (0…1), what it is, how far along its branch, a die of its own. */
export const STRIDE = 12, STRIKES = 16, GREAT = 1000, ARCS = 48, SMALL = 200, SLOTS = STRIKES + ARCS, MOST = STRIKES * GREAT + ARCS * SMALL
export const CHANNEL = 0, OLDER = .5, BRANCH = 1
/** Where the pieces of a slot begin, and how many it may have. The strikes come first, then the small arcs. */
export const room = (slot: number) => slot < STRIKES ? [slot * GREAT, GREAT] as const : [STRIKES * GREAT + (slot - STRIKES) * SMALL, SMALL] as const
type V = [number, number, number]
type When = readonly [number, number]
const { hypot, tan, min, max, floor, abs } = Math
const ROUGH = .085 // how far a way is pushed aside at every cut: turns of 16° on average, as Hill measured them on photos
export const add = (a: P3, b: P3, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: P3, b: P3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: P3): V => add([0, 0, 0], a, 1 / (hypot(...a) || 1))
export const far = (a: P3, b: P3) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const length = (l: readonly P3[]) => l.reduce((s, p, i) => i ? s + far(l[i - 1], p) : 0, 0)

/** `deep`: how much it leaves the plane of the picture; 0 on a flat poster. */
export function bolts(deep = 1) {
  const data = new Float32Array(MOST * STRIDE), used = new Int32Array(SLOTS), ways: { legs: V[][]; piece: number }[] = []
  let seed = 1, next = 0, end = 0
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, signed = () => 2 * rand() - 1, bell = () => 2 * (rand() + rand() + rand()) - 3
  const aside = (d: P3) => unit(cross(d, [deep * signed(), deep * signed(), 1]))

  /** Cut unevenly, pushed aside, cut again. What is shorter than a `piece` stays straight. */
  function crook(a: P3, b: P3, piece: number, rough = ROUGH): V[] {
    const out: V[] = [[...a]], cut = (a: P3, b: P3) => {
      const d = add(b, a, -1), len = hypot(...d)
      if (len < piece * (.6 + 1.3 * rand())) { out.push([...b]); return }
      const m = add(add(a, d, .5 + .22 * signed()), aside(unit(d)), len * rough * bell() * (len > 12 * piece ? .8 : 1.05) * (rand() < .07 ? 1.8 : 1)) // angular in small, calm in large: no snake
      cut(a, m)
      cut(m, b)
    }
    cut(a, b)
    return out
  }
  function lay(line: readonly P3[], power: number, tip: number, when: When, kind: number) {
    const steps = line.length - 1
    for (let i = 0; i < steps && next < end; i++) {
      const o = next++ * STRIDE, to = (k: number) => power * (1 + (tip - 1) * k / steps)
      data.set([...line[i], to(i), ...line[i + 1], to(i + 1), when[0] + (when[1] - when[0]) * i / steps, kind, (i + 1) / steps, rand()], o)
    }
  }
  /** Where a way turns hard, its old direction goes on as a branch: thin, most of them short, and never back to the channel. */
  function fork(line: readonly V[], power: number, when: When, piece: number, bushy: number, tier = 0) {
    const n = line.length - 1, len = length(line), gap = () => 1 + floor(n * (tier ? .1 + .3 * rand() : .012 + .2 * rand() ** 2.4) / bushy)
    const ahead = (i: number) => unit(add(line[min(n, i + 3)], line[i], -1)), behind = (i: number) => unit(add(line[i], line[max(0, i - 3)], -1))
    for (let i = gap(); i < n - 1; i += gap()) {
      for (let j = i + 1; j < min(n - 1, i + 5); j++) if (dot(ahead(j), behind(j)) < dot(ahead(i), behind(i))) i = j
      const d = behind(i), bend = add(d, ahead(i), -1), off = add(bend, d, -dot(bend, d)), side = hypot(...off) > .1 ? unit(off) : aside(d)
      const t = i / n, big = !tier && rand() < .2, long = tier ? len * (.15 + .3 * rand()) : len * (big ? .14 + .22 * rand() : .02 + .09 * rand() ** 1.5) * (1.2 - .5 * t), strong = power * (tier ? .4 + .2 * rand() : big ? .34 + .14 * rand() : .16 + .16 * rand())
      const twig = crook(line[i], add(line[i], unit(add(d, side, tan(.2 + .6 * rand()))), long), .75 * piece, 1.35 * ROUGH), come = when[0] + (when[1] - when[0]) * t, span: When = [come, min(1, come + (when[1] - when[0]) * long / len)]
      lay(twig, strong, .2, span, BRANCH)
      if (tier < 2 && twig.length > 9) fork(twig, strong, span, piece, 1, tier + 1)
    }
  }
  /** The same way, but some stretches of it are found anew. */
  function renew(way: readonly V[], piece: number, share: number): V[] {
    const out: V[] = []
    for (let i = 0; i < way.length - 1;) {
      const n = min(way.length - 1, i + 4 + floor(12 * rand()))
      out.push(...(rand() < share ? crook(way[i], way[n], piece) : way.slice(i, n + 1)).slice(0, -1))
      i = n
    }
    return [...out, way.at(-1)!]
  }
  function open(slot: number, from: number) {
    const [start, size] = room(slot)
    seed = 1 + abs(floor(from * 7919 + 83539)) % 2147483646
    for (let i = 0; i < 4; i++) rand()
    next = start
    end = start + size
  }
  /** Pieces that are left from the last time have no power. */
  function close(slot: number) {
    const [start] = room(slot), count = next - start
    if (count < used[slot]) data.fill(0, next * STRIDE, (start + used[slot]) * STRIDE)
    const wrote = max(count, used[slot])
    used[slot] = count
    return [start, wrote] as const
  }
  function write(slot: number, force: number, bushy: number) {
    const { legs, piece } = ways[slot], lens = legs.map(length), all = lens.reduce((a, b) => a + b, 0)
    let gone = 0
    const when = lens.map((l): When => [gone / all, (gone += l) / all]), power = (i: number) => max(.5, .74 ** i)
    // The channel comes first: when the room is short, only branches are missing.
    legs.forEach((l, i) => lay(l, power(i), 1, when[i], CHANNEL))
    for (let g = 0; g < (force > .7 ? 1 : 0); g++) legs.forEach((l, i) => {
      const off = aside(unit(add(l.at(-1)!, l[0], -1))), wide = (g % 2 ? -1 : 1) * piece * (.35 + .5 * rand()), beside = l.map((p, k) => add(p, off, wide * min(1, 7 * min(k, l.length - 1 - k) / l.length)))
      lay(renew(beside, piece, .45), power(i) * (.3 - .08 * g), 1, when[i], OLDER)
    })
    legs.forEach((l, i) => fork(l, power(i), when[i], piece, bushy))
    const line = legs.flat(), spine = Array.from({ length: 9 }, (_, k) => line[Math.round(k / 8 * (line.length - 1))])
    return { wrote: close(slot), spine }
  }
  return {
    data,
    /** A strike along a route of contacts. `piece`: how long its straight pieces are. Returns the pieces it wrote, and the spine for the lamps. */
    strike(slot: number, from: number, route: readonly P3[], piece: number, force: number) {
      open(slot, from)
      ways[slot] = { legs: route.slice(1).map((b, i) => crook(route[i], b, piece)), piece }
      return write(slot, force, 1.4 * force)
    },
    /** Another stroke through the same channel: most of the way stays and goes along with what it stands on, every branch is new. */
    again(slot: number, from: number, route: readonly P3[], force: number) {
      open(slot, from)
      const way = ways[slot]
      way.legs = way.legs.map((l, i) => {
        const a = add(route[i], l[0], -1), b = add(route[i + 1], l.at(-1)!, -1)
        return renew(l.map((p, k) => add(add(p, a, 1 - k / (l.length - 1)), b, k / (l.length - 1))), way.piece, .35)
      })
      return write(slot, force, .55 * force)
    },
    /** One small arc from metal to metal. */
    arc(slot: number, from: number, a: P3, b: P3, power: number, piece = far(a, b) / 14) {
      open(slot, from)
      const line = crook(a, b, piece, 1.5 * ROUGH)
      lay(line, power, 1, [0, 1], CHANNEL)
      fork(line, power, [0, 1], piece, .8)
      return close(slot)
    },
    /** Arcs that creep along given lines, away from a contact. */
    creep(slot: number, from: number, lines: readonly (readonly P3[])[], power: number) {
      open(slot, from)
      for (const l of lines) {
        if (l.length < 2) continue
        const piece = .55 * length(l) / (l.length - 1), line = l.slice(1).flatMap((p, i) => crook(l[i], p, piece, 2.2 * ROUGH).slice(i ? 1 : 0)), strong = power * (.7 + .5 * rand())
        lay(line, strong, .35, [0, 1], CHANNEL)
        fork(line, strong, [0, 1], piece, .7)
      }
      return close(slot)
    },
  }
}
