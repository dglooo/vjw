// ЖИДКИЙ КУБ · what leaps out of the face: ropes of metal on nine nodes each, and which of them carry a sheet between them. Pure logic, no GL.
export type P3 = readonly [number, number, number]
export const ROPES = 12, NODES = 9
/** Along the face from its last sharp edge, up, out of the face, radius. */
type Node = readonly [u: number, v: number, n: number, r: number]
/** A sheet from the rope before: how many nodes far, how thick, how deep its folds, how much it sags. */
type Web = readonly [reach: number, thick: number, folds: number, sag: number]
export interface Shape { ropes: readonly (readonly Node[])[]; webs: readonly Web[]; pit: readonly [u: number, v: number, size: number, depth: number]; still: number; stop?: number; tips?: number }
/** Where the shape sits: the foot of the edge, the way along the face, up on it, out of it; how large. */
export interface Seat { at: P3; along: P3; up: P3; out: P3; size: number }
const NONE: Web = [0, 0, 0, 0]

/** Drawn over the approved picture, seen from the shot `low`. Its first rope lies on the edge and never leaves it. */
export const HERO: Shape = {
  ropes: [
    [1.684, 1.48, 1.26, 1.05, .84, .63, .42, .21, 0].map((v): Node => [.007, v, -.007, .012]), // edge
    [[-.004, 1.74, 0, .012], [.242, 1.613, .05, .053], [.397, 1.376, .09, .066], [.439, 1.111, .13, .058], [.531, .842, .22, .081], [.506, .618, .25, .084], [.448, .419, .2, .055], [.321, .18, .07, .034], [.002, .048, 0, .011]], // column
    [[-.004, 1.74, 0, .014], [.143, 1.664, .08, .056], [.318, 1.575, .16, .081], [.44, 1.479, .26, .062], [.557, 1.453, .36, .036], [.642, 1.51, .46, .031], [.808, 1.622, .58, .02], [.924, 1.754, .68, .062], [.925, 1.767, .7, .07]], // crest
    [[-.004, 1.74, 0, .014], [.14, 1.678, .05, .043], [.323, 1.611, .09, .058], [.556, 1.59, .1, .051], [.817, 1.599, .09, .04], [1.073, 1.619, .07, .042], [1.381, 1.654, .05, .045], [1.695, 1.71, .03, .044], [1.923, 1.757, .02, .043]], // brow
    [[.571, .815, .2, .082], [.707, .938, .4, .043], [.81, 1.119, .56, .043], [.982, 1.203, .764, .048], [1.118, 1.116, .971, .043], [1.088, 1.281, 1.138, .03], [.942, 1.417, 1.395, .041], [.678, 1.377, 1.701, .067], [.364, 1.087, 1.954, .093]], // loop
    [[.517, .575, .22, .084], [.656, .78, .42, .061], [.85, .651, .6, .035], [.968, .76, .776, .042], [.943, .835, 1, .056], [.82, .977, 1.209, .071], [.672, .924, 1.487, .08], [.45, .782, 1.734, .109], [.164, .648, 1.987, .124]], // river
    [[.485, .433, .2, .079], [.735, .367, .36, .071], [.909, .213, .52, .042], [1.036, .171, .684, .033], [.891, .077, .956, .028], [.616, .038, 1.247, .037], [.314, .035, 1.52, .07], [.005, .027, 1.783, .105], [-.216, .021, 1.992, .11]], // foot
    [[.484, .41, .2, .069], [.412, .244, .27, .044], [.467, .08, .34, .031], [.637, .032, .42, .029], [.821, .031, .54, .027], [.979, .029, .656, .023], [.944, .026, .847, .02], [.886, .019, 1.01, .019], [.77, .01, 1.184, .018]], // base
    [[.002, .048, 0, .011], [.193, .121, .04, .029], [.346, .221, .09, .039], [.472, .323, .18, .051], [.563, .315, .26, .06], [.657, .207, .28, .061], [.812, .094, .24, .058], [1.27, .039, .14, .043], [1.898, .03, .02, .031]], // skirt
    [[.915, 1.584, .1, .033], [.796, 1.389, .12, .032], [.973, 1.346, .12, .027], [.897, 1.235, .12, .024], [.786, 1.085, .13, .013], [.767, .975, .13, .01], [.765, .923, .13, .01], [.765, .883, .13, .008], [.764, .857, .13, .008]], // strand
    [[.318, 1.575, .16, .048], [.35, 1.618, .18, .031], [.36, 1.654, .2, .022], [.371, 1.694, .21, .014], [.389, 1.731, .22, .012], [.4, 1.758, .23, .015], [.403, 1.777, .24, .041], [.411, 1.788, .24, .044], [.414, 1.797, .24, .041]], // bud
    [[.32, 1.064, 1.974, .085], [.227, .979, 1.968, .067], [.189, .919, 1.939, .052], [.182, .874, 1.918, .046], [.201, .834, 1.897, .047], [.241, .805, 1.872, .054], [.28, .778, 1.847, .064], [.317, .749, 1.819, .077], [.355, .738, 1.798, .085]], // link
  ],
  webs: [NONE, [9, .008, .022, 0], [3.4, .008, .04, .1], [5.6, .007, .06, -.1], NONE, [2.3, .009, .03, .12], [2.6, .009, .03, -.2], [5, .01, .09, -.1], NONE, NONE, NONE, NONE],
  pit: [.56, .8, .46, .3], still: 1, tips: 11, // the last one closes the loop far out, between the ends of two others
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }
const ALONG = [0, .14, .29, .44, .59, .74, .87, .97, 1] // the last nodes stand close together: a rope ends in a drop

/** A crown: a ring of metal thrown out of a face. Its wall is a sheet, its rim runs out into fingers. */
export function crown(seed: number, u0: number, v0: number, ring: number, flare: number, high: number, sink = 0): Shape {
  const last = ROPES - 1, h = (j: number, k: number) => hash(seed * 13.7 + (j % last) * 3.1 + k * 1.3)
  return {
    ropes: Array.from({ length: ROPES }, (_, j) => {
      const a = 6.2832 * ((j % last) + .5 * h(j, 1)) / last, tall = high * (.55 + .8 * h(j, 2)), wide = flare * (.55 + .8 * h(j, 3) ** 1.5), thick = .7 + .6 * h(j, 4), swing = .7 * (h(j, 5) - .5)
      return ALONG.map((s, i): Node => {
        const r = ring * (1 + .2 * s) + wide * s ** 1.7, b = a + swing * s * s
        return [u0 + r * Math.cos(b), v0 + r * Math.sin(b), tall * (1 - (1 - s) ** 1.7) - sink * s * s, thick * (i > 6 ? .03 + .022 * h(j, 6) : .058 * (1 - .78 * s ** .7))]
      })
    }),
    webs: Array.from({ length: ROPES }, (_, j) => j ? [2.7 + 1.5 * h(j, 7), .008, .03, .12] : NONE),
    pit: [u0, v0, ring * 1.05, .3], still: 0,
  }
}
/** Threads from one wall to the other: thick where they hold, thin as hair in the middle. */
export function span(seed: number, tall: number, wide: number): Shape {
  const h = (j: number, k: number) => hash(seed * 7.9 + j * 4.3 + k * 2.3)
  return {
    ropes: Array.from({ length: ROPES }, (_, j) => {
      const q = (j + .3 + .4 * h(j, 1)) / ROPES, v0 = tall * (.04 + .92 * q), v1 = tall * (.04 + .92 * clamp(q + .5 * (h(j, 2) - .5), 0, 1)), z = .06 + .3 * h(j, 3), sag = .1 + .22 * h(j, 4), torn = h(j, 5) > .62 ? .45 + .3 * h(j, 6) : 1
      return Array.from({ length: NODES }, (_, i): Node => {
        const s = i / (NODES - 1) * torn, neck = Math.sin(Math.PI * Math.min(1, s)) ** .6
        return [z + .12 * Math.sin(s * 4 + j) * neck, mix(v0, v1, s) - sag * 4 * s * (1 - s), wide * s, torn < 1 && i > 6 ? .04 : mix(.075, .014 + .02 * h(j, 7), neck)]
      })
    }),
    webs: Array.from({ length: ROPES }, (_, j) => j ? [1.6 + 1.2 * h(j, 8), .008, .03, .1] : NONE),
    pit: [.2, tall * .5, tall * .4, .06], still: 0, stop: 1, // it holds on to the other wall
  }
}

export function splash() {
  const ROW = NODES + 2, knots = new Float32Array(ROPES * ROW * 4), balls = new Float32Array(ROPES * 4), webs = new Float32Array(ROPES * 4)
  const low = [0, 0, 0], high = [0, 0, 0]
  return {
    knots, balls, webs, low, high,
    /** `reach(lag)`: how far it was out `lag` seconds ago. At 0 all of it lies inside the solid, at 1 it hangs as drawn. */
    lay(shape: Shape, { at, along, up, out, size }: Seat, reach: (lag: number) => number, t: number, fall = 0) {
      low.fill(9)
      high.fill(-9)
      balls.fill(0)
      webs.fill(0)
      shape.ropes.forEach((rope, j) => {
        const [u0, v0] = rope[0], still = j < shape.still, box = [9, 9, 9, -9, -9, -9]
        rope.forEach(([u, v, n, r], i) => {
          const s = j >= (shape.tips ?? ROPES) ? 1 : i / (NODES - 1), flung = Math.max(0, reach(.13 * s)) ** (1 + .8 * s), k = still ? Math.min(1, 5 * reach(0)) : Math.min(shape.stop ?? 9, flung > 1 ? 1 + (flung - 1) * s : flung) // thrown further, it still holds on to its root
          const live = still ? 0 : .045 * s * k, a = mix(mix(clamp(u0, .35, 1.5), clamp(u, .35, 1.5), .3), u, k) + live * Math.sin(t * 1.3 + i * .8 + j * 2.1), b = mix(mix(clamp(v0, .3, 1.35), clamp(v, .3, 1.35), .3), v, k) + live * Math.sin(t * 1.1 + i * .7 + j * 1.3)
          const c = mix(-2.8 * r - .07, n, k) + live * Math.sin(t * .9 + i * .9 + j * 1.7), w = size * r * Math.min(1, .35 + 2.2 * k) / Math.sqrt(Math.max(1, k)) // thin at home: a mirror shows the smallest lump under its face
          const p = [0, 1, 2].map(q => at[q] + size * (along[q] * a + up[q] * b + out[q] * c))
          if (!still) p[1] = Math.max(Math.min(p[1], -.3 * r), p[1] - fall * (.4 + s))
          knots.set([...p, w], 4 * (j * ROW + 1 + i))
          p.forEach((x, q) => {
            box[q] = Math.min(box[q], x - w)
            box[q + 3] = Math.max(box[q + 3], x + w)
          })
        })
        // One more node before the first and after the last: the curve starts and ends exactly in them.
        for (let q = 0, a = 4 * (j * ROW), b = a + 4 * NODES; q < 4; q++) {
          knots[a + q] = 2 * knots[a + 4 + q] - knots[a + 8 + q]
          knots[b + 4 + q] = 2 * knots[b + q] - knots[b - 4 + q]
        }
        const mid = [0, 1, 2].map(q => (box[q] + box[q + 3]) / 2)
        let far = 0
        for (let i = 0; i < NODES; i++) {
          const o = 4 * (j * ROW + 1 + i)
          far = Math.max(far, Math.hypot(knots[o] - mid[0], knots[o + 1] - mid[1], knots[o + 2] - mid[2]) + 1.5 * knots[o + 3])
        }
        balls.set([...mid, far], 4 * j)
        const [far0, thick, folds, sag] = shape.webs[j] ?? NONE
        webs.set([far0, thick * size * Math.min(1, 4 * reach(0)), folds, sag], 4 * j)
        for (let q = 0; q < 3; q++) {
          low[q] = Math.min(low[q], box[q])
          high[q] = Math.max(high[q], box[q + 3])
        }
      })
    },
  }
}
