import type { Density } from './density'

export function counterflowMotion() {
  let up = 0, down = 0, out = 0, kick = 0
  const shots = new Float32Array(8 * 4)
  const next = [0, 0], peak = [0, 0]
  return (v: Density, dt: number, rate: number, intensity: number) => {
    if (v.reset) {
      up = down = out = kick = 0
      shots.fill(0)
      next.fill(0)
      peak.fill(0)
    }
    const t = Math.min(.1, dt) * rate
    const drive = (x: number) => Math.min(1, x * intensity)
    const sub = drive(v.sub), mid = drive(v.mid), reese = drive(v.reese)
    const hit = drive(v.kick)
    kick += (hit - kick) * (1 - Math.exp(-t * (hit > kick ? 36 : 9)))
    const plane = -.14 + .112 * (sub - mid) + .155 * kick
    const pressure = .16 * Math.max(sub, mid) + .84 * Math.min(1, (1.42 * drive(v.density)) ** 2)
    // The shader uses speeds in 128ths, so recycling these clocks never jumps a grain.
    up = (up + t * (.12 + .71 * sub + .23 * kick)) % 128
    down = (down + t * (.135 + .82 * mid)) % 128
    out = (out + t * (.32 + .79 * pressure + .47 * reese)) % 128

    // Four independent flights per voice. A later kick cannot drag old spray up with the collision.
    for (let i = 0; i < shots.length; i += 4) shots[i] += t * (i < 16 ? 1.75 : 3.7)
    for (let voice = 0; voice < 2; voice++) {
      const power = drive(voice ? v.hats : v.snare)
      if (power > peak[voice] + .12) {
        const slot = 4 * voice + next[voice]
        shots.set([0, power, plane, pressure], slot * 4)
        next[voice] = (next[voice] + 1) % 4
      }
      peak[voice] = Math.max(power, peak[voice] * Math.exp(-13 * t))
    }
    return { uUp: up, uDown: down, uOut: out, uPlane: plane, uPressure: pressure, uReese: reese, uShots: shots }
  }
}
