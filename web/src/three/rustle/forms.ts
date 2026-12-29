// ШОРОХ · half-formed bodies. A form is a set of tapered limbs in body space (about two units tall, the soil at
// `soil`). Every leaf keeps one seat on each form. The limbs move, the seats follow.
import { Euler, Matrix4, Vector3 } from 'three'

type Point = InstanceType<typeof Vector3>
type P = readonly [number, number, number]
/** From, its radius, to, its radius, depth of the section over its width. */
type Limb = readonly [P, number, P, number, number?]
export const LIMBS = 28, soil = -1.25
export const HAND = 0, BODY = 1, SINEW = 2, FORMS = 3
/** Ten numbers steer a form. Key poses are rows of them, so a gesture is one interpolation. */
export type Stance = readonly number[]

const mirror = (l: Limb): Limb => [[-l[0][0], l[0][1], l[0][2]], l[1], [-l[2][0], l[2][1], l[2][2]], l[3], l[4]]
const pair = (l: Limb) => [l, mirror(l)]

// Seen from the front. The waist ends in the air. The face stays a blunt wedge under the brow.
const torso: Limb[] = [
  [[0, -1.24, .03], .52, [0, -.78, 0], .44, .8], [[0, -.76, 0], .45, [0, -.14, -.02], .5, .68],
  [[0, -.1, -.02], .5, [0, .12, -.02], .34, .6],
  ...pair([[.07, .32, -.05], .1, [.45, .08, -.05], .16]), ...pair([[.55, .04, -.01], .2, [.65, -.2, .01], .165]),
  ...pair([[.66, -.2, .01], .155, [.76, -.72, .04], .118]), ...pair([[.76, -.72, .04], .12, [.62, -1.2, .24], .078]),
  ...pair([[.2, .02, -.25], .13, [.31, -.36, -.28], .1]), ...pair([[.4, -.2, -.1], .2, [.25, -.82, -.05], .19]),
  ...pair([[.075, .12, -.27], .075, [.09, -.9, -.21], .08]), ...pair([[.2, -.16, .2], .19, [.33, -.2, .16], .16]),
  [[0, .12, -.03], .16, [0, .42, .02], .13], [[0, .55, -.03], .2, [0, .68, -.01], .205],
  [[0, .44, .1], .1, [0, .6, .1], .155],
]

// Palm towards the viewer. Metacarpals fan from the wrist, the thumb mound sits in front of them.
const palm: Limb[] = [
  [[0, -1.75, -.04], .24, [0, -1.0, 0], .185, .8],
  [[-.1, -.9, 0], .2, [-.34, .0, 0], .155, .7], [[-.03, -.9, 0], .2, [-.11, .06, 0], .16, .7],
  [[.05, -.9, 0], .2, [.12, .03, 0], .155, .7], [[.12, -.88, 0], .19, [.33, -.09, 0], .145, .7],
  [[-.18, -.78, .1], .18, [-.44, -.42, .14], .16], [[.2, -.74, .08], .16, [.32, -.32, .07], .14],
]
const knuckles: P[] = [[-.35, .02, 0], [-.115, .1, 0], [.12, .06, 0], [.335, -.06, 0]]
const phalanx = [[.5, .34, .25], [.56, .39, .27], [.52, .36, .26], [.4, .27, .22]]
const girth = [[.1, .08, .068, .036], [.104, .083, .07, .038], [.098, .078, .066, .036], [.083, .066, .056, .031]]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const euler = new Euler(), turn = new Matrix4(), other = new Matrix4()

/** The limbs of one form, posed. `swell` thickens the flesh. Fills limb rows from `at` in the three uniform arrays. */
export function limbs(form: number, s: Stance, swell: number, twist: number, a: Float32Array, b: Float32Array, x: Float32Array, at = 0) {
  let n = at * LIMBS
  const across = new Vector3()
  function put(p: Point, rp: number, q: Point, rq: number, flat = 1, wide?: Point) {
    const k = 4 * n++
    a.set([p.x, p.y, p.z, rp * (1 + swell)], k)
    b.set([q.x, q.y, q.z, rq * (1 + swell)], k)
    if (wide) across.copy(wide)
    else across.set(1, 0, 0)
    x.set([across.x, across.y, across.z, flat], k)
  }
  if (form === HAND) {
    const [yaw, pitch, roll, curl, spread, thumb, dx, dy, dz, stagger] = s
    turn.makeRotationFromEuler(euler.set(pitch, yaw, roll, 'ZYX')).setPosition(dx, dy, dz)
    other.makeRotationY(twist)
    const place = (v: Point) => {
      const wring = Math.max(0, -v.y - .2) // the wrist lags behind a twist of the palm
      return v.applyMatrix4(other.makeRotationY(twist * (1 - wring))).applyMatrix4(turn)
    }
    const wide = new Vector3(1, 0, 0).applyMatrix4(other.extractRotation(turn))
    for (const [p, rp, q, rq, flat] of palm) put(place(new Vector3(...p)), rp, place(new Vector3(...q)), rq, flat, wide)
    for (let i = 0; i < 4; i++) {
      const fan = (i - 1.35) * (.05 + .17 * spread)
      let bend = .06 + curl * (.55 + .1 * i) + stagger * Math.sin(i * 1.9 + 1)
      const p = new Vector3(...knuckles[i])
      for (let j = 0; j < 3; j++) {
        const q = p.clone().add(new Vector3(Math.sin(fan) * Math.cos(bend), Math.cos(fan) * Math.cos(bend), Math.sin(bend)).multiplyScalar(phalanx[i][j]))
        put(place(p.clone()), girth[i][j], place(q.clone()), girth[i][j + 1])
        p.copy(q)
        bend += .1 + curl * (1.35 - .3 * j)
      }
    }
    const p = new Vector3(-.4, -.44, .13)
    let out = 1.05 - .75 * thumb, fold = .3 + .9 * thumb
    for (const [l, r0, r1] of [[.36, .135, .1], [.32, .1, .08], [.27, .078, .042]]) {
      const q = p.clone().add(new Vector3(-Math.sin(out) * Math.cos(fold), Math.cos(out) * Math.cos(fold), Math.sin(fold)).multiplyScalar(l))
      put(place(p.clone()), r0, place(q.clone()), r1)
      p.copy(q)
      out -= .32 + .5 * thumb
      fold += .12 * thumb
    }
  } else if (form === BODY) {
    const [yaw, bend, lean, coil, nod, look, left, right, reach, dy] = s
    // Bend the whole column about the waist. The neck adds its own bow, the arms swing from the shoulder.
    const column = (v: Point, head: boolean, side: number) => {
      if (head) {
        v.sub(across.set(0, .2, -.02)).applyMatrix4(turn.makeRotationFromEuler(euler.set(nod, look, 0, 'YXZ'))).add(across.set(0, .2, -.02))
      }
      if (side) {
        const lift = side > 0 ? right : left, arm = Math.min(1, Math.max(0, (Math.abs(v.x) - .3) * 4))
        v.y += arm * lift * .22
        v.x -= side * arm * Math.abs(lift) * .05
        if (Math.abs(v.x) > .5 && v.y < .1) {
          const h = .04 + lift * .2 - v.y
          v.z += h * Math.sin(reach) * (side > 0 ? 1 : .72)
          v.x += side * h * .32 * Math.sin(Math.abs(reach))
          v.y += h * (1 - Math.cos(reach))
        }
      }
      const t = (v.y + 1.2) / 1.9, f = t * t * (1.5 - .5 * t)
      v.applyMatrix4(turn.makeRotationY(coil * t + twist * t))
      const y = v.y + 1.2
      v.y = -1.2 + y * Math.cos(bend * f) - v.z * Math.sin(bend * f)
      v.z = y * Math.sin(bend * f) * .8 + v.z * Math.cos(bend * f)
      v.x += lean * f * .8
      return v.applyMatrix4(turn.makeRotationY(yaw)).add(across.set(0, dy, 0))
    }
    for (const [i, [p, rp, q, rq, flat]] of torso.entries()) {
      const head = i >= torso.length - 2, side = i > 2 && i < torso.length - 3 ? Math.sign(p[0]) : 0
      const from = column(new Vector3(...p), head, side), to = column(new Vector3(...q), head, side)
      const t = ((p[1] + q[1]) / 2 + 1.2) / 1.9
      put(from, rp, to, rq, flat, new Vector3(1, 0, 0).applyMatrix4(turn.makeRotationY(yaw + (coil + twist) * t)))
    }
  } else {
    // Three strands wrung around each other. They hang like a sleeping back and wake like a throat.
    const [yaw, turns, open, sway, waist, , , , , dy] = s
    for (let j = 0; j < 3; j++) {
      let p: Point | undefined, r = 0
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, body = Math.sin(Math.PI * Math.min(1, .06 + t * .97)) ** .8
        const phase = yaw + j * 2.094 + (turns + twist * 2) * (t - .5) * 2.6
        const orbit = body * (.13 + .22 * open) * (1 - waist * Math.exp(-(((t - .52) / .15) ** 2)))
        const q = new Vector3(Math.cos(phase) * orbit + sway * Math.sin(t * 4.1 + .4) * .5, 1.1 - 2.05 * t + dy,
          Math.sin(phase) * orbit + sway * .3 * Math.cos(t * 3.3))
        const radius = .045 + body * (.2 + .05 * Math.sin(j * 2.2 + t * 9)) * (1 - .45 * waist * Math.exp(-(((t - .52) / .15) ** 2)))
        if (p) put(p, r, q, radius)
        p = q
        r = radius
      }
    }
  }
  while (n < (at + 1) * LIMBS) {
    b[4 * n + 3] = a[4 * n + 3] = 0
    n++
  }
}

const HANDS: Stance[] = [
  [.18, .04, -.1, .14, 1, .1, .03, -.02, 0, .1], [-.55, .34, .16, .46, .8, .35, .02, -.05, .1, .22],
  [.42, -.12, -.34, .05, 1.25, 0, -.06, .06, 0, -.08], [-.35, .22, .46, .2, 1.1, .15, .1, -.02, .1, .2],
  [2.62, .1, .2, .3, .85, .2, 0, 0, 0, .2], [.12, .16, .06, .86, .15, .85, 0, .1, 0, .06],
  [1.05, -.1, .42, .32, .5, .2, -.1, 0, 0, .3], [-.32, -.2, 2.86, .24, .95, .2, 0, -.1, 0, .18],
]
const BACKS: Stance[] = [
  [3.1, .34, 0, .12, .8, .1, .1, .2, .1, .05], [2.35, .2, .16, .75, .55, .5, .95, -.1, -.35, .05],
  [1.72, .72, .05, .2, 1.05, -.1, .5, .3, .5, -.05], [.62, .5, -.12, -.35, 1.25, .2, .35, .7, .3, .03],
  [2.8, -.34, -.1, -.5, -.55, -.2, -.2, -.3, -.75, .02], [2.0, 1.02, .05, .1, 1.1, 0, .7, .7, .9, -.05],
  [3.5, .26, -.22, -.8, .9, -.5, -.1, 1.05, .2, .05], [.05, .85, .1, .1, 1.3, 0, .9, .9, .2, .02],
]
const SINEWS: Stance[] = [
  [0, 1.1, .5, .25, 0, 0, 0, 0, 0, .02], [.9, 2.3, .2, -.3, .25, 0, 0, 0, 0, .04], [1.7, .5, 1.25, .14, 0, 0, 0, 0, 0, 0],
  [2.6, 3.1, .3, .4, .55, 0, 0, 0, 0, .04], [3.3, -1.2, .8, -.42, .1, 0, 0, 0, 0, 0], [4.4, -2.7, .12, .2, .4, 0, 0, 0, 0, .05],
]
export const KEYS: readonly Stance[][] = [HANDS, BACKS, SINEWS]
export const stance = (form: number, k: number) => KEYS[form][((k % KEYS[form].length) + KEYS[form].length) % KEYS[form].length]
export const between = (a: Stance, b: Stance, t: number) => a.map((x, i) => lerp(x, b[i], t))

/** One seat per leaf and form: limb, station along it, angle around it, distance from its axis over the radius. */
export function seats(count: number) {
  const out = new Float32Array(4 * count * FORMS)
  const a = new Float32Array(4 * LIMBS), b = a.slice(), x = a.slice()
  let state = 20261230
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let form = 0; form < FORMS; form++) {
    limbs(form, stance(form, 0), 0, 0, a, b, x)
    const sum: number[] = [], span: number[] = []
    let total = 0
    for (let j = 0; j < LIMBS; j++) {
      const k = 4 * j, r = (a[k + 3] + b[k + 3]) / 2
      span[j] = Math.hypot(b[k] - a[k], b[k + 1] - a[k + 1], b[k + 2] - a[k + 2]) || 1
      sum[j] = total += r * (span[j] + 1.2 * r) + .16 * r * Math.min(1, span[j]) * +(r > 0)
    }
    for (let i = 0; i < count; i++) {
      const pick = ((i * .6180339887498949) % 1) * total
      const j = Math.max(0, sum.findIndex(s => s >= pick))
      const start = .92 * a[4 * j + 3] / span[j], end = .92 * b[4 * j + 3] / span[j]
      const depth = rand()
      out.set([j, -start + rand() * (1 + start + end), rand() * 2 * Math.PI, depth < .7 ? .93 + .13 * rand() : Math.sqrt(rand())], 4 * (form * count + i))
    }
  }
  return out
}
