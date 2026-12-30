// ДВА ВРЕМЕНИ · the lens. Every set-up looks at a part of the body, never at the whole of it for long.
import { ARM, CHEST, HEAD, LEFT, LEG, NECK, type P3 } from './skeleton'

export type Setup = 'flood' | 'hand' | 'birches' | 'above' | 'behind' | 'throat' | 'boot' | 'arch' | 'line' | 'swap'
/** A point of the skin the operator follows: rest position and bone. */
const HAND = [[-.81, 1.42, -.01], ARM + 2], OTHER = [[.81, 1.42, -.01], ARM + 2 + LEFT], BREAST = [[0, 1.26, .02], CHEST], THROAT = [[0, 1.53, .03], NECK], FACE = [[0, 1.66, .06], HEAD], BOOT = [[-.1, .1, .06], LEG + 2] as const
type Mark = readonly [P3, number]
export const MARKS = { HAND, OTHER, BREAST, THROAT, FACE, BOOT } as unknown as Record<string, Mark>

const house = {
  mark: BREAST as unknown as Mark,
  az: -90, // degrees around the body: 0 looks into its face, −90 has it face to the right
  up: 0, // elevation
  far: 5, // m
  fov: 34,
  shift: [0, 0] as readonly [number, number], // the mark in the frame: aside and up, in heights of the picture
  pull: 0, // focus this far in front of the mark, m
  iris: 1,
  roll: 0,
  low: .16, // the lens never goes under this
  push: 0, // m of dolly over the shot
  sweep: 24, // degrees of the snare move
  past: 1, future: .8, // how much of each time the lens sees
  pastBelow: 1, futureBelow: .8, // and how much the water shows
  posts: [] as readonly (readonly [aside: number, depth: number, radius: number])[], // black trunks in front, in m from the axis of the lens
  thread: .0011, // m
  haze: 1,
  back: .7, // m from the body to the glow behind it
  core: .6, // how large its heart is, m²
  expose: 1, // a flat picture meters too bright
  rags: 1, // how many of the black rags the body wears
  cloth: true, // sheets, or threads alone
  wrap: .1, // the share of the cloth that passes between the body and the lens
}
export type Shot = typeof house
const make = (more: Partial<Shot>): Shot => ({ ...house, ...more })
export const SHOTS: Record<Setup, Shot> = {
  // The water tells the other time.
  flood: make({ iris: 1.1, rags: .6, az: -84, up: -9, far: 3.5, fov: 37, shift: [.06, .33], low: .4, wrap: .16, back: 1.1, push: .4, posts: [[-1.05, 1.7, .1], [1.25, 2.3, .08]], future: .25, pastBelow: .35, futureBelow: 1.5 }),
  hand: make({ wrap: .035, rags: .4, mark: MARKS.HAND, az: -100, up: -4, far: .8, fov: 16, shift: [.03, -.3], cloth: false, iris: 2.6, back: 2.4, core: .035, expose: 1.35, push: .1, sweep: 34, thread: .0005, posts: [] }),
  birches: make({ wrap: .14, az: -76, up: 0, far: 12.5, fov: 7.4, shift: [.02, .0], low: 1, push: .6, sweep: 8, iris: 4, posts: [[-.55, 5, .07], [.4, 4, .05], [.8, 6.2, .09]], thread: .0016 }),
  above: make({ az: -60, up: 58, far: 4.2, fov: 22, shift: [.05, 0], roll: 16, iris: .8, sweep: 40, posts: [[1.0, 1.5, .09]] }),
  behind: make({ wrap: 0, mark: MARKS.THROAT, az: 158, up: 6, far: 1.35, fov: 40, shift: [-.3, .0], push: .1, sweep: 26, past: .3, future: 1.05, back: 1.6, iris: 2.2}),
  throat: make({ wrap: .03, rags: .3, mark: MARKS.THROAT, az: -96, up: -7, far: 1.25, fov: 30, shift: [.06, -.02], push: .12, back: 2.2, core: .2, sweep: 30, thread: .0007, iris: 1.9}),
  boot: make({ wrap: 0, rags: .6, mark: MARKS.BOOT, az: -62, up: 5, far: 1.25, fov: 34, shift: [.05, -.12], back: 1.8, core: .3, low: .1, sweep: 30, iris: 1.6, thread: .0008 }),
  arch: make({ iris: 1.2, wrap: .04, back: 1.5, core: .4, az: -112, up: -12, far: 2.5, fov: 38, shift: [.04, .02], low: .25, push: .25, sweep: 34, roll: -5 }),
  // Both times go through the whole wood, past the glass and back.
  swap: make({ iris: .9, wrap: .03, back: 1.6, az: -90, up: -6, far: 2.75, fov: 46, shift: [0, .02], low: .5, push: -.6, sweep: 30, rags: .7, future: 1.1, posts: [[-1.25, 1.7, .1], [1.5, 2.2, .1]] }),
  line: make({ wrap: .4, az: -90, up: 0, far: 6.2, fov: 22, shift: [0, .08], low: .42, push: 1.1, sweep: 5, iris: .7, posts: [[-1.5, 2.6, .12], [1.42, 2.9, .1]] }),
}
