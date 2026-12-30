// КОРА · where the macro lens crawls. One unit is about a centimetre; y points out of the trunk, the fibre runs along z.
export type P3 = readonly [number, number, number]
export type Setup = 'canyon' | 'plates' | 'resin' | 'cleft' | 'limb' | 'lid' | 'heal' | 'fall' | 'throat' | 'gaze' | 'burst'
export const DEEP = 1.7, SILL = 2.4, LID = 3.6
/** The long furrow that closes last. field.frag bends the bark along the same line. */
export const seam = (z: number) => .5 * Math.cos(z * .41) + .05 * Math.sin(z * 2.3)
export const seamGlsl = `float seam(float z) { return .5*cos(z*.41)+.05*sin(z*2.3); }\n`
const house = {
  roll: 0, up: [0, 1, 0] as P3,
  focus: 2, blur: 1, // distance, aperture
  rim: [-.93, .2, .3] as P3, cold: 1, // where the cold light comes from; x is mirrored by `side`
  glow: 1, sky: 0, dusk: 0, main: 0, // main: the furrow keeps this width, whatever the music does
  resin: [0, 0, 0, 0] as readonly [number, number, number, number], bend: [.012, .004] as readonly [number, number],
  patch: [0, -5, 10, 10] as readonly [number, number, number, number], wide: 0, // the bark that is computed: middle x, first z, width, length; the width at the far end
}
export type Shot = typeof house & { eye: P3; at: P3; fov: number }

/** `u` runs 0…1 over the shot, `orbit` is the travel of the lens, `fallen` how deep in the hollow it is. */
export function shoot(setup: Setup, u: number, orbit: number, side: number, fallen: number, take = 0): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}): Shot => {
    const s = { ...house, ...more }
    return { ...s, eye, at, fov, rim: [s.rim[0] * side, s.rim[1], s.rim[2]] }
  }
  switch (setup) {
    case 'canyon': {
      const z = [-9, 4, 11][take % 3] + 1.8 * u + orbit * 1.2
      return make([seam(z) + side * .16, -.12, z], [seam(z + 2.2) - side * .1, -.5, z + 2.2], 50, { roll: side * -.12, focus: 2 + orbit * 1.2, blur: .9, cold: 1.4, sky: .1, dusk: -.06, main: .42, patch: [seam(z + 4), z - .6, 5, 22], wide: 18 })
    }
    case 'plates': {
      const x = side * 3.2 + orbit * 1.8, z = 2 + 4 * (take % 3) + 1.4 * u
      return make([x - side * .5, 4.3, z - 2.1], [x, -.1, z], 34, { roll: side * .3, focus: 4.5 + orbit, blur: 1.1, rim: [-.95, .17, .2], patch: [x, z - 3.4, 8, 8] })
    }
    case 'resin': {
      // The trunk stands upright here: z is up. The drop hangs over a furrow, the lens looks past it along the bark.
      const z = 1.5 + 5 * (take % 3), x = seam(z) + side * .3, a = side * .75 - orbit * .8, r = 1.75 - .2 * u
      return make([x + r * Math.sin(a), .95 + r * .55 * Math.cos(a), z - .1], [x + side * .16, .62, z + .02], 36, { up: [0, 0, 1], focus: Math.hypot(r * Math.sin(a), .33 + r * .55 * Math.cos(a)) - .16, blur: 1.5, resin: [x, .62, z - .06, .3], patch: [x, z - 5, 9, 10] })
    }
    case 'cleft': {
      const z = -4 + 5 * (take % 3) + .8 * u + orbit * 1.1
      return make([seam(z) - side * .12, -.8 + .15 * u, z], [seam(z + 1.2) + side * .25, -.7, z + 1.2], 60, { roll: side * .2, focus: 1.2 + orbit * .4, blur: .7, cold: 1.6, sky: .16, main: .3, patch: [seam(z + 1), z - .6, 4, 9], wide: 8 })
    }
    case 'limb': {
      const z = -14 + 8 * (take % 3)
      return make([side * 1.5 + orbit * 2, 2.7, z + 2 * u], [side * .2, -.35, z + 7], 36, { roll: side * -.09, focus: 6, blur: .8, bend: [.03, .016], rim: [-.6, .12, .78], cold: 1.3, dusk: -.42, patch: [side * .8, z - .5, 5, 34], wide: 44 })
    }
    case 'lid': {
      // From a low look over the open bark up to a straight look down on the one seam that is left, closer and closer.
      const beats = u * 64, k = Math.min(1, beats / 4), e = k * k * (3 - 2 * k), lean = 2.7 * (1 - Math.exp(-.26 * Math.max(0, beats - 3))), l = (a: number, b: number) => a + (b - a) * e
      return make([l(-3.3, .25), l(1.5, 4.5) - lean, l(-1.5, 0)], [l(.6, .3), l(-.5, 0), l(.5, 0)], l(38, 44), { up: [1, 0, 0], focus: l(3, 4.4) - lean, blur: l(1.1, .6), rim: [.93, .2, .25], patch: [0, -6.5, 10, 13] })
    }
    case 'heal':
      return make([.1, -6.9, .3 * side], [.05 * side, 0, 0], 50, { up: [1, 0, side * .2], focus: 5, blur: .8, sky: .9, patch: [0, -6.5, 10, 13] })
    case 'burst': {
      const z = 7 + 6 * (take % 3)
      return make([side * 1.5 + orbit * 1.6, 3.1, z - 1.6 + 1.4 * u], [side * -.2, 0, z + 1.2], 46, { roll: side * -.2, focus: 3.7, blur: 1, glow: 1.8, patch: [side * .5, z - 2.5, 9, 11] })
    }
    case 'gaze':
      return make([-3.9 + 1.6 * u, 3.3 - .5 * u, side * 1.7 + orbit * 1.8], [.9, -1.5, side * -.3], 44, { up: [1, .5, side * .12], focus: 5.4, blur: .8, patch: [0, -6.5, 10, 13] })
    case 'throat': {
      const s = 9 + fallen, [x, z] = axis(s), [ax, az] = axis(s + 5)
      return make([x + side * 1.2 + orbit, -SILL - s, z + .3], [ax - side * 2, -SILL - s - 3.6, az], 66, { up: [0, 0, 1], roll: side * .3, focus: 3, blur: 1, glow: 1.35 })
    }
    default: { // the fall, from over the lid into the hollow
      const s = Math.max(0, fallen - 5), [x, z] = axis(s), [ax, az] = axis(s + 4)
      return make([.5 + x, 4.1 - fallen, z + orbit * .3], [.4 + ax, -1.5 - fallen, az], 58, { up: [1, 0, 0], focus: 3.8, blur: .9, patch: [0, -6.5, 9, 13] })
    }
  }
}
/** The hollow winds, as in rind.glsl. */
function axis(s: number) {
  const k = Math.min(1, Math.max(0, (s - 3) / 7)), e = k * k * (3 - 2 * k)
  return [2.3 * Math.sin(s * .19) * e, (1.9 * Math.sin(s * .14 + .4) - .74) * e]
}
export const tall = (fov: number, aspect: number) => aspect > 1.2 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.5, 1.2 / aspect)) * 180 / Math.PI
