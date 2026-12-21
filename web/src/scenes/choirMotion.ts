import { firstLightBind, smooth } from './flight'

const { buoyancy, spray, soar } = firstLightBind
export const choirBind = { bass: buoyancy, hats: spray, drop: soar }

export function choirMotion() {
  let phase = 0, high = false, remaining = 0, open = 0
  return (dt: number, motionDt: number, bpm: number, drop: number, hold: number,
    reveal: number, rate: number, hats: number, bass: number) => {
    const hz = Math.max(60, Math.min(240, bpm || 174)) / 60
    phase += motionDt * hz * rate * (.29 + .42 * hats + .15 * bass)
    remaining -= dt * hz
    if (drop >= .5 && !high) remaining = hold
    high = drop >= .5
    // The shared gate admits the drop. Manual exposure and release always slew slowly.
    const goal = remaining > 0 ? 1 : reveal
    open += Math.max(-dt * 1.55, Math.min(goal - open, dt * (remaining > 0 ? 6.5 : 1.75)))
    return { phase, turn: smooth(open * 1.45), eyes: smooth((open - .44) / .56) }
  }
}
