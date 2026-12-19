import { firstLightBind, smooth } from './flight'

const { swell, flutter, spray, buoyancy, soar } = firstLightBind
export const acidWeaveBind = {
  drop: { ...soar, amount: 2 }, kick: { ...swell, attack: 0 },
  snare: { ...flutter, attack: 0 }, bass: { ...buoyancy, source: 'subBody' }, hats: spray,
}

export function acidWeaveMotion() {
  let beat = 0, age = 20, high = false, travel = 0, spin = 0, gear = 0, step = 0
  let kickOn = false, snareOn = false
  return (dt: number, bpm: number, drop: number, kick: number, snare: number, bass: number, hats: number) => {
    dt = Math.min(.08, Math.max(0, dt))
    const delta = dt * Math.min(200, Math.max(100, bpm || 158)) / 60
    beat = (beat + delta) % 20
    age += delta
    if (drop >= .5 && !high) age = 0
    high = drop >= .5
    const open = 1 - smooth((age - 14) / 2)
    // The drums only turn the weave. Save the shared flash budget for the drop.
    if (kick >= .5 && !kickOn) step += .86
    if (snare >= .5 && !snareOn) step -= .61
    kickOn = kick >= .5
    snareOn = snare >= .5
    gear += (step - gear) * (1 - Math.exp(-18 * dt))
    travel += dt * (.38 + .91 * bass + .23 * open)
    spin += dt * (.36 + 2.6 * hats)
    const contour = smooth((beat - 3) / 1.25) * smooth((6 - beat) / 1.25) * (1 - open)
    const wall = Math.max(open, smooth((beat - 9) / 2) * smooth((17 - beat) / 2))
    return { open, contour, wall, travel, spin, gear }
  }
}
