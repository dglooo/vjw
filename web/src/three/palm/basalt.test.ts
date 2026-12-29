import { expect, it } from 'vitest'
import { basalt } from './basalt'

it.each([true,false])('keeps each stone ring separate from interleaved roots and ice (tile=%s)',tile=>{
  const geometry=basalt(tile)
  const index=geometry.getIndex().array
  const u=geometry.getAttribute('uv')
  let cracks=0
  for(let i=0;i<index.length;i+=3) {
    const stone=u.getX(index[i])>=0
    if((u.getX(index[i+1])>=0)!==stone || (u.getX(index[i+2])>=0)!==stone) cracks++
  }
  geometry.dispose()
  expect(cracks).toBe(0)
})
