// АТЛЕТИКА ЗВУКА · DJ Разряд · where the person ends, for the current that looks for him. Pure, no GL.
export interface Bits { w: number; h: number; data: Uint8Array }
/** Row by row from the top: both ends of the widest stretch where somebody is, 0..1 of the picture. 0, 0: nobody in this row. */
export function silhouette({ w, h, data }: Bits, out: Float32Array) {
  const n = out.length / 2
  for (let i = 0; i < n; i++) {
    const row = Math.floor((i + .5) / n * h) * w
    let a = 0, b = 0, from = -1
    for (let x = 0; x <= w; x++) {
      const is = x < w && data[row + x] > 133
      if (is && from < 0) from = x
      if (is || from < 0) continue
      if (x - from > b - a) { a = from; b = x }
      from = -1
    }
    out[2 * i] = a / w
    out[2 * i + 1] = b / w
  }
}
