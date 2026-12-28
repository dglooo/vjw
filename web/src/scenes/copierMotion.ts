import type { Density } from './density'

export function copierMotion() {
  // Each spray keeps the registration at impact as the two plates pull apart.
  const shots = new Float32Array(4 * 4)
  let next = 0, last = 0, flow = 0, punch = 0, slip = 0, fan = 0
  return (v: Density, dt: number, rate: number, intensity: number) => {
    const step = Math.min(.1, dt) * rate
    if (v.reset) {
      shots.fill(0)
      next = last = punch = slip = fan = 0
    }
    const drive = (x: number) => Math.min(1, x * intensity)
    const bass = drive(v.sub), drag = drive(v.reese), mid = drive(v.mid), load = drive(v.density)
    const strike = drive(v.kick), clap = drive(v.snare)
    punch += (strike - punch) * (1 - Math.exp(-step * (strike > punch ? 24 : 8)))
    slip += (clap - slip) * (1 - Math.exp(-step * (clap > slip ? 33 : 9)))
    fan = Math.max(drive(v.hats), fan * Math.exp(-step * 8))
    flow += step * (.65 + .85 * bass + 1.25 * drag + .8 * mid + 2.4 * punch)

    const x = 95 * Math.sin(.84 * flow) + 112 * punch - 58 * bass
    const y = 51 * Math.sin(1.31 * flow) - .43 * x - 31 * punch
    const turn = .065 * Math.sin(.71 * flow) + .12 * (drag - .6 * bass)
    const bend = .071 * Math.sin(1.13 * flow) + .122 * (bass - punch)
    const inkX = 48 * Math.sin(1.68 * flow) - 153 * slip
    const inkY = 31 * Math.sin(.91 * flow) + 95 * slip - 46 * mid

    for (let i = 0; i < shots.length; i += 4) shots[i] += step * 1.45
    const accent = load * Math.min(1.5, Math.max(strike, clap) + .37 * fan)
    if (accent > .26 && accent - last > .09) {
      shots.set([0, accent, x + .35 * inkX, y + .35 * inkY], next)
      next = (next + 4) % shots.length
    }
    last = Math.max(accent, last * Math.exp(-step * 9))
    return {
      uRoll: [x, y, turn, bend], uShift: [inkX, inkY], uShots: shots, uFlow: flow,
      uFan: fan, uLoad: load, uMid: mid, uDrag: drag,
    }
  }
}
