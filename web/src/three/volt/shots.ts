// АТЛЕТИКА ЗВУКА · DJ Разряд · where the lens stands, and which way the current goes in each picture: from outside of it, into the person, a letter, the floor.
import type { P2, P3 } from './letters'

export type Setup = 'word' | 'edge' | 'low' | 'row' | 'last' | 'whole' | 'close' | 'along' | 'under' | 'sheet'
/** A place on the outline of a letter (u across its box, v up), a place outside the picture (its edge is 1, `near`: m before the person),
 *  the nearest part of the person, or the floor below. */
export type Contact = readonly [letter: number, u: number, v: number] | { readonly out: P2; readonly near?: number } | 'dj' | 'floor'
const house = {
  roll: 0, focus: 0, blur: .55, // m from the lens (0: on the person), aperture
  push: [0, 0, 0] as P3, swing: .35, // m over the shot; how far the lens glides sideways
  key: [.12, .62, -.78] as P3, cold: 1, fill: 1, sheet: 0, haze: 1,
  a: [{ out: [-1.15, .7] }, 'dj'] as readonly Contact[], b: [{ out: [.8, 1.2] }, [6, .5, 1], [11, .4, 1]] as readonly Contact[], // every strike comes from outside the picture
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
  last: make([0, 1.68, 3.5], [0, 1.84, 0], 27, { push: [0, .06, -.75], focus: 0, blur: .6, swing: .1 }),
  // The gate is open.
  whole: make([0, 1.05, 4.85], [0, 1.08, 0], 36.5, { push: [0, .03, -.4], blur: .3, cold: 2.3, fill: 1.5, a: [{ out: [-1.1, .95], near: .9 }, 'dj', [9, .3, 1], 'floor'], b: [{ out: [.62, 1.2] }, [6, .5, 1], [11, .4, 1], 'floor'] }),
  close: make([.18, 1.72, 2.7], [0, 1.74, 0], 29, { push: [-.1, .02, -.3], blur: .6, a: [{ out: [-1.15, .8] }, 'dj'], b: [{ out: [.95, 1.2] }, [4, .3, 1], [4, .1, .1]], peak: .7 }),
  along: make([2.05, .74, 2.2], [-.22, 1.3, 0], 43, { push: [-.42, .02, -.25], blur: .14, a: [{ out: [-1.1, 1] }, 'dj', [9, .5, 1]], b: [{ out: [.5, 1.2], near: .8 }, [6, .5, 1], [11, .5, 1]], peak: .85 }),
  under: make([.1, .3, 2.45], [-.02, 1.62, -.1], 55, { push: [-.12, .1, -.2], blur: .22, a: [{ out: [-1.15, .5] }, 'dj'], b: [{ out: [.7, 1.2] }, [5, .5, .05], [11, .3, 1]], peak: .75, roll: .03 }),
  sheet: make([-.2, .92, 5.2], [0, 1.16, 0], 31, { push: [.25, .04, -.35], blur: .35, a: [{ out: [-.75, 1.2] }, 'dj', [8, .7, 1], 'floor'], b: [{ out: [1.15, .85] }, [6, .5, 1], [10, .8, 1], 'floor'], sheet: 1, fill: .15, cold: .4, peak: .8 }),
}
/** In the build the strikes go by turns into the letters beside him, here on the left. He is spared until the drop. */
const CHARGE: readonly (readonly Contact[])[] = [[{ out: [-1.1, .8] }, [1, .6, 1]], [{ out: [-.55, 1.15] }, [2, .4, 1]], [{ out: [-1.1, .45] }, [1, .3, 1], [2, .5, 1]], [{ out: [-.85, 1.15] }, [1, .9, 1]]]
const other = (i: number) => i > 7 ? 20 - i : 7 - i
/** The way of strike `i` in this picture. `turn`: which one of the build it is. */
export function route(setup: Setup, side: number, i: 0 | 1, turn: number): readonly Contact[] {
  const last = setup === 'last', way = last ? CHARGE[turn % CHARGE.length] : SHOTS[setup][i ? 'b' : 'a']
  return (last ? i > 0 : side < 0) ? way.map((c): Contact => typeof c === 'string' ? c : 'out' in c ? { ...c, out: [-c.out[0], c.out[1]] } : [other(c[0]), 1 - c[1], c[2]]) : way
}
/** The letter that it hits first; -1: none. */
export const landing = (way: readonly Contact[]) => (way.find(c => Array.isArray(c)) as readonly number[] | undefined)?.[0] ?? -1
/** The lens in a mirror. */
export function mirrored(s: Shot): Shot {
  const flip = (p: P3): P3 => [-p[0], p[1], p[2]]
  return { ...s, eye: flip(s.eye), at: flip(s.at), push: flip(s.push), key: flip(s.key), roll: -s.roll }
}
/** The lens further back and higher: a tall stage needs both to hold the word above the head. */
export const framed = (s: Shot, lift: number, back: number): Shot => back === 1 ? s : { ...s, at: [s.at[0], s.at[1] + lift, s.at[2]], eye: [s.at[0] + back * (s.eye[0] - s.at[0]), lift + Math.max(.2, s.at[1] + back * (s.eye[1] - s.at[1])), s.at[2] + back * (s.eye[2] - s.at[2])] }
