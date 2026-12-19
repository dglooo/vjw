import { smooth } from './flight'

export function vectorRushMotion() {
  let beat = 0, age = 16, high = false, travel = 0, gust = 0, spray = 0
  return (dt: number, bpm: number, drop: number, kick: number, snare: number, bass: number, hats: number, speed: number) => {
    dt = Math.min(.08, Math.max(0, dt))
    const delta = dt * Math.min(200, Math.max(100, bpm || 170)) / 60
    beat = (beat + delta) % 16
    age += delta
    if (drop >= .5 && !high) age = beat = 0
    high = drop >= .5
    const rush = 1 - smooth((age - 14) / 2)
    const rest = smooth((beat - 5) / 2) * smooth((10 - beat) / 1.5) * (1 - rush)
    const pink = smooth(beat - 1) * smooth(5.5 - beat) + smooth(beat - 10) * smooth(15 - beat)
    const burst = 1 - smooth(beat - 4) + smooth(beat - 8) * smooth(12 - beat)
    // Only the gated drop adds light. Drums move the streams along or across the fan.
    travel += dt * speed * (.43 + .88 * rush + .85 * bass + 2.25 * kick) * (1 - .66 * rest)
    gust += dt * (.24 + 3.6 * snare)
    spray += dt * (.62 + 5.3 * hats)
    return { rush, rest, pink: pink + (burst - pink) * rush, travel, gust, spray }
  }
}
