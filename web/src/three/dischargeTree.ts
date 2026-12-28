import type { Stroke } from '../scenes/dischargeMotion'

// Each admitted strike builds a fresh path in stage heights. The buffer
// stores both endpoints with their charge, plus one scratch endpoint.
export const stride = 8
type Point = [number, number, number]

export function dischargeTree() {
  const data = new Float32Array(32769 * stride)
  let seed = 1, cursor = 0
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const signed = () => 2 * rand() - 1
  const point = (i: number): Point => [data[i], data[i + 1], data[i + 2]]

  function draw(stroke: Stroke) {
    seed = stroke.seed
    cursor = 0
    const { kind, bass, hats } = stroke
    const small = kind === 'leader', first = kind === 'drop'
    const x = signed() * (first ? .126 : .36), y = signed() * (first ? .072 : .179)
    const hub: Point = [x, y, 0]

    // Unequal steps with lateral offsets preserve long straight runs
    // and sudden changes of direction.
    function arm(a: Point, b: Point, power: number, taper: number, tier = 0): number {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy)
      const n = 2 ** Math.round(Math.log2(Math.max(4, len * (tier ? 223 : 274))))
      const start = cursor, end = start + n * stride
      if (end >= data.length || (tier && end > data.length - 4096 * stride)) return 0
      data.set(a, start)
      data.set(b, end)
      let amp = (tier ? .21 : .175) * (.8 + .39 * rand()) * stroke.bend
      for (let step = n * stride / 2; step >= stride; step /= 2) {
        for (let i = start + step; i < end; i += 2 * step) {
          const fraction = .5 + .178 * signed()
          const lateral = signed() * amp
          for (let k = i; k < i + 3; k++) {
            data[k] = data[k - step] * (1 - fraction) + data[k + step] * fraction
          }
          data[i] -= dy * lateral
          data[i + 1] += dx * lateral
          data[i + 2] += .46 * len * amp * signed()
        }
        amp *= .531
      }
      data[start + 3] = power
      for (let i = start; i < end; i += stride) {
        const t = (i + stride - start) / (end - start)
        data[i + stride + 3] = power * (1 - taper * t) * (1 + .097 * signed())
        data.copyWithin(i + 4, i + stride, i + stride + 4)
      }
      cursor = end
      const fork = start + Math.floor(n * (.22 + .36 * rand())) * stride
      if (tier === 2) return fork

      // The long split forks are sparse, with a finer crooked fringe.
      const spacing = tier ? 9 : Math.round(15 - 5 * hats)
      for (let j = 4; j < n - 3; j += spacing + Math.floor(13 * rand())) {
        const i = start + j * stride
        const root = point(i), side = rand() < .5 ? -1 : 1
        const ahead = Math.min(end - stride, i + 12 * stride), prev = i - 4 * stride
        const heading = Math.atan2(data[ahead + 1] - data[prev + 1], data[ahead] - data[prev])
        const angle = heading + side * (.29 + rand() * .99)
        const size = Math.min(len, .96) * (.057 + .434 * rand() ** 2) * (1 - .59 * j/n)
        const tip: Point = [root[0] + size * Math.cos(angle), root[1] + size * Math.sin(angle),
          root[2] + .59 * size * signed()]
        if (small && (tip[0] - x) * (root[0] - x) < 0) continue
        const weight = data[i + 3] * ((first && !tier ? .458 : .31) + .34 * rand())
        arm(root, tip, weight, first ? .833 : .9, tier + 1)
      }
      return fork
    }

    const polarity = rand() < .5 ? -1 : 1
    const left: Point = [-1.09, polarity * (.07 + .47 * rand()), .09 * signed()]
    const right: Point = [1.09, -polarity * (.09 + .4 * rand()), .09 * signed()]
    const heat = 1 + .155 * bass
    if (small) {
      const gap = .248 + .142 * rand()
      arm(left, [x - gap, y + .073 * signed(), 0], .79 * heat, .76)
      arm(right, [x + gap, y + .063 * signed(), 0], .68 * heat, .75)
    } else if (kind === 'snare') {
      const upper = arm(hub, [x + .383 * signed(), .68, .14], heat, .32)
      arm(hub, [x + .578 * signed(), -.64, -.14], 1.07 * heat, .49)
      arm(point(upper), polarity < 0 ? left : right, .847, .59)
    } else {
      const west = arm(hub, left, (first ? 1.28 : 1.12) * heat, .42)
      const east = arm(hub, right, (first ? 1.36 : 1.05) * heat, .41)
      arm(point(west), [-.68 + .32 * signed(), -.64 * polarity, .21], (first ? 1.095 : .978) * heat, first ? .44 : .59)
      if (first || rand() < .58) {
        arm(hub, [.47 + .47 * rand(), .69 * polarity, .29], (first ? 1.13 : 1.04) * heat, .52)
      }
      if (first) {
        arm(point(east), [1.13, .363 * polarity, .168], 1.1, .38)
        arm(hub, [.23 * signed(), -.649 * polarity, .48], 1.085, .41)
        arm(point(west), [-.497, .681 * polarity, -.242], .995, .49)
      }
    }
    if (!small) {
      // One admission feeds a whole field of independent leaders. The four
      // outer banks reach in from different edges around the central weld.
      const banks = first ? 7 : kind === 'snare' ? 6 : 5
      for (let i = 0; i < banks; i++) {
        const sx = (i % 2 ? -1 : 1) * polarity
        const sy = i % 4 < 2 ? -1 : 1
        const vertical = rand() < (kind === 'snare' ? .32 : .65)
        const top: Point = [sx * (.267 + .472 * rand()), sy * .629, .18 * signed()]
        const side: Point = [sx * 1.044, sy * (.168 + .236 * rand()), .126 * signed()]
        const tip: Point = vertical
          ? [sx * (.217 + .52 * rand()), sy * (.074 - .367 * rand()), .186 * signed()]
          : [sx * (.016 + .322 * rand()), sy * (.028 + .406 * rand()), .205 * signed()]
        const power = (first ? 1.03 : .887) + .205 * rand() + .061 * bass
        const fork = arm(vertical ? top : side, tip, power, .51 + .23 * rand())
        if (first || i < 2 || rand() < .39) {
          arm(point(fork), vertical ? side : top, .68 + .23 * rand(), .64)
        }
      }
    }
    return { count: cursor / stride, hub }
  }
  return { data, draw }
}
