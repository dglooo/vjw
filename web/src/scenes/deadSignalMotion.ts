import type { ManualDrop } from '../frame'
import { smooth } from './flight'
import { galaxyBind } from './galaxyFlight'

export const deadSignalBind = {
  ...galaxyBind, energy: { ...galaxyBind.build, source: 'energy' },
}

// As in Galaxy Flight, a quiet build can arm the next bass return. Latch the shot,
// including the crack length at impact, until the camera returns to the socket.
export function deadSignalMotion() {
  let time = 0, age = 32, busy = 32, armed = 0, dropping = false, strain = 0, push = 0, wave = 0
  let manual = false, closing = false
  return (dt: number, bpm: number, build: number, drop: number, energy: number, bass: number, kick: number, hats: number, elapsed = dt, hand?: ManualDrop) => {
    dt = Math.min(.08, Math.max(0, dt))
    elapsed = Math.min(.08, Math.max(0, elapsed))
    const tempo = Math.min(200, Math.max(100, bpm || 150))
    const beats = dt * tempo / 60
    time += dt * (.44 + .52 * energy + .47 * bass + .38 * hats)
    wave += beats * (.6 + bass + kick)
    if (hand) hand.reversible = true
    if (hand?.reset) {
      manual = closing = false
      age = busy = 32
      armed = 0
    }
    busy += elapsed * tempo / 60
    const start = hand?.action === 'start' && drop > .25 && !hand.reset
    let trigger = false
    if (manual) {
      // Beat 9 is the open socket. Reverse flying shards in place, or use the
      // authored seven-beat return as soon as the shards are out of view.
      if (hand?.owned && hand.action === 'release') {
        closing = true
        if (age >= 4.5 && age < 9) age = 9
      } else if (start) closing = false
      else if (closing) age += age < 9 ? -beats : beats
      else age = age < 9 ? Math.min(9, age + beats) : Math.max(9, age - beats)
      if (closing && (age <= 0 || age >= 16)) {
        manual = closing = false
        age = 16
      }
    } else {
      // Only arm below the arrangement's mean. A loud teaser can lose its bass too.
      armed = build > .025 && energy < .5 && bass < .32 && busy >= 16 ? 2 : Math.max(0, armed - elapsed)
      trigger = !hand?.reset && (start || (drop > .25 ? !dropping && busy >= 16 : busy >= 18 && armed > 0 && bass > .84))
      // The pane must be back for the next eligible drop, including at ¼×.
      age = Math.max(age + beats, (Math.min(16, busy) - 12) * 4)
      if (trigger) {
        busy = age = armed = 0
        manual = start
      }
    }
    dropping = drop > .25
    if (hand && age < 16) hand.busy = true
    if (hand && manual && !closing) hand.active = true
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
