// АТЛЕТИКА ЗВУКА · DJ Разряд · where the lens stands, and which way the current goes in its picture: from outside of it, into the person, a letter, the floor.
import { wing, type P2, type P3 } from './letters'
import type { Shot as Shot_ } from './storm'

export type Setup = 'word' | 'edge' | 'low' | 'row' | 'last' | 'whole' | 'close' | 'along' | 'under' | 'sheet'
/** A place on the outline of a letter (u across its box, v up, m off its edge), a place in the plane of the picture (its edge is 1, `near`: m
 *  before the person in the widest shot, and less in the closer ones), the nearest part of the person, the air behind his head, or the floor below. */
export type Contact = readonly [letter: number, u: number, v: number, off?: number] | { readonly out: P2; readonly near: number } | 'dj' | 'behind' | 'floor'
const ALL = Array.from({ length: 13 }, (_, i) => i)
const house = {
  roll: 0, focus: 0, blur: .55, // m from the lens (0: on the person), aperture
  push: [0, 0, 0] as P3, swing: .35, // m over the shot; how far the lens glides sideways
  key: [.12, .62, -.78] as P3, cold: 1, fill: 1, sheet: 0, haze: 1,
  aim: ALL as readonly number[], // the letters that the lens sees whole: there the strikes go
  peak: 1, // the nearer the current is to the lens, the less: no strike whitens the frame
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number }
const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}): Shot => ({ ...house, ...more, eye, at, fov })
export const SHOTS: Record<Setup, Shot> = {
  // The gate is closed.
  word: make([.3, 1.12, 4.35], [0, 1.13, 0], 33, { push: [-.2, .06, -.45], focus: 3.9, blur: .4, cold: 1.5, fill: 1.7 }),
  edge: make([-1.25, 2.02, 1.75], [.12, 1.78, .1], 33, { push: [.5, -.06, -.12], focus: 1.75, blur: 1, fill: 2.2, cold: 1.7 }),
  low: make([1.35, .26, 2.9], [-.1, 1.06, .2], 46, { push: [-.5, .02, -.1], focus: 2.5, blur: .6, roll: .06, cold: 1.5, fill: 1.5 }),
  row: make([1.75, 1.5, 1.75], [-.35, 1.42, .3], 40, { push: [-.35, .05, -.15], focus: 1.8, blur: .9, cold: 1.9, fill: 2.3 }),
  last: make([0, 1.68, 3.5], [0, 1.84, 0], 27, { push: [0, .06, -.75], focus: 0, blur: .6, swing: .1, aim: [0, 1, 2, 5, 6, 7] }),
  // The gate is open.
  whole: make([0, 1.05, 4.85], [0, 1.08, 0], 36.5, { push: [0, .03, -.4], blur: .3, cold: 2.3, fill: 1.5 }),
  close: make([.18, 1.72, 2.7], [0, 1.74, 0], 29, { push: [-.1, .02, -.3], blur: .6, aim: [2, 3, 4, 5], peak: .55 }),
  along: make([2.05, .74, 2.2], [-.22, 1.3, 0], 43, { push: [-.42, .02, -.25], blur: .14, aim: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11], peak: .85 }),
  under: make([.1, .3, 2.45], [-.02, 1.62, -.1], 55, { push: [-.12, .1, -.2], blur: .22, aim: [1, 2, 3, 4, 5, 6, 9, 10, 11], peak: .65, roll: .03 }),
  sheet: make([-.2, .92, 5.2], [0, 1.16, 0], 31, { push: [.25, .04, -.35], blur: .35, sheet: 1, fill: .15, cold: .4, peak: .8 }),
}
const other = (i: number) => i > 7 ? 20 - i : 7 - i
/** On which side of him a letter stands: -1, 1, or 0 for the one in the middle. */
const half = (i: number) => i > 7 ? Math.sign(i - 10) : i < 4 ? -1 : 1
/** The letters that may be struck in this picture. */
export const targets = (setup: Setup, side: number) => side < 0 ? SHOTS[setup].aim.map(other) : SHOTS[setup].aim
/** The way of one strike. `letter` picks one out of a list, another one every time; `rand` is the die of the score. */
export function cast({ kind, side, force }: Shot_, aim: readonly number[], letter: (from: readonly number[]) => number, rand: () => number): readonly Contact[] {
  const u = () => .12 + .76 * rand(), some = (from: readonly number[], v = 1): Contact[] => from.length ? [[letter(from), u(), v]] : []
  const on = (s: number) => aim.filter(i => half(i) !== -s), low = (from = aim) => from.filter(i => i > 7), high = (from = aim) => from.filter(i => i < 8), last: Contact[] = force > .9 ? ['floor'] : []
  switch (kind) {
    case 'man': return [{ out: [1.12 * side, .2 + .85 * rand()], near: .5 }, 'dj', ...some(low(on(side)).length ? low(on(side)) : on(side)), ...last]
    // Behind his head and into the other wing.
    case 'across': return [{ out: [1.12 * side, .45 + .55 * rand()], near: -.7 }, 'behind', ...some(high(on(-side))), ...some(low(on(-side))), ...last]
    case 'rise': return [{ out: [side * (.15 + .75 * rand()), -1.12], near: .95 }, ...some(low(on(side))), ...some(high(on(side)), 0)]
    case 'far': return [{ out: [side * (.08 + .9 * rand()), 1.15], near: -1.8 - 1.4 * rand() }, 'floor']
    case 'lens': return rand() < .5 ? [{ out: [1.15 * side, .1 + .8 * rand()], near: 1.3 }, { out: [side * (.3 + .4 * rand()), -1.15], near: 1.3 }] : [{ out: [side * (.35 + .4 * rand()), 1.15], near: 1.3 }, { out: [1.15 * side, -.7 + .8 * rand()], near: 1.3 }]
    case 'chain': {
      // From top to top, through the air between them; never over the gap where he stands.
      const first = letter(aim), row = aim.filter(i => wing(i) === wing(first)).sort((a, b) => a - b), way = row.indexOf(first) * 2 < row.length ? row.slice(row.indexOf(first)) : row.slice(0, row.indexOf(first) + 1).reverse()
      return way.slice(0, 4).flatMap((i, n, all): Contact[] => n < all.length - 1 ? [[i, u(), 1], [i, all[n + 1] > i ? .97 : .03, 1, .05 + .09 * rand()]] : [[i, u(), 1]])
    }
    case 'letter': {
      const i = letter(on(side)), s = half(i) || side
      return [rand() < .55 ? { out: [s * (.3 + .67 * rand()), 1.15], near: .8 * rand() } : { out: [1.12 * s, -.1 + rand()], near: .9 * rand() }, [i, u(), 1], ...(force > .5 ? some(low(on(s))) : []), ...last]
    }
  }
}
/** The lens in a mirror. */
export function mirrored(s: Shot): Shot {
  const flip = (p: P3): P3 => [-p[0], p[1], p[2]]
  return { ...s, eye: flip(s.eye), at: flip(s.at), push: flip(s.push), key: flip(s.key), roll: -s.roll }
}
/** The lens further back and higher: a tall stage needs both to hold the word above the head. */
export const framed = (s: Shot, lift: number, back: number): Shot => back === 1 ? s : { ...s, at: [s.at[0], s.at[1] + lift, s.at[2]], eye: [s.at[0] + back * (s.eye[0] - s.at[0]), lift + Math.max(.2, s.at[1] + back * (s.eye[1] - s.at[1])), s.at[2] + back * (s.eye[2] - s.at[2])] }
