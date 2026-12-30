import { expect, it } from 'vitest'
import { frame, lap } from './line'

it('crosses both faces of the forest without a camera flip or a seam', () => {
  let previous=frame(-1)
  for(let i=0;i<=1024;i++) {
    const s=i*lap/512
    const here=frame(s), other=frame(s+lap)
    expect(here.r.dot(previous.r)).toBeGreaterThan(.97)
    expect(here.n.dot(previous.n)).toBeGreaterThan(.97)
    expect(here.p.distanceTo(other.p)).toBeLessThan(.0001)
    expect(here.n.dot(other.n)).toBeCloseTo(-1,6)
    expect(here.at(0,3).distanceTo(frame(s+2*lap).at(0,3))).toBeLessThan(.0001)
    previous=here
  }
})
