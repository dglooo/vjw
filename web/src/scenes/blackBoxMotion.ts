import { smooth } from './flight'

// Keep a beat at 60 BPM, sampling at most 24 images per second. Timestamps
// are in beats so a tempo change or a missed frame cannot jump the delay.
export const frames = 25
export function faceDelay() {
  const beatAt = new Float64Array(frames)
  let previous = -Infinity, sampled = -Infinity, source = -1, shown = -1, beat = 0
  return (time: number, bpm: number, generation: number, visibility: number, head: number) => {
    const dt = time - previous
    previous = time
    if (generation !== source || visibility !== shown || dt < 0 || dt > .5) {
      source = generation
      shown = visibility
      beatAt.fill(-Infinity)
      sampled = -Infinity
      beat = 0
    } else beat += dt * Math.min(240, Math.max(60, bpm || 150)) / 60
    const push = time - sampled >= 1 / 24 - 1e-6
    if (push) {
      head = (head + 1) % frames
      beatAt[head] = beat
      sampled = time
    }
    let half = head, full = head
    for (let i = 0; i < frames; ++i) {
      if (Math.abs(beatAt[i] - beat + .5) < Math.abs(beatAt[half] - beat + .5)) half = i
      if (Math.abs(beatAt[i] - beat + 1) < Math.abs(beatAt[full] - beat + 1)) full = i
    }
    return { push, half, full }
  }
}

// A snare advances exactly one face. A long tail cannot keep the cube spinning.
export function indexFaces() {
  let high = false, from = 0, target = 0, progress = 1
  return (dt: number, open: number, snare: number) => {
    progress = Math.min(1, progress + dt / .27)
    const current = from + (target - from) * smooth(progress)
    if (open < .01) from = target = 0
    else if (open > .8 && snare >= .5 && !high) {
      from = current
      target += Math.PI / 2
      progress = 0
    }
    high = snare >= .5 || (high && snare > .18)
    return open < .01 ? 0 : current
  }
}
