// СТЕКЛО · places: which bodies stand there, how the light falls, where the lens is. Pure logic, no GL.
import { block, caps, hash, pyramid, type Body, type P3 } from './bodies'
export { tall } from '../strain/shots'
export type Setup = 'burst' | 'hero' | 'inside' | 'window' | 'giant' | 'floor' | 'wait' | 'rings' | 'deep' | 'press'
type Four = readonly [number, number, number, number]
export interface Place {
  bodies: readonly Body[]
  wall: readonly [pair: number, z: number, high: number]
  sun: P3
  pull: readonly number[] // whose turn it is, blow after blow
  bubbles?: readonly Four[]
  through?: boolean // one body is seen through another
  gobo?: Four // stripes in the light on the floor: how strong, width of a pair, what a shadow leaves of it
  field?: Four // the part of the floor in the light map
  tubes?: number // the amber lamps, 1 if not given
  late?: number // so many blows go by before anything cracks
  run?: number // how much further the cracks run with every blow; all the way at once if not given
  bare?: number // how bright the wall is without glass
}

/** Seeds on rings around a line through the body along z. */
const star = (x: number, y: number, ...rings: readonly (readonly [n: number, r: number, turn: number])[]): P3[] =>
  rings.flatMap(([n, r, turn], k) => Array.from({ length: n }, (_, i): P3 => { const a = turn + (i + .5 * hash(i * 3.1 + k * 7.7 + n)) * 2 * Math.PI / n; return [x + r * Math.cos(a), y + r * Math.sin(a), .1 * r * Math.sin(5 * a)] }))
const splinter = (at: P3, size: number, turn: P3, long = 1.7): Body => ({ form: [0, 0, 0, 0], at, turn, loose: [.5, 2.1, .2], own: [[.94, .34, 0, size * .5], [-.94, .34, 0, size * .55], [.8, -.6, 0, size * long * .5], [-.86, -.5, 0, size * long * .52], [.1, .1, .99, size * .16], [-.12, .08, -.99, size * .15]] })

/** The picture. */
const great: readonly Body[] = [
  { form: [1, 1.7, 0, 0], at: [-2.53, 4.09, -.8], turn: [.2, .1, .5], mark: [.35, -.75, 1.45, 1.9], work: [.3, .12, .3], swing: [.8, .3, .9] },
  { form: [0, 0, 0, 0], own: pyramid(1.45, .75, 3.4, -1.05), at: [.13, 1.85, -.3], turn: [.5, 0, 0], mark: [.45, .3, .42, 1.9], work: [.42, 0, .05], size: [1.45, 2.4, .75], swing: [1, 0, 0], hair: true, cracks: star(.45, .3, [5, .5, .35]) },
  { form: [3, 1.3, 7, .36], at: [-2.04, .98, 1.8], turn: [-.64, .42, 0], mark: [.3, -.3, .36, 1.25], work: [0, .16, .02], swing: [.8, .15, .5], cracks: star(.3, -.3, [5, .5, .8]) },
  { form: [2, 1.23, 0, 0], own: caps(1), at: [3.36, 3.19, -.6], turn: [0, .05, -.05], mark: [-.2, -.3, 1.2, 1.3], work: [.5, 0, .1], swing: [1.2, 0, .1] },
  { form: [1, .91, 0, 0], at: [.92, .43, 3.55], mark: [.22, .02, .87, 1.5], work: [0, 0, .2], swirl: [1.7, 2.6, -.5], swing: [.7, .35, .5] },
  { form: [0, 0, 0, 0], own: block(.42, 1.17, .42), at: [-2.53, 1.18, -.8], turn: [.2, 0, 0], still: true },
  { form: [0, 0, 0, 0], own: block(1.05, .38, .7), at: [.13, .39, -.3], turn: [.5, 0, 0], still: true },
  { form: [0, 0, 0, 0], own: block(.85, 1.07, .85), at: [3.5, 1.08, -.6], turn: [.35, 0, 0], still: true },
  splinter([1.5, 3.33, -.2], .26, [.5, .2, .4]), splinter([1.75, 2.88, .1], .2, [.2, .7, .9]), splinter([1.15, 2.63, .2], .16, [.9, .3, .6]), splinter([1.35, 2.38, 0], .18, [.3, .5, -.9]), splinter([1.85, 3.63, -.1], .13, [.8, .1, .2]), splinter([.95, 3.18, 0], .12, [.1, .4, .2]),
  // Two rough panes above the picture: only their light is there, crawling over the floor.
  { form: [0, 0, 0, 0], own: block(1.7, 1.3, .09), at: [-.75, 5.9, -.9], turn: [.2, 1.15, 0], work: [0, 0, .06], still: true, unseen: true, crawl: .035 },
  { form: [0, 0, 0, 0], own: block(1.5, 1.1, .09), at: [-2.6, 6, -2.1], turn: [-.2, 1.1, .4], work: [0, 0, .06], still: true, unseen: true, crawl: -.03 },
]
const room = { wall: [1.85, -12, 18], sun: [.16, -.8, .5], bubbles: [[.5, .43, 4.1, .035], [.42, .6, 4, .02], [.6, .33, 4.2, .02], [1.3, .33, 4.1, .012], [1.2, .55, 4.2, .014], [.75, .9, 3.9, .012], [-2.4, 3.8, .3, .04], [-2.9, 4.3, 0, .03]] } as const
/** Four bodies of one size roll into one line: that is the eye. */
const line = {
  bodies: [
    { form: [3, 1.35, 4.6, .42], at: [0, 1.35, 3], from: [-2.5, 1.35, 2.7], mark: [0, 0, .42, 1.3], work: [0, 0, .008], lunge: 6.5, swing: [.5, .1, .3], cracks: star(0, 0, [4, .36, .3], [7, 1, .1]) },
    { form: [1, 1.35, 0, 0], at: [0, 1.35, 0], from: [2.6, 1.35, .3], work: [0, 0, .012], lunge: 8, swing: [.5, .3, .3], cracks: star(0, 0, [3, .5, .9], [5, 1, .2]) },
    { form: [3, 1.35, 40, .3], at: [0, 1.35, -2.7], from: [-3.6, 1.35, -2.9], mark: [0, 0, .3, 1.35], work: [0, 0, .008], lunge: 9, swing: [.5, .1, .3], cracks: star(0, 0, [6, .7, .5]) },
    { form: [3, 1.35, 30, .4], at: [0, 1.35, -5.2], from: [4.4, 1.35, -5], work: [0, 0, .01], lunge: 10, swing: [.5, .1, .3], cracks: star(0, 0, [6, .7, .1]) },
  ],
  wall: [1.85, -12, 18], sun: [.1, -.86, .5], pull: [0, 1, 2, 3], through: true, bare: .5,
} as const satisfies Place
const PLACES: Record<Setup, Place> = {
  press: line,
  // Eyes one behind the other, each as wide as the frame. The first is the one that the build leaves; the next comes to its place when it has burst.
  burst: {
    bodies: ([[1.35, [2.42, 2.05, 0, 0], [3, .42, .4], [7, 1.02, .1]], [2.6, [0, 0, 7, 1], [4, .55, .9], [7, 1.55, .3]], [2.6, [0, 0, -5, 1.4], [3, .5, 1.4], [8, 1.55, 0]], [2.7, [0, 0, 9, -.9], [4, .6, .2], [7, 1.6, .2]], [2.7, [1.5, .012, 0, 0], [3, .5, .6], [8, 1.5, .1]]] as const)
      .map(([r, print, near, far]): Body => ({ form: [3, r, 9, .3], at: [0, 1.35, 3], print, work: [0, 0, .02], cracks: star(0, 0, near, far) })),
    wall: [1.85, -12, 18], sun: [.1, -.86, .5], pull: [0, 1, 2, 3], through: true, bare: .6,
  },
  hero: { ...room, bodies: great, pull: [1, 2, 1, 2] },
  wait: { ...room, bodies: great, pull: [2, 4, 0, 3, 1] },
  rings: { ...room, bodies: great, pull: [2] },
  deep: { ...room, bodies: great, pull: [4] },
  inside: {
    bodies: [{ form: [1, 2.4, 0, 0], at: [0, 2.4, 0], mark: [.3, .1, -2.37, 2.6], work: [1.3, 0, .04], swing: [.35, .1, .3], cracks: star(.5, .3, [6, .9, .2]) }],
    wall: [1.85, -12, 18], sun: [.1, -.86, .5], pull: [0], late: 1, run: 1.05, bubbles: [[-.62, 2.05, .35, .17], [-.32, 2.62, -.1, .09], [.78, 1.72, .1, .12], [.42, 2.9, -.5, .07], [-.95, 2.95, -.6, .1], [.12, 1.75, .75, .045], [1.05, 2.5, -.4, .05], [-.2, 1.5, -.3, .06], [.3, 2.2, .7, .02], [-.45, 2.4, .8, .016]],
  },
  window: {
    bodies: [
      { form: [0, 0, 0, 0], own: block(3.7, 2.3, .13), at: [0, 2.1, 1.6], turn: [.06, 0, 0], mark: [.55, .15, .13, 2.6], work: [.24, 0, .06], size: [3.7, 2.3, .13], lunge: .7, swing: [.12, .06, 0], cracks: star(.55, .15, [6, .5, .2], [8, 1.35, .5], [9, 2.75, 0]) },
      { form: [1, 1.1, 0, 0], at: [-1.7, 1.1, -3.4], mark: [0, 0, 1.1, 1.2], work: [.5, 0, .1], swing: [.7, .3, .3] },
    ],
    wall: [1.85, -12, 18], sun: [.1, -.8, .6], pull: [0], through: true, bare: .6,
  },
  giant: {
    bodies: [
      { form: [3, 2.2, 2.42, 1.52], at: [.15, 2.25, 2.6], turn: [-.12, 0, 0], mark: [.6, .3, 1.5, 1.8], work: [0, 0, .012], lunge: .8, swing: [.4, .1, .25], cracks: star(.7, .4, [6, .8, .4]) },
      { form: [0, 0, 0, 0], own: pyramid(1.1, .8, 3.2, 0), at: [-1.15, .02, -8.4], turn: [.5, 0, 0], mark: [0, .9, .5, 1.6], work: [.42, 0, .05], swing: [1, 0, 0] },
      { form: [1, 1.05, 0, 0], at: [1.35, 1.05, -8], mark: [0, .1, 1.05, 1], work: [.7, 0, .1], swing: [.7, .35, .5] },
      { form: [2, .7, 0, 0], own: caps(1.3), at: [1.2, 3.4, -9.4], turn: [0, 0, .5], mark: [0, .1, .7, 1], work: [.5, 0, .1], swing: [1, 0, 0] },
    ],
    wall: [1.85, -12, 18], sun: [.12, -.8, .6], pull: [2, 0, 0, 0], through: true, bare: .6, late: 1,
  },
  // The bodies hang between the lamp and the floor, out of the picture: only what they draw is seen.
  floor: {
    bodies: [
      { form: [3, 1.9, 40, .3], at: [-7, 6.8, -1.5], turn: [1.32, .864, 0], mark: [.2, .1, .3, 1.8], work: [0, .045, .035], lunge: .3, swing: [.5, .3, .6], cracks: star(.2, .1, [6, .8, .2]) },
      { form: [3, 1.25, 26, .25], at: [-2.3, 5.8, -2.1], turn: [1.32, .864, 0], mark: [0, 0, .25, 1.2], work: [.16, 0, .05], swing: [.5, .3, .8] },
      { form: [0, 0, 0, 0], own: block(1.9, 1.3, .12), at: [-4.4, 6.9, 1.4], turn: [1.25, .8, .3], mark: [0, 0, .12, 1.8], work: [.1, 0, .05], size: [1.9, 1.3, .12], lunge: .3, swing: [.4, .3, .5], cracks: star(.1, .1, [6, .7, .2]) },
      { form: [1, .62, 0, 0], at: [2.7, .62, 1.3], mark: [0, .6, 0, .6], work: [.4, 0, .1], swing: [.8, .5, .8] },
    ],
    wall: [1.85, -12, 18], sun: [.62, -.75, .16], pull: [0, 1, 2, 1], gobo: [.8, .62, .06, 0], field: [.6, .2, 5.6, 3.8], tubes: 0,
  },
}
export const place = (setup: Setup) => PLACES[setup]
export interface Shot { eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number }
export function shoot(setup: Setup, u: number, orbit: number, limit = 1): Shot {
  const make = (eye: P3, at: P3, fov: number, more: Partial<Shot> = {}, swing = .08): Shot => {
    const a = swing * orbit, c = Math.cos(a), k = Math.sin(a), x = eye[0] - at[0], z = eye[2] - at[2]
    return { roll: 0, focus: 5, blur: 0, ...more, eye: [at[0] + c * x + k * z, eye[1], at[2] + c * z - k * x], at, fov }
  }
  switch (setup) {
    case 'hero': return make([.1 * u, .65, 7 - .35 * u], [.05 * u, 1.63, 0], 36, { focus: 6, blur: 3 }, .02)
    case 'wait': return make([-.25 + .3 * u, .7, 7.5 - .7 * u], [-.05, 1.63, 0], 36, { focus: 6, blur: 3, roll: -.015 }, .03)
    case 'rings': return make([-1.05 - .3 * u, .8 + .1 * u, 4.9 - .4 * u], [-1.95, .98, 1.8], 38, { focus: 2.9, blur: 9, roll: .05 }, .08)
    case 'deep': return make([.35 + .3 * u, .55, 6.2 - .25 * u], [.86, .72, 3.55], 44, { focus: 1.9, blur: 8, roll: -.05 }, .08)
    case 'press': return make([.5 * (1 - limit), 1.35, 7.6 - .9 * Math.min(1.2, u)], [0, 1.35, 0], 38, { focus: 4.4, blur: 5, roll: .04 * (1 - limit) }, .05 * (1 - limit))
    case 'burst': return make([0, 1.35, 6.5 - .3 * u], [0, 1.35, 0], 38, { focus: 3.2, blur: 3, roll: -.06 * u }, .02)
    case 'inside': return make([-.3 + .5 * u, 2.3 - .1 * u, 1.75 - .3 * u], [.2, 2.35, -2.4], 62, { focus: 1.6, blur: 7, roll: .08 - .08 * u }, .06)
    case 'window': return make([.5 - .7 * u, 1.5, 6 - .5 * u], [.2, 2.05, 1.6], 46, { focus: 4.3, blur: 6, roll: -.03 }, .08)
    case 'giant': return make([-.1 + .5 * u, 2.2, 7.7 - .5 * u], [.15, 2.2, 2.6], 46, { focus: 4.4, blur: 4, roll: .02 }, .05)
    case 'floor': return make([.3 - .3 * u, 7.6 - .7 * u, 1.1], [.2, 0, .1], 42, { focus: 8, blur: 3, roll: .12 + .1 * u }, .05)
  }
}
