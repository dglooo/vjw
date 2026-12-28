import type { Density } from '../scenes/density'

export const focal = 6
const far = 63, near = 15, count = far + near + 2
const smooth = (x: number) => x * x * (3 - 2 * x)

export function pendulumField() {
  const bobs = new Float32Array(count * 3), pins = new Float32Array(count * 3)
  const hits = Array.from({ length: 12 }, () => ({ age: 2, snare: false, strength: 0 }))
  let offset = 0, slot = 0, phase = 0, crowd = 0, bass = 0, flutter = 0, leap = 0, kick = 0, snap = 0

  // Lay out the rest pose in image heights. Unproject to unit spheres on fixed-length rods.
  function swing(x: number, y: number, radius: number, length: number, azimuth: number, rest: number, turn: number) {
    const dx = Math.sin(azimuth), dz = Math.cos(azimuth)
    const h = length * Math.sin(rest)
    const px = x + dx * h, py = y + length * Math.cos(rest), pz = -focal + dz * h
    const reach = length * Math.sin(rest + turn)
    pins[offset] = px / radius
    pins[offset + 1] = py / radius
    pins[offset + 2] = pz / radius
    bobs[offset] = (px - dx * reach) / radius
    bobs[offset + 1] = (py - length * Math.cos(rest + turn)) / radius
    bobs[offset + 2] = (pz - dz * reach) / radius
    offset += 3
  }

  function strike(strength: number, snare: boolean) {
    const hit = hits[slot]
    hit.age = 0
    hit.snare = snare
    hit.strength = strength
    slot = (slot + 1) % hits.length
  }

  // A narrow kick runs towards the lens, a broader snare trough travels back.
  function pulse(t: number) {
    let turn = 0
    for (const h of hits) {
      if (h.age > 1) continue
      const d = (h.age * 1.35 - .057 - (h.snare ? t : 1 - t)) / (h.snare ? .096 : .046)
      if (Math.abs(d) < 3) turn += (h.snare ? -.174 : .223) * h.strength * Math.exp(-d * d)
    }
    return turn
  }

  function update(m: Density, dt: number, force: number, aspect: number) {
    if (m.reset) {
      for (const h of hits) h.age = 2
      phase = crowd = bass = flutter = leap = kick = snap = 0
    }
    for (const h of hits) h.age += dt
    if (m.kick > .33 && m.kick - kick > .17) strike(m.kick, false)
    if (m.snare > .33 && m.snare - snap > .17) strike(m.snare, true)
    kick = m.kick
    snap = m.snare
    flutter = Math.max(m.hats, flutter * Math.exp(-10 * dt))
    bass += (m.sub - bass) * (1 - Math.exp(-11 * dt))
    crowd += (m.density - crowd) * (1 - Math.exp(-7 * dt))
    leap += (Math.max(kick, m.mid * .63) - leap) * (1 - Math.exp(-(kick > leap ? 32 : 6) * dt))
    phase += dt * (.81 + force * (.84 * m.reese + .41 * m.mid + 1.38 * crowd + .53 * bass))
    const span = aspect * 9 / 16
    const amplitude = .113 + force * (.14 * bass + .082 * crowd)
    offset = 0

    // Farthest first for subpixel coverage along both the carbon and the wire.
    for (let i = far - 1; i >= 0; i--) {
      const u = 1 - (1 - i / (far - 1)) ** 1.8
      const r = .096 * (1 - .86 * u ** 6) / (1 + 4.65 * u)
      const x = (1.744 * u - .875) * span, y = .232 - .26 * (1 - u) ** 6
      const curve = 13.25 * (u - .38) + 12 * Math.min(0, u - .38) ** 2
      const slip = .098 * force * flutter * Math.sin(i * 2.4 + 1.7 * phase)
      const roll = amplitude * (1 - .94 * u ** 3) * Math.cos(phase + curve + slip)
      swing(x, y, r, 1.17, .16 + .21 * u, .8, .255 * Math.tanh((roll + force * pulse(u)) / .255))
    }
    swing(.835 * span, .233, .024, 1.1, .5, .83, .195 * force * leap + .049 * Math.sin(phase))

    // The close row parks beyond the right crop and swings in as voices overlap.
    const open = smooth(Math.min(1, Math.max(0, (crowd * force - .183) / .43)))
    for (let i = near - 1; i >= 0; i--) {
      const u = i / (near - 1)
      const x = (1.50 * (1 - (1 - u) ** 1.6) - .302) * span
      const y = .322 - .72 * (1 - u) ** 1.34
      const tilt = .316 + .25 * u
      const roll = (.017 + force * .024 * bass) * Math.cos(1.16 * phase + 6.3 * u)
      const turn = open * (tilt + roll + .27 * force * pulse(u)) - tilt
      swing(x, y, .273 / (1 + 1.95 * u), (5.58 - 2.5 * u) * Math.max(1, span), 1.27, tilt, turn)
    }
    const rock = (.035 + force * (.047 * bass + .018 * crowd)) * Math.sin(.93 * phase)
    swing(-.738 * span, -.446, .466, 2.02, .51, .73, rock + force * .41 * pulse(0))
  }
  return { count, bobs, pins, update }
}
