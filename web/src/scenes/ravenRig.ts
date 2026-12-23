// Rest lengths in the art board's pixels, Y down, +Z toward the lens.
// The face and breast use UVs from the approved ImageGen plumage study.
type Point = [number, number, number]
type Ring = [at: number, centre: number, radius: number, z: number, depth: number]
const { sin, cos, PI, hypot } = Math
const body = 0, wing = 1, tail = 2, feet = 3, bill = 4

export function ravenRig(tile: boolean) {
  const data: number[] = [], faces: number[] = []
  let seed = 23573
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const jitter = (n: number) => (random() - .5) * 2 * n
  function grid(rows: number, cols: number, set: (i: number, s: number) => void) {
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const k = data.length / 8, n = k + cols + 1
        set(i, j / cols)
        if (i < rows && j < cols) faces.push(k, n, k + 1, k + 1, n, n + 1)
      }
    }
  }

  function sweep(bone: number, sections: Ring[]) {
    grid(sections.length - 1, tile ? 12 : 32, (i, t) => {
      const [at, centre, radius, z, depth] = sections[i]
      const cross = centre + radius * sin(2 * PI * t)
      const x = bone === bill ? at : cross, y = bone === bill ? cross : at
      data.push(x, y, z + depth * cos(2 * PI * t), bone, (x - 560) / 480, (y - 128) / 576, 0, 0)
    })
  }
  sweep(body, [
    [143,728,2,83,4],[146,732,27,83,22],[152,734,40,84,34],[163,735,57,84,45],
    [178,737,66,84,54],[193,736,73,84,55],[206,741,79,80,55],[225,758,74,72,58],
    [249,772,72,69,64],[273,782,80,65,69],[295,792,94,62,84],[330,803,117,54,101],
    [376,817,127,47,112],[436,829,120,39,101],[492,843,111,22,88],[546,854,91,3,65],
    [605,867,65,-19,38],[639,883,23,-47,15],[645,890,2,-60,2],
  ])
  sweep(bill, [
    [578,195,.5,89,1],[580,188,6,90,3],[585,181,8,90,6],[593,176,10,90,10],
    [604,173,16,90,13],[619,171,20,90,17],[642,171,24,90,22],[675,172,25,90,27],
    [701,175,22,90,28],[717,182,8,90,8],
  ])
  for (const [x,y] of [[756,612],[862,618]]) {
    sweep(feet, [
      [y-82,x+41,15,32,13],[y-43,x+28,10,50,9],[y-7,x+6,7,68,7],[y,x,11,70,9],[y+10,x,8,71,6],
    ])
    for (let i = -1; i <= 1; i++) {
      const end = y + 62 - 14 * Math.abs(i), tip = x + i * 20 - 3
      sweep(feet, [
        [y,x,5,68,4],[y+13,x+i*9,6,78,6],[end-22,tip,4,87,4],[end-16,tip,4.5,88,4],
        [end-7,tip+1,2.2,89,3],[end,tip+6,1,88,1],[end+3,tip+11,.2,86,.2],
      ])
    }
  }

  // A curved rachis and unequal, cambered vanes. Long flight feathers have
  // extra stations near the tip, where the wake curls them back on themselves.
  function feather(bone: number, a: Point, b: Point, width: number, bow: number) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = hypot(dx, dy)
    const id = random(), tilt = jitter(.27), roll = jitter(.23)
    const rows = (len > 160 ? 18 : len > 75 ? 10 : 6) / (tile ? 2 : 1)
    grid(rows, tile || width < 9 ? 2 : 6, (i,s) => {
      const t = 1 - (1 - i / rows) ** 1.24, u = 2 * s - 1
      const rib = bow * t * (1 - t) * (1.2 + 5.6 * t)
      const slope = bow * (1.2 + 8.8 * t - 16.8 * t * t)
      const tx = dx - dy / len * slope, ty = dy + dx / len * slope
      const envelope = width * Math.pow(Math.max(.0002, sin(PI * (.057 + .943 * t))), .58)
      const splits = 1 + t*t * (.16*sin(i*2.6+id*24+4*u) + .13*cos(i*4.8+u))
      const span = u * (1 + roll * u) * envelope * splits / hypot(tx, ty)
      const x = a[0] + dx * t - dy / len * rib - ty * span
      const y = a[1] + dy * t + dx / len * rib + tx * span
      const z = a[2] + (b[2] - a[2]) * t + envelope * (.42 - .32 * u * u + tilt * u)
      data.push(x, y, z, bone, u, t, id, len)
    })
  }

  for (const side of [-1,1]) {
    const pin = (x: number, y: number, z: number): Point => [836 + side * x, y, z]
    const ridge = (x: number) => 314 - 110 * ((x - 48) / 418) ** 1.52
    const primaries = [
      [653,30,50],[723,10,81],[766,51,67],[811,83,76],[827,156,55],
      [815,206,69],[806,286,43],[772,349,41],[728,372,25],[658,449,31],[608,464,22],
    ]
    primaries.forEach(([x,y,bend],i) => {
      const a = pin(423 - i*6, 216 + i*6, -20 - 6*i)
      const b = pin(x + jitter(12), y + jitter(16), -14 - i*13 + jitter(12))
      const bow = side * (bend + jitter(7))
      feather(wing, a, b, 29 + 1.6*i + jitter(4), bow)
      for (let j = 0; j < 3; j++) {
        const tip: Point = [b[0]+jitter(15),b[1]+jitter(24),b[2]-2]
        feather(wing, a, tip, 1.6+random()*3, bow+jitter(24))
      }
    })
    for (let i = 0; i < 15; i++) {
      const p = i/14, x = 60 + 338*p
      const a = pin(x, ridge(x) + 10, -88 + 31*p)
      const b = pin(33 + p*513 + jitter(7), 575 - 82*p*p + jitter(20), -152 + jitter(19))
      feather(wing, a, b, 44 + jitter(5), side * (9 + 11*p + jitter(11)))
    }
    for (let layer = 0; layer < 4; layer++) {
      const count = [19,24,33,45][layer]
      for (let i = 0; i < count; i++) {
        const p = i/count, x = 54 + 414*p + jitter(4)
        const y = ridge(x) + jitter(6) + 6 - 2*layer
        const reach = [202,133,77,46][layer] * (1 + jitter(.18))
        const fan = p*p*1.55 + .05 + jitter(.13)
        const z = -43 + layer*28 + 34*p + jitter(6)
        const a = pin(x, y, z)
        const b = pin(x + reach*sin(fan), y + reach*cos(fan), z - reach*.16 + jitter(9))
        feather(wing, a, b, [34,23,17,11][layer] * (1 + jitter(.27)), side * reach * (.1 + jitter(.09)))
      }
    }
    for (let i = 0; i < (tile ? 18 : 61); i++) {
      const x = 90 + 374 * random(), y = ridge(x), len = 21 + random()*47
      feather(wing, pin(x,y+8,26), pin(x+len, y-len*(.24+jitter(.44)), 23+jitter(16)), 2 + random()*5, side * jitter(10))
    }
  }

  for (let i = 0; i < 14; i++) {
    const angle = -.53 + 1.88*i/13
    const length = 452 - 104 * Math.abs(2*i/13 - 1) + jitter(23)
    const root: Point = [839+i*6, 488, -100+i*4]
    const end: Point = [root[0]+length*sin(angle), 492+length*cos(angle), -178+i*6+jitter(10)]
    feather(tail, root, end, 53+jitter(7), 20+jitter(14))
  }
  // Loose throat hackles and patches over the thighs lift clear of the body.
  for (const side of [-1,1]) {
    for (let i = 0; i < (tile ? 14 : 43); i++) {
      const t = random()
      const x = 737 + t*40 + side*(36+27*t), y = 155 + t*113
      const a: Point = [x,y,72+jitter(12)]
      const b: Point = [x + side*(16+random()*(side<0 ? 23 : 54)),y+20+t*49+jitter(13),74+jitter(10)]
      feather(body, a, b, 2+random()*8, side*jitter(11))
    }
    for (let i = 0; i < 37; i++) {
      const y = 298 + random()*209
      const x = 797 + (y-297)*.2 + side * (70+random()*36)
      const a: Point = [x,y,77+jitter(15)]
      const b: Point = [x+21+side*(34+jitter(25)),y+81+jitter(37),46+jitter(25)]
      feather(body, a, b, 10+random()*13, side*(8+jitter(11)))
    }
  }
  return { vertices: new Float32Array(data), indices: new Uint32Array(faces) }
}
