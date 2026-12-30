// ЧЕЛОВЕК ИЗ ПЕПЛА · the lens. The person stands at x = 0, z = 0; every picture plants its own wood behind them.
export type Setup = 'hero' | 'touch' | 'giant' | 'far' | 'wake' | 'burst' | 'last'

const house = {
  from: 0, up: 0, // degrees round the person, from in front, towards the side that holds; degrees above the mark
  size: 1, // how large the body is
  far: 1.95, fov: 28, mark: [.06, .12] as readonly [aside: number, height: number], // m from the middle of the body, before it is made larger; aside: towards the arm
  shift: [0, 0] as readonly [number, number], // the mark in the frame, in heights of the picture
  roll: 0, push: .1, sweep: 12, iris: .7, focus: 0, // m from the lens, 0: on the person
  // The wood: see ash/grove. Its distances are from the lens.
  hero: null as readonly [number, number] | null, posts: [] as readonly (readonly [aside: number, depth: number, radius: number, height: number])[],
  slim: .8, rows: [6.5, 40, 3.1, 3.4] as readonly [number, number, number, number], lane: .05, broken: .12,
  key: [-26, 12] as readonly [aside: number, up: number], bank: .5, haze: .06, clear: 7, low: .5, wall: 1, coals: 1, heat: 1,
  lamp: [.55, .66, .5] as readonly [aside: number, up: number, front: number], // where the light on the ash comes from, towards the arm
  tear: 1, over: 0, wind: [1.9, .12, .25] as readonly [number, number, number], gust: .8, // the storm, m/s
  flake: .98, smoke: .16, cave: .8, deep: 1, pale: 1,
  loose: [1.5, 1.2, .035, .3] as readonly [ahead: number, half: number, size: number, share: number],
  expose: 1,
}
export type Shot = typeof house
const make = (more: Partial<Shot>): Shot => ({ ...house, ...more })
export const SHOTS: Record<Setup, Shot> = {
  hero: make({}),
  touch: make({ far: .95, fov: 34, mark: [.2, .2], from: 24, up: 4, iris: 1.6, push: .08, sweep: 18 }),
  giant: make({ far: 1.45, fov: 47, mark: [0, .14], from: -8, up: -10, shift: [.3, .02], lamp: [.5, .55, .75], rows: [8.8, 40, 3.1, 3.4], iris: .9, sweep: 9, key: [-8, 6], wind: [2.6, .2, .5] }),
  far: make({ far: 3.7, fov: 20, flake: .9, mark: [-.12, .1], up: 2, low: 1.2, iris: 1.1, haze: .07, clear: 5, posts: [[-.95, 3.1, .14, 24], [.95, 4.1, .1, 24]], sweep: 6, wall: .7, key: [-10, 9], bank: .8 }),
  wake: make({ far: 1.95, fov: 38, flake: .85, mark: [.08, .16], from: -14, up: -13, roll: 5, key: [2, 26], bank: 1.1, iris: .8, wall: .35, sweep: 9, smoke: .06, lamp: [-.5, .8, -.2], wind: [2.2, .5, 1.2], pale: 3, gust: 1.1 }),
  // The drop: the approved picture, larger and in the full storm.
  burst: make({ far: 1.5, fov: 38, size: 1.1, flake: 1.15, mark: [-.02, .1], rows: [8.8, 40, 3.1, 3.4], up: -7, gust: 1.6, wind: [2.6, .2, .4], sweep: 10, iris: .8, key: [-5, 10], bank: .8, lamp: [.5, .5, .8], smoke: .6, loose: [1.2, 1, .05, .25], push: .2 }),
  last: make({ far: 2.1, fov: 27, mark: [0, .14], tear: 0, sweep: 5, push: .35 }),
}
