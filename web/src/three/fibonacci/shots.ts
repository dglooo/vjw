// ФИБОНАЧЧИ · the set-ups. The axis of the vortex is z: its throat lies at -2.6, its rim behind the lens. In the flower the same scales grow outwards.
type P3 = readonly [x: number, y: number, z: number]
export type Setup = 'hero' | 'low' | 'near' | 'dive' | 'blade' | 'flower' | 'back' | 'rake'
export interface Shot {
  eye: P3; at: P3; fov: number; roll: number; focus: number; blur: number
  move: P3 // how far the lens goes over the shot
  spin: number // radians it turns about its axis
  flow: number // how fast the scales come, times the flight
  flower: number // 1: the throat is turned inside out
  arm: readonly [angle: number, winding: number, width: number, light: number] // in turns
}
const base = { roll: 0, focus: 1.6, blur: 2, move: [.05, .02, -.1] as const, spin: .05, flow: 1, flower: 0, arm: [.36, .25, .075, 1] as const }
const SHOTS: Record<Setup, Shot> = {
  hero: { ...base, eye: [-.35, .02, .95], at: [-.72, .05, .02], fov: 60 },
  low: { ...base, eye: [.3, -.62, .72], at: [.02, -.3, -.4], fov: 58, roll: -.25 },
  near: { ...base, eye: [-.62, .3, .62], at: [-.4, .12, -.4], fov: 52, roll: .3 },
  dive: { ...base, eye: [0, .02, 1], at: [.06, -.02, -1], fov: 84, spin: .5, move: [0, 0, -.45] },
  blade: { ...base, eye: [-.86, -.1, .62], at: [-1.1, .3, .2], fov: 50, flow: .5, focus: .5, blur: 5 },
  flower: { ...base, eye: [.8, -1.2, 2.7], at: [-.1, .02, .2], fov: 44, flower: 1, focus: 2.6, spin: .1, move: [-.3, .3, -.4] },
  back: { ...base, eye: [.02, 0, -1.1], at: [.2, .12, .4], fov: 74, focus: 1.2, spin: .4, move: [0, 0, .3] },
  rake: { ...base, eye: [.75, .5, .75], at: [-.15, -.35, -.35], fov: 56, roll: .5 },
}
export function shoot(setup: Setup, u = 0, drift = 0): Shot {
  const s = SHOTS[setup], sway = [.035 * Math.sin(drift), .03 * Math.sin(.77 * drift + 1), .02 * Math.sin(.53 * drift)]
  return { ...s, eye: [0, 1, 2].map(i => s.eye[i] + s.move[i] * u + sway[i]) as unknown as P3, roll: s.roll + s.spin * u }
}
