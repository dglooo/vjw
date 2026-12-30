// ДВА ВРЕМЕНИ · one body and its gestures. Pure maths, no GL.
// Rest pose in metres: arms sideways, face towards +z, its right arm along −x, the water at y = 0.
export type P3 = readonly [number, number, number]
/** 37 numbers steer the body. Angles in degrees; a gesture is one interpolation, so limbs travel on arcs. */
export type Pose = readonly number[]

export const LUMBAR = 1, CHEST = 2, NECK = 3, HEAD = 4, ARM = 5, FINGERS = ARM + 3, LEG = 41, BONES = 47, LEFT = 18
const { sin, cos, min, max, PI } = Math

// The hand is a scan: x to the thumb, y to the fingertips, z out of the palm. Read from its orthographic views.
const mesh = (px: number, py: number, z: number): P3 => [(px / 520 - .5) * 2.006, (.5 - py / 520) * 2.006, z]
const wrist = mesh(228, 355, .02), WRIST: P3 = [-.715, 1.42, -.02]
export const toArm = ([x, y, z]: P3): P3 => [WRIST[0] - .144 * (y - wrist[1]), WRIST[1] + .144 * (x - wrist[0]), WRIST[2] + .144 * (z - wrist[2])]
/** Index, middle, ring, little finger, thumb: three joints and the tip of each. */
export const DIGITS: readonly P3[][] = [
  [mesh(285, 178, -.02), mesh(305, 115, 0), mesh(316, 75, .035), mesh(321, 40, .066)],
  [mesh(246, 172, -.03), mesh(253, 92, -.01), mesh(257, 50, .04), mesh(259, 14, .085)],
  [mesh(207, 177, -.01), mesh(203, 102, .03), mesh(204, 65, .08), mesh(205, 33, .127)],
  [mesh(172, 188, 0), mesh(153, 135, .05), mesh(144, 106, .09), mesh(137, 82, .123)],
  [mesh(282, 318, .06), mesh(326, 262, .1), mesh(359, 213, .13), mesh(388, 178, .154)],
].map(d => d.map(toArm))

export const SHOULDER: P3 = [-.175, 1.42, -.02], ELBOW: P3 = [-.455, 1.42, -.025]
const HIP: P3 = [-.09, .92, 0]
export const KNEE: P3 = [-.1, .5, 0], ANKLE: P3 = [-.1, .09, -.02]
const SPINE: readonly P3[] = [[0, .96, 0], [0, 1.05, -.02], [0, 1.24, -.03], [0, 1.47, -.035], [0, 1.61, -.02]]

type M = Float64Array // 3 rows of 4
const identity = () => Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
/** out = parent · (turn about a pivot of the rest pose). `turns` run outermost first: axis, degrees. */
function joint(out: M, parent: M, [x, y, z]: P3, turns: readonly (readonly [axis: 0 | 1 | 2, deg: number])[]) {
  const m = parent.slice()
  const shift = (sx: number, sy: number, sz: number) => { for (let r = 0; r < 12; r += 4) m[r + 3] += m[r] * sx + m[r + 1] * sy + m[r + 2] * sz }
  shift(x, y, z)
  for (const [axis, deg] of turns) {
    const c = cos(deg * PI / 180), s = sin(deg * PI / 180), i = (axis + 1) % 3, j = (axis + 2) % 3
    for (let r = 0; r < 12; r += 4) {
      const a = m[r + i], b = m[r + j]
      m[r + i] = a * c + b * s
      m[r + j] = b * c - a * s
    }
  }
  shift(-x, -y, -z)
  out.set(m)
}
export const place = (m: ArrayLike<number>, at: number, [x, y, z]: P3): P3 =>
  [0, 4, 8].map(r => m[at + r] * x + m[at + r + 1] * y + m[at + r + 2] * z + m[at + r + 3]) as unknown as P3

const bones = Array.from({ length: BONES }, identity), root = identity()
/** Skin matrices of every bone, 12 floats each, into `out` from `at`. The lower boot always stands in the water. */
export function pose(p: Pose, out: Float32Array, at = 0) {
  joint(bones[0], identity(), SPINE[0], [[1, p[3]], [0, -p[4]], [2, p[5]]])
  joint(bones[LUMBAR], bones[0], SPINE[1], [[1, .4 * p[7]], [2, .5 * p[8]], [0, -.42 * p[6]]])
  joint(bones[CHEST], bones[LUMBAR], SPINE[2], [[1, .6 * p[7]], [2, .5 * p[8]], [0, -.4 * p[6]]])
  joint(bones[NECK], bones[CHEST], SPINE[3], [[1, .4 * p[10]], [0, -.18 * p[6] - .5 * p[9]]])
  joint(bones[HEAD], bones[NECK], SPINE[4], [[1, .6 * p[10]], [0, -.5 * p[9]]])
  for (const left of [0, 1]) {
    const a = 11 + 9 * left, l = 29 + 4 * left, b = ARM + LEFT * left, g = LEG + 3 * left
    const [raise, swing, twist, elbow, turn, hinge, curl, spread, thumb] = p.slice(a, a + 9)
    // The left side is the mirror image of the right one: mirrored pivots, mirrored turns about y and z.
    const side = (q: P3): P3 => left ? [-q[0], q[1], q[2]] : q, f = left ? -1 : 1
    joint(bones[b], bones[CHEST], side(SHOULDER), [[1, f * swing], [2, -f * raise], [0, twist]])
    joint(bones[b + 1], bones[b], side(ELBOW), [[1, f * elbow], [0, .6 * turn]])
    joint(bones[b + 2], bones[b + 1], side(WRIST), [[0, .4 * turn], [1, f * hinge]])
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const k = b + 3 + 3 * i + j, up = j ? bones[k - 1] : bones[b + 2]
      if (i < 4) joint(bones[k], up, side(DIGITS[i][j]), [[2, j ? 0 : f * spread * [-9, -1, 8, 15][i]], [1, f * (curl * [68, 88, 58][j] * (1 + .06 * i) - 5 * spread)]])
      else joint(bones[k], up, side(DIGITS[i][j]), [[0, thumb * [42, 14, 0][j] - (j ? 0 : 12 * spread)], [1, f * thumb * [18, 26, 44][j]]])
    }
    const [flex, out_, knee, toe] = p.slice(l, l + 4)
    joint(bones[g], bones[0], side(HIP), [[2, -f * out_], [0, -flex]])
    joint(bones[g + 1], bones[g], side(KNEE), [[0, knee]])
    joint(bones[g + 2], bones[g + 1], side(ANKLE), [[0, toe]])
  }
  const feet = [0, 1].map(i => place(bones[LEG + 2 + 3 * i], 0, i ? [-ANKLE[0], ANKLE[1], ANKLE[2]] : ANKLE))
  root[3] = p[0] - (feet[0][0] + feet[1][0]) / 2
  root[7] = p[2] - min(feet[0][1], feet[1][1]) + .05
  root[11] = p[1] - (feet[0][2] + feet[1][2]) / 2
  for (let i = 0; i < BONES; i++) {
    const m = bones[i], k = at + 12 * i
    for (let r = 0; r < 12; r++) out[k + r] = m[r]
    for (const r of [3, 7, 11]) out[k + r] += root[r]
  }
}

// The gesture runs through the body: legs first, fingers last.
const LATE = [0, 0, 0, .02, .02, .02, .06, .1, .08, .2, .2, ...[0, 1].flatMap(() => [.1, .1, .12, .18, .22, .26, .3, .3, .3]), .0, 0, 0, .06, 0, 0, 0, .06]
const smooth = (x: number) => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t) }
/** The pose at `s` on an endless path through a cyclic list of key poses. On a whole number every joint has arrived. */
export function along(keys: readonly Pose[], s: number): number[] {
  const i = Math.floor(s), t = s - i, a = keys[((i % keys.length) + keys.length) % keys.length], b = keys[(((i + 1) % keys.length) + keys.length) % keys.length]
  return a.map((x, k) => x + (b[k] - x) * smooth((t - LATE[k]) / .7))
}
