// РАЗРЯД · where the lens stands. The two spheres lie on x, copper on the left; the middle of the gap is the origin.
export type P3 = readonly [number, number, number]
export type Setup = 'gap' | 'bristle' | 'inside' | 'limb' | 'whole' | 'thread' | 'strike' | 'crown' | 'lens' | 'web' | 'channel'
export const COPPER = 1.1, STEEL = .92 // radii
const house = {
  roll: 0, up: [0, 1, 0] as P3, focus: 2, blur: .5, // distance, aperture
  key: [.25, .8, -.55] as P3, cold: 1, // the one cold strip of light, behind and above
  haze: 1,
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number }

/** `u` runs 0…1 over the shot, `orbit` is the travel of the lens, `gap` the air between the spheres. */
export function shoot(setup: Setup, u: number, orbit: number, side: number, gap: number): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}): Shot => {
    const s = { ...house, ...more }
    return { ...s, eye, at, fov, key: [s.key[0], s.key[1], s.key[2] * side] }
  }
  const a = -gap / 2, b = gap / 2 // the two poles
  switch (setup) {
    case 'gap':
      return make([.5 * orbit, .12 + .2 * u, side * (2.55 - .3 * u)], [.04, .02, 0], 40, { focus: 2.05, blur: .55 })
    case 'bristle':
      return make([a + .34 + .16 * orbit, .2 - .16 * u, side * (.78 - .1 * u)], [a + .13, .03, 0], 38, { roll: side * .1, focus: .78 - .1 * u, blur: .5, key: [.72, .5, .45], cold: 1.25 })
    case 'inside':
      return make([a + .16 + .3 * u, .3 + .1 * orbit, side * (.34 - .16 * orbit)], [b, -.02, 0], 62, { roll: side * -.16, focus: .85, blur: 1 })
    case 'limb':
      return make([b + STEEL * 1.5, STEEL * 1.02 + .08 * orbit, side * (.75 + .3 * orbit)], [a, .1, 0], 44, { roll: side * .1, focus: 1.9, blur: .8 })
    case 'whole':
      return make([2.4 * orbit, 1, side * (9.4 - 1.2 * u)], [0, -.03, 0], 22, { focus: 9.2 - 1.2 * u, blur: .3 })
    case 'thread': {
      // It leans in for as long as the spheres do.
      const beats = u * 64, lean = (1 - Math.exp(-.2 * beats)) + .011 * beats
      return make([.1 + .4 * orbit, .3 * Math.exp(-.12 * beats), side * (2.6 - lean)], [0, 0, 0], 33, { focus: 2.55 - lean, blur: .35 })
    }
    case 'strike':
      return make([.1 + 1.7 * orbit, .1 + .35 * u, side * (2.8 - .75 * u)], [.04, .01, 0], 31, { focus: 2.65 - .7 * u, blur: .3 })
    case 'crown':
      return make([a - COPPER + .3 + 1.5 * orbit, 1.42 + .2 * u, side * (1.95 - .35 * u)], [a - COPPER + .1, 1.62, 0], 50, { focus: 2, blur: .5 })
    case 'lens':
      return make([a + .35 - .2 * u, -.16 + .3 * orbit, side * (1.05 + .25 * orbit)], [b + .25, .06, 0], 52, { roll: side * .14, focus: 1.55, blur: .8 })
    case 'web':
      return make([.5 + 2.2 * orbit, 1.75 - .5 * u, side * (2.85 - .3 * u)], [0, -.02, 0], 42, { roll: side * -.1, focus: 3.1, blur: .4 })
    case 'channel':
      return make([a + .1 + .85 * gap * u ** 1.4, .03 * orbit, .03 * side], [b + .2, .02, 0], 84, { roll: side * (.3 + .5 * orbit), focus: .8, blur: .6 })
  }
}
/** A tall stage hangs the spheres one above the other, unless the shot looks along their axis. */
export const stands = (setup: Setup, aspect: number) => aspect < 1 && ['gap', 'thread', 'strike', 'web', 'whole'].includes(setup)
/** Degrees of the short side that keep the width of the shot on a narrow stage. */
export const tall = (fov: number, aspect: number) => aspect >= 1.5 ? fov : Math.min(96, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1.5 / Math.max(aspect, .4)) ** .6) * 180 / Math.PI)
