// ШОРОХ · half-formed bodies. A form is a set of tapered limbs in body space (about two units tall, the soil at
// `soil`). Every leaf keeps one seat on each form. The limbs move, the seats follow.
import { Euler, Matrix4, Vector3 } from 'three'

type Point = InstanceType<typeof Vector3>
type P = readonly [number, number, number]
/** From, its radius, to, its radius, depth of the section over its width. */
type Limb = readonly [P, number, P, number, number?]
export const LIMBS = 28, soil = -1.25
export const HAND = 0, PAIR = 1, CAGE = 2, FORMS = 3
/** Ten numbers steer a form. Key poses are rows of them, so a gesture is one interpolation. */
export type Stance = readonly number[]

// Palm towards the viewer. Metacarpals fan from the wrist, the thumb mound sits in front of them.
const palm: Limb[] = [
  [[0, -1.75, -.04], .24, [0, -1.0, 0], .185, .8],
  [[-.1, -.9, 0], .2, [-.34, .0, 0], .155, .7], [[-.03, -.9, 0], .2, [-.11, .06, 0], .16, .7],
  [[.05, -.9, 0], .2, [.12, .03, 0], .155, .7], [[.12, -.88, 0], .19, [.33, -.09, 0], .145, .7],
  [[-.18, -.78, .1], .18, [-.44, -.42, .14], .16], [[.2, -.74, .08], .16, [.32, -.32, .07], .14],
]
// The same palm with fewer limbs, for two hands at once.
const mitt: Limb[] = [
  palm[0], [[-.08, -.9, 0], .22, [-.24, .0, 0], .2, .62], [[.1, -.9, 0], .22, [.23, -.03, 0], .19, .62], palm[5],
]
const knuckles: P[] = [[-.35, .02, 0], [-.115, .1, 0], [.12, .06, 0], [.335, -.06, 0]]
const phalanx = [[.5, .34, .25], [.56, .39, .27], [.52, .36, .26], [.4, .27, .22]]
const girth = [[.1, .08, .068, .036], [.104, .083, .07, .038], [.098, .078, .066, .036], [.083, .066, .056, .031]]
const thumbs = [[.36, .135, .1], [.32, .1, .08], [.27, .078, .042]]
const full = { palm, bones: phalanx, skin: girth, thumbs }
const brief: typeof full = {
  palm: mitt, bones: phalanx.map(([a, b, c]) => [a + .4 * b, .6 * b + c]), skin: girth.map(([a, b, c, d]) => [a, (b + c) / 2, d]),
  thumbs: [[.5, .135, .095], [.42, .09, .042]],
}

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
  function hand(kit: typeof full, place: (v: Point) => Point, wide: Point, scale: number, curl: number, spread: number, thumb: number, stagger: number) {
    for (const [p, rp, q, rq, flat] of kit.palm) put(place(new Vector3(...p)), rp * scale, place(new Vector3(...q)), rq * scale, flat, wide)
    for (let i = 0; i < 4; i++) {
      const fan = (i - 1.35) * (.05 + .17 * spread)
      let bend = .06 + curl * (.55 + .1 * i) + stagger * Math.sin(i * 1.9 + 1)
      const p = new Vector3(...knuckles[i])
      for (const [j, l] of kit.bones[i].entries()) {
        const q = p.clone().add(new Vector3(Math.sin(fan) * Math.cos(bend), Math.cos(fan) * Math.cos(bend), Math.sin(bend)).multiplyScalar(l))
        put(place(p.clone()), kit.skin[i][j] * scale, place(q.clone()), kit.skin[i][j + 1] * scale)
        p.copy(q)
        bend += (.1 + curl * (1.35 - .3 * j)) * (kit === brief ? 1.4 : 1)
      }
    }
    const p = new Vector3(-.4, -.44, .13)
    let out = 1.05 - .75 * thumb, fold = .3 + .9 * thumb
    for (const [l, r0, r1] of kit.thumbs) {
      const q = p.clone().add(new Vector3(-Math.sin(out) * Math.cos(fold), Math.cos(out) * Math.cos(fold), Math.sin(fold)).multiplyScalar(l))
      put(place(p.clone()), r0 * scale, place(q.clone()), r1 * scale)
      p.copy(q)
      out -= .32 + .5 * thumb
      fold += .12 * thumb
    }
  }
  if (form === HAND) {
    const [yaw, pitch, roll, curl, spread, thumb, dx, dy, dz, stagger] = s
    turn.makeRotationFromEuler(euler.set(pitch, yaw, roll, 'ZYX')).setPosition(dx, dy, dz)
    const place = (v: Point) => {
      const wring = Math.max(0, -v.y - .2) // the wrist lags behind a twist of the palm
      return v.applyMatrix4(other.makeRotationY(twist * (1 - wring))).applyMatrix4(turn)
    }
    const wide = new Vector3(1, 0, 0).applyMatrix4(other.makeRotationY(twist)).transformDirection(turn)
    hand(full, place, wide, 1, curl, spread, thumb, stagger)
  } else if (form === PAIR) {
    // Two hands that never belong to anybody. They face each other, us, or the water.
    const [gap, face, tilt, curl, spread, thumb, yaw, lift, stagger, pitch] = s, scale = .82
    for (const side of [1, -1]) {
      turn.makeRotationFromEuler(euler.set(pitch, face + twist * .6, side * tilt, 'ZYX'))
      const whole = other.clone().makeRotationY(yaw)
      const flip = (v: Point) => {
        v.x = -side * v.x
        return v
      }
      const place = (v: Point) => {
        v.multiplyScalar(scale).applyMatrix4(turn)
        v.x -= gap
        v.y += side * lift - .12
        return flip(v).applyMatrix4(whole)
      }
      hand(brief, place, flip(new Vector3(1, 0, 0).transformDirection(turn)).transformDirection(whole), scale, curl, spread, thumb, side * stagger)
    }
  } else {
    // Six pairs of ribs on a spine. They close like a cage and open like a gate.
    const [yaw, pitch, roll, open, sag, stagger, coil, , , dy] = s
    turn.makeRotationFromEuler(euler.set(pitch, yaw, roll, 'YXZ')).setPosition(0, dy, 0)
    const place = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(other.makeRotationY((coil + twist) * y)).applyMatrix4(turn)
    const back = (y: number) => -.34 - .16 * Math.cos(y * 1.4)
    for (let i = 0; i < 4; i++) {
      const y = 1.2 - .6 * i
      put(place(0, y, back(y)), .06 + .022 * i, place(0, y - .6, back(y - .6)), .082 + .022 * i)
    }
    for (let i = 0; i < 6; i++) {
      const w = [.44, .64, .76, .8, .74, .58][i], y = .96 - .33 * i, o = open + stagger * Math.sin(i * 1.3)
      for (const side of [1, -1]) {
        const elbow = place(side * w * (1 + .4 * o), y - .06 - .3 * sag + .3 * o, .04 - .3 * o)
        put(place(side * .04, y, back(y)), .1, elbow.clone(), .09)
        put(elbow, .09, place(side * w * (.42 + 1.35 * o), y - .36 - sag + .95 * o, .66 - .6 * o), .04)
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
// gap, face (1.4 = palms together, 0 = towards us), tilt outwards, curl, spread, thumb, yaw, lift, stagger, pitch
const PAIRS: Stance[] = [
  [.95, .95, .3, .12, 1.1, 0, 0, 0, .06, 0], [.3, 1.35, -.04, .3, .5, .3, .5, .1, .14, .1], [.62, .06, .1, .1, 1.2, 0, -.15, .06, .1, -.18],
  [.8, 1.1, .75, .5, .8, .3, -.6, -.2, .2, .2], [.7, .5, 2.72, .24, 1, .1, .2, .1, .15, 0], [.42, 1.2, -.3, .75, .5, .7, -.4, .16, .1, .3],
]
// yaw, pitch, roll, open, sag, stagger, coil, –, –, height
const CAGES: Stance[] = [
  [.25, -.06, 0, .08, 0, 0, 0, 0, 0, .1], [-.55, .05, .1, .42, -.05, .05, .15, 0, 0, .08], [1.15, .12, 0, .02, .12, 0, .1, 0, 0, .1],
  [2.9, -.1, -.1, .55, -.1, .1, -.2, 0, 0, .05], [-.9, .2, .12, 0, .3, 0, .35, 0, 0, .1], [.1, -.15, -.15, .65, 0, .25, 0, 0, 0, .06],
]
export const KEYS: readonly Stance[][] = [HANDS, PAIRS, CAGES]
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
