import type { Density } from './density'

export function filmMotion() {
  const waves = new Float32Array(4).fill(5)
  let head = 0, struck = false, t = 0, tide = 0, push = 0, rim = 0
  return (m: Density, dt: number, force: number) => {
    if (m.reset) {
      waves.fill(5)
      struck = false
      tide = push = rim = 0
    }
    // Let a kick travel the length of the film even as a second one arrives.
    for (let i = 0; i < waves.length; i++) waves[i] += dt * 3.1
    if (!struck && m.kick > .48) {
      struck = true
      waves[head] = -.24
      head = (head + 1) % waves.length
    }
    if (m.kick <= .24) struck = false
    tide += (Math.max(m.sub, m.reese * .8) - tide) * (1 - Math.exp(-dt * 7))
    push += (Math.max(m.snare, m.mid * .72) - push) * (1 - Math.exp(-dt * 15))
    rim += (m.hats - rim) * (1 - Math.exp(-dt * 28))
    t += dt * (.074 + force * (.74 * m.density + .51 * tide + .33 * push))
    return { uT: t, uBass: tide * force, uPush: push * force, uRim: rim * force, uWaves: waves, uForce: force }
  }
}
