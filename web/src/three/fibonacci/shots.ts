// ФИБОНАЧЧИ · the set-ups. The axis of the vortex is z: its throat lies at -2.6, its rim behind the lens. In the flower the same scales grow outwards.
type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'low' | 'near' | 'dive' | 'blade' | 'flower' | 'back' | 'rake'
export interface Shot {
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  move: P3 // how far the lens goes over the shot
  spin: number // radians it turns about its axis
  flow: number // how fast the scales come, times the flight
  flower: number // 1: the throat is turned inside out
  deep: number // how far down the light reaches
  arm: readonly [angle: number, winding: number, width: number, light: number] // in turns
}
const base = { roll: 0, focus: 1.5, blur: .5, move: [.05, .02, -.1] as const, spin: .05, flow: 1, flower: 0, deep: 0, arm: [.52, .25, .055, 1.4] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [-.26, .02, .95], at: [-.535, .02, -.01], fov: 60 },
  low: { ...base, eye: [.3, -.62, .72], at: [.02, -.3, -.4], fov: 58, roll: -.25 },
  near: { ...base, eye: [-.62, .3, .62], at: [-.4, .12, -.4], fov: 52, roll: .3 },
  dive: { ...base, eye: [0, .02, 1], at: [.06, -.02, -1], fov: 84, spin: .4, move: [0, 0, -.35] },
  blade: { ...base, eye: [-.2, -.95, 1.05], at: [-.75, -.35, .35], fov: 46, flow: .4, focus: .9, blur: 1.2 },
  flower: { ...base, eye: [.55, -.95, 2.3], at: [.12, .02, .5], fov: 50, flower: 1, focus: 2.6, spin: .1, move: [-.3, .3, -.4] },
  back: { ...base, eye: [.05, .03, -.5], at: [.4, .28, .6], fov: 84, focus: .6, spin: .5, deep: .75, move: [0, 0, .15] },
  rake: { ...base, eye: [-.55, -.5, .75], at: [-1, .3, .35], fov: 50, roll: .2, flow: .6, focus: .8 },
}
export function shoot(setup: Setup, u = 0, drift = 0): Shot {
  const s = SHOTS[setup], sway = [.035 * Math.sin(drift), .03 * Math.sin(.77 * drift + 1), .02 * Math.sin(.53 * drift)]
  return { ...s, eye: [0, 1, 2].map(i => s.eye[i] + s.move[i] * u + sway[i]) as unknown as P3, roll: s.roll + s.spin * u }
}
