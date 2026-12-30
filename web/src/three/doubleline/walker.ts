import { LEG, HEAD, BONES, place, pose } from '../twice/skeleton'
import { arms, hand, head, legs, merge, mirror, trunk, type Raw, type Skin } from '../twice/flesh'
import { trim } from './trim'
import { smooth } from '../../scenes/flight'
import type { Take } from './score'

const { sin, min, sqrt, atan2, acos, PI, abs, sign } = Math
const degree = 180 / PI
// Inverse kinematics in the direction of travel. Account for the shin's small backward slope in the bind pose.
function stride(z: number, y: number, toe: number) {
  const a = .42, b = sqrt(.41 ** 2 + .02 ** 2), c = min(a + b, sqrt(z * z + y * y))
  const flex = (atan2(z, y) + acos(min(1, (a * a + c * c - b * b) / (2 * a * c)))) * degree
  const knee = acos(min(1, (c * c - a * a - b * b) / (2 * a * b))) * degree - atan2(.02, .41) * degree
  return [flex, 0, knee, flex - knee + toe]
}

export function walk(t: Take, bones: Float32Array) {
  const { sim, curl, age, dip, foot: ready, wound: brace } = t
  const swing = sin(sim * 2.3)
  const shield = curl * smooth((age - .82) / .63) * (.82 + .18 * sin(sim * 1.7 + 1))
  // A release can interrupt a step at any point. Keep its reach, let the boot finish landing.
  const step = sin(PI * t.mark) * (t.open ? 1 : 1 - smooth(t.fall / .42))
  const ahead = .427 - .174 * ready + .138 * t.mark
  const hip = .062 - .133 * ready - .055 * dip + .025 * swing + .054 * t.mark
  const back = -.469
  const y = min(.737 + .064 * ready - .1 * dip + .017 * swing, .088 + sqrt(.829 ** 2 - (hip - back) ** 2))
  const lift = .092 * ready + .106 * step
  const upper = -10 + 25 * brace + 4 * swing - 22 * dip - 14 * ready
  pose([
    0, 0, 0, 0, 0, 0, upper, 8 + 4 * swing + 9 * shield, 2,
    -12 + 55 * brace + 6 * swing + 8 * dip, 4 - 8 * swing,
    -61 + 29 * brace + 16 * dip + 12 * ready, -51 - 58 * brace + 6 * swing - 24 * ready, 4, 21 - 6 * brace, 14, 8, .09 + .27 * dip, .74, .26,
    -61 + 75 * shield, 28 - 27 * brace + 95 * shield, -12 - 64 * shield,
    31 + 18 * shield, 8, -12 - 18 * shield, .34 * (1 - shield), .72, .14,
    ...stride(ahead - hip, y - .09 - lift, 18 * ready + 10 * step),
    ...stride(back - hip, y - .09, 0),
  ], bones)
  const root = place(bones, 0, [0, .92, 0])
  for (let i = 0; i < BONES; i++) {
    bones[12 * i + 7] += y - root[1]
    bones[12 * i + 11] += hip - root[2]
  }
  return { ahead, back, lift }
}

// Loose oilskin folds on the same rings as the underlying anatomy. The sleeves stack up at the cuffs.
export function wardrobe(scan: { hand: Raw; head: Raw }) {
  const right = hand(scan.hand), skull = head(scan.head), body = trunk(), sleeves = arms(), pants = legs()
  const ramp = (x: number, a: number, b: number) => smooth((x - a) / (b - a))
  function tailor(s: Skin, alter: (x: number, y: number, z: number) => number[]) {
    const p = s.pos
    for (let i = 0; i < p.length; i += 3) p.set(alter(p[i], p[i + 1], p[i + 2]), i)
  }
  tailor(body, (x, y, z) => {
    if (y > 1.48 || (y > 1.38 && abs(x) < .09 && abs(z + .03) < .075)) return [x, y, z]
    const a = atan2(x, z), loose = 1 + .27 * ramp(y, .8, .94) + .27 * ramp(y, 1.36, 1.04)
      + .048 * sin(9 * a + 5 * y) + .032 * sin(17 * a + 9 * y) + .044 * sin(42 * y + 4 * sin(3 * a))
    return [x * loose, y + .042 * ramp(y, 1.39, 1.48), z * loose * 1.13 - .02]
  })
  tailor(sleeves, (x, y, z) => {
    const w = abs(x), a = atan2(y - 1.42, z + .022)
    const k = 1.55 + .37 * ramp(w, .4, .67) - .53 * ramp(w, .652, .69)
      + .09 * sin(65 * w + 4 * sin(2 * a + 13 * w)) + .048 * sin(6 * a + 57 * w)
    return [x, 1.42 + (y - 1.42) * k, -.022 + (z + .022) * k]
  })
  tailor(pants, (x, y, z) => {
    const side = sign(x) * .1, a = atan2(x - side, z)
    const k = 1.68 + .077 * sin(8 * a + y * 8) + .066 * sin(39 * y + 5 * sin(3 * a)) + .074 * sin(79 * y + 5 * sin(3 * a + 12 * y))
    const r = 1.18 + (k - 1.18) * ramp(y, .205, .235)
    const inside = .82 + .18 * ramp(y, .105, .16)
    return [side + (x - side) * r * inside, y + .011 * (1 - ramp(y, .015, .059)), z * inside * (1 + (r - 1) * ramp(y, .09, .205))]
  })
  return { skull, skin: merge([right, mirror(right), skull]), cloth: merge([body, sleeves, pants, trim()]) }
}

export const brow = (bones: Float32Array) => place(bones, 12 * HEAD, [0, 1.69, .07])
export const sole = (bones: Float32Array) => place(bones, 12 * (LEG + 2), [-.1, 0, 0])
