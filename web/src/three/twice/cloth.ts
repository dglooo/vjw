// ДВА ВРЕМЕНИ · where the cloth is sewn on. Every strip, thread and drop has one seat on the skin.
import { InstancedBufferAttribute } from 'three'
import { blade } from '../rustle/foliage'
import { ARM, CHEST, DIGITS, FINGERS, HEAD, LEFT, LEG, LUMBAR, type P3 } from './skeleton'

type Kind = 'cloth' | 'thread' | 'rag' | 'hair' | 'spray'
/** A stretch of the body: from, to, bone, radius, how often it is picked. */
type Seam = readonly [from: P3, to: P3, bone: number, radius: number, share: number]
const sleeves: Seam[] = [[[-.2, 1.42, -.02], [-.45, 1.42, -.02], ARM, .045, 3], [[-.46, 1.42, -.02], [-.7, 1.42, -.02], ARM + 1, .036, 5], [[-.72, 1.42, -.02], [-.8, 1.42, -.02], ARM + 2, .035, 2]]
const tips: Seam[] = DIGITS.flatMap((d, i) => [1, 2].map((j): Seam => [d[j], d[j + 1], FINGERS + 3 * i + j, .007, .8]))
const other = (s: Seam): Seam => [[-s[0][0], s[0][1], s[0][2]], [-s[1][0], s[1][1], s[1][2]], s[2] >= LEG ? s[2] + 3 : s[2] + LEFT, s[3], s[4]]
const both = (s: readonly Seam[]) => [...s, ...s.map(other)]
const waist: Seam[] = [[[-.12, 1.02, 0], [.12, 1.02, 0], 0, .09, 5], [[-.1, 1.2, 0], [.1, 1.14, 0], LUMBAR, .09, 2], [[-.13, 1.36, 0], [.13, 1.3, 0], CHEST, .1, 3]]
const thighs = both([[[-.09, .85, 0], [-.1, .52, 0], LEG, .07, 2], [[-.1, .45, 0], [-.1, .2, 0], LEG + 1, .055, 1.2]])
const scalp: Seam[] = [[[-.05, 1.73, -.05], [.05, 1.73, -.05], HEAD, .06, 1], [[0, 1.6, -.075], [0, 1.72, -.08], HEAD, .055, 1]]
const SEAMS: Record<Kind, readonly Seam[]> = {
  cloth: [...both(sleeves), ...waist, ...thighs],
  thread: [...both([...sleeves, ...tips]), ...waist, ...scalp, ...scalp, ...thighs],
  rag: [...both(sleeves.slice(0, 2)), ...waist, ...waist, ...waist, ...thighs],
  hair: scalp,
  spray: [...both([...sleeves, ...tips]), ...waist, ...scalp, ...thighs],
}

function seats(kind: Kind, count: number, seed: number, slim = 1) {
  let state = seed * 7919
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 9; i++) rand()
  const list = SEAMS[kind], total = list.reduce((a, s) => a + s[4], 0)
  const rest = new Float32Array(3 * count), wide = rest.slice(), bones = rest.slice(), seeds = new Float32Array(4 * count), cut = seeds.slice()
  for (let i = 0; i < count; i++) {
    let pick = rand() * total, k = 0
    while (k < list.length - 1 && (pick -= list[k][4]) > 0) k++
    const [a, b, bone, radius] = list[k], t = rand(), turn = 2 * Math.PI * rand(), d = [0, 1, 2].map(j => b[j] - a[j]), l = Math.hypot(...d)
    // Around the axis of the limb. Limbs lie along x, legs along y.
    const along = Math.abs(d[0]) > Math.abs(d[1]) ? 0 : 1, r = radius * (kind === 'hair' || kind === 'spray' ? .5 + .6 * rand() : .9)
    const p = [0, 1, 2].map(j => a[j] + d[j] * t)
    p[along ? 0 : 1] += r * Math.cos(turn)
    p[2] += r * Math.sin(turn)
    rest.set(p, 3 * i)
    bones.set([bone, bone, 0], 3 * i)
    const half = kind === 'rag' ? .014 + .06 * rand() ** 2 : slim * (.04 + .24 * rand() ** 1.7)
    wide.set(d.map(x => x / l * half), 3 * i)
    seeds.set([rand(), rand(), rand(), rand()], 4 * i)
    if (kind === 'hair') for (let j = 0; j < 3; j++) seeds[4 * i + j] = ((i * (j + 3)) % 7) / 7 + .05 * rand() // wet hair hangs in locks
    // Some pieces have torn off: they begin away from the body.
    const loose = kind === 'cloth' && rand() < .35, from = loose ? .15 + .5 * rand() : 0
    cut.set([from, Math.min(1, from + (loose ? .2 + .35 * rand() : .55 + .45 * rand())), kind === 'hair' ? .2 + .45 * rand() : kind === 'rag' ? .15 + .55 * rand() ** 1.5 : .08 + .55 * rand() ** 2, 0], 4 * i)
  }
  return { rest, wide, bones, seeds, cut }
}
function dressed(g: ReturnType<typeof blade>, s: ReturnType<typeof seats>) {
  for (const [name, data, n] of [['aRest', s.rest, 3], ['aWide', s.wide, 3], ['aBones', s.bones, 3], ['aSeed', s.seeds, 4], ['aCut', s.cut, 4]] as const) g.setAttribute(name, new InstancedBufferAttribute(data, n))
  return g
}
export const hang = (count: number, n: number, m: number, seed: number, kind: Kind, slim?: number) => dressed(blade(n, m, count), seats(kind, count, seed, slim))
export const sprinkle = (count: number, seed: number) => dressed(blade(1, 1, count), seats('spray', count, seed))
