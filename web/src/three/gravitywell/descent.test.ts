import { expect, test } from 'vitest'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { descent } from './descent'

function travel(hz:number, bass:number, open:number, strength=1) {
  const move=pelagiaMotion(), camera=descent()
  const v={ rate:1, hold:3, drop:0, reveal:open, kick:0, hats:0, sub:0, subBody:0, bass }
  function sample(i:number) {
    const now=i/hz
    const sound={now, dt:1/hz, silent:false, energy:bass, bass, kick:0}
    return camera(move(now,120,sound,v),strength)
  }
  sample(0)
  for(let i=1; i<4*hz; i++) sample(i)
  return sample(4*hz)
}

test('bass speeds up a continuous descent and the wall keeps passing underfoot after the roll',()=>{
  const baseline=travel(60,0,0)
  const groove=travel(60,.69,0)
  const wall=travel(60,.69,1)
  expect(baseline.distance).toBeGreaterThan(0)
  expect(groove.distance).toBeGreaterThan(baseline.distance)
  expect(wall.distance).toBeGreaterThan(2*groove.distance)
  expect(wall.roll-groove.roll).toBeCloseTo(Math.PI*.5,1)
  expect(travel(60,.69,0,0).distance).toBeCloseTo(baseline.distance)
  expect(travel(30,.69,1).stride).toBeCloseTo(wall.stride)
  expect(travel(30,.69,1).distance).toBeCloseTo(wall.distance)
})
