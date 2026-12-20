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
  let maskBeat = 0, maskAge = 10, busy = 10
  const before = { macro: 0, print: 0, open: 0, mask: 'fine', look: 0 }
  return (dt: number, bpm: number, drop: number, maskDt = dt, duration = 1) => {
    dt = Math.max(0, Math.min(.08, dt))
    const trigger = !high && drop > .25 && busy > 3
    high = drop > .25
    if (trigger) busy = maskAge = age = 0
    const elapsed = Math.max(0, Math.min(.08, maskDt))
    busy += elapsed
    const delta = elapsed / duration
    maskAge += delta
    if (maskAge < 2.25) maskBeat = 14
    else maskBeat = (maskBeat + delta * Math.min(200, Math.max(100, bpm || 155)) / 60) % 32
    age += dt
    // Resume at the chevrons after both fixations. Never replay the drop on a held input.
    if (age < 2.25) beat = 14
    else beat += dt * Math.min(200, Math.max(100, bpm || 155)) / 60
    if (beat >= 32) {
      beat -= 32
      side *= -1
    }
    const window = (a: number, b: number, ramp: number, at = beat) => smooth((at - a) / ramp) * smooth((b - at) / ramp)
    const t = age < 2.25 ? age : (beat - 8) * .375
    const left = smooth((t - .12) / .135)
    const right = smooth((t - .89) / .16)
    const look = (2 * right - left) * smooth((2.12 - t) / .24)
    const mask = maskBeat < 4 || maskBeat >= 28 ? 'fine' : maskBeat < 8 || maskBeat >= 22 ? 'bars' : 'chevron'
    const open = Math.max(window(3, 5, 1, maskBeat), window(7, 16, 1, maskBeat), window(21, 23, 1, maskBeat), window(27, 29, 1, maskBeat))
    const macro = side * window(17, 27, 3)
    const print = Math.max(window(1, 7, 2), window(7, 20, 1.5), window(22, 31, 2))
    const arrive = smooth(maskAge / .3)
    const state = {
      look: before.look * (1 - smooth(age / .18)) + look,
      mask: arrive < 1 ? before.mask : mask,
      open: before.open + (open - before.open) * arrive,
      print: before.print + (print - before.print) * smooth(age / .46),
      macro: before.macro + (macro - before.macro) * smooth(age / .4),
    }
    if (age >= .46) {
      before.look = state.look
      before.macro = state.macro
      before.print = state.print
    }
    if (maskAge >= .46) {
      before.mask = state.mask
      before.open = state.open
    }
    return { ...state, trigger, age, beat }
  }
}

// [beat, yaw, pitch]. A dart takes about 100 ms, then the gaze holds until the next cue.
const paths = [
  [[.5, -1, .15], [1.5, .96, -.38], [3, .47, .92], [4, -.86, -.56], [5, .87, .46],
    [6, -.95, .18], [8, .21, -.83], [9.5, 1, .16], [10.5, -.92, .66], [12, .84, -.49], [14, 0, 0]],
  [[.5, .98, -.16], [2, -.76, .78], [3, .18, -.92], [3.75, .93, .49], [5, -.98, -.24],
    [6.5, .8, .52], [7.5, -.42, -.73], [8.5, -1, .42], [10, .93, .02], [12.5, -.92, .3], [14, 0, 0]],
]

export function slitPhaserMotion() {
  let maskBeat = 16, heard = 0, offset = 0
  let beat = 16, high = false, path = 1, rate = 1, start = 0
  return (audioNow: number, bpm: number, drop: number, enabled: boolean, duration = 1, pace = 1) => {
    // Observe the detector even outside Phaser so a preset change cannot replay a held drop.
    const trigger = enabled && !high && drop > .25 && beat >= 16
    high = drop > .25
    if (!enabled) {
      maskBeat = beat = 16
      return
    }
    if (trigger) {
      offset = 0
      heard = start = audioNow
      maskBeat = beat = 0
      path = 1 - path
      rate = phaserRate(bpm)
    }
    // Both layer clocks accelerate with heat. Use the heard beat, ignoring tiny timestamp regressions.
    const previous = beat
    beat = Math.min(16, Math.max(beat, (audioNow - start) * rate))
    offset += (beat - previous) * (pace - 1)
    maskBeat = Math.min(16, maskBeat + Math.max(0, audioNow - heard) * rate / duration)
    heard = Math.max(heard, audioNow)
    return phaserSample(path, beat, offset, maskBeat, rate, trigger)
  }
}

export function timedPhaser(bars: number, bpm: number) {
  const beat = (bars % 4) * 4
  return phaserSample(Math.floor(bars / 4) % 2, beat, 0, beat, phaserRate(bpm), false)
}

const phaserRate = (bpm: number) => Math.min(200, Math.max(100, bpm || 155)) / 60

function phaserSample(path: number, beat: number, offset: number, maskBeat: number, rate: number, trigger: boolean) {
  const dart = beat + offset
  const atBeat = dart % 16
  let look = 0, pitch = 0
  for (const [at, x, y] of paths[path]) {
    if (beat >= 15 || atBeat <= at) break
    const mix = smooth((atBeat - at) / (rate * (at === 14 ? .24 : .105)))
    look += (x - look) * mix
    pitch += (y - pitch) * mix
  }
  const open = smooth(beat / .5) * smooth(16 - beat)
  const wave = smooth(beat / 1.25) * smooth((16 - beat) / 2)
  // Keep fixations inside the authored Clean dissolve, even mid-glance.
  const visible = offset ? smooth((beat - .5) / .25) * smooth((15 - beat) / .5) : 1
  return { trigger, beat, dart, look: look * visible, pitch: pitch * visible, wave, macro: 0, print: .66 + .34 * open, mask: 'chevron', open, shutter: smooth(maskBeat / .5) * smooth(16 - maskBeat) }
}

// Complete the dissolve before the first dart at .5, after the final fixation at 15.
export const cleanPlateMix = (beat: number) => 1 - smooth(beat / .45) * smooth((16 - beat) / .45)
