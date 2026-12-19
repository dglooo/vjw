import type { Drum } from './drums'

export type AdtofEvent = { frame: number; drum: Drum } // 100 Hz, file time
export type AdtofRequest = {
  job: number
  startFrame: number // core start, pcm includes clipped context on both sides
  totalFrames: number
  pcm: Float32Array
  final: boolean
}
export type AdtofReply = { job: number; nextFrame: number }
  | { job: number; events: AdtofEvent[] }
  | { job: number; error: string }

export const SAMPLES_PER_FRAME = 441 // 44.1 kHz

export function adtofWindow(startFrame: number, totalFrames: number) {
  const end = Math.min(startFrame + 2000, totalFrames)
  return { left: Math.max(0, startFrame - 400), end, right: Math.min(end + 400, totalFrames) }
}

// Own only the core. Pick once across the file so neither the average nor the refractory period resets at a seam.
export function retainCore(joined: Float32Array, startFrame: number, dims: readonly number[], data: unknown) {
  const { left, end, right } = adtofWindow(startFrame, joined.length / 3)
  const frames = right - left
  if (dims.length !== 3 || dims[0] !== 1 || dims[1] !== frames || dims[2] !== 5
    || !(data instanceof Float32Array) || data.length !== frames * 5 || !data.every(Number.isFinite)) {
    throw new Error('Invalid ADTOF activations')
  }
  for (let i = startFrame; i < end; i++) {
    const offset = (i - left) * 5
    joined[i * 3] = data[offset]
    joined[i * 3 + 1] = data[offset + 1]
    joined[i * 3 + 2] = data[offset + 3]
  }
}

export function pickEvents(joined: Float32Array): AdtofEvent[] {
  const events: AdtofEvent[] = []
  const drums: Drum[] = ['kick', 'snare', 'hats']
  const filtered = new Float32Array(joined.length / 3)
  for (const [col, drum] of drums.entries()) {
    const threshold = Math.fround(drum === 'snare' ? .24 : .22)
    for (let i = 0; i < filtered.length; i++) {
      let sum = 0
      for (let j = i - 10; j <= i + 1; j++) sum += joined[j * 3 + col] ?? 0
      const x = joined[i * 3 + col]
      // Match the reference's float32 mean and threshold addition, including equality.
      filtered[i] = x >= Math.fround(Math.fround(sum / 12) + threshold) ? x : 0
    }
    let last = -3
    for (let i = 0; i < filtered.length; i++) {
      const x = filtered[i]
      if (x > 0 && i - last > 2 && x >= Math.max(filtered[i - 2] ?? 0, filtered[i - 1] ?? 0, filtered[i + 1] ?? 0)) {
        events.push({ frame: i, drum })
        last = i
      }
    }
  }
  return events.sort((a, b) => a.frame - b.frame)
}
