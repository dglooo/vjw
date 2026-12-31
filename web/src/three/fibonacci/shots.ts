// ФИБОНАЧЧИ · the set-ups. The axis of the vortex is z: its throat lies at -2.6, its rim behind the lens. In the flower the same scales grow outwards.
type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'low' | 'near' | 'shards' | 'dive' | 'blade' | 'flower' | 'crown' | 'back' | 'rake'
export interface Shot {
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  move: P3 // how far the lens goes over the shot
  spin: number // radians it turns about its axis
  flow: number // how fast the scales come, times the flight
  flower: number // 1: the throat is turned inside out
  deep: number // how far down the light reaches
  arm: readonly [angle: number, winding: number, width: number, light: number] // in turns
}
const base = { roll: 0, focus: 1.5, blur: .5, move: [.05, .02, -.1] as const, spin: .05, flow: 1, flower: 0, deep: 0, arm: [.52, .25, .062, 2] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [-.26, .02, .95], at: [-.535, .02, -.01], fov: 60 },
  low: { ...base, eye: [-.45, -.35, .8], at: [-.65, 0, -.1], fov: 50, roll: -.3 },
  near: { ...base, eye: [.22, .24, .9], at: [.42, .5, -.05], fov: 58 },
  shards: { ...base, eye: [-.1, .35, .75], at: [-.45, .75, .1], fov: 55, roll: .2, focus: .9 },
  dive: { ...base, eye: [0, .02, 1], at: [.06, -.02, -1], fov: 84, spin: .4, move: [0, 0, -.35] },
  blade: { ...base, eye: [-.6, .1, 1.05], at: [-.95, .25, .3], fov: 44, flow: .4, focus: .7, blur: .8, move: [.04, .06, -.08] },
  flower: { ...base, eye: [.55, -.95, 2.3], at: [.12, .02, .5], fov: 50, flower: 1, focus: 2.6, spin: .1, move: [-.3, .3, -.4] },
  crown: { ...base, eye: [-.35, .3, 2.75], at: [-.1, .05, .5], fov: 54, flower: 1, focus: 2.2, spin: .35, move: [.2, -.1, -.45] },
  back: { ...base, eye: [.05, .03, -.5], at: [.4, .28, .6], fov: 84, focus: .6, spin: .5, deep: .75, move: [0, 0, .15] },
  rake: { ...base, eye: [-.5, -.45, .85], at: [-1, .2, .45], fov: 50, roll: .2, flow: .6, focus: .8 },
}
export function shoot(setup: Setup, u = 0, drift = 0): Shot {
  const s = SHOTS[setup], sway = [.035 * Math.sin(drift), .03 * Math.sin(.77 * drift + 1), .02 * Math.sin(.53 * drift)]
  return { ...s, eye: [0, 1, 2].map(i => s.eye[i] + s.move[i] * u + sway[i]) as unknown as P3, roll: s.roll + s.spin * u }
}
