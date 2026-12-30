// АТЛЕТИКА ЗВУКА · DJ Разряд · where the lens stands, and which way the two bundles go in each picture.
import type { P3 } from './letters'

export type Setup = 'word' | 'edge' | 'low' | 'row' | 'last' | 'whole' | 'close' | 'along' | 'under' | 'sheet'
/** A place on the outline of a letter (u across its box, v up), a place on the cable of a letter (m above it), a turn in the free air,
 *  the nearest part of the person, or the air beside the head, where a leader feels its way. */
export type Contact = readonly [letter: number, u: number, v: number] | { readonly wire: number; readonly up: number } | { readonly air: P3 } | 'dj' | 'head'
const house = {
  roll: 0, focus: 0, blur: .55, // m from the lens (0: on the person), aperture
  push: [0, 0, 0] as P3, swing: .35, // m over the shot; how far the lens glides sideways
  key: [.12, .62, -.78] as P3, cold: 1, fill: 1, sheet: 0, haze: 1,
  a: [[1, .5, 1], 'dj'] as readonly Contact[], b: [[6, .5, 1], [11, .4, 1]] as readonly Contact[],
  peak: 1, // the nearer the bundles are to the lens, the less: no strike whitens the frame
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number }
const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}): Shot => ({ ...house, ...more, eye, at, fov })
export const SHOTS: Record<Setup, Shot> = {
  // The gate is closed.
  word: make([.3, 1.12, 4.35], [0, 1.13, 0], 33, { push: [-.2, .06, -.45], focus: 3.9, blur: .4, cold: 1.5, fill: 1.7 }),
  edge: make([-1.25, 2.02, 1.75], [.12, 1.78, .1], 33, { push: [.5, -.06, -.12], focus: 1.75, blur: 1, fill: 2.2, cold: 1.7 }),
  low: make([1.35, .26, 2.9], [-.1, 1.06, .2], 46, { push: [-.5, .02, -.1], focus: 2.5, blur: .6, roll: .06, cold: 1.5, fill: 1.5 }),
  row: make([1.75, 1.5, 1.75], [-.35, 1.42, .3], 40, { push: [-.35, .05, -.15], focus: 1.8, blur: .9, cold: 1.9, fill: 2.3 }),
  last: make([0, 1.68, 3.5], [0, 1.84, 0], 27, { push: [0, .06, -.75], focus: 0, blur: .6, swing: .1, a: [[1, .6, 1], 'head'], b: [[6, .4, 1], 'head'] }),
  // The gate is open.
  whole: make([0, 1.05, 4.85], [0, 1.08, 0], 36.5, { push: [0, .03, -.4], blur: .3, cold: 2.3, fill: 1.5, a: [{ wire: 0, up: .6 }, [2, .75, 1], 'dj'], b: [{ wire: 6, up: .8 }, [7, .6, 1], { air: [1.36, .9, 1.3] }, [12, .25, .62]] }),
  close: make([.18, 1.72, 2.7], [0, 1.74, 0], 29, { push: [-.1, .02, -.3], blur: .6, a: [{ wire: 2, up: .42 }, [3, .3, 1], 'dj'], b: [{ wire: 5, up: .5 }, [4, .05, .95], [4, .3, .1]], peak: .7 }),
  along: make([2.05, .74, 2.2], [-.22, 1.3, 0], 43, { push: [-.42, .02, -.25], blur: .14, a: [[0, .5, 1], [2, .4, 1], 'dj'], b: [{ wire: 7, up: .5 }, [7, .3, .1], [12, .45, .6]], peak: .85 }),
  under: make([.1, .3, 2.45], [-.02, 1.62, -.1], 55, { push: [-.12, .1, -.2], blur: .22, a: [[9, .7, 1], 'dj'], b: [{ wire: 5, up: .35 }, [5, .5, .05], [11, .3, 1]], peak: .75, roll: .03 }),
  sheet: make([-.2, .92, 5.2], [0, 1.16, 0], 31, { push: [.25, .04, -.35], blur: .35, a: [{ wire: 0, up: .7 }, 'dj'], b: [{ wire: 7, up: .7 }, [6, .5, 1], [4, .1, .2]], sheet: 1, fill: .15, cold: .4, peak: .8 }),
}
/** The other way round: the lens and the routes in a mirror. */
export function mirrored(s: Shot): Shot {
  const flip = (p: P3): P3 => [-p[0], p[1], p[2]], other = (i: number) => i > 7 ? 20 - i : 7 - i
  const way = (r: readonly Contact[]) => r.map((c): Contact => typeof c === 'string' ? c : 'air' in c ? { air: flip(c.air) } : 'wire' in c ? { wire: other(c.wire), up: c.up } : [other(c[0]), 1 - c[1], c[2]])
  return { ...s, eye: flip(s.eye), at: flip(s.at), push: flip(s.push), key: flip(s.key), roll: -s.roll, a: way(s.a), b: way(s.b) }
}
/** The lens further back and higher: a tall stage needs both to hold the word above the head. */
export const framed = (s: Shot, lift: number, back: number): Shot => back === 1 ? s : { ...s, at: [s.at[0], s.at[1] + lift, s.at[2]], eye: [s.at[0] + back * (s.eye[0] - s.at[0]), lift + Math.max(.2, s.at[1] + back * (s.eye[1] - s.at[1])), s.at[2] + back * (s.eye[2] - s.at[2])] }
