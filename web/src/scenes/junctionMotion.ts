import type { Density } from './density'

export function junctionMotion() {
  const kicks = new Float32Array(4).fill(2), snares = new Float32Array(4).fill(2)
  let lastKick = 0, lastSnare = 0, fork = 0, flow = 0, clock = 0, fast = 0
  return (v: Density, dt: number, rate: number, intensity: number) => {
    const step = Math.min(.1, dt) * rate
    if (v.reset) {
      kicks.fill(2)
      snares.fill(2)
      fork = fast = lastKick = lastSnare = 0
    }
    // A new hit must not pull an older train back to the start of its route.
    for (let i = 0; i < kicks.length; i++) {
      kicks[i] += step * (1.08 + .42 * v.density)
      snares[i] += step * 1.65
    }
    if (v.kick > .42 && v.kick - lastKick > .14) kicks.copyWithin(1, 0)[0] = 0
    if (v.snare > .42 && v.snare - lastSnare > .14) snares.copyWithin(1, 0)[0] = 0
    lastKick = v.kick
    lastSnare = v.snare
    // The slip road stays open until the tail of its last train clears the frame.
    const open = snares[0] < 1.08 ? 1 : 0
    fork += (open - fork) * (1 - Math.exp(-step * (open ? 23 : 7)))
    fast = Math.max(v.hats, fast * Math.exp(-step * 7))
    const drive = (x: number) => Math.min(1, x * intensity)
    clock += step
    flow += step * (265 + 415 * drive(v.density) + 210 * drive(v.reese) + 95 * drive(fast))
    return {
      uClock: clock, uFlow: flow, uKicks: kicks, uSnares: snares, uFork: drive(fork),
      uSub: drive(v.sub), uReese: drive(v.reese), uMid: drive(v.mid),
      uFast: drive(fast), uTraffic: drive(v.density), uPower: intensity,
    }
  }
}
