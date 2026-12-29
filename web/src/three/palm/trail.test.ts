import { describe, expect, it } from 'vitest'
import { trail } from './trail'

describe('release history for the falls',()=>{
  it.each([24,30,60])('keeps launch heights when the hand reverses at %i Hz',fps=>{
    const advance=trail()
    for(let i=0;i<=fps*2;i++) {
      const t=i/fps
      advance(t,1-Math.abs(t-1))
    }
    const {uLevels,uFraction}=advance(2.04,0)
    expect(uFraction).toBeCloseTo(.4)
    expect(uLevels[1]).toBeCloseTo(0)
    expect(uLevels[4]).toBeCloseTo(.3)
    expect(uLevels[11]).toBeCloseTo(1)
    expect(uLevels[17]).toBeCloseTo(.4)
  })

  it('discards the old elevation when playback jumps',()=>{
    const advance=trail()
    advance(.1,1)
    expect(advance(.15,0,true).uLevels.every(x=>x===0)).toBe(true)
    expect(advance(9,.25).uLevels.every(x=>x===.25)).toBe(true)
  })
})
