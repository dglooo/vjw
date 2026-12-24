import { smooth } from './flight'

// Both passes use the same moving planes. The electrode face sits .044
// nearer the camera than the ring. Project its centre back onto the ring plane.
export function irisRig(time: number, aspect: number, reveal: number, bass: number, shake: number,
  recoil: number, snap: number) {
  const rumble = shake * smooth((bass - .23) / .66), stroke = shake * recoil
  const distance = 1 + 1.25 * (1 - reveal) + .012 * Math.sin(time * .81) - .023 * bass
  const x = .049 * Math.sin(.72 * time), y = .022 * Math.sin(.59 * time)
  const depth = distance - .014 * rumble * Math.sin(58 * time) - .032 * stroke
  const jolt = (.007 * rumble + .009 * shake * snap) * depth
  const bore = [jolt * (Math.sin(51 * time) + .37 * Math.sin(83 * time)),
    jolt * (Math.sin(67 * time) + .37 * Math.sin(43 * time)), depth]
  const reach = .465 + .158 * smooth((aspect - 1.29) / .49) - .016 * bass
    - .013 * rumble * Math.sin(65 * time) - .063 * stroke
  const eye = [.008 * Math.sin(time * .54), .016 + .005 * Math.sin(time * .82), Math.max(0, .924 - 1.25 * reveal - .009 * Math.sin(time * .63))]
  const pupil = .173 + .01 * Math.sin(time * .91) + .017 * bass + .0048 * rumble * Math.sin(65 * time) + .012 * stroke
  return { bore, eye, pupil, housing: [x, y, distance, reach] }
}

// One instanced capsule per segment: endpoints in plane coordinates, energy,
// and component of the field (wire, contact, spark or iris).
const wire = 0, contact = 1, spark = 2, iris = 3
const angles = [-1.12, -.54, 0, .55, 1.14]
export function irisStorm() {
  // The outer set starts after the pupil leaves. At most 20 live trees and
  // their tails: 2 * 20 * (480 + 65 + 110) capsules, plus a scratch endpoint.
  const data = new Float32Array(26624 * 6)
  let cursor = 0, seed = 0
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const signed = () => 2 * rand() - 1

  function stroke(ax: number, ay: number, bx: number, by: number, n: number, power: number,
    kind: number, growth: number, taper: number, rough: number, bend = 0, bow = 0) {
    const base = cursor, end = base + n * 6
    data[base] = ax
    data[base + 1] = ay
    data[end] = bx
    data[end + 1] = by
    let amp = rough * Math.hypot(bx - ax, by - ay)
    for (let s = n * 3; s >= 6; s /= 2) {
      for (let j = base + s; j < end; j += s * 2) {
        const f = .5 + .14 * signed()
        data[j] = (1 - f) * data[j - s] + f * data[j + s] + amp * signed() + (s === n * 3 ? bow : 0)
        data[j + 1] = (1 - f) * data[j - s + 1] + f * data[j + s + 1] + amp * signed() + (s === n * 3 ? bend : 0)
      }
      amp *= .56
    }
    for (let j = base; j < end; j += 6) {
      const t = (j - base) / (end - base)
      data[j + 2] = data[j + 6]
      data[j + 3] = data[j + 7]
      data[j + 4] = power * (1 - taper * t) * (.91 + .18 * rand()) * smooth((growth - t) * n)
      data[j + 5] = kind
    }
    cursor = end
    return base
  }

  function forks(base: number, n: number, dx: number, dy: number, power: number, kind: number, growth: number) {
    const count = n === 64 ? 8 : n === 16 ? 3 : 2
    const k = n === 64 ? 16 : n === 16 ? 8 : 2
    const side = signed() < 0 ? -1 : 1
    for (let i = 0; i < count; i++) {
      const step = Math.floor(n * (.06 + .82 * (i + rand()) / count))
      const j = base + 6 * step, x = data[j], y = data[j + 1]
      const long = n === 64 && (i === 1 || i === 4)
      const len = long ? .33 + .17 * rand() : .109 + .35 * rand() ** 2
      const angle = (i % 2 ? side : -side) * ((long ? .32 : .57) + rand() * .8)
      const a = len * Math.cos(angle), b = len * Math.sin(angle)
      const u = a * dx - b * dy, v = b * dx + a * dy
      const w = power * (long ? .73 : .42 + .22 * rand()) * (1 - .32 * step / n)
      const reach = (growth - step / n) / len
      const branch = stroke(x, y, x + u, y + v, k, w, kind, reach, .84, .18)
      if (k > 2) forks(branch, k, u, v, w, kind, reach)
    }
  }

  function impact(x: number, y: number, angle: number, age: number, gain: number, power: number, snap: number, strength: number) {
    if (age < 0) return
    const id = seed
    if (gain > 0) {
      stroke(x, y, x, y, 1, power * gain, contact, 1, 0, 0)
      // Two short streamers climb the annulus in opposite directions.
      for (const side of [-1, 1]) {
        const a = angle + side * (.31 + .47 * rand())
        const r = .418 + .019 * rand()
        const bx = r * Math.cos(a), by = r * Math.sin(a)
        const bend = .425 * Math.sin((angle + a) / 2) - (y + by) * .5
        stroke(x, y, bx, by, 32, gain * .76, wire, age / .095, .65, .108, bend)
      }
    }
    // Keep flying after the channel has gone dark. The pressure wave adds
    // outward travel only from the latest drum hit, never before ignition.
    seed = id
    const sinceHit = snap > 0 ? -.1 * Math.log(snap) : 0
    const impulse = Math.sqrt(snap)
    for (let i = 0; i < 110; i++) {
      const t = age - .123 * rand() ** 2, life = .18 + .24 * rand()
      const a = angle + (i % 3 ? signed() * 1.16 : (i % 2 ? 1.57 : -1.57) + signed() * .56)
      const speed = .17 + 1.31 * rand() ** 1.72
      const heat = .57 + .64 * rand(), trail = .006 + .019 * rand()
      if (t < 0 || t > life) continue
      const vx = speed * Math.cos(a), vy = speed * Math.sin(a)
      const tail = Math.max(0, t - trail)
      const back = tail + Math.min(tail, sinceHit) * impulse
      const front = t + Math.min(t, sinceHit) * impulse
      data[cursor++] = x + vx * back
      data[cursor++] = y + vy * back - .72 * tail * tail
      data[cursor++] = x + vx * front
      data[cursor++] = y + vy * front - .72 * t * t
      data[cursor++] = heat * (1 - smooth(t / life)) * (.46 + .54 * power) * strength
      data[cursor++] = spark
    }
  }

  return (time: number, rig: ReturnType<typeof irisRig>, reveal: number, snap: number, hats: number) => {
    cursor = 0
    const [x, y, , reach] = rig.housing
    const near = .044 / rig.bore[2]
    const spread = smooth((reveal - .67) / .26)
    for (let lane = 0; lane < (spread > 0 ? 20 : 10); lane++) {
      const outer = lane >= 10, strength = outer ? spread : 1
      const side = lane % 10 < 5 ? -1 : 1, i = lane % 5
      const ax = (side * reach - x * near) / (1 - near), ay = -y * near / (1 - near)
      const period = .288 + (lane * 7 % 11) * .013
      const t = time / period + lane * .618034, cycle = Math.floor(t)
      const elapsed = (t - cycle) * period
      for (let past = 0; past <= 1; past++) {
        const age = elapsed + past * period
        const gain = strength * (past ? 1 - smooth(elapsed / .098) : 1)
        const key = Math.imul(lane + 1, 0x69c13) ^ Math.imul(cycle - past, 0x369dea0f)
        seed = key
        // Thread a second, wider arc into each gap. Keep the impact points
        // apart even when two neighbours re-strike on the same frame.
        const jitter = signed(), original = angles[i] + .197 * jitter
        const sector = -1.125 + i * .5 + (outer ? .25 : 0) + .082 * jitter
        const pitch = original + spread * (sector - original)
        const angle = side > 0 ? pitch : Math.PI - pitch
        const nx = Math.cos(angle), ny = Math.sin(angle)
        const power = (outer ? .78 : i % 2 ? .71 : .96) * (.84 + rand() * .31)
        const growth = age / .054
        if (reveal > .021) {
          const bx = .416 * nx, by = .416 * ny
          if (gain > 0) {
            const bend = ny * ((outer ? .154 : .085) + .098 * rand() + .052 * snap) + .061 * signed()
            const bow = outer ? side * Math.abs(ny) * (.079 + .074 * rand()) : 0
            const w = power * gain
            const main = stroke(ax, ay, bx, by, 64, w, wire, growth, .13, .086 + .019 * hats, bend, bow)
            forks(main, 64, bx - ax, by - ay, w, wire, growth)
          }
          seed = key ^ 0x44ab65
          impact(bx, by, angle, age - .054, gain, power, snap, strength)
        }
        if (reveal < .67 && gain > 0) {
          seed = key ^ 0xe5b7
          const r = rig.pupil
          const offset = .22 * signed() + side * .12 * snap
          const bx = .45 * Math.cos(angle + offset), by = .45 * Math.sin(angle + offset)
          const w = power * gain * (i === 2 ? 1 : .75)
          const main = stroke(nx * r, ny * r, bx, by, 64, w, iris, growth, .5, .125)
          forks(main, 64, bx - nx * r, by - ny * r, w, iris, growth)
        }
      }
    }
    return data.subarray(0, cursor)
  }
}
