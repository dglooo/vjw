import { store } from '../store'
import { smooth } from './flight'

// A live choice, independent of preset values and the motion clock.
export const gazeFaces = ['Woman', 'Man']
export function stepGaze(step: 1 | -1 | 'drop') {
  const { gazeActive, gazeAuto, gazeFace } = store.getSnapshot()
  if (!gazeActive || (step === 'drop' && !gazeAuto)) return
  const n = gazeFaces.length
  store.patch({ gazeFace: (gazeFace + (step === -1 ? -1 : 1) + n) % n })
}

// Change shutter banks only when their gap is zero. The asymmetric glance is
// timed in seconds on a real drop, in beats during the unprompted phrase.
export function slitGazeMotion() {
  let beat = 0, age = 10, high = false, side = -1
  let before = { macro: 0, print: 0, open: 0, mask: 'fine', look: 0 }
  return (dt: number, bpm: number, drop: number) => {
    dt = Math.max(0, Math.min(.08, dt))
    const trigger = !high && drop > .25 && age > 3
    high = drop > .25
    if (trigger) age = 0
    age += dt
    // Resume at the chevrons after both fixations. Never replay the drop on a held input.
    if (age < 2.25) beat = 14
    else beat += dt * Math.min(200, Math.max(100, bpm || 155)) / 60
    if (beat >= 32) {
      beat -= 32
      side *= -1
    }
    const window = (a: number, b: number, ramp: number) => smooth((beat - a) / ramp) * smooth((b - beat) / ramp)
    const t = age < 2.25 ? age : (beat - 8) * .375
    const left = smooth((t - .12) / .135)
    const right = smooth((t - .89) / .16)
    const look = (2 * right - left) * smooth((2.12 - t) / .24)
    const mask = beat < 4 || beat >= 28 ? 'fine' : beat < 8 || beat >= 22 ? 'bars' : 'chevron'
    const open = Math.max(window(3, 5, 1), window(7, 16, 1), window(21, 23, 1), window(27, 29, 1))
    const macro = side * window(17, 27, 3)
    const print = Math.max(window(1, 7, 2), window(7, 20, 1.5), window(22, 31, 2))
    const arrive = smooth(age / .3)
    const state = {
      look: before.look * (1 - smooth(age / .18)) + look,
      mask: arrive < 1 ? before.mask : mask,
      open: before.open + (open - before.open) * arrive,
      print: before.print + (print - before.print) * smooth(age / .46),
      macro: before.macro + (macro - before.macro) * smooth(age / .4),
    }
    if (age >= .46) before = state
    return { ...state, trigger, age, beat }
  }
}
