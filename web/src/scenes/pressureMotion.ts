import { alterTurn } from './alterEgoMotion'
import { firstLightBind } from './flight'

const { buoyancy, flutter, spray, soar } = firstLightBind
export const pressureBind = { bass: buoyancy, snare: flutter, hats: spray, drop: soar }

export function pressureMotion() {
  const tear = alterTurn()
  let time = 0, phase = 0, manual = 0
  return (dt: number, motionDt: number, bpm: number, drop: number, hold: number,
    rate: number, reveal: number, hats: number) => {
    phase += motionDt * rate * (1.3 + 2.4 * hats)
    manual += Math.min(2.5 * dt, Math.max(-2.5 * dt, reveal - manual))
    time += dt
    // The detector often peaks near .6. Scale the shared .5 edge to .4.
    return { phase, open: tear(time, bpm || 174, 1.25 * drop, rate, hold, manual) }
  }
}
