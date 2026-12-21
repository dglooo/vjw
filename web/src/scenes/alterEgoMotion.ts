import { echoSkinBind } from './echoSkinMotion'
import { firstLightBind, smooth } from './flight'

export const alterEgoBind = { ...echoSkinBind, hats: firstLightBind.spray }

// Echo Skin keeps jaw, chin, mouth and lid channels between orientation and position.
// Send only yaw, pitch and translation to the two rigid portraits.
export function alterHeadPoses(live: number[], echo: number[]) {
  return [live[0], live[1], live[6], live[7], echo[0], echo[1], echo[6], echo[7]]
}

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
