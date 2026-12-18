import { smooth } from './flight'
import { galaxyBind } from './galaxyFlight'

export const deadSignalBind = {
  ...galaxyBind, energy: { ...galaxyBind.build, source: 'energy' },
}

// As in Galaxy Flight, a quiet build can arm the next bass return. Latch the shot,
// including the crack length at impact, until the camera returns to the socket.
export function deadSignalMotion() {
  let time = 0, age = 32, armed = 0, dropping = false, strain = 0, push = 0, wave = 0
  return (dt: number, bpm: number, build: number, drop: number, energy: number, bass: number, kick: number, hats: number) => {
    dt = Math.min(.08, Math.max(0, dt))
    const beats = dt * Math.min(200, Math.max(100, bpm || 150)) / 60
    time += dt * (.44 + .52 * energy + .47 * bass + .38 * hats)
    wave += beats * (.6 + bass + kick)
    age += beats
    // Only arm below the arrangement's mean (features.knee(1)). A loud teaser
    // can lose its bass too. Confirmed drops get priority once the pane is back.
    armed = build > .025 && energy < .5 && bass < .32 && age >= 16 ? 2 : Math.max(0, armed - dt)
    const trigger = drop > .25 ? !dropping && age >= 16 : age >= 18 && armed > 0 && bass > .84
    dropping = drop > .25
    if (trigger) age = armed = 0
    const reveal = smooth(age / 2.25) * (1 - smooth((age - 9) / 7))
    const flight = age < 9 ? Math.min(1, age / 4.5) : 0
    const glass = 1 - smooth((age - 3) / 1.5) + smooth((age - 13) / 3)
    const stress = smooth(build * 2.8)
    const quiet = smooth((.45 - energy) / .36) * smooth(energy / .06)
    if (age > 5) {
      const goal = age < 13 ? 0 : stress
      strain += (goal - strain) * (1 - Math.exp(-dt * (goal > strain ? 2.3 : 1.1)))
      push += ((age < 13 ? 0 : Math.max(quiet, stress)) - push) * (1 - Math.exp(-dt * 1.5))
    }
    return { trigger, time, reveal, flight, glass, strain, push, wave }
  }
}
