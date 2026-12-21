import { smooth } from './flight'

// Five floats per instanced capsule. Midpoint displacement gives every fork an
// exact vertex on its parent, even as a stroke bends or the camera moves.
export function circuitTree() {
  const segments = new Float32Array(8192 * 5)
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

  return (time: number, gap: number, reveal: number, phase: number, recoil: number, hats: number, forks: number, live: boolean) => {
    clock = time
    count = 0
    salt = phase * 127
    const link = smooth((reveal - .13) / .57)
    const apex = .186 + .038 * noise(522, 1.6) + .068 * recoil
    const contact = gap + .012
    if (link > 0) {
      for (let lane = 0; lane < 4; lane++) {
        const power = link * [1, .74, .58, .43][lane]
        const a = lane === 3 ? apex + .218 : apex + .022 * noise(lane, 2)
        for (const sign of [-1, 1]) {
          const x = sign * contact
          const y = .138 + .064 * noise(count + 919, 2.1) + (lane === 3 ? .137 : 0)
          line(x, .103, x * .52, y, 64, power, power, .115)
          line(x * .52, y, 0, a, 64, power, power, .135)
        }
      }
      // Connect the outer canopy and both flanks of the DJ to the live bridge.
      if (forks > 0) {
        for (let k = 0; k < 36; k++) {
          const from = (k * 71 + 5) % 1024
          const up = k % 2 ? -1 : 1
          const dx = .19 * noise(k + 124, 1.4) - .073 * Math.sign(segments[5 * from])
          const dy = up * (.224 + .165 * noise(k + 27, 1.5))
          fork(5 * from, dx, dy, .414 * link * forks, 64, hats)
        }
        if (live) {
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
        const from = line(side * contact, .103, side * (contact - span), .156 + .061 * noise(822 + side, 3),
          64, .52 * (1 - link), .029, .132)
        for (let k = 0; k < 6; k++) {
          const dx = -side * (.055 + .027 * noise(k, 4.7))
          const dy = (k % 2 ? -1 : 1) * (.045 + .026 * noise(812 + k, 4.3))
          fork(from + 5 * (6 + 7 * k), dx, dy, .249 * (1 - link) * forks, 16, hats)
        }
      }
    }
    return segments.subarray(0, count * 5)
  }
}
