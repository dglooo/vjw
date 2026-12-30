// ЖИДКИЙ КУБ · what hangs in the air beside it: small cubes, beads, and a few big drops almost at the glass. Pure logic, no GL.
import { smooth } from '../../scenes/flight'
import type { P3, Seat } from './splash'
type Node = readonly [u: number, v: number, n: number, r: number]
/** Read off the approved picture, in the frame of the wound. */
const CUBES: readonly Node[] = [[.697, 1.196, 1.055, .071], [.838, .809, .796, .041], [.814, .795, .611, .03], [.694, .473, .998, .076], [.77, .523, .561, .039], [.041, .606, .45, .048], [.714, .107, 1.071, .064]]
const BEADS: readonly Node[] = [[.606, 1.499, 1.192, .029], [.493, 1.365, .718, .024], [.696, 1.17, .892, .029], [.582, 1.393, .981, .017], [.148, 1.344, .628, .017], [.686, .747, 1.375, .021], [.701, .893, .819, .02], [-.017, .412, 1.713, .055], [-.026, .429, 1.863, .058], [.046, .309, 1.756, .025], [.825, .444, 1.139, .014], [.766, .388, 1.364, .014], [.768, .323, 1.194, .016], [.69, .283, .786, .026], [.692, .364, .657, .02], [.853, .662, 1.233, .012], [.841, .732, 1.393, .014], [.726, 1.367, 1.29, .008], [.601, 1.3, .822, .011], [.557, 1.426, 1.116, .01], [.334, 1.479, .724, .009], [.701, 1.082, 1.488, .008], [.772, .64, .981, .011], [.761, .221, 1.003, .012], [.549, .071, 1.335, .029], [.629, .826, 1.488, .022], [.639, .064, .82, .029]]
const NEAR: readonly Node[] = [[-.775, .08, 1.991, .112], [-.906, .005, 1.898, .049], [-.89, -.037, 2.057, .094], [-1.023, -.049, 1.98, .069], [-1.072, -.041, 1.896, .042], [-1.142, -.056, 1.843, .045], [-1.185, -.065, 1.761, .031]]
export const DROPS = 84, STRIDE = 10 // middle + size, turn, kind + stretch

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }
interface Drop { home: Node; cube: boolean; axis: P3; seed: number }

const all: readonly Drop[] = Array.from({ length: DROPS }, (_, i) => {
  const h = (k: number) => hash(i * 7.31 + k * 1.7), a = h(1) * 6.283, z = 2 * h(2) - 1, r = Math.sqrt(1 - z * z), axis: P3 = [r * Math.cos(a), z, r * Math.sin(a)]
  const drawn = [...NEAR, ...CUBES, ...BEADS], cube = i >= NEAR.length && i < NEAR.length + CUBES.length || i >= drawn.length && h(3) > .8
  // The rest circle the solid on their own ways.
  const way = h(4) * 6.283, far = 1.5 + 1.3 * h(5), home: Node = drawn[i] ?? [1 - far * Math.cos(way), .12 + 2.1 * h(6), far * Math.abs(Math.sin(way)) - .6 * h(9), cube ? .014 + .03 * h(7) ** 2 : .005 + .028 * h(7) ** 4]
  return { home, cube, axis, seed: h(8) }
})

export interface Swarm { glass: boolean; drawn: number; push: number; fall: number; tick: number; hat: number; flown: number }
export function drops() {
  const data = new Float32Array(DROPS * STRIDE)
  return {
    data,
    /** `glass`: with the big drops at the lens. `drawn` 0…1: how many of them the solid has taken in. `push`: how far they are thrown out. */
    lay({ at, along, out }: Seat, mid: P3, t: number, s: Swarm, share: number) {
      all.forEach(({ home: [u, v, n, r], cube, axis, seed }, i) => {
        const near = i < NEAR.length, k = near ? 1 : 1 + s.push * (.5 + seed), turn = 6.283 * seed, slow = near ? .02 : .05
        const a = u + slow * Math.sin(t * (.5 + seed) + turn), c = Math.max(n, .05) * k + slow * Math.sin(t * (.4 + seed) + 2 * turn)
        const p = [0, 1, 2].map(q => at[q] + along[q] * a + out[q] * c)
        p[1] = mix(.9, v, k) + slow * Math.sin(t * (.6 + seed) + 3 * turn)
        if (near) p[1] = v
        // One after another they are pulled in; the last ones are the big drops at the glass.
        const order = near ? 1 - .02 * i : ((i * 37) % DROPS) / DROPS * .9, gone = smooth((s.drawn * 1.06 - order) / .06)
        for (let q = 0; q < 3; q++) p[q] = mix(p[q], mid[q], gone * gone)
        p[1] -= s.fall * (.6 + .8 * seed)
        const own = !near && (i * 7 + s.tick * 13) % 19 === 0 ? s.hat : 0, half = .5 * (turn + t * (cube ? .25 + .5 * seed : .1) + s.flown * (cube ? 2 + 3 * seed : 0) + own * .7)
        const stretch = cube ? 0 : Math.min(1.5, .8 * s.fall) + .5 * own * Math.sin(t * 90)
        const w = Math.sin(half), size = r * (1 - gone) * ((near ? s.glass : i / DROPS < share) ? 1 : 0) * (1 + .25 * own * Math.sin(t * 70))
        data.set([p[0], p[1], p[2], size, ...(stretch && !cube ? [0, 0, 0, 1] : [axis[0] * w, axis[1] * w, axis[2] * w, Math.cos(half)]), cube ? 1 : 0, stretch], i * STRIDE)
      })
    },
  }
}
