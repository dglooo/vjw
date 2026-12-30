import { smooth } from '../../scenes/flight'

const jets = 44, capacity = 1024
const gravity = 2.8

export function crown() {
  let seed = 13
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const filaments = Array.from({ length: jets }, (_, i) => {
    const angle = (i + .58 * random() - jets / 2) * .078
    const x = Math.sin(angle), z = Math.cos(angle)
    return {
      x, z, angle, phase: random(), speed: .68 + .55 * random(), release: .34 + .19 * random(),
      height: (.33 + .67 * smooth((z + .08) / .7)) * (i % 3 ? .36 + .52 * random() : .95 + .2 * random()),
      lean: random() - .46, reach: .55 * random() - .18, swell: 6.28 * random(),
    }
  })
  const roots = new Float32Array(jets * 4), tips = new Float32Array(jets * 4), bows = new Float32Array(jets * 4)
  const drops = new Float32Array(capacity * 4), velocity = new Float32Array(capacity * 4)
  let last = 0, count = jets

  // The first slots are the growing heads. Detached drops keep their launch momentum
  // even when the next kick reverses the diaphragm.
  function fly(i: number, dt: number) {
    drops[i] += velocity[i] * dt
    drops[i+1] += (velocity[i+1] - .5 * gravity * dt) * dt
    drops[i+2] += velocity[i+2] * dt
    velocity[i+1] -= gravity * dt
    velocity[i+3] *= Math.exp(-11 * dt)
  }

  function update([clock, flow, open, pressure]: number[], [drive, mid, snare, hats]: number[]) {
    const dt = Math.max(0, Math.min(.1, clock - last))
    last = clock
    for (let i = jets * 4; i < count * 4;) {
      fly(i, dt)
      if (drops[i+1] > -.72) i += 4
      else {
        const tail = 4 * --count
        drops.copyWithin(i, tail, tail + 4)
        velocity.copyWithin(i, tail, tail + 4)
      }
    }
    for (let j = 0; j < jets; j++) {
      const f = filaments[j], k = 4 * j
      const speed = f.speed * (.79 + .26 * open + .24 * drive)
      const before = f.phase
      f.phase = (before + dt * speed) % 1
      const p = f.phase, cut = f.release
      const detach = before < cut && p >= cut
      const q = Math.min(1, p / cut), fall = smooth((p - cut) / .36)
      const wave = flow * 1.33 + f.swell
      const rise = q * q * (2.36 - 1.36 * q)
      const scale = (.147 + .354 * open + .162 * drive + .06 * pressure) * f.height
      const lift = (.88 + .14 * Math.cos(wave)) * scale
      const pulse = rise * (1 - fall)
      const length = lift * pulse
      const reach = f.reach + .29 * Math.max(0, -f.x) + .24 * Math.sin(wave)
      const lean = f.lean * .91 + .26 * Math.cos(wave * .73)
      const dx = f.x * reach + f.z * lean, dz = f.z * reach - f.x * lean
      const curl = .56 * Math.sin(wave - .9) + mid * .28 * Math.cos(5 * f.angle)
      roots[k] = .734 * f.x
      roots[k+1] = -.016
      roots[k+2] = .734 * f.z
      roots[k+3] = (.032 + .056 * f.height) * (.34 + .66 * pulse)
      tips[k] = dx * length
      tips[k+1] = .029 + .03 * pulse + length
      tips[k+2] = dz * length
      tips[k+3] = wave
      bows[k] = length * (f.z * curl - .21 * dx)
      bows[k+1] = length * (.16 + .14 * Math.cos(wave))
      bows[k+2] = length * (-f.x * curl - .21 * dz)
      bows[k+3] = p / cut

      // Transfer the growing mass into free flight as the neck goes to zero.
      const radius = (.009 + .016 * f.height) * (.53 + .47 * open) * (.81 + .22 * Math.sin(2.3 * wave))
      const speedOut = .64 * lift * speed / cut
      drops[k] = roots[k] + tips[k]
      drops[k+1] = roots[k+1] + tips[k+1]
      drops[k+2] = roots[k+2] + tips[k+2]
      drops[k+3] = p < cut ? radius * smooth((q - .51) / .49) : 0
      velocity[k] = speedOut * dx
      velocity[k+1] = speedOut
      velocity[k+2] = speedOut * dz
      velocity[k+3] = smooth((q - .53) / .47) * (.48 + .57 * speedOut)

      if (!detach) continue
      // Preserve space for the next heads when a sustained roll fills the pool.
      const n = count >= capacity - 192 ? 1 : Math.floor(3 + 6 * open + 3 * drive + 4 * hats)
      for (let b = 0; b < n && count < capacity; b++) {
        const i = 4 * count++
        const scatter = b === 0 ? 0 : (.07 + .69 * random()) * (.52 + .32 * open + .37 * snare)
        const offset = scatter * .048
        drops[i] = drops[k] - offset * dx
        drops[i+1] = drops[k+1] - offset
        drops[i+2] = drops[k+2] - offset * dz
        drops[i+3] = radius * (b === 0 ? 1 : .09 + .5 * random() ** 3)
        velocity[i] = velocity[k] + scatter * (2 * random() - 1)
        velocity[i+1] = speedOut + scatter * (1.65 * random() - .63)
        velocity[i+2] = velocity[k+2] + scatter * (2 * random() - 1)
        velocity[i+3] = velocity[k+3]
        fly(i, (p - cut) / speed)
      }
    }
    return count
  }
  return { roots, tips, bows, drops, velocity, update }
}
