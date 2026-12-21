import { alterTurn } from './alterEgoMotion'
import { firstLightBind } from './flight'
import type { MusicFrame } from './musicTail'

const { buoyancy, flutter, spray, soar, swell } = firstLightBind
export const pressureBind = {
  bass: { ...buoyancy, attack: .035, release: .15 },
  snare: flutter, hats: spray, drop: soar, kick: { ...swell, attack: 0, release: .055 },
}

export function pressureMotion() {
  const tear = alterTurn()
  let time = 0, phase = 0, manual = 0
  let open = 0, previousKick = 0, travel = 1, impact = 0
  return (music: MusicFrame, motionDt: number, bpm: number, drop: number, hold: number,
    rate: number, reveal: number, hats: number, kick: number) => {
    const { dt } = music
    phase += motionDt * rate * (1.3 + 2.4 * hats)
    manual += Math.min(2.5 * dt, Math.max(-2.5 * dt, reveal - manual))
    time += dt
    // The detector often peaks near .6. Scale the shared .5 edge to .4.
    const next = tear(time, bpm || 174, 1.25 * drop, rate, hold, manual, music)
    // A tear launches its own wave. Later drum attacks can re-excite the
    // wires without opening a closed mask.
    const burst = open < .48 && next >= .48
    if (burst || (next > 0 && kick - previousKick > .12)) {
      impact = burst ? 1 : kick
      travel = 0
    } else {
      travel = Math.min(1, travel + Math.max(0, motionDt) / .36)
      if (travel === 1) impact = 0
    }
    previousKick = kick
    open = next
    return { phase, open, travel, impact }
  }
}
