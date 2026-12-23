import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import type { MusicFrame } from './musicTail'

export function slickMotion() {
  const burnout = alterTurn()
  const chips = new Float32Array(4).fill(2)
  let last = NaN, audio = NaN, armed = false, prevKick = 0, bank = 0, stalled = 0
  let clock = 0, spin = 0, flow = 0, rpm = 0, dust = 0, load = 0
  let compression = 0, velocity = 0
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = time - last, sound = music.now - audio
    const reset = !Number.isFinite(last) || elapsed < 0 || elapsed > .5 || sound < 0 || sound > .5
    stalled = sound === 0 ? stalled + music.dt : 0
    const live = !reset && !music.silent && stalled < .06
    last = time
    audio = music.now
    if (reset) {
      armed = false
      chips.fill(2)
      rpm = load = dust = compression = velocity = 0
    }
    // A tile or a seek can arrive in the tail of an earlier launch.
    if (+v.drop <= .15) armed = true
    const drop = armed || music.manualDrop?.action === 'start' ? +v.drop : 0
    const uOpen = burnout(time, bpm, drop, +v.rate, +v.hold, +v.reveal, music, 1.06)

    const dt = reset ? 0 : elapsed
    const step = dt * +v.rate
    const kick = live ? +v.kick : 0
    for (let i = 0; i < chips.length; i++) chips[i] += step
    if (kick > .4 && kick - prevKick > .14) {
      bank = (bank + 1) % chips.length
      chips[bank] = 0
    }
    prevKick = kick
    const age = chips[bank]
    const stroke = Math.exp(-age * 11) * Math.cos(age * 30)
    const bass = live ? +v.bass : 0
    rpm += (bass - rpm) * (1 - Math.exp(-dt * (bass > rpm ? 14 : 4)))
    load += ((live ? .62 * +v.sub + .38 * +v.subBody : 0) - load) * (1 - Math.exp(-dt * 10))
    dust = Math.max(dust * Math.exp(-dt * 12), live ? +v.hats : 0)
    clock += step
    const drive = +v.drive
    const uRev = Math.min(1, drive * (.37 * rpm + .68 * uOpen))
    const speed = 1.04 + drive * (3.45 * rpm + 1.4 * stroke + 8.6 * uOpen)
    spin = (spin + step * speed) % (2 * Math.PI)
    flow += step * (.58 + .47 * rpm + .88 * uOpen + .19 * dust)

    // The unsprung tyre follows the floor. The quarter panel settles under
    // torque on a damped spring, preserving travel and velocity on reversal.
    const target = .077 * uRev + .012 * load
    const offset = compression - target
    const phase = step * 16, decay = Math.exp(-8 * step)
    const c = Math.cos(phase), s = Math.sin(phase) / 16
    compression = target + decay * (offset * c + (velocity + 8 * offset) * s)
    velocity = decay * (velocity * c - (8 * velocity + 320 * offset) * s)
    const shake = uRev * Math.sin(spin * 3)
    const yaw = .042 * Math.sin(clock * .41)
    return {
      uOpen, uSpin: spin, uFlow: flow, uChips: chips, uDust: dust, uYaw: [Math.cos(yaw), Math.sin(yaw)],
      uSquat: compression + .025 * stroke + .005 * shake,
      uRock: .009 * stroke - .018 * velocity + .004 * shake,
      uSweep: .68 * Math.sin(clock * .65) + .32 * uRev, uRev,
      uLoad: .038 + load * .027 + .066 * stroke, uMist: +v.smoke,
    }
  }
}
