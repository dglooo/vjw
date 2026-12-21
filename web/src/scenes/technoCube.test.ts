import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'
import type { FrameInput } from '../frame'
import { technoCube } from './technoCube'

const render = vi.fn<(u: { uOpen: number, uLens: number[], uAngles: number[] }) => void>()
vi.mock('../gl/engine', () => ({ fullscreenProgram: () => render }))

test('Технокуб keeps all eight corners in shot at maximum orbit before, through and after the groove', () => {
  const cube = technoCube.create({} as WebGL2RenderingContext)
  const values = { ...defaults(technoCube), orbit: 1.5 }
  const level = { bass: .65, mid: .45, treb: .3 }
  const energy = { level, att: level, bands: new Float32Array(32) }
  let maxX = 0, maxY = 0
  let front = 1, side = 1
  for (let i = 0; i <= 240; i++) {
    const time = i / 10
    const f = { time, audioNow: time, energy, dt: .1, width: 960, height: 720, sync: { bpm: 174 } } as FrameInput
    const s = { kick: +(i % 5 === 0 && i < 200), bass: i < 200 ? .64 : .06, energy: i < 200 ? .54 : .05 }
    cube.draw(f, { ...values, drop: +(i === 10) }, null, s)
    const { uOpen, uLens: [distance, focal, centre], uAngles: [sy, cy, sp, cp] } = render.mock.calls[i][0]
    if (i <= 10 || i >= 222) expect(uOpen).toBe(0)
    if (i >= 13 && i < 200) expect(uOpen).toBe(1)
    // The three near planes used for the trusses must stay in front of the eye.
    expect(distance * Math.min(sy*cp, cy*cp, sp)).toBeGreaterThan(1)
    front = Math.min(front, sy)
    side = Math.min(side, cy)
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const along = sy*x + cy*z
      const depth = distance - cp*along + sp*y
      maxX = Math.max(maxX, Math.abs(focal*(cy*x - sy*z)/depth))
      maxY = Math.max(maxY, Math.abs(focal*((cp*y + sp*along)/depth - centre)))
    }
  }
  expect(Math.max(front, side)).toBeLessThan(.5)
  expect(maxX).toBeLessThan(.61)
  expect(maxY).toBeLessThan(.45)
})
