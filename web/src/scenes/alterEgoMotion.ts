import { echoSkinBind } from './echoSkinMotion'
import { firstLightBind, smooth } from './flight'

export const alterEgoBind = { ...echoSkinBind, hats: firstLightBind.spray }

// Drop moves the sculpture. Only the separately gated snare energises the filaments.
export function alterTurn() {
  let last = -Infinity, high = false, age = Infinity, start = 0
  return (time: number, bpm: number, drop: number, rate: number, hold: number, reveal: number) => {
    const dt = time - last
    last = time
    if (dt < 0 || dt > .5) {
      age = Infinity
      high = false
      start = 0
    } else age += dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    const attack = .72 / rate
    const pose = (start + (1 - start) * smooth(age / attack)) * (1 - smooth((age - hold - attack) * rate / 2.5))
    if (drop >= .5 && !high && age >= hold) {
      start = pose
      age = 0
    }
    high = drop >= .5 || (high && drop > .15)
    return Math.max(reveal, pose)
  }
}
