import { smooth } from './flight'

// Apex, height on each flank, cross-over and core weight of the extra 2.4 channels.
const braidPaths = [
  [.431, .344, .028, .85],
  [.393, .366, -.022, .78],
  [.285, .234, -.031, .72],
  [.369, .267, .043, .82],
] as const

// Five floats per instanced capsule. Midpoint displacement gives every fork an
// exact vertex on its parent, even as a stroke bends or the camera moves.
export function circuitTree() {
  // Two full rings, their fading leaders and the overhead bundle can coexist on the pullback.
  const segments = new Float32Array(12288 * 5)
  let count = 0, salt = 0, clock = 0

  function hash(i: number) {
    const bits = Math.imul(i ^ (i >>> 16), 0x45d9f3b)
    return Math.imul(bits ^ (bits >>> 16), 0x45d9f3b) / 2147483648
  }

  function noise(key: number, speed: number) {
    const t = clock * speed
    const i = Math.imul(key + salt, 997) + Math.floor(t)
    const v = hash(i)
    return v + (hash(i + 1) - v) * smooth(t - Math.floor(t))
  }

  function line(ax: number, ay: number, bx: number, by: number, n: number, width: number, tip: number, rough: number) {
    const base = count * 5
    const end = base + 5 * n
    segments[base] = ax
    segments[base + 1] = ay
    segments[end] = bx
    segments[end + 1] = by
    let amplitude = Math.hypot(bx - ax, by - ay) * rough, speed = 2.9
    for (let stride = n * 5 / 2; stride >= 5; stride /= 2) {
      for (let j = base + stride; j < end; j += stride * 2) {
        segments[j] = (segments[j - stride] + segments[j + stride]) * .5 + amplitude * noise(j, speed)
        segments[j + 1] = (segments[j - stride + 1] + segments[j + stride + 1]) * .5 + amplitude * noise(j + 1, speed)
      }
      amplitude *= .59
      speed *= 1.38
    }
    for (let j = base; j < end; j += 5) {
      segments[j + 2] = segments[j + 5]
      segments[j + 3] = segments[j + 6]
      segments[j + 4] = width + (tip - width) * ((j - base) / (end - base))
    }
    count += n
    return base
  }

  // A bending leader forks into thinner, faster-moving streamers.
  function fork(index: number, x: number, y: number, weight: number, n: number, hats: number) {
    const ax = segments[index], ay = segments[index + 1]
    const base = line(ax, ay, ax + x, ay + y, n, weight, .025, .17)
    for (let k = 1; k <= 3; k++) {
      const j = base + 5 * n * k / 8
      const dx = x * .39 + y * (.49 + .18 * noise(j, 8)) * (k === 2 ? -1 : 1)
      const dy = y * .42 - x * (.35 + .25 * noise(j + 1, 8)) * (k === 2 ? -1 : 1)
      line(segments[j], segments[j + 1], segments[j] + dx, segments[j + 1] + dy,
        n / 4, weight * .66, .024, .21 + .18 * hats)
    }
  }

  return (time: number, gap: number, reveal: number, phase: number, recoil: number, hats: number, forks: number, live: boolean, corona = false, overhead = 0, braid = false) => {
    clock = time
    count = 0
    salt = phase * 127
    const link = smooth((reveal - .13) / .57)
    const apex = .186 + .038 * noise(522, 1.6) + .068 * recoil
    const contact = gap + .012
    if (link > 0 && corona) {
      // Stagger the 30 Hz leaders. Each shape holds for eight ticks, then
      // decays while its replacement grows out from the same terminal.
      type Point = [number, number]
      let channel = 0
      clock = 0
      const bolt = ([x, y]: Point, [u, v]: Point, power: number) => {
        power *= 1 - .35 * overhead
        const tick = Math.floor(time * 30) + channel * 5
        const age = tick % 8, seed = channel * 10309 + Math.floor(tick / 8) * 367 + (channel % 4 ? 0 : phase)
        channel++
        if (age < 3) {
          salt = seed - 367 - count * 5
          const tail = power * link * [.53, .21, .07][age]
          line(x, y, u, v, 64, tail, tail * .87, .135)
        }
        salt = seed - count * 5
        const main = line(x, y, u, v, 64, power * link, power * link * .87, .135)
        const reach = Math.min(64, 24 + age * 24)
        for (let i = reach; i < 64; i++) segments[main + 5 * i + 4] = 0
        if (forks > 0) {
          for (const side of [-1, 1]) {
            const i = side < 0 ? 14 : 41
            if (i >= reach) continue
            const j = main + 5 * i
            const a = .21 + .18 * noise(j, 1), b = side * (.31 + .17 * noise(j + 1, 1))
            fork(j, (u - x) * a - (v - y) * b, (v - y) * a + (u - x) * b,
              power * link * forks * .48, 16, hats)
          }
        }
      }

      for (const s of [-1, 1]) {
        const bend = .021 * recoil, sway = .018 * Math.sin(time * 1.8 + s)
        const rim: Point[] = [
          [0, .406 + bend], [.166 * s, .38 + sway], [.321 * s, .324 + bend],
          [s * (gap + .006), .216], [s * (.449 + bend), .007 + sway],
          [s * (.421 + sway), -.176], [s * (.357 + bend), -.36],
          [s * .195, -.423 + sway], [0, -.445 - bend],
        ]
        // The matte occludes the ends, so each ray meets the actual changing
        // contour. With no performer, the terminals feed two complete rings.
        const waist = [.202, .131, .054, -.033, -.136, -.23, -.327, -.446]
        const twist = .14 * Math.sin(.92 * time)
        const inner: Point[] = rim.map(([x, y]) => [x * .393 + y * twist, y * .42 - x * twist])
        for (let i = 0; i < 8; i++) {
          const a = i < 3 ? i + 1 : i
          bolt(rim[a], rim[i < 3 ? i : i + 1], .83)
          bolt(rim[a], live ? [s * .008, waist[i] + sway] : inner[i], live ? .74 : .59)
          if (!live) bolt(inner[i], inner[i + 1], .68)
        }
      }
      clock = time
      salt = phase * 127
    }
    if (link > 0 && (!corona || overhead > 0)) {
      // The original four crossing channels ride above the taller live crop.
      // Index from their own origin so fading corona strokes cannot reseed them.
      const start = count, key = start * 5
      salt -= key
      const crown = .335 + .018 * recoil + .016 * noise(key + 522, 1.6)
      const strength = corona ? overhead : 1
      for (let lane = 0; lane < 4; lane++) {
        const power = link * strength * (corona ? [1.11, .93, .8, .69] : [1, .74, .58, .43])[lane]
        const a = corona ? crown + .031 * noise(key + lane, 2) : lane === 3 ? apex + .218 : apex + .022 * noise(lane, 2)
        for (const sign of [-1, 1]) {
          const x = sign * contact
          const y = corona ? .292 + .045 * noise(key + count - start + 919, 2.1)
            : .138 + .064 * noise(count + 919, 2.1) + (lane === 3 ? .137 : 0)
          line(x, corona ? .216 : .103, x * .52, y, 64, power, power, .115)
          line(x * .52, y, 0, a, 64, power, power, .135)
        }
      }
      // Connect the outer canopy and both flanks of the DJ to the live bridge.
      if (forks > 0) {
        for (let k = 0; k < 36; k++) {
          const from = start + (k * 71 + 5) % 1024
          const up = k % 2 ? -1 : 1
          const dx = .19 * noise(key + k + 124, 1.4) - .073 * Math.sign(segments[5 * from])
          const dy = up * (.224 + .165 * noise(key + k + 27, 1.5)) * (corona ? .61 : 1)
          fork(5 * from, dx, dy, .414 * link * forks * strength, corona ? 32 : 64, hats)
        }
        if (live && !corona) {
          for (const side of [-1, 1]) {
            for (let k = 0; k < 4; k++) {
              const j = 5 * ((side < 0 ? 0 : 128) + 59 + 17 * k)
              const x = side * (.215 - .065 * k + .035 * noise(j, 3))
              fork(j, x - segments[j], -.316 + .082 * k - segments[j + 1], .585 * link * forks, 64, hats)
            }
          }
        }
      }
    }

    if (link < 1) {
      for (const side of [-1, 1]) {
        const span = .195 + .05 * noise(223 + side, 2.2)
        const from = line(side * contact, corona ? .216 : .103, side * (contact - span), .156 + .061 * noise(822 + side, 3),
          64, .52 * (1 - link), .029, .132)
        for (let k = 0; k < 6; k++) {
          const dx = -side * (.055 + .027 * noise(k, 4.7))
          const dy = (k % 2 ? -1 : 1) * (.045 + .026 * noise(812 + k, 4.3))
          fork(from + 5 * (6 + 7 * k), dx, dy, .249 * (1 - link) * forks, 16, hats)
        }
      }
    }
    if (braid && corona && link > 0 && overhead > 0) {
      // Append after 2.3 so its leaders, shoulder contacts and fading sparks
      // retain their seeds. Keep the extra arcs clear of the central bundle.
      const key = count * 5, power = link * overhead
      salt = phase * 127 + 4319 - key
      for (const [i, [height, flank, cross, weight]] of braidPaths.entries()) {
        const peak = height + .012 * recoil + .012 * noise(key + i, 2.6)
        const w = power * weight
        for (const sign of [-1, 1]) {
          const x = sign * contact
          const y = flank + sign * cross + .025 * noise(key + 137 + 3 * i + sign, 2.3)
          line(x, .216, x * .52, y, 64, w, w, .104)
          line(x * .52, y, 0, peak, 64, w, w, .093)
        }
      }
      if (forks > 0) {
        for (let i = 0; i < 6; i++) {
          const j = key + 5 * (128 * i + 22 + 25 * (i % 3))
          const dx = .083 * noise(j, 3.9) - .04 * Math.sign(segments[j])
          fork(j, dx, -.181 + .069 * noise(j + 1, 4.2), .344 * power * forks, 32, hats)
        }
      }
    }
    return segments.subarray(0, count * 5)
  }
}
