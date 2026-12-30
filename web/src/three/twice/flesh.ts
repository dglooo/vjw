// ДВА ВРЕМЕНИ · the skin of the body: a scanned hand, a real head, lofted limbs and boots. Plain arrays, no GL.
import { ARM, CHEST, DIGITS, FINGERS, HEAD, LEFT, LEG, LUMBAR, NECK, toArm, type P3 } from './skeleton'

export interface Raw { pos: ArrayLike<number>; idx: ArrayLike<number> }
/** Rest position and `bones`: two bones and the share of the second one. */
export interface Skin { pos: Float32Array; bones: Float32Array; idx: Uint32Array }
type Bind = readonly [a: number, b: number, w: number]
const { min, max, hypot, cos, sin, sign, abs, PI } = Math
const ramp = (x: number, a: number, b: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

function pack(pos: number[], bones: number[], idx: number[]): Skin {
  return { pos: Float32Array.from(pos), bones: Float32Array.from(bones), idx: Uint32Array.from(idx) }
}
/** The other side of the body: mirrored points, the bones of the left limbs, turned triangles. */
export function mirror(s: Skin, bone = (b: number) => b >= LEG ? b + 3 : b >= ARM ? b + LEFT : b): Skin {
  return {
    pos: s.pos.map((x, i) => i % 3 ? x : -x), bones: s.bones.map((b, i) => i % 3 === 2 ? b : bone(b)),
    idx: s.idx.map((_, i, all) => all[i - i % 3 + [0, 2, 1][i % 3]]),
  }
}
export function merge(parts: readonly Skin[]): Skin {
  let v = 0, n = 0
  for (const p of parts) { v += p.pos.length; n += p.idx.length }
  const out: Skin = { pos: new Float32Array(v), bones: new Float32Array(v), idx: new Uint32Array(n) }
  v = n = 0
  for (const p of parts) {
    out.pos.set(p.pos, v)
    out.bones.set(p.bones, v)
    for (let i = 0; i < p.idx.length; i++) out.idx[n + i] = p.idx[i] + v / 3
    v += p.pos.length
    n += p.idx.length
  }
  return out
}

/** Which bones carry a point of the hand: the nearest finger, softly bent at its joints, or the palm. */
function grip(p: P3): Bind {
  let best = 1e9, at = 0, digit = 0
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const a = DIGITS[i][j], b = DIGITS[i][j + 1], d = [0, 1, 2].map(k => b[k] - a[k]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
    const raw = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l, t = min(1, max(j ? 0 : -.6, raw))
    const r = hypot(...[0, 1, 2].map(k => p[k] - a[k] - d[k] * t))
    if (r < best) { best = r; at = j + t; digit = i }
  }
  const first = FINGERS + 3 * digit, soft = digit === 4 ? .34 : .24
  if (at < soft) {
    const wrist = ramp(p[0], -.735, -.695)
    if (wrist > 0) return [ARM + 2, ARM + 1, wrist]
    return [ARM + 2, first, ramp(at, digit === 4 ? -.5 : -.2, soft)]
  }
  const j = min(2, Math.floor(at + .5))
  return j ? [first + j - 1, first + j, ramp(at, j - .28, j + .28)] : [first, first, 0]
}
export function hand(raw: Raw): Skin {
  const pos: number[] = [], bones: number[] = []
  for (let i = 0; i < raw.pos.length; i += 3) {
    const p = toArm([raw.pos[i], raw.pos[i + 1], raw.pos[i + 2]])
    pos.push(...p)
    bones.push(...grip(p))
  }
  return pack(pos, bones, Array.from(raw.idx))
}
/** Half a head from the scan, both sides. The jaw goes with the skull, the collar bones with the chest. */
export function head(raw: Raw): Skin {
  const pos: number[] = [], bones: number[] = [], k = .1013
  for (let i = 0; i < raw.pos.length; i += 3) {
    const [x, y, z] = [raw.pos[i], raw.pos[i + 1], raw.pos[i + 2]], jaw = y + .625 * z, collar = y + .3 * z
    pos.push(-k * x, 1.685 + k * y, -.012 + k * z)
    bones.push(...(collar < -1.72 ? [NECK, CHEST, 1 - ramp(collar, -2.12, -1.78)] : [NECK, HEAD, ramp(jaw, -1.36, -.92)]))
  }
  const half = pack(pos, bones, Array.from(raw.idx))
  return merge([half, mirror(half, b => b)])
}

type Ring = readonly [centre: P3, ru: number, rv: number, bind: Bind, back?: number]
/** A tube through rings across one axis (0: across x, 1: across y, 2: across z). `back` is the half depth on the far side. */
function loft(axis: 0 | 1 | 2, rings: readonly Ring[], square = 1, n = 28): Skin {
  const pos: number[] = [], bones: number[] = [], idx: number[] = [], [u, v] = [[1, 2], [0, 2], [0, 1]][axis]
  // Catmull-Rom between the rings, so that a few of them make a muscle.
  const fine: Ring[] = [], at = (i: number) => rings[min(rings.length - 1, max(0, i))]
  const mix = (a: number, b: number, c: number, d: number, t: number) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 4; j++) {
    const q = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = j / 4, m = (f: (r: Ring) => number) => mix(f(q[0]), f(q[1]), f(q[2]), f(q[3]), t)
    const [b, c] = [q[1][3], q[2][3]], same = b[0] === c[0] && b[1] === c[1]
    fine.push([[0, 1, 2].map(k => m(r => r[0][k])) as unknown as P3, m(r => r[1]), m(r => r[2]), same ? [b[0], b[1], b[2] + (c[2] - b[2]) * t] : t < .5 ? b : c, m(r => r[4] ?? r[2])])
  }
  fine.push(rings[rings.length - 1])
  for (const [i, [c, ru, rv, bind, back = rv]] of fine.entries()) for (let j = 0; j < n; j++) {
    const a = 2 * PI * j / n, x = sign(cos(a)) * abs(cos(a)) ** square, y = sign(sin(a)) * abs(sin(a)) ** square, p = [...c]
    p[u] += ru * x
    p[v] += (y > 0 ? rv : back) * y
    pos.push(...p)
    bones.push(...bind)
    if (i) {
      const k = (i - 1) * n, m = (j + 1) % n
      idx.push(k + j, k + m, k + n + j, k + m, k + n + m, k + n + j)
    }
  }
  for (const [i, r] of [[0, fine[0]], [fine.length - 1, fine[fine.length - 1]]] as const) {
    const c = pos.length / 3
    pos.push(...r[0])
    bones.push(...r[3])
    for (let j = 0; j < n; j++) idx.push(c, i * n + j, i * n + (j + 1) % n)
  }
  return pack(pos, bones, idx)
}
const on = (b: number): Bind => [b, b, 0]

export function trunk(): Skin {
  const r = (y: number, x: number, front: number, back: number, z: number, bind: Bind): Ring => [[0, y, z], x, front, bind, back]
  const neck = loft(1, [
    r(1.38, .1, .06, .07, -.03, on(CHEST)), r(1.44, .075, .05, .06, -.035, on(CHEST)), r(1.49, .055, .048, .05, -.035, [CHEST, NECK, .5]), r(1.54, .05, .046, .048, -.03, on(NECK)),
    r(1.6, .05, .046, .05, -.02, [NECK, HEAD, .5]), r(1.66, .05, .05, .06, -.01, on(HEAD)),
  ])
  return merge([neck, loft(1, [
    r(.8, .05, .05, .05, 0, on(0)), r(.85, .125, .085, .1, 0, on(0)), r(.92, .152, .094, .118, 0, on(0)), r(.99, .143, .09, .098, -.002, [0, LUMBAR, .3]),
    r(1.07, .122, .088, .074, -.004, [0, LUMBAR, .85]), r(1.15, .124, .094, .078, -.004, [LUMBAR, CHEST, .25]), r(1.23, .14, .108, .096, -.008, [LUMBAR, CHEST, .75]),
    r(1.31, .154, .112, .112, -.012, on(CHEST)), r(1.38, .158, .1, .112, -.02, on(CHEST)), r(1.43, .14, .072, .096, -.028, on(CHEST)), r(1.475, .08, .05, .066, -.034, on(CHEST)),
  ], .92, 36)])
}
export function arms(): Skin {
  const r = (x: number, y: number, a: number, b: number, bind: Bind): Ring => [[x, y, -.022], a, b, bind]
  const right = loft(0, [
    r(-.085, 1.405, .05, .05, on(CHEST)), r(-.13, 1.41, .068, .066, [CHEST, ARM, .3]), r(-.175, 1.414, .068, .066, [CHEST, ARM, .7]), r(-.22, 1.416, .058, .06, on(ARM)),
    r(-.29, 1.42, .046, .052, on(ARM)), r(-.37, 1.421, .042, .046, on(ARM)), r(-.43, 1.42, .036, .039, [ARM, ARM + 1, .25]), r(-.475, 1.42, .038, .038, [ARM, ARM + 1, .8]),
    r(-.53, 1.42, .042, .041, on(ARM + 1)), r(-.59, 1.42, .037, .036, on(ARM + 1)), r(-.65, 1.42, .03, .029, on(ARM + 1)), r(-.69, 1.42, .024, .022, on(ARM + 1)),
  ])
  return merge([right, mirror(right)])
}
export function legs(): Skin {
  const r = (y: number, x: number, z: number, a: number, f: number, b: number, bind: Bind): Ring => [[x, y, z], a, f, bind, b]
  const thigh = LEG, shin = LEG + 1, foot = LEG + 2
  const leg = loft(1, [
    r(.95, -.075, 0, .07, .07, .08, on(0)), r(.89, -.085, 0, .086, .09, .098, [0, thigh, .55]), r(.8, -.09, .004, .083, .092, .086, on(thigh)), r(.68, -.095, .006, .071, .08, .072, on(thigh)),
    r(.57, -.098, .006, .056, .062, .056, on(thigh)), r(.5, -.1, .006, .05, .058, .05, [thigh, shin, .5]), r(.43, -.1, -.004, .047, .05, .054, on(shin)), r(.35, -.1, -.014, .052, .046, .062, on(shin)),
    r(.295, -.1, -.014, .05, .046, .058, on(shin)), r(.285, -.1, -.012, .062, .056, .066, on(shin)), r(.2, -.1, -.014, .055, .054, .058, on(shin)), r(.13, -.1, -.014, .05, .056, .054, [shin, foot, .4]),
    r(.08, -.1, -.01, .046, .06, .056, on(foot)), r(.02, -.1, -.01, .04, .05, .05, on(foot)),
  ])
  const f = (z: number, y: number, a: number, up: number, down = up): Ring => [[-.1, y, z], a, up, on(foot), down]
  const boot = loft(2, [
    f(-.098, .045, .022, .03), f(-.086, .05, .038, .05), f(-.03, .055, .045, .06, .057), f(.04, .05, .046, .058, .052), f(.1, .042, .052, .046, .044),
    f(.15, .038, .053, .042, .038), f(.19, .036, .045, .038, .034), f(.212, .034, .026, .024, .024),
  ], .62)
  const right = merge([leg, boot])
  return merge([right, mirror(right)])
}

