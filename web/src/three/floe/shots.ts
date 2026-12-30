// ПОДО ЛЬДОМ · places on the lake: what stands there, which cracks are old, where the red light sits, how the lens moves. Pure logic, no GL.
import { HERO, type Net } from './cracks'
import type { P2 } from './plate'
import { scatter, type P3, type Slab } from './slabs'
export type Setup = 'low' | 'deep' | 'seam' | 'shore' | 'press' | 'heal' | 'hero' | 'gap' | 'under' | 'field' | 'rim'
/** Red light under the ice: x, z, reach, power. */
export type Fire = readonly [number, number, number, number]
type Crack = readonly [from: P2, to: P2, force: number, forks?: number, gape?: number]
/** `blows`: where the thing below strikes, the middle and the spread. */
export interface Place { slabs: readonly Slab[]; fire: readonly [Fire, Fire]; ember: number; cracks: readonly Crack[]; blows: readonly [x: number, z: number, wide: number, deep: number] }

const picture: readonly Slab[] = [
  { form: 0, x: -.5, z: -10, yaw: .56, lean: -.1 }, { form: 1, x: 2.85, z: -9.6, yaw: -.5, lean: .06, fall: [3.2, 1] },
  { form: 2, x: 4.7, z: -9.9, yaw: -.25, lean: -.5 }, { form: 3, x: -5.9, z: -10.4, yaw: .3, lean: -.75, roll: .06 },
]
const walls: readonly Slab[] = [
  { form: 0, x: -2.8, z: -4.8, yaw: 1.1, lean: .1, roll: -.06 }, { form: 1, x: 2.5, z: -4.4, yaw: -1.02, lean: .12, size: 1.7, fall: [4.4, -1] },
  { form: 3, x: .6, z: -11, yaw: .1, lean: -.25, size: 1.2, wait: 2.6 },
]
const many: readonly Slab[] = [
  { form: 0, x: -3.4, z: -9, yaw: .5, lean: -.3, size: .8 }, { form: 1, x: 3.6, z: -7, yaw: -.7, lean: .2, size: 1.2, fall: [2.2, 1] }, { form: 3, x: 1.4, z: -13, yaw: .2, lean: -.35 },
  { form: 2, x: -6, z: -5.4, yaw: .9, lean: -.3, size: 1.2, wait: 3 }, { form: 1, x: 7.4, z: -12, yaw: .4, lean: -.2, size: 1.1 }, { form: 2, x: -.6, z: -4, yaw: -.4, lean: .3, size: .9 },
]
const ridge: readonly Slab[] = [
  { form: 3, x: -1.7, z: -5.4, yaw: .35, lean: -.5, size: .62 }, { form: 2, x: .9, z: -5, yaw: -.3, lean: -.35, size: .8 }, { form: 1, x: 2.3, z: -5.6, yaw: -.5, lean: -.2, size: .5, roll: -.2 },
]
const field: Crack[] = Array.from({ length: 7 }, (_, i): Crack => [[-22, -3.2 * i + 4 + 3 * Math.sin(i * 2.3)], [22, -3.4 * i + 5 + 3 * Math.sin(i * 1.7 + 2)], 1, 5, .05 + .07 * (i % 3)])
  .concat(Array.from({ length: 5 }, (_, i): Crack => [[5.4 * i - 12 + Math.sin(i * 3.1), 8], [5 * i - 9 + 3 * Math.sin(i * 2.7), -26], .9, 3, .04 + .05 * (i % 2)]))
const across: Crack = [[-11, -6.2], [13, -5], .6, 3], through: Crack = [[.7, -13], [-.4, .7], 1, 4]

const PLACES: Record<Setup, Place> = {
  low: { slabs: [], fire: [[.9, -7.5, 3, 2.2], [-1.2, -2.6, 1.6, 1.15]], ember: .15, cracks: [through, across, [[3.4, -3.4], [.4, -1.5], .5, 2], [[-12, -9], [14, -10.5], .7, 3]], blows: [-.6, -5, 4.4, 4] },
  deep: { slabs: [], fire: [[.2, -1.9, 1.5, 1.35], [-2.4, -4, 1.8, .7]], ember: .16, cracks: [[[-2.1, -2.7], [.9, .5], 1, 3], [[-3.6, -.5], [2.6, -2.6], .7, 3], [[.4, -3.4], [1.6, -.4], .4, 1]], blows: [.3, -1.7, 1.6, 1.2] },
  seam: { slabs: [], fire: [[-.3, -4.4, 2.2, 2], [.9, -13, 4.5, 1.3]], ember: .15, cracks: [[[.35, -24], [.02, .8], 1, 6], [[-7, -4.4], [6, -3.2], .6, 3], [[-9, -8], [10, -9], .6, 2]], blows: [.2, -4.6, 2.4, 2.4] },
  shore: {
    slabs: [...ridge, ...scatter(11, ridge, 20).map(s => ({ ...s, size: Math.min(.6, s.size! * .6) }))], fire: [[.7, -5, 2.4, 2.3], [-1.2, -1.5, 1.1, 1.1]], ember: .14,
    cracks: [[[-4, -2.5], [3.4, -1.5], .9, 3], [[.6, -4.6], [-.3, .4], .7, 2]], blows: [.2, -4.4, 2.4, .8],
  },
  press: { slabs: [], fire: [[0, -9, 2.9, 1.5], [-.8, -2.6, 1.8, 1.2]], ember: .15, cracks: [[[-12, -7.5], [12, -8.6], .7, 3], [[-1.6, -12], [-.9, .6], .9, 3]], blows: [0, -12, 3, 1] },
  heal: { slabs: picture, fire: [[-.6, -9.6, 2.8, 1.5], [-1.4, -2.7, 1.9, 1.5]], ember: .1, cracks: [], blows: [0, -5, 3, 3] },
  hero: { slabs: [...picture, { form: 1, x: -3.6, z: -13, yaw: .3, lean: -.1, size: 1.3, wait: 4 }, ...scatter(3, picture, 46)], fire: [[-.6, -9.6, 2.8, 1.5], [-1.4, -2.7, 1.9, 1.5]], ember: .1, cracks: [], blows: [0, -8.6, 4, .8] },
  gap: { slabs: [...walls, ...scatter(5, walls, 34).filter(s => s.z < -3.6)], fire: [[-.2, -6.4, 2.6, 1.45], [.3, -1.6, 1.1, .6]], ember: .12, cracks: [[[.3, -9], [-.25, .8], 1, 4], [[-4, -3], [4, -2.2], .6, 2]], blows: [0, -5, 1.2, 2] },
  under: { slabs: [], fire: [[-.9, -3.8, 2.2, 2], [2.8, -7, 3, 1.4]], ember: .2, cracks: [[[.4, -4], [-4.5, -1], 1, 4], [[.4, -4], [5, -2.4], 1, 4], [[.4, -4], [1.6, -13], 1, 4], [[.4, -4], [-6, -9], .9, 3], [[.4, -4], [.9, .6], .8, 3]], blows: [.4, -4, 1.4, 1.4] },
  field: { slabs: [...many, ...scatter(7, many, 60)], fire: [[-1, -8.5, 5.4, 1.35], [6, -13, 4, .8]], ember: .16, cracks: field, blows: [0, -8, 6, 4] },
  rim: { slabs: [...picture.slice(0, 1), { form: 1, x: -6.6, z: -15, yaw: .5, lean: -.1, size: 1.5, fall: [2.4, -1] }, ...scatter(3, picture.slice(0, 1), 14)], fire: [[-1.6, -9.2, 2.4, 1.35], [-5, -13, 3, .8]], ember: .08, cracks: [across, through], blows: [-6, -9, 2, 2] },
}
export const place = (setup: Setup) => PLACES[setup]
/** The cracks that were there before anything happened. */
export function age(net: Net, setup: Setup, seed: number) {
  net.clear()
  if (setup === 'hero' || setup === 'heal') HERO.forEach(({ path, force }, i) => net.trace(path, i * 7 + 3, { force }))
  PLACES[setup].cracks.forEach(([from, to, force, forks = 2, gape = .003], i) => net.run(from, to, seed * 13 + i * 5 + 1, { force, forks, gape, step: setup === 'field' ? .55 : .2, stray: setup === 'seam' ? .07 : .15 }))
}

const house = { roll: 0, focus: 7, blur: .035 }
export type Shot = typeof house & { eye: P3; at: P3; fov: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
export function shoot(setup: Setup, u: number, orbit: number): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<typeof house> = {}, swing = .08): Shot => {
    const a = swing * orbit, c = Math.cos(a), k = Math.sin(a), x = eye[0] - at[0], z = eye[2] - at[2]
    return { ...house, ...more, eye: [at[0] + c * x + k * z, eye[1], at[2] + c * z - k * x], at, fov }
  }
  switch (setup) {
    case 'low': return make([0, .35, -1.1 * u], [.1, .47, -10 - 1.1 * u], 50, { focus: 3.4, blur: .05 }, .05)
    case 'deep': return make([-.35 + .7 * u, 1.02, .25 - .3 * u], [-.2 + .7 * u, -.35, -1.15 - .3 * u], 50, { focus: 1.6, blur: .12, roll: .06 }, .16)
    case 'seam': return make([.1, .14, -.9 * u], [0, .3, -8], 40, { focus: 2.2, blur: .11, roll: -.03 }, .03)
    case 'shore': return make([-.45 + .5 * u, .19, .1], [.15, .5, -4.6], 36, { focus: 4.3, blur: .09 }, .1)
    case 'press': return make([0, mix(.62, .4, Math.min(1.4, u)), .1 - .5 * u], [0, mix(.35, -.1, Math.min(1.4, u)), mix(-8, -2.6, Math.min(1, u)) - .5 * u], 48, { focus: mix(8, 1.9, Math.min(1, u)), blur: .07 }, .04)
    case 'heal': return make([0, .42, -.4 * u], [0, .5, -10], 50, { focus: 5 }, .05)
    case 'gap': return make([.1, .13, .3 - 1.2 * u], [-.05, 1.75, -7], 64, { focus: 4.4, blur: .06, roll: .04 }, .06)
    case 'under': return make([.6 - .4 * u, -2.3, -.6], [.2, 0, -2.9], 66, { focus: 3.6, blur: .05, roll: -.12 + .1 * u }, .1)
    case 'field': return make([-1.5, 12.5, 5 - 2 * u], [0, 0, -7.6 - 1.4 * u], 44, { focus: 16, blur: .05, roll: -.07 }, .08)
    case 'rim': return make([-4.2, .7 + .5 * u, -6.9 + .2 * u], [-2.75, 1.25 + .45 * u, -8.6], 44, { focus: 2.1, blur: .13, roll: .2 }, .06)
    default: return make([0, .35, -.45 * u], [0, .54, -10], 50, {}, .05)
  }
}
/** Degrees of the short side that keep the width of the shot on a narrow stage. */
export const tall = (fov: number, aspect: number) => aspect >= 1.5 ? fov : Math.min(96, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1.5 / Math.max(aspect, .4)) ** .6) * 180 / Math.PI)
