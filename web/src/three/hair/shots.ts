// ВОЛОСЫ · the lens. In the wood every place is hung anew for its picture; round the head only the lens moves.
export type Setup = 'aisle' | 'macro' | 'skein' | 'well' | 'mirror' | 'glass' | 'slit' | 'hill' | 'crown' | 'nape' | 'eclipse' | 'above' | 'side' | 'double'

const house = {
  head: false,
  up: 0, turn: 0, // degrees above the mark, and round it
  far: 6, fov: 32, mark: 1.5, // m to the mark, m of the mark above the water
  roll: 0, push: .6, haste: .16, sweep: 8, iris: 1, // haste: how fast the push of the hold runs out
  focus: 0, // m from the lens, 0: on the mark
  high: 9, // m, where the wood grows from
  tips: [-2.6, .3] as readonly [number, number], // m above the water, where it ends
  posts: [] as readonly (readonly [aside: number, depth: number, radius: number, tip: number])[], // from the lens
  rows: [5, 44, 2.1, 1.9] as readonly [from: number, to: number, aside: number, deep: number],
  lane: .16, // what stays open before the mark: m aside for each m of depth
  gate: 0, // m aside, open through all rows
  curl: 1.5, // waves in a metre of hair. A strip has about twenty joints for what the lens sees of it
  bunch: 5, spread: .5, lock: [.06, .17] as readonly [number, number], // locks that hang together, their radius m
  hair: .0016, // m, half a hair
  part: 0, // m, how far the locks give way to the lens
  key: [3, 7] as readonly [aside: number, up: number], // degrees from the axis of the lens to the light in the fog
  rim: [48, 9] as readonly [aside: number, up: number], // the same for the light that grazes the hair
  beam: 22, fill: .006, haze: .06, clear: 4, // how narrow the light is, how much of it hangs everywhere, fog per metre, from where on
  light: [1, 1, .5, 1.2] as readonly [red: number, through: number, cold: number, band: number],
  gloss: [.065, .22, .02] as readonly [rough: number, scales: number, fog: number], // fog: what a hair gets from everywhere
  stray: 1, // how far the single hairs stand off
  cold: [-34, -5] as readonly [aside: number, up: number], // degrees behind the lens
  swell: [.05, 1.1] as readonly [slope: number, waves: number],
  wave: [.05, 5, .16] as readonly [height: number, along: number, lean: number],
  whip: .35, // m, how far a kick throws the hair, and how wide the wood sways
  beads: [.006, 0] as readonly [size: number, share: number],
  spray: [.006, 2.6] as readonly [size: number, speed: number], // the drops that a kick throws off: m, m/s
  expose: 1,
}
export type Shot = typeof house
const make = (more: Partial<Shot>): Shot => ({ ...house, ...more })
// The head is a hill: metres become tens of metres.
const hill = (more: Partial<Shot>): Shot => make({
  head: true, far: 92, fov: 38, up: -2, mark: 19, hair: .025, haze: .006, clear: 60, beam: 11, fill: .012, swell: [.035, .09], wave: [.5, 5, .02], whip: 1.6, iris: .5, push: 5, sweep: 5, gloss: [.16, .3, .16], stray: .4, rim: [6, 12], cold: [-40, 50], curl: .11, spray: [.1, 17], light: [.8, 1, 1, 1.2], ...more,
})
export const SHOTS: Record<Setup, Shot> = {
  aisle: make({ far: 5.2, fov: 38, mark: 1.55, posts: [[-.55, 1.1, .1, -1], [.7, 3.9, .16, -1.6], [.98, 4.3, .13, -.6], [1.2, 3.8, .1, .1], [-1.25, 4.7, .17, -1.4], [-1.55, 5.1, .13, -.2], [.25, 5.6, .09, .15]], rows: [6.4, 42, 1.7, 1.9], lane: .08, lock: [.08, .22], part: .3, push: 1.4, iris: .8 }),
  macro: make({ far: 1.15, fov: 30, mark: 1.9, posts: [[-.1, 1.15, .1, -.4], [.2, 1.3, .075, -.4], [-.42, 1.42, .09, -.4], [.52, 1.75, .11, -.4]], rows: [3.4, 30, 1.7, 1.8], high: 3.4, hair: .0009, key: [16, 9], beam: 5, push: .1, sweep: 11, iris: 1.5, whip: .15, wave: [.02, 5, .16], beads: [.0065, 1], expose: .9 }),
  skein: make({ far: 20, fov: 15, mark: 1.7, rows: [14.5, 90, 1.9, 2.6], lane: 0, bunch: 7, spread: .75, lock: [.1, .26], tips: [-2.6, .5], hair: .0022, haze: .03, clear: 19, key: [2.2, 2.4], beam: 90, light: [.7, 1, .4, 1.2], push: 1.5, sweep: 3, iris: 1.4, swell: [.05, .7] }),
  well: make({ far: 13, fov: 62, up: -74, mark: 13.5, high: 34, tips: [-2, .3], rows: [-5.6, 7, 1.7, 1.5], lane: 0, bunch: 6, spread: .6, lock: [.12, .34], hair: .0036, curl: .13, key: [3, 72], beam: 13, haze: .045, clear: 8, push: .5, sweep: 24, iris: .6, roll: 12, rim: [60, 40], light: [1.4, 1, .4, 1.6], gloss: [.1, .22, .05], expose: .9 }),
  mirror: make({ far: 4.4, fov: 30, up: 2.6, mark: .02, posts: [[-.95, 4.1, .2, -2.4], [-.8, 4.3, .16, -1.4], [.02, 4.7, .2, -.5], [.62, 4.2, .15, .004], [.8, 4.35, .19, -2.6], [1.5, 5, .22, -1.8], [-1.9, 5.3, .24, -2.4], [-1.65, 5.2, .16, .02], [-.36, 6.4, .16, .1], [.3, 7.4, .2, .03], [.12, 9, .2, .25], [-.62, 8.2, .24, -1]], rows: [9, 50, 2.1, 2.6], gate: 1.5, bunch: 6, high: 6, tips: [-1, .12], key: [4, 7], beam: 20, haze: .05, swell: [.02, 1.8], push: .4, sweep: 6, iris: 1, whip: .22, beads: [.007, .4], expose: 1.2 }),
  glass: make({ far: 8, fov: 38, mark: 1.6, focus: .8, posts: [[.16, .8, .07, -1.2], [.3, .86, .06, -.8], [-.27, .95, .08, -1.6], [-.42, .9, .06, -1], [-.1, 1.5, .08, -.4], [.62, 1.3, .1, -1.5]], rows: [4, 40, 1.8, 1.9], high: 5, hair: .0006, key: [6, 7], beam: 14, push: .4, sweep: 7, iris: 1.4, whip: .12, wave: [.015, 5, .16], beads: [.0045, 1] }),
  slit: make({ far: 6, fov: 30, mark: 1.9, rows: [0, 0, 1, 1], key: [0, 0], beam: 40, fill: .008, haze: .1, clear: 5.2, high: 7, tips: [-.6, -.2], push: .9, sweep: 1.5, iris: .9, light: [.3, .8, .14, 1.4], wave: [.025, 5, .16], whip: .08 }),
  hill: hill({ far: 50, mark: 26, fov: 42, push: -46, haste: 1 }),
  crown: hill({ far: 58, fov: 52, up: -14, mark: 24, push: 4 }),
  nape: hill({ far: 44, fov: 36, up: -7, mark: 17, turn: 20, push: 4, iris: .9, gloss: [.1, .3, .07] }),
  eclipse: hill({ far: 140, fov: 28, mark: 30, up: 0, beam: 40, push: 10, haze: .003, clear: 150, key: [5, 1], light: [.35, 1, .5, 1.2], gloss: [.13, .3, .05], expose: 1.12 }),
  above: hill({ far: 74, fov: 40, up: 30, mark: 28, push: 4, turn: -14 }),
  side: hill({ far: 82, fov: 36, up: -2, mark: 25, turn: 48, push: 4 }),
  double: hill({ far: 96, fov: 44, mark: 4, up: 1, push: 6 }),
}
