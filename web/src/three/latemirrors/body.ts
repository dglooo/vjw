// ОПОЗДАВШИЕ ЗЕРКАЛА · how large he is and where the lens cuts him off, from the outline in the camera's mask. Pure logic, no GL.
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }

/** `rows`: both ends of him in every row from the top, 0..1 of the picture; `mx`, `my`: metres for one picture.
 *  `size`: what makes his head as wide as it is on a body of 1.72 m, however little of him the lens sees; null: hands at the head, or no neck, so it says nothing. */
export function measure(rows: Float32Array, mx: number, my: number): { mid: number; half: number; size: number | null } | null {
  const n = rows.length / 2, end = n - 2, wide = Array.from({ length: n }, (_, i) => rows[2 * i + 1] - rows[2 * i]), crown = wide.findIndex((w) => w > .02)
  if (crown < 0 || wide[end] < .03) return null
  let neck = crown, brow = 0
  while (neck < end && wide[neck] > .8 * brow) brow = Math.max(brow, wide[neck++])
  const w = brow * mx, h = (neck - crown) / n * my, head = neck < end && w < 1.25 * h && (w < .34 || w < .98 * h)
  return { mid: (rows[2 * end] + rows[2 * end + 1]) / 2, half: wide[end] / 2 * mx, size: head ? 1.05 + (.22 / w - 1.05) * smooth((w - .25) / .06) : null }
}
