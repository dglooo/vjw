// ПЕПЕЛ · the lens. Every place is planted anew for its picture: the operator walks to another part of the wood.
export type P3 = readonly [number, number, number]
export type Setup = 'rows' | 'macro' | 'crown' | 'skin' | 'above' | 'crowd' | 'drift' | 'burst' | 'whole'

const house = {
  up: 3, // degrees above the mark
  far: 8, fov: 34, mark: 1.7, // m to the mark, m of the mark above the ground
  shift: [0, 0] as readonly [number, number], // the mark in the frame: aside and up, in heights of the picture
  roll: 0, push: .4, sweep: 16, iris: 1,
  focus: 0, // m from the lens, 0: on the mark
  hero: [.34, 24] as readonly [radius: number, height: number] | null, // a tree on the mark
  posts: [] as readonly (readonly [aside: number, depth: number, radius: number, height: number])[], // from the lens
  rows: [10, 72, 3, 3.4] as readonly [from: number, to: number, aside: number, deep: number],
  lane: .3, // what stays open before the mark: m aside for each m of depth
  broken: .25, // how many trees have lost their top
  hit: [-3, 0, 0] as P3, speed: 60, // where the blow lands (aside, up, to the lens) and how fast it runs through the wood
  toss: [.5, .3, .5] as P3, force: 1, // which way it throws
  share: .5, others: .3, // how many trees it takes whole, and what the others feel of it
  key: [8, 5] as readonly [aside: number, up: number], // degrees from the axis of the lens to the light behind the smoke
  beam: 7, haze: .035, clear: 6, mist: .6, sheen: 1, heat: 1,
  bark: .055, thick: .17, // m, the smallest plate, and how far it stands out for its size
  flake: .08, // m, the ash of the trees
  loose: [6, 4, .06, .6] as readonly [ahead: number, half: number, size: number, share: number], // the ash in the air
  smoke: .7, melt: .85, rings: 0,
  alive: .34, // how much of the loose ash still smoulders
  crack: [0, 0, 1.5, 1] as readonly [angle: number, half: number, height: number, long: number],
  expose: 1,
}
export type Shot = typeof house
const make = (more: Partial<Shot>): Shot => ({ ...house, ...more })
export const SHOTS: Record<Setup, Shot> = {
  rows: make({ far: 30, fov: 12, up: 1, mark: 3, hero: null, posts: [[-1.75, 10, .15, 22], [2.35, 14, .2, 24]], rows: [21, 95, 2.2, 3.4], lane: 0, hit: [-8, 0, 0], speed: 55, share: .55, others: .3, force: .6, alive: .5,
    key: [2.6, 1.6], beam: 60, haze: .032, clear: 21, flake: .12, loose: [25, 6, .16, 1], sweep: 4, push: 1.5, iris: 1.9, smoke: .22, melt: .72, heat: 1.3, bark: .09 }),
  macro: make({ far: 1.34, fov: 31, up: -4, mark: 1.55, shift: [.1, 0], hero: [.45, 24], rows: [7, 50, 3, 3.6], hit: [-.2, -1.2, .4], speed: 9, share: 1, others: 1, force: .4, toss: [.2, .3, .9],
    key: [58, 16], beam: 3, haze: .05, clear: 3, bark: .036, thick: .3, flake: .034, loose: [.8, .7, .03, .3], sweep: 20, push: .1, iris: 1.5, crack: [.2, .042, 1.55, .8], heat: 1, sheen: 1.15, smoke: 0, melt: .12, expose: .85 }),
  crown: make({ far: 15, fov: 60, up: -76, mark: 15.5, hero: [.36, 23], rows: [-9, 11, 3.1, 3.2], lane: 0, hit: [0, -15, 0], speed: 34, share: .7, others: .5, toss: [.3, .6, 0],
    key: [4, 66], beam: 3, haze: .03, clear: 11, flake: .2, loose: [9.5, 6, .16, 1], alive: .7, heat: 1.4, sweep: 30, push: .8, iris: .8, broken: .1, bark: .12, expose: .72, roll: 14, shift: [.08, .04] }),
  skin: make({ far: 9, fov: 36, mark: 1.9, posts: [[-.5, 1.02, .24, 22], [1.9, 4.6, .2, 24]], rows: [11, 70, 2.7, 3.2], hit: [-2, 0, 8], speed: 45, share: .7, others: .4, toss: [.9, .2, .5],
    key: [9, 4], beam: 9, haze: .045, clear: 6, flake: .07, loose: [5.5, 3.4, .1, .6], smoke: .32, sweep: 9, push: .5, iris: 1.2 }),
  above: make({ far: 13.5, fov: 46, up: 72, mark: 0, hero: null, rows: [-13, 13, 3.4, 3.4], lane: 0, hit: [0, 0, 0], speed: 26, share: .6, others: .4, toss: [0, .6, 0], key: [78, 14], beam: 3, haze: .03, clear: 9,
    flake: .16, loose: [8, 5, .06, .9], sweep: 30, push: 1, iris: .7, smoke: .4, rings: 1, roll: 10, broken: .5, bark: .12 }),
  crowd: make({ far: 15, fov: 19, up: 0, mark: 1.75, hero: null, rows: [27, 80, 2.8, 3.6], lane: 0, hit: [-5, 1, 0], speed: 30, share: .5, others: .25, key: [2.5, 1.6], beam: 26, haze: .05, clear: 14, flake: .08,
    posts: [[-4.3, 15.4, .15, 2.5], [-3.3, 14.6, .17, 2.1], [-2.35, 15.6, .13, 2.75], [-1.5, 14.8, .18, 2.3], [-.62, 15.9, .14, 1.9], [.2, 14.9, .19, 2.55], [1.12, 15.3, .14, 2.2], [1.9, 14.7, .16, 2.85], [2.9, 15.6, .15, 2.0], [3.75, 14.9, .18, 2.45], [4.8, 15.3, .14, 2.2]],
    loose: [12, 4, .08, .7], sweep: 7, push: 1, iris: 2.2, mist: 1.1, smoke: .38 }),
  drift: make({ far: 9, fov: 34, mark: 1.8, focus: .82, rows: [6, 60, 2.6, 3], hit: [-4, 0, 0], key: [12, 6], beam: 5, haze: .05, clear: 4, loose: [.95, .72, .085, .85], force: .6, flake: .08, sweep: 6, push: .3, iris: 2.4, heat: 1.2 }),
  burst: make({ far: 26, fov: 54, up: 1, mark: 2.4, hero: null, rows: [2.6, 90, 2.5, 2.7], lane: .06, hit: [0, 1, 27], speed: 46, share: 1, others: 1, force: 1.5, toss: [0, .3, 1.6], key: [0, 4], beam: 14, haze: .03, clear: 7, focus: 4.6,
    bark: .17, thick: .12, flake: .2, loose: [3, 2.8, .18, 1], alive: .7, sweep: 8, push: 22, iris: .62, smoke: .28, melt: .78, roll: 9, heat: 1.5, expose: .86 }),
  whole: make({ far: 4.7, fov: 29, up: -2, mark: 1.8, hero: [.36, 24], rows: [6, 46, 1.6, 2.1], lane: .1, broken: 0, key: [11, 3], beam: 14, haze: .06, clear: 4, sweep: 3, push: .7, iris: 1.4, crack: [.1, .04, 1.8, 1.7], heat: 2.3, sheen: .4, loose: [3, 2, .04, .2], share: 0, others: 0 }),
}
