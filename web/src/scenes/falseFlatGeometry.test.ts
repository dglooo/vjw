import { expect, test } from 'vitest'
import { falseFlatWires, orbit } from './falseFlatGeometry'

test.each([true, false])('the loft hides every chord on the three edges, tile=%s', tile => {
  const wires = falseFlatWires(tile)
  expect(wires.every(Number.isFinite)).toBe(true)
  let error = 0
  const outline = new Set<string>()
  for (let i=0; i<wires.length; i+=9) {
    const h = 276 + 8*wires[i+8]
    for (const t of [0,.5,1]) {
      const x = (1-t)*wires[i] + t*wires[i+4]
      const y = (1-t)*wires[i+1] + t*wires[i+5]
      error = Math.max(error, Math.min(Math.abs(y+h),Math.abs(y+Math.sqrt(3)*Math.abs(x)-h)))
    }
    if (wires[i+8] === 1) {
      const side = wires[i+1]*Math.cos(orbit) + wires[i+2]*Math.sin(orbit)
      outline.add([Math.round(592+side),Math.round(333+wires[i]/.92)].join(','))
    }
  }
  expect(error).toBeLessThan(.001)
  // The same outer filament resolves the nose, lip and chin in the side view.
  for (const knot of ['1061,285','1058,366','1066,508']) expect(outline.has(knot)).toBe(true)
})
