import { ARM, CHEST, LEG, LUMBAR } from '../twice/skeleton'
import { merge, mirror, type Skin } from '../twice/flesh'

const { abs, sin, cos, sign, PI } = Math
const rounded = (x: number, e: number) => sign(x) * abs(x) ** e

// Shaped bands in the rig's bind space. Both edges of a welt or a flap catch the grazing light.
export function trim() {
  const pos: number[] = [], bones: number[] = [], idx: number[] = []
  function band(bone: number, rows: number, n: number, point: (row: number, a: number) => number[]) {
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
      const k = pos.length / 3, m = j + 1 === n ? k + 1 - n : k + 1
      pos.push(...point(i, 2 * PI * j / n))
      bones.push(bone, bone, 0)
      if (i) idx.push(k - n, m - n, k, m - n, m, k)
    }
  }
  const packed = (): Skin => ({ pos: Float32Array.from(pos), bones: Float32Array.from(bones), idx: Uint32Array.from(idx) })

  // Heel, lugged tread, midsole and the two lips of the welt.
  const foot = LEG + 2
  const sole = [[.002,.02], [.002,.92], [.006,1], [.021,1], [.022,.975], [.032,.984], [.033,1], [.036,1], [.038,.935], [.042,.92], [.042,.02]]
  band(foot, sole.length, 120, (i, a) => {
    const [y, radius] = sole[i], tread = i <= 2 && cos(27 * a) < -.18 ? .008 : 0
    const z = .055 + .163 * radius * rounded(cos(a), .55)
    const w = .064 - .011 * Math.exp(-((z + .022) ** 2) * 210)
    return [-.1 + w * radius * rounded(sin(a), .63), y + tread + 1.5 * Math.max(0, z - .13) ** 2, z]
  })
  const vamp = [[.031,.057,.152,.056], [.043,.058,.151,.055], [.061,.056,.142,.049], [.075,.052,.136,.049], [.084,.042,.129,.046], [.09,.024,.111,.039], [.091,.002,.054,.04]]
  band(foot, vamp.length, 48, (i, a) => {
    const [y, w, length, z] = vamp[i]
    return [-.1 + w * rounded(sin(a), .72), y, z + length * rounded(cos(a), .68)]
  })
  const upper = [[.032,.058,.079],[.067,.061,.086],[.107,.057,.076],[.141,.055,.068],[.17,.056,.067],[.181,.059,.073],[.205,.065,.072],[.211,.062,.07],[.211,.049,.052]]
  band(foot, upper.length, 42, (i, a) => {
    const [y, w, length] = upper[i], crease = .002 * sin(4.5 * i + 2 * a)
    return [-.1 + (w + crease) * sin(a), y + .004 * sin(2 * a + .3 * i), -.013 + (length + crease) * cos(a)]
  })
  // Crossed laces, through two rows of gunmetal eyelets.
  for (let j = 0; j < 6; j++) for (const side of [-1, 1]) {
    const y = .09 + .016 * j, z = .049 + .041 * Math.exp(-.6 * j)
    band(foot, 15, 8, (i, a) => {
      const s = i / 7 - 1
      return [-.1 + .045 * s, y + .008 * side * s + .0029 * cos(a), z - .024 * s * s + .003 * sin(a) + .0015 * side]
    })
    band(foot, 4, 10, (i, a) => [-.1 + side * (.037 + .002 * i), y + .007 * sin(a), z - .026 + .007 * cos(a)])
  }
  band(ARM + 1, 6, 28, (i, a) => {
    const r = [.033,.048,.048,.047,.047,.044][i]
    return [-.69 + .009 * i, 1.42 + r * sin(a), -.023 + r * cos(a)]
  })
  // The pouch on each side of the jacket. Flap and snap stand proud of the fabric.
  for (const [y, h, d, width] of [[1.026,.16,.036,.102],[1.138,.054,.046,.106],[1.141,.015,.059,.009]]) {
    band(LUMBAR, 8, 32, (i, a) => {
      const bulge = [.25,.95,1,1,1,.96,.87,.24][i]
      const z = width * rounded(cos(a), .39) * bulge
      return [-.176 - d * rounded(sin(a), .37) * bulge + .027 * (z / width) ** 2, y + h * i / 7 + .07 * z, z + .035]
    })
  }
  // Cargo pockets. They follow the thigh even on the high step.
  for (const [y, h, d] of [[.609,.132,.029],[.698,.053,.039]]) {
    band(LEG, 6, 24, (i, a) => {
      const bulge = [.17,.92,.97,1,1,.42][i], z = .091 * rounded(cos(a), .46) * bulge
      return [-.202 - d * rounded(sin(a), .57) * bulge + .018 * (z / .09) ** 2, y + h * i / 5, z]
    })
  }
  // The shaft bends toward the shin, while the sole stays level.
  for (let i = 0; i < bones.length; i += 3) {
    if (bones[i] !== foot || pos[i + 1] <= .08) continue
    bones[i + 1] = LEG + 1
    bones[i + 2] = Math.min(1, (pos[i + 1] - .08) * 9.4)
  }
  const right = packed()
  pos.length = bones.length = idx.length = 0
  for (const [bone, y, h, w, d] of [[CHEST,1.417,.095,.122,.121],[0,.907,.055,.211,.172]]) {
    band(bone, 9, 54, (i, a) => {
      const r = [.95,1,.98,1,.98,1,.99,.98,.92][i] + .024 * sin(8 * a + i / 3)
      return [r * w * sin(a), y + h * i / 8 + .013 * sin(3 * a) - .014 * cos(a), r * d * cos(a) - .028]
    })
  }
  return merge([right, mirror(right), packed()])
}
