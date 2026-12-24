import type { djType } from './atletikaMotion'

// Terminals on the 940-unit upper cut in negativeLettering. The second set
// leads current through the gaps and out to the lower row.
const crowns = [80, 164, 277, 375, 558, 611, 737, 868]
const gaps = [155, 221, 364, 487, 563, 697, 807]
const feet = [141, 233, 357, 504, 545, 705, 810]

// xy → xy, current and field channel. All the cold arcs, hot welds and
// ballistic spatter share one instanced draw. No per-point objects.
export function djArcs() {
  // Two generations of 12 large, 20 medium and 12 small trees, then sparks.
  // 2 * (12*876 + 20*176 + 12*60) + 2477 strokes and one scratch endpoint.
  const data = new Float32Array(32768 * 6)
  let cursor = 0, seed = 0, aspect = 1
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const signed = () => 2 * rand() - 1

  function stroke(ax: number, ay: number, bx: number, by: number, n: number, power: number,
    channel: number, rough: number, reach: number, taper: number) {
    const base = cursor, end = base + 6 * n
    data[base] = ax
    data[base + 1] = ay
    data[end] = bx
    data[end + 1] = by
    let amp = rough * Math.hypot((bx - ax) * aspect, by - ay)
    for (let step = n * 3; step >= 6; step /= 2) {
      for (let i = base + step; i < end; i += 2 * step) {
        const f = .5 + .12 * signed(), a = i - step, b = i + step
        data[i] = data[a] * (1 - f) + data[b] * f + signed() * amp / aspect
        data[i + 1] = data[a + 1] * (1 - f) + data[b + 1] * f + signed() * amp
      }
      amp *= .57
    }
    for (let i = base; i < end; i += 6) {
      const t = (i - base) / (end - base)
      data[i + 2] = data[i + 6]
      data[i + 3] = data[i + 7]
      const lit = Math.min(1, Math.max(0, (reach - t) * n))
      data[i + 4] = power * (1 - taper * t) * (.93 + .18 * rand()) * lit
      data[i + 5] = channel
    }
    cursor = end
    return base
  }

  function split(base: number, n: number, dx: number, dy: number, depth: number, power: number,
    channel: number, reach: number) {
    const forks = depth ? (depth === 1 ? 3 : 2) : (n === 128 ? 11 : n / 16)
    const side = signed() < 0 ? -1 : 1
    for (let j = 0; j < forks; j++) {
      const i = Math.floor(n * (.07 + .81 * (j + rand()) / forks))
      const x = data[base + i * 6], y = data[base + i * 6 + 1]
      // Two long return paths. Let finer twigs splay further from their parent.
      const long = n === 128 && (j === 1 || j === 6)
      const theta = (long ? .37 + .48 * rand() : .47 + .13 * depth + .83 * rand()) * (j % 2 ? side : -side)
      const d = long ? .31 + .19 * rand() : .075 + .054 * depth + (.29 + .08 * depth) * rand() ** 2
      const a = d * Math.cos(theta), b = d * Math.sin(theta)
      const u = dx * a - dy * b / aspect, v = dy * a + dx * b * aspect
      const k = n / 4, age = (reach - i / n) / d
      const weight = power * (long ? .93 : .49 + .25 * rand()) * (1 - (depth ? .48 : .12) * i / n)
      const hue = !depth && (j === 1 || rand() < .22) ? 1 - channel : channel
      const from = stroke(x, y, x + u, y + v, k, weight, hue, .17 + .013 * depth, age, long ? .72 : .85)
      if (k >= 8) split(from, k, u, v, depth + 1, weight, hue, age)
    }
  }

  return (time: number, screen: number, layout: ReturnType<typeof djType>, hats: number, live: boolean) => {
    aspect = screen
    cursor = 0
    const [top, silver, red, low] = layout.rows
    const x = (u: number) => .5 + (u / 940 - .5) * layout.widths[0]
    let lane = 0

    // Phase the channels separately. A leader reaches its destination in
    // 60 ms. Keep the last path as a decaying trace through the hand-off.
    function bolt(ax: number, ay: number, bx: number, by: number, power: number, n: number, channel = 0) {
      const period = .215 + (lane * 7 % 11) * .014
      const t = time / period + lane * .618034
      const cycle = Math.floor(t), age = period * (t - cycle), fade = age / .085
      const key = Math.imul(++lane, 0x69c13)
      for (let past = 0; past <= (fade < 1 ? 1 : 0); past++) {
        seed = key ^ Math.imul(cycle - past, 0x369dea0f)
        const gain = past ? 1 - fade * fade * (3 - 2 * fade) : 1
        const w = power * gain * (.89 + .23 * rand())
        const reach = past ? 3 : age / .061
        const base = stroke(ax, ay, bx, by, n, w, channel, .123, reach, .19)
        split(base, n, bx - ax, by - ay, 0, w, channel, reach)
      }
    }

    // Hot fragments accelerate downwards. Short incandescent strokes at
    // the root, cooler, longer ones thrown beyond the burst.
    function weld(px: number, py: number, power: number, id: number) {
      seed = (id + 5) * 77491
      const count = Math.floor((108 + 87 * Math.min(hats, 1)) * power)
      for (let i = 0; i < count; i++) {
        const angle = rand() * Math.PI * 2
        const f = (time * (2.4 + rand() * 2.2) + rand()) % 1
        const speed = (.029 + .246 * rand() ** 2.4) * power
        const dx = speed * Math.cos(angle) / aspect, dy = speed * Math.sin(angle) - .035
        const t = f * (.52 + .48 * f), h = .029 + .016 * rand()
        const ox = px + dx * t, oy = py + dy * t + .022 * t * t
        const stride = Math.min(.023 + .12 * rand(), .016 / speed)
        const hot = f < .5
        const w = (.42 + .55 * rand()) * (1 - f * .48) * power
        stroke(ox, oy, ox + dx * stride, oy + (dy + h * t) * stride, 1, w, hot ? 2 : 3, 0, 1, 0)
      }
    }

    for (const side of [-1, 1]) {
      const X = (u: number) => .5 + side * u
      const hue = side < 0 ? 0 : 1
      const outer = x(side < 0 ? crowns[0] : crowns[7])
      const shoulder = x(side < 0 ? crowns[2] : crowns[5])
      const temple = x(side < 0 ? crowns[3] : crowns[4])
      // Aim through the mask. The live matte intercepts these channels at
      // the real hair and shoulder contours. Every exit still lands on type.
      if (live) {
        bolt(X(.243), -.018, X(.005), top * .49, 1.04, 128, hue)
        bolt(X(.345), -.028, X(.019), top * .65, .65, 128, 1 - hue)
        bolt(X(.514), .014, X(.017), top * .95, 1.22, 128, 1 - hue)
        bolt(X(.514), .142, X(.052), top * .84, .68, 128, hue)
      } else {
        bolt(X(.122), -.018, temple, top, 1.04, 128, hue)
        bolt(X(.358), -.028, temple, top, .65, 128, 1 - hue)
        bolt(X(.514), .014, shoulder, top, 1.22, 128, 1 - hue)
        bolt(X(.514), .122, shoulder, top, .68, 128, hue)
      }
      bolt(X(.486), -.03, shoulder, top, 1.12, 128, hue)
      bolt(X(.516), top * .49, outer, top, .96, 128, 1 - hue)
      bolt(X(.36), -.02, outer, top, .62, 64, hue)
      bolt(X(.529), top * .88, outer, top, .66, 64, 1 - hue)
      bolt(outer, top, x(side < 0 ? 5 : 935), red, .52, 64, hue)
    }

    for (let i = 0; i < crowns.length; i++) {
      const px = x(crowns[i])
      weld(px, top, !i || i === 7 ? 1.46 : i === 3 || i === 5 ? 1.10 : .87, i)
      if (i === 7) break
      bolt(px, top, x(crowns[i + 1]), top, .68, 64, i % 2)
      // Re-strike an adjacent corner from the upper edge of the letter.
      const toe = x(gaps[i]) + .015 * (i % 2 ? 1 : -1)
      bolt(px, top, toe, top + silver * (.19 + .19 * (i % 3)), .48, 32, 1)
      const a = x(gaps[i]), b = x(feet[i]), y = top + silver
      bolt(a, top, b, y, .61, 64, i % 2)
      weld(b, y, .59, i + 8)
      if (i % 2 === 0 || i === 5) {
        bolt(b, y, b + (i < 3 ? -.025 : .021), red + low * (.13 + .095 * (i % 3)), .46, 32, 1 - i % 2)
      }
    }
    return data.subarray(0, cursor)
  }
}
