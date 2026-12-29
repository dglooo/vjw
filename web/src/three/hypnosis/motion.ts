import type { Density } from '../../scenes/density'

export function skate() {
  let time = 0, spin = 0, swing = 0, hop = 0, speed = 0, tension = 0, snap = 0
  let held = false
  return (m: Density, dt: number, rate: number, force: number) => {
    if (m.reset) {
      hop = speed = 0
      held = false
    }
    if (!held && m.kick > .34 && hop === 0) speed = 1.7 * Math.min(1, m.kick * force)
    held = m.kick > (held ? .16 : .34)
    hop = Math.max(0, hop + dt * (speed - 7 * dt))
    speed = hop > 0 ? speed - 14 * dt : 0
    const bass = Math.min(1, force * (.68 * m.sub + .42 * m.reese + .5 * m.kick))
    tension += Math.max(-dt, Math.min(dt, (bass - tension) * dt * 5))
    snap = Math.max(force * m.snare, snap * Math.exp(-dt * 6))
    time += dt * Math.min(1.42, rate * (.78 + .42 * tension))
    // Travel in checker cells per second. Keep the ceiling independent of the speed knob.
    spin += dt * Math.min(.35, rate * (.14 + .24 * tension))
    swing += dt * rate * (.76 + force * (.5 * m.density + .25 * m.kick + .17 * m.mid))
    return { time, spin, x: -.65 + .89 * Math.sin(swing), hop, tension, snap, hats: force * m.hats }
  }
}
