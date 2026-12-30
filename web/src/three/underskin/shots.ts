// ПОД КОЖЕЙ · the lens and the stand of pines. The sheet hangs in z = 0 between two trunks, the ground is y = 0.
import type { Tree } from '../rustle/foliage'
import { LIFT, SHEET } from './cloth'

export type P3 = [number, number, number]
export type Setup = 'frontal' | 'graze' | 'macro' | 'below' | 'long' | 'press' | 'open' | 'sail' | 'under' | 'near' | 'wrap'
/** Where the two trunks stand that carry the sheet. */
export const POST = SHEET[0] / 2 + .75
const house = {
  roll: 0, focus: 16, blur: 1, // m, aperture
  haze: .03, clear: 12, light: 1,
  lamp: [1, .34, .42] as P3, lampGain: 1, // the side light, seen from the sheet; x is mirrored by `side`
  glance: .1, rise: .06, // the brightest fog, from the axis of the lens
  window: [0, 0, 1, 1] as [number, number, number, number], // part of the sheet that the mesh covers
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number; key: P3 }

/** `u` runs 0…1 over the shot, `orbit` is the travel of the lens in radians, `side` −1 or 1. `hot` is the place of the press. */
export function shoot(setup: Setup, u: number, orbit: number, side: number, hot: readonly [number, number], lens = 1): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house>): Shot => {
    const s = { ...house, ...more }, [x, h, z] = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]
    const turn = Math.atan2(x, z) - side * s.glance, tilt = Math.atan2(h, Math.hypot(x, z)) + s.rise
    return { ...s, eye, at, fov: fov * lens, lamp: [s.lamp[0] * side, s.lamp[1], s.lamp[2]], key: [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)] }
  }
  const [hx, hy] = hot
  switch (setup) {
    case 'frontal': {
      const a = side * -.12 + orbit * .34, r = 15.5 - 1.1 * u
      return make([hx * .4 + r * Math.sin(a), 5.4, r * Math.cos(a)], [hx * .55 + side * .6, LIFT - .5, .4], 37, { focus: r - 1.6, glance: .3 })
    }
    case 'graze': {
      // The sheet lies down: a black country under a red sky.
      const x = -side * (6.6 - 1.2 * u) + orbit * 1.4
      return make([x, hy - 1.2, 2.5 - .5 * u], [side * 4.4, hy + .3, .9], 46, { roll: side * -1, focus: Math.abs(x - hx) - .3, blur: 1.1, clear: 14, glance: .02, rise: .03, lamp: [.2, 1, .4], lampGain: 1.5 })
    }
    case 'macro':
      return make([hx + side * 1.1 + orbit * .7, hy - .9, 4.3 - .5 * u], [hx, hy, .7], 27, { focus: 3.1 - .4 * u, blur: 1.5, lamp: [1, .3, .24], window: [Math.max(0, Math.min(.42, hx / SHEET[0] + .21)), (hy - LIFT) / SHEET[1] + .5 - .25, .58, .5] })
    case 'below': {
      const a = side * .5 + orbit * .5
      return make([hx * .5 + 6.4 * Math.sin(a), .75, 6.4 * Math.cos(a) - .5 * u], [hx * .8, hy + .9, .3], 58, { roll: side * (.1 + .08 * u), focus: 7.6, blur: .8, clear: 9, glance: .3, rise: .3 })
    }
    case 'long': {
      const r = 47 - 2.5 * u
      return make([side * 6.5 + orbit, 2.1, r], [hx * .4 + side * -.4, 5.6, 0], 15.5, { focus: r, blur: .75, haze: .02, clear: r - 4, lampGain: 1.35, glance: .05, rise: .03 })
    }
    case 'press': {
      const r = 15.4 - 6 * Math.min(1, u * 7) ** 2
      return make([orbit * 1.2, 6, r], [0, LIFT - .15, 1], 40, { focus: r - 4, blur: .7, light: .25, glance: .3, lamp: [1, .55, .24], window: [.1, .06, .8, .82] })
    }
    // The torn sheet belongs to the wind. The lens stands where it passes.
    case 'near': {
      const a = side * .25 + orbit * .5
      return make([side * 1.5 + 9 * Math.sin(a), 5.4, 9 * Math.cos(a) - u], [side * -.6, 7.4, 0], 46, { roll: side * -.1, focus: 8.2, blur: 1.2, clear: 12, glance: .15, rise: .02 })
    }
    case 'under':
      return make([side * 1.6 + orbit * 2, .8, 5.6 - 1.2 * u], [side * -.6, 10.4, -1.4], 52, { roll: side * (.25 - .3 * u), focus: 9, blur: .7, clear: 11, glance: .1, rise: .12 })
    case 'sail': {
      const r = 33 - 2.5 * u
      return make([side * -4.6 + orbit * 3, 2.3, r], [side * .3, 6.3, 0], 19.5, { focus: r, blur: .8, haze: .024, clear: r - 3, glance: .05, rise: .03 })
    }
    case 'wrap': {
      const a = side * -.3 + orbit * .5
      return make([13.5 * Math.sin(a), 5.6, 13.5 * Math.cos(a) - u], [0, 6.5, 0], 42, { focus: 11.6, blur: .9, clear: 13, glance: .25, rise: .05 })
    }
    default:
      return make([side * 1.4 + orbit * 3, 3.2, 16.6 - 1.8 * u], [0, 6.7, 0], 45, { focus: 14, blur: .8, clear: 16, glance: .1 })
  }
}
/** Keep the width of the design frame on a narrow stage. */
export { tall } from '../rustle/shots'

function seeded(state: number) {
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}
/** The two posts first, then the wood behind the sheet and around the audience. */
export function grove(count: number): Tree[] {
  const rand = seeded(61230), out: Tree[] = [[-POST, -.1, .6, 30], [POST, .1, .66, 33], [-12.6, -5.2, .5, 28], [11.8, -6.4, .46, 27], [-5.4, -9.8, .4, 26], [4.6, -13.5, .5, 29], [13.8, 4.2, .56, 31], [-14.6, 5.6, .5, 28],
    [-7.6, 36, .3, 29], [7.6, 36, .3, 30], [-5.4, 25, .3, 28], [5.4, 25, .3, 27]] // out of focus in front of the long lenses
  for (let i = 0; out.length < count && i < count * 40; i++) {
    const a = rand() * 2 * Math.PI, r = 11 + 72 * rand() ** .8, x = r * Math.sin(a), z = r * Math.cos(a)
    const small = rand() < .16, radius = small ? .06 + .08 * rand() : .26 + .36 * rand() ** 1.5
    if (z > -3 && Math.abs(x) < 10.5 + .02 * Math.max(0, z)) continue
    if (out.some(t => Math.hypot(t[0] - x, t[1] - z) < 1.5 + 2 * (t[2] + radius))) continue
    out.push([x, z, radius, small ? 4 + 5 * rand() : 21 + 12 * rand()])
  }
  return out
}
