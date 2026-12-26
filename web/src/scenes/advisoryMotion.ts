import type { ManualDrop } from '../frame'

// One bar out and back. Hold sets the minimum time between launches, never a dwell.
export function advisoryFlip() {
  let last = -Infinity, high = false, age = Infinity, phase = 1
  return (time: number, bpm: number, drop: number, rate: number, hold: number, reveal: number, hand?: ManualDrop) => {
    const dt = time - last
    last = time
    if (dt < 0 || dt > .5 || hand?.reset) {
      age = Infinity
      phase = 1
    } else {
      const beats = dt * Math.min(240, Math.max(60, bpm || 150)) / 60
      age += beats
      phase = Math.min(1, phase + beats * rate / 4)
    }
    // The swinging sign uses zero cooldown but must finish its current stroke.
    if (drop >= .5 && !high && age >= hold && phase === 1 && !hand?.reset) {
      age = 0
      phase = 0
    }
    high = drop >= .5 || (high && drop > .15)
    if (hand && phase < 1) hand.busy = true
    return Math.max(reveal, .5 - .5 * Math.cos(2 * Math.PI * phase))
  }
}
