import type { pelagiaMotion } from '../scenes/pelagiaMotion'

export type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>

const columns = 46, rows = 41
const bell = (d: number) => Math.exp(-d * d)
const wrap = (x: number) => x - 10 * Math.round(x / 10)

// Track the travelling crest. Recycle one column at a time beyond the black falloff.
// Heights and neighbour clearances are shared by all vertices of a piston.
export function pistonField() {
  const count = columns * rows
  const cells = new Float32Array(count * 4), gaps = new Float32Array(count * 4)
  function update({ uFlow, uWave, uOpen, uClock, uStrokes, uPressure }: Pose, stroke: number, snare: number) {
    const travel = .87 * uFlow, start = 12 + Math.floor(travel)
    const lift = 3.1 + stroke * uPressure
    for (let row = 0; row < rows; row++) {
      const z = 8 - row
      const bend = .1 * z + .55 * Math.sin(.53 * z - .73 * uFlow)
      const surge = .46 * Math.sin(.65 - .66 * z - uFlow) + .14 * Math.cos(1.17 * z + .76 * uClock)
      let kick = 0
      for (const age of uStrokes) {
        if (age < 1.8) kick += bell((z + 2 - 9 * age) * .92)
      }
      const height = lift + surge + .47 * kick * stroke
      for (let col = 0; col < columns; col++) {
        const id = start - col, x = id - travel, i = 4 * (row * columns + col)
        const d = x + bend
        const front = bell(d / (d > 0 ? 2.04 : 3.72))
        const ridge = bell((d + 3.35 + .23 * Math.sin(z - uClock) + .24 * snare * stroke) / .57)
        const wake = bell((d + 9.45 + Math.sin(.54 * z + uFlow)) / 2.89)
        // The counterwave moves back across the columns and towards the lens.
        // Limit the sum at a crossing so the caps can't climb through the camera.
        const other = uOpen * bell(wrap(x - .99 * z + 6.35 * uWave - 2.48) / 1.65)
        cells[i] = x
        cells[i + 1] = .09 + height * (front + .68 * wake) + .51 * ridge + lift * other * (.97 - .57 * front)
        cells[i + 2] = z
        cells[i + 3] = (Math.imul(id, 15823) ^ Math.imul(z, 31769)) & 65535
      }
    }
    const stride = columns * 4
    for (let i = 0; i < cells.length; i += 4) {
      const y = cells[i + 1]
      // +X, -X, +Z, -Z.
      gaps[i] = i % stride === 0 ? -y : cells[i - 3] - y
      gaps[i + 1] = (i + 4) % stride === 0 ? -y : cells[i + 5] - y
      gaps[i + 2] = (cells[i + 1 - stride] ?? 0) - y
      gaps[i + 3] = (cells[i + 1 + stride] ?? 0) - y
    }
    return lift
  }
  return { count, cells, gaps, update }
}
