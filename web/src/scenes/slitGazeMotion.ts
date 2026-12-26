import type { ManualDrop } from '../frame'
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
  let state = { macro: 0, print: 0, open: 0, mask: 'fine', look: 0 }
  let before = state, closing = false, holding = false, shutter = false
  return (dt: number, bpm: number, drop: number, maskDt = dt, duration = 1, hand?: ManualDrop, enabled = true) => {
    dt = Math.max(0, Math.min(.08, dt))
    const reset = !enabled || hand?.reset
    if (reset) {
      holding = closing = shutter = false
      maskAge = age = busy = 10
    }
    const stop = holding && !!hand?.owned && hand.action === 'release'
    const restart = hand?.action === 'start'
    const trigger = !reset && !holding && drop > .25 && (restart || (!high && busy > 3))
    high = drop > .25
    if (trigger || stop) {
      before = state
      holding = trigger && restart
      closing = stop
      maskAge = age = 0
      if (trigger) {
        busy = 0
        shutter = true
      }
    }
    const elapsed = Math.max(0, Math.min(.08, maskDt))
    busy += elapsed
    const delta = elapsed / duration
    maskAge += delta
    if (holding || (!closing && maskAge < 2.25)) maskBeat = 14
    else maskBeat = (maskBeat + delta * Math.min(200, Math.max(100, bpm || 155)) / 60) % 32
    // Only the first chevron closure belongs to this drop. Later windows are the idle score.
    if (maskBeat >= 16) shutter = false
    age += dt
    // Resume at the chevrons after both fixations. Never replay the drop on a held input.
    const glancing = holding || (!closing && age < 2.25)
    if (hand && enabled) {
      hand.reversible = true
      if (holding) hand.active = true
      if (glancing || shutter || (closing && age < .46)) hand.busy = true
    }
    if (glancing) beat = 14
    else beat += dt * Math.min(200, Math.max(100, bpm || 155)) / 60
    if (beat >= 32) {
      beat -= 32
      side *= -1
    }
    const window = (a: number, b: number, ramp: number, at = beat) => smooth((at - a) / ramp) * smooth((b - at) / ramp)
    const t = glancing ? age : (beat - 8) * .375
    const left = smooth((t - .12) / .135)
    const right = smooth((t - .89) / .16)
    const look = (2 * right - left) * smooth((2.12 - t) / .24)
    const mask = maskBeat < 4 || maskBeat >= 28 ? 'fine' : maskBeat < 8 || maskBeat >= 22 ? 'bars' : 'chevron'
    const open = Math.max(window(3, 5, 1, maskBeat), window(7, 16, 1, maskBeat), window(21, 23, 1, maskBeat), window(27, 29, 1, maskBeat))
    const macro = side * window(17, 27, 3)
    const print = Math.max(window(1, 7, 2), window(7, 20, 1.5), window(22, 31, 2))
    const arrive = smooth(maskAge / .3)
    state = {
      look: before.look * (1 - smooth(age / (closing ? .24 : .18))) + look,
      mask: arrive < 1 ? before.mask : mask,
      open: before.open + (open - before.open) * arrive,
      print: before.print + (print - before.print) * smooth(age / .46),
      macro: before.macro + (macro - before.macro) * smooth(age / .4),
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
  let holding = false, paused = 0, lastAudio = NaN
  let state: ReturnType<typeof phaserSample> | undefined, before: typeof state, changed = 0
  return (audioNow: number, bpm: number, drop: number, enabled: boolean, duration = 1, pace = 1, hand?: ManualDrop, dt = 0) => {
    // Observe the detector even outside Phaser so a preset change cannot replay a held drop.
    if (!enabled || hand?.reset) {
      holding = false
      offset = 0
      maskBeat = beat = 16
      before = state = undefined
    }
    const stop = holding && !!hand?.owned && hand.action === 'release'
    const trigger = !hand?.reset && !holding && (!high || hand?.action === 'start') && drop > .25 && beat >= 16
    high = drop > .25
    if (!enabled) return
    // Keep manual eyes and their return moving if the heard clock stalls during a pause.
    if (!holding && !before) paused = 0
    else if (audioNow === lastAudio) paused += dt
    lastAudio = audioNow
    audioNow += paused
    if (stop || (trigger && before)) {
      holding = false
      before = state
      changed = audioNow
      maskBeat = beat = 16
    }
    if (trigger) {
      holding = hand?.action === 'start'
      offset = 0
      heard = start = audioNow
      maskBeat = beat = 0
      path = 1 - path
      rate = phaserRate(bpm)
    }
    // Both layer clocks accelerate with heat. Use the heard beat, ignoring tiny timestamp regressions.
    const previous = beat
    beat = Math.min(holding ? Infinity : 16, Math.max(beat, (audioNow - start) * rate))
    offset += (beat - previous) * (pace - 1)
    maskBeat = Math.min(holding ? 14 : 16, maskBeat + Math.max(0, audioNow - heard) * rate / duration)
    heard = Math.max(heard, audioNow)
    // Hold the envelope before its fade. The same dart path keeps looping at the live FX rate.
    const envelope = holding ? Math.min(14, beat) : beat
    state = phaserSample(path, envelope, offset + (beat - envelope), maskBeat, rate, trigger)
    if (before) {
      // Return the current fixation without jumping to the final path or changing the next one.
      const elapsed = heard - changed
      const mix = smooth(elapsed / .24)
      const dissolve = smooth(elapsed * rate / .45)
      if (mix === 1 && dissolve === 1) before = undefined
      else {
        if (beat === 16) state.dart = before.dart + elapsed * rate * pace
        state.look = before.look * (1 - mix) + state.look * mix
        state.pitch = before.pitch * (1 - mix) + state.pitch * mix
        state.wave = before.wave * (1 - mix) + state.wave * mix
        state.print = before.print * (1 - mix) + state.print * mix
        state.open = before.open * (1 - mix) + state.open * mix
        state.shutter = before.shutter * (1 - mix) + state.shutter * mix
        state.photo = before.photo * (1 - dissolve) + state.photo * dissolve
      }
    }
    if (hand) {
      hand.reversible = true
      if (holding) hand.active = true
      if (holding || beat < 16 || maskBeat < 16 || before) hand.busy = true
    }
    return state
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
  return { trigger, beat, dart, look: look * visible, pitch: pitch * visible, wave, macro: 0, print: .66 + .34 * open, photo: cleanPlateMix(beat), mask: 'chevron', open, shutter: smooth(maskBeat / .5) * smooth(16 - maskBeat) }
}

// Complete the dissolve before the first dart at .5, after the final fixation at 15.
export const cleanPlateMix = (beat: number) => 1 - smooth(beat / .45) * smooth((16 - beat) / .45)
