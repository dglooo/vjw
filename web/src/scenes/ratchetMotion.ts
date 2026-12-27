import { smooth } from './flight'
import { tensionMotion } from './tensionMotion'

export function ratchetMotion() {
  const motion = tensionMotion()
  let clock = 0, travel = 0
  return (...args: Parameters<typeof motion>) => {
    const pose = motion(...args)
    const dt = pose.uClock - clock
    clock = pose.uClock
    // Integrate each snare's stroke independently, even in a roll.
    let teeth = 0
    for (const age of pose.uSnares) teeth += smooth(age / .22) - smooth((age - dt) / .22)
    const run = dt * (1.58 + .66 * pose.uBass + .34 * pose.uHats)
    const advance = teeth * (1 - pose.uOpen) + run * pose.uOpen
    travel += advance
    return { ...pose, uTravel: travel, uAdvance: advance }
  }
}
