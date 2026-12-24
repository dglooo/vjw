import { crowns } from '../scenes/atletikaArcs'
import type { djType } from '../scenes/atletikaMotion'
import { smooth } from '../scenes/flight'

// World units are stage heights. The print is the z=0 plane. Each vertex
// carries how much it follows the far anchor as the live contour moves.
type Point = [x: number, y: number, z: number, rim: number]
const blue = 0, white = 1, cyan = 2, amber = 3, spark = 4, weld = 5
export const stride = 12
export function mantleStorm() {
  // Two generations of 12 long trees, 12 halo trees, 7 bridges and 20 impacts.
  // 2*(12*740 + 12*260 + 7*68 + 20*(1+104+3*8)), plus a scratch endpoint.
  const data = new Float32Array(32768 * stride)
  const aim = new Float32Array(12 * 2)
  let cursor = 0, seed = 0, from = -1, to = -1
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const signed = () => 2 * rand() - 1

  function path(x: number, y: number, z: number, dx: number, dy: number, dz: number,
    n: number, weight: number, kind: number, reach: number, root: number, end: number,
    bow = 0, bend = 0, depth = 0) {
    const base = cursor, last = base + stride * n
    data[base] = x
    data[base + 1] = y
    data[base + 2] = z
    data[last] = x + dx
    data[last + 1] = y + dy
    data[last + 2] = z + dz
    let amp = Math.hypot(dx, dy, bow) * (n >= 64 ? .092 : .165)
    for (let s = n * stride / 2; s >= stride; s /= 2) {
      const mid = s === n * stride / 2
      for (let i = base + s; i < last; i += 2 * s) {
        const f = .5 + .14 * signed()
        for (let k = i; k < i + 3; k++) {
          data[k] = (1 - f) * data[k - s] + f * data[k + s] + amp * signed()
        }
        if (mid) {
          data[i] += bow
          data[i + 1] += bend
          data[i + 2] += depth
        }
      }
      amp *= .574
    }
    const taper = n >= 64 ? .13 : n === 32 && kind === blue ? .41 : .81
    for (let i = base; i < last; i += stride) {
      const t = (i - base) / (last - base)
      data[i + 3] = root + (end - root) * t
      data[i + 4] = data[i + stride]
      data[i + 5] = data[i + stride + 1]
      data[i + 6] = data[i + stride + 2]
      data[i + 7] = root + (end - root) * (t + 1 / n)
      data[i + 8] = weight * (1 - taper * t) * (.9 + .19 * rand()) * smooth((reach - t) * n)
      data[i + 9] = kind
      data[i + 10] = from
      data[i + 11] = to
    }
    cursor = last
    return base
  }

  function fork(base: number, n: number, dx: number, dy: number, dz: number, weight: number,
    kind: number, reach: number) {
    const count = n === 128 ? 9 : n === 64 ? 7 : n === 8 ? 2 : 3
    const side = signed() < 0 ? -1 : 1
    for (let j = 0; j < count; j++) {
      const i = Math.floor(n * (.06 + .82 * (j + rand()) / count))
      const p = base + i * stride, root = data[p + 3]
      const long = n >= 64 && (j === 1 || j === 5)
      const angle = (j % 2 ? side : -side) * ((long ? .38 : .62) + .76 * rand())
      const len = long ? .27 + .19 * rand() : .082 + .31 * rand() ** 1.8
      const a = len * Math.cos(angle), b = len * Math.sin(angle)
      const u = a * dx - b * dy, v = b * dx + a * dy
      const w = len * dz + signed() * Math.hypot(u, v)
      const power = weight * (long ? .76 : .48 + .26 * rand()) * (1 - .25 * i / n)
      const hue = kind === amber || (long && j === 1) ? kind : white
      const growth = (reach - i / n) / len
      const child = path(data[p], data[p + 1], data[p + 2], u, v, w, n / 4, power, hue, growth, root, root)
      if (n >= 32) fork(child, n / 4, u, v, w, power, hue, growth)
    }
  }

  function impact([x, y, z, slot]: Point, age: number, gain: number, snap: number, hats: number) {
    if (age < 0) return
    const rim = slot >= 0, side = x < 0 ? -1 : 1
    const angle = rim ? (side < 0 ? Math.PI + .24 : -.24) : -Math.PI / 2
    from = to = slot
    const id = seed
    if (gain > 0) {
      path(x, y, z, 0, 0, 0, 1, gain, weld, 1, 0, 0)
      for (let i = -1; i <= 1; i++) {
        const a = angle + i * 1.01 + signed() * .49
        const r = (.024 + .067 * rand()) * (1 + .28 * hats)
        path(x, y, z, r * Math.cos(a), r * Math.sin(a), .09 * signed(), 8, gain * .75,
          rim ? amber : white, age / .043, 0, 0)
      }
    }
    // Spark clocks survive the branch hand-off. The drum pressure changes
    // flight only, never the light. Integrate the same arc at both ends.
    seed = id
    const impulse = Math.sqrt(snap), sinceHit = snap > 0 ? -.1 * Math.log(snap) : 0
    const advance = (t: number) => t + Math.min(t, sinceHit) * impulse
    for (let i = 0; i < 104; i++) {
      const t = age - .115 * rand() ** 2, life = .162 + .232 * rand()
      const a = angle + signed() * (i % 4 ? .91 + .44 * hats : 1.92)
      const speed = .18 + 1.44 * rand() ** 2.1
      const vz = i % 8 ? signed() * .96 : 1.58 + .65 * rand()
      const power = .59 + .62 * rand(), trail = .004 + .016 * rand()
      if (t <= 0 || t >= life) continue
      const vx = speed * Math.cos(a), vy = speed * Math.sin(a)
      const tail = Math.max(0, t - trail), back = advance(tail), front = advance(t)
      data[cursor++] = x + back * vx
      data[cursor++] = y + back * vy + .91 * tail * tail
      data[cursor++] = z + back * vz
      data[cursor++] = 0
      data[cursor++] = x + front * vx
      data[cursor++] = y + front * vy + .91 * t * t
      data[cursor++] = z + front * vz
      data[cursor++] = 0
      data[cursor++] = power * (1 - smooth(t / life))
      data[cursor++] = spark
      data[cursor++] = slot
      data[cursor++] = slot
    }
  }

  function draw(time: number, aspect: number, layout: ReturnType<typeof djType>, live: boolean,
    crossing: boolean, snap: number, hats: number) {
    const top = layout.rows[0]
    cursor = 0
    let lane = 0

    function bolt(a: Point, b: Point, n: number, power: number, kind: number,
      bow = 0, bend = 0, depth = 0, hit = false) {
      const period = .246 + (lane * 7 % 11) * .012
      const beat = time / period + lane * .618034
      const cycle = Math.floor(beat), elapsed = (beat - cycle) * period
      const key = Math.imul(++lane, 0x69c13)
      const flight = n === 128 ? .062 : .047
      for (let past = 0; past <= 1; past++) {
        const age = elapsed + past * period
        const gain = past ? 1 - smooth(elapsed / .094) : 1
        const id = key ^ Math.imul(cycle - past, 0x369dea0f)
        if (gain > 0) {
          seed = id
          from = a[3]
          to = b[3]
          const w = power * gain * (.89 + .23 * rand())
          const u = b[0] - a[0], v = b[1] - a[1], z = b[2] - a[2]
          const growth = age / flight
          const p = path(a[0], a[1], a[2], u, v, z, n, w, kind, growth, 0, 1,
            bow * (1 + .34 * signed()), bend, depth * (1 + .28 * signed() + .35 * snap))
          fork(p, n, u, v, z, w, kind, growth)
        }
        if (hit) {
          seed = id ^ 0x44ab65
          impact(b, age - flight, gain, snap, hats)
        }
      }
    }

    const steel: Point[] = crowns.map(x => [(x / 940 - .5) * layout.widths[0] * aspect, top, 0, -1])
    for (let i = 0; i < 7; i++) bolt(steel[i], steel[i + 1], 32, .73, blue, 0, -.019, -.035)
    for (const side of [-1, 1]) {
      const cut = (i: number) => steel[side < 0 ? i : 7 - i]
      const swing = .082 * Math.sin(time * 2.23 + side)
      const edge = (u: number, y: number, z: number): Point =>
        [side * u * aspect * (1 - z), .5 + (y * top - .5) * (1 - z), z, -1]

      // Throw the outer pair toward the lens. The ceiling strikes and
      // opponents pass behind them and dive into the four moving terminals.
      lane = side < 0 ? 7 : 19
      bolt(edge(.53, .39 + swing, .18), cut(0), 128, .95, blue, 0, -.029, .099, true)
      bolt(edge(.34 - side * .049, -.095, -.27), cut(1), 128, .86, blue, 0, 0, .048, true)
      bolt(edge(.532, .85 - swing, -.09), cut(2), 128, .89, crossing ? white : blue, 0, -.019, .052, true)
      bolt(edge(.21, -.075, .013), cut(3), 128, .84, blue, side * .062, 0, -.19, true)

      const rim: Point[] = []
      if (live) {
        for (let i = 0; i < 6; i++) {
          const j = i + (side < 0 ? 0 : 6)
          const y = top * (.156 + i * .144 + .034 * Math.sin(time * 2.4 + j * 1.56))
          const x = side * (.109 + .17 * smooth((y - .321) / .148))
          aim[2 * j] = x
          aim[2 * j + 1] = y
          rim.push([x, y, 0, j])
        }
      }
      if (crossing) {
        const left = side < 0
        bolt(edge(.539, .095 + swing, .18), live ? rim[left ? 2 : 1] : cut(3),
          128, 1.22, left ? white : cyan, 0, -.018, .031)
        bolt(edge(.542, .68 - swing, -.25), live ? rim[left ? 4 : 3] : cut(2),
          128, 1.18, left ? cyan : white, 0, .038, .107)
      }
      if (!live) continue

      // Orange return strokes curl between the hairline, shoulder and
      // steel. The GPU solves each of the twelve contacts on the real mask.
      const flare = side * (.109 + .033 * Math.sin(time * 2.71 + side))
      bolt(edge(.21, -.043, -.122), rim[0], 64, .88, amber, flare * .43, .011, .15, true)
      bolt(rim[0], rim[1], 64, .83, amber, flare, -.024, .11, true)
      bolt(cut(1), rim[2], 64, .98, amber, flare, -.123, -.09, true)
      bolt(rim[1], rim[3], 64, .91, amber, flare * 1.54, .019, .17, true)
      bolt(rim[2], rim[4], 64, .88, amber, flare, .048, .12, true)
      bolt(cut(0), rim[5], 64, .96, amber, flare * .23, -.07, .04, true)
    }
    return cursor / stride
  }
  return { data, aim, draw }
}
