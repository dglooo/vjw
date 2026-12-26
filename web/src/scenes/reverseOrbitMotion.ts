import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function reverseOrbitMotion() {
  const dive = alterTurn()
  let armed = false, clock = 0, travel = 0, flow = 0, roll = 0
  return (music: MusicFrame, time: number, dt: number, bpm: number, rate: number, hold: number,
    reveal: number, drop: number, bass: number, kick: number, hats: number) => {
    // A drop already in progress at scene selection belongs to the previous shot.
    if (drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const open = dive(time, bpm, armed ? drop : 0, rate, hold, reveal, music, 2.18)
    const seconds = Math.min(.1, Math.max(0, dt)) * rate
    const speed = .33 + .17 * bass + .25 * kick
    travel += seconds * (.024 + .015 * bass + .023 * kick + open * speed)
    flow += seconds * (.59 + .61 * hats + .57 * bass + .66 * kick)
    clock += seconds
    // Wait until we clear the roofs to roll. On the ascent take the shorter
    // way back to the horizon, even after many complete revolutions.
    if (!open) roll = 0
    if (open === 1) {
      roll += seconds * (1.45 * speed + .13)
      if (roll > Math.PI) roll -= 2 * Math.PI
    }
    const anchor = .82 + .042 * Math.sin(clock * .39)
    return {
      uOpen: open, uTravel: travel, uFlow: flow, uClock: clock, uBend: bass,
      uBank: anchor + open * (.19 + roll - anchor) + .048 * Math.sin(flow * .76),
    }
  }
}
