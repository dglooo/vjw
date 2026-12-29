// ШОРОХ · the lens. Set-ups around the clearing. The soil is y = 0, the avenue runs towards +z.
import { soil } from './forms'

export type P3 = [number, number, number]
export type Setup = 'colossus' | 'trunks' | 'below' | 'inside' | 'above' | 'macro' | 'profile' | 'outline'
const { sin, cos, max, min } = Math

const house = {
  roll: 0,
  focus: 10, // m from the lens
  blur: 1, // aperture
  scale: 5.2, // m per unit of the body
  haze: .036, // extinction per m, behind `clear`
  clear: 0, // m of clean air in front of the bank
  light: 1,
  near: .5, // leaves in front of the glass
  bare: 2.6, // m from the lens where a leaf of the body is full size
  hero: 0, // one leaf held in focus
  water: 1, // gain of the mirror
  glance: .1, rise: .05, // the brightest fog, seen from the axis of the lens: aside, up
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number; key: P3 }

/** `u` runs 0…1 over the shot, `orbit` is the travel in radians, `side` −1 or 1, `lens` narrows the angle of view. */
export function shoot(setup: Setup, u: number, orbit: number, side: number, lens = 1): Shot {
  const make = (az: number, r: number, y: number, [across, up, along]: P3, fov: number, more: Partial<typeof house>): Shot => {
    // `at` in the frame of the lens: across the view, up, towards the lens.
    const eye: P3 = [r * sin(az), y, r * cos(az)]
    across *= lens
    const at: P3 = [across * cos(az) + along * sin(az), up, -across * sin(az) + along * cos(az)]
    const s = { ...house, ...more }, [x, h, z] = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]
    // The light stays behind the body, but it slides a little when the lens travels.
    const flat = Math.hypot(x, z), turn = Math.atan2(x, z) - side * s.glance + .0045 * fov * orbit, tilt = Math.atan2(h, flat) + s.rise
    return { ...s, eye, at, fov: fov * lens, key: [sin(turn) * cos(tilt), sin(tilt), cos(turn) * cos(tilt)] }
  }
  const s = setup === 'colossus' ? 8 : setup === 'outline' ? 9 : setup === 'profile' ? 5.6 : 5.2, y = -soil * s
  switch (setup) {
    case 'colossus': {
      const r = 55 - 5 * u
      return make(side * .05 + orbit * .1, r, 1.5, [side * -.9, y - 1.7, 0], 31, { focus: r, blur: .85, scale: s, haze: .03, clear: r - 1, near: .3, glance: .03, rise: .02 })
    }
    case 'outline': {
      const r = 40 - 7 * u
      return make(side * .04 + orbit * .1, r, 1.3, [0, y - 1, 0], 29, { focus: r, blur: .4, scale: s, haze: .03, clear: r - 6, light: .1, near: .1, glance: 0 })
    }
    case 'trunks': {
      const r = 22.5 - 1.6 * u
      return make(side * .5 + orbit * .3, r, 1.7, [side * .8, y - .2, 0], 29, { focus: r, scale: s, clear: r - 5, near: .4, glance: .12 })
    }
    case 'below': {
      const r = 9.2 - .7 * u
      return make(side * .7 + orbit * .8, r, .5, [side * -1.2, y + 1.5, 0], 52, { roll: side * (.16 + .14 * u), focus: r - .6, blur: .8, scale: s, clear: 7, near: .6, glance: .3, rise: .12, haze: .045 })
    }
    case 'inside':
      // Between the fingers: leaves on every side, the open fog ahead.
      return make(side * .7 + orbit * .9, 3.9 - .5 * u, y + .7 - .5 * u, [side * -2.4, y + 1, .6], 42, { roll: side * .12, focus: 1.9 + .5 * u, bare: 1, blur: 1.1, scale: s, haze: .05, clear: 5, near: .7, glance: .05 })
    case 'above':
      return { ...make(side * 1.1 + orbit * .9, 3.6, y + 13 - u, [0, y - 1.5, 0], 46, { roll: side * (.45 - .4 * u), focus: 12, blur: .8, scale: s, haze: .012, clear: 14, near: .4, water: 5.5 }), key: [.12 * side, .98, .08] }
    case 'macro': {
      const pull = min(1, max(0, (u - .56) * 9)), k = pull * pull * (3 - 2 * pull)
      return make(side * .8 + orbit * .3, 11.5, y - .2, [side * -1.9, y + .15, 0], 27, { focus: .43 + 9.8 * k, blur: 1.2, scale: s, clear: 9, near: .25, hero: 1, glance: .1 })
    }
    default: {
      const r = 14.5 - .9 * u
      return make(side * 1.05 + orbit * .85, r, y - 2.6, [side * -1, y + .5, 0], 36, { focus: r - 1.2, blur: .9, scale: s, clear: r - 4, near: .45, glance: .16 })
    }
  }
}

/** Keep the width of the design frame on a narrow stage. A wide stage shows more forest. */
export const tall = (fov: number, aspect: number) =>
  Math.atan(Math.tan(fov * Math.PI / 360) * max(1, 1.12 / aspect)) * 360 / Math.PI

/** The orbit never leaves this range within one shot. */
export const SWEEP = 1.15
/** Every view that a trunk could block: the lens and its target on the ground plan. */
export const stands = () => (['colossus', 'outline', 'trunks', 'below', 'inside', 'macro', 'profile'] as const).flatMap(setup =>
  [-1, 1].flatMap(side => Array.from({ length: 63 }, (_, i) => {
    const { eye, at } = shoot(setup, (i % 7) / 6, (Math.floor(i / 7) / 4 - 1) * SWEEP, side)
    return [eye[0], eye[2], at[0], at[2]] as const
  })))
