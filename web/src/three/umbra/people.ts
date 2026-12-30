// ТЕНИ · who throws them. A clothed body on the skeleton of ДВА ВРЕМЕНИ, a coat, long hair. Plain arrays, no GL.
import { arms, hand, head, legs, merge, mirror, trunk, type Raw, type Skin } from '../twice/flesh'
import { CHEST, HEAD, LEG, LUMBAR, NECK } from '../twice/skeleton'
import { smooth } from '../../scenes/flight'

const { sin, cos, PI, abs, min } = Math
/** What a body wears (a jacket is the same coat, cut off at the hips), and that nothing of it is there but one arm: bits of one number. */
export const COAT = 1, HAIR = 2, ARM = 4, JACKET = 9
type Ring = readonly [y: number, z: number, wide: number, deep: number]
type Bind = readonly [number, number, number]

/** A tube of cloth or hair through some rings. */
function tube(rings: readonly Ring[], bind: (y: number, side: number) => Bind, fold: (a: number, y: number) => number, n = 44): Skin {
  const pos: number[] = [], bones: number[] = [], idx: number[] = [], fine = 5 * (rings.length - 1)
  for (let i = 0; i <= fine; i++) {
    const k = min(rings.length - 2, Math.floor(i / 5)), t = smooth(i / 5 - k), r = rings[k].map((x, j) => x + (rings[k + 1][j] - x) * t)
    for (let j = 0; j < n; j++) {
      const a = 2 * PI * j / n, f = fold(a, r[0])
      pos.push(r[2] * f * cos(a), r[0], r[1] + r[3] * f * sin(a))
      bones.push(...bind(r[0], cos(a)))
      if (i) {
        const o = (i - 1) * n, m = (j + 1) % n
        idx.push(o + j, o + m, o + n + j, o + m, o + n + m, o + n + j)
      }
    }
  }
  return { pos: Float32Array.from(pos), bones: Float32Array.from(bones), idx: Uint32Array.from(idx) }
}
const ramp = (x: number, a: number, b: number) => smooth((x - a) / (b - a))
// The coat hangs from the shoulders. Below the hips its two halves go with the two legs, and the cloth between them is stretched.
const coat = () => tube([[1.5, -.03, .07, .065], [1.45, -.03, .15, .095], [1.36, -.02, .205, .125], [1.22, -.015, .195, .135], [1.04, -.005, .18, .135], [.92, 0, .21, .165], [.7, .005, .222, .185], [.45, 0, .236, .2], [.22, -.01, .246, .212]],
  (y, side) => {
    if (y > 1.24) return [CHEST, LUMBAR, .5 * ramp(y, 1.36, 1.24)]
    if (y > 1.05) return [LUMBAR, 0, ramp(y, 1.2, 1.05)]
    const leg = LEG + (side < 0 ? 0 : 3), much = ramp(y, 1, .62) * (.35 + .65 * ramp(abs(side), .05, .5))
    return [0, leg, .62 * much]
  }, (a, y) => 1 + ramp(y, 1.05, .45) * (.07 * sin(7 * a + 2 * y) + .05 * sin(11 * a + 1)))
const hair = () => tube([[1.812, -.03, .02, .02], [1.79, -.035, .06, .068], [1.72, -.05, .088, .09], [1.62, -.07, .094, .08], [1.5, -.095, .108, .066], [1.36, -.12, .104, .052], [1.24, -.135, .07, .032], [1.17, -.14, .02, .012]],
  y => y > 1.62 ? [HEAD, HEAD, 0] : y > 1.46 ? [HEAD, NECK, .8 * ramp(y, 1.62, 1.46)] : [NECK, CHEST, ramp(y, 1.46, 1.3)],
  (a, y) => 1 + ramp(y, 1.7, 1.4) * (.05 * sin(5 * a + 3 * y) + .04 * sin(9 * a - 5 * y)))

/** A scan is far too fine for a shadow: points that share a cell become one. */
function coarse(s: Skin, cell: number): Skin {
  const seen = new Map<string, number>(), to: number[] = [], pos: number[] = [], bones: number[] = [], idx: number[] = []
  for (let i = 0; i < s.pos.length; i += 3) {
    const key = [0, 1, 2].map(k => Math.round(s.pos[i + k] / cell)).join()
    let at = seen.get(key)
    if (at === undefined) {
      seen.set(key, at = pos.length / 3)
      pos.push(...s.pos.slice(i, i + 3))
      bones.push(...s.bones.slice(i, i + 3))
    }
    to.push(at)
  }
  for (let i = 0; i < s.idx.length; i += 3) {
    const t = [to[s.idx[i]], to[s.idx[i + 1]], to[s.idx[i + 2]]]
    if (t[0] !== t[1] && t[1] !== t[2] && t[2] !== t[0]) idx.push(...t)
  }
  return { pos: Float32Array.from(pos), bones: Float32Array.from(bones), idx: Uint32Array.from(idx) }
}
/** The clothes are the body itself, a little wider. */
function dress(s: Skin, wide: (x: number, y: number, z: number) => readonly number[]): Skin {
  for (let i = 0; i < s.pos.length; i += 3) s.pos.set(wide(s.pos[i], s.pos[i + 1], s.pos[i + 2]), i)
  return s
}

export function figure(scan: { hand: Raw; head: Raw }): Skin & { kind: Float32Array } {
  const right = coarse(hand(scan.hand), .0045)
  const parts = [merge([
    right, mirror(right), coarse(head(scan.head), .0065),
    dress(trunk(), (x, y, z) => y > 1.47 ? [x, y, z] : [1.1 * x, y, 1.12 * z]),
    dress(arms(), (x, y, z) => { const k = 1.3 + .06 * sin(70 * x) + .05 * sin(31 * x + 1); return [x, 1.42 + (y - 1.42) * k, -.022 + (z + .022) * k] }),
    dress(legs(), (x, y, z) => { const k = y > .1 ? 1.2 : 1, c = x < 0 ? -.1 : .1; return [c + (x - c) * k, y, z * k] }),
  ]), coat(), hair()]
  return { ...merge(parts), kind: Float32Array.from(parts.flatMap((p, i) => Array<number>(p.pos.length / 3).fill(i))) }
}
