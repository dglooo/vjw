// ПОД КОЖЕЙ · whoever is behind the sheet. Parts of a giant body, each a chain of tapered limbs that melt together.
// Nobody ever renders them: they only push the cloth. The sheet hangs in the plane z = 0, the audience sits at +z.
import { Euler, Matrix4, Vector3 } from 'three'

type P = readonly [number, number, number]
/** From, its radius, to, its radius. The palm of a hand is one unit long. */
type Limb = readonly [P, number, P, number]
/** Limbs per part, and parts that can press at the same time. */
export const PART = 24, SLOTS = 8
export type Kind = 'palm' | 'claw' | 'elbow' | 'knee' | 'back'
/** One press: what, where on the sheet (m), its size (m per unit), its turn, and −1 for the other hand. */
export interface Part { kind: Kind; x: number; y: number; size: number; roll?: number; yaw?: number; pitch?: number; side?: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mirror = (list: Limb[]): Limb[] => list.flatMap(l => [l, [[-l[0][0], l[0][1], l[0][2]], l[1], [-l[2][0], l[2][1], l[2][2]], l[3]] as Limb])

// The palm looks at the sheet. Real bones: the middle finger is a little shorter than the palm is long.
const knuckles: P[] = [[-.31, .97, 0], [-.105, 1.03, .015], [.1, .985, .01], [.295, .87, -.01]]
const bones = [[.43, .27, .22], [.48, .31, .23], [.45, .29, .23], [.34, .22, .2]]
const girth = [[.1, .096, .082, .066], [.103, .098, .085, .068], [.098, .093, .081, .065], [.087, .081, .071, .056]]

/** `curl` bends every joint, `spread` fans the fingers, `tap` lifts single fingertips towards the sheet. */
function hand(curl: number, spread: number, thumb: number, tap: ArrayLike<number>): Limb[] {
  const out: Limb[] = [
    [[0, -.12, -.07], .2, [0, -1.15, -.95], .25], [[0, -1.15, -.95], .25, [0, -2.7, -2.5], .36],
    [[-.13, .06, -.02], .155, [-.29, .9, 0], .12], [[-.04, .06, -.02], .16, [-.1, .96, .01], .122],
    [[.05, .06, -.02], .16, [.095, .92, .005], .12], [[.14, .08, -.02], .15, [.275, .8, -.01], .112],
    [[-.17, .13, .08], .16, [-.35, .46, .11], .125], [[.23, .14, .06], .14, [.29, .56, .035], .115], // the two mounds of the palm
  ]
  for (let i = 0; i < 4; i++) {
    const fan = (i - 1.4) * (.035 + .15 * spread)
    let bend = -.05 + curl * (.55 + .06 * i) + .55 * (tap[i] ?? 0), p = knuckles[i]
    for (let j = 0; j < 3; j++) {
      const l = bones[i][j], q: P = [p[0] + l * Math.sin(fan) * Math.cos(bend), p[1] + l * Math.cos(fan) * Math.cos(bend), p[2] + l * Math.sin(bend)]
      out.push([p, girth[i][j], q, girth[i][j + 1]])
      p = q
      bend += .04 + curl * (1 - .25 * j) - .1 * (tap[i] ?? 0)
    }
  }
  let p: P = [-.36, .47, .11], out_ = .98 - .6 * thumb, fold = .12 + .5 * curl + .5 * (tap[4] ?? 0)
  for (const [l, a, b] of [[.33, .118, .1], [.29, .1, .072]]) {
    const q: P = [p[0] - l * Math.sin(out_) * Math.cos(fold), p[1] + l * Math.cos(out_) * Math.cos(fold), p[2] + l * Math.sin(fold)]
    out.push([p, a, q, b])
    p = q
    out_ -= .28 + .3 * thumb
    fold += .1
  }
  return out
}

/** A naked back without a head: blades that travel over the ribs, the ridge of the spine, two shoulders. `lift` raises the arms. */
function back(lift: number, twist: number): Limb[] {
  const s = 1 + .1 * twist
  return [
    ...mirror([
      [[.42, .55, -.12], .5, [.32, -.75, -.08], .4], // ribs
      [[.32 + .1 * lift, .72 + .12 * lift, .3], .15, [.44 + .3 * lift, .08 + .22 * lift, .33], .115], // inner edge of the blade
      [[.34 + .1 * lift, .74 + .12 * lift, .3], .14, [.98, .92 + .16 * lift, .1], .15], // its spine
      [[.5 + .24 * lift, .16 + .22 * lift, .28], .13, [.92, .7 + .1 * lift, .06], .17],
      [[1.06, .82 + .16 * lift, -.02], .31, [1.42 + .1 * lift, -.12 + 1.05 * lift, .02], .23], // the shoulder and the arm
      [[1.42 + .1 * lift, -.12 + 1.05 * lift, .02], .22, [1.3 + .5 * lift, -1.05 + 2.3 * lift, .1], .17],
      [[.1, 1.4, -.05], .2, [.78, 1.0 + .1 * lift, 0], .19], // trapezius
      [[.2, -.75, .02], .28, [.26, -1.7, -.06], .36], // loins
    ]),
    ...[1.15, .85, .55, .25, -.05, -.35].map((y, i): Limb => [[.02 * s, y, .235 + .03 * Math.sin(i)], .085, [.02 * s, y - .17, .235], .07]),
  ]
}

const still: Record<'elbow' | 'knee', Limb[]> = {
  elbow: [
    [[0, 0, 0], .2, [-1.05, 1.35, -.85], .36], [[-1.05, 1.35, -.85], .36, [-1.7, 2.3, -1.6], .44],
    [[0, 0, 0], .21, [-.95, -1.15, -.62], .235], [[-.95, -1.15, -.62], .235, [-1.75, -2.2, -1.25], .15],
    [[.03, .02, .06], .15, [-.07, -.13, .05], .13], [[-.12, .19, .02], .12, [-.08, -.17, .0], .12],
  ],
  knee: [
    [[0, 0, 0], .4, [-.35, 1.7, -1.5], .66], [[0, -.12, 0], .33, [.14, -1.9, -.62], .25], [[.14, -1.9, -.62], .25, [.2, -3, -1.1], .17],
    [[0, .1, .22], .23, [0, -.06, .23], .21], [[.02, -.36, .17], .15, [.08, -1.4, -.1], .1],
  ],
}
/** How a part is held: grip 0 … 1 is the gesture inside the press, `live` a slow life of its own. */
function shape(kind: Kind, grip: number, live: number, tap: ArrayLike<number>): Limb[] {
  const w = Math.sin(live)
  if (kind === 'palm') return hand(lerp(.42, .06, grip) + .04 * w, lerp(.35, 1.1, grip), .1 + .1 * w, tap)
  if (kind === 'claw') return hand(lerp(.3, .52, grip) + .05 * w, lerp(.6, 1.25, grip), .15, tap)
  if (kind === 'back') return back(lerp(.05, .75, grip) + .08 * w, w)
  return still[kind]
}

const euler = new Euler(), turn = new Matrix4(), v = new Vector3()
/** Writes one part into its slot of the uniform arrays. `z`: how far its foremost point stands in front of the plane, m. */
export function pose(part: Part, z: number, grip: number, live: number, tap: ArrayLike<number>, slot: number, a: Float32Array, b: Float32Array, ball: Float32Array) {
  const list = shape(part.kind, grip, live, tap), side = part.side ?? 1, S = part.size
  turn.makeRotationFromEuler(euler.set(part.pitch ?? 0, (part.yaw ?? 0) * side, (part.roll ?? 0) * side, 'YXZ'))
  const from = 4 * PART * slot, lo = [99, 99, 99], hi = [-99, -99, -99]
  let front = -99
  a.fill(0, from, from + 4 * PART)
  const middle = part.kind === 'palm' || part.kind === 'claw' ? .8 : 0
  for (let i = 0; i < Math.min(PART, list.length); i++) {
    const [p, rp, q, rq] = list[i], k = from + 4 * i
    for (const [to, e, r] of [[a, p, rp], [b, q, rq]] as const) {
      v.set(side * e[0], e[1] - middle, e[2]).applyMatrix4(turn).multiplyScalar(S)
      to.set([v.x + part.x, v.y + part.y, v.z, r * S], k)
      front = Math.max(front, v.z + r * S)
    }
  }
  // Only what can reach the cloth counts for the bounding ball.
  for (let k = from; k < from + 4 * Math.min(PART, list.length); k += 4) for (const e of [a, b]) {
    e[k + 2] += z - front
    if (e[k + 2] + e[k + 3] < -3.2) continue
    for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], e[k + c] - e[k + 3])
      hi[c] = Math.max(hi[c], e[k + c] + e[k + 3])
    }
  }
  ball.set([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + .9], 4 * slot)
}
