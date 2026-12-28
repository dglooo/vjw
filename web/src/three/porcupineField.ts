import type { Density } from '../scenes/density'

export const focal = 1540
const cx = 581, cy = 441, tau = 2 * Math.PI

// Root and point in the 1672 × 941 composition, point depth, half-width, polished side.
// Leave the long right-hand pair far apart for the five smaller flights between them.
const blades = [
  [720, 412, 1670, 0, 1110, 98, 1],
  [749, 499, 1670, 907, 1140, 57, 1],
  [455, 465, -170, 944, 874, 108, -1],
  [539, 504, 893, 1158, 653, 91, 1],
  [498, 351, 229, -174, 966, 104, -1],
  [426, 432, -128, 237, 1020, 65, -1],
  [648, 346, 969, -72, 1132, 70, 1],
  [691, 499, 1114, 444, 1116, 39, 1],
  [396, 367, 101, 52, 1479, 47, -1],
  [373, 370, -12, 102, 1511, 52, -1],
  [337, 459, -80, 395, 1670, 30, -1],
  [312, 479, -92, 522, 1410, 36, -1],
  [384, 503, -70, 728, 1620, 28, -1],
  [434, 587, 87, 952, 1312, 44, 1],
  [497, 618, 382, 1027, 1285, 46, 1],
  [561, 646, 568, 912, 1610, 26, -1],
  [604, 646, 636, 987, 1640, 22, -1],
  [618, 623, 881, 956, 1700, 33, 1],
  [725, 619, 1004, 951, 1400, 43, 1],
  [734, 569, 1090, 826, 1295, 36, 1],
  [820, 617, 1200, 919, 1546, 36, 1],
  [931, 534, 1495, 721, 1700, 31, 1],
  [889, 493, 1215, 542, 1370, 26, 1],
  [898, 423, 1177, 382, 1490, 21, 1],
  [879, 375, 1304, 241, 1517, 18, 1],
  [733, 321, 1057, 47, 1450, 30, 1],
  [625, 256, 795, 11, 1690, 23, -1],
  [538, 321, 773, -22, 1276, 48, 1],
  [536, 308, 601, -28, 1570, 38, 1],
  [507, 332, 494, 21, 1280, 45, -1],
  [505, 258, 454, -13, 1650, 22, 1],
  [429, 257, 343, -41, 1750, 28, -1],
  [377, 249, 238, 61, 1660, 19, -1],
  [635, 398, 865, 122, 1510, 23, 1],
  [847, 344, 1148, 107, 1660, 16, -1],
]
const flights = [
  [1617, 166, 260, -.31], [1495, 319, 246, -.10], [1562, 417, 142, -.04],
  [1344, 480, 177, .18], [1450, 575, 129, .2],
]
type Cut = 'principal' | 'needle' | 'core' | 'flight' | 'chip'
interface Blade {
  cut: Cut; x: number; y: number; d: number; u: number; v: number; z: number
  width: number; side: number; pink: number; polish: number; sector: number; batch: number; seed: number
}

export function porcupineField() {
  let seed = 20261229
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const cuts: Blade[] = []
  function add(cut: Cut, x: number, y: number, d: number, u: number, v: number, z: number,
    width: number, side: number, pink: number, polish: number, batch = cuts.length % 5) {
    const sector = Math.floor(12 * (1 + Math.atan2(v - cy, u - cx) / tau)) % 12
    cuts.push({ cut, x, y, d, u, v, z, width, side, pink, polish, sector, batch, seed: rand() })
  }
  for (const [x, y, u, v, z, width, side] of blades) {
    add('principal', x, y, width >= 39 ? 1350 : 1620, u, v, z, width, side, 0, width >= 38 ? 1 : .65)
  }

  // The boss is made entirely of interlocking knife edges. The shortest, closest cuts meet at the centre.
  for (let i = 0; i < 84; i++) {
    const a = i * 2.39996, r = i < 19 ? 27 + 42 * rand() : 68 + 121 * rand()
    const base = i < 19 ? 0 : .21 * r
    const x = cx + r * 1.14 * Math.cos(a), y = cy + r * .89 * Math.sin(a)
    add('core', cx + base * Math.cos(a - .35), cy + base * Math.sin(a - .35), 975,
      x, y, 771 + r * .95 + rand() * 153, r * (.047 + .085 * rand()),
      i % 2 ? 1 : -1, 0, i < 19 ? 1.42 : .36 + .84 * rand())
  }

  // Fans of thin chrome splines with wider fuchsia cuts down in the grooves.
  for (let i = 0; i < 37; i++) {
    const a = tau * (i + .54 * rand()) / 37
    const reach = 355 + 155 * rand()
    for (let j = 0; j < 9; j++) {
      const b = a + .025 * (j - 4), c = a + .27 * (rand() - .5)
      const r = 52 + rand() * 171
      const length = reach * (.73 + .37 * rand()) * (j < 2 ? .8 : 1)
      const pink = j < 2 || j === 5 ? 1 : 0
      add('needle', cx + 1.19 * r * Math.cos(c), cy + .89 * r * Math.sin(c), 1660 + 440 * rand(),
        cx + 1.31 * length * Math.cos(b), cy + .94 * length * Math.sin(b),
        1530 + rand() * 550, j < 2 ? 22 + 21 * rand() : 3 + 15 * rand() ** 2,
        Math.cos(b) < 0 ? -1 : 1, pink, .38 + .58 * rand(), i % 5)
    }
  }

  flights.forEach(([x, y, size, a], batch) => {
    const dx = size * Math.cos(a), dy = size * Math.sin(a)
    const d = 1560 - 67 * batch
    function barb(s: number, t: number, u: number, v: number, w: number, pink: number) {
      add('flight', x + dx * s - dy * t, y + dy * s + dx * t, d,
        x + dx * u - dy * v, y + dy * u + dx * v, d - 32 - 125 * u,
        w * size, t < 0 ? -1 : 1, pink, 1, batch)
    }
    barb(-.68, 0, 0, 0, .094, 0)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const offset = -.09 - .136 * i
        barb(offset, 0, offset - .72 + i * .092, side * (.236 - .043 * i), .055 - i * .008, i % 2)
      }
    }
    barb(-.38, 0, -1.23, .012, .042, 1)
    barb(-.46, 0, -1.03, -.047, .035, 1)
  })

  for (let i = 0; i < 27; i++) {
    const y = 199 + 396 * rand(), x = 1433 + rand() * 174 + Math.sin((y - 200) / 126) * 86
    const size = 8 + 41 * rand() ** 2, d = 853 + rand() * 663
    add('chip', x, y, d, x + size, y, d + size * .3, size * .18, 1, 0, 1.18)
  }

  const root = new Float32Array(4 * cuts.length), tip = new Float32Array(root.length)
  const metal = new Float32Array(cuts.flatMap(b => [b.pink, b.polish, b.side]))
  const sectors = new Float32Array(12), bursts = new Float32Array(flights.length)
  let phase = 0, kick = 0, previous = 0, next = 0
  function update(m: Density, dt: number, force: number) {
    if (m.reset) {
      sectors.fill(0)
      bursts.fill(0)
      phase = kick = previous = next = dt = 0
    }
    const mass = force * m.density, reese = force * m.reese, mid = force * m.mid
    phase += dt * (.86 + .94 * mass + 1.18 * reese + .5 * mid)
    kick = Math.max(m.kick, kick * Math.exp(-dt * 8.6))
    for (let i = 0; i < sectors.length; i++) {
      const rate = m.sub > sectors[i] ? 17 : 3 + (i * 7) % 9
      sectors[i] += (m.sub - sectors[i]) * (1 - Math.exp(-dt * rate))
    }
    for (let i = 0; i < bursts.length; i++) bursts[i] *= Math.exp(-dt * (4 + i * .76))
    if (m.snare > .14 && m.snare - previous > .09) {
      bursts[next] = m.snare
      next = (next + 2) % bursts.length
    }
    previous = m.snare
    const sway = .05 * Math.sin(phase * .85) + .021 * Math.sin(phase * 1.7)
    const centerX = cx + 17 * Math.sin(phase * .62), centerY = cy + 12 * Math.sin(phase * .92)

    for (let i = 0; i < cuts.length; i++) {
      const b = cuts[i]
      const open = sectors[b.sector] * force, fire = bursts[b.batch] * force
      const sign = b.sector % 2 ? 1 : -1
      const wave = Math.sin(phase * (1.21 + .37 * b.seed) + b.seed * tau)
      const click = (b.seed - .5) * 2 * force * m.hats
      let angle = sway + .032 * wave + sign * (.086 * open + .07 * reese * wave)
      let radius = .92 + .11 * open + .066 * mass
      let reach = .76 + .22 * mass + .37 * kick * force
      let size = .84 + .23 * mass
      let depth = 58 * mass + 41 * wave
      let x = b.x - cx, y = b.y - cy

      if (b.cut === 'needle') {
        reach = .51 + .44 * mass + .57 * fire + .16 * open
        size = .47 + .65 * mass + .22 * fire
        depth += 72 * fire + 61 * mass
        angle += wave * (.06 + .14 * reese)
      } else if (b.cut === 'core') {
        reach = .81 + .15 * mass + .24 * mid + wave * .12
        size = 1 + .12 * mid
        angle = -.9 * sway + wave * (.07 + .18 * reese)
      } else if (b.cut === 'principal') {
        if (b.u > 1250) angle *= .36
      } else {
        const [ax, ay, length, heading] = flights[b.batch]
        const pulse = Math.sin(phase * 1.46 + b.batch * 2)
        size = reach = .7 + .31 * mass + .28 * fire
        radius = 1
        depth = 175 * mass + 209 * fire + 67 * pulse
        angle = .23 * sway + .013 * pulse
        const thrust = Math.min(1630 - ax, length * (.23 * fire + .26 * mass - .24 + .066 * pulse))
        x = ax - cx + (b.x - ax) * size + thrust * Math.cos(heading)
        y = ay - cy + (b.y - ay) * size + thrust * Math.sin(heading)
        if (b.cut === 'chip') {
          size = reach = .15 + .73 * mass + .48 * mid + .41 * fire
          x = b.x - cx + wave * 42 + 42 * fire
          y = b.y - cy + 21 * pulse
        }
      }
      const c = Math.cos(angle), s = Math.sin(angle)
      const px = centerX + radius * (x * c - y * s)
      const py = centerY + radius * (y * c + x * s)
      const flick = b.cut === 'chip' ? phase * (1 + b.seed) + 19 * b.seed + click :
        angle + click * (b.cut === 'principal' ? .029 : .087)
      const dx = reach * (b.u - b.x), dy = reach * (b.v - b.y)
      let tx = px + dx * Math.cos(flick) - dy * Math.sin(flick)
      const ty = py + dy * Math.cos(flick) + dx * Math.sin(flick)
      // Ease the right fan short of the flights, leaving the two long framing blades free.
      if (b.cut === 'needle' || (b.cut === 'principal' && b.u < 1500)) {
        const limit = 1010 + 50 * b.seed + .77 * Math.abs(ty - 442)
        if (tx > limit - 130) tx = limit - 130 * Math.exp((limit - 130 - tx) / 130)
      }
      const d = b.d - depth, z = b.z - depth - 53 * reese * wave
      const k = i * 4
      root[k] = (px - 836) * d / focal
      root[k + 1] = (470 - py) * d / focal
      root[k + 2] = -d
      root[k + 3] = b.width * size * b.d / focal
      tip[k] = (tx - 836) * z / focal
      tip[k + 1] = (470 - ty) * z / focal
      tip[k + 2] = -z
      tip[k + 3] = (b.seed - .5) * .39 + wave * (.17 + .29 * reese) + sign * .19 * open
    }
  }
  return { root, tip, metal, update }
}
