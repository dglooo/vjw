import { alterEgoBind } from './alterEgoMotion'
import { firstLightBind } from './flight'

export const liveBoxBind = {
  ...alterEgoBind, kick: firstLightBind.swell, energy: { ...firstLightBind.buoyancy, source: 'energy' },
}

// Four courses of ten billets, with alternating long walls and split end
// caps. Exactly tile the outer cube minus a 1.5-unit cubic hollow.
export function liveShell() {
  const parts: { center: number[], extent: number[], angle: number }[] = []
  function add(x: number, y: number, z: number, w: number, h: number, d: number) {
    parts.push({ center: [x, y, z], extent: [w, h, d], angle: Math.atan2(y, (x + z) * Math.SQRT1_2) })
  }
  const cuts = [-1, -.44, .066, .57, 1]
  for (let j = 0; j < 4; j++) {
    const y = (cuts[j] + cuts[j+1]) / 2, h = cuts[j+1] - y
    for (const sign of [-1, 1]) {
      const corner = .875 * sign
      for (const long of [true, false]) {
        const shift = Math.sin(3.7 * j + sign)
        const seams = long ? [-1, -.34 + .19 * shift, .38 + .11 * shift, 1] : [-.75, -.18 * shift, .75]
        for (let n = 1; n < seams.length; n++) {
          const mid = (seams[n] + seams[n-1]) / 2, reach = seams[n] - mid
          if (long === (j % 2 === 0)) add(mid, y, corner, reach, h, .125)
          else add(corner, y, mid, .125, h, reach)
        }
      }
    }
  }
  for (const sign of [-1, 1]) for (const side of [-1, 1]) add(side*.375, sign*.875, 0, .375, .125, .75)
  parts.sort((a, b) => a.angle - b.angle)
  const count = parts.length + 1
  const rest = new Float32Array(4 * count), extent = new Float32Array(4 * count), flight = new Float32Array(4 * count)
  // Interleave depths. Work back from the final camera so the closest
  // fragments frame the picture and the far ones pass behind the core.
  for (const [i, part] of parts.entries()) {
    const a = (i + .39) / parts.length * Math.PI * 2 - Math.PI
    const x = Math.cos(a), y = Math.sin(a), s = (x**4 + y**4)**(-.25)
    const k = ((i * 7) % 13) / 12, z = 2.48 + 4.45 * k
    const u = (1.012 - .43 * k) * x * s, v = (.652 - .295 * k) * y * s + .035
    const rise = v * z / 2.09, depth = 3.94 - z
    rest.set([...part.center, i * 2.39996], 4 * i)
    extent.set([...part.extent, .125 + .118 * Math.sin(i * 7.18)], 4 * i)
    flight.set([u * z / 2.09, .977 * rise - .213 * depth, .213 * rise + .977 * depth, k], 4 * i)
  }
  extent.set([.555, .555, .555, 0], 4 * (count - 1))
  return { count, uRest: rest, uExtent: extent, uFlight: flight }
}
