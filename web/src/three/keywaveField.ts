import type { Density } from '../scenes/density'

const span = 38, front = -7, back = 22
const count = (2 * span + 1) * (back - front + 1) - 8

export function keyboard() {
  const pose = new Float32Array(count * 4), gaps = new Float32Array(count * 4)
  const level = new Float32Array(span + 2)
  const fronts = new Float32Array(8).fill(100)
  let low = 0, hit = 0, snap = 0, last = 0, next = 0, time = 0
  function update(m: Density, dt: number, force: number) {
    if (m.reset) {
      fronts.fill(100)
      low = hit = snap = last = 0
    }
    time += dt * low
    low += (Math.min(1, (.75 * m.sub + .42 * m.reese + .36 * m.density) * force) - low) * (1 - Math.exp(-dt * 5))
    hit = Math.max(m.kick, hit * Math.exp(-dt * 8))
    snap = Math.max(m.snare, snap * Math.exp(-dt * 6))
    for (let i = 0; i < fronts.length; i++) fronts[i] += dt * 12
    if (m.kick > .53 && last <= .53) {
      fronts[next] = 1
      next = (next + 1) % fronts.length
    }
    last = m.kick

    // Each Chebyshev ring travels as one step, including all four corners.
    level[0] = level[1] = -.31 - .34 * Math.min(1, hit * force)
    for (let r = 2; r < level.length; r++) {
      let crest = 0
      for (const distance of fronts) crest = Math.max(crest, 1 - Math.abs(r - distance) / 1.35)
      const edge = Math.min(1, (r - 2) * .8, Math.max(0, (13 - r) * .2))
      const step = r % 2 ? -.72 : 0
      const response = .93 * crest + .24 * snap * Math.sin(2.2 * r) + .069 * m.hats * Math.cos(4 * r)
      // Keep the near steps below the sightline to the red key at full intensity.
      level[r] = Math.min(.9, edge * (step + force * response))
    }

    // Bend each column around a cylinder. Delay the shoulders to leave a flat, square lip.
    let i = 0
    for (let x = -span; x <= span; x++) {
      const side = Math.max(0, Math.abs(x) - 7 - 1.08 * snap * force)
      const start = 12.6 - 2.52 * low + .49 * Math.sin(1.7 * time) + 1.08 * side
      const radius = 5.1 + .52 * Math.cos(1.2 * time)
      for (let row = front; row <= back; row++) {
        const r = Math.max(Math.abs(x), Math.abs(row))
        if (r === 1) continue
        const arc = Math.max(0, row - start)
        const a = Math.min(1.72, arc / radius)
        const end = arc - a * radius
        const y = radius * (1 - Math.cos(a)) + end * Math.sin(a)
        const z = Math.min(start, row) + radius * Math.sin(a) + end * Math.cos(a)
        pose[i] = x
        pose[i+1] = level[r] + y
        pose[i+2] = -z
        pose[i+3] = a
        gaps[i] = level[Math.max(Math.abs(x + 1), Math.abs(row))] - level[r]
        gaps[i+1] = level[Math.max(Math.abs(x - 1), Math.abs(row))] - level[r]
        gaps[i+2] = level[Math.max(Math.abs(x), Math.abs(row - 1))] - level[r]
        gaps[i+3] = level[Math.max(Math.abs(x), Math.abs(row + 1))] - level[r]
        i += 4
      }
    }
  }
  return { count, pose, gaps, update }
}
